/**
 * SERVICE LAYER — RiasecMajorSuggestionService
 *
 * Điều phối quy trình chuẩn hóa:
 *   Hồ sơ 6 điểm RIASEC -> Đối chiếu Pearson trên dữ liệu O*NET 31.0 nội bộ (Scale ID = OI)
 *   -> Phân loại Mini-IP (BEST >= 0.729, GOOD >= 0.608, OKAY >= 0.426)
 *   -> Liên kết qua bảng mapping ngành Việt Nam đã xác minh (verified)
 *   -> Gắn thông tin trường đào tạo thực tế từ danh mục hiện có.
 *
 * Hoạt động hoàn toàn nội bộ, không cần O*NET API Key và không phụ thuộc AI.
 */
import "server-only";
import type { Major, Region, RiasecResult, RiasecType, School } from "@/domain/types";
import type {
  MatchedFitTier,
  RiasecRecommendationReport,
  SuggestedMajorSchoolBrief,
  VerifiedMajorRecommendation,
} from "@/domain/onet-riasec";
import {
  ONET_DATA_VERSION,
  RIASEC_SCORING_VERSION,
  VN_MAJOR_MAPPING_VERSION,
} from "@/domain/riasec-questions";
import { repositories } from "@database/repositories";
import { isCollegeInstitution } from "@/lib/school-compare-utils";
import { normalizeVi } from "@/lib/text";
import {
  isAuthenticMajorRecord,
  resolveMajorEducationTier,
  type MajorEducationTier,
} from "./major-onet-crosswalk";
import { extractSixScoreVector } from "./riasec.service";
import {
  exploreOccupationsByTopInterest,
  matchOccupations,
} from "./onet-pearson.engine";
import { buildVerifiedMajorRecommendations } from "./riasec-major-recommendation.engine";

export interface RiasecRecommendationOptions {
  /** Lọc theo O*NET Job Zone (chỉ áp dụng khi người dùng chủ động chọn; không làm đổi r gốc). */
  jobZones?: number[];
  /** Lọc theo mức độ tương đồng cụ thể nếu người dùng chủ động tùy chọn. */
  fitTiers?: MatchedFitTier[];
  /** Khi true, bỏ qua bước rút gọn tự động >200 nghề của Mini-IP để người dùng xem toàn bộ nghề đạt ngưỡng. */
  override200Cap?: boolean;
}

function normalizeJobZones(raw?: number[]): number[] {
  if (!Array.isArray(raw)) return [];
  return Array.from(new Set(raw.filter((z) => Number.isInteger(z) && z >= 1 && z <= 5))).sort((a, b) => a - b);
}

function normalizeFitTiers(raw?: MatchedFitTier[]): MatchedFitTier[] {
  if (!Array.isArray(raw)) return [];
  const valid: MatchedFitTier[] = ["BEST", "GOOD", "OKAY"];
  return Array.from(new Set(raw.filter((t): t is MatchedFitTier => valid.includes(t))));
}

/**
 * Chuẩn hóa tham số tùy chọn báo cáo RIASEC/O*NET từ query string hoặc JSON body.
 * Nguồn chân lý duy nhất cho QuizAssessmentController và RecommendationController.
 */
export function parseRiasecRecommendationOptions(raw: {
  jobZones?: unknown;
  fitTiers?: unknown;
  override200Cap?: unknown;
}): RiasecRecommendationOptions {
  const rawZones =
    typeof raw.jobZones === "string"
      ? raw.jobZones.split(",").map((s) => Number(s.trim()))
      : Array.isArray(raw.jobZones)
        ? raw.jobZones.map((v) => Number(v))
        : [];
  const jobZones = rawZones.filter((n) => Number.isInteger(n) && n >= 1 && n <= 5);

  const validTiers: readonly MatchedFitTier[] = ["BEST", "GOOD", "OKAY"];
  const rawTiers =
    typeof raw.fitTiers === "string"
      ? raw.fitTiers.split(",").map((s) => s.trim().toUpperCase())
      : Array.isArray(raw.fitTiers)
        ? raw.fitTiers
        : [];
  const fitTiers = rawTiers.filter(
    (v): v is MatchedFitTier => typeof v === "string" && (validTiers as readonly string[]).includes(v),
  );

  const override200Cap =
    raw.override200Cap === true || raw.override200Cap === "1" || raw.override200Cap === "true";

  return { jobZones, fitTiers, override200Cap };
}

function resolveTargetTierFromJobZones(jobZones: readonly number[]): MajorEducationTier | "all" {
  if (jobZones.length === 0) return "all";
  if (jobZones.every((z) => z <= 3)) return "cao-dang";
  if (jobZones.every((z) => z >= 4)) return "dai-hoc";
  return "all";
}

