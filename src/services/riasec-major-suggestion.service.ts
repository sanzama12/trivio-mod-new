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
import type { RiasecResult, RiasecType } from "@/domain/types";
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
  const schoolsByMajor = new Map<string, SuggestedMajorSchoolBrief[]>();

  if (schools.length > 0 && typeof repositories.catalog.findSchoolSearchRows === "function") {
    try {
      const searchRows = await repositories.catalog.findSchoolSearchRows();
      const schoolById = new Map(schools.map((s) => [s.id, s]));
      const schoolIdsByMajor = new Map<string, Set<string>>();

      for (const row of searchRows) {
        if (!row.majorId || !row.schoolId) continue;
        let set = schoolIdsByMajor.get(row.majorId);
        if (!set) {
          set = new Set<string>();
          schoolIdsByMajor.set(row.majorId, set);
        }
        set.add(row.schoolId);
      }

      for (const [majorId, ids] of schoolIdsByMajor.entries()) {
        const list: SuggestedMajorSchoolBrief[] = [...ids]
          .map((id) => schoolById.get(id))
          .filter((s): s is NonNullable<typeof s> => Boolean(s))
          .sort((a, b) => a.code.localeCompare(b.code, "vi") || a.name.localeCompare(b.name, "vi"))
          .slice(0, 4)
          .map((s) => ({
            id: s.id,
            slug: s.slug,
            code: s.code,
            name: s.name,
            shortName: s.shortName,
            region: s.region,
            type: s.type,
          }));
        schoolsByMajor.set(majorId, list);
      }
    } catch {
      // Bỏ qua lỗi phụ tải danh sách trường đại diện; vẫn giữ đầy đủ kết quả ngành & nghề.
    }
  }

  const built = buildVerifiedMajorRecommendations({
    matchedOccupations: matchResult.displayed,
    mappings,
    majors,
    groups,
    programCountByMajor: stats.programCountByMajor,
    schoolCountByMajor: stats.schoolCountByMajor,
    schoolsByMajor,
  });

  const visibleMajors = majors.filter((m) => !m.hidden);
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
    majors: built.majors,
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
