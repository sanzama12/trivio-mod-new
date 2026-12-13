/**
 * SERVICE LAYER — Deterministic University Comparison Engine (7 tiêu chí cốt lõi)
 *
 * Tổng hợp xác định từ dữ liệu thực của `truong_dai_hoc`, `chuong_trinh_dao_tao` và `diem_chuan`:
 * 1. Khu vực · 2. Loại hình · 3. Học phí trung bình/năm (theo công thức thuật toán chuẩn)
 * 4. Khoảng điểm chuẩn THPT năm gần nhất · 5. Ngành đào tạo tiêu biểu
 * 6. Phương thức xét tuyển · 7. Số ngành / chương trình đào tạo.
 */

import type { Program, School } from "@/domain/types";
import {
  INSTITUTION_KIND_LABELS,
  type ComparisonFeaturedProgram,
  type ComparisonSummaryFact,
  type ComparisonUniversityColumn,
  type InstitutionKind,
  type UniversityComparisonReport,
} from "@/domain/school-comparison";
import { isPrimaryDocumentUrl } from "./chatbot-evidence";
import { evaluateSchoolsMcdm } from "./comparison-mcdm.engine";
import { computeAverageTuition } from "@/lib/format";
import { normalizeVi } from "@/lib/text";

export const COMPARISON_ENGINE_VERSION = "2.1.0";

export interface SchoolComparisonRawInput {
  school: School;
  programs: Program[];
}

export function classifyInstitutionKind(
  school: Pick<School, "name" | "shortName"> & Partial<Pick<School, "code" | "highlight">>,
): InstitutionKind {
  const normName = normalizeVi(`${school.name} ${school.shortName} ${school.highlight ?? ""}`).toLowerCase();
  if (/\bcao dang\b/.test(normName)) return "truong-cao-dang";
  if (/\bphan hieu\b/.test(normName)) return "phan-hieu";
  if (/\bco so\b/.test(normName) && !/\bdai hoc quoc gia\b/.test(normName)) return "co-so";
  if (/\bhoc vien\b/.test(normName)) return "hoc-vien";
  if (/^(khoa|vien)\s+/.test(normalizeVi(school.name).toLowerCase())) return "khoa-truc-thuoc";
  return "truong-dai-hoc";
}

export function millionToVnd(millions: number): number {
  return Math.round(millions * 1_000_000);
}

export function formatVnd(amount: number): string {
  return `${Math.round(amount).toLocaleString("vi-VN")} VNĐ`;
}

function safeHttpsUrl(url?: string | null): string | null {
  if (!url) return null;
  const trimmed = url.trim();
  return /^https?:\/\//i.test(trimmed) ? trimmed : null;
}

function toShortMethodTag(rawName: string, rawTag?: string): string {
  const norm = normalizeVi(rawName).toLowerCase();
  if (norm.includes("hoc ba")) return "Học bạ";
  if (norm.includes("thpt") || norm.includes("tot nghiep")) return "THPT";
  if (norm.includes("tuyen thang") || norm.includes("uu tien")) return "Tuyển thẳng";
  if (norm.includes("nang khieu")) return "Năng khiếu";
  return rawTag?.trim() || rawName.trim();
}

