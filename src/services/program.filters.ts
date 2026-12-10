/**
 * Bộ lọc và quy tắc đủ điều kiện chương trình / trường — module THUẦN (không truy cập CSDL),
 * là nguồn chân lý duy nhất (Single Source of Truth) dùng chung cho Server Services,
 * Controllers, Pages và Client Filter Components.
 */
import type { AdmissionMethodKey, Major, Program, Region, SchoolType } from "../domain/types";
import { hasTuitionData } from "../lib/format";
import { normalizeVi } from "../lib/text";
import { ADMISSION_METHODS, isMethodKey } from "./scoring.service";

export type TuitionRange = "duoi-15" | "15-30" | "30-50" | "tren-50";
export type ProgramSort = "phu-hop" | "diem-giam" | "hoc-phi-tang" | "ten";
export type EducationLevel = "dai-hoc" | "cao-dang";
export type SchoolExplorerSortKey = "cutoff-desc" | "cutoff-asc" | "tuition-asc" | "name-asc";
export type SchoolExplorerScoreBracket = "all" | "under-20" | "20-24" | "24-27" | "over-27";

export interface ProgramFilters {
  q?: string;
  /** Phương thức của `score` (mặc định điểm thi THPT). Khác THPT thì chỉ hiện chương trình xét phương thức đó. */
  method?: AdmissionMethodKey;
  score?: number;
  combos?: string[];
  tuition?: TuitionRange;
  regions?: Region[];
  types?: SchoolType[];
  level?: EducationLevel;
  groups?: string[];
  majors?: string[];
  schools?: string[];
  sort?: ProgramSort;
  page?: number;
  pageSize?: number;
}

export const TUITION_RANGES: Record<TuitionRange, { label: string; min: number; max: number }> = {
  "duoi-15": { label: "Dưới 15 triệu", min: 0, max: 15 },
  "15-30": { label: "Từ 15 – 30 triệu", min: 15, max: 30 },
  "30-50": { label: "Từ 30 – 50 triệu", min: 30, max: 50 },
  "tren-50": { label: "Trên 50 triệu", min: 50, max: Number.POSITIVE_INFINITY },
};

export const SORT_LABELS: Record<ProgramSort, string> = {
  "phu-hop": "Phù hợp nhất",
  "diem-giam": "Điểm chuẩn ↓",
  "hoc-phi-tang": "Học phí ↑",
  ten: "Tên A → Z",
};

export const REGION_LABELS: Record<Region, string> = {
  bac: "Miền Bắc",
  trung: "Miền Trung",
  nam: "Miền Nam",
};

export const SCHOOL_TYPE_LABELS: Record<SchoolType, string> = {
  "cong-lap": "Công lập",
  "tu-thuc": "Tư thục",
  "quoc-te": "Quốc tế",
};

export const EDUCATION_LEVEL_LABELS: Record<EducationLevel, string> = {
  "dai-hoc": "Đại học & Học viện",
  "cao-dang": "Cao đẳng",
};

export type RawFilterParams = Record<string, string | string[] | undefined>;

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
const list = (v: string | string[] | undefined) =>
  (Array.isArray(v) ? v : v ? v.split(",") : []).map((s) => s.trim()).filter(Boolean);

/**
 * Quy tắc nghiệp vụ duy nhất kiểm tra học phí trung bình năm (`tuitionAvg`, đơn vị triệu đồng/năm)
 * có thuộc khung học phí `range` hay không:
 * - Bắt buộc chương trình đã công bố dữ liệu học phí (`tuitionAvg > 0`; giá trị `0` là chưa có dữ liệu).
 * - Mặc định dùng nửa khoảng `[min, max)` cho tìm kiếm chương trình & ngành học (`/chuong-trinh`, `/nganh`, `/api/programs`).
 * - Khi `options.inclusiveMax = true`, dùng đoạn đóng `[min, max]` để bảo toàn đúng hành vi sản phẩm hiện hành
 *   của danh mục trường (`/truong` `schoolOnly: true`) và bộ lọc chi tiết trường (`/truong/[slug]`).
 */
export function matchesTuitionRange(
  tuitionAvg: number | null | undefined,
  range: TuitionRange,
  options?: { inclusiveMax?: boolean },
): boolean {
  if (!hasTuitionData(tuitionAvg)) return false;
  const { min, max } = TUITION_RANGES[range];
  if (tuitionAvg < min) return false;
  return options?.inclusiveMax ? tuitionAvg <= max : tuitionAvg < max;
}

/**
 * Quy tắc trần ngân sách học phí theo con số cụ thể (triệu đồng/năm), dùng cho truy vấn ngôn ngữ tự nhiên:
 * - Không loại chương trình chưa có dữ liệu học phí (`tuitionAvg <= 0`), chỉ loại chương trình vượt trần (`> budgetMaxMillion`).
 */
