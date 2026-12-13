/**
 * ENGINE — Enterprise Multi-Criteria Decision Making (MCDM) & Statistical Comparison Engine
 *
 * Hệ thống thuật toán ra quyết định đa tiêu chí chuẩn học thuật & doanh nghiệp cho phân hệ So sánh TriOVO:
 * 1. Khấu hao tuyến tính điểm ưu tiên Bộ GD&ĐT (từ mốc 22.5 thang 30).
 * 2. Dự báo phân phối điểm chuẩn chuỗi ngắn bằng Hierarchical Empirical Bayes Shrinkage
 *    & tính xác suất trúng tuyển chuẩn hóa bằng hàm phân phối tích lũy Student-t (Lentz Continued Fraction).
 * 3. Trọng số lai khách quan – chủ quan: Shannon Information Entropy kết hợp ưu tiên người dùng,
 *    tự động triệt tiêu trọng số tiêu chí không phân biệt (zero variance) và an toàn với dữ liệu khuyết.
 * 4. Xếp hạng TOPSIS (Hwang & Yoon): Chuẩn hóa vector L2, khoảng cách tới nghiệm lý tưởng dương A+ / âm A-,
 *    hệ số gần lý tưởng C_i* ∈ [0, 1] kèm phân rã đóng góp giải thích (Explainable AI / XAI).
 * 5. Phân tích Biên tối ưu Pareto (Pareto-Optimal Frontier) độc lập hoàn toàn với trọng số.
 * 6. Phân tích độ nhạy trọng số (±20% One-At-A-Time Sensitivity Analysis) đánh giá độ bền vững vị trí #1.
 *
 * Thuần TypeScript, xác định 100%, không phụ thuộc framework hay thư viện ngoài.
 */

import type { Program, Region, RiasecResult, RiasecType, School } from "@/domain/types";
import type { MajorComparisonReport } from "@/domain/major-comparison";
import type { ComparisonUniversityColumn } from "@/domain/school-comparison";
import type { ProgramView } from "./program.service";
import { hasTuitionData } from "@/lib/format";
import { matchMajor } from "./riasec.service";

export const MCDM_ENGINE_VERSION = "1.0.0";

export type PriorityAreaCode = "KV1" | "KV2-NT" | "KV2" | "KV3";
export type PriorityObjectCode = "UT1" | "UT2" | "NONE";
export type CriterionDirection = "benefit" | "cost";
export type AdmissionProbabilityTier = "an-toan" | "vua-suc" | "thu-suc" | "rui-ro-cao";

export interface StudentScoreProfile {
  rawScore: number | null;
  area?: PriorityAreaCode;
  object?: PriorityObjectCode;
  preferredRegion?: Region | null;
}

export interface EffectiveScoreResult {
  rawScore: number;
  basePriority: number;
  appliedPriority: number;
  effectiveScore: number;
}

export interface CutoffProbabilityEstimate {
  latestYear: number;
  latestCutoff: number;
  predictedCutoff: number;
  volatilitySigma: number;
  degreesOfFreedom: number;
  interval80: [number, number];
  /** Xác suất trúng tuyển P(Đỗ | S) ∈ (0, 1), chỉ có khi thí sinh cung cấp điểm. */
  probability: number | null;
  tier: AdmissionProbabilityTier | null;
  tierLabelVi: string | null;
  historyCount: number;
  trendSlope: number;
}

export interface McdmCriterionDefinition {
  id: string;
  label: string;
  shortLabel: string;
  direction: CriterionDirection;
  unit?: string;
  /** Mức ưu tiên chủ quan mặc định (thang 0..5, 0 = tắt tiêu chí). */
  defaultUserWeight: number;
  /** Khoảng tham chiếu miền dữ liệu giúp Entropy ổn định cho thang đo khoảng (interval scale). */
  domainMin?: number;
  domainMax?: number;
  description: string;
}

export interface McdmAlternativeInput {
  id: string;
  label: string;
  subtitle?: string;
  /** Giá trị số học theo từng criterionId; null/undefined/NaN = thiếu dữ liệu (không thay bằng 0). */
  values: Record<string, number | null | undefined>;
  /** Nhãn hiển thị ngắn gọn cho từng criterionId. */
  displayValues?: Record<string, string>;
}

export interface McdmWeightDetail {
  criterionId: string;
  label: string;
  shortLabel: string;
  direction: CriterionDirection;
  active: boolean;
  inactiveReason: string | null;
  validCount: number;
  entropy: number;
  divergence: number;
  objectiveWeight: number;
  userWeight: number;
  combinedWeight: number;
}

export interface McdmCriterionContribution {
  criterionId: string;
  label: string;
  shortLabel: string;
  direction: CriterionDirection;
  rawValue: number | null;
  displayValue: string;
  isImputed: boolean;
  /** Vị trí tương đối trên tiêu chí này so với các phương án đang xét (0..100). */
  relativeScore: number;
  weight: number;
  /** Điểm đóng góp đã nhân trọng số (tổng cộng trên các tiêu chí phản ánh lợi thế). */
  weightedContribution: number;
}

export interface McdmAlternativeResult {
  id: string;
  label: string;
  subtitle?: string;
  rank: number;
  /** Hệ số gần nghiệm lý tưởng TOPSIS C_i* ∈ [0, 1]. */
  closenessScore: number;
  /** Thang 0..100 hiển thị trực quan. */
  scorePercent: number;
  distanceToIdeal: number;
  distanceToAntiIdeal: number;
  paretoStatus: "optimal" | "dominated";
  dominatedByIds: string[];
  dominatedByLabels: string[];
  dominatesIds: string[];
  paretoSummary: string;
  dataCoveragePercent: number;
  missingCriteriaLabels: string[];
  contributions: McdmCriterionContribution[];
  topStrengths: string[];
  topTradeoffs: string[];
}

export interface McdmSensitivityCase {
  criterionId: string;
  criterionLabel: string;
  deltaPercent: -20 | 20;
  topAlternativeId: string;
  topAlternativeLabel: string;
  changedWinner: boolean;
}

export interface McdmSensitivityReport {
  totalScenarios: number;
  unchangedScenarios: number;
  stabilityPercent: number;
  stabilityLevel: "high" | "moderate" | "sensitive";
  mostSensitiveCriterionLabel: string | null;
  summary: string;
  cases: McdmSensitivityCase[];
}

export interface McdmDecisionAnalysis {
  engineVersion: string;
  methodName: string;
  comparable: boolean;
  incomparableReason: string | null;
  /** Trọng số kết hợp giữa Shannon Entropy (gamma) và Ưu tiên người dùng (1 - gamma). */
  entropyBlendGamma: number;
  weights: McdmWeightDetail[];
  rankings: McdmAlternativeResult[];
  paretoFrontierIds: string[];
  sensitivity: McdmSensitivityReport;
  headline: string;
  explanation: string;
}

const EPS = 1e-9;
const DEFAULT_ENTROPY_BLEND_GAMMA = 0.45;

const AREA_PRIORITY_BONUS: Record<PriorityAreaCode, number> = {
  KV1: 0.75,
  "KV2-NT": 0.5,
  KV2: 0.25,
  KV3: 0,
};

const OBJECT_PRIORITY_BONUS: Record<PriorityObjectCode, number> = {
  UT1: 2.0,
  UT2: 1.0,
  NONE: 0,
};

const round2 = (n: number) => Math.round(n * 100) / 100;
const round4 = (n: number) => Math.round(n * 10_000) / 10_000;

/**
 * 1. Công thức tính điểm xét tuyển theo Điều 7 Quy chế tuyển sinh Bộ GD&ĐT (từ 2023+):
 *    - Nếu S < 22.5: P_applied = P_0
 *    - Nếu S >= 22.5: P_applied = ((30 - S) / 7.5) * P_0
 *    - S_eff = min(30, S + P_applied)
 */
export function computeEffectiveAdmissionScore(
  rawScore: number,
  area: PriorityAreaCode = "KV3",
  object: PriorityObjectCode = "NONE",
): EffectiveScoreResult {
  const clampedRaw = Math.max(0, Math.min(30, round2(rawScore)));
  const basePriority = round2((AREA_PRIORITY_BONUS[area] ?? 0) + (OBJECT_PRIORITY_BONUS[object] ?? 0));
  if (basePriority <= 0 || clampedRaw >= 30) {
    return { rawScore: clampedRaw, basePriority, appliedPriority: 0, effectiveScore: clampedRaw };
  }
  const appliedPriority =
    clampedRaw < 22.5
      ? basePriority
      : Math.max(0, round2(((30 - clampedRaw) / 7.5) * basePriority));
  const effectiveScore = Math.min(30, round2(clampedRaw + appliedPriority));
  return { rawScore: clampedRaw, basePriority, appliedPriority, effectiveScore };
}

