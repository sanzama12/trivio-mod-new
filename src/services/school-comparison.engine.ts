/**
 * SERVICE LAYER — Independent Deterministic University Comparison Engine
 *
 * Bộ máy so sánh cấp trường đại học độc lập tại backend (KHÔNG phụ thuộc AI, KHÔNG gộp ngành học):
 * - Chuẩn hóa tiền tệ về VNĐ/năm và VNĐ/tháng (giữ nguyên khoảng giá, không tự lấy trung bình).
 * - Phân biệt dữ liệu chính thức vs dữ liệu ước tính vs dữ liệu thiếu (không đổi thiếu thành 0).
 * - Kiểm tra tính tương thích về năm, phương thức, thang điểm, hệ thống xếp hạng và phạm vi khảo sát.
 * - Xác định lợi thế tài chính chặt chẽ (chỉ ghi nhận khi khoảng chi phí KHÔNG chồng lấn).
 * - Đảm bảo tính nhất quán tuyệt đối: cùng đầu vào luôn cho cùng một kết quả.
 */

import type { Program, Region, School } from "@/domain/types";
import {
  COMPARISON_CRITERIA_REGISTRY,
  COMPARISON_GROUPS,
  INSTITUTION_KIND_LABELS,
  type AnnualCostChartSeries,
  type ComparisonCell,
  type ComparisonCriterionConfig,
  type ComparisonCriterionRow,
  type ComparisonFeaturedProgram,
  type ComparisonSummaryFact,
  type ComparisonUniversityColumn,
  type CutoffTrendSeries,
  type DataVerificationStatus,
  type InstitutionKind,
  type SchoolComparisonProfileRecord,
  type TuitionChartSeries,
  type UniversityComparisonReport,
} from "@/domain/school-comparison";
import { REGION_LABELS, SCHOOL_TYPE_LABELS } from "./program.filters";
import { isPrimaryDocumentUrl } from "./chatbot-evidence";
import { normalizeVi } from "@/lib/text";

export const COMPARISON_ENGINE_VERSION = "1.0.0";

const STUDY_MONTHS_PER_YEAR = 10;
const ANNUAL_COST_ASSUMPTION =
  "Giả định minh bạch: Học phí chính thức (1 năm học) + 10 tháng × (Sinh hoạt ăn uống cơ bản + Thuê trọ sinh viên tham khảo + Đi lại nội đô). Tiền thuê trọ được tách riêng với sinh hoạt cơ bản và không tính trùng ký túc xá.";

export interface SchoolComparisonRawInput {
  school: School;
  programs: Program[];
  profile?: SchoolComparisonProfileRecord | null;
}

// ============================================================================
// 1. PHÂN LOẠI ĐƠN VỊ & CHUẨN HÓA ĐƠN VỊ TIỀN TỆ (VNĐ)
// ============================================================================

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

export function formatVndCompact(amount: number): string {
  const tr = amount / 1_000_000;
  if (tr >= 1) {
    const rounded = Math.round(tr * 10) / 10;
    return `${rounded.toLocaleString("vi-VN")} triệu VNĐ`;
  }
  return formatVnd(amount);
}

export function formatVndRange(minVnd: number, maxVnd: number, unitSuffix: string): string {
  if (minVnd === maxVnd) return `${formatVnd(minVnd)} ${unitSuffix}`.trim();
  return `${formatVnd(minVnd)} – ${formatVnd(maxVnd)} ${unitSuffix}`.trim();
}