export function matchesTuitionBudgetCeiling(
  tuitionAvg: number | null | undefined,
  budgetMaxMillion: number | null | undefined,
): boolean {
  if (budgetMaxMillion == null || !Number.isFinite(budgetMaxMillion)) return true;
  if (!hasTuitionData(tuitionAvg)) return true;
  return tuitionAvg <= budgetMaxMillion;
}

/** Lấy mốc điểm chuẩn THPT chính thức (không ước tính) gần nhất của một chương trình. */
export function latestOfficialProgramCutoff(
  program: Pick<Program, "cutoffs">,
): { year: number; score: number } | null {
  const real = (program.cutoffs || [])
    .filter((c) => !c.estimated && c.score > 0)
    .sort((a, b) => b.year - a.year);
  return real[0] ?? null;
}

/** Kiểm tra điểm chuẩn có thuộc khung điểm lọc nhanh trên trang chi tiết trường hay không. */
export function matchesCutoffScoreBracket(
  score: number | null,
  bracket: SchoolExplorerScoreBracket,
): boolean {
  if (bracket === "all") return true;
  if (score === null) return false;
  if (bracket === "under-20") return score < 20;
  if (bracket === "20-24") return score >= 20 && score < 24;
  if (bracket === "24-27") return score >= 24 && score < 27;
  return score >= 27;
}

export interface SchoolExplorerFilterCriteria {
  query?: string;
  selectedGroups?: readonly string[];
  selectedMethods?: readonly string[];
  selectedCombos?: readonly string[];
  selectedTraining?: string;
  selectedTuition?: TuitionRange | "";
  scoreBracket?: SchoolExplorerScoreBracket;
  sortBy?: SchoolExplorerSortKey;
}

/**
 * Nghiệp vụ lọc và sắp xếp danh sách chương trình trong trang chi tiết trường (`/truong/[slug]`).
 * Tách hoàn toàn quyết định nghiệp vụ khỏi React View Component.
 */
export function filterAndSortSchoolExplorerPrograms<
  T extends { program: Program; major: Pick<Major, "groupId" | "name"> },
>(items: readonly T[], criteria: SchoolExplorerFilterCriteria): T[] {
  const normQ = normalizeVi((criteria.query ?? "").trim());
  const selectedGroups = criteria.selectedGroups ?? [];
  const selectedMethods = criteria.selectedMethods ?? [];
  const selectedCombos = criteria.selectedCombos ?? [];
  const selectedTraining = criteria.selectedTraining ?? "";
  const selectedTuition = criteria.selectedTuition ?? "";
  const scoreBracket = criteria.scoreBracket ?? "all";
  const sortBy = criteria.sortBy ?? "cutoff-desc";

  const filtered = items.filter(({ program, major }) => {
    if (selectedGroups.length > 0 && !selectedGroups.includes(major.groupId || "khac")) return false;
    if (selectedMethods.length > 0) {
      const names = new Set((program.methods || []).map((m) => m.name));
      if (!selectedMethods.some((m) => names.has(m))) return false;
    }
    if (selectedCombos.length > 0) {
      const cbs = new Set((program.combos || []).map((c) => c.trim().toUpperCase()));
      if (!selectedCombos.some((c) => cbs.has(c))) return false;
    }
    if (selectedTraining) {
      const label = program.trainingType?.trim() || "Chương trình chuẩn";
      if (label !== selectedTraining) return false;
    }
    if (selectedTuition && !matchesTuitionRange(program.tuitionAvg, selectedTuition, { inclusiveMax: true })) {
      return false;
    }
    if (scoreBracket !== "all") {
      const latest = latestOfficialProgramCutoff(program);
      if (!matchesCutoffScoreBracket(latest ? latest.score : null, scoreBracket)) return false;
    }
    if (!normQ) return true;
    const hay = normalizeVi(
      `${program.name} ${program.admissionCode || ""} ${major.name} ${(program.combos || []).join(" ")} ${program.trainingType || ""}`,
    );
    return hay.includes(normQ);
  });

  return [...filtered].sort((a, b) => {
    const ca = latestOfficialProgramCutoff(a.program)?.score ?? null;
    const cb = latestOfficialProgramCutoff(b.program)?.score ?? null;
    if (sortBy === "cutoff-desc") {
      return (cb ?? -1) - (ca ?? -1) || a.program.name.localeCompare(b.program.name, "vi");
    }
    if (sortBy === "cutoff-asc") {
      return (ca ?? 999) - (cb ?? 999) || a.program.name.localeCompare(b.program.name, "vi");
    }
    if (sortBy === "tuition-asc") {
      const ta = hasTuitionData(a.program.tuitionAvg) ? a.program.tuitionAvg : 9999;
      const tb = hasTuitionData(b.program.tuitionAvg) ? b.program.tuitionAvg : 9999;
      return ta - tb || a.program.name.localeCompare(b.program.name, "vi");
    }
    return a.program.name.localeCompare(b.program.name, "vi");
  });
}