/* ==========================================================================
 * 2. Hàm Toán học Xác suất: Log-Gamma (Lanczos) & Regularized Incomplete Beta -> Student-t CDF
 *    Độ chính xác < 1e-7, thuần TypeScript, không phụ thuộc thư viện ngoài.
 * ========================================================================== */

function logGamma(z: number): number {
  const coeffs = [
    676.5203681218851,
    -1259.1392167224028,
    771.32342877765313,
    -176.61502916214059,
    12.507343278686905,
    -0.13857109526572012,
    9.9843695780195716e-6,
    1.5056327351493116e-7,
  ];
  if (z < 0.5) {
    return Math.log(Math.PI / Math.sin(Math.PI * z)) - logGamma(1 - z);
  }
  const zm = z - 1;
  let x = 0.99999999999980993;
  for (let i = 0; i < coeffs.length; i += 1) {
    x += coeffs[i] / (zm + i + 1);
  }
  const t = zm + coeffs.length - 0.5;
  return 0.5 * Math.log(2 * Math.PI) + (zm + 0.5) * Math.log(t) - t + Math.log(x);
}

function betacf(a: number, b: number, x: number): number {
  const MAX_ITER = 200;
  const FPMIN = 1e-30;
  const TOL = 3e-10;

  const qab = a + b;
  const qap = a + 1;
  const qam = a - 1;
  let c = 1;
  let d = 1 - (qab * x) / qap;
  if (Math.abs(d) < FPMIN) d = FPMIN;
  d = 1 / d;
  let h = d;

  for (let m = 1; m <= MAX_ITER; m += 1) {
    const m2 = 2 * m;
    let aa = (m * (b - m) * x) / ((qam + m2) * (a + m2));
    d = 1 + aa * d;
    if (Math.abs(d) < FPMIN) d = FPMIN;
    c = 1 + aa / c;
    if (Math.abs(c) < FPMIN) c = FPMIN;
    d = 1 / d;
    h *= d * c;

    aa = (-(a + m) * (qab + m) * x) / ((a + m2) * (qap + m2));
    d = 1 + aa * d;
    if (Math.abs(d) < FPMIN) d = FPMIN;
    c = 1 + aa / c;
    if (Math.abs(c) < FPMIN) c = FPMIN;
    d = 1 / d;
    const del = d * c;
    h *= del;
    if (Math.abs(del - 1) < TOL) break;
  }
  return h;
}

function regularizedIncompleteBeta(a: number, b: number, x: number): number {
  if (x <= 0) return 0;
  if (x >= 1) return 1;
  const bt = Math.exp(logGamma(a + b) - logGamma(a) - logGamma(b) + a * Math.log(x) + b * Math.log(1 - x));
  if (x < (a + 1) / (a + b + 2)) {
    return (bt * betacf(a, b, x)) / a;
  }
  return 1 - (bt * betacf(b, a, 1 - x)) / b;
}

/** Hàm phân phối tích lũy Student-t F_{t, df}(t) ∈ [0, 1]. */
export function studentTCdf(t: number, df: number): number {
  if (!Number.isFinite(t) || !Number.isFinite(df) || df <= 0) return 0.5;
  if (t === 0) return 0.5;
  const x = df / (df + t * t);
  const ib = regularizedIncompleteBeta(df / 2, 0.5, x);
  const p = 1 - 0.5 * ib;
  return t > 0 ? Math.min(1, Math.max(0, p)) : Math.min(1, Math.max(0, 1 - p));
}

/** Xấp xỉ phân vị Student-t 80% hai phía (alpha/2 = 0.10, p = 0.90) bằng tìm kiếm nhị phân chính xác. */
function studentTQuantile90(df: number): number {
  let lo = 1.0;
  let hi = 4.0;
  for (let iter = 0; iter < 30; iter += 1) {
    const mid = (lo + hi) / 2;
    if (studentTCdf(mid, df) < 0.9) lo = mid;
    else hi = mid;
  }
  return (lo + hi) / 2;
}

const PROBABILITY_TIER_LABELS: Record<AdmissionProbabilityTier, string> = {
  "an-toan": "An toàn cao",
  "vua-suc": "Vừa sức",
  "thu-suc": "Thử sức",
  "rui-ro-cao": "Rủi ro cao",
};

export function classifyProbabilityTier(probability: number): {
  tier: AdmissionProbabilityTier;
  labelVi: string;
} {
  if (probability >= 0.8) return { tier: "an-toan", labelVi: PROBABILITY_TIER_LABELS["an-toan"] };
  if (probability >= 0.45) return { tier: "vua-suc", labelVi: PROBABILITY_TIER_LABELS["vua-suc"] };
  if (probability >= 0.15) return { tier: "thu-suc", labelVi: PROBABILITY_TIER_LABELS["thu-suc"] };
  return { tier: "rui-ro-cao", labelVi: PROBABILITY_TIER_LABELS["rui-ro-cao"] };
}

/**
 * Ước lượng phân phối điểm chuẩn năm kế tiếp bằng Hierarchical Empirical Bayes Shrinkage
 * và tính xác suất trúng tuyển chuẩn hóa Student-t CDF cho chuỗi thời gian ngắn (1..5 năm).
 */
export function estimateCutoffProbability(
  rawCutoffs: readonly { year: number; score: number; estimated?: boolean }[],
  effectiveScore: number | null = null,
  prior?: { groupMeanSlope?: number; priorSigma?: number; priorDf?: number; floorSigma?: number },
): CutoffProbabilityEstimate | null {
  const real = rawCutoffs
    .filter((c) => !c.estimated && Number.isFinite(c.score) && c.score > 0 && c.score <= 30)
    .sort((a, b) => a.year - b.year);

  if (real.length === 0) return null;

  // Khử trùng năm (giữ bản ghi mới nhất cho mỗi năm)
  const dedupMap = new Map<number, number>();
  for (const item of real) dedupMap.set(item.year, item.score);
  const points = [...dedupMap.entries()]
    .map(([year, score]) => ({ year, score }))
    .sort((a, b) => a.year - b.year);

  const n = points.length;
  const latest = points[n - 1];
  const groupMeanSlope = prior?.groupMeanSlope ?? 0;
  const priorSigma = prior?.priorSigma ?? 0.85;
  const priorDf = prior?.priorDf ?? 3;
  const floorSigma = prior?.floorSigma ?? 0.45;
  const slopeShrinkageK = 3.0;

  let rawSlope = 0;
  let sampleVar = 0;

  if (n >= 2) {
    // Hồi quy tuyến tính gia quyền thời gian (năm gần hơn có trọng số gamma^(T - y), gamma = 0.75)
    let sumW = 0;
    let sumWX = 0;
    let sumWY = 0;
    const weights = points.map((pt) => Math.pow(0.75, Math.max(0, latest.year - pt.year)));
    for (let i = 0; i < n; i += 1) {
      sumW += weights[i];
      sumWX += weights[i] * points[i].year;
      sumWY += weights[i] * points[i].score;
    }
    const meanX = sumWX / sumW;
    const meanY = sumWY / sumW;
    let covXY = 0;
    let varX = 0;
    for (let i = 0; i < n; i += 1) {
      const dx = points[i].year - meanX;
      const dy = points[i].score - meanY;
      covXY += weights[i] * dx * dy;
      varX += weights[i] * dx * dx;
    }
    rawSlope = varX > EPS ? covXY / varX : 0;

    // Phương sai sai số biến thiên năm sau so với năm trước (robust volatility)
    let diffSqSum = 0;
    for (let i = 1; i < n; i += 1) {
      const yearGap = Math.max(1, points[i].year - points[i - 1].year);
      const annualDelta = (points[i].score - points[i - 1].score) / Math.sqrt(yearGap);
      diffSqSum += annualDelta * annualDelta;
    }
    sampleVar = diffSqSum / (n - 1);
  }

  // Empirical Bayes shrinkage độ dốc về trung bình nhóm ngành (chống overfit chuỗi 2-3 năm)
  const shrunkSlope = ((n - 1) * rawSlope + slopeShrinkageK * groupMeanSlope) / ((n - 1) + slopeShrinkageK);
  const clampedSlope = Math.max(-1.25, Math.min(1.25, shrunkSlope));
  const predictedCutoff = Math.max(14, Math.min(30, round2(latest.score + clampedSlope)));

  // Pooled Empirical Bayes variance + floor uncertainty
  const pooledVar =
    n >= 2
      ? ((n - 1) * sampleVar + priorDf * priorSigma * priorSigma) / ((n - 1) + priorDf)
      : priorSigma * priorSigma;
  const volatilitySigma = round4(Math.sqrt(pooledVar + floorSigma * floorSigma));
  const degreesOfFreedom = priorDf + Math.max(0, n - 1);

  const q90 = studentTQuantile90(degreesOfFreedom);
  const low80 = Math.max(12, round2(predictedCutoff - q90 * volatilitySigma));
  const high80 = Math.min(30, round2(predictedCutoff + q90 * volatilitySigma));

  let probability: number | null = null;
  let tier: AdmissionProbabilityTier | null = null;
  let tierLabelVi: string | null = null;

  if (effectiveScore !== null && Number.isFinite(effectiveScore)) {
    const z = (effectiveScore - predictedCutoff) / Math.max(0.15, volatilitySigma);
    probability = round4(studentTCdf(z, degreesOfFreedom));
    const classified = classifyProbabilityTier(probability);
    tier = classified.tier;
    tierLabelVi = classified.labelVi;
  }

  return {
    latestYear: latest.year,
    latestCutoff: latest.score,
    predictedCutoff,
    volatilitySigma,
    degreesOfFreedom,
    interval80: [low80, high80],
    probability,
    tier,
    tierLabelVi,
    historyCount: n,
    trendSlope: round2(clampedSlope),
  };
}

