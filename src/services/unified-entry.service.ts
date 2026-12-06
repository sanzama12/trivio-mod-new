/**
 * SERVICE LAYER — Quản lý Nhập liệu Tuyển sinh Tích hợp (Unified Admissions Entry).
 * 
 * Gom toàn bộ quy trình phân mảnh trước đây:
 *   Trường & Cơ sở + Ngành đào tạo + Điểm chuẩn + Học phí chuẩn
 * thành MỘT chức năng duy nhất, linh hoạt và dung thứ:
 *   - Chưa có điểm chuẩn? Vẫn cho lưu (trạng thái Chờ công bố).
 *   - Chưa có học phí? Vẫn cho lưu (trạng thái Chờ học phí).
 *   - Trường chưa tồn tại? Tự động tạo trường mới.
 *   - Ngành chưa tồn tại? Tự động tạo ngành mới.
 *   - Lần sau dễ dàng lọc và sửa bổ sung cho đầy đủ ngay trên bảng.
 */
import { createId, isMajorCode } from "@database/identity";
import { withAtomicResult } from "@database/client";
import { randomUUID } from "node:crypto";
import type { Program, PublicUser, School, Major, SchoolType, MajorGroup, Region } from "../domain/types";
import { PROVINCE_REGION, normalizeProvince, parseRegionHint } from "../domain/provinces";
import { repositories } from "@database/repositories";
import { normalizeVi } from "../lib/text";
import { slugify } from "./catalog-admin.service";
import {
  defaultRiasecForGroup,
  normalizeAdmissionCode,
  normalizeMajorCode,
  normalizeMajorIdentity,
  inferMajorGroupId,
  pickMajorByTrainingHint,
} from "./major-mapping.service";

export interface UnifiedEntryInput {
  id?: string; // Nếu sửa chương trình đã có
  schoolCode: string; // VD: "BKA", "HUST", "FPT", "CDT0307"
  schoolName?: string; // Tên trường (nếu tạo trường mới)
  shortName?: string; // Tên viết tắt trường (VD: "BAFU", "UPT")
  schoolType?: SchoolType | string; // "cong-lap" | "tu-thuc" | "quoc-te" | "Công lập" | "Ngoài công lập"
  region?: Region | string; // "bac" | "trung" | "nam" | "Miền Bắc" | "Tây Nguyên"...
  city?: string; // Tỉnh / Thành phố (hỗ trợ cả 63 tỉnh cũ & 34 tỉnh mới)
  campus?: string; // Cơ sở đào tạo / Địa chỉ trường
  website?: string; // Website trường
  logoUrl?: string; // Logo trường (URL HTTPS)
  majorName: string; // Tên ngành đào tạo
  majorCode?: string; // Mã ngành (VD: 7480201, 220201, 6340101, ACT02)
  admissionCode?: string; // Mã xét tuyển (VD: IT1, 7480201)
  year?: number; // Năm tuyển sinh (2000..năm hiện tại + 2)
  score?: number | null; // Điểm chuẩn thang 30 (để trống nếu chưa công bố)
  cutoffs?: { year: number; score: number }[]; // Điểm chuẩn các năm
  tuitionMin?: number | null; // Học phí tối thiểu triệu/năm
  tuitionMax?: number | null; // Học phí tối đa triệu/năm
  combos?: string[]; // Tổ hợp môn (VD: ["A00", "A01"])
  quota?: number | null; // Chỉ tiêu tuyển sinh
  trainingType?: string; // "Chính quy" | "Chất lượng cao" | "Đại học" | "Cao đẳng"...
  source?: string; // Nguồn thông tin / Link nguồn
  overviewNote?: string; // Ghi chú bổ sung cho tổng quan chương trình
}

export interface UnifiedEntryContext {
  schools: School[];
  majors: Major[];
  majorGroups?: MajorGroup[];
  programs: Program[];
  schoolsToSave?: School[];
  majorsToSave?: Major[];
  programsToInsert?: Program[];
  skipAudit?: boolean;
  allowUncodedMajor?: boolean;
  // Chỉ mục O(1) tự khởi tạo cho batch import lớn (30.000+ dòng)
  _indexed?: boolean;
  schoolByCode?: Map<string, School>;
  schoolSlugs?: Set<string>;
  schoolsToSaveById?: Map<string, number>;
  majorByCode?: Map<string, Major>;
  majorByNormName?: Map<string, Major[]>;
  majorSlugs?: Set<string>;
  majorsToSaveById?: Map<string, number>;
  programById?: Map<string, Program>;
  programBySchoolAdmission?: Map<string, Program>;
  programSlugs?: Set<string>;
  insertedProgramIds?: Set<string>;
}

export interface UnifiedRowItem {
  id: string; // program id
  schoolId: string;
  schoolCode: string;
  schoolName: string;
  schoolCity: string;
  campus: string;
  majorId: string;
  majorCode: string;
  majorName: string;
  admissionCode: string;
  latestYear: number;
  latestScore: number | null;
  tuitionMin: number;
  tuitionMax: number;
  combos: string[];
  quota: number;
  missingScore: boolean;
  missingTuition: boolean;
  isComplete: boolean;
  updatedAt: string;
}

const now = () => new Date().toISOString();
const str = (v: unknown, max = 200) => String(v ?? "").replace(/[\u0000-\u001F\u007F]/g, " ").replace(/\s+/g, " ").trim().slice(0, max);
const cleanNum = (v: unknown): number | null => {
  if (v === "" || v == null) return null;
  const n = Number(String(v).replace(/\s/g, "").replace(",", "."));
  return Number.isFinite(n) ? n : null;
};

