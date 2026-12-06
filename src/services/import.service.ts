/**
 * SERVICE LAYER — A07 Nhập & Kiểm duyệt dữ liệu.
 * Tải CSV/XLSX → kiểm tra từng dòng → sửa trực tiếp → xác nhận → công bố các dòng hợp lệ.
 * Hỗ trợ nhập tích hợp Trường · Cơ sở · Ngành · Điểm chuẩn · Học phí:
 *   - Thông tin chưa có (điểm chuẩn, học phí, tổ hợp) vẫn cho nhập và công bố (lưu chờ bổ sung sau).
 *   - Mã xét tuyển là khóa; mã trường dùng để phân biệt mã trùng giữa các trường.
 *   - Trường và ngành mới tự động được tạo, kể cả khi tên đang để trống.
 *   - Có thể tải file Excel mẫu đầy đủ để nhập và bổ sung dần.
 */
import { withAtomicResult } from "@database/client";
import { isMajorCode } from "@database/identity";
import { randomUUID } from "node:crypto";
import ExcelJS from "exceljs";
import type { AdmissionMethod, AdmissionMethodKey, AdmissionStatus, MethodCutoff, Program, ProgramYearData, PublicUser } from "../domain/types";
import { PROVINCE_REGION, normalizeProvince, parseRegionHint } from "../domain/provinces";
import { invalidateChatbotKbCache, invalidateOnetRiasecCache, repositories } from "@database/repositories";
import { afterCommit } from "@database/client";
import { MAX_SHEET_ROWS, parseCsv, parseXlsx } from "../lib/sheet";
import {
  COLUMN_ALIASES,
  IMPORT_COLUMNS,
  mapTableToImportRows,
  type ImportColumn,
  type ImportRowData,
} from "../domain/import-columns";
import {
  parseProgramTrainingType,
  parseSchoolType,
  sanitizeLogoUrl,
  sanitizeWebsiteUrl,
  unifiedEntryService,
  type UnifiedEntryContext,
} from "./unified-entry.service";
import { normalizeVi } from "../lib/text";
import { normalizeAdmissionCode, normalizeMajorCode, resolveMajorForImport, normalizeMajorIdentity } from "./major-mapping.service";

type Fail = { ok: false; status: number; field?: string; message: string };
const now = () => new Date().toISOString();

export { IMPORT_COLUMNS, COLUMN_ALIASES, type ImportColumn, type ImportRowData };

/** Đọc trạng thái tuyển sinh từ ô Excel: null = để trống, undefined = giá trị không nhận ra. */
export function parseAdmissionStatus(raw: string | undefined): AdmissionStatus | null | undefined {
  const v = normalizeVi(String(raw ?? "")).replace(/[^a-z0-9 -]+/g, " ").replace(/\s+/g, " ").trim();
  if (!v) return null;
  if (v === "dang-tuyen" || v.includes("dang tuyen") || v === "mo" || v.includes("con tuyen")) return "dang-tuyen";
  if (v === "tam-dung" || v.includes("tam dung") || v.includes("tam ngung")) return "tam-dung";
  if (v === "ngung-tuyen" || v.includes("ngung tuyen") || v.includes("dung tuyen") || v.includes("khong tuyen")) return "ngung-tuyen";
  if (v === "chua-cong-bo" || v.includes("chua cong bo") || v.includes("chua co")) return "chua-cong-bo";
  return undefined;
}

type YearPatch = { tuitionMin?: number | null; tuitionMax?: number | null; quota?: number | null; status?: AdmissionStatus };

/** Gom các dòng nhập của một chương trình thành dữ liệu theo năm; dòng sau ghi đè dòng trước, ô trống không xoá dữ liệu cũ. */
export function collectYearPatches(rows: { data: Pick<ImportRowData, "nam" | "hoc_phi_min" | "hoc_phi_max" | "chi_tieu" | "trang_thai"> }[], fallbackYear = new Date().getFullYear()): Map<number, YearPatch> {
  const byYear = new Map<number, YearPatch>();
  for (const { data } of rows) {
    const year = Number(data.nam) || fallbackYear;
    const tuitionMin = data.hoc_phi_min ? num(data.hoc_phi_min) : null;
    const tuitionMax = data.hoc_phi_max ? num(data.hoc_phi_max) : tuitionMin;
    const quota = data.chi_tieu ? num(data.chi_tieu) : null;
    const status = parseAdmissionStatus(data.trang_thai) ?? undefined;
    if (tuitionMin == null && quota == null && !status) continue;
    const cur = byYear.get(year) ?? {};
    if (tuitionMin != null) { cur.tuitionMin = tuitionMin; cur.tuitionMax = tuitionMax ?? tuitionMin; }
    if (quota != null) cur.quota = quota;
    if (status) cur.status = status;
    byYear.set(year, cur);
  }
  return byYear;
}

/** Trộn dữ liệu nhập vào dữ liệu theo năm đã có để các trường không được nhập giữ nguyên. */
export function mergeYearData(programId: string, patches: Map<number, YearPatch>, existing: ProgramYearData[]): ProgramYearData[] {
  const old = new Map(existing.filter((r) => r.programId === programId).map((r) => [r.year, r]));
  return [...patches].map(([year, p]) => {
    const prev = old.get(year);
    return {
      programId,
      year,
      tuitionMin: p.tuitionMin !== undefined ? p.tuitionMin : prev?.tuitionMin ?? null,
      tuitionMax: p.tuitionMax !== undefined ? p.tuitionMax : prev?.tuitionMax ?? null,
      quota: p.quota !== undefined ? p.quota : prev?.quota ?? null,
      status: p.status ?? prev?.status ?? "chua-cong-bo",
      note: prev?.note ?? "",
    };
  });
}

export const REQUIRED_COLUMNS: ImportColumn[] = ["ma_xet_tuyen"];

/** Mã trường có thể lặp; chỉ cặp trường + ID ngành phải duy nhất. Năm không thuộc khóa ID ngành. */
export function importIdentityKey(data: Pick<ImportRowData, "ma_truong" | "ma_xet_tuyen">, resolvedSchoolId?: string): string {
  return `${(resolvedSchoolId || data.ma_truong).trim().toUpperCase()}::${data.ma_xet_tuyen.trim().toUpperCase()}`;
}

export function importMethodIdentity(value: string): string {
  return normalizeVi(value || "Điểm thi THPT").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}

/** Một dòng chỉ bị trùng khi đồng thời trùng trường, ID ngành và phương thức xét tuyển. */
export function importRowIdentityKey(
  data: Pick<ImportRowData, "ma_truong" | "ma_xet_tuyen" | "phuong_thuc">,
  resolvedSchoolId?: string,
): string {
  return `${importIdentityKey(data, resolvedSchoolId)}::${importMethodIdentity(data.phuong_thuc)}`;
}

/** Chuẩn hóa danh sách mã tổ hợp về dạng chuẩn 3 ký tự A00..Z99 (hỗ trợ cả viết tắt A1 -> A01, D1 -> D01, X26: -> X26). */
export function extractStandardComboCodes(value: string): string[] {
  const out = new Set<string>();
  for (const raw of value.toUpperCase().split(/[\s,;/|]+/)) {
    const token = raw.replace(/^[^A-Z0-9]+|[^A-Z0-9]+$/g, "");
    if (!token) continue;
    if (/^[A-Z][0-9]{2}$/.test(token)) {
      out.add(token);
    } else if (/^[ABCDHVXM][0-9]$/.test(token)) {
      out.add(`${token[0]}0${token[1]}`);
    }
  }
  return [...out];
}

export function filterKnownComboCodes(value: string, knownCodes: ReadonlySet<string>): string[] {
  return extractStandardComboCodes(value).filter((combo) => knownCodes.has(combo) || /^[A-Z][0-9]{2}$/.test(combo));
}

export interface ImportRow {
  line: number;
  data: ImportRowData;
  errors: { field: ImportColumn | "row"; message: string }[];
  warnings: { field: ImportColumn | "row"; message: string }[];
  action: "create" | "update" | null;
  programId: string | null;
  label: string | null;
}

export interface ImportPreview {
  fileName: string;
  rows: ImportRow[];
  summary: { total: number; valid: number; errors: number; warnings: number; create: number; update: number; skipped: number };
}