/* ==========================================================================
 * 3. Lõi Toán học MCDM: Shannon Entropy + TOPSIS + Pareto Frontier + Sensitivity
 * ========================================================================== */

interface PreparedCriterion {
  def: McdmCriterionDefinition;
  rawValues: (number | null)[];
  validValues: number[];
  minVal: number;
  maxVal: number;
  meanVal: number;
  active: boolean;
  inactiveReason: string | null;
  /** Giá trị đã điền trung tính (peer mean) chỉ cho trường hợp thiếu cục bộ, chuẩn hóa miền [0.05..1.05] theo hướng tốt hơn -> lớn hơn. */
  alignedScores: number[];
  entropy: number;
  divergence: number;
  objectiveWeight: number;
  userWeight: number;
  combinedWeight: number;
}

function isFiniteNumber(v: unknown): v is number {
  return typeof v === "number" && Number.isFinite(v);
}

function prepareCriteria(
  alternatives: readonly McdmAlternativeInput[],
  criteria: readonly McdmCriterionDefinition[],
  userWeights?: Record<string, number>,
  entropyBlendGamma = DEFAULT_ENTROPY_BLEND_GAMMA,
): PreparedCriterion[] {
  const m = alternatives.length;
  const prepared: PreparedCriterion[] = criteria.map((def) => {
    const rawValues = alternatives.map((alt) => {
      const v = alt.values[def.id];
      return isFiniteNumber(v) ? v : null;
    });
    const validValues = rawValues.filter((v): v is number => v !== null);
    const uWeightRaw = userWeights && isFiniteNumber(userWeights[def.id]) ? userWeights[def.id] : def.defaultUserWeight;
    const userWeight = Math.max(0, Math.min(10, uWeightRaw));

    if (userWeight <= 0) {
      return {
        def,
        rawValues,
        validValues,
        minVal: 0,
        maxVal: 0,
        meanVal: 0,
        active: false,
        inactiveReason: "Người dùng đã tắt tiêu chí này (trọng số = 0).",
        alignedScores: alternatives.map(() => 0.5),
        entropy: 1,
        divergence: 0,
        objectiveWeight: 0,
        userWeight: 0,
        combinedWeight: 0,
      };
    }

    if (validValues.length < 2) {
      return {
        def,
        rawValues,
        validValues,
        minVal: validValues[0] ?? 0,
        maxVal: validValues[0] ?? 0,
        meanVal: validValues[0] ?? 0,
        active: false,
        inactiveReason: "Chưa đủ từ 2 phương án có số liệu để đối chiếu.",
        alignedScores: alternatives.map(() => 0.5),
        entropy: 1,
        divergence: 0,
        objectiveWeight: 0,
        userWeight,
        combinedWeight: 0,
      };
    }

    const minVal = Math.min(...validValues);
    const maxVal = Math.max(...validValues);
    const meanVal = validValues.reduce((s, v) => s + v, 0) / validValues.length;
    const spread = maxVal - minVal;

    if (spread <= EPS) {
      return {
        def,
        rawValues,
        validValues,
        minVal,
        maxVal,
        meanVal,
        active: false,
        inactiveReason: "Các phương án bằng nhau hoàn toàn trên tiêu chí này (Entropy = 1, không tạo phân biệt).",
        alignedScores: alternatives.map(() => 0.5),
        entropy: 1,
        divergence: 0,
        objectiveWeight: 0,
        userWeight,
        combinedWeight: 0,
      };
    }

    // Domain-anchored positive utility transform ∈ [0.05, 1.05] (tránh biến dạng interval scale như điểm chuẩn 26 vs 26.5)
    const domainSpan =
      def.domainMin !== undefined && def.domainMax !== undefined && def.domainMax > def.domainMin
        ? Math.max(spread, (def.domainMax - def.domainMin) * 0.25)
        : Math.max(spread, Math.abs(maxVal) * 0.1, EPS);

    // Trung tính hóa điểm thiếu tại peer mean để missing data không bao giờ kiếm lợi thế ảo.
    // Ánh xạ vào miền dương [0.20, 1.20] theo domainSpan để chênh lệch rất nhỏ không bị phóng đại bởi phép chia L2.
    const imputed = rawValues.map((v) => (v === null ? meanVal : v));
    const alignedScores = imputed.map((v) => {
      const normalized =
        def.direction === "benefit"
          ? (v - minVal) / domainSpan
          : (maxVal - v) / domainSpan;
      return Math.max(0.2, 0.2 + normalized);
    });

    // Shannon Entropy trên phân phối xác suất p_ij = aligned_ij / Σ aligned_kj
    const sumAligned = alignedScores.reduce((s, v) => s + v, 0);
    let entropy = 1;
    if (m >= 2 && sumAligned > EPS) {
      let h = 0;
      for (const val of alignedScores) {
        const p = val / sumAligned;
        if (p > EPS) h -= p * Math.log(p);
      }
      entropy = Math.max(0, Math.min(1, h / Math.log(m)));
    }
    const divergence = Math.max(0, 1 - entropy);

    return {
      def,
      rawValues,
      validValues,
      minVal,
      maxVal,
      meanVal,
      active: true,
      inactiveReason: null,
      alignedScores,
      entropy: round4(entropy),
      divergence: round4(divergence),
      objectiveWeight: 0,
      userWeight,
      combinedWeight: 0,
    };
  });

  const activeList = prepared.filter((c) => c.active);
  if (activeList.length === 0) return prepared;

  const totalDivergence = activeList.reduce((s, c) => s + c.divergence, 0);
  for (const c of activeList) {
    c.objectiveWeight = totalDivergence > EPS ? c.divergence / totalDivergence : 1 / activeList.length;
  }

  // Hợp nhất trọng số khách quan Shannon Entropy và trọng số chủ quan người dùng
  const gamma = Math.max(0, Math.min(1, entropyBlendGamma));
  const nActive = activeList.length;
  const rawCombined = activeList.map((c) => c.userWeight * ((1 - gamma) + gamma * c.objectiveWeight * nActive));
  const sumCombined = rawCombined.reduce((s, v) => s + v, 0);

  activeList.forEach((c, idx) => {
    c.combinedWeight = sumCombined > EPS ? rawCombined[idx] / sumCombined : 1 / nActive;
  });

  return prepared;
}