function pickDiverseRepresentativeSchools(
  candidates: ReadonlyArray<{ school: School; programCount: number }>,
  limit = 4,
): SuggestedMajorSchoolBrief[] {
  const sorted = [...candidates].sort(
    (a, b) =>
      Number(Boolean(b.school.logoUrl)) - Number(Boolean(a.school.logoUrl)) ||
      b.programCount - a.programCount ||
      a.school.code.localeCompare(b.school.code, "vi") ||
      a.school.name.localeCompare(b.school.name, "vi"),
  );
  if (sorted.length <= limit) {
    return sorted.map(({ school: s }) => ({
      id: s.id,
      slug: s.slug,
      code: s.code,
      name: s.name,
      shortName: s.shortName,
      region: s.region,
      type: s.type,
    }));
  }

  const picked: School[] = [];
  const pickedIds = new Set<string>();
  const regionOrder: readonly Region[] = ["bac", "nam", "trung"];
  for (const reg of regionOrder) {
    const match = sorted.find((c) => c.school.region === reg && !pickedIds.has(c.school.id));
    if (match) {
      picked.push(match.school);
      pickedIds.add(match.school.id);
      if (picked.length >= limit) break;
    }
  }
  for (const cand of sorted) {
    if (picked.length >= limit) break;
    if (!pickedIds.has(cand.school.id)) {
      picked.push(cand.school);
      pickedIds.add(cand.school.id);
    }
  }

  return picked.map((s) => ({
    id: s.id,
    slug: s.slug,
    code: s.code,
    name: s.name,
    shortName: s.shortName,
    region: s.region,
    type: s.type,
  }));
}

function emptyInvalidReport(
  result: RiasecResult,
  jobZones: number[],
  override200Cap: boolean,
): RiasecRecommendationReport {
  return {
    status: "INVALID_PROFILE",
    invalidReason: result.invalidReason ?? "FLAT_PROFILE",
    lowDifferentiationNote: false,
    occupations: [],
    totalMatchedOccupations: 0,
    autoHiddenTiers: [],
    unmappedOccupations: [],
    majors: [],
    coverage: {
      totalOnetOccupations: 0,
      verifiedMajorCount: 0,
      totalVisibleMajorCount: 0,
      unmappedMajorCount: 0,
      onetDataVersion: result.onetDataVersion ?? ONET_DATA_VERSION,
      mappingVersion: result.mappingVersion ?? VN_MAJOR_MAPPING_VERSION,
      matchingAlgorithmVersion: RIASEC_SCORING_VERSION,
    },
    appliedFilters: {
      jobZones,
      override200Cap,
    },
  };
}

/**
 * Tạo báo cáo đối chiếu nghề O*NET (Pearson) và gợi ý ngành Việt Nam (verified mapping).
 * Nếu hồ sơ không hợp lệ / phẳng (6 nhóm điểm bằng nhau), trả về INVALID_PROFILE ngay lập tức.
 */