const clean = (v: unknown) => String(v ?? "").replace(/[\u0000-\u001F\u007F]/g, " ").replace(/\s+/g, " ").trim().slice(0, 300);
const num = (v: string) => {
  const t = v.trim();
  if (!t || /^(\(.*\)|-|chờ|chưa|tba|n\/a|none|null|đang cập nhật)/i.test(t)) return null;
  const n = Number(t.replace(/\s/g, "").replace(",", "."));
  return Number.isFinite(n) ? n : null;
};

const IMPORT_METHOD_MAX: Record<AdmissionMethodKey, number> = {
  thpt: 30,
  hocba: 30,
};

function importMethodKey(value: string): AdmissionMethodKey | null {
  const trimmed = value.trim();
  if (!trimmed) return "thpt";
  // Chuỗi liệt kê nhiều phương thức cách nhau bằng dấu ";" (VD: "Điểm thi THPT; Điểm học bạ THPT") -> xử lý tách riêng ở collectImportDetails
  if (trimmed.includes(";")) return null;

  const method = importMethodIdentity(trimmed);
  if (
    method.includes("ket hop") ||
    method.includes("dgnl") ||
    method.includes("dgtd") ||
    method.includes("v sat") ||
    method.includes("vsat") ||
    method.includes("chung chi") ||
    method.includes("xet tuyen thang") ||
    method.includes("uu tien") ||
    method.includes("nang khieu") ||
    method.includes("de an rieng") ||
    method.includes("xet tuyen rieng")
  ) {
    return null;
  }
  if (method.includes("hoc ba")) return "hocba";
  if (method.includes("thpt") || method.includes("tot nghiep")) return "thpt";
  return null;
}

function importMethodScore(data: ImportRowData, method: AdmissionMethodKey): number | null {
  const s30 = num(data.diem_chuan);
  if (s30 != null && s30 > 0 && s30 <= IMPORT_METHOD_MAX[method]) return s30;
  const raw = num(data.diem_rieng);
  if (raw != null && raw > 0 && raw <= IMPORT_METHOD_MAX[method]) return raw;
  return null;
}

function inferCustomMethodMeta(name: string): { desc: string; tag: string } {
  const norm = importMethodIdentity(name);
  if (norm.includes("dgnl")) return { desc: "Xét kết quả kỳ thi Đánh giá năng lực.", tag: "ĐGNL" };
  if (norm.includes("dgtd") || norm.includes("tsa")) return { desc: "Xét kết quả kỳ thi Đánh giá tư duy.", tag: "ĐGTD" };
  if (norm.includes("v sat") || norm.includes("vsat")) return { desc: "Xét kết quả kỳ thi đánh giá đầu vào V-SAT.", tag: "V-SAT" };
  if (norm.includes("ket hop")) return { desc: "Xét tuyển kết hợp theo đề án tuyển sinh của trường.", tag: "Kết hợp" };
  if (norm.includes("chung chi")) return { desc: "Xét chứng chỉ quốc tế (SAT, ACT, IELTS, A-Level...).", tag: "Chứng chỉ" };
  if (norm.includes("xet tuyen thang") || norm.includes("uu tien")) {
    return { desc: "Xét tuyển thẳng và ưu tiên xét tuyển theo quy chế Bộ GD&ĐT / đề án trường.", tag: "Tuyển thẳng" };
  }
  if (norm.includes("nang khieu")) return { desc: "Xét kết hợp điểm thi môn năng khiếu.", tag: "Năng khiếu" };
  return { desc: "Phương thức xét tuyển theo đề án của trường.", tag: "Khác" };
}

/** Đọc file thành dòng dữ liệu theo tên cột (hỗ trợ tiếng Việt và tiếng Anh). */
export async function readSheet(fileName: string, content: string): Promise<{ ok: true; rows: ImportRowData[]; headerLineOffset?: number } | Fail> {
  const lower = fileName.toLowerCase();
  let table: string[][];
  try {
    if (lower.endsWith(".xlsx")) table = await parseXlsx(Buffer.from(content, "base64"));
    else if (lower.endsWith(".csv") || lower.endsWith(".txt") || lower.endsWith(".tsv")) table = parseCsv(content);
    else return { ok: false, status: 400, field: "file", message: "Chỉ hỗ trợ file Excel (.xlsx) hoặc CSV (.csv / .tsv / .txt)." };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    if (msg === "not-zip") {
      return { ok: false, status: 400, field: "file", message: "Không đọc được file .xlsx. Nếu đây là file .xls cũ (Excel 97-2003), vui lòng mở trong Excel và lưu thành .xlsx hoặc .csv rồi thử lại." };
    }
    return { ok: false, status: 400, field: "file", message: "Không đọc được file. Kiểm tra định dạng (CSV UTF-8 hoặc Excel .xlsx)." };
  }

  return mapTableToImportRows(table);
}

function toStubProgram(item: {
  id: string;
  slug: string;
  schoolId: string;
  majorId: string;
  name: string;
  admissionCode: string;
}): Program {
  return {
    id: item.id,
    slug: item.slug,
    schoolId: item.schoolId,
    majorId: item.majorId,
    name: item.name,
    admissionCode: item.admissionCode,
    trainingType: "Chính quy",
    campus: "",
    combos: [],
    cutoffs: [],
    altCutoffs: [],
    tuitionMin: 0,
    tuitionMax: 0,
    durationYears: 4,
    quota: 0,
    competition: "Trung bình",
    methods: [],
    overview: "",
    updatedAt: "",
    source: "",
    sourceUrl: null,
  };
}

function isMockedFn(fn: unknown): boolean {
  return Boolean((fn as { mock?: unknown } | undefined)?.mock);
}

async function context() {
  const hasMocks =
    isMockedFn(repositories.catalogAdmin.listSchools) ||
    isMockedFn(repositories.catalogAdmin.listMajors) ||
    isMockedFn(repositories.catalogAdmin.listPrograms) ||
    isMockedFn(repositories.catalog.findCombos);

  let schools: Awaited<ReturnType<typeof repositories.catalogAdmin.listSchools>>;
  let majors: Awaited<ReturnType<typeof repositories.catalogAdmin.listMajors>>;
  let programs: Program[];
  let comboCodesSet: Set<string>;
  let groups: Awaited<ReturnType<typeof repositories.majors.findGroups>> | null = null;

  if (!hasMocks && typeof repositories.catalogAdmin.getImportContextBundle === "function") {
    const bundle = await repositories.catalogAdmin.getImportContextBundle();
    schools = bundle.schools;
    majors = bundle.majors;
    programs = bundle.programs.map(toStubProgram);
    comboCodesSet = new Set(bundle.comboCodes.map((c) => c.toUpperCase()));
    groups = bundle.groups;
  } else {
    const [s, m, p, c] = await Promise.all([
      repositories.catalogAdmin.listSchools(),
      repositories.catalogAdmin.listMajors(),
      repositories.catalogAdmin.listPrograms(),
      repositories.catalog.findCombos(),
    ]);
    schools = s;
    majors = m;
    programs = p;
    comboCodesSet = new Set(c.map((item) => item.code.toUpperCase()));
  }
  const schoolByCode = new Map(schools.map((school) => [school.code.toUpperCase(), school]));
  const schoolById = new Map(schools.map((school) => [school.id, school]));
  const schoolByName = new Map<string, (typeof schools)[number]>();
  for (const school of schools) {
    schoolByName.set(normalizeVi(school.name).toLowerCase(), school);
    schoolByName.set(normalizeVi(school.shortName).toLowerCase(), school);
  }
  const programById = new Map(programs.map((program) => [program.id, program]));
  const programBySchoolAdmission = new Map(
    programs.map((program) => [`${program.schoolId}::${program.admissionCode.toUpperCase()}`, program]),
  );
  const programsByAdmission = new Map<string, typeof programs>();
  for (const program of programs) {
    const code = program.admissionCode.toUpperCase();
    const matches = programsByAdmission.get(code);
    if (matches) matches.push(program);
    else programsByAdmission.set(code, [program]);
  }
  const majorByName = new Map(majors.map((major) => [normalizeMajorIdentity(major.name), major]));
  const majorByCode = new Map(majors.map((major) => [major.code.trim().toUpperCase(), major]));
  return {
    schools,
    majors,
    programs,
    groups,
    comboCodes: comboCodesSet,
    schoolByCode,
    schoolById,
    schoolByName,
    programById,
    programBySchoolAdmission,
    programsByAdmission,
    majorByName,
    majorByCode,
  };
}