function safeHttpsUrl(url?: string | null): string | null {
  if (!url) return null;
  const trimmed = url.trim();
  if (!/^https?:\/\//i.test(trimmed)) return null;
  return trimmed;
}

function buildGoogleMapsUrl(school: School, address?: string | null): string {
  const query = [address || school.name, school.city, "Việt Nam"].filter(Boolean).join(", ");
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
}

// ============================================================================
// 2. KHUNG ƯỚC TÍNH CHI PHÍ SINH HOẠT THEO ĐỊA BÀN (TÁCH BẠCH 3 MỤC KHÔNG TRÙNG)
// ============================================================================

interface RegionalLivingEstimate {
  tierLabel: string;
  livingMinVnd: number;
  livingMaxVnd: number;
  housingMinVnd: number;
  housingMaxVnd: number;
  commuteMinVnd: number;
  commuteMaxVnd: number;
}

function estimateRegionalLivingCosts(city: string, region: Region): RegionalLivingEstimate | null {
  const c = normalizeVi(city || "").toLowerCase();
  if (!c && !region) return null;

  // Đô thị đặc biệt: Hà Nội & TP. Hồ Chí Minh
  if (c.includes("ha noi") || c.includes("ho chi minh") || c.includes("tp hcm") || c.includes("tphcm")) {
    return {
      tierLabel: `Khung ước tính đô thị lớn (${city})`,
      livingMinVnd: 2_500_000,
      livingMaxVnd: 4_000_000,
      housingMinVnd: 1_800_000,
      housingMaxVnd: 3_500_000,
      commuteMinVnd: 200_000,
      commuteMaxVnd: 500_000,
    };
  }

  // Thành phố trực thuộc TW & trung tâm vùng: Đà Nẵng, Hải Phòng, Cần Thơ, Huế
  if (
    c.includes("da nang") ||
    c.includes("hai phong") ||
    c.includes("can tho") ||
    c.includes("hue") ||
    c.includes("nha trang") ||
    c.includes("khanh hoa") ||
    c.includes("binh duong") ||
    c.includes("dong nai")
  ) {
    return {
      tierLabel: `Khung ước tính đô thị trung tâm (${city})`,
      livingMinVnd: 2_000_000,
      livingMaxVnd: 3_200_000,
      housingMinVnd: 1_200_000,
      housingMaxVnd: 2_400_000,
      commuteMinVnd: 150_000,
      commuteMaxVnd: 400_000,
    };
  }

  // Các tỉnh/thành phố khác
  return {
    tierLabel: `Khung ước tính địa phương (${city || REGION_LABELS[region]})`,
    livingMinVnd: 1_600_000,
    livingMaxVnd: 2_600_000,
    housingMinVnd: 900_000,
    housingMaxVnd: 1_800_000,
    commuteMinVnd: 120_000,
    commuteMaxVnd: 350_000,
  };
}

// ============================================================================
// 3. TỔNG HỢP CHỈ SỐ CẤP TRƯỜNG TỪ DỮ LIỆU THẬT TRONG HỆ THỐNG
// ============================================================================

interface NormalizedSchoolMetrics {
  school: School;
  profile: SchoolComparisonProfileRecord | null;
  institutionKind: InstitutionKind;
  institutionKindLabel: string;
  tuitionMinVnd: number | null;
  tuitionMaxVnd: number | null;
  tuitionStatus: DataVerificationStatus;
  tuitionSourceUrl: string | null;
  tuitionSourceLabel: string | null;
  tuitionUpdatedAt: string | null;
  livingEstimate: RegionalLivingEstimate | null;
  totalQuota: number | null;
  quotaStatus: DataVerificationStatus;
  methods: string[];
  methodTags: string[];
  tuitionMinMillion: number | null;
  tuitionMaxMillion: number | null;
  programCount: number;
  majorCount: number;
  featuredPrograms: ComparisonFeaturedProgram[];
  thptByYear: Map<number, { min: number; max: number; count: number }>;
  hocbaByYear: Map<number, { min: number; max: number; count: number }>;
  latestThptYear: number | null;
  latestHocbaYear: number | null;
  latestDataYear: number | null;
  latestUpdatedAt: string | null;
  primarySourceUrl: string | null;
  primarySourceLabel: string | null;
  admissionPortalUrl: string | null;
}

function normalizeSchoolInput(input: SchoolComparisonRawInput): NormalizedSchoolMetrics {
  const { school, programs, profile = null } = input;
  const visiblePrograms = programs.filter((p) => !p.hidden);
  const institutionKind = classifyInstitutionKind(school);
  const institutionKindLabel = INSTITUTION_KIND_LABELS[institutionKind];

  // 1. Học phí cấp trường quy đổi về VNĐ/năm (giữ nguyên khoảng min – max)
  const validTuitions = visiblePrograms.filter(
    (p) => typeof p.tuitionMin === "number" && typeof p.tuitionMax === "number" && p.tuitionMin > 0 && p.tuitionMax >= p.tuitionMin,
  );
  const tuitionMinMillion = validTuitions.length
    ? Math.min(...validTuitions.map((p) => p.tuitionMin))
    : null;
  const tuitionMaxMillion = validTuitions.length
    ? Math.max(...validTuitions.map((p) => p.tuitionMax))
    : null;
  const tuitionMinVnd = tuitionMinMillion !== null ? millionToVnd(tuitionMinMillion) : null;
  const tuitionMaxVnd = tuitionMaxMillion !== null ? millionToVnd(tuitionMaxMillion) : null;

  const verifiedTuitionCount = validTuitions.filter(
    (p) => Boolean(p.verifiedFields?.tuition || p.schoolVerifiedAt || (isPrimaryDocumentUrl(p.sourceUrl) && p.sourceCheckedAt)),
  ).length;
  const tuitionStatus: DataVerificationStatus =
    tuitionMinVnd == null || tuitionMaxVnd == null
      ? "unpublished"
      : verifiedTuitionCount > 0
        ? "verified"
        : "unverified";

  // 2. Tổng chỉ tiêu cấp trường (KHÔNG đổi thiếu thành 0)
  const validQuotas = visiblePrograms.filter((p) => typeof p.quota === "number" && p.quota > 0);
  const totalQuota = validQuotas.length > 0 ? validQuotas.reduce((sum, p) => sum + p.quota, 0) : null;
  const verifiedQuotaCount = validQuotas.filter(
    (p) => Boolean(p.verifiedFields?.quota || p.schoolVerifiedAt || (isPrimaryDocumentUrl(p.sourceUrl) && p.sourceCheckedAt)),
  ).length;
  const quotaStatus: DataVerificationStatus =
    totalQuota == null ? "unpublished" : verifiedQuotaCount > 0 ? "verified" : "unverified";

  // 3. Phương thức xét tuyển cấp trường + nhãn gọn
  const toShortMethodTag = (rawName: string, rawTag?: string): string => {
    const norm = normalizeVi(rawName).toLowerCase();
    if (norm.includes("thpt") || norm.includes("tot nghiep")) return "THPT";
    if (norm.includes("hoc ba")) return "Học bạ";
    if (norm.includes("v-sat") || norm.includes("vsat")) return "V-SAT";
    if ((norm.includes("danh gia nang luc") || norm.includes("dgnl")) && (norm.includes("ha noi") || norm.includes("hsa"))) return "ĐGNL HN";
    if ((norm.includes("danh gia nang luc") || norm.includes("dgnl")) && (norm.includes("tp") || norm.includes("hcm") || norm.includes("quoc gia"))) return "ĐGNL HCM";
    if (norm.includes("danh gia nang luc") || norm.includes("dgnl")) return "ĐGNL";
    if (norm.includes("tu duy") || norm.includes("tsa")) return "Tư duy";
    if (norm.includes("su pham") && norm.includes("ha noi")) return "SP HN";
    if (norm.includes("tuyen thang") || norm.includes("uu tien")) return "Tuyển thẳng";
    if (norm.includes("ielts") || norm.includes("sat") || norm.includes("chung chi")) return "Chứng chỉ QT";
    if (norm.includes("nang khieu")) return "Năng khiếu";
    return rawTag?.trim() || rawName.trim();
  };

  const methodSet = new Set<string>();
  const methodTagSet = new Set<string>();
  for (const p of visiblePrograms) {
    for (const m of p.methods ?? []) {
      if (m.name?.trim()) {
        methodSet.add(m.name.trim());
        methodTagSet.add(toShortMethodTag(m.name, m.tag));
      }
    }
  }
  const methods = [...methodSet];
  const methodTags = [...methodTagSet];

  // Top 5 ngành đào tạo tiêu biểu (ưu tiên ngành có điểm chuẩn cao nhất gần đây)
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

  const programCount = visiblePrograms.length;
  const majorCount = new Set(visiblePrograms.map((p) => p.majorId)).size;

  // 4. Khoảng điểm chuẩn THPT & Học bạ toàn trường tách theo từng năm (chỉ nhận số liệu chính thức !estimated)
  const thptByYear = new Map<number, { min: number; max: number; count: number }>();
  const hocbaByYear = new Map<number, { min: number; max: number; count: number }>();

  for (const p of visiblePrograms) {
    for (const c of p.cutoffs ?? []) {
      if (!c.estimated && typeof c.score === "number" && c.score > 0 && c.score <= 30) {
        const cur = thptByYear.get(c.year);
        if (!cur) thptByYear.set(c.year, { min: c.score, max: c.score, count: 1 });
        else {
          cur.min = Math.min(cur.min, c.score);
          cur.max = Math.max(cur.max, c.score);
          cur.count += 1;
        }
      }
    }
    for (const c of p.altCutoffs ?? []) {
      if (c.method === "hocba" && !c.estimated && typeof c.score === "number" && c.score > 0 && c.score <= 30) {
        const cur = hocbaByYear.get(c.year);
        if (!cur) hocbaByYear.set(c.year, { min: c.score, max: c.score, count: 1 });
        else {
          cur.min = Math.min(cur.min, c.score);
          cur.max = Math.max(cur.max, c.score);
          cur.count += 1;
        }
      }
    }
  }

  const thptYears = [...thptByYear.keys()].sort((a, b) => a - b);
  const hocbaYears = [...hocbaByYear.keys()].sort((a, b) => a - b);
  const latestThptYear = thptYears.length ? thptYears[thptYears.length - 1] : null;
  const latestHocbaYear = hocbaYears.length ? hocbaYears[hocbaYears.length - 1] : null;
  const latestDataYear =
    Math.max(latestThptYear ?? 0, latestHocbaYear ?? 0, profile?.dataYear ?? 0) || null;

  // Nguồn xác minh tốt nhất cấp trường
  const bestSourceProgram = visiblePrograms.find((p) => isPrimaryDocumentUrl(p.sourceUrl) && p.sourceCheckedAt)
    ?? visiblePrograms.find((p) => Boolean(p.sourceUrl));
  const latestUpdatedAt =
    profile?.updatedAt ??
    bestSourceProgram?.sourceCheckedAt ??
    visiblePrograms.map((p) => p.updatedAt).filter(Boolean).sort().at(-1) ??
    null;

  const primarySourceUrl =
    safeHttpsUrl(profile?.sourceUrl) ?? safeHttpsUrl(bestSourceProgram?.sourceUrl) ?? safeHttpsUrl(school.website);
  const primarySourceLabel =
    profile?.sourceLabel ??
    (bestSourceProgram?.source ? `${bestSourceProgram.source} (${school.shortName})` : null) ??
    (primarySourceUrl ? `Cổng thông tin chính thức ${school.shortName}` : null);

  const admissionPortalUrl =
    safeHttpsUrl(profile?.admissionPortalUrl) ?? safeHttpsUrl(bestSourceProgram?.sourceUrl) ?? safeHttpsUrl(school.website);

  return {
    school,
    profile,
    institutionKind,
    institutionKindLabel,
    tuitionMinVnd,
    tuitionMaxVnd,
    tuitionStatus,
    tuitionSourceUrl: safeHttpsUrl(bestSourceProgram?.sourceUrl) ?? safeHttpsUrl(school.website),
    tuitionSourceLabel: bestSourceProgram?.source || primarySourceLabel,
    tuitionUpdatedAt: latestUpdatedAt,
    livingEstimate: estimateRegionalLivingCosts(school.city, school.region),
    totalQuota,
    quotaStatus,
    methods,
    methodTags,
    tuitionMinMillion,
    tuitionMaxMillion,
    programCount,
    majorCount,
    featuredPrograms,
    thptByYear,
    hocbaByYear,
    latestThptYear,
    latestHocbaYear,
    latestDataYear,
    latestUpdatedAt,
    primarySourceUrl,
    primarySourceLabel,
    admissionPortalUrl,
  };
}

// ============================================================================
// 4. LOGIC SO SÁNH & ĐÁNH GIÁ LỢI THẾ CHẶT CHẼ (MỤC 7 & 8)
// ============================================================================

function missingCell(
  schoolId: string,
  status: "no_data" | "unpublished" | "not_applicable" = "no_data",
  customText?: string,
  sourceLabel?: string | null,
  sourceUrl?: string | null,
): ComparisonCell {
  const defaultText =
    status === "unpublished"
      ? "Chưa công bố"
      : status === "not_applicable"
        ? "Không áp dụng"
        : "Chưa có dữ liệu";
  return {
    schoolId,
    displayValue: customText ?? defaultText,
    numericMin: null,
    numericMax: null,
    status,
    evaluation: "missing",
    sourceLabel: sourceLabel ?? null,
    sourceUrl: sourceUrl ?? null,
  };
}

/**
 * So sánh khoảng chi phí (thấp hơn có lợi):
 * - Chỉ gắn "advantage" cho trường A nếu A.max < B.min với MỌI trường hợp lệ khác (không chồng lấn!).
 * - Nếu 2 khoảng chồng lấn -> gắn "overlapping" ("Khoảng chồng lấn"), KHÔNG khẳng định trường nào rẻ hơn.
 * - Dữ liệu thiếu giữ nguyên "missing", không bị phạt.
 */
function applyStrictRangeLowerBetter(cells: ComparisonCell[]): void {
  const valid = cells.filter(
    (c) => c.evaluation !== "missing" && typeof c.numericMin === "number" && typeof c.numericMax === "number",
  );
  if (valid.length < 2) return;

  const allEqual = valid.every(
    (c) => c.numericMin === valid[0].numericMin && c.numericMax === valid[0].numericMax,
  );
  if (allEqual) {
    for (const c of valid) {
      c.evaluation = "equivalent";
      c.evaluationLabel = "Tương đương";
    }
    return;
  }

  const lowestMax = Math.min(...valid.map((c) => c.numericMax!));
  const strictlyLowerWinners = valid.filter((candidate) =>
    valid.every((other) => other.schoolId === candidate.schoolId || candidate.numericMax! < other.numericMin!),
  );

  if (strictlyLowerWinners.length === 1) {
    const winner = strictlyLowerWinners[0];
    for (const c of valid) {
      if (c.schoolId === winner.schoolId) {
        c.evaluation = "advantage";
        c.evaluationLabel = "Lợi thế tài chính rõ rệt";
      } else {
        c.evaluation = "disadvantage";
        c.evaluationLabel = "Mức chi phí cao hơn";
      }
    }
    return;
  }

  // Kiểm tra trường hợp có ít nhất một trường hoàn toàn cao hơn mức trần thấp nhất hoặc chồng lấn
  for (const c of valid) {
    const overlapsAnyOther = valid.some(
      (o) => o.schoolId !== c.schoolId && c.numericMin! <= o.numericMax! && o.numericMin! <= c.numericMax!,
    );
    if (overlapsAnyOther) {
      c.evaluation = "overlapping";
      c.evaluationLabel = "Khoảng giá chồng lấn";
    } else if (c.numericMax === lowestMax) {
      c.evaluation = "advantage";
      c.evaluationLabel = "Lợi thế tài chính";
    } else if (c.numericMin! > lowestMax) {
      c.evaluation = "disadvantage";
      c.evaluationLabel = "Mức chi phí cao hơn";
    } else {
      c.evaluation = "neutral";
    }
  }
}

/**
 * So sánh tỷ lệ cao hơn có lợi (chỉ chạy khi đã xác nhận `comparable === true` về cùng năm & phạm vi!).
 */
function applyHigherBetterIfComparable(cells: ComparisonCell[], comparable: boolean, tolerance = 2): void {
  if (!comparable) return;
  const valid = cells.filter((c) => c.evaluation !== "missing" && typeof c.numericMin === "number");
  if (valid.length < 2) return;

  const maxVal = Math.max(...valid.map((c) => c.numericMin!));
  const minVal = Math.min(...valid.map((c) => c.numericMin!));
  if (maxVal - minVal < tolerance) {
    for (const c of valid) {
      c.evaluation = "equivalent";
      c.evaluationLabel = "Tương đương";
    }
    return;
  }

  for (const c of valid) {
    if (c.numericMin === maxVal) {
      c.evaluation = "advantage";
      c.evaluationLabel = "Tỷ lệ cao hơn (cùng khảo sát)";
    } else {
      c.evaluation = "neutral";
    }
  }
}

function detectMeaningfulDifference(cells: ComparisonCell[]): boolean {
  const nonMissing = cells.filter((c) => c.evaluation !== "missing");
  if (nonMissing.length <= 1) {
    // Nếu có trường có dữ liệu và trường thiếu dữ liệu -> vẫn có khác biệt về độ đầy đủ thông tin
    return nonMissing.length === 1 && cells.length > 1;
  }
  const signatures = new Set(
    cells.map((c) => {
      if (c.evaluation === "missing") return "__MISSING__";
      if (typeof c.numericMin === "number" || typeof c.numericMax === "number") {
        return `${c.numericMin ?? ""}:${c.numericMax ?? ""}`;
      }
      if (c.listItems?.length) return [...c.listItems].sort().join("|");
      return normalizeVi(c.displayValue).toLowerCase();
    }),
  );
  return signatures.size > 1;
}

// ============================================================================
// 5. DỰNG TỪNG HÀNG TIÊU CHÍ CHO 10 NHÓM (CONFIGURATION-DRIVEN)
// ============================================================================

function buildRowForCriterion(
  config: ComparisonCriterionConfig,
  metricsList: NormalizedSchoolMetrics[],
): ComparisonCriterionRow {
  let comparable = true;
  let incompatibilityReason: string | null = null;
  let cells: ComparisonCell[] = [];

  switch (config.code) {
    // ---------------- 01. HỌC PHÍ & CHI PHÍ ----------------
    case "tuition_annual_range": {
      cells = metricsList.map((m) => {
        if (m.tuitionMinVnd == null || m.tuitionMaxVnd == null) {
          return missingCell(m.school.id, "unpublished", "Chưa công bố học phí", m.primarySourceLabel, m.primarySourceUrl);
        }
        return {
          schoolId: m.school.id,
          displayValue: formatVndRange(m.tuitionMinVnd, m.tuitionMaxVnd, "/ năm"),
          subText: "Giữ nguyên khoảng công bố toàn trường (không tự lấy trung bình)",
          numericMin: m.tuitionMinVnd,
          numericMax: m.tuitionMaxVnd,
          status: m.tuitionStatus,
          evaluation: "neutral",
          dataYear: m.latestDataYear,
          updatedAt: m.tuitionUpdatedAt,
          sourceLabel: m.tuitionSourceLabel,
          sourceUrl: m.tuitionSourceUrl,
        };
      });
      applyStrictRangeLowerBetter(cells);
      break;
    }

    case "tuition_increase_policy": {
      cells = metricsList.map((m) => {
        const policy = m.profile?.tuitionIncreasePolicy?.trim();
        if (!policy) {
          return missingCell(m.school.id, "no_data", "Chưa có dữ liệu công bố", m.primarySourceLabel, m.primarySourceUrl);
        }
        return {
          schoolId: m.school.id,
          displayValue: policy,
          status: m.profile?.verificationStatus ?? "unverified",
          evaluation: "neutral",
          dataYear: m.profile?.dataYear ?? m.latestDataYear,
          updatedAt: m.profile?.updatedAt ?? m.latestUpdatedAt,
          sourceLabel: m.profile?.sourceLabel ?? m.primarySourceLabel,
          sourceUrl: m.profile?.sourceUrl ?? m.primarySourceUrl,
        };
      });
      break;
    }

    case "mandatory_other_fees": {
      cells = metricsList.map((m) => {
        const fees = m.profile?.mandatoryOtherFees?.trim();
        if (!fees) {
          return missingCell(m.school.id, "no_data", "Chưa có dữ liệu công bố", m.primarySourceLabel, m.primarySourceUrl);
        }
        return {
          schoolId: m.school.id,
          displayValue: fees,
          status: m.profile?.verificationStatus ?? "unverified",
          evaluation: "neutral",
          dataYear: m.profile?.dataYear ?? m.latestDataYear,
          updatedAt: m.profile?.updatedAt ?? m.latestUpdatedAt,
          sourceLabel: m.profile?.sourceLabel ?? m.primarySourceLabel,
          sourceUrl: m.profile?.sourceUrl ?? m.primarySourceUrl,
        };
      });
      break;
    }

    case "living_cost_monthly": {
      cells = metricsList.map((m) => {
        if (!m.livingEstimate) return missingCell(m.school.id, "no_data");
        return {
          schoolId: m.school.id,
          displayValue: formatVndRange(m.livingEstimate.livingMinVnd, m.livingEstimate.livingMaxVnd, "/ tháng"),
          subText: `${m.livingEstimate.tierLabel} · Ăn uống & sinh hoạt cơ bản (chưa gồm tiền trọ/KTX)`,
          numericMin: m.livingEstimate.livingMinVnd,
          numericMax: m.livingEstimate.livingMaxVnd,
          status: "estimated",
          evaluation: "neutral",
          assumption: "Tách riêng tiền ăn uống/sinh hoạt với tiền thuê trọ và ký túc xá để tránh tính trùng.",
          sourceLabel: "Khung ước tính mặt bằng sinh hoạt khu vực",
        };
      });
      applyStrictRangeLowerBetter(cells);
      break;
    }

    case "housing_rent_monthly": {
      cells = metricsList.map((m) => {
        if (!m.livingEstimate) return missingCell(m.school.id, "no_data");
        return {
          schoolId: m.school.id,
          displayValue: formatVndRange(m.livingEstimate.housingMinVnd, m.livingEstimate.housingMaxVnd, "/ tháng"),
          subText: `${m.livingEstimate.tierLabel} · Phòng trọ sinh viên phổ thông quanh khu vực`,
          numericMin: m.livingEstimate.housingMinVnd,
          numericMax: m.livingEstimate.housingMaxVnd,
          status: "estimated",
          evaluation: "neutral",
          assumption: "Tham khảo giá thuê phòng trọ ghép/cơ bản tại tỉnh/thành phố đặt cơ sở chính.",
          sourceLabel: "Khung ước tính giá thuê trọ sinh viên khu vực",
        };
      });
      applyStrictRangeLowerBetter(cells);
      break;
    }

    case "commute_cost_monthly": {
      cells = metricsList.map((m) => {
        if (!m.livingEstimate) return missingCell(m.school.id, "no_data");
        return {
          schoolId: m.school.id,
          displayValue: formatVndRange(m.livingEstimate.commuteMinVnd, m.livingEstimate.commuteMaxVnd, "/ tháng"),
          subText: "Vé tháng xe buýt sinh viên hoặc xăng xe di chuyển nội đô",
          numericMin: m.livingEstimate.commuteMinVnd,
          numericMax: m.livingEstimate.commuteMaxVnd,
          status: "estimated",
          evaluation: "neutral",
          assumption: "Ước tính chi phí di chuyển nội đô cơ bản cho sinh viên.",
          sourceLabel: "Khung ước tính chi phí đi lại khu vực",
        };
      });
      applyStrictRangeLowerBetter(cells);
      break;
    }

    case "total_estimated_annual_cost": {
      cells = metricsList.map((m) => {
        if (m.tuitionMinVnd == null || m.tuitionMaxVnd == null || !m.livingEstimate) {
          return missingCell(
            m.school.id,
            "no_data",
            "Không tính khi thiếu học phí chính thức",
            m.primarySourceLabel,
            m.primarySourceUrl,
          );
        }
        const monthlyMin =
          m.livingEstimate.livingMinVnd + m.livingEstimate.housingMinVnd + m.livingEstimate.commuteMinVnd;
        const monthlyMax =
          m.livingEstimate.livingMaxVnd + m.livingEstimate.housingMaxVnd + m.livingEstimate.commuteMaxVnd;
        const totalMin = m.tuitionMinVnd + monthlyMin * STUDY_MONTHS_PER_YEAR;
        const totalMax = m.tuitionMaxVnd + monthlyMax * STUDY_MONTHS_PER_YEAR;
        return {
          schoolId: m.school.id,
          displayValue: formatVndRange(totalMin, totalMax, "/ năm"),
          subText: `Gồm học phí chính thức + ${STUDY_MONTHS_PER_YEAR} tháng sinh hoạt, thuê trọ & đi lại ước tính`,
          numericMin: totalMin,
          numericMax: totalMax,
          status: "estimated",
          evaluation: "neutral",
          assumption: ANNUAL_COST_ASSUMPTION,
          sourceLabel: "Tổng hợp: Học phí hệ thống + Khung ước tính khu vực",
          sourceUrl: m.tuitionSourceUrl,
        };
      });
      applyStrictRangeLowerBetter(cells);
      break;
    }

    // ---------------- 02. VỊ TRÍ ĐỊA LÝ & GIAO THÔNG ----------------
    case "location_city_region": {
      cells = metricsList.map((m) => ({
        schoolId: m.school.id,
        displayValue: m.school.city ? `${m.school.city} (${REGION_LABELS[m.school.region]})` : REGION_LABELS[m.school.region],
        subText: "Lợi thế vị trí phụ thuộc nơi cư trú của học sinh",
        status: m.school.city ? "verified" : "unverified",
        evaluation: "neutral",
        sourceLabel: m.primarySourceLabel,
        sourceUrl: m.primarySourceUrl,
      }));
      break;
    }

    case "main_headquarters_address": {
      cells = metricsList.map((m) => {
        const addr = m.profile?.headquartersAddress?.trim() || m.school.campuses?.[0]?.trim();
        if (!addr) {
          return missingCell(
            m.school.id,
            "no_data",
            `Chưa có địa chỉ số nhà (khu vực: ${m.school.city || REGION_LABELS[m.school.region]})`,
            m.primarySourceLabel,
            m.primarySourceUrl,
          );
        }
        return {
          schoolId: m.school.id,
          displayValue: addr,
          linkUrl: buildGoogleMapsUrl(m.school, addr),
          linkLabel: "Mở vị trí trên Google Maps",
          status: m.profile?.headquartersAddress ? (m.profile.verificationStatus ?? "verified") : "unverified",
          evaluation: "neutral",
          updatedAt: m.profile?.updatedAt ?? m.latestUpdatedAt,
          sourceLabel: m.profile?.sourceLabel ?? m.primarySourceLabel,
          sourceUrl: m.profile?.sourceUrl ?? m.primarySourceUrl,
        };
      });
      break;
    }

    case "campus_locations": {
      cells = metricsList.map((m) => {
        const campuses = (m.school.campuses ?? []).filter(Boolean);
        return {
          schoolId: m.school.id,
          displayValue:
            campuses.length > 0
              ? `${campuses.length} cơ sở ghi nhận`
              : `Đặt tại ${m.school.city || REGION_LABELS[m.school.region]}`,
          listItems: campuses.length > 0 ? campuses : undefined,
          linkUrl: buildGoogleMapsUrl(m.school, m.profile?.headquartersAddress ?? campuses[0] ?? null),
          linkLabel: "Xem trên bản đồ",
          status: campuses.length > 0 ? "verified" : "unverified",
          evaluation: "neutral",
          sourceLabel: m.primarySourceLabel,
          sourceUrl: m.primarySourceUrl,
        };
      });
      break;
    }

    case "public_transport_and_amenities": {
      cells = metricsList.map((m) => {
        const info = m.profile?.publicTransportSummary?.trim();
        if (!info) return missingCell(m.school.id, "no_data", "Chưa có dữ liệu khảo sát giao thông/tiện ích");
        return {
          schoolId: m.school.id,
          displayValue: info,
          status: m.profile?.verificationStatus ?? "unverified",
          evaluation: "neutral",
          updatedAt: m.profile?.updatedAt,
          sourceLabel: m.profile?.sourceLabel,
          sourceUrl: m.profile?.sourceUrl,
        };
      });
      break;
    }

    // ---------------- 03. THÔNG TIN TUYỂN SINH CẤP TRƯỜNG ----------------
    case "admission_latest_year": {
      cells = metricsList.map((m) => {
        if (!m.latestDataYear) return missingCell(m.school.id, "no_data");
        return {
          schoolId: m.school.id,
          displayValue: `Năm ${m.latestDataYear}`,
          numericMin: m.latestDataYear,
          numericMax: m.latestDataYear,
          status: "verified",
          evaluation: "neutral",
          dataYear: m.latestDataYear,
          updatedAt: m.latestUpdatedAt,
          sourceLabel: m.primarySourceLabel,
          sourceUrl: m.primarySourceUrl,
        };
      });
      break;
    }

    case "admission_total_quota": {
      cells = metricsList.map((m) => {
        if (m.totalQuota == null) {
          return missingCell(m.school.id, "unpublished", "Chưa công bố tổng chỉ tiêu", m.primarySourceLabel, m.primarySourceUrl);
        }
        return {
          schoolId: m.school.id,
          displayValue: `${m.totalQuota.toLocaleString("vi-VN")} chỉ tiêu`,
          subText: "Tổng chỉ tiêu ghi nhận từ danh mục chương trình toàn trường",
          numericMin: m.totalQuota,
          numericMax: m.totalQuota,
          status: m.quotaStatus,
          evaluation: "neutral",
          dataYear: m.latestDataYear,
          updatedAt: m.latestUpdatedAt,
          sourceLabel: m.primarySourceLabel,
          sourceUrl: m.primarySourceUrl,
        };
      });
      break;
    }

    case "admission_methods_list": {
      cells = metricsList.map((m) => {
        if (m.methods.length === 0) {
          return missingCell(m.school.id, "unpublished", "Chưa công bố phương thức", m.primarySourceLabel, m.primarySourceUrl);
        }
        return {
          schoolId: m.school.id,
          displayValue: `${m.methods.length} phương thức xét tuyển`,
          listItems: m.methods,
          subText: "Nhiều phương thức hơn không đồng nghĩa chất lượng đào tạo tốt hơn",
          status: "verified",
          evaluation: "neutral",
          dataYear: m.latestDataYear,
          updatedAt: m.latestUpdatedAt,
          sourceLabel: m.primarySourceLabel,
          sourceUrl: m.primarySourceUrl,
        };
      });
      break;
    }

    case "admission_thpt_cutoff_range": {
      // Kiểm tra năm công bố chung lớn nhất giữa các trường có dữ liệu THPT
      const schoolsWithThpt = metricsList.filter((m) => m.thptByYear.size > 0);
      let commonYear: number | null = null;
      if (schoolsWithThpt.length >= 2) {
        const allYearsDesc = [...new Set(schoolsWithThpt.flatMap((m) => [...m.thptByYear.keys()]))].sort(
          (a, b) => b - a,
        );
        for (const y of allYearsDesc) {
          if (schoolsWithThpt.every((m) => m.thptByYear.has(y))) {
            commonYear = y;
            break;
          }
        }
      }

      if (schoolsWithThpt.length >= 2 && commonYear == null) {
        comparable = false;
        incompatibilityReason =
          "Các trường đang có khoảng điểm chuẩn THPT ở các năm công bố khác nhau — Không thể so sánh trực tiếp.";
      }

      cells = metricsList.map((m) => {
        const targetYear = commonYear ?? m.latestThptYear;
        const stats = targetYear != null ? m.thptByYear.get(targetYear) : undefined;
        if (!stats || targetYear == null) {
          return missingCell(m.school.id, "unpublished", "Chưa công bố điểm chuẩn THPT", m.primarySourceLabel, m.primarySourceUrl);
        }
        const rangeText =
          stats.min === stats.max
            ? `${stats.min.toFixed(2)} điểm`
            : `${stats.min.toFixed(2)} – ${stats.max.toFixed(2)} điểm`;
        return {
          schoolId: m.school.id,
          displayValue: rangeText,
          subText: `Năm ${targetYear} · Thang 30 THPT (Không dùng để dự đoán khả năng trúng tuyển cá nhân)`,
          numericMin: stats.min,
          numericMax: stats.max,
          status: "verified",
          evaluation: "neutral",
          dataYear: targetYear,
          updatedAt: m.latestUpdatedAt,
          sourceLabel: m.primarySourceLabel,
          sourceUrl: m.primarySourceUrl,
        };
      });
      break;
    }

    case "admission_hocba_cutoff_range": {
      const schoolsWithHocba = metricsList.filter((m) => m.hocbaByYear.size > 0);
      let commonYear: number | null = null;
      if (schoolsWithHocba.length >= 2) {
        const allYearsDesc = [...new Set(schoolsWithHocba.flatMap((m) => [...m.hocbaByYear.keys()]))].sort(
          (a, b) => b - a,
        );
        for (const y of allYearsDesc) {
          if (schoolsWithHocba.every((m) => m.hocbaByYear.has(y))) {
            commonYear = y;
            break;
          }
        }
      }

      if (schoolsWithHocba.length >= 2 && commonYear == null) {
        comparable = false;
        incompatibilityReason =
          "Các trường đang có dữ liệu điểm học bạ ở các năm công bố khác nhau — Không thể so sánh trực tiếp.";
      }

      cells = metricsList.map((m) => {
        const targetYear = commonYear ?? m.latestHocbaYear;
        const stats = targetYear != null ? m.hocbaByYear.get(targetYear) : undefined;
        if (!stats || targetYear == null) {
          return missingCell(
            m.school.id,
            "unpublished",
            "Không xét hoặc chưa công bố học bạ",
            m.primarySourceLabel,
            m.primarySourceUrl,
          );
        }
        const rangeText =
          stats.min === stats.max
            ? `${stats.min.toFixed(2)} điểm`
            : `${stats.min.toFixed(2)} – ${stats.max.toFixed(2)} điểm`;
        return {
          schoolId: m.school.id,
          displayValue: rangeText,
          subText: `Năm ${targetYear} · Thang 30 Học bạ (Không so trực tiếp với điểm thi THPT)`,
          numericMin: stats.min,
          numericMax: stats.max,
          status: "verified",
          evaluation: "neutral",
          dataYear: targetYear,
          updatedAt: m.latestUpdatedAt,
          sourceLabel: m.primarySourceLabel,
          sourceUrl: m.primarySourceUrl,
        };
      });
      break;
    }

    case "admission_cutoff_trend": {
      cells = metricsList.map((m) => {
        const years = [...m.thptByYear.keys()].sort((a, b) => a - b);
        if (years.length < 2) {
          return missingCell(
            m.school.id,
            "no_data",
            years.length === 1
              ? `Mới ghi nhận dữ liệu năm ${years[0]} (chưa đủ nhiều năm để xác định xu hướng)`
              : "Chưa đủ dữ liệu nhiều năm",
          );
        }
        const first = m.thptByYear.get(years[0])!;
        const last = m.thptByYear.get(years[years.length - 1])!;
        const diffMin = Math.round((last.min - first.min) * 100) / 100;
        const diffMax = Math.round((last.max - first.max) * 100) / 100;
        const fmtDelta = (d: number) => (d > 0 ? `+${d.toFixed(2)}` : d.toFixed(2));
        return {
          schoolId: m.school.id,
          displayValue: `Giai đoạn ${years[0]}–${years[years.length - 1]}: mức sàn ${fmtDelta(diffMin)}đ, mức trần ${fmtDelta(diffMax)}đ`,
          subText: "Biến động lịch sử thang 30 THPT — không dùng để dự đoán năm tới",
          status: "verified",
          evaluation: "neutral",
          dataYear: years[years.length - 1],
          sourceLabel: m.primarySourceLabel,
          sourceUrl: m.primarySourceUrl,
        };
      });
      break;
    }

    case "admission_official_portal": {
      cells = metricsList.map((m) => {
        if (!m.admissionPortalUrl) {
          return missingCell(m.school.id, "no_data", "Chưa xác minh đường dẫn cổng tuyển sinh");
        }
        return {
          schoolId: m.school.id,
          displayValue: m.admissionPortalUrl.replace(/^https?:\/\//, "").replace(/\/$/, ""),
          linkUrl: m.admissionPortalUrl,
          linkLabel: "Mở cổng tuyển sinh chính thức",
          status: "verified",
          evaluation: "neutral",
          sourceLabel: `Cổng chính thức ${m.school.shortName}`,
          sourceUrl: m.admissionPortalUrl,
        };
      });
      break;
    }

    // ---------------- 04. THÔNG TIN TỔNG QUAN ----------------
    case "overview_identity": {
      cells = metricsList.map((m) => ({
        schoolId: m.school.id,
        displayValue: `${m.school.name}`,
        subText: `Viết tắt: ${m.school.shortName || "—"} · Mã trường: ${m.school.code || "—"} · Phân loại: ${m.institutionKindLabel}`,
        status: "verified",
        evaluation: "neutral",
        sourceLabel: m.primarySourceLabel,
        sourceUrl: m.primarySourceUrl,
      }));
      break;
    }

    case "overview_type": {
      cells = metricsList.map((m) => ({
        schoolId: m.school.id,
        displayValue: SCHOOL_TYPE_LABELS[m.school.type] || "Chưa rõ",
        subText: "Không mặc định trường công lập tốt hơn tư thục hoặc ngược lại",
        status: "verified",
        evaluation: "neutral",
      }));
      break;
    }

    case "overview_founded": {
      cells = metricsList.map((m) => {
        if (!m.school.founded || m.school.founded < 1800) {
          return missingCell(m.school.id, "no_data", "Chưa có dữ liệu năm thành lập");
        }
        return {
          schoolId: m.school.id,
          displayValue: `Năm ${m.school.founded}`,
          subText: "Tiêu chí trung lập (lâu đời hơn không đồng nghĩa chất lượng cao hơn)",
          numericMin: m.school.founded,
          numericMax: m.school.founded,
          status: "verified",
          evaluation: "neutral",
        };
      });
      break;
    }

    case "overview_students": {
      cells = metricsList.map((m) => {
        if (!m.school.students || m.school.students <= 0) {
          return missingCell(m.school.id, "no_data", "Chưa có dữ liệu quy mô sinh viên");
        }
        return {
          schoolId: m.school.id,
          displayValue: `~${m.school.students.toLocaleString("vi-VN")} sinh viên`,
          subText: "Tiêu chí trung lập (quy mô lớn hơn không đồng nghĩa trường tốt hơn)",
          numericMin: m.school.students,
          numericMax: m.school.students,
          status: "unverified",
          evaluation: "neutral",
        };
      });
      break;
    }

    case "overview_campus_count": {
      cells = metricsList.map((m) => {
        const count = (m.school.campuses ?? []).filter(Boolean).length;
        if (count <= 0) {
          return missingCell(m.school.id, "no_data", "Chưa ghi nhận chi tiết số cơ sở");
        }
        return {
          schoolId: m.school.id,
          displayValue: `${count} cơ sở đào tạo`,
          numericMin: count,
          numericMax: count,
          status: "verified",
          evaluation: "neutral",
        };
      });
      break;
    }

    case "overview_website": {
      cells = metricsList.map((m) => {
        const site = safeHttpsUrl(m.school.website);
        if (!site) return missingCell(m.school.id, "no_data", "Chưa xác minh website");
        return {
          schoolId: m.school.id,
          displayValue: site.replace(/^https?:\/\//, "").replace(/\/$/, ""),
          linkUrl: site,
          linkLabel: "Truy cập website trường",
          status: "verified",
          evaluation: "neutral",
        };
      });
      break;
    }

    // ---------------- 05. UY TÍN & CHẤT LƯỢNG ĐÀO TẠO ----------------
    case "quality_accreditation": {
      cells = metricsList.map((m) => {
        const acc = m.profile?.accreditationStatus?.trim();
        if (!acc) return missingCell(m.school.id, "no_data", "Chưa có dữ liệu kiểm định cấp trường");
        return {
          schoolId: m.school.id,
          displayValue: acc,
          subText: m.profile?.accreditationValidUntil
            ? `Hiệu lực chứng nhận đến: ${m.profile.accreditationValidUntil}`
            : undefined,
          status: m.profile?.verificationStatus ?? "verified",
          evaluation: "neutral",
          updatedAt: m.profile?.updatedAt,
          sourceLabel: m.profile?.sourceLabel,
          sourceUrl: m.profile?.sourceUrl,
        };
      });
      break;
    }

    case "quality_rankings": {
      const withRank = metricsList.filter((m) => m.profile?.rankingsSummary?.trim());
      if (withRank.length >= 2) {
        const systems = new Set(withRank.map((m) => `${m.profile?.rankingSystem ?? ""}:${m.profile?.rankingYear ?? ""}`));
        if (systems.size > 1) {
          comparable = false;
          incompatibilityReason =
            "Thứ hạng thuộc các tổ chức hoặc năm xếp hạng khác nhau — Không thể so sánh trực tiếp.";
        }
      }
      cells = metricsList.map((m) => {
        const summary = m.profile?.rankingsSummary?.trim();
        if (!summary) return missingCell(m.school.id, "no_data", "Chưa có dữ liệu xếp hạng xác minh");
        return {
          schoolId: m.school.id,
          displayValue: summary,
          subText:
            m.profile?.rankingSystem || m.profile?.rankingYear
              ? `Tổ chức: ${m.profile.rankingSystem ?? "—"} · Năm: ${m.profile.rankingYear ?? "—"}`
              : undefined,
          status: m.profile?.verificationStatus ?? "unverified",
          evaluation: "neutral",
          dataYear: m.profile?.rankingYear,
          updatedAt: m.profile?.updatedAt,
          sourceLabel: m.profile?.sourceLabel,
          sourceUrl: m.profile?.sourceUrl,
        };
      });
      break;
    }

    case "quality_faculty_phd": {
      const withPhd = metricsList.filter((m) => m.profile?.phdRatioPercent != null);
      if (withPhd.length >= 2) {
        const years = new Set(withPhd.map((m) => m.profile?.facultyReportYear ?? "unknown"));
        if (years.size > 1 || years.has("unknown")) {
          comparable = false;
          incompatibilityReason =
            "Tỷ lệ giảng viên Tiến sĩ thuộc các năm báo cáo khác nhau hoặc chưa rõ năm — Không thể so sánh trực tiếp.";
        }
      }
      cells = metricsList.map((m) => {
        const count = m.profile?.facultyCount;
        const phd = m.profile?.phdRatioPercent;
        if (count == null && phd == null) {
          return missingCell(m.school.id, "no_data", "Chưa có số liệu báo cáo đội ngũ giảng viên");
        }
        const parts: string[] = [];
        if (count != null) parts.push(`${count.toLocaleString("vi-VN")} giảng viên cơ hữu`);
        if (phd != null) parts.push(`Tỷ lệ Tiến sĩ: ${phd.toFixed(1)}%`);
        return {
          schoolId: m.school.id,
          displayValue: parts.join(" · "),
          subText: m.profile?.facultyReportYear ? `Báo cáo 3 công khai năm ${m.profile.facultyReportYear}` : undefined,
          numericMin: phd ?? null,
          numericMax: phd ?? null,
          status: m.profile?.verificationStatus ?? "unverified",
          evaluation: "neutral",
          dataYear: m.profile?.facultyReportYear,
          updatedAt: m.profile?.updatedAt,
          sourceLabel: m.profile?.sourceLabel,
          sourceUrl: m.profile?.sourceUrl,
        };
      });
      applyHigherBetterIfComparable(cells, comparable, 2);
      break;
    }

    case "quality_research_and_intl": {
      cells = metricsList.map((m) => {
        const parts = [
          m.profile?.researchHighlights?.trim(),
          m.profile?.internationalCooperation?.trim(),
          m.school.highlight?.trim(),
        ].filter(Boolean);
        if (parts.length === 0) {
          return missingCell(m.school.id, "no_data", "Chưa có dữ liệu thành tựu / hợp tác quốc tế");
        }
        return {
          schoolId: m.school.id,
          displayValue: parts.join(" • "),
          status: m.profile?.researchHighlights ? (m.profile.verificationStatus ?? "verified") : "unverified",
          evaluation: "neutral",
          updatedAt: m.profile?.updatedAt ?? m.latestUpdatedAt,
          sourceLabel: m.profile?.sourceLabel ?? m.primarySourceLabel,
          sourceUrl: m.profile?.sourceUrl ?? m.primarySourceUrl,
        };
      });
      break;
    }

    // ---------------- 06. CƠ HỘI VIỆC LÀM CẤP TRƯỜNG ----------------
    case "employment_rate": {
      const withEmp = metricsList.filter((m) => m.profile?.employmentRatePercent != null);
      if (withEmp.length >= 2) {
        const scopes = new Set(
          withEmp.map(
            (m) =>
              `${m.profile?.employmentSurveyYear ?? "unknown"}|${normalizeVi(m.profile?.employmentSurveyScope ?? "unknown").toLowerCase()}`,
          ),
        );
        if (scopes.size > 1 || withEmp.some((m) => !m.profile?.employmentSurveyYear || !m.profile?.employmentSurveyScope)) {
          comparable = false;
          incompatibilityReason =
            "Khảo sát việc làm khác năm hoặc khác phạm vi thống kê — Không thể so sánh trực tiếp.";
        }
      }
      cells = metricsList.map((m) => {
        const rate = m.profile?.employmentRatePercent;
        if (rate == null) {
          return missingCell(m.school.id, "no_data", "Chưa có dữ liệu khảo sát việc làm cấp trường");
        }
        return {
          schoolId: m.school.id,
          displayValue: `${rate.toFixed(1)}% có việc làm`,
          subText: [
            m.profile?.employmentSurveyYear ? `Năm khảo sát ${m.profile.employmentSurveyYear}` : null,
            m.profile?.employmentSurveyScope,
          ]
            .filter(Boolean)
            .join(" · "),
          numericMin: rate,
          numericMax: rate,
          status: m.profile?.verificationStatus ?? "verified",
          evaluation: "neutral",
          dataYear: m.profile?.employmentSurveyYear,
          updatedAt: m.profile?.updatedAt,
          sourceLabel: m.profile?.sourceLabel,
          sourceUrl: m.profile?.sourceUrl,
        };
      });
      applyHigherBetterIfComparable(cells, comparable, 2);
      break;
    }

    case "employment_partners_and_career_center": {
      cells = metricsList.map((m) => {
        const parts = [
          m.profile?.enterprisePartnersSummary?.trim(),
          m.profile?.internshipSupportSummary?.trim(),
        ].filter(Boolean);
        if (parts.length === 0) {
          return missingCell(m.school.id, "no_data", "Chưa có dữ liệu mạng lưới doanh nghiệp & hỗ trợ nghề nghiệp");
        }
        return {
          schoolId: m.school.id,
          displayValue: parts.join(" • "),
          status: m.profile?.verificationStatus ?? "unverified",
          evaluation: "neutral",
          updatedAt: m.profile?.updatedAt,
          sourceLabel: m.profile?.sourceLabel,
          sourceUrl: m.profile?.sourceUrl,
        };
      });
      break;
    }

    // ---------------- 07. HỌC BỔNG & HỖ TRỢ TÀI CHÍNH ----------------
    case "scholarships_overview": {
      cells = metricsList.map((m) => {
        const text = m.profile?.scholarshipPolicyDetail?.trim() || m.school.scholarships?.trim();
        if (!text) {
          return missingCell(m.school.id, "unpublished", "Chưa công bố chi tiết học bổng", m.primarySourceLabel, m.primarySourceUrl);
        }
        return {
          schoolId: m.school.id,
          displayValue: text,
          status: m.profile?.scholarshipPolicyDetail ? (m.profile.verificationStatus ?? "verified") : "unverified",
          evaluation: "neutral",
          updatedAt: m.profile?.updatedAt ?? m.latestUpdatedAt,
          sourceLabel: m.profile?.sourceLabel ?? m.primarySourceLabel,
          sourceUrl: m.profile?.sourceUrl ?? m.primarySourceUrl,
        };
      });
      break;
    }

    case "financial_aid_policy": {
      cells = metricsList.map((m) => {
        const aid = m.profile?.financialAidSummary?.trim();
        if (!aid) {
          return missingCell(
            m.school.id,
            "no_data",
            "Chưa có dữ liệu chi tiết bổ sung (áp dụng chính sách miễn giảm theo quy định Nhà nước nếu đủ diện)",
            m.primarySourceLabel,
            m.primarySourceUrl,
          );
        }
        return {
          schoolId: m.school.id,
          displayValue: aid,
          status: m.profile?.verificationStatus ?? "verified",
          evaluation: "neutral",
          updatedAt: m.profile?.updatedAt,
          sourceLabel: m.profile?.sourceLabel,
          sourceUrl: m.profile?.sourceUrl,
        };
      });
      break;
    }

    // ---------------- 08. CƠ SỞ VẬT CHẤT ----------------
    case "facilities_campus_and_labs": {
      cells = metricsList.map((m) => {
        const parts = [m.profile?.campusAreaDesc?.trim(), m.profile?.facilitiesSummary?.trim()].filter(Boolean);
        if (parts.length === 0) {
          return missingCell(m.school.id, "no_data", "Chưa có dữ liệu kiểm kê khuôn viên, thư viện & phòng lab");
        }
        return {
          schoolId: m.school.id,
          displayValue: parts.join(" • "),
          status: m.profile?.verificationStatus ?? "unverified",
          evaluation: "neutral",
          updatedAt: m.profile?.updatedAt,
          sourceLabel: m.profile?.sourceLabel,
          sourceUrl: m.profile?.sourceUrl,
        };
      });
      break;
    }

    case "facilities_sports_lms_study": {
      cells = metricsList.map((m) => {
        const text = m.profile?.sportsLmsSummary?.trim();
        if (!text) return missingCell(m.school.id, "no_data", "Chưa có dữ liệu khu thể thao, căn tin & LMS");
        return {
          schoolId: m.school.id,
          displayValue: text,
          status: m.profile?.verificationStatus ?? "unverified",
          evaluation: "neutral",
          updatedAt: m.profile?.updatedAt,
          sourceLabel: m.profile?.sourceLabel,
          sourceUrl: m.profile?.sourceUrl,
        };
      });
      break;
    }

    // ---------------- 09. KÝ TÚC XÁ & ĐỜI SỐNG SINH VIÊN ----------------
    case "dormitory_availability_and_cost": {
      cells = metricsList.map((m) => {
        const hasDorm = m.profile?.hasDormitory;
        const minDorm = m.profile?.dormitoryCostMinVnd;
        const maxDorm = m.profile?.dormitoryCostMaxVnd;
        if (hasDorm == null && minDorm == null && !m.profile?.dormitoryDetails) {
          return missingCell(m.school.id, "no_data", "Chưa có dữ liệu ký túc xá & chi phí/tháng");
        }
        if (hasDorm === false) {
          return {
            schoolId: m.school.id,
            displayValue: "Không có KTX nội khu",
            subText: m.profile?.dormitoryDetails || "Sinh viên thuê trọ ngoài hoặc đăng ký KTX liên kết",
            status: m.profile?.verificationStatus ?? "verified",
            evaluation: "neutral",
            updatedAt: m.profile?.updatedAt,
            sourceLabel: m.profile?.sourceLabel,
            sourceUrl: m.profile?.sourceUrl,
          };
        }
        const costText =
          minDorm != null && maxDorm != null
            ? formatVndRange(minDorm, maxDorm, "/ tháng")
            : "Có KTX (chưa công bố mức phí cụ thể)";
        const subParts = [
          m.profile?.dormitoryCapacity ? `Sức chứa ~${m.profile.dormitoryCapacity.toLocaleString("vi-VN")} chỗ` : null,
          m.profile?.dormitoryDetails,
        ].filter(Boolean);
        return {
          schoolId: m.school.id,
          displayValue: costText,
          subText: subParts.join(" · ") || "Phí KTX chỉ so lợi thế khi điều kiện phòng tương đương",
          numericMin: minDorm ?? null,
          numericMax: maxDorm ?? null,
          status: m.profile?.verificationStatus ?? "verified",
          evaluation: "neutral",
          updatedAt: m.profile?.updatedAt,
          sourceLabel: m.profile?.sourceLabel,
          sourceUrl: m.profile?.sourceUrl,
        };
      });
      break;
    }

    case "campus_health_security_support": {
      cells = metricsList.map((m) => {
        const text = m.profile?.campusServicesSummary?.trim();
        if (!text) return missingCell(m.school.id, "no_data", "Chưa có dữ liệu y tế, an ninh & dịch vụ SV");
        return {
          schoolId: m.school.id,
          displayValue: text,
          status: m.profile?.verificationStatus ?? "unverified",
          evaluation: "neutral",
          updatedAt: m.profile?.updatedAt,
          sourceLabel: m.profile?.sourceLabel,
          sourceUrl: m.profile?.sourceUrl,
        };
      });
      break;
    }

    // ---------------- 10. MÔI TRƯỜNG & HOẠT ĐỘNG SINH VIÊN ----------------
    case "student_clubs_and_activities": {
      cells = metricsList.map((m) => {
        const text = m.profile?.studentClubsSummary?.trim();
        if (!text) return missingCell(m.school.id, "no_data", "Chưa có dữ liệu CLB & hoạt động ngoại khoá");
        return {
          schoolId: m.school.id,
          displayValue: text,
          status: m.profile?.verificationStatus ?? "unverified",
          evaluation: "neutral",
          updatedAt: m.profile?.updatedAt,
          sourceLabel: m.profile?.sourceLabel,
          sourceUrl: m.profile?.sourceUrl,
        };
      });
      break;
    }

    case "student_startup_exchange_satisfaction": {
      cells = metricsList.map((m) => {
        const parts = [
          m.profile?.startupExchangeSummary?.trim(),
          m.profile?.studentSatisfactionSummary?.trim(),
        ].filter(Boolean);
        if (parts.length === 0) {
          return missingCell(m.school.id, "no_data", "Chưa có dữ liệu khởi nghiệp, giao lưu quốc tế & khảo sát hài lòng");
        }
        return {
          schoolId: m.school.id,
          displayValue: parts.join(" • "),
          status: m.profile?.verificationStatus ?? "unverified",
          evaluation: "neutral",
          updatedAt: m.profile?.updatedAt,
          sourceLabel: m.profile?.sourceLabel,
          sourceUrl: m.profile?.sourceUrl,
        };
      });
      break;
    }

    default: {
      cells = metricsList.map((m) => missingCell(m.school.id, "no_data"));
    }
  }

  return {
    config,
    cells,
    hasDifference: detectMeaningfulDifference(cells),
    comparable,
    incompatibilityReason,
  };
}

// ============================================================================
// 6. TẠO BÁO CÁO SO SÁNH TỔNG THỂ (DETERMINISTIC ENGINE ENTRYPOINT)
// ============================================================================

export function buildUniversityComparisonReport(params: {
  requestedIds: string[];
  missingIds: string[];
  inputs: SchoolComparisonRawInput[];
  quizHighlight?: ComparisonSummaryFact | null;
}): UniversityComparisonReport {
  const metricsList = params.inputs.map(normalizeSchoolInput);
  const rows = COMPARISON_CRITERIA_REGISTRY.map((cfg) => buildRowForCriterion(cfg, metricsList));

  // Thống kê độ đầy đủ dữ liệu minh bạch cho từng trường
  const totalCriteria = rows.length;
  const schools: ComparisonUniversityColumn[] = metricsList.map((m, idx) => {
    const presentCount = rows.filter((r) => r.cells[idx]?.evaluation !== "missing").length;
    const verifiedCount = rows.filter((r) => r.cells[idx]?.status === "verified").length;
    return {
      id: m.school.id,
      slug: m.school.slug,
      code: m.school.code,
      name: m.school.name,
      shortName: m.school.shortName || m.school.name,
      logoUrl: m.school.logoUrl,
      type: m.school.type,
      region: m.school.region,
      city: m.school.city,
      institutionKind: m.institutionKind,
      institutionKindLabel: m.institutionKindLabel,
      website: safeHttpsUrl(m.school.website),
      admissionPortalUrl: m.admissionPortalUrl,
      campuses: m.school.campuses ?? [],
      founded: m.school.founded && m.school.founded >= 1800 ? m.school.founded : null,
      students: m.school.students && m.school.students > 0 ? m.school.students : null,
      latestAdmissionYear: m.latestDataYear,
      updatedAt: m.latestUpdatedAt,
      sourceUrl: m.primarySourceUrl,
      sourceLabel: m.primarySourceLabel,
      dataCompletenessPercent: totalCriteria > 0 ? Math.round((presentCount / totalCriteria) * 100) : 0,
      verifiedCriteriaCount: verifiedCount,
      totalCriteriaCount: totalCriteria,
      tuitionMinMillion: m.tuitionMinMillion,
      tuitionMaxMillion: m.tuitionMaxMillion,
      thptCutoffYear: m.latestThptYear,
      thptCutoffMin: m.latestThptYear != null ? (m.thptByYear.get(m.latestThptYear)?.min ?? null) : null,
      thptCutoffMax: m.latestThptYear != null ? (m.thptByYear.get(m.latestThptYear)?.max ?? null) : null,
      admissionMethodTags: m.methodTags,
      programCount: m.programCount,
      majorCount: m.majorCount,
      featuredPrograms: m.featuredPrograms,
    };
  });

  // 1. Biểu đồ khoảng học phí (VNĐ/năm)
  const tuitionRow = rows.find((r) => r.config.code === "tuition_annual_range");
  const tuitionRanges: TuitionChartSeries[] = metricsList
    .map((m, idx) => {
      if (m.tuitionMinVnd == null || m.tuitionMaxVnd == null) return null;
      return {
        schoolId: m.school.id,
        shortName: m.school.shortName || m.school.name,
        minVnd: m.tuitionMinVnd,
        maxVnd: m.tuitionMaxVnd,
        status: m.tuitionStatus,
        hasStrictAdvantage: tuitionRow?.cells[idx]?.evaluation === "advantage",
      };
    })
    .filter((x): x is TuitionChartSeries => x !== null);

  const hasTuitionOverlap =
    tuitionRow?.cells.some((c) => c.evaluation === "overlapping") ?? false;
  const tuitionOverlapNote =
    tuitionRanges.length < 2
      ? "Cần ít nhất 2 trường có học phí chính thức để đối chiếu trực tiếp."
      : hasTuitionOverlap
        ? "Các khoảng học phí có phần chồng lấn — không thể tự động khẳng định một trường luôn rẻ hơn trường còn lại."
        : null;

  // 2. Biểu đồ tổng chi phí dự kiến/năm (chính thức + ước tính khu vực)
  const annualEstimatedCosts: AnnualCostChartSeries[] = metricsList
    .map((m) => {
      if (m.tuitionMinVnd == null || m.tuitionMaxVnd == null || !m.livingEstimate) return null;
      const livingMin = m.livingEstimate.livingMinVnd * STUDY_MONTHS_PER_YEAR;
      const livingMax = m.livingEstimate.livingMaxVnd * STUDY_MONTHS_PER_YEAR;
      const housingMin = m.livingEstimate.housingMinVnd * STUDY_MONTHS_PER_YEAR;
      const housingMax = m.livingEstimate.housingMaxVnd * STUDY_MONTHS_PER_YEAR;
      const commuteMin = m.livingEstimate.commuteMinVnd * STUDY_MONTHS_PER_YEAR;
      const commuteMax = m.livingEstimate.commuteMaxVnd * STUDY_MONTHS_PER_YEAR;
      return {
        schoolId: m.school.id,
        shortName: m.school.shortName || m.school.name,
        tuitionMinVnd: m.tuitionMinVnd,
        tuitionMaxVnd: m.tuitionMaxVnd,
        livingMinVnd: livingMin,
        livingMaxVnd: livingMax,
        housingMinVnd: housingMin,
        housingMaxVnd: housingMax,
        commuteMinVnd: commuteMin,
        commuteMaxVnd: commuteMax,
        totalMinVnd: m.tuitionMinVnd + livingMin + housingMin + commuteMin,
        totalMaxVnd: m.tuitionMaxVnd + livingMax + housingMax + commuteMax,
        assumption: ANNUAL_COST_ASSUMPTION,
      };
    })
    .filter((x): x is AnnualCostChartSeries => x !== null);

  // 3. Biểu đồ biến động khoảng điểm chuẩn THPT cấp trường (chỉ so cùng phương thức THPT thang 30)
  const allThptYears = [
    ...new Set(metricsList.flatMap((m) => [...m.thptByYear.keys()])),
  ].sort((a, b) => a - b);

  const cutoffTrends: CutoffTrendSeries[] = metricsList.map((m) => ({
    schoolId: m.school.id,
    shortName: m.school.shortName || m.school.name,
    points: allThptYears
      .map((y) => {
        const st = m.thptByYear.get(y);
        return st ? { year: y, minScore: st.min, maxScore: st.max, programCount: st.count } : null;
      })
      .filter((p): p is NonNullable<typeof p> => p !== null),
  }));

  const cutoffRow = rows.find((r) => r.config.code === "admission_thpt_cutoff_range");
  const cutoffTrendComparable = cutoffRow?.comparable ?? false;
  const cutoffTrendNote = cutoffTrendComparable
    ? "Hiển thị biên độ điểm chuẩn (mức thấp nhất – cao nhất toàn trường) theo phương thức thi THPT thang 30. Chỉ dùng quan sát lịch sử, không dự đoán điểm năm tới hay khẳng định cơ hội trúng tuyển."
    : cutoffRow?.incompatibilityReason ??
      "Một số trường chưa có dữ liệu điểm chuẩn THPT cùng năm — chỉ tham khảo riêng từng trường.";

  // 4. Các điểm nổi bật khách quan (KHÔNG chấm điểm tổng thể, KHÔNG nói 'dễ đỗ hơn', KHÔNG so ngành!)
  const highlights: ComparisonSummaryFact[] = [];
  if (schools.length >= 2) {
    if (params.quizHighlight) {
      highlights.push(params.quizHighlight);
    }
    const strictTuitionWinner = tuitionRanges.find((t) => t.hasStrictAdvantage);
    if (strictTuitionWinner) {
      highlights.push({
        key: "financial_advantage",
        title: "Lợi thế học phí rõ rệt",
        headline: strictTuitionWinner.shortName,
        detail: `Khoảng học phí ${formatVndRange(strictTuitionWinner.minVnd, strictTuitionWinner.maxVnd, "/ năm")} thấp hơn hoàn toàn (không chồng lấn) so với các trường còn lại.`,
        tone: "emerald",
        schoolId: strictTuitionWinner.schoolId,
        status: strictTuitionWinner.status,
      });
    } else if (tuitionRanges.length >= 2) {
      highlights.push({
        key: "financial_overlap",
        title: "Khoảng học phí chồng lấn",
        headline: "Chưa có trường rẻ hơn tuyệt đối",
        detail: "Biên độ học phí giữa các trường giao nhau; cần xem cụ thể chương trình chuẩn hoặc chính sách học bổng của từng trường.",
        tone: "sky",
        status: "verified",
      });
    }

    const distinctCities = [...new Set(schools.map((s) => s.city).filter(Boolean))];
    highlights.push({
      key: "location_profile",
      title: "Địa bàn & Chi phí sinh hoạt",
      headline: distinctCities.length === 1 ? `Cùng tại ${distinctCities[0]}` : `${distinctCities.length} địa bàn khác nhau`,
      detail:
        distinctCities.length === 1
          ? `Các trường cùng đặt tại ${distinctCities[0]}, mặt bằng sinh hoạt và thuê trọ tham khảo tương đương.`
          : `So sánh giữa ${distinctCities.join(", ")} — mặt bằng chi phí sinh hoạt & thuê trọ khu vực có chênh lệch đáng cân nhắc.`,
      tone: "sky",
      status: "estimated",
    });

    const diffRowCount = rows.filter((r) => r.hasDifference).length;
    const missingAnyCount = rows.filter((r) => r.cells.some((c) => c.evaluation === "missing")).length;
    highlights.push({
      key: "verification_transparency",
      title: "Độ đầy đủ & Minh bạch dữ liệu",
      headline: `${diffRowCount}/${rows.length} tiêu chí có điểm khác biệt`,
      detail:
        missingAnyCount > 0
          ? `${missingAnyCount} tiêu chí còn trường chưa công bố/chưa có dữ liệu — hệ thống hiển thị rõ trạng thái và không đánh giá thấp hơn.`
          : "Tất cả tiêu chí so sánh đều đã có dữ liệu để đối chiếu trực tiếp.",
      tone: missingAnyCount > 0 ? "amber" : "emerald",
      status: "verified",
    });
  }

  // 5. Danh mục thông tin còn thiếu theo từng trường (phục vụ minh bạch & AI Insight)
  const missingDataSummary = schools.map((s, idx) => ({
    schoolId: s.id,
    schoolName: s.shortName,
    missingLabels: rows
      .filter((r) => r.cells[idx]?.evaluation === "missing")
      .map((r) => r.config.label),
  }));

  return {
    engineVersion: COMPARISON_ENGINE_VERSION,
    generatedAt: new Date().toISOString(),
    requestedIds: params.requestedIds,
    missingIds: params.missingIds,
    schools,
    groups: COMPARISON_GROUPS,
    rows,
    highlights,
    charts: {
      tuitionRanges,
      tuitionOverlapNote,
      annualEstimatedCosts,
      annualCostAssumption: ANNUAL_COST_ASSUMPTION,
      cutoffTrends,
      cutoffTrendYears: allThptYears,
      cutoffTrendComparable,
      cutoffTrendNote,
    },
    missingDataSummary,
  };
}