export async function getRiasecRecommendationReport(
  result: RiasecResult,
  options: RiasecRecommendationOptions = {},
): Promise<RiasecRecommendationReport> {
  const jobZones = normalizeJobZones(options.jobZones);
  const fitTiers = normalizeFitTiers(options.fitTiers);
  const override200Cap = options.override200Cap === true;

  if (result.status === "INVALID_PROFILE" || result.isFlatProfile) {
    return emptyInvalidReport(result, jobZones, override200Cap);
  }

  const { scores } = extractSixScoreVector(result);

  const [occupations, mappings, catalog] = await Promise.all([
    repositories.onetOccupations.findAll(),
    repositories.majorOccupations.findAll(),
    repositories.catalog.findDiscoveryCatalog(),
  ]);

  const matchResult = matchOccupations(scores, occupations, {
    jobZones: jobZones.length > 0 ? jobZones : undefined,
    fitTiers: fitTiers.length > 0 ? fitTiers : undefined,
    applyMiniIp200Cap: !override200Cap,
  });

  if (matchResult.status === "INVALID_PROFILE") {
    return emptyInvalidReport(
      { ...result, status: "INVALID_PROFILE", invalidReason: result.invalidReason ?? "FLAT_PROFILE" },
      jobZones,
      override200Cap,
    );
  }

  const { groups, majors, schools, stats } = catalog;
  const targetTier = resolveTargetTierFromJobZones(jobZones);
  const schoolsByMajor = new Map<string, SuggestedMajorSchoolBrief[]>();
  const uniProgramsByMajor = new Map<string, number>();
  const colProgramsByMajor = new Map<string, number>();
  const uniSchoolsByMajor = new Map<string, Map<string, number>>();
  const colSchoolsByMajor = new Map<string, Map<string, number>>();
  const allSchoolsByMajor = new Map<string, Map<string, number>>();
  let hasSearchRows = false;

  if (schools.length > 0 && typeof repositories.catalog.findSchoolSearchRows === "function") {
    try {
      const searchRows = await repositories.catalog.findSchoolSearchRows();
      hasSearchRows = searchRows.length > 0;
      const schoolById = new Map(schools.map((s) => [s.id, s]));

      for (const row of searchRows) {
        if (!row.majorId || !row.schoolId) continue;
        const school = schoolById.get(row.schoolId);
        if (!school) continue;

        let allMap = allSchoolsByMajor.get(row.majorId);
        if (!allMap) {
          allMap = new Map();
          allSchoolsByMajor.set(row.majorId, allMap);
        }
        allMap.set(row.schoolId, (allMap.get(row.schoolId) ?? 0) + 1);

        if (isCollegeInstitution(school)) {
          colProgramsByMajor.set(row.majorId, (colProgramsByMajor.get(row.majorId) ?? 0) + 1);
          let colMap = colSchoolsByMajor.get(row.majorId);
          if (!colMap) {
            colMap = new Map();
            colSchoolsByMajor.set(row.majorId, colMap);
          }
          colMap.set(row.schoolId, (colMap.get(row.schoolId) ?? 0) + 1);
        } else {
          uniProgramsByMajor.set(row.majorId, (uniProgramsByMajor.get(row.majorId) ?? 0) + 1);
          let uniMap = uniSchoolsByMajor.get(row.majorId);
          if (!uniMap) {
            uniMap = new Map();
            uniSchoolsByMajor.set(row.majorId, uniMap);
          }
          uniMap.set(row.schoolId, (uniMap.get(row.schoolId) ?? 0) + 1);
        }
      }

      for (const major of majors) {
        const uniMap = uniSchoolsByMajor.get(major.id);
        const colMap = colSchoolsByMajor.get(major.id);
        const allMap = allSchoolsByMajor.get(major.id);
        if (!allMap) continue;

        const chosenMap =
          targetTier === "cao-dang"
            ? colMap ?? allMap
            : targetTier === "dai-hoc"
              ? uniMap ?? allMap
              : allMap;

        const candidates = [...chosenMap.entries()]
          .map(([id, programCount]) => {
            const school = schoolById.get(id);
            return school ? { school, programCount } : null;
          })
          .filter((c): c is NonNullable<typeof c> => c !== null);

        schoolsByMajor.set(major.id, pickDiverseRepresentativeSchools(candidates, 4));
      }
    } catch {
      // Bỏ qua lỗi phụ tải danh sách trường đại diện; vẫn giữ đầy đủ kết quả ngành & nghề.
    }
  }

  const authenticMajors = majors.filter((m) => !m.hidden && isAuthenticMajorRecord(m));
  const tierByMajorId = new Map<string, MajorEducationTier>();
  const uniNameSet = new Set<string>();

  for (const m of authenticMajors) {
    const uniCount = uniProgramsByMajor.get(m.id) ?? 0;
    const colCount = colProgramsByMajor.get(m.id) ?? 0;
    const onlyCollegeSchools = uniCount === 0 && colCount > 0;
    const mTier = resolveMajorEducationTier(m, { onlyCollegeSchools });
    tierByMajorId.set(m.id, mTier);
    if (mTier === "dai-hoc") {
      uniNameSet.add(normalizeVi(m.name).toLowerCase().trim());
    }
  }

  let candidateMajors: Major[] = authenticMajors;
  if (targetTier === "cao-dang") {
    const colFiltered = authenticMajors.filter(
      (m) => tierByMajorId.get(m.id) === "cao-dang" || (colProgramsByMajor.get(m.id) ?? 0) > 0,
    );
    if (colFiltered.length > 0) candidateMajors = colFiltered;
  } else if (targetTier === "dai-hoc") {
    const uniFiltered = authenticMajors.filter(
      (m) => tierByMajorId.get(m.id) === "dai-hoc" || (uniProgramsByMajor.get(m.id) ?? 0) > 0,
    );
    if (uniFiltered.length > 0) candidateMajors = uniFiltered;
  }

  const formattedCandidateMajors: Major[] = candidateMajors.map((m) => {
    if (
      targetTier === "all" &&
      tierByMajorId.get(m.id) === "cao-dang" &&
      uniNameSet.has(normalizeVi(m.name).toLowerCase().trim()) &&
      !/cao đẳng/i.test(m.name)
    ) {
      return { ...m, name: `${m.name} (Hệ Cao đẳng)` };
    }
    return m;
  });

  const scopedProgramCounts: Record<string, number> = { ...stats.programCountByMajor };
  const scopedSchoolCounts: Record<string, number> = { ...(stats.schoolCountByMajor ?? {}) };
  if (hasSearchRows && targetTier !== "all") {
    for (const m of formattedCandidateMajors) {
      if (targetTier === "cao-dang" && colSchoolsByMajor.has(m.id)) {
        scopedProgramCounts[m.id] = colProgramsByMajor.get(m.id) ?? 0;
        scopedSchoolCounts[m.id] = colSchoolsByMajor.get(m.id)?.size ?? 0;
      } else if (targetTier === "dai-hoc" && uniSchoolsByMajor.has(m.id)) {
        scopedProgramCounts[m.id] = uniProgramsByMajor.get(m.id) ?? 0;
        scopedSchoolCounts[m.id] = uniSchoolsByMajor.get(m.id)?.size ?? 0;
      }
    }
  }

  const built = buildVerifiedMajorRecommendations({
    matchedOccupations: matchResult.displayed,
    mappings,
    majors: formattedCandidateMajors,
    groups,
    programCountByMajor: scopedProgramCounts,
    schoolCountByMajor: scopedSchoolCounts,
    schoolsByMajor,
  });

  let recommendedMajors = built.majors;
  if (recommendedMajors.length === 0 && matchResult.allMatched.length > matchResult.displayed.length) {
    recommendedMajors = buildVerifiedMajorRecommendations({
      matchedOccupations: matchResult.allMatched,
      mappings,
      majors: formattedCandidateMajors,
      groups,
      programCountByMajor: scopedProgramCounts,
      schoolCountByMajor: scopedSchoolCounts,
      schoolsByMajor,
    }).majors;
  }

  // Khử trùng lặp các bản ghi trùng hệt tên hiển thị (ví dụ mã ngành cũ/mới cùng tên hoặc biến thể tuyển sinh riêng)
  const seenDisplayNames = new Set<string>();
  recommendedMajors = recommendedMajors.filter((item) => {
    const normDisplay = normalizeVi(item.major.name).toLowerCase().replace(/\s+/g, " ").trim();
    if (seenDisplayNames.has(normDisplay)) return false;
    seenDisplayNames.add(normDisplay);
    return true;
  });

  const visibleMajors = authenticMajors;
  const visibleMajorIds = new Set(visibleMajors.map((m) => m.id));
  const verifiedMajorIds = new Set(
    mappings
      .filter((item) => item.verificationStatus === "verified" && visibleMajorIds.has(item.majorId))
      .map((item) => item.majorId),
  );

  return {
    status: "VALID",
    invalidReason: null,
    lowDifferentiationNote: Boolean(result.lowDifferentiationNote),
    occupations: built.annotatedOccupations,
    totalMatchedOccupations: matchResult.totalMatchedBeforeCap,
    autoHiddenTiers: matchResult.autoHiddenTiers,
    unmappedOccupations: built.unmappedOccupations,
    majors: recommendedMajors,
    coverage: {
      totalOnetOccupations: occupations.length,
      verifiedMajorCount: verifiedMajorIds.size,
      totalVisibleMajorCount: visibleMajors.length,
      unmappedMajorCount: Math.max(0, visibleMajors.length - verifiedMajorIds.size),
      onetDataVersion: occupations[0]?.dataVersion ?? ONET_DATA_VERSION,
      mappingVersion: mappings[0]?.mappingVersion ?? VN_MAJOR_MAPPING_VERSION,
      matchingAlgorithmVersion: RIASEC_SCORING_VERSION,
    },
    appliedFilters: {
      jobZones,
      override200Cap,
    },
  };
}

/** Danh sách ngành gợi ý đã xác minh (tương thích điểm gọi chỉ cần mảng ngành). */
export async function getRiasecMajorSuggestions(
  result: RiasecResult,
  options: RiasecRecommendationOptions = {},
): Promise<VerifiedMajorRecommendation[]> {
  const report = await getRiasecRecommendationReport(result, options);
  return report.majors;
}

/**
 * Khám phá nghề nghiệp theo một nhóm sở thích đơn lẻ (dựa trên O*NET High-Point Code IH).
 * Chức năng tách biệt hoàn toàn khỏi đối chiếu Pearson Correlation (theo mục 9 báo cáo O*NET 05/10/2025).
 */
export async function exploreOnetByTopInterest(
  interestType: RiasecType,
  options: { jobZones?: number[]; limit?: number } = {},
) {
  const occupations = await repositories.onetOccupations.findAll();
  return exploreOccupationsByTopInterest(interestType, occupations, {
    jobZones: normalizeJobZones(options.jobZones),
    limit: options.limit,
  });
}