function runTopsisCore(
  alternatives: readonly McdmAlternativeInput[],
  preparedCriteria: readonly PreparedCriterion[],
  overrideWeights?: readonly number[],
): Array<{
  id: string;
  closeness: number;
  dPlus: number;
  dMinus: number;
  weightedMatrixCol: number[];
  idealPlus: number[];
  idealMinus: number[];
}> {
  const m = alternatives.length;
  const active = preparedCriteria.filter((c) => c.active);
  if (m === 0 || active.length === 0) {
    return alternatives.map((a) => ({
      id: a.id,
      closeness: 0.5,
      dPlus: 0,
      dMinus: 0,
      weightedMatrixCol: [],
      idealPlus: [],
      idealMinus: [],
    }));
  }

  const weights = overrideWeights ?? active.map((c) => c.combinedWeight);
  const weightSum = weights.reduce((s, w) => s + w, 0);
  const normWeights = weights.map((w) => (weightSum > EPS ? w / weightSum : 1 / active.length));

  // Chuẩn hóa vector L2 cho từng tiêu chí hoạt động
  const weightedCols: number[][] = active.map((crit, j) => {
    const norm = Math.sqrt(crit.alignedScores.reduce((s, v) => s + v * v, 0));
    const safeNorm = norm > EPS ? norm : 1;
    return crit.alignedScores.map((v) => (v / safeNorm) * normWeights[j]);
  });

  // Vì alignedScores đã được quy về cùng chiều "càng lớn càng tốt", nghiệm lý tưởng dương là max và âm là min
  const idealPlus = weightedCols.map((col) => Math.max(...col));
  const idealMinus = weightedCols.map((col) => Math.min(...col));

  return alternatives.map((alt, i) => {
    let sumPlusSq = 0;
    let sumMinusSq = 0;
    const rowVals: number[] = [];
    for (let j = 0; j < active.length; j += 1) {
      const v = weightedCols[j][i];
      rowVals.push(v);
      sumPlusSq += (v - idealPlus[j]) ** 2;
      sumMinusSq += (v - idealMinus[j]) ** 2;
    }
    const dPlus = Math.sqrt(sumPlusSq);
    const dMinus = Math.sqrt(sumMinusSq);
    const denom = dPlus + dMinus;
    const closeness = denom > EPS ? dMinus / denom : 0.5;
    return {
      id: alt.id,
      closeness: Math.max(0, Math.min(1, closeness)),
      dPlus,
      dMinus,
      weightedMatrixCol: rowVals,
      idealPlus,
      idealMinus,
    };
  });
}

/**
 * Kiểm tra quan hệ trội Pareto chặt (A ≻ B) độc lập với trọng số:
 * - A không thiếu bất kỳ tiêu chí nào mà B có dữ liệu thực.
 * - Trên mọi tiêu chí cả A và B đều có dữ liệu thực: A >= B (benefit) hoặc A <= B (cost).
 * - Tồn tại ít nhất 1 tiêu chí A tốt hơn hẳn B (vượt ngưỡng EPS).
 */
function strictlyDominates(
  aIdx: number,
  bIdx: number,
  activeCriteria: readonly PreparedCriterion[],
): boolean {
  let sharedCount = 0;
  let strictlyBetterCount = 0;

  for (const crit of activeCriteria) {
    const va = crit.rawValues[aIdx];
    const vb = crit.rawValues[bIdx];
    if (va === null && vb !== null) return false; // Thiếu dữ liệu không bao giờ được trội hơn phương án đủ dữ liệu
    if (va === null || vb === null) continue;

    sharedCount += 1;
    if (crit.def.direction === "benefit") {
      if (va + EPS < vb) return false;
      if (va > vb + EPS) strictlyBetterCount += 1;
    } else {
      if (va - EPS > vb) return false;
      if (va + EPS < vb) strictlyBetterCount += 1;
    }
  }

  return sharedCount >= 1 && strictlyBetterCount >= 1;
}

function formatFallbackValue(v: number | null, unit?: string): string {
  if (v === null) return "Chưa có dữ liệu";
  const formatted = Math.abs(v) >= 100 ? Math.round(v).toLocaleString("vi-VN") : String(round2(v));
  return unit ? `${formatted} ${unit}` : formatted;
}

/**
 * Chạy trọn bộ pipeline MCDM: Shannon Entropy + TOPSIS + Biên Pareto + Độ nhạy ±20% + Giải thích XAI.
 */