type Ctx = Awaited<ReturnType<typeof context>>;

function validateRows(input: ImportRowData[], ctx: Ctx, startLine = 2): ImportRow[] {
  const seen = new Map<string, { line: number; rowIndex: number }>();
  const currentYear = new Date().getFullYear();
  const outRows: ImportRow[] = [];

  for (let i = 0; i < input.length; i++) {
    const raw = input[i];
    const rowLine = startLine + i;
    const data = Object.fromEntries(
      IMPORT_COLUMNS.map((column) => [column, clean((raw as Partial<ImportRowData>)?.[column])]),
    ) as ImportRowData;
    const errors: ImportRow["errors"] = [];
    const warnings: ImportRow["warnings"] = [];

    let code = normalizeAdmissionCode(data.ma_xet_tuyen || data.ma_nganh);
    if (!code && data.ma_truong && data.ten_chuong_trinh) {
      code = normalizeAdmissionCode(data.ten_chuong_trinh).slice(0, 26) || "DE-AN-RIENG";
    }
    data.ma_xet_tuyen = code;

    if (!code || /^(\(.*\)|-|chờ|chưa|tba|n\/a|trống)/i.test(code)) {
      errors.push({ field: "ma_xet_tuyen", message: "Thiếu mã ngành / mã xét tuyển" });
    } else if (!/^[A-Z0-9_.-]{1,40}$/i.test(code)) {
      errors.push({ field: "ma_xet_tuyen", message: "Mã xét tuyển chỉ gồm chữ, số, dấu gạch hoặc chấm (1–40 ký tự)" });
    }

    if (!data.ma_nganh) {
      const normalizedFromCode = normalizeMajorCode(code, data.he_dao_tao);
      if (isMajorCode(normalizedFromCode)) data.ma_nganh = normalizedFromCode;
    }

    let schoolCode = normalizeAdmissionCode(data.ma_truong).slice(0, 15);
    let school = schoolCode ? ctx.schoolByCode.get(schoolCode) : undefined;

    if (!school && !schoolCode && data.ten_truong) {
      const normalizedSchoolName = normalizeVi(data.ten_truong).toLowerCase();
      school = ctx.schoolByName.get(normalizedSchoolName);
      if (school) {
        schoolCode = school.code.toUpperCase();
        data.ma_truong = schoolCode;
      }
    }

    if (!school && !schoolCode && code) {
      const matches = ctx.programsByAdmission.get(code) ?? [];
      const schoolIds = new Set(matches.map((program) => program.schoolId));
      if (schoolIds.size === 1) {
        school = ctx.schoolById.get(matches[0].schoolId);
        if (school) {
          schoolCode = school.code.toUpperCase();
          data.ma_truong = schoolCode;
        }
      } else if (schoolIds.size > 1) {
        errors.push({
          field: "ma_truong",
          message: `Mã xét tuyển "${code}" có ở nhiều trường; cần nhập mã trường để xác định đúng bản ghi`,
        });
      }
    }

    const canonicalCity = normalizeProvince(data.tinh_thanh, data.vung_mien);
    if (canonicalCity) {
      if (data.tinh_thanh && data.tinh_thanh !== canonicalCity && !data.co_so) {
        data.co_so = data.tinh_thanh;
      }
      data.tinh_thanh = canonicalCity;
    }

    if (!schoolCode) {
      errors.push({ field: "ma_truong", message: "Cần mã trường do trường công bố; không tự sinh mã từ tên." });
    }
    if (!school && !canonicalCity) {
      errors.push({ field: "tinh_thanh", message: "Cần tỉnh/thành phố hoặc vùng miền cho trường mới." });
    } else if (!school) {
      warnings.push({
        field: "ma_truong",
        message: data.ten_truong
          ? `Trường mới sẽ được tạo tự động: "${data.ten_truong}"`
          : `Chưa có tên trường; sẽ tạm tạo theo mã "${schoolCode}" và cho phép bổ sung sau`,
      });
    }

    const existing = school && code ? ctx.programBySchoolAdmission.get(`${school.id}::${code}`) : undefined;

    if (existing) {
      warnings.push({
        field: "ma_xet_tuyen",
        message: `Đã tìm thấy ID "${code}" tại ${school?.shortName || school?.code}; hệ thống sẽ cập nhật các ô có dữ liệu và giữ nguyên các ô để trống`,
      });
    } else if (!data.ten_chuong_trinh) {
      warnings.push({
        field: "ten_chuong_trinh",
        message: `Chưa có tên chương trình; tạm dùng mã "${code || "chưa có mã"}" và bổ sung sau`,
      });
    }

    if (!data.nam) data.nam = String(currentYear);
    const parsedYear = num(data.nam);
    const targetYear = parsedYear ?? currentYear;
    if (parsedYear == null || !Number.isInteger(parsedYear) || targetYear < 2000 || targetYear > currentYear + 2) {
      errors.push({ field: "nam", message: `Năm tuyển sinh không hợp lệ (2000–${currentYear + 2})` });
    }

    const score = num(data.diem_chuan);
    if (!data.diem_chuan) {
      warnings.push({
        field: "diem_chuan",
        message: existing ? "Chưa nhập điểm chuẩn thang 30 — giữ dữ liệu hiện tại" : "Chưa có điểm chuẩn thang 30 (bổ sung sau)",
      });
    } else if (score == null || score <= 0) {
      errors.push({ field: "diem_chuan", message: "Điểm chuẩn không hợp lệ" });
    } else if (score > 30) {
      errors.push({ field: "diem_chuan", message: "Điểm chuẩn thang 30 không được vượt quá 30" });
    }

    const method = importMethodKey(data.phuong_thuc);
    if (data.diem_rieng) {
      const rawMethodNum = num(data.diem_rieng);
      if (rawMethodNum == null || rawMethodNum <= 0 || rawMethodNum > 2000) {
        errors.push({ field: "diem_rieng", message: "Điểm chuẩn gốc không hợp lệ (0–2000)" });
      } else if (method && score == null && rawMethodNum > IMPORT_METHOD_MAX[method]) {
        warnings.push({
          field: "diem_rieng",
          message: `Điểm gốc ${rawMethodNum} theo thang riêng (> ${IMPORT_METHOD_MAX[method]}); hệ thống lưu vào điều kiện phương thức`,
        });
      }
    }

    const tuitionMin = num(data.hoc_phi_min);
    const tuitionMax = data.hoc_phi_max ? num(data.hoc_phi_max) : tuitionMin;
    if (!data.hoc_phi_min) {
      warnings.push({
        field: "hoc_phi_min",
        message: existing ? "Chưa nhập học phí — giữ dữ liệu hiện tại" : "Chưa có học phí (bổ sung sau)",
      });
    } else if (
      tuitionMin == null ||
      tuitionMin < 0 ||
      tuitionMin > 2000 ||
      tuitionMax == null ||
      tuitionMax < tuitionMin ||
      tuitionMax > 2000
    ) {
      errors.push({ field: "hoc_phi_min", message: "Học phí (triệu/năm) không hợp lệ" });
    }

    const quota = num(data.chi_tieu);
    if (data.chi_tieu) {
      if (quota == null || !Number.isInteger(quota) || quota < 0) {
        errors.push({ field: "chi_tieu", message: "Chỉ tiêu phải là số nguyên không âm" });
      } else if (quota > 100000) {
        data.chi_tieu = "";
        warnings.push({
          field: "chi_tieu",
          message: `Giá trị "${quota}" vượt ngưỡng chỉ tiêu (> 100.000, có thể là học phí VNĐ bị lệch cột nguồn); tạm để trống chỉ tiêu`,
        });
      }
    }

    if (parseAdmissionStatus(data.trang_thai) === undefined) {
      errors.push({
        field: "trang_thai",
        message: "Trạng thái không nhận ra; dùng: Đang tuyển sinh, Tạm dừng tuyển sinh, Ngừng tuyển sinh hoặc Chưa công bố",
      });
    }

    const combos = data.to_hop ? extractStandardComboCodes(data.to_hop) : [];

    let major = null as Ctx["majors"][number] | null;
    if (!existing) {
      const resolved = resolveMajorForImport(ctx.majors, data.ten_chuong_trinh, data.ma_nganh, data.he_dao_tao);
      major = resolved.major ?? null;
      if (resolved.ambiguous) {
        errors.push({
          field: "ma_nganh",
          message: "Tên ngành trùng với nhiều ngành đã có; cần nhập mã ngành chuẩn 7 số để phân biệt.",
        });
      } else {
        if (resolved.code !== data.ma_nganh) {
          if (major || isMajorCode(resolved.code)) {
            warnings.push({
              field: "ma_nganh",
              message: `Đã chuẩn hóa mã "${data.ma_nganh || "trống"}" sang ngành "${major?.name || data.ten_chuong_trinh}" (${resolved.code || "chưa có mã chuẩn"}); giữ nguyên mã xét tuyển "${code}".`,
            });
          }
          data.ma_nganh = resolved.code;
        }
        if (!major && !isMajorCode(data.ma_nganh) && !data.ten_chuong_trinh.trim()) {
          errors.push({
            field: "ma_nganh",
            message: "Cần có tên ngành đào tạo hoặc mã ngành chuẩn 7 số.",
          });
        }
      }
    }

    if (!data.nguon) warnings.push({ field: "nguon", message: "Chưa ghi nguồn (bổ sung sau)" });
    else if (!/^https:\/\/[^\s/]+\.edu\.vn(\/|$)/i.test(data.nguon)) {
      warnings.push({ field: "nguon", message: "Nguồn tham khảo tuyển sinh (chưa phải https .edu.vn)" });
    }

    if (existing && score != null) {
      const previousScore = existing.cutoffs.find((cutoff) => cutoff.year === targetYear - 1)?.score;
      if (previousScore != null && Math.abs(score - previousScore) > 2) {
        warnings.push({ field: "diem_chuan", message: `Chênh ${(score - previousScore).toFixed(2)} điểm so với năm trước` });
      }
    }

    const dedupeKey = importRowIdentityKey(data, school?.id ?? schoolCode);
    let duplicateLine = false;
    const prevEntry = code ? seen.get(dedupeKey) : undefined;
    if (prevEntry) {
      duplicateLine = true;
      // Gộp các tổ hợp môn của dòng cùng phương thức vào dòng gốc để không mất tổ hợp (VD: các trường tách dòng theo tổ hợp)
      const primaryRow = outRows[prevEntry.rowIndex];
      if (primaryRow && combos.length > 0) {
        const mergedCombos = new Set(primaryRow.data.to_hop.split(/\s+/).filter(Boolean));
        for (const c of combos) mergedCombos.add(c);
        primaryRow.data.to_hop = [...mergedCombos].join(" ");
      }
      warnings.push({
        field: "row",
        message: `Đã gộp tổ hợp & bỏ qua dòng trùng: trường "${schoolCode}", mã "${code}", phương thức "${data.phuong_thuc || "Điểm thi THPT"}" (cùng dòng ${prevEntry.line})`,
      });
    } else if (code) {
      seen.set(dedupeKey, { line: rowLine, rowIndex: outRows.length });
    }

    const isValid = errors.length === 0;
    outRows.push({
      line: rowLine,
      data: { ...data, ma_truong: schoolCode, ma_xet_tuyen: code, to_hop: combos.join(" ") },
      errors,
      warnings,
      action: isValid && !duplicateLine ? (existing ? "update" : "create") : null,
      programId: existing?.id ?? null,
      label: existing
        ? `${existing.name} – ${school?.shortName || school?.code || ""} (khớp ID, sẽ cập nhật)`
        : major && school
          ? `${data.ten_chuong_trinh || major.name} – ${school.shortName}`
          : data.ten_chuong_trinh || code,
    });
  }

  return outRows;
}