export function parseProgramFilters(params: RawFilterParams): ProgramFilters {
  const scoreRaw = Number(one(params.score)?.replace(",", "."));
  const pageRaw = Number(one(params.page));
  const pageSizeRaw = Number(one(params.pageSize));
  const tuition = one(params.tuition) as TuitionRange | undefined;
  const sort = one(params.sort) as ProgramSort | undefined;
  const level = one(params.level) as EducationLevel | undefined;
  const methodRaw = one(params.method);
  const method = isMethodKey(methodRaw) && methodRaw !== "thpt" ? methodRaw : undefined;
  const max = ADMISSION_METHODS[method ?? "thpt"].max;
  return {
    q: one(params.q)?.trim().slice(0, 100) || undefined,
    method,
    score: Number.isFinite(scoreRaw) && scoreRaw > 0 && scoreRaw <= max ? scoreRaw : undefined,
    combos: list(params.combos),
    tuition: tuition && tuition in TUITION_RANGES ? tuition : undefined,
    regions: list(params.regions).filter((r): r is Region => r in REGION_LABELS),
    types: list(params.types).filter((t): t is SchoolType => t in SCHOOL_TYPE_LABELS),
    level: level && level in EDUCATION_LEVEL_LABELS ? level : undefined,
    groups: list(params.groups),
    majors: list(params.majors),
    schools: list(params.schools ?? params.school),
    sort: sort && sort in SORT_LABELS ? sort : undefined,
    page: Number.isInteger(pageRaw) && pageRaw > 1 ? pageRaw : undefined,
    pageSize: Number.isInteger(pageSizeRaw) && pageSizeRaw > 0 ? Math.min(pageSizeRaw, 300) : undefined,
  };
}

/** Chuẩn hóa tham số URL riêng cho danh mục Tìm trường (`/truong`), chỉ giữ điều kiện cấp trường. */
export function parseSchoolDirectoryFilters(raw: RawFilterParams): ProgramFilters {
  return parseProgramFilters({
    q: raw.q,
    regions: raw.regions ?? raw.region,
    types: raw.types ?? raw.type,
    level: raw.level,
    tuition: raw.tuition,
    sort: raw.sort,
    page: raw.page,
  });
}

/** Chuẩn hóa tham số URL cho danh mục Tìm ngành (`/nganh`), hỗ trợ cả dạng số ít lẫn số nhiều. */
export function parseMajorDirectoryFilters(raw: RawFilterParams): ProgramFilters {
  return parseProgramFilters({
    ...raw,
    groups: raw.groups ?? raw.group,
    regions: raw.regions ?? raw.region,
    combos: raw.combos ?? raw.combo,
    types: raw.types ?? raw.type,
  });
}

export function serializeProgramFilters(f: ProgramFilters): string {
  const sp = new URLSearchParams();
  if (f.q) sp.set("q", f.q);
  if (f.method && f.method !== "thpt") sp.set("method", f.method);
  if (f.score != null) sp.set("score", String(f.score));
  if (f.combos?.length) sp.set("combos", f.combos.join(","));
  if (f.tuition) sp.set("tuition", f.tuition);
  if (f.regions?.length) sp.set("regions", f.regions.join(","));
  if (f.types?.length) sp.set("types", f.types.join(","));
  if (f.level) sp.set("level", f.level);
  if (f.groups?.length) sp.set("groups", f.groups.join(","));
  if (f.majors?.length) sp.set("majors", f.majors.join(","));
  if (f.schools?.length) sp.set("schools", f.schools.join(","));
  if (f.sort && f.sort !== "phu-hop") sp.set("sort", f.sort);
  if (f.page && f.page > 1) sp.set("page", String(f.page));
  if (f.pageSize && f.pageSize !== 6) sp.set("pageSize", String(f.pageSize));
  const s = sp.toString();
  return s ? `?${s}` : "";
}

export function hasActiveFilters(f: ProgramFilters): boolean {
  return Boolean(
    f.q ||
      (f.method && f.method !== "thpt") ||
      f.score != null ||
      f.combos?.length ||
      f.tuition ||
      f.regions?.length ||
      f.types?.length ||
      f.level ||
      f.groups?.length ||
      f.majors?.length ||
      f.schools?.length,
  );
}