export function evaluateMcdmComparison(params: {
  alternatives: readonly McdmAlternativeInput[];
  criteria: readonly McdmCriterionDefinition[];
  userWeights?: Record<string, number>;
  entropyBlendGamma?: number;
}): McdmDecisionAnalysis {
  const { alternatives, criteria, userWeights, entropyBlendGamma = DEFAULT_ENTROPY_BLEND_GAMMA } = params;

  if (alternatives.length < 2) {
    return {
      engineVersion: MCDM_ENGINE_VERSION,
      methodName: "Shannon Entropy + TOPSIS + Biên Pareto",
      comparable: false,
      incomparableReason: "Cần ít nhất 2 phương án để chạy thuật toán phân tích đa tiêu chí.",
      entropyBlendGamma,
      weights: [],
      rankings: [],
      paretoFrontierIds: alternatives.map((a) => a.id),
      sensitivity: {
        totalScenarios: 0,
        unchangedScenarios: 0,
        stabilityPercent: 100,
        stabilityLevel: "high",
        mostSensitiveCriterionLabel: null,
        summary: "Chưa đủ phương án để kiểm định độ nhạy.",
        cases: [],
      },
      headline: "Chưa đủ dữ liệu so sánh",
      explanation: "Hãy chọn ít nhất 2 phương án để kích hoạt động cơ TOPSIS & Biên Pareto.",
    };
  }

  const prepared = prepareCriteria(alternatives, criteria, userWeights, entropyBlendGamma);
  const activeCriteria = prepared.filter((c) => c.active);

  const weightDetails: McdmWeightDetail[] = prepared.map((c) => ({
    criterionId: c.def.id,
    label: c.def.label,
    shortLabel: c.def.shortLabel,
    direction: c.def.direction,
    active: c.active,
    inactiveReason: c.inactiveReason,
    validCount: c.validValues.length,
    entropy: c.entropy,
    divergence: c.divergence,
    objectiveWeight: round4(c.objectiveWeight),
    userWeight: c.userWeight,
    combinedWeight: round4(c.combinedWeight),
  }));

  if (activeCriteria.length === 0) {
    return {
      engineVersion: MCDM_ENGINE_VERSION,
      methodName: "Shannon Entropy + TOPSIS + Biên Pareto",
      comparable: false,
      incomparableReason: "Các phương án đang chọn có cùng giá trị hoặc chưa đủ dữ liệu định lượng khác biệt.",
      entropyBlendGamma,
      weights: weightDetails,
      rankings: alternatives.map((alt, idx) => ({
        id: alt.id,
        label: alt.label,
        subtitle: alt.subtitle,
        rank: idx + 1,
        closenessScore: 0.5,
        scorePercent: 50,
        distanceToIdeal: 0,
        distanceToAntiIdeal: 0,
        paretoStatus: "optimal",
        dominatedByIds: [],
        dominatedByLabels: [],
        dominatesIds: [],
        paretoSummary: "Ngang bằng trên các tiêu chí định lượng hiện có.",
        dataCoveragePercent: 0,
        missingCriteriaLabels: criteria.filter((d) => !isFiniteNumber(alt.values[d.id])).map((d) => d.shortLabel),
        contributions: [],
        topStrengths: [],
        topTradeoffs: [],
      })),
      paretoFrontierIds: alternatives.map((a) => a.id),
      sensitivity: {
        totalScenarios: 0,
        unchangedScenarios: 0,
        stabilityPercent: 100,
        stabilityLevel: "high",
        mostSensitiveCriterionLabel: null,
        summary: "Không có tiêu chí khác biệt để kiểm định độ nhạy.",
        cases: [],
      },
      headline: "Các phương án ngang bằng trên dữ liệu định lượng hiện có",
      explanation: "Hãy kiểm tra thêm các tiêu chí định tính (tổ hợp môn, vị trí địa lý, chương trình đào tạo) hoặc bật lại các tiêu chí ưu tiên.",
    };
  }

  // 1. Tính TOPSIS chuẩn
  const topsisRows = runTopsisCore(alternatives, prepared);
  const altById = new Map(alternatives.map((a) => [a.id, a]));

  // 2. Phân tích Biên Pareto độc lập trọng số
  const dominatedByMap = new Map<string, string[]>();
  const dominatesMap = new Map<string, string[]>();
  for (const a of alternatives) {
    dominatedByMap.set(a.id, []);
    dominatesMap.set(a.id, []);
  }
  for (let i = 0; i < alternatives.length; i += 1) {
    for (let j = 0; j < alternatives.length; j += 1) {
      if (i === j) continue;
      if (strictlyDominates(i, j, activeCriteria)) {
        dominatesMap.get(alternatives[i].id)!.push(alternatives[j].id);
        dominatedByMap.get(alternatives[j].id)!.push(alternatives[i].id);
      }
    }
  }

  // 3. Xây dựng kết quả + phân rã XAI từng phương án
  const rawResults: McdmAlternativeResult[] = alternatives.map((alt, i) => {
    const tRow = topsisRows[i];
    const dominatedByIds = dominatedByMap.get(alt.id) ?? [];
    const dominatesIds = dominatesMap.get(alt.id) ?? [];
    const dominatedByLabels = dominatedByIds.map((id) => altById.get(id)?.label ?? id);
    const paretoStatus: "optimal" | "dominated" = dominatedByIds.length === 0 ? "optimal" : "dominated";

    const missingCriteriaLabels = activeCriteria
      .filter((c) => c.rawValues[i] === null)
      .map((c) => c.def.shortLabel);
    const dataCoveragePercent = Math.round(
      ((activeCriteria.length - missingCriteriaLabels.length) / activeCriteria.length) * 100,
    );

    const contributions: McdmCriterionContribution[] = activeCriteria.map((c) => {
      const rawVal = c.rawValues[i];
      const isImputed = rawVal === null;
      const spread = c.maxVal - c.minVal;
      let relativeScore = 50;
      if (!isImputed && spread > EPS) {
        relativeScore =
          c.def.direction === "benefit"
            ? ((rawVal - c.minVal) / spread) * 100
            : ((c.maxVal - rawVal) / spread) * 100;
      }
      const clampedRel = Math.round(Math.max(0, Math.min(100, relativeScore)));
      return {
        criterionId: c.def.id,
        label: c.def.label,
        shortLabel: c.def.shortLabel,
        direction: c.def.direction,
        rawValue: rawVal,
        displayValue: alt.displayValues?.[c.def.id] ?? formatFallbackValue(rawVal, c.def.unit),
        isImputed,
        relativeScore: clampedRel,
        weight: round4(c.combinedWeight),
        weightedContribution: round2(clampedRel * c.combinedWeight),
      };
    });

    const sortedContribs = [...contributions].filter((c) => !c.isImputed);
    const topStrengths = sortedContribs
      .filter((c) => c.relativeScore >= 65)
      .sort((a, b) => b.weightedContribution - a.weightedContribution)
      .slice(0, 2)
      .map((c) => `${c.shortLabel} (${c.displayValue})`);

    const topTradeoffs = sortedContribs
      .filter((c) => c.relativeScore <= 35)
      .sort((a, b) => b.weight - a.weight || a.relativeScore - b.relativeScore)
      .slice(0, 2)
      .map((c) => `${c.shortLabel} (${c.displayValue})`);

    const paretoSummary =
      paretoStatus === "optimal"
        ? dominatesIds.length > 0
          ? `Tối ưu Pareto — vượt trội toàn diện so với ${dominatesIds.map((id) => altById.get(id)?.label ?? id).join(", ")}.`
          : "Tối ưu Pareto — có lợi thế riêng không bị phương án nào vượt trội toàn diện."
        : `Bị trội Pareto bởi ${dominatedByLabels.join(", ")} trên các tiêu chí định lượng đang xét.`;

    return {
      id: alt.id,
      label: alt.label,
      subtitle: alt.subtitle,
      rank: 0,
      closenessScore: round4(tRow.closeness),
      scorePercent: Math.round(tRow.closeness * 1000) / 10,
      distanceToIdeal: round4(tRow.dPlus),
      distanceToAntiIdeal: round4(tRow.dMinus),
      paretoStatus,
      dominatedByIds,
      dominatedByLabels,
      dominatesIds,
      paretoSummary,
      dataCoveragePercent,
      missingCriteriaLabels,
      contributions,
      topStrengths,
      topTradeoffs,
    };
  });

  // Sắp xếp xác định: C_i* giảm dần -> tối ưu Pareto ưu tiên trước -> độ phủ dữ liệu cao hơn -> tên A-Z
  rawResults.sort(
    (a, b) =>
      b.closenessScore - a.closenessScore ||
      Number(b.paretoStatus === "optimal") - Number(a.paretoStatus === "optimal") ||
      b.dataCoveragePercent - a.dataCoveragePercent ||
      a.label.localeCompare(b.label, "vi"),
  );
  rawResults.forEach((item, idx) => {
    item.rank = idx + 1;
  });

  const winner = rawResults[0];
  const runnerUp = rawResults[1];
  const paretoFrontierIds = rawResults.filter((r) => r.paretoStatus === "optimal").map((r) => r.id);

  // 4. Phân tích độ nhạy One-At-A-Time (±20% cho từng tiêu chí đang hoạt động)
  const baseWeights = activeCriteria.map((c) => c.combinedWeight);
  const sensitivityCases: McdmSensitivityCase[] = [];
  const flipCountByCriterion = new Map<string, number>();

  if (activeCriteria.length >= 2) {
    const resultMetaById = new Map(rawResults.map((r) => [r.id, r]));
    for (let j = 0; j < activeCriteria.length; j += 1) {
      for (const deltaPercent of [-20, 20] as const) {
        const perturbed = [...baseWeights];
        perturbed[j] = Math.max(0.0001, baseWeights[j] * (1 + deltaPercent / 100));
        const res = runTopsisCore(alternatives, prepared, perturbed);
        res.sort((a, b) => {
          const diff = round4(b.closeness) - round4(a.closeness);
          if (diff !== 0) return diff;
          const ma = resultMetaById.get(a.id);
          const mb = resultMetaById.get(b.id);
          return (
            Number(mb?.paretoStatus === "optimal") - Number(ma?.paretoStatus === "optimal") ||
            (mb?.dataCoveragePercent ?? 0) - (ma?.dataCoveragePercent ?? 0) ||
            (ma?.label ?? a.id).localeCompare(mb?.label ?? b.id, "vi")
          );
        });
        const topId = res[0].id;
        const changedWinner = topId !== winner.id;
        if (changedWinner) {
          flipCountByCriterion.set(
            activeCriteria[j].def.id,
            (flipCountByCriterion.get(activeCriteria[j].def.id) ?? 0) + 1,
          );
        }
        sensitivityCases.push({
          criterionId: activeCriteria[j].def.id,
          criterionLabel: activeCriteria[j].def.shortLabel,
          deltaPercent,
          topAlternativeId: topId,
          topAlternativeLabel: altById.get(topId)?.label ?? topId,
          changedWinner,
        });
      }
    }
  }

  const totalScenarios = sensitivityCases.length;
  const unchangedScenarios = sensitivityCases.filter((c) => !c.changedWinner).length;
  const stabilityPercent = totalScenarios > 0 ? Math.round((unchangedScenarios / totalScenarios) * 100) : 100;
  const stabilityLevel: McdmSensitivityReport["stabilityLevel"] =
    stabilityPercent >= 85 ? "high" : stabilityPercent >= 60 ? "moderate" : "sensitive";

  let mostSensitiveCriterionLabel: string | null = null;
  if (flipCountByCriterion.size > 0) {
    const topFlip = [...flipCountByCriterion.entries()].sort((a, b) => b[1] - a[1])[0];
    mostSensitiveCriterionLabel =
      activeCriteria.find((c) => c.def.id === topFlip[0])?.def.shortLabel ?? null;
  }

  const sensitivitySummary =
    totalScenarios === 0
      ? "Chỉ có 1 tiêu chí hoạt động nên vị trí dẫn đầu hoàn toàn xác định."
      : stabilityPercent === 100
        ? `Ổn định tuyệt đối (${unchangedScenarios}/${totalScenarios} kịch bản biến động ±20% trọng số đều giữ nguyên hạng #1 cho ${winner.label}).`
        : mostSensitiveCriterionLabel
          ? `Độ ổn định ${stabilityPercent}% (${unchangedScenarios}/${totalScenarios} kịch bản) — nhạy nhất với trọng số "${mostSensitiveCriterionLabel}".`
          : `Độ ổn định ${stabilityPercent}% (${unchangedScenarios}/${totalScenarios} kịch bản ±20% trọng số).`;

  const margin = runnerUp ? round2((winner.closenessScore - runnerUp.closenessScore) * 100) : 0;
  const isCloseRace = runnerUp && margin < 4;

  const headline = isCloseRace
    ? `Sát nút giữa ${winner.label} (${winner.scorePercent}đ) và ${runnerUp.label} (${runnerUp.scorePercent}đ)`
    : `Nổi bật nhất theo TOPSIS–Entropy: ${winner.label} (${winner.scorePercent}/100)`;

  const topDriver = [...weightDetails]
    .filter((w) => w.active)
    .sort((a, b) => b.combinedWeight - a.combinedWeight)[0];

  const explanation = [
    `Phân tích trên ${activeCriteria.length} tiêu chí định lượng khác biệt (trọng số phân biệt mạnh nhất: ${topDriver?.shortLabel ?? "cân bằng"} ${Math.round((topDriver?.combinedWeight ?? 0) * 100)}%).`,
    winner.topStrengths.length > 0 ? `${winner.label} dẫn đầu nhờ ${winner.topStrengths.join(" và ")}.` : null,
    paretoFrontierIds.length < alternatives.length
      ? `Phát hiện ${alternatives.length - paretoFrontierIds.length} phương án bị trội Pareto.`
      : `Cả ${paretoFrontierIds.length} phương án đều nằm trên Biên tối ưu Pareto (mỗi lựa chọn có lợi thế đánh đổi riêng).`,
  ]
    .filter(Boolean)
    .join(" ");

  return {
    engineVersion: MCDM_ENGINE_VERSION,
    methodName: "Shannon Entropy + TOPSIS + Biên Pareto",
    comparable: true,
    incomparableReason: null,
    entropyBlendGamma,
    weights: weightDetails,
    rankings: rawResults,
    paretoFrontierIds,
    sensitivity: {
      totalScenarios,
      unchangedScenarios,
      stabilityPercent,
      stabilityLevel,
      mostSensitiveCriterionLabel,
      summary: sensitivitySummary,
      cases: sensitivityCases,
    },
    headline,
    explanation,
  };
}