function mergeImportRows(rows: ImportRow[]): ImportRowData {
  const merged = Object.fromEntries(IMPORT_COLUMNS.map((column) => [column, ""])) as ImportRowData;
  const combos = new Set<string>();
  for (const row of rows) {
    for (const column of IMPORT_COLUMNS) {
      const value = row.data[column];
      if (!value) continue;
      if (column === "to_hop") value.split(/\s+/).filter(Boolean).forEach((combo) => combos.add(combo));
      else merged[column] = value;
    }
  }
  merged.to_hop = [...combos].join(" ");
  return merged;
}

const METHOD_META: Record<AdmissionMethodKey, Omit<AdmissionMethod, "requirement">> = {
  thpt: { key: "thpt", name: "Xét điểm thi tốt nghiệp THPT", desc: "Theo điểm thi tốt nghiệp THPT.", tag: "Điểm thi" },
  hocba: { key: "hocba", name: "Xét học bạ THPT", desc: "Theo kết quả học tập THPT.", tag: "Học bạ" },
};

function buildMethodRequirement(data: ImportRowData, resolvedScale30: number | null): string {
  const rawScore = num(data.diem_rieng);
  const note = data.ghi_chu.trim();
  const parts: string[] = [];
  if (rawScore != null && resolvedScale30 != null && Math.abs(rawScore - resolvedScale30) > 0.01) {
    parts.push(`Điểm gốc: ${rawScore} · Quy đổi thang 30: ${resolvedScale30}`);
  } else if (rawScore != null && resolvedScale30 == null) {
    parts.push(`Điểm chuẩn: ${rawScore}`);
  } else if (resolvedScale30 != null) {
    parts.push(`${resolvedScale30} điểm`);
  }
  if (note && !parts.some((p) => p.includes(note))) {
    parts.push(note);
  }
  return parts.join(" · ") || "Theo thông báo tuyển sinh của trường";
}

function collectImportDetails(rows: ImportRow[]): {
  cutoffs: Program["cutoffs"];
  altCutoffs: MethodCutoff[];
  methods: AdmissionMethod[];
} {
  const thpt = new Map<number, Program["cutoffs"][number]>();
  const fallbackScale30 = new Map<number, Program["cutoffs"][number]>();
  const alternatives = new Map<string, MethodCutoff>();
  const methods = new Map<string, AdmissionMethod>();

  for (const row of rows) {
    const rawMethodField = row.data.phuong_thuc || "Điểm thi THPT";
    const year = Number(row.data.nam) || new Date().getFullYear();

    // Tách dòng khai báo nhiều phương thức bằng dấu ";" (khi ngành mới chưa công bố điểm từng phương thức)
    if (rawMethodField.includes(";") && !row.data.diem_chuan && !row.data.diem_rieng) {
      for (const part of rawMethodField.split(";").map((s) => s.trim()).filter(Boolean)) {
        const subKey = importMethodKey(part);
        const req = row.data.ghi_chu || "Theo thông báo tuyển sinh của trường";
        if (subKey) {
          if (!methods.has(subKey)) methods.set(subKey, { ...METHOD_META[subKey], requirement: req });
        } else {
          const id = importMethodIdentity(part);
          if (id && !methods.has(id)) {
            const meta = inferCustomMethodMeta(part);
            methods.set(id, { name: part, desc: meta.desc, requirement: req, tag: meta.tag });
          }
        }
      }
      continue;
    }

    const knownMethod = importMethodKey(rawMethodField);
    const score = knownMethod ? importMethodScore(row.data, knownMethod) : null;
    const explicitScale30 = num(row.data.diem_chuan);

    if (knownMethod) {
      const requirement = buildMethodRequirement(row.data, score);
      methods.set(knownMethod, { ...METHOD_META[knownMethod], requirement });
      if (score != null && score > 0 && score <= IMPORT_METHOD_MAX[knownMethod]) {
        const rounded = Math.round(score * 100) / 100;
        if (knownMethod === "thpt") {
          const prev = thpt.get(year);
          if (!prev || rounded < prev.score) thpt.set(year, { year, score: rounded });
        } else {
          const altKey = `${knownMethod}::${year}`;
          const prev = alternatives.get(altKey);
          if (!prev || rounded < prev.score) alternatives.set(altKey, { method: knownMethod, year, score: rounded });
        }
      }
    } else {
      const validScale30 = explicitScale30 != null && explicitScale30 > 0 && explicitScale30 <= 30 ? Math.round(explicitScale30 * 100) / 100 : null;
      const requirement = buildMethodRequirement(row.data, validScale30);
      const meta = inferCustomMethodMeta(rawMethodField);
      methods.set(importMethodIdentity(rawMethodField), {
        name: rawMethodField,
        desc: meta.desc,
        requirement,
        tag: meta.tag,
      });
      // Nếu trường tuyển bằng phương thức kết hợp / quy đổi thẳng về thang 30 và không có dòng Điểm thi THPT riêng,
      // giữ mốc thang 30 đã quy đổi chính thức để hiển thị điểm chuẩn ngành.
      if (validScale30 != null) {
        const prev = fallbackScale30.get(year);
        if (!prev || validScale30 < prev.score) fallbackScale30.set(year, { year, score: validScale30 });
      }
    }
  }

  for (const [year, fb] of fallbackScale30) {
    if (!thpt.has(year)) thpt.set(year, fb);
  }

  return {
    cutoffs: [...thpt.values()].sort((a, b) => b.year - a.year),
    altCutoffs: [...alternatives.values()].sort((a, b) => b.year - a.year),
    methods: [...methods.values()],
  };
}

