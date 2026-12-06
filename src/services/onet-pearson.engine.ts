/**
 * ENGINE — Pearson Correlation Matching Engine & Mini-IP 2025 Fit Classifier
 *
 * Nguồn thuật toán chính thức:
 * Phil Lewis & Jeremiah Morris (October 5, 2025),
 * "Career Returns within the O*NET Interest Profiler Tools",
 * National Center for O*NET Development (USDOL/ETA).
 *
 * Công thức (tr. 5):
 *   r = Σ[(Xi - MeanX) * (Yi - MeanY)] / √[Σ(Xi - MeanX)² * Σ(Yi - MeanY)²]
 *
 * Ngưỡng phân loại Mini-IP (Bảng 2, tr. 9):
 *   BEST            : r >= 0.729   (Tương đồng rất cao, p = .05 one-tailed)
 *   GOOD            : 0.608 <= r < 0.729 (Tương đồng cao, p = .10)
 *   OKAY            : 0.426 <= r < 0.608 (Tương đồng vừa phải, p = .20)
 *   NO_MATCH        : r < 0.426    (Không đạt ngưỡng đề xuất)
 *   INVALID_PROFILE : Không thể tính hợp lệ (phương sai = 0 / dữ liệu thiếu)
 */
import type { RiasecType } from "../domain/types";
import { RIASEC_ORDER } from "../domain/riasec";
import {
  MINI_IP_FIT_LABELS_VI,
  MINI_IP_FIT_THRESHOLDS,
  type MatchedFitTier,
  type MatchedOccupation,
  type MiniIpFitTier,
  type OnetOccupationRecord,
} from "../domain/onet-riasec";

const ZERO_VARIANCE_EPSILON = 1e-12;
const FLOAT_CLAMP_TOLERANCE = 1e-9;

export const MINI_IP_AUTO_CAP_LIMIT = 200;

/** Chuyển bản ghi 6 điểm RIASEC sang vector cố định [R, I, A, S, E, C]. */
export function toRiasecVector(scores: Record<RiasecType, number>): [number, number, number, number, number, number] {
  return [scores.R, scores.I, scores.A, scores.S, scores.E, scores.C];
}

/**
 * Tính hệ số tương quan Pearson (r) giữa hai vector 6 chiều [R, I, A, S, E, C].
 * - Không làm tròn kết quả trước khi phân loại.
 * - Kiểm tra đầy đủ 6 phần tử hữu hạn, không cho phép NaN hoặc Infinity.
 * - Kiểm tra mẫu số bằng 0 trước phép chia -> trả về null (INVALID_PROFILE).
 */
export function computePearsonCorrelation(x: readonly number[], y: readonly number[]): number | null {
  if (!Array.isArray(x) || !Array.isArray(y) || x.length !== 6 || y.length !== 6) {
    return null;
  }

  let sumX = 0;
  let sumY = 0;
  for (let i = 0; i < 6; i += 1) {
    const xi = x[i];
    const yi = y[i];
    if (typeof xi !== "number" || typeof yi !== "number" || !Number.isFinite(xi) || !Number.isFinite(yi)) {
      return null;
    }
    sumX += xi;
    sumY += yi;
  }

  const meanX = sumX / 6;
  const meanY = sumY / 6;

  let cov = 0;
  let varX = 0;
  let varY = 0;

  for (let i = 0; i < 6; i += 1) {
    const dx = x[i] - meanX;
    const dy = y[i] - meanY;
    cov += dx * dy;
    varX += dx * dx;
    varY += dy * dy;
  }

  if (varX <= ZERO_VARIANCE_EPSILON || varY <= ZERO_VARIANCE_EPSILON) {
    return null;
  }

  const denom = Math.sqrt(varX * varY);
  if (!Number.isFinite(denom) || denom <= ZERO_VARIANCE_EPSILON) {
    return null;
  }

  const raw = cov / denom;
  if (!Number.isFinite(raw)) {
    return null;
  }

  // Xử lý sai số dấu phẩy động IEEE-754 siêu nhỏ ở biên ±1
  if (raw > 1 && raw <= 1 + FLOAT_CLAMP_TOLERANCE) return 1;
  if (raw < -1 && raw >= -1 - FLOAT_CLAMP_TOLERANCE) return -1;
  if (raw > 1 || raw < -1) return null;

  return raw;
}