/* ==========================================================================
 * 4. Bộ Adapter Chuẩn cho 3 Chế độ So sánh trên /so-sanh
 *    (Chương trình cùng ngành · Trường đại học · Ngành đào tạo)
 * ========================================================================== */

export type ComparisonPresetId = "balanced" | "safe-admission" | "budget-first" | "passion-first";

export interface ComparisonPresetConfig {
  id: ComparisonPresetId;
  label: string;
  description: string;
  weights: Record<string, number>;
}

export const PROGRAM_COMPARE_CRITERIA: readonly McdmCriterionDefinition[] = [
  {
    id: "admission",
    label: "Cơ hội trúng tuyển / Độ dễ tiếp cận điểm chuẩn",
    shortLabel: "Điểm chuẩn / Cơ hội đỗ",
    direction: "benefit",
    domainMin: 0,
    domainMax: 100,
    defaultUserWeight: 4,
    description:
      "Khi nhập điểm thi: dùng xác suất trúng tuyển Student-t (%) tính từ chuỗi điểm chuẩn nhiều năm. Khi chưa nhập điểm: ưu tiên ngưỡng điểm chuẩn dễ tiếp cận hơn.",
  },
  {
    id: "tuition",
    label: "Học phí ước tính toàn khóa",
    shortLabel: "Học phí toàn khóa",
    direction: "cost",
    unit: "triệu",
    domainMin: 40,
    domainMax: 450,
    defaultUserWeight: 3.5,
    description: "Tổng học phí dự kiến = Học phí TB/năm × Số năm đào tạo (càng tiết kiệm càng lợi thế).",
  },
  {
    id: "quota",
    label: "Chỉ tiêu tuyển sinh",
    shortLabel: "Chỉ tiêu",
    direction: "benefit",
    unit: "CT",
    domainMin: 20,
    domainMax: 600,
    defaultUserWeight: 2,
    description: "Quy mô chỉ tiêu hằng năm — chỉ tiêu rộng giúp tăng độ ổn định khi xét tuyển.",
  },
  {
    id: "combo_flex",
    label: "Độ linh hoạt tổ hợp xét tuyển",
    shortLabel: "Số tổ hợp môn",
    direction: "benefit",
    unit: "tổ hợp",
    domainMin: 1,
    domainMax: 8,
    defaultUserWeight: 1.5,
    description: "Số lượng tổ hợp môn trường chấp nhận (nhiều tổ hợp giúp linh hoạt chọn thế mạnh).",
  },
  {
    id: "stability",
    label: "Độ ổn định điểm chuẩn các năm",
    shortLabel: "Độ ổn định điểm",
    direction: "cost",
    unit: "σ",
    domainMin: 0.4,
    domainMax: 2.0,
    defaultUserWeight: 1.5,
    description: "Độ lệch chuẩn co cụm Empirical Bayes σ của điểm chuẩn qua các năm (σ càng nhỏ càng ít rủi ro biến động bất ngờ).",
  },
  {
    id: "riasec",
    label: "Mức phù hợp sở thích Holland RIASEC",
    shortLabel: "Hợp sở thích",
    direction: "benefit",
    unit: "%",
    domainMin: 0,
    domainMax: 100,
    defaultUserWeight: 3,
    description: "Chỉ số tương hợp với hồ sơ trắc nghiệm Holland RIASEC của bạn (chỉ kích hoạt khi đã làm trắc nghiệm).",
  },
];

export const PROGRAM_COMPARE_PRESETS: readonly ComparisonPresetConfig[] = [
  {
    id: "balanced",
    label: "Cân bằng Entropy",
    description: "Kết hợp cân đối cơ hội đỗ, học phí, chỉ tiêu và độ ổn định.",
    weights: { admission: 4, tuition: 3.5, quota: 2, combo_flex: 1.5, stability: 1.5, riasec: 3 },
  },
  {
    id: "safe-admission",
    label: "Ưu tiên đỗ an toàn",
    description: "Đẩy mạnh xác suất trúng tuyển, độ ổn định điểm chuẩn và chỉ tiêu.",
    weights: { admission: 5, tuition: 2, quota: 3, combo_flex: 2, stability: 3.5, riasec: 2 },
  },
  {
    id: "budget-first",
    label: "Tiết kiệm học phí",
    description: "Tối ưu tổng chi phí toàn khóa nhưng vẫn giữ ngưỡng cơ hội đỗ hợp lý.",
    weights: { admission: 3, tuition: 5, quota: 1.5, combo_flex: 1.5, stability: 1.5, riasec: 2 },
  },
  {
    id: "passion-first",
    label: "Theo sở thích & đa tổ hợp",
    description: "Ưu tiên độ hợp RIASEC và sự linh hoạt tổ hợp xét tuyển.",
    weights: { admission: 3, tuition: 2, quota: 1.5, combo_flex: 3, stability: 1.5, riasec: 5 },
  },
];

export interface ProgramMcdmOutput {
  analysis: McdmDecisionAnalysis;
  effectiveScore: EffectiveScoreResult | null;
  probabilitiesByProgramId: Record<string, CutoffProbabilityEstimate | null>;
}