function summarize(fileName: string, rows: ImportRow[]): ImportPreview {
  const uniqueActionCount = (action: ImportRow["action"], warningsOnly = false) =>
    new Set(
      rows
        .filter((row) => row.action === action && (!warningsOnly || row.warnings.length > 0))
        .map((row) => row.programId ?? importIdentityKey(row.data)),
    ).size;
  return {
    fileName,
    rows,
    summary: {
      total: rows.length,
      valid: rows.filter((r) => !r.errors.length && r.action !== null).length,
      errors: rows.filter((r) => r.errors.length).length,
      warnings: uniqueActionCount("create", true) + uniqueActionCount("update", true),
      create: uniqueActionCount("create"),
      update: uniqueActionCount("update"),
      skipped: rows.filter((r) => !r.errors.length && r.action === null).length,
    },
  };
}

const safeName = (v: unknown) => clean(v).replace(/[\\/:*?"<>|]/g, "_").slice(0, 120) || "du-lieu.csv";

export const importService = {
  /** Đọc file và kiểm tra (không ghi gì). */
  async previewFile(fileNameInput: unknown, content: unknown): Promise<{ ok: true; preview: ImportPreview } | Fail> {
    const fileName = safeName(fileNameInput);
    if (typeof content !== "string" || content.length === 0) {
      return { ok: false, status: 400, field: "file", message: "Chọn file để tải lên." };
    }
    const read = await readSheet(fileName, content);
    if (!read.ok) return read;
    return { ok: true, preview: summarize(fileName, validateRows(read.rows, await context(), read.headerLineOffset ?? 2)) };
  },

  /** Kiểm tra lại sau khi sửa trực tiếp hoặc kiểm tra theo từng lô (chunk). */
  async revalidate(
    fileNameInput: unknown,
    rowsInput: unknown,
    lineOffsetInput?: unknown,
  ): Promise<{ ok: true; preview: ImportPreview } | Fail> {
    if (!Array.isArray(rowsInput) || rowsInput.length === 0) return { ok: false, status: 400, message: "Không có dòng dữ liệu." };
    if (rowsInput.length > MAX_SHEET_ROWS) return { ok: false, status: 400, message: `Tối đa ${MAX_SHEET_ROWS} dòng.` };
    const startLine =
      typeof lineOffsetInput === "number" && Number.isFinite(lineOffsetInput) && lineOffsetInput >= 1
        ? Math.trunc(lineOffsetInput)
        : 2;
    return { ok: true, preview: summarize(safeName(fileNameInput), validateRows(rowsInput as ImportRowData[], await context(), startLine)) };
  },

  /** Công bố các dòng hợp lệ. Hỗ trợ tự tạo trường/ngành/tổ hợp mới và chấp nhận thiếu điểm/học phí. */
  async publish(actor: PublicUser, fileNameInput: unknown, rowsInput: unknown) {
    return withAtomicResult(() => importService.publishAtomic(actor, fileNameInput, rowsInput));
  },
  async publishAtomic(
    actor: PublicUser,
    fileNameInput: unknown,
    rowsInput: unknown,
  ): Promise<{ ok: true; created: number; updated: number; batchId: string; updatedPrograms?: string[]; message?: string } | Fail> {
    if (!Array.isArray(rowsInput) || rowsInput.length === 0) return { ok: false, status: 400, message: "Không có dòng dữ liệu." };
    if (rowsInput.length > MAX_SHEET_ROWS) return { ok: false, status: 400, message: `Tối đa ${MAX_SHEET_ROWS} dòng.` };
    const ctx = await context();
    const preview = summarize(safeName(fileNameInput), validateRows(rowsInput as ImportRowData[], ctx));
    if (preview.summary.valid === 0) {
      return { ok: false, status: 400, message: "Không có dòng hợp lệ để công bố — sửa các dòng lỗi trước." };
    }

    let created = 0;
    let updated = 0;

    const updates = new Map<string, ImportRow[]>();
    const creates = new Map<string, ImportRow[]>();
    const discoveredCombos = new Set<string>();

    for (const r of preview.rows) {
      if (r.errors.length || !r.action) continue;
      if (r.data.to_hop) {
        for (const c of extractStandardComboCodes(r.data.to_hop)) discoveredCombos.add(c);
      }
      const key = r.programId ?? importIdentityKey(r.data);
      const targetMap = r.action === "update" ? updates : creates;
      const list = targetMap.get(key);
      if (list) list.push(r);
      else targetMap.set(key, [r]);
    }

    const majorGroups = ctx.groups ?? (await repositories.majors.findGroups());
    const knownComboCodes = new Set(ctx.comboCodes);
    const missingCombos = [...discoveredCombos].filter((c) => !knownComboCodes.has(c));
    if (missingCombos.length > 0) {
      await repositories.catalogAdmin.ensureComboCodes?.(missingCombos);
      for (const c of missingCombos) knownComboCodes.add(c);
    }

    const batchCtx: UnifiedEntryContext = {
      schools: [...ctx.schools],
      majors: [...ctx.majors],
      majorGroups,
      programs: [...ctx.programs],
      schoolsToSave: [],
      majorsToSave: [],
      programsToInsert: [],
      skipAudit: true,
      allowUncodedMajor: true,
    };

    const yearEntries: { programId: string; rows: ImportRow[] }[] = [];
    const updatedPrograms: string[] = [];
    const overrideBatch: Parameters<typeof repositories.programAdmin.patchProgramsBatch>[0] = [];
    const majorById = new Map(batchCtx.majors.map((m) => [m.id, m]));

    // Chỉ tải chi tiết đầy đủ cho đúng các chương trình cần cập nhật trong lô hiện tại (thay vì tải toàn bộ 10.000+ CTĐT)
    if (
      updates.size > 0 &&
      typeof repositories.catalogAdmin.getProgramsByIds === "function" &&
      !isMockedFn(repositories.catalogAdmin.listPrograms)
    ) {
      const fullUpdated = await repositories.catalogAdmin.getProgramsByIds([...updates.keys()]);
      for (const fullProg of fullUpdated) {
        ctx.programById.set(fullProg.id, fullProg);
      }
    }

    // Cập nhật các chương trình đã có (báo trùng và cập nhật)
    for (const [programId, rows] of updates) {
      const p = ctx.programById.get(programId);
      if (!p) continue;
      const school = ctx.schoolById.get(p.schoolId);

      const patch: Partial<Program> = {};
      const changes: { field: string; before: string; after: string }[] = [];
      let cutoffs = [...p.cutoffs];
      let altCutoffs = [...p.altCutoffs];
      let methods = [...p.methods];
      const imported = collectImportDetails(rows);
      yearEntries.push({ programId, rows });

      for (const cutoff of imported.cutoffs) {
        const before = cutoffs.find((item) => item.year === cutoff.year)?.score;
        if (before !== cutoff.score) {
          changes.push({
            field: `Điểm chuẩn THPT ${cutoff.year}`,
            before: before == null ? "—" : String(before),
            after: String(cutoff.score),
          });
        }
        cutoffs = [...cutoffs.filter((item) => item.year !== cutoff.year), cutoff];
      }
      for (const cutoff of imported.altCutoffs) {
        const before = altCutoffs.find((item) => item.year === cutoff.year && item.method === cutoff.method)?.score;
        if (before !== cutoff.score) {
          changes.push({
            field: `Điểm ${cutoff.method} ${cutoff.year}`,
            before: before == null ? "—" : String(before),
            after: String(cutoff.score),
          });
        }
        altCutoffs = [...altCutoffs.filter((item) => item.year !== cutoff.year || item.method !== cutoff.method), cutoff];
      }
      for (const method of imported.methods) {
        const sameMethod = (item: AdmissionMethod) =>
          method.key ? item.key === method.key : !item.key && importMethodIdentity(item.name) === importMethodIdentity(method.name);
        methods = [...methods.filter((item) => !sameMethod(item)), method];
      }
      patch.cutoffs = cutoffs.sort((a, b) => b.year - a.year);
      patch.altCutoffs = altCutoffs.sort((a, b) => b.year - a.year);
      patch.methods = methods;

      const last = mergeImportRows(rows);
      if (last.ten_chuong_trinh && last.ten_chuong_trinh !== p.name) {
        changes.push({ field: "Tên chương trình", before: p.name, after: last.ten_chuong_trinh });
        patch.name = last.ten_chuong_trinh;
      }

      if (last.he_dao_tao) {
        const nextTraining = parseProgramTrainingType(last.he_dao_tao, last.ten_chuong_trinh || p.name);
        if (nextTraining !== p.trainingType) patch.trainingType = nextTraining;
      }

      if (last.co_so && last.co_so !== p.campus) {
        changes.push({ field: "Cơ sở", before: p.campus || "—", after: last.co_so });
        patch.campus = last.co_so;
      }

      const tMin = num(last.hoc_phi_min);
      if (tMin != null && tMin > 0) {
        const tMax = num(last.hoc_phi_max) ?? tMin;
        if (tMin !== p.tuitionMin || tMax !== p.tuitionMax) {
          changes.push({ field: "Học phí", before: `${p.tuitionMin}–${p.tuitionMax}`, after: `${tMin}–${tMax}` });
        }
        patch.tuitionMin = tMin;
        patch.tuitionMax = tMax;
      }

      const quota = num(last.chi_tieu);
      if (quota != null && quota > 0 && quota !== p.quota) {
        changes.push({ field: "Chỉ tiêu", before: String(p.quota), after: String(quota) });
        patch.quota = quota;
      }

      if (last.to_hop) {
        const combos = filterKnownComboCodes(last.to_hop, knownComboCodes);
        if (combos.length) {
          const mergedSet = new Set([...p.combos, ...combos]);
          const nextCombos = [...mergedSet];
          if (nextCombos.join(",") !== p.combos.join(",")) {
            changes.push({ field: "Tổ hợp", before: p.combos.join(", "), after: nextCombos.join(", ") });
            patch.combos = nextCombos;
          }
        }
      }

      if (last.nguon) {
        if (/^https:\/\//i.test(last.nguon)) patch.sourceUrl = last.nguon;
        else patch.source = last.nguon;
      }

      if (school) {
        const nextSchool = { ...school, campuses: [...school.campuses] };
        let schoolChanged = false;
        if (last.ten_truong && last.ten_truong !== school.name) {
          nextSchool.name = last.ten_truong;
          nextSchool.shortName =
            last.ten_viet_tat ||
            last.ten_truong
              .replace(/^Trường\s+/i, "")
              .replace(/^Đại học/i, "ĐH")
              .replace(/^Cao đẳng/i, "CĐ");
          schoolChanged = true;
        } else if (last.ten_viet_tat && last.ten_viet_tat !== school.shortName) {
          nextSchool.shortName = last.ten_viet_tat;
          schoolChanged = true;
        }
        if (last.loai_hinh) {
          const nextType = parseSchoolType(last.loai_hinh, nextSchool.name);
          if (nextType !== school.type) {
            nextSchool.type = nextType;
            schoolChanged = true;
          }
        }
        const normalizedCity = normalizeProvince(last.tinh_thanh, last.vung_mien);
        if (normalizedCity && normalizedCity !== school.city) {
          nextSchool.city = normalizedCity;
          nextSchool.region = parseRegionHint(last.vung_mien) ?? PROVINCE_REGION[normalizedCity] ?? school.region;
          schoolChanged = true;
        }
        const cleanWeb = sanitizeWebsiteUrl(last.website);
        if (cleanWeb && cleanWeb !== school.website) {
          nextSchool.website = cleanWeb;
          schoolChanged = true;
        }
        const cleanLogo = sanitizeLogoUrl(last.logo_url, cleanWeb || nextSchool.website);
        if (cleanLogo && (!nextSchool.logoUrl || Boolean(last.logo_url)) && cleanLogo !== nextSchool.logoUrl) {
          nextSchool.logoUrl = cleanLogo;
          schoolChanged = true;
        }
        if (last.co_so && !nextSchool.campuses.some((campus) => campus.toLowerCase() === last.co_so.toLowerCase())) {
          nextSchool.campuses = [...nextSchool.campuses, last.co_so].slice(0, 15);
          schoolChanged = true;
        }
        if (schoolChanged && batchCtx.schoolsToSave) {
          const queuedIndex = batchCtx.schoolsToSave.findIndex((item) => item.id === nextSchool.id);
          if (queuedIndex >= 0) batchCtx.schoolsToSave[queuedIndex] = nextSchool;
          else batchCtx.schoolsToSave.push(nextSchool);
          Object.assign(school, nextSchool);
        }
      }

      const currentMajor = majorById.get(p.majorId);
      const placeholderMajor =
        currentMajor && normalizeVi(currentMajor.name).toLowerCase() === normalizeVi(p.admissionCode).toLowerCase();
      if (currentMajor && placeholderMajor && (last.ten_chuong_trinh || last.ma_nganh) && batchCtx.majorsToSave) {
        const candCode = normalizeMajorCode(last.ma_nganh, last.he_dao_tao);
        const nextMajor = {
          ...currentMajor,
          name: last.ten_chuong_trinh || currentMajor.name,
          code: isMajorCode(candCode) ? candCode : currentMajor.code,
        };
        const queuedIndex = batchCtx.majorsToSave.findIndex((item) => item.id === nextMajor.id);
        if (queuedIndex >= 0) batchCtx.majorsToSave[queuedIndex] = nextMajor;
        else batchCtx.majorsToSave.push(nextMajor);
        Object.assign(currentMajor, nextMajor);
      }

      overrideBatch.push({
        programId,
        patch: { ...patch, updatedAt: now().slice(0, 7) },
        audit: {
          id: randomUUID(),
          at: now(),
          actorId: actor.id,
          actorEmail: actor.email,
          programId,
          targetType: "program",
          action: "update",
          changes: changes.length
            ? changes.map((c) => ({ ...c, field: `[Nhập file] ${c.field}` }))
            : [{ field: "[Nhập file] Cập nhật", before: "—", after: "Đã lưu" }],
        },
      });
      updated++;
      const sName = school ? school.shortName || school.code : p.schoolId;
      updatedPrograms.push(`${last.ten_chuong_trinh || p.name} (${sName})`);
    }

    // Ưu tiên khởi tạo các chương trình có mã ngành chuẩn 7 số trước để các mã nội bộ cùng tên ngành khớp vào ngành chuẩn
    const orderedCreates = [...creates.values()].sort((a, b) => {
      const aStd = isMajorCode(a[0]?.data.ma_nganh ?? "") ? 0 : 1;
      const bStd = isMajorCode(b[0]?.data.ma_nganh ?? "") ? 0 : 1;
      return aStd - bStd;
    });

    // Tạo mới các chương trình
    for (const rows of orderedCreates) {
      const first = mergeImportRows(rows);
      const imported = collectImportDetails(rows);
      const targetYear = Number(first.nam) || new Date().getFullYear();
      const targetScore = imported.cutoffs.find((cutoff) => cutoff.year === targetYear)?.score ?? imported.cutoffs[0]?.score ?? null;

      const res = await unifiedEntryService.save(
        actor,
        {
          schoolCode: first.ma_truong,
          schoolName: first.ten_truong || undefined,
          shortName: first.ten_viet_tat || undefined,
          schoolType: first.loai_hinh || undefined,
          region: first.vung_mien || undefined,
          city: first.tinh_thanh || undefined,
          campus: first.co_so || undefined,
          website: first.website || undefined,
          logoUrl: first.logo_url || undefined,
          majorName: first.ten_chuong_trinh || first.ma_nganh || first.ma_xet_tuyen,
          majorCode: first.ma_nganh || undefined,
          admissionCode: first.ma_xet_tuyen,
          trainingType: first.he_dao_tao || undefined,
          year: targetYear,
          score: targetScore,
          cutoffs: imported.cutoffs,
          tuitionMin: num(first.hoc_phi_min),
          tuitionMax: num(first.hoc_phi_max),
          quota: num(first.chi_tieu),
          combos: first.to_hop ? filterKnownComboCodes(first.to_hop, knownComboCodes) : undefined,
          source: first.nguon || `Nhập từ file ${preview.fileName}`,
          overviewNote: first.ghi_chu || undefined,
        },
        batchCtx,
      );

      if (!res.ok) {
        return {
          ok: false,
          status: 400,
          field: "field" in res ? res.field : undefined,
          message: `Dòng ${rows[0].line} (${first.ma_truong} / ${first.ma_xet_tuyen}): ${res.message} Chưa lưu thay đổi của lần nhập này.`,
        };
      }
      if (res.ok) {
        yearEntries.push({ programId: res.programId, rows });
        const createdProgram = batchCtx.programById
          ? batchCtx.programById.get(res.programId)
          : batchCtx.programs.find((program) => program.id === res.programId);
        if (createdProgram) {
          createdProgram.cutoffs = imported.cutoffs;
          createdProgram.altCutoffs = imported.altCutoffs;
          createdProgram.methods = imported.methods;
        }
        created++;
      }
    }

    // Persist parents before programs so all foreign keys exist. Each collection is written in one batch.
    if (batchCtx.schoolsToSave && batchCtx.schoolsToSave.length > 0) {
      await repositories.catalogAdmin.saveSchoolsBatch(batchCtx.schoolsToSave);
    }
    if (batchCtx.majorsToSave && batchCtx.majorsToSave.length > 0) {
      await repositories.catalogAdmin.saveMajorsBatch(batchCtx.majorsToSave);
    }

    // Ghi hàng loạt toàn bộ chương trình mới vào database trong 1 transaction duy nhất
    if (batchCtx.programsToInsert && batchCtx.programsToInsert.length > 0) {
      await repositories.catalogAdmin.createProgramsBatch(batchCtx.programsToInsert);
    }
    if (overrideBatch.length > 0) {
      await repositories.programAdmin.patchProgramsBatch(overrideBatch);
    }

    // Dữ liệu theo năm (trạng thái, học phí, chỉ tiêu): mỗi năm có trong file được lưu thành một dòng riêng.
    const yearPatches = yearEntries
      .map((entry) => ({ programId: entry.programId, patches: collectYearPatches(entry.rows) }))
      .filter((entry) => entry.patches.size > 0);
    let yearRecords = 0;
    if (yearPatches.length > 0) {
      const existingYears = await repositories.programYears.listByPrograms(yearPatches.map((entry) => entry.programId));
      const toSave = yearPatches.flatMap((entry) => mergeYearData(entry.programId, entry.patches, existingYears));
      await repositories.programYears.upsertMany(toSave, actor.id);
      yearRecords = toSave.length;
    }

    const batch = {
      id: randomUUID(),
      fileName: preview.fileName,
      byId: actor.id,
      byName: actor.name,
      at: now(),
      valid: preview.summary.valid,
      errors: preview.summary.errors,
      warnings: preview.summary.warnings,
      created,
      updated,
    };
    await repositories.importBatches.add(batch);
    await repositories.audit.append({
      id: randomUUID(),
      at: now(),
      actorId: actor.id,
      actorEmail: actor.email,
      programId: batch.id,
      targetType: "import",
      action: "create",
      changes: [{ field: `Công bố "${batch.fileName}"`, before: `${preview.summary.total} dòng`, after: `${created} mới, ${updated} cập nhật` }],
    });

    afterCommit(invalidateOnetRiasecCache);
    afterCommit(invalidateChatbotKbCache);

    return {
      ok: true,
      created,
      updated,
      batchId: batch.id,
      updatedPrograms,
      message:
        (updated > 0
          ? `Đã cập nhật ${updated} bản ghi khớp ID và tạo mới ${created} bản ghi thành công!`
          : `Đã công bố thành công ${created} ngành mới!`) +
        (yearRecords ? ` Đã lưu ${yearRecords} dòng dữ liệu tuyển sinh theo năm.` : ""),
    };
  },

  history: (limit = 20) => repositories.importBatches.list(limit),

  /** File CSV mẫu chuẩn tương thích 100% với cấu trúc file cào dữ liệu toàn quốc 4 miền. */
  templateCsv() {
    const headers = [
      "Vùng miền",
      "Tỉnh / Thành phố",
      "Mã trường",
      "Tên trường",
      "Tên viết tắt",
      "Hệ đào tạo",
      "Loại hình",
      "Địa chỉ trường",
      "Website trường",
      "Logo trường",
      "Mã ngành",
      "Tên ngành đào tạo",
      "Chỉ tiêu ngành",
      "Tổ hợp xét tuyển",
      "Phương thức xét tuyển",
      "Năm dữ liệu",
      "Điểm chuẩn gốc (Theo PT)",
      "Điểm chuẩn (Thang 30)",
      "Học phí tối thiểu",
      "Học phí tối đa",
      "Ghi chú thang điểm / Xét tuyển",
      "Link Điểm Chuẩn (Click mở trang)",
    ];
    return (
      `\uFEFF${headers.join(",")}\n` +
      `Miền Trung,Nghệ An,CEA,Trường Đại học Nghệ An,NAU,Đại học,Công lập,"TP. Vinh, Tỉnh Nghệ An",https://nau.edu.vn,https://www.google.com/s2/favicons?domain=nau.edu.vn&sz=256,7480201,Công nghệ thông tin,120,"A00; A01; D01",Điểm thi THPT,2026,17,17,14,16,Thang điểm 30,https://nau.edu.vn\n` +
      `Miền Nam,TP. Hồ Chí Minh,CKC,Trường Cao Đẳng Kỹ Thuật Cao Thắng,CTEC,Cao đẳng,Công lập,"65 Huỳnh Thúc Kháng, Quận 1, TP. Hồ Chí Minh",https://caothang.edu.vn,https://www.google.com/s2/favicons?domain=caothang.edu.vn&sz=256,6480201,Công nghệ thông tin,300,"A00; A01; D01",Điểm thi THPT,2026,22.5,22.5,12,15,Thang điểm 30 (Hệ Cao đẳng),https://caothang.edu.vn\n`
    );
  },

  /** Tên cũ được giữ để không làm hỏng đường dẫn CSV đã lưu trước đây. */
  templateSimpleCsv() {
    return this.templateCsv();
  },

  /** File Excel mẫu chuẩn thiết kế giống hệt cấu trúc file cào dữ liệu 4 miền (Tat_Ca_Data_4_Mien). */
  async templateXlsx(): Promise<Buffer> {
    const workbook = new ExcelJS.Workbook();
    workbook.creator = "Trovio";
    workbook.created = new Date();
    workbook.modified = new Date();

    const sheet = workbook.addWorksheet("Tat_Ca_Data_4_Mien", {
      views: [{ state: "frozen", ySplit: 2, xSplit: 4 }],
      properties: { defaultRowHeight: 22 },
    });

    const cols = [
      { header: "STT", key: "stt", width: 7 },
      { header: "Vùng miền", key: "vung_mien", width: 14 },
      { header: "Tỉnh / Thành phố", key: "tinh_thanh", width: 22 },
      { header: "Mã trường", key: "ma_truong", width: 13 },
      { header: "Tên trường", key: "ten_truong", width: 34 },
      { header: "Tên viết tắt", key: "ten_viet_tat", width: 14 },
      { header: "Hệ đào tạo", key: "he_dao_tao", width: 14 },
      { header: "Loại hình", key: "loai_hinh", width: 16 },
      { header: "Địa chỉ trường", key: "co_so", width: 32 },
      { header: "Website trường", key: "website", width: 26 },
      { header: "Logo trường", key: "logo_url", width: 34 },
      { header: "Mã ngành", key: "ma_nganh", width: 16 },
      { header: "Tên ngành đào tạo", key: "ten_chuong_trinh", width: 32 },
      { header: "Chỉ tiêu ngành", key: "chi_tieu", width: 14 },
      { header: "Tổ hợp xét tuyển", key: "to_hop", width: 24 },
      { header: "Phương thức xét tuyển", key: "phuong_thuc", width: 28 },
      { header: "Năm dữ liệu", key: "nam", width: 12 },
      { header: "Điểm chuẩn gốc (Theo PT)", key: "diem_rieng", width: 22 },
      { header: "Điểm chuẩn (Thang 30)", key: "diem_chuan", width: 20 },
      { header: "Học phí tối thiểu", key: "hoc_phi_min", width: 16 },
      { header: "Học phí tối đa", key: "hoc_phi_max", width: 16 },
      { header: "Ghi chú thang điểm / Xét tuyển", key: "ghi_chu", width: 30 },
      { header: "Link Điểm Chuẩn (Click mở trang)", key: "nguon", width: 38 },
    ];
    sheet.columns = cols.map((c) => ({ key: c.key, width: c.width }));

    // Dòng 1: Banner gộp giống file cào dữ liệu
    sheet.addRow([
      "DỮ LIỆU TỔNG HỢP TOÀN QUỐC (4 MIỀN) - TRƯỜNG, NGÀNH, TỔ HỢP, PHƯƠNG THỨC, ĐIỂM CHUẨN & HỌC PHÍ",
    ]);
    sheet.mergeCells(1, 1, 1, cols.length);
    const titleCell = sheet.getCell(1, 1);
    titleCell.font = { name: "Arial", size: 11, bold: true, color: { argb: "FFFFFFFF" } };
    titleCell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF073A3B" } };
    titleCell.alignment = { horizontal: "center", vertical: "middle" };
    sheet.getRow(1).height = 28;

    // Dòng 2: Tiêu đề cột chuẩn
    const headerRow = sheet.addRow(cols.map((c) => c.header));
    headerRow.height = 26;
    headerRow.eachCell((cell) => {
      cell.font = { name: "Arial", size: 10, bold: true, color: { argb: "FFFFFFFF" } };
      cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF1F4E78" } };
      cell.alignment = { horizontal: "center", vertical: "middle", wrapText: true };
      cell.border = { bottom: { style: "thin", color: { argb: "FFD9E2F3" } } };
    });

    sheet.addRows([
      {
        stt: 1,
        vung_mien: "Miền Trung",
        tinh_thanh: "Nghệ An",
        ma_truong: "CEA",
        ten_truong: "Trường Đại học Nghệ An",
        ten_viet_tat: "NAU",
        he_dao_tao: "Đại học",
        loai_hinh: "Công lập",
        co_so: "TP. Vinh, Tỉnh Nghệ An",
        website: "https://nau.edu.vn",
        logo_url: "https://www.google.com/s2/favicons?domain=nau.edu.vn&sz=256",
        ma_nganh: "7480201",
        ten_chuong_trinh: "Công nghệ thông tin",
        chi_tieu: 120,
        to_hop: "A00; A01; D01",
        phuong_thuc: "Điểm thi THPT",
        nam: 2026,
        diem_rieng: 17,
        diem_chuan: 17,
        hoc_phi_min: 14,
        hoc_phi_max: 16,
        ghi_chu: "Thang điểm 30",
        nguon: "https://nau.edu.vn",
      },
      {
        stt: 2,
        vung_mien: "Miền Nam",
        tinh_thanh: "TP. Hồ Chí Minh",
        ma_truong: "CKC",
        ten_truong: "Trường Cao Đẳng Kỹ Thuật Cao Thắng",
        ten_viet_tat: "CTEC",
        he_dao_tao: "Cao đẳng",
        loai_hinh: "Công lập",
        co_so: "65 Huỳnh Thúc Kháng, Quận 1, TP. Hồ Chí Minh",
        website: "https://caothang.edu.vn",
        logo_url: "https://www.google.com/s2/favicons?domain=caothang.edu.vn&sz=256",
        ma_nganh: "6480201",
        ten_chuong_trinh: "Công nghệ thông tin",
        chi_tieu: 300,
        to_hop: "A00; A01; D01",
        phuong_thuc: "Điểm thi THPT",
        nam: 2026,
        diem_rieng: 22.5,
        diem_chuan: 22.5,
        hoc_phi_min: 12,
        hoc_phi_max: 15,
        ghi_chu: "Thang điểm 30 (Hệ Cao đẳng)",
        nguon: "https://caothang.edu.vn",
      },
    ]);


    sheet.autoFilter = { from: "A2", to: "W2" };
    sheet.getColumn(4).numFmt = "@";
    sheet.getColumn(12).numFmt = "@";
    sheet.eachRow((row, rowNumber) => {
      if (rowNumber > 2) {
        row.font = { name: "Arial", size: 10 };
        row.alignment = { vertical: "middle" };
        row.getCell(4).font = { name: "Arial", size: 10, bold: true, color: { argb: "FF073A3B" } };
        row.getCell(12).font = { name: "Arial", size: 10, bold: true, color: { argb: "FF1D4ED8" } };
      }
    });

    const guide = workbook.addWorksheet("Huong_Dan", { properties: { defaultRowHeight: 22 } });
    guide.columns = [
      { header: "Tên cột", key: "column", width: 32 },
      { header: "Mức độ", key: "required", width: 20 },
      { header: "Giải thích & Tương thích file cào dữ liệu", key: "description", width: 86 },
    ];
    guide.addRows([
      {
        column: "Mã trường + Mã ngành + Tên ngành đào tạo",
        required: "Bắt buộc",
        description:
          "Nhận trực tiếp file cào dữ liệu 4 miền (Tat_Ca_Data_4_Mien / Mien_Bac / Mien_Trung / Tay_Nguyen / Mien_Nam) hoặc file có cột ma_xet_tuyen.",
      },
      {
        column: "Vùng miền, Tỉnh / Thành phố",
        required: "Cần cho trường mới",
        description:
          "Hỗ trợ đầy đủ 63 tỉnh cũ, 34 tỉnh mới, hoặc ghi chú kiểu 'Bình Thuận (Lâm Đồng mới)', 'Miền Bắc / Miền Trung / Tây Nguyên / Miền Nam'.",
      },
      {
        column: "Tên viết tắt, Hệ đào tạo, Loại hình, Địa chỉ trường, Website trường, Logo trường",
        required: "Tùy chọn",
        description:
          "Tự động khởi tạo / cập nhật hồ sơ trường (Công lập, Ngoài công lập, Quốc tế; cả bậc Đại học lẫn Cao đẳng; gắn Logo HTTPS từ cột Logo trường hoặc tự động trích từ Website trường).",
      },
      {
        column: "Tổ hợp xét tuyển",
        required: "Tùy chọn",
        description: "Cách nhau bằng dấu ';', dấu phẩy hoặc khoảng trắng (VD: 'A00; A01; D01; X01; X26'). Tự động thêm mã tổ hợp mới vào CSDL.",
      },
      {
        column: "Phương thức xét tuyển, Điểm chuẩn gốc (Theo PT), Điểm chuẩn (Thang 30)",
        required: "Tùy chọn",
        description:
          "Hỗ trợ Điểm thi THPT, Điểm học bạ THPT, ĐGNL HSA/V-ACT, ĐGTD TSA, V-SAT, Xét tuyển kết hợp, Chứng chỉ quốc tế và dòng gộp nhiều phương thức.",
      },
      {
        column: "Chỉ tiêu ngành, Học phí tối thiểu, Học phí tối đa, Link Điểm Chuẩn",
        required: "Tùy chọn",
        description: "Ô để trống sẽ được lưu trạng thái chờ bổ sung, không chặn quá trình import.",
      },
    ]);
    guide.views = [{ state: "frozen", ySplit: 1 }];
    guide.getRow(1).height = 26;
    guide.getRow(1).eachCell((cell) => {
      cell.font = { name: "Arial", size: 10, bold: true, color: { argb: "FFFFFFFF" } };
      cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF073A3B" } };
      cell.alignment = { horizontal: "center", vertical: "middle" };
    });
    guide.eachRow((row, rowNumber) => {
      if (rowNumber > 1) {
        row.font = { name: "Arial", size: 10 };
        row.alignment = { vertical: "middle", wrapText: true };
        row.getCell(2).font = { name: "Arial", size: 10, bold: true, color: { argb: "FF92400E" } };
      }
    });

    const output = await workbook.xlsx.writeBuffer();
    return Buffer.from(output);
  },
};