function buildSchoolColumn(input: SchoolComparisonRawInput): ComparisonUniversityColumn {
  const { school, programs } = input;
  const visiblePrograms = programs.filter((p) => !p.hidden);
  const institutionKind = classifyInstitutionKind(school);
  const institutionKindLabel = INSTITUTION_KIND_LABELS[institutionKind];

  // Học phí trung bình cấp trường theo công thức thuật toán chuẩn (triệu đồng/năm)
  const tuitionAvgMillion = computeAverageTuition(visiblePrograms);

  // Phương thức xét tuyển gọn
  const methodTagSet = new Set<string>();
  for (const p of visiblePrograms) {
    for (const m of p.methods ?? []) {
      if (m.name?.trim()) {
        methodTagSet.add(toShortMethodTag(m.name, m.tag));
      }
    }
  }
  const admissionMethodTags = [...methodTagSet];

  // Top 5 ngành đào tạo tiêu biểu (ưu tiên ngành có điểm chuẩn THPT gần nhất cao nhất)
  const featuredPrograms: ComparisonFeaturedProgram[] = visiblePrograms
    .map((p) => {
      const latest = [...(p.cutoffs ?? [])]
        .filter((c) => !c.estimated && typeof c.score === "number" && c.score > 0)
        .sort((a, b) => b.year - a.year)[0];
      return {
        id: p.id,
        slug: p.slug,
        name: p.name,
        admissionCode: p.admissionCode || "",
        latestScore: latest?.score ?? null,
        latestYear: latest?.year ?? null,
        combos: (p.combos ?? []).slice(0, 4),
      };
    })
    .sort((a, b) => (b.latestScore ?? -1) - (a.latestScore ?? -1) || a.name.localeCompare(b.name, "vi"))
    .slice(0, 5);

  // Khoảng điểm chuẩn THPT chính thức (!estimated) năm gần nhất
  const thptByYear = new Map<number, { min: number; max: number }>();
  for (const p of visiblePrograms) {
    for (const c of p.cutoffs ?? []) {
      if (!c.estimated && typeof c.score === "number" && c.score > 0 && c.score <= 30) {
        const cur = thptByYear.get(c.year);
        if (!cur) thptByYear.set(c.year, { min: c.score, max: c.score });
        else {
          cur.min = Math.min(cur.min, c.score);
          cur.max = Math.max(cur.max, c.score);
        }
      }
    }
  }

  const thptYears = [...thptByYear.keys()].sort((a, b) => b - a);
  const thptCutoffYear = thptYears[0] ?? null;
  const latestThpt = thptCutoffYear != null ? thptByYear.get(thptCutoffYear) ?? null : null;

  const updatedAt =
    visiblePrograms
      .map((p) => p.sourceCheckedAt || p.adminVerifiedAt || p.schoolVerifiedAt || p.updatedAt)
      .filter(Boolean)
      .sort()
      .at(-1) ?? null;

  const bestSourceProgram = visiblePrograms.find((p) => isPrimaryDocumentUrl(p.sourceUrl) && p.sourceCheckedAt);
  const sourceUrl = safeHttpsUrl(bestSourceProgram?.sourceUrl) ?? safeHttpsUrl(school.website);
  const sourceLabel = bestSourceProgram?.source || (school.website ? `Cổng thông tin ${school.shortName}` : null);

  return {
    id: school.id,
    slug: school.slug,
    code: school.code,
    name: school.name,
    shortName: school.shortName || school.name,
    logoUrl: school.logoUrl,
    type: school.type,
    region: school.region,
    city: school.city,
    institutionKind,
    institutionKindLabel,
    website: safeHttpsUrl(school.website),
    campuses: school.campuses ?? [],
    latestAdmissionYear: thptCutoffYear,
    updatedAt,
    sourceUrl,
    sourceLabel,
    tuitionAvgMillion,
    thptCutoffYear,
    thptCutoffMin: latestThpt?.min ?? null,
    thptCutoffMax: latestThpt?.max ?? null,
    admissionMethodTags,
    programCount: visiblePrograms.length,
    majorCount: new Set(visiblePrograms.map((p) => p.majorId)).size,
    featuredPrograms,
  };
}

export function buildUniversityComparisonReport(params: {
  requestedIds: string[];
  missingIds: string[];
  inputs: SchoolComparisonRawInput[];
  quizHighlight?: ComparisonSummaryFact | null;
}): UniversityComparisonReport {
  const schools = params.inputs.map(buildSchoolColumn);
  const highlights: ComparisonSummaryFact[] = [];
  if (schools.length >= 2 && params.quizHighlight) {
    highlights.push(params.quizHighlight);
  }

  const decisionAnalysis = schools.length >= 2 ? evaluateSchoolsMcdm(schools).analysis : undefined;

  return {
    engineVersion: COMPARISON_ENGINE_VERSION,
    generatedAt: new Date().toISOString(),
    requestedIds: params.requestedIds,
    missingIds: params.missingIds,
    schools,
    highlights,
    decisionAnalysis,
  };
}