/** Chạy thuật toán MCDM TOPSIS + Entropy + Pareto + Student-t Probability cho Tab So sánh Chương trình / Cùng ngành giữa các trường. */
export function evaluateProgramsMcdm(
  items: readonly ProgramView[],
  options?: {
    scoreProfile?: StudentScoreProfile | null;
    riasec?: Pick<RiasecResult, "percents" | "code" | "isFlatProfile" | "status"> | null;
    userWeights?: Record<string, number>;
  },
): ProgramMcdmOutput {
  const rawScore = options?.scoreProfile?.rawScore;
  const effectiveScore =
    typeof rawScore === "number" && Number.isFinite(rawScore) && rawScore >= 10 && rawScore <= 30
      ? computeEffectiveAdmissionScore(
          rawScore,
          options?.scoreProfile?.area ?? "KV3",
          options?.scoreProfile?.object ?? "NONE",
        )
      : null;

  const validRiasec =
    options?.riasec && !options.riasec.isFlatProfile && options.riasec.status !== "INVALID_PROFILE"
      ? options.riasec
      : null;

  const probabilitiesByProgramId: Record<string, CutoffProbabilityEstimate | null> = {};

  const alternatives: McdmAlternativeInput[] = items.map((view) => {
    const est = estimateCutoffProbability(view.program.cutoffs ?? [], effectiveScore?.effectiveScore ?? null);
    probabilitiesByProgramId[view.program.id] = est;

    const fullCourseTuition = hasTuitionData(view.program.tuitionAvg)
      ? round2(view.program.tuitionAvg * (view.program.durationYears || 4))
      : null;

    // Nếu người dùng đã nhập điểm: dùng trực tiếp xác suất đỗ Student-t (0..100%).
    // Nếu chưa nhập điểm: quy đổi ngược điểm chuẩn thành "độ dễ tiếp cận" (30 - cutoff)/15 * 100 để hướng luôn là benefit.
    let admissionMetric: number | null = null;
    let admissionDisplay = "Chưa công bố điểm chuẩn";
    if (est) {
      if (est.probability !== null) {
        admissionMetric = round2(est.probability * 100);
        admissionDisplay = `${Math.round(est.probability * 100)}% (${est.tierLabelVi})`;
      } else {
        admissionMetric = round2(Math.max(0, Math.min(100, ((30 - est.latestCutoff) / 15) * 100)));
        admissionDisplay = `ĐC ${est.latestCutoff.toFixed(2)} (${est.latestYear})`;
      }
    }

    const riasecPct = validRiasec ? matchMajor(validRiasec, view.major) : null;

    return {
      id: view.program.id,
      label: `${view.school.shortName} · ${view.program.name}`,
      subtitle: `${view.school.code} · ${view.school.city}`,
      values: {
        admission: admissionMetric,
        tuition: fullCourseTuition,
        quota: typeof view.program.quota === "number" && view.program.quota > 0 ? view.program.quota : null,
        combo_flex: view.program.combos.length > 0 ? view.program.combos.length : null,
        stability: est ? est.volatilitySigma : null,
        riasec: riasecPct,
      },
      displayValues: {
        admission: admissionDisplay,
        tuition: fullCourseTuition !== null ? `~${Math.round(fullCourseTuition)} tr/khóa` : "Chưa có dữ liệu",
        quota: view.program.quota > 0 ? `${view.program.quota} CT` : "Chưa công bố",
        combo_flex: view.program.combos.length > 0 ? `${view.program.combos.length} tổ hợp` : "Xét riêng",
        stability: est ? `σ = ±${est.volatilitySigma.toFixed(2)}` : "Chưa có dữ liệu",
        riasec: riasecPct !== null ? `${riasecPct}%` : "Chưa làm trắc nghiệm",
      },
    };
  });

  const activeCriteriaDefs = PROGRAM_COMPARE_CRITERIA.filter((c) => c.id !== "riasec" || validRiasec !== null);

  const analysis = evaluateMcdmComparison({
    alternatives,
    criteria: activeCriteriaDefs,
    userWeights: options?.userWeights,
  });

  return { analysis, effectiveScore, probabilitiesByProgramId };
}

export const SCHOOL_COMPARE_CRITERIA: readonly McdmCriterionDefinition[] = [
  {
    id: "tuition",
    label: "Học phí trung bình / năm",
    shortLabel: "Học phí TB/năm",
    direction: "cost",
    unit: "tr/năm",
    domainMin: 10,
    domainMax: 120,
    defaultUserWeight: 4,
    description: "Học phí trung bình chuẩn gia quyền theo chỉ tiêu (càng tiết kiệm càng lợi thế).",
  },
  {
    id: "cutoff_access",
    label: "Mức điểm chuẩn THPT dễ tiếp cận",
    shortLabel: "Ngưỡng điểm chuẩn",
    direction: "benefit",
    domainMin: 0,
    domainMax: 100,
    defaultUserWeight: 3.5,
    description: "Đánh giá ngưỡng điểm chuẩn THPT trung bình / tương thích với điểm của bạn (nếu đã nhập).",
  },
  {
    id: "breadth",
    label: "Độ đa dạng ngành đào tạo",
    shortLabel: "Số ngành đào tạo",
    direction: "benefit",
    unit: "ngành",
    domainMin: 5,
    domainMax: 90,
    defaultUserWeight: 2.5,
    description: "Số lượng ngành/chương trình đang tuyển sinh — nhiều ngành tạo thêm cơ hội dự phòng & song ngành.",
  },
  {
    id: "methods",
    label: "Độ linh hoạt phương thức xét tuyển",
    shortLabel: "Phương thức XT",
    direction: "benefit",
    unit: "PT",
    domainMin: 1,
    domainMax: 5,
    defaultUserWeight: 2,
    description: "Số phương thức xét tuyển khác nhau (THPT, Học bạ, Tuyển thẳng, ĐGNL...).",
  },
  {
    id: "campuses",
    label: "Độ phủ cơ sở đào tạo",
    shortLabel: "Số cơ sở",
    direction: "benefit",
    unit: "cơ sở",
    domainMin: 1,
    domainMax: 5,
    defaultUserWeight: 1,
    description: "Số cơ sở / phân hiệu đào tạo chính thức của trường.",
  },
];

export const SCHOOL_COMPARE_PRESETS: readonly ComparisonPresetConfig[] = [
  {
    id: "balanced",
    label: "Cân bằng Entropy",
    description: "Cân đối giữa học phí, ngưỡng điểm chuẩn, đa dạng ngành và phương thức.",
    weights: { tuition: 4, cutoff_access: 3.5, breadth: 2.5, methods: 2, campuses: 1 },
  },
  {
    id: "budget-first",
    label: "Tiết kiệm học phí",
    description: "Đặt mức học phí trung bình lên hàng đầu.",
    weights: { tuition: 5, cutoff_access: 3, breadth: 2, methods: 1.5, campuses: 0.5 },
  },
  {
    id: "safe-admission",
    label: "Dễ tiếp cận & nhiều cửa vào",
    description: "Ưu tiên ngưỡng điểm chuẩn dễ tiếp cận và đa dạng phương thức xét tuyển.",
    weights: { tuition: 2.5, cutoff_access: 5, breadth: 2.5, methods: 4, campuses: 1 },
  },
];

/** Chạy thuật toán MCDM TOPSIS + Entropy + Pareto cho Tab So sánh Trường đại học. */
export function evaluateSchoolsMcdm(
  schools: readonly ComparisonUniversityColumn[],
  options?: {
    scoreProfile?: StudentScoreProfile | null;
    userWeights?: Record<string, number>;
  },
): { analysis: McdmDecisionAnalysis; effectiveScore: EffectiveScoreResult | null } {
  const rawScore = options?.scoreProfile?.rawScore;
  const effectiveScore =
    typeof rawScore === "number" && Number.isFinite(rawScore) && rawScore >= 10 && rawScore <= 30
      ? computeEffectiveAdmissionScore(
          rawScore,
          options?.scoreProfile?.area ?? "KV3",
          options?.scoreProfile?.object ?? "NONE",
        )
      : null;

  const alternatives: McdmAlternativeInput[] = schools.map((s) => {
    let cutoffMetric: number | null = null;
    let cutoffDisplay = "Chưa có điểm chuẩn";
    if (s.thptCutoffMin !== null && s.thptCutoffMax !== null) {
      const mid = (s.thptCutoffMin + s.thptCutoffMax) / 2;
      if (effectiveScore) {
        // Tính tỷ lệ khoảng điểm của trường nằm trong tầm với của điểm thí sinh qua Student-t CDF
        const spanSigma = Math.max(0.75, (s.thptCutoffMax - s.thptCutoffMin) / 2.6);
        const prob = studentTCdf((effectiveScore.effectiveScore - mid) / spanSigma, 5);
        cutoffMetric = round2(prob * 100);
        cutoffDisplay = `${Math.round(prob * 100)}% tầm điểm (${s.thptCutoffMin.toFixed(1)}–${s.thptCutoffMax.toFixed(1)})`;
      } else {
        cutoffMetric = round2(Math.max(0, Math.min(100, ((30 - mid) / 15) * 100)));
        cutoffDisplay = `${s.thptCutoffMin.toFixed(2)} – ${s.thptCutoffMax.toFixed(2)}`;
      }
    }

    return {
      id: s.id,
      label: s.shortName || s.name,
      subtitle: `${s.code} · ${s.city}`,
      values: {
        tuition: s.tuitionAvgMillion !== null && s.tuitionAvgMillion > 0 ? s.tuitionAvgMillion : null,
        cutoff_access: cutoffMetric,
        breadth: s.majorCount > 0 ? s.majorCount : s.programCount > 0 ? s.programCount : null,
        methods: s.admissionMethodTags.length > 0 ? s.admissionMethodTags.length : null,
        campuses: s.campuses.length > 0 ? s.campuses.length : 1,
      },
      displayValues: {
        tuition: s.tuitionAvgMillion ? `${s.tuitionAvgMillion} tr/năm` : "Chưa có dữ liệu",
        cutoff_access: cutoffDisplay,
        breadth: `${s.majorCount || s.programCount} ngành`,
        methods: s.admissionMethodTags.length > 0 ? `${s.admissionMethodTags.length} PT` : "Chưa cập nhật",
        campuses: `${Math.max(1, s.campuses.length)} cơ sở`,
      },
    };
  });

  const analysis = evaluateMcdmComparison({
    alternatives,
    criteria: SCHOOL_COMPARE_CRITERIA,
    userWeights: options?.userWeights,
  });

  return { analysis, effectiveScore };
}