/** Phân loại mức tương đồng theo đúng Bảng 2 (O*NET Mini-IP Career Returns, 05/10/2025). */
export function classifyMiniIpFit(r: number | null): MiniIpFitTier {
  if (r === null || typeof r !== "number" || !Number.isFinite(r)) {
    return "INVALID_PROFILE";
  }
  if (r >= MINI_IP_FIT_THRESHOLDS.BEST) return "BEST";
  if (r >= MINI_IP_FIT_THRESHOLDS.GOOD) return "GOOD";
  if (r >= MINI_IP_FIT_THRESHOLDS.OKAY) return "OKAY";
  return "NO_MATCH";
}

export function isValidOccupationProfile(occupation: OnetOccupationRecord): boolean {
  if (!occupation?.code?.trim() || !occupation.scores) return false;
  for (const dim of RIASEC_ORDER) {
    const val = occupation.scores[dim];
    if (typeof val !== "number" || !Number.isFinite(val) || val < 1 || val > 7) {
      return false;
    }
  }
  return true;
}

export interface MatchOccupationsOptions {
  /** Lọc theo Job Zone chỉ khi người dùng chủ động chọn; không làm đổi giá trị r gốc. */
  jobZones?: number[];
  /** Lọc theo mức độ tương đồng cụ thể nếu người dùng chủ động tùy chỉnh. */
  fitTiers?: MatchedFitTier[];
  /**
   * Áp dụng quy tắc rút gọn danh sách Mini-IP (mục 5, tr. 9 báo cáo 05/10/2025):
   * nếu danh sách ban đầu vượt 200 nghề -> ẩn nhóm Okay; nếu vẫn vượt 200 -> ẩn nhóm Good.
   */
  applyMiniIp200Cap?: boolean;
}

export interface MatchOccupationsOutput {
  status: "VALID" | "INVALID_PROFILE";
  /** Toàn bộ nghề đạt ngưỡng (>= 0.426) trong phạm vi Job Zone đã chọn (dùng cho liên kết ngành). */
  allMatched: MatchedOccupation[];
  /** Danh sách nghề hiển thị sau khi áp dụng quy tắc rút gọn > 200 nghề (nếu bật) và bộ lọc mức tương đồng. */
  displayed: MatchedOccupation[];
  totalMatchedBeforeCap: number;
  autoHiddenTiers: MatchedFitTier[];
}

/**
 * Đối chiếu hồ sơ 6 điểm RIASEC của học sinh với toàn bộ nghề nghiệp O*NET hợp lệ.
 * Tính xác định 100%: cùng dữ liệu + cùng điểm luôn trả ra cùng danh sách và cùng thứ tự.
 */