export function sanitizeWebsiteUrl(raw: unknown): string {
  const text = str(raw, 260);
  if (!text || /^(-|n\/a|none|null|chưa|trống)/i.test(text)) return "";
  const firstPart = text
    .split(/\s+(?:hoặc|or)\s+|[;|,\s]+/i)
    .map((s) => s.trim())
    .find(Boolean);
  if (!firstPart) return "";
  let candidate = firstPart.replace(/^www\.(https?:\/\/)/i, "$1");
  if (!/^https?:\/\//i.test(candidate)) {
    candidate = `https://${candidate.replace(/^\/+/, "")}`;
  }
  try {
    const parsed = new URL(candidate);
    if ((parsed.protocol !== "http:" && parsed.protocol !== "https:") || !parsed.hostname.includes(".")) return "";
    return parsed.toString();
  } catch {
    return "";
  }
}

export function sanitizeLogoUrl(rawLogo: unknown, fallbackWebsite?: string): string | null {
  const text = str(rawLogo, 500);
  if (text && !/^(-|n\/a|none|null|chưa|trống)/i.test(text)) {
    let candidate = text.replace(/^http:\/\//i, "https://");
    if (!/^https:\/\//i.test(candidate) && /^[a-z0-9.-]+\.[a-z]{2,}\//i.test(candidate)) {
      candidate = `https://${candidate}`;
    }
    try {
      const parsed = new URL(candidate);
      if (parsed.protocol === "https:" && parsed.hostname.includes(".")) {
        return parsed.toString();
      }
    } catch {
      // ignore invalid URL and fall through to domain icon
    }
  }
  if (fallbackWebsite) {
    try {
      const host = new URL(fallbackWebsite).hostname.toLowerCase().replace(/^www\./, "");
      if (host && host.includes(".")) {
        const parts = host.split(".");
        const cleanHost =
          parts.length >= 4 && /^(tuyensinh|ts|sv\d*|daotao|congthongtin|portal|xettuyen)$/i.test(parts[0])
            ? parts.slice(1).join(".")
            : host;
        return `https://www.google.com/s2/favicons?domain=${encodeURIComponent(cleanHost)}&sz=256`;
      }
    } catch {
      return null;
    }
  }
  return null;
}

export function parseSchoolType(raw: unknown, schoolName = ""): SchoolType {
  const norm = normalizeVi(String(raw ?? "")).toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
  const normName = normalizeVi(schoolName).toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
  if (/\b(rmit|anh quoc viet nam|btec|pegasus|designstudies|thoi trang london)\b/.test(normName)) {
    return "quoc-te";
  }
  if (
    normName &&
    /\b(su pham|cong dong|cong an|quan su|quan y|bien phong|hai quan|phong khong|hau can|dac cong|si quan|dan toc|phu nu viet nam|thanh thieu nien viet nam|chinh tri)\b/.test(normName) &&
    !/\b(ngoai cong lap|tu thuc|quoc te)\b/.test(normName)
  ) {
    return "cong-lap";
  }
  if (!norm) return "cong-lap";
  if (norm === "quoc te" || norm.includes("quoc te")) return "quoc-te";
  if (
    norm === "tu thuc" ||
    norm.includes("ngoai cong lap") ||
    norm.includes("tu thuc") ||
    norm.includes("dan lap") ||
    norm === "khac"
  ) {
    return "tu-thuc";
  }
  return "cong-lap";
}

export function parseProgramTrainingType(rawTraining: unknown, programName = ""): Program["trainingType"] {
  const combined = normalizeVi(`${String(rawTraining ?? "")} ${programName}`).toLowerCase();
  if (combined.includes("chat luong cao") || /\bclc\b/.test(combined)) return "Chất lượng cao";
  if (combined.includes("tien tien") || /\bcttt\b/.test(combined)) return "Tiên tiến";
  if (combined.includes("quoc te") || combined.includes("lien ket")) return "Quốc tế";
  return "Chính quy";
}

function ensureEntryContextIndexes(ctx: UnifiedEntryContext): void {
  if (ctx._indexed) return;
  ctx._indexed = true;
  ctx.schoolByCode = new Map(ctx.schools.map((s) => [s.code.toUpperCase(), s]));
  ctx.schoolSlugs = new Set(ctx.schools.map((s) => s.slug));
  ctx.schoolsToSaveById = new Map((ctx.schoolsToSave ?? []).map((s, idx) => [s.id, idx]));

  ctx.majorByCode = new Map();
  ctx.majorByNormName = new Map();
  ctx.majorSlugs = new Set();
  for (const m of ctx.majors) {
    ctx.majorSlugs.add(m.slug);
    const codeKey = m.code.trim().toUpperCase();
    if (codeKey) ctx.majorByCode.set(codeKey, m);
    const normName = normalizeMajorIdentity(m.name);
    if (normName) {
      const list = ctx.majorByNormName.get(normName);
      if (list) list.push(m);
      else ctx.majorByNormName.set(normName, [m]);
    }
  }
  ctx.majorsToSaveById = new Map((ctx.majorsToSave ?? []).map((m, idx) => [m.id, idx]));

  ctx.programById = new Map();
  ctx.programBySchoolAdmission = new Map();
  ctx.programSlugs = new Set();
  for (const p of ctx.programs) {
    ctx.programById.set(p.id, p);
    ctx.programSlugs.add(p.slug);
    ctx.programBySchoolAdmission.set(`${p.schoolId}::${p.admissionCode.trim().toUpperCase()}`, p);
  }
  ctx.insertedProgramIds = new Set((ctx.programsToInsert ?? []).map((p) => p.id));
}

function queueSchoolSave(ctx: UnifiedEntryContext | undefined, school: School): Promise<void> | void {
  if (!ctx?.schoolsToSave) return repositories.catalogAdmin.saveSchool(school);
  ensureEntryContextIndexes(ctx);
  const existingIdx = ctx.schoolsToSaveById!.get(school.id);
  if (existingIdx !== undefined) {
    ctx.schoolsToSave[existingIdx] = school;
  } else {
    ctx.schoolsToSaveById!.set(school.id, ctx.schoolsToSave.length);
    ctx.schoolsToSave.push(school);
  }
}

function queueMajorSave(ctx: UnifiedEntryContext | undefined, major: Major): Promise<void> | void {
  if (!ctx?.majorsToSave) return repositories.catalogAdmin.saveMajor(major);
  ensureEntryContextIndexes(ctx);
  const existingIdx = ctx.majorsToSaveById!.get(major.id);
  if (existingIdx !== undefined) {
    ctx.majorsToSave[existingIdx] = major;
  } else {
    ctx.majorsToSaveById!.set(major.id, ctx.majorsToSave.length);
    ctx.majorsToSave.push(major);
  }
}

export const unifiedEntryService = {
  /**
   * Tạo mới hoặc cập nhật 1 bản ghi tích hợp:
   * Tự động sinh/cập nhật Trường -> Ngành -> Chương trình -> Điểm & Học phí.
   * Hỗ trợ UnifiedEntryContext với chỉ mục O(1) cho batch import cực nhanh (30.000+ dòng).
   */
  async save(actor: PublicUser, input: UnifiedEntryInput, ctx?: UnifiedEntryContext) {
    return withAtomicResult(() => unifiedEntryService.saveEntry(actor, input, ctx));
  },
  async saveEntry(actor: PublicUser, input: UnifiedEntryInput, ctx?: UnifiedEntryContext) {
    if (ctx) ensureEntryContextIndexes(ctx);

    const rawCode = str(input.schoolCode, 15).toUpperCase();
    if (!rawCode) {
      return { ok: false, status: 400, field: "schoolCode", message: "Vui lòng nhập mã trường (VD: BKA, NEU, FPT)." } as const;
    }
    const rawMajorName = str(input.majorName, 260);
    if (!rawMajorName) {
      return { ok: false, status: 400, field: "majorName", message: "Vui lòng nhập tên ngành hoặc chương trình đào tạo." } as const;
    }

    const currentYear = new Date().getFullYear();
    const targetYear =
      input.year && Number.isInteger(input.year) && input.year >= 2000 && input.year <= currentYear + 2
        ? input.year
        : currentYear;

    const scoreInput = cleanNum(input.score);
    if (input.score != null && (scoreInput == null || scoreInput <= 0 || scoreInput > 30)) {
      return { ok: false, status: 400, field: "score", message: "Điểm chuẩn phải lớn hơn 0 và không quá 30." } as const;
    }
    if (!input.admissionCode?.trim()) {
      return { ok: false, status: 400, field: "admissionCode", message: "Cần mã xét tuyển do trường công bố." } as const;
    }
    if (
      input.cutoffs &&
      (input.cutoffs.some(
        (c) => !Number.isInteger(c.year) || c.year < 2000 || c.year > 2100 || !Number.isFinite(c.score) || c.score <= 0 || c.score > 30,
      ) ||
        new Set(input.cutoffs.map((c) => c.year)).size !== input.cutoffs.length)
    ) {
      return { ok: false, status: 400, field: "cutoffs", message: "Điểm chuẩn phải đúng thang và mỗi năm chỉ có một bản ghi." } as const;
    }
    const minFee = cleanNum(input.tuitionMin),
      maxFee = cleanNum(input.tuitionMax),
      seats = cleanNum(input.quota);
    if (
      (minFee != null && minFee < 0) ||
      (maxFee != null && maxFee < (minFee ?? 0)) ||
      (seats != null && (!Number.isInteger(seats) || seats < 0))
    ) {
      return { ok: false, status: 400, message: "Học phí hoặc chỉ tiêu không hợp lệ." } as const;
    }

    // ── 1. Xử lý Trường & Cơ sở ───────────────────────────────────────────────
    const allSchools = ctx ? ctx.schools : await repositories.catalogAdmin.listSchools();
    let school = ctx?.schoolByCode ? ctx.schoolByCode.get(rawCode) : allSchools.find((s) => s.code.toUpperCase() === rawCode);
    let isNewSchool = false;

    const normalizedCity = normalizeProvince(input.city, typeof input.region === "string" ? input.region : null);
    const city = normalizedCity || (school ? school.city : "Hà Nội");
    const campusIn = str(input.campus, 180);
    const websiteIn = sanitizeWebsiteUrl(input.website);
    const logoIn = sanitizeLogoUrl(input.logoUrl, websiteIn || school?.website);
    const shortNameIn = str(input.shortName, 60);
    const schoolTypeIn =
      input.schoolType || input.schoolName
        ? parseSchoolType(input.schoolType, str(input.schoolName, 160) || school?.name || "")
        : undefined;
    const isCollegeSchool =
      normalizeVi(`${String(input.trainingType ?? "")} ${str(input.schoolName, 160)}`).toLowerCase().includes("cao dang") ||
      /^(CD[A-Z0-9]{2,}|C\d{2,}|.+_CD)$/.test(rawCode);

    if (!school) {
      if (!normalizedCity) {
        return { ok: false, status: 400, field: "city", message: "Cần tỉnh/thành phố của trường mới." } as const;
      }
      isNewSchool = true;
      const schoolName = str(input.schoolName, 160) || `Trường ${isCollegeSchool ? "Cao đẳng" : "Đại học"} ${rawCode}`;
      const shortName =
        shortNameIn ||
        schoolName
          .replace(/^Trường\s+/i, "")
          .replace(/^Đại học/i, "ĐH")
          .replace(/^Cao đẳng/i, "CĐ")
          .slice(0, 60);
      const region = parseRegionHint(typeof input.region === "string" ? input.region : null) ?? PROVINCE_REGION[normalizedCity] ?? "bac";

      const baseSlug = slugify(schoolName) || slugify(rawCode) || rawCode.toLowerCase();
      let schoolSlug = baseSlug;
      let slugCount = 2;
      const hasSchoolSlug = (s: string) => (ctx?.schoolSlugs ? ctx.schoolSlugs.has(s) : allSchools.some((item) => item.slug === s));
      while (hasSchoolSlug(schoolSlug)) {
        schoolSlug = `${baseSlug}-${slugCount}`;
        slugCount++;
      }

      const schoolId = createId("school");

      const newSchool: School = {
        id: schoolId,
        slug: schoolSlug,
        code: rawCode,
        name: schoolName,
        shortName,
        type: schoolTypeIn || "cong-lap",
        region,
        city: normalizedCity,
        campuses: campusIn ? [campusIn] : [normalizedCity],
        founded: 0,
        students: 0,
        highlight: isCollegeSchool ? "Hệ Cao đẳng chính quy" : "",
        website: websiteIn,
        logoUrl: logoIn,
        description: "",
        scholarships: "",
        custom: true,
      };
      await queueSchoolSave(ctx, newSchool);
      if (ctx) {
        ctx.schools.push(newSchool);
        ctx.schoolByCode?.set(rawCode, newSchool);
        ctx.schoolSlugs?.add(schoolSlug);
      }
      if (!ctx?.skipAudit) {
        await repositories.audit.append({
          id: randomUUID(),
          at: now(),
          actorId: actor.id,
          actorEmail: actor.email,
          programId: newSchool.id,
          targetType: "school",
          action: "create",
          changes: [{ field: "Trường mới (Nhập tích hợp)", before: "—", after: `${newSchool.code} · ${newSchool.name}` }],
        });
      }
      school = newSchool;
    } else {
      let schoolDirty = false;
      const nextSchool: School = { ...school, campuses: [...school.campuses] };
      if (campusIn && !nextSchool.campuses.some((c) => c.toLowerCase() === campusIn.toLowerCase())) {
        nextSchool.campuses = [...nextSchool.campuses, campusIn].slice(0, 15);
        schoolDirty = true;
      }
      if (websiteIn && !nextSchool.website) {
        nextSchool.website = websiteIn;
        schoolDirty = true;
      }
      if (logoIn && (!nextSchool.logoUrl || input.logoUrl)) {
        if (logoIn !== nextSchool.logoUrl) {
          nextSchool.logoUrl = logoIn;
          schoolDirty = true;
        }
      }
      if (shortNameIn && (!nextSchool.shortName || nextSchool.shortName === nextSchool.code || nextSchool.shortName.startsWith("ĐH "))) {
        nextSchool.shortName = shortNameIn;
        schoolDirty = true;
      }
      if (schoolDirty) {
        await queueSchoolSave(ctx, nextSchool);
        Object.assign(school, nextSchool);
      }
    }

    // ── 2. Xử lý Ngành đào tạo ────────────────────────────────────────────────
    const allMajors = ctx ? ctx.majors : await repositories.catalogAdmin.listMajors();
    const trainingHint = String(input.trainingType ?? "");
    let rawMajorCode = str(input.majorCode, 40);
    if (!rawMajorCode && input.admissionCode) {
      const admCandidate = str(input.admissionCode, 40).trim();
      const cand = normalizeMajorCode(admCandidate, trainingHint);
      if (isMajorCode(cand)) {
        rawMajorCode = cand;
      }
    }

    const normalizedCandidateCode = normalizeMajorCode(rawMajorCode, trainingHint);
    const validMajorCode = isMajorCode(normalizedCandidateCode) ? normalizedCandidateCode : "";

    const allPrograms = ctx ? ctx.programs : await repositories.catalogAdmin.listPrograms();
    const admissionCode = normalizeAdmissionCode(str(input.admissionCode, 40));
    if (!admissionCode) {
      return { ok: false, status: 400, field: "admissionCode", message: "Mã xét tuyển không hợp lệ." } as const;
    }

    const existingProgram = input.id
      ? (ctx?.programById ? ctx.programById.get(input.id) : allPrograms.find((p) => p.id === input.id))
      : ctx?.programBySchoolAdmission
        ? ctx.programBySchoolAdmission.get(`${school.id}::${admissionCode}`)
        : allPrograms.find((p) => p.schoolId === school!.id && p.admissionCode.trim().toUpperCase() === admissionCode);

    if (input.id && (!existingProgram || existingProgram.schoolId !== school.id)) {
      return { ok: false, status: 409, field: "id", message: "ID chương trình không thuộc trường đã chọn." } as const;
    }
    const conflictingProgram = ctx?.programBySchoolAdmission
      ? ctx.programBySchoolAdmission.get(`${school.id}::${admissionCode}`)
      : allPrograms.find((p) => p.schoolId === school!.id && p.admissionCode.trim().toUpperCase() === admissionCode);
    if (conflictingProgram && conflictingProgram.id !== existingProgram?.id) {
      return { ok: false, status: 409, field: "admissionCode", message: "Mã xét tuyển đã tồn tại trong trường." } as const;
    }
    const finalAdmissionCode = admissionCode;

    // Tìm ngành hiện có theo O(1) index (ưu tiên mã ngành 7 số chuẩn, sau đó theo tên ngành chuẩn hóa)
    const findMajorFast = (): Major | undefined => {
      if (existingProgram) {
        return allMajors.find((m) => m.id === existingProgram.majorId);
      }
      if (rawMajorCode) {
        const upperRaw = rawMajorCode.toUpperCase();
        const byRaw = ctx?.majorByCode ? ctx.majorByCode.get(upperRaw) : allMajors.find((m) => m.code.trim().toUpperCase() === upperRaw);
        if (byRaw) return byRaw;
      }
      if (validMajorCode) {
        const byValid = ctx?.majorByCode ? ctx.majorByCode.get(validMajorCode) : allMajors.find((m) => m.code.trim().toUpperCase() === validMajorCode);
        if (byValid) return byValid;
      }
      const normName = normalizeMajorIdentity(rawMajorName);
      if (normName && !/^\d+$/.test(normName)) {
        const matches = ctx?.majorByNormName
          ? (ctx.majorByNormName.get(normName) ?? [])
          : allMajors.filter((m) => normalizeMajorIdentity(m.name) === normName);
        const compatible = validMajorCode
          ? matches.filter((m) => !m.code || m.code.trim().toUpperCase() === validMajorCode)
          : matches;
        const picked = pickMajorByTrainingHint(compatible, trainingHint || (ctx?.allowUncodedMajor ? "Đại học" : ""));
        if (picked) return picked;

        const baseTitle = normalizeMajorIdentity(rawMajorName.replace(/\([^)]*\)/g, " ").replace(/\s+-\s+.*$/, " "));
        if (baseTitle && baseTitle !== normName && !/^\d+$/.test(baseTitle)) {
          const baseMatches = ctx?.majorByNormName
            ? (ctx.majorByNormName.get(baseTitle) ?? [])
            : allMajors.filter((m) => normalizeMajorIdentity(m.name) === baseTitle);
          const baseCompatible = validMajorCode
            ? baseMatches.filter((m) => !m.code || m.code.trim().toUpperCase() === validMajorCode)
            : baseMatches;
          const pickedBase = pickMajorByTrainingHint(baseCompatible, trainingHint || (ctx?.allowUncodedMajor ? "Đại học" : ""));
          if (pickedBase) return pickedBase;
        }
      }
      return undefined;
    };

    let major = findMajorFast();
    let isNewMajor = false;

    if (!ctx?.allowUncodedMajor) {
      if (
        normalizedCandidateCode &&
        !isMajorCode(normalizedCandidateCode) &&
        (!major || major.code.trim().toUpperCase() !== normalizedCandidateCode.toUpperCase())
      ) {
        return {
          ok: false,
          status: 400,
          field: "majorCode",
          message: "Mã ngành phải gồm 7 chữ số, hoặc khớp với mã của ngành đã có. Mã xét tuyển riêng của trường cần nhập ở ô Mã xét tuyển.",
        } as const;
      }
      if (!major && !isMajorCode(normalizedCandidateCode)) {
        return {
          ok: false,
          status: 400,
          field: "majorCode",
          message: "Cần mã ngành chuẩn 7 số hoặc chọn ngành đã có; không tự tạo mã ngành giả.",
        } as const;
      }
    }

    // Nếu ngành đã tồn tại nhưng chưa có mã 7 số, và dòng hiện tại cung cấp mã 7 số chuẩn chưa ai dùng -> bổ sung mã ngành chuẩn!
    if (major && !major.code && validMajorCode) {
      const codeTaken = ctx?.majorByCode
        ? ctx.majorByCode.has(validMajorCode)
        : allMajors.some((m) => m.code.trim().toUpperCase() === validMajorCode);
      if (!codeTaken) {
        major.code = validMajorCode;
        ctx?.majorByCode?.set(validMajorCode, major);
        await queueMajorSave(ctx, major);
      }
    }

    if (!major) {
      isNewMajor = true;
      const groups = ctx?.majorGroups ?? (await repositories.majors.findGroups());
      // Chỉ lưu mã ngành vào bảng nganh_dao_tao khi đúng chuẩn 7 số Bộ GD&ĐT (không bắt đầu bằng 799) và chưa trùng;
      // các mã nội bộ trường (ACT02, BF1, 1...) lưu ở ma_xet_tuyen của chương trình và để ma_nganh = "" (NULL trong SQL).
      const codeAlreadyUsed =
        validMajorCode &&
        (ctx?.majorByCode
          ? ctx.majorByCode.has(validMajorCode)
          : allMajors.some((m) => m.code.trim().toUpperCase() === validMajorCode));
      const finalMajorCode = validMajorCode && !codeAlreadyUsed ? validMajorCode : "";

      const baseMajorSlug = slugify(rawMajorName) || (finalMajorCode ? `nganh-${finalMajorCode}` : "nganh-dao-tao");
      let majorSlug = baseMajorSlug;
      let majSlugCount = 2;
      const hasMajorSlug = (s: string) => (ctx?.majorSlugs ? ctx.majorSlugs.has(s) : allMajors.some((m) => m.slug === s));
      while (hasMajorSlug(majorSlug)) {
        majorSlug = `${baseMajorSlug}-${majSlugCount}`;
        majSlugCount++;
      }

      const majorId = createId("major");
      const groupId = inferMajorGroupId(rawMajorName, validMajorCode || rawMajorCode, groups);

      const newMajor: Major = {
        id: majorId,
        slug: majorSlug,
        code: finalMajorCode,
        name: rawMajorName,
        groupId,
        riasec: defaultRiasecForGroup(groupId),
        summary: `Ngành ${rawMajorName} đào tạo chuyên môn bậc ${isCollegeSchool ? "cao đẳng" : "đại học"}.`,
        description: "",
        custom: true,
        hidden: false,
      };
      await queueMajorSave(ctx, newMajor);
      if (ctx) {
        ctx.majors.push(newMajor);
        ctx.majorSlugs?.add(majorSlug);
        if (finalMajorCode) ctx.majorByCode?.set(finalMajorCode.toUpperCase(), newMajor);
        const normName = normalizeMajorIdentity(rawMajorName);
        if (normName && ctx.majorByNormName) {
          const list = ctx.majorByNormName.get(normName);
          if (list) list.push(newMajor);
          else ctx.majorByNormName.set(normName, [newMajor]);
        }
      }
      if (!ctx?.skipAudit) {
        await repositories.audit.append({
          id: randomUUID(),
          at: now(),
          actorId: actor.id,
          actorEmail: actor.email,
          programId: newMajor.id,
          targetType: "major",
          action: "create",
          changes: [{ field: "Ngành mới (Nhập tích hợp)", before: "—", after: `${newMajor.code || "Mã trường"} · ${newMajor.name}` }],
        });
      }
      major = newMajor;
    }

    // ── 3. Xử lý Chương trình, Điểm chuẩn & Học phí ────────────────────────────
    const isDuplicate = Boolean(existingProgram && !input.id);

    const scoreVal = cleanNum(input.score);
    if (scoreVal != null && (scoreVal < 0 || scoreVal > 30)) {
      return { ok: false, status: 400, field: "score", message: "Điểm chuẩn xét thang 30 phải từ 0 đến 30." } as const;
    }

    const tMin = cleanNum(input.tuitionMin) ?? 0;
    const tMax = cleanNum(input.tuitionMax) ?? (tMin > 0 ? tMin : 0);

    const combos = Array.isArray(input.combos)
      ? input.combos.map((c) => String(c).toUpperCase().trim()).filter(Boolean)
      : typeof input.combos === "string"
        ? String(input.combos).toUpperCase().split(/[\s,;/]+/).filter(Boolean)
        : [];

    const quota = cleanNum(input.quota) ?? 0;
    const campus = campusIn || school.campuses[0] || school.city;
    const resolvedTrainingType = parseProgramTrainingType(input.trainingType, rawMajorName);
    const rawSource = str(input.source, 280);
    const sourceUrl = /^https:\/\//i.test(rawSource) ? rawSource : null;
    const sourceText = sourceUrl ? "Tuyển sinh chính thức / Tuyensinh247" : rawSource || `Quản trị viên nhập (${targetYear})`;

    if (existingProgram) {
      let updatedCutoffs = [...existingProgram.cutoffs];
      if (scoreVal != null) {
        updatedCutoffs = [
          ...updatedCutoffs.filter((c) => c.year !== targetYear),
          { year: targetYear, score: Math.round(scoreVal * 100) / 100 },
        ].sort((a, b) => b.year - a.year);
      }

      const patch: Partial<Program> = {
        name: rawMajorName || existingProgram.name,
        admissionCode: finalAdmissionCode || existingProgram.admissionCode,
        trainingType: resolvedTrainingType || existingProgram.trainingType,
        campus: campus || existingProgram.campus,
        cutoffs: updatedCutoffs,
        tuitionMin: tMin > 0 ? tMin : existingProgram.tuitionMin,
        tuitionMax: tMax > 0 ? tMax : existingProgram.tuitionMax,
        quota: quota > 0 ? quota : existingProgram.quota,
        combos: combos.length ? combos : existingProgram.combos,
        updatedAt: now().slice(0, 7),
      };
      if (rawSource) {
        if (sourceUrl) patch.sourceUrl = sourceUrl;
        else patch.source = rawSource;
      }

      const isJustQueuedInsert = ctx?.insertedProgramIds
        ? ctx.insertedProgramIds.has(existingProgram.id)
        : ctx?.programsToInsert?.some((p) => p.id === existingProgram.id);

      if (!isJustQueuedInsert) {
        await repositories.programAdmin.patchProgram(existingProgram.id, patch, {
          id: randomUUID(),
          at: now(),
          actorId: actor.id,
          actorEmail: actor.email,
          programId: existingProgram.id,
          targetType: "program",
          action: "update",
          changes: [{ field: "Cập nhật tích hợp", before: "—", after: `${school.code} · ${rawMajorName}` }],
        });
      }
      Object.assign(existingProgram, patch);

      const scoreNote = scoreVal != null ? `điểm chuẩn ${targetYear}: ${scoreVal}` : "giữ nguyên điểm chuẩn";
      return {
        ok: true,
        action: "updated" as const,
        isDuplicate,
        programId: existingProgram.id,
        schoolId: school.id,
        schoolName: school.name,
        schoolCode: school.code,
        majorName: rawMajorName,
        admissionCode: existingProgram.admissionCode,
        isNewSchool,
        isNewMajor,
        hasScore: scoreVal != null || updatedCutoffs.length > 0,
        hasTuition: tMin > 0,
        message: isDuplicate
          ? `Báo trùng ngành: Trường ${school.shortName || school.code} đã có ngành "${existingProgram.name}" (Mã: ${existingProgram.admissionCode}) → Đã cập nhật thành công ${scoreNote} & thông tin mới!`
          : `Đã cập nhật ngành "${rawMajorName}" của ${school.shortName || school.code}.`,
      };
    } else {
      const programId = createId("program");

      const baseProgSlug = `${slugify(rawMajorName) || "chuong-trinh"}-${school.code.toLowerCase()}`;
      let slug = baseProgSlug;
      let slugCounter = 2;
      const hasProgSlug = (s: string) => (ctx?.programSlugs ? ctx.programSlugs.has(s) : allPrograms.some((p) => p.slug === s));
      while (hasProgSlug(slug)) {
        slug = `${baseProgSlug}-${slugCounter}`;
        slugCounter++;
      }

      const initialCutoffs: { year: number; score: number }[] = [];
      if (Array.isArray(input.cutoffs) && input.cutoffs.length > 0) {
        for (const c of input.cutoffs) {
          if (c.score != null && c.score > 0 && c.score <= 30 && c.year >= 2000) {
            initialCutoffs.push({ year: c.year, score: Math.round(c.score * 100) / 100 });
          }
        }
      } else if (scoreVal != null && scoreVal > 0) {
        initialCutoffs.push({ year: targetYear, score: Math.round(scoreVal * 100) / 100 });
      }
      initialCutoffs.sort((a, b) => b.year - a.year);

      const levelLabel = isCollegeSchool ? "Hệ Cao đẳng" : "Hệ Đại học";
      const noteSuffix = input.overviewNote ? ` Ghi chú: ${str(input.overviewNote, 200)}.` : "";

      const newProgram: Program = {
        id: programId,
        slug,
        schoolId: school.id,
        majorId: major.id,
        name: rawMajorName,
        admissionCode: finalAdmissionCode,
        trainingType: resolvedTrainingType,
        campus,
        combos: [...new Set(combos)],
        cutoffs: initialCutoffs,
        altCutoffs: [],
        tuitionMin: tMin,
        tuitionMax: tMax >= tMin ? tMax : tMin,
        durationYears: isCollegeSchool ? 3 : 4,
        quota: quota > 0 ? quota : 0,
        competition: scoreVal && scoreVal >= 25 ? "Cao" : scoreVal && scoreVal >= 19 ? "Trung bình" : "Thấp",
        methods: [
          {
            key: "thpt",
            name: "Xét điểm thi tốt nghiệp THPT",
            desc: "Theo điểm thi tốt nghiệp THPT.",
            requirement: scoreVal != null ? `${scoreVal} điểm` : "Chờ công bố",
            tag: "Điểm thi",
          },
        ],
        overview: `${levelLabel} · Chương trình ${rawMajorName} tại ${school.name}.${noteSuffix}`,
        updatedAt: now().slice(0, 7),
        source: sourceText,
        sourceUrl,
      };

      if (ctx?.programsToInsert) {
        ctx.programsToInsert.push(newProgram);
        ctx.programs.push(newProgram);
        ctx.programById?.set(programId, newProgram);
        ctx.programSlugs?.add(slug);
        ctx.programBySchoolAdmission?.set(`${school.id}::${finalAdmissionCode}`, newProgram);
        ctx.insertedProgramIds?.add(programId);
      } else {
        await repositories.catalogAdmin.createProgram(newProgram);
        if (ctx) {
          ctx.programs.push(newProgram);
          ctx.programById?.set(programId, newProgram);
          ctx.programSlugs?.add(slug);
          ctx.programBySchoolAdmission?.set(`${school.id}::${finalAdmissionCode}`, newProgram);
        }
      }

      if (!ctx?.skipAudit) {
        await repositories.audit.append({
          id: randomUUID(),
          at: now(),
          actorId: actor.id,
          actorEmail: actor.email,
          programId,
          targetType: "program",
          action: "create",
          changes: [{ field: "Chương trình mới (Nhập tích hợp)", before: "—", after: `${admissionCode} · ${rawMajorName} – ${school.shortName}` }],
        });
      }

      return {
        ok: true,
        action: "created" as const,
        isDuplicate: false,
        programId,
        schoolId: school.id,
        schoolName: school.name,
        schoolCode: school.code,
        majorName: rawMajorName,
        admissionCode,
        isNewSchool,
        isNewMajor,
        hasScore: scoreVal != null || initialCutoffs.length > 0,
        hasTuition: tMin > 0,
        message: `Đã thêm mới ngành "${rawMajorName}" vào ${school.shortName || school.code}.`,
      };
    }
  },

  /**
   * Sửa nhanh điểm và học phí trực tiếp (Quick In-Place Edit).
   */
  async quickUpdate(
    actor: PublicUser,
    programId: string,
    data: { score?: number | null; tuitionMin?: number | null; tuitionMax?: number | null; year?: number },
  ) {
    const program = await repositories.catalogAdmin.getProgram(programId);
    if (!program) return { ok: false, status: 404, message: "Không tìm thấy chương trình." } as const;

    const currentYear = new Date().getFullYear();
    const year = data.year && data.year >= 2020 ? data.year : currentYear;
    const patch: Partial<Program> = { updatedAt: now().slice(0, 7) };
    const changes: { field: string; before: string; after: string }[] = [];

    if (data.score !== undefined) {
      let cutoffs = [...program.cutoffs];
      if (data.score == null) {
        cutoffs = cutoffs.filter((c) => c.year !== year);
        changes.push({ field: `Điểm chuẩn ${year}`, before: String(program.cutoffs.find((c) => c.year === year)?.score ?? "—"), after: "Chưa công bố" });
      } else {
        const val = Math.round(Number(data.score) * 100) / 100;
        if (val < 0 || val > 30) return { ok: false, status: 400, message: "Điểm chuẩn phải từ 0 đến 30." } as const;
        cutoffs = [...cutoffs.filter((c) => c.year !== year), { year, score: val }].sort((a, b) => b.year - a.year);
        changes.push({ field: `Điểm chuẩn ${year}`, before: String(program.cutoffs.find((c) => c.year === year)?.score ?? "—"), after: String(val) });
      }
      patch.cutoffs = cutoffs;
    }

    if (data.tuitionMin !== undefined) {
      const tMin = data.tuitionMin == null ? 0 : Number(data.tuitionMin);
      const tMax = data.tuitionMax == null ? tMin : Number(data.tuitionMax);
      if (tMin < 0 || tMax < tMin) return { ok: false, status: 400, message: "Học phí không hợp lệ." } as const;
      patch.tuitionMin = tMin;
      patch.tuitionMax = tMax;
      changes.push({ field: "Học phí", before: `${program.tuitionMin}–${program.tuitionMax}`, after: `${tMin}–${tMax}` });
    }

    await repositories.programAdmin.patchProgram(programId, { ...patch }, {
      id: randomUUID(),
      at: now(),
      actorId: actor.id,
      actorEmail: actor.email,
      programId,
      targetType: "program",
      action: "update",
      changes: changes.length ? changes : [{ field: "Sửa nhanh", before: "—", after: "Cập nhật" }],
    });

    return { ok: true, message: "Cập nhật thành công." };
  },

  /**
   * Lấy danh sách tổng hợp Trường · Ngành · Điểm · Học phí kèm cờ thiếu thông tin.
   */
  async getFormOptions() {
    const [schools, majors] = await Promise.all([
      repositories.catalogAdmin.listSchools(),
      repositories.catalogAdmin.listMajors(),
    ]);
    return { schools, majors };
  },

  async listAll(filter?: { status?: "all" | "missing_score" | "missing_tuition" | "complete"; q?: string }): Promise<UnifiedRowItem[]> {
    const [schools, majors, programs] = await Promise.all([
      repositories.catalogAdmin.listSchools(),
      repositories.catalogAdmin.listMajors(),
      repositories.catalogAdmin.listPrograms(),
    ]);

    const schoolMap = new Map(schools.map((s) => [s.id, s]));
    const majorMap = new Map(majors.map((m) => [m.id, m]));
    const currentYear = new Date().getFullYear();

    const rows: UnifiedRowItem[] = programs.map((p) => {
      const school = schoolMap.get(p.schoolId);
      const major = majorMap.get(p.majorId);
      const latestCutoff = p.cutoffs?.[0] ?? null;
      const latestScore = latestCutoff ? latestCutoff.score : null;
      const latestYear = latestCutoff ? latestCutoff.year : currentYear;

      const missingScore = latestScore == null || latestScore <= 0;
      const missingTuition = !p.tuitionMin || p.tuitionMin <= 0;
      const isComplete = !missingScore && !missingTuition;

      return {
        id: p.id,
        schoolId: p.schoolId,
        schoolCode: school?.code ?? "—",
        schoolName: school?.name ?? "—",
        schoolCity: school?.city ?? "—",
        campus: p.campus || school?.campuses?.[0] || school?.city || "—",
        majorId: p.majorId,
        majorCode: major?.code ?? "—",
        majorName: p.name || major?.name || "—",
        admissionCode: p.admissionCode || "—",
        latestYear,
        latestScore,
        tuitionMin: p.tuitionMin ?? 0,
        tuitionMax: p.tuitionMax ?? 0,
        combos: p.combos ?? [],
        quota: p.quota ?? 0,
        missingScore,
        missingTuition,
        isComplete,
        updatedAt: p.updatedAt || "",
      };
    });

    // Lọc theo điều kiện
    let res = rows;
    if (filter?.status === "missing_score") {
      res = res.filter((r) => r.missingScore);
    } else if (filter?.status === "missing_tuition") {
      res = res.filter((r) => r.missingTuition);
    } else if (filter?.status === "complete") {
      res = res.filter((r) => r.isComplete);
    }

    if (filter?.q) {
      const qNorm = normalizeVi(filter.q.trim().toLowerCase());
      res = res.filter((r) =>
        normalizeVi(`${r.schoolCode} ${r.schoolName} ${r.majorName} ${r.admissionCode} ${r.schoolCity}`).toLowerCase().includes(qNorm),
      );
    }

    return res;
  },
};