export const MAJOR_COMPARE_CRITERIA: readonly McdmCriterionDefinition[] = [
  {
    id: "tuition_course",
    label: "Tổng học phí TB ước tính toàn khóa",
    shortLabel: "Chi phí toàn khóa",
    direction: "cost",
    unit: "triệu",
    domainMin: 40,
    domainMax: 450,
    defaultUserWeight: 3.5,
    description: "Học phí TB/năm × Thời gian đào tạo trung bình (càng tiết kiệm càng lợi thế).",
  },
  {
    id: "school_breadth",
    label: "Độ rộng mạng lưới trường đào tạo",
    shortLabel: "Số trường mở ngành",
    direction: "benefit",
    unit: "trường",
    domainMin: 1,
    domainMax: 150,
    defaultUserWeight: 3,
    description: "Nhiều trường mở ngành giúp thí sinh có nhiều phân khúc điểm chuẩn & khu vực để đặt nguyện vọng.",
  },
  {
    id: "combo_diversity",
    label: "Độ linh hoạt tổ hợp xét tuyển",
    shortLabel: "Tổ hợp phổ biến",
    direction: "benefit",
    unit: "tổ hợp",
    domainMin: 1,
    domainMax: 5,
    defaultUserWeight: 2,
    description: "Số lượng tổ hợp môn phổ biến mở cửa vào ngành.",
  },
  {
    id: "duration",
    label: "Thời gian đào tạo chuẩn",
    shortLabel: "Thời gian học",
    direction: "cost",
    unit: "năm",
    domainMin: 3,
    domainMax: 6,
    defaultUserWeight: 1.5,
    description: "Thời gian ra trường sớm hơn giúp rút ngắn chi phí cơ hội (có thể giảm trọng số về 0 nếu học Y/Kiến trúc).",
  },
  {
    id: "data_completeness",
    label: "Mức độ minh bạch & đầy đủ dữ liệu",
    shortLabel: "Độ đầy đủ dữ liệu",
    direction: "benefit",
    unit: "%",
    domainMin: 0,
    domainMax: 100,
    defaultUserWeight: 1,
    description: "Tỷ lệ tiêu chí đã có số liệu xác minh trên hệ thống.",
  },
  {
    id: "riasec",
    label: "Mức phù hợp trắc nghiệm Holland RIASEC",
    shortLabel: "Hợp sở thích",
    direction: "benefit",
    unit: "%",
    domainMin: 0,
    domainMax: 100,
    defaultUserWeight: 4,
    description: "Độ tương hợp sở thích cá nhân theo hồ sơ RIASEC.",
  },
];

export const MAJOR_COMPARE_PRESETS: readonly ComparisonPresetConfig[] = [
  {
    id: "balanced",
    label: "Cân bằng Entropy",
    description: "Cân đối chi phí toàn khóa, độ rộng trường đào tạo và sở thích.",
    weights: { tuition_course: 3.5, school_breadth: 3, combo_diversity: 2, duration: 1.5, data_completeness: 1, riasec: 4 },
  },
  {
    id: "budget-first",
    label: "Tối ưu chi phí & ra trường nhanh",
    description: "Ưu tiên tổng học phí thấp và thời gian đào tạo gọn.",
    weights: { tuition_course: 5, school_breadth: 2.5, combo_diversity: 2, duration: 3.5, data_completeness: 1, riasec: 2 },
  },
  {
    id: "passion-first",
    label: "Ưu tiên Sở thích & Nhiều trường chọn",
    description: "Bỏ qua chênh lệch năm học, tập trung độ hợp sở thích và số lượng trường mở ngành.",
    weights: { tuition_course: 2, school_breadth: 4, combo_diversity: 2.5, duration: 0, data_completeness: 1, riasec: 5 },
  },
];

/** Chạy thuật toán MCDM TOPSIS + Entropy + Pareto cho Tab So sánh Ngành đào tạo. */
export function evaluateMajorsMcdm(
  report: MajorComparisonReport,
  options?: {
    riasec?: Pick<RiasecResult, "percents" | "code" | "isFlatProfile" | "status"> | null;
    userWeights?: Record<string, number>;
  },
): McdmDecisionAnalysis {
  const validRiasec =
    options?.riasec && !options.riasec.isFlatProfile && options.riasec.status !== "INVALID_PROFILE"
      ? options.riasec
      : null;

  const totalTuitionRow = report.rows.find((r) => r.config.code === "tuition_total_course_estimate");
  const annualTuitionRow = report.rows.find((r) => r.config.code === "tuition_annual_reference");
  const durationRow = report.rows.find((r) => r.config.code === "training_duration_years");
  const combosRow = report.rows.find((r) => r.config.code === "admission_common_combos");

  const alternatives: McdmAlternativeInput[] = report.majors.map((m, idx) => {
    const totalCell = totalTuitionRow?.cells[idx];
    const annualCell = annualTuitionRow?.cells[idx];
    const durationCell = durationRow?.cells[idx];
    const combosCell = combosRow?.cells[idx];

    const totalMillion =
      totalCell && totalCell.evaluation !== "missing" && typeof totalCell.numericMin === "number"
        ? round2(totalCell.numericMin / 1_000_000)
        : annualCell && annualCell.evaluation !== "missing" && typeof annualCell.numericMin === "number"
          ? round2((annualCell.numericMin / 1_000_000) * 4)
          : null;

    const avgDuration =
      durationCell && durationCell.evaluation !== "missing" && typeof durationCell.numericMin === "number"
        ? round2(((durationCell.numericMin ?? 4) + (durationCell.numericMax ?? durationCell.numericMin ?? 4)) / 2)
        : null;

    const comboCount =
      combosCell && combosCell.evaluation !== "missing" ? (combosCell.listItems?.length ?? 0) : null;

    const riasecPct = validRiasec ? matchMajor(validRiasec, { riasec: m.riasec }) : null;

    return {
      id: m.id,
      label: m.name,
      subtitle: m.code ? `Mã ${m.code} · ${m.groupName}` : m.groupName,
      values: {
        tuition_course: totalMillion,
        school_breadth: m.trainingSchoolCount > 0 ? m.trainingSchoolCount : null,
        combo_diversity: comboCount && comboCount > 0 ? comboCount : null,
        duration: avgDuration,
        data_completeness: m.dataCompletenessPercent,
        riasec: riasecPct,
      },
      displayValues: {
        tuition_course: totalMillion !== null ? `~${Math.round(totalMillion)} tr/khóa` : "Chưa có dữ liệu",
        school_breadth: m.trainingSchoolCount > 0 ? `${m.trainingSchoolCount} trường` : "Chưa có dữ liệu",
        combo_diversity: comboCount && comboCount > 0 ? `${comboCount} tổ hợp` : "Chưa có dữ liệu",
        duration: avgDuration !== null ? `${avgDuration} năm` : "Chưa có dữ liệu",
        data_completeness: `${m.dataCompletenessPercent}%`,
        riasec: riasecPct !== null ? `${riasecPct}%` : "Chưa làm trắc nghiệm",
      },
    };
  });

  const activeCriteriaDefs = MAJOR_COMPARE_CRITERIA.filter((c) => c.id !== "riasec" || validRiasec !== null);

  return evaluateMcdmComparison({
    alternatives,
    criteria: activeCriteriaDefs,
    userWeights: options?.userWeights,
  });
}