export function matchOccupations(
  userScores: Record<RiasecType, number>,
  occupations: readonly OnetOccupationRecord[],
  options: MatchOccupationsOptions = {},
): MatchOccupationsOutput {
  const userVec = toRiasecVector(userScores);
  // Kiểm tra phương sai hồ sơ học sinh trước khi chạy vòng lặp
  const selfCheck = computePearsonCorrelation(userVec, [1, 2, 3, 4, 5, 6]);
  if (selfCheck === null) {
    return {
      status: "INVALID_PROFILE",
      allMatched: [],
      displayed: [],
      totalMatchedBeforeCap: 0,
      autoHiddenTiers: [],
    };
  }

  const jobZoneSet =
    Array.isArray(options.jobZones) && options.jobZones.length > 0
      ? new Set(options.jobZones.filter((z) => Number.isInteger(z) && z >= 1 && z <= 5))
      : null;

  const matched: MatchedOccupation[] = [];

  for (const occ of occupations) {
    if (!isValidOccupationProfile(occ)) continue;
    if (jobZoneSet && (occ.jobZone === null || !jobZoneSet.has(occ.jobZone))) continue;

    const r = computePearsonCorrelation(userVec, toRiasecVector(occ.scores));
    const tier = classifyMiniIpFit(r);
    if (tier !== "BEST" && tier !== "GOOD" && tier !== "OKAY") continue;

    matched.push({
      code: occ.code,
      titleEn: occ.titleEn,
      titleVi: occ.titleVi,
      descriptionEn: occ.descriptionEn,
      descriptionVi: occ.descriptionVi,
      ...(occ.tasksVi && occ.tasksVi.length > 0 ? { tasksVi: [...occ.tasksVi] } : {}),
      jobZone: occ.jobZone,
      scores: { ...occ.scores },
      highPointCodes: [...occ.highPointCodes],
      correlation: r!,
      tier,
      tierLabelVi: MINI_IP_FIT_LABELS_VI[tier],
    });
  }

  // Sắp xếp giảm dần theo Pearson r gốc; đồng điểm phá hòa ổn định theo mã O*NET-SOC rồi tên nghề
  matched.sort(
    (a, b) =>
      b.correlation - a.correlation ||
      a.code.localeCompare(b.code) ||
      a.titleEn.localeCompare(b.titleEn),
  );

  const totalMatchedBeforeCap = matched.length;
  let displayed = matched;
  const autoHiddenTiers: MatchedFitTier[] = [];

  const explicitTierFilter =
    Array.isArray(options.fitTiers) && options.fitTiers.length > 0
      ? new Set(options.fitTiers)
      : null;

  if (explicitTierFilter) {
    displayed = matched.filter((item) => explicitTierFilter.has(item.tier));
  } else if (options.applyMiniIp200Cap !== false && displayed.length > MINI_IP_AUTO_CAP_LIMIT) {
    // Quy tắc Mini-IP (IP_Career_Returns.pdf, tr. 9, mục 5): vượt 200 nghề -> ẩn OKAY, sau đó ẩn GOOD
    const withoutOkay = displayed.filter((item) => item.tier !== "OKAY");
    autoHiddenTiers.push("OKAY");
    displayed = withoutOkay;

    if (displayed.length > MINI_IP_AUTO_CAP_LIMIT) {
      const onlyBest = displayed.filter((item) => item.tier === "BEST");
      autoHiddenTiers.push("GOOD");
      displayed = onlyBest;
    }
  }

  return {
    status: "VALID",
    allMatched: matched,
    displayed,
    totalMatchedBeforeCap,
    autoHiddenTiers,
  };
}

/**
 * Chức năng khám phá nghề nghiệp theo một nhóm sở thích đơn lẻ (dựa trên O*NET High-Point Code IH).
 * Tách biệt hoàn toàn khỏi kết quả đối chiếu Pearson Correlation (theo mục 9, IP_Career_Returns.pdf).
 */
export function exploreOccupationsByTopInterest(
  interestType: RiasecType,
  occupations: readonly OnetOccupationRecord[],
  options: { jobZones?: number[]; limit?: number } = {},
): Array<{
  code: string;
  titleEn: string;
  titleVi: string | null;
  descriptionEn: string;
  jobZone: number | null;
  highPointCodes: RiasecType[];
  interestScoreOi: number;
}> {
  const jobZoneSet =
    Array.isArray(options.jobZones) && options.jobZones.length > 0
      ? new Set(options.jobZones.filter((z) => Number.isInteger(z) && z >= 1 && z <= 5))
      : null;
  const limit = Math.max(1, Math.min(100, options.limit ?? 24));

  return occupations
    .filter((occ) => {
      if (!isValidOccupationProfile(occ)) return false;
      if (jobZoneSet && (occ.jobZone === null || !jobZoneSet.has(occ.jobZone))) return false;
      return occ.highPointCodes[0] === interestType;
    })
    .map((occ) => ({
      code: occ.code,
      titleEn: occ.titleEn,
      titleVi: occ.titleVi,
      descriptionEn: occ.descriptionEn,
      jobZone: occ.jobZone,
      highPointCodes: occ.highPointCodes,
      interestScoreOi: occ.scores[interestType],
    }))
    .sort(
      (a, b) =>
        b.interestScoreOi - a.interestScoreOi ||
        a.code.localeCompare(b.code) ||
        a.titleEn.localeCompare(b.titleEn),
    )
    .slice(0, limit);
}
