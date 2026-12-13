/**
 * SERVICE LAYER — Đối chiếu kết quả Trắc nghiệm Holland RIASEC trực tiếp trên các trang So sánh
 * (So sánh Ngành, So sánh Trường, So sánh Chương trình) dựa trên toàn bộ 923 nghề O*NET 31.0
 * và liên kết ngành–nghề đã kiểm chứng.
 */
import { RIASEC_INFO, RIASEC_ORDER } from "@/domain/riasec";
import type { Major, Program, RiasecResult, RiasecType, School } from "@/domain/types";
import type {
  MajorOccupationMappingRecord,
  MiniIpFitTier,
  OnetOccupationRecord,
} from "@/domain/onet-riasec";
import type { MajorComparisonHighlight } from "@/domain/major-comparison";
import type { ComparisonSummaryFact } from "@/domain/school-comparison";
import { isCollegeInstitution } from "@/lib/school-compare-utils";
import { classifyMiniIpFit, computePearsonCorrelation, toRiasecVector } from "./onet-pearson.engine";
import { extractSixScoreVector, matchMajor } from "./riasec.service";

export interface MajorQuizFitEvaluation {
  majorId: string;
  majorName: string;
  fitTier: MiniIpFitTier;
  fitLabelVi: string;
  /** Hệ số tương quan cao nhất trong nhóm nghề trực tiếp (`direct`), hoặc `null` nếu không có. */
  topDirectCorrelation: number | null;
  /** Hệ số tương quan cao nhất tính trên mọi nghề liên kết đã xác minh. */
  topCorrelation: number | null;
  /** Điểm dùng để xếp hạng mức phù hợp giữa các ngành đang so sánh. */
  effectiveCorrelation: number | null;
  topOccupationTitle: string | null;
  riasecMatchPercent: number;
}

export interface SchoolQuizFitEvaluation {
  schoolId: string;
  schoolShortName: string;
  isCollege: boolean;
  bestMajorCount: number;
  goodMajorCount: number;
  okayMajorCount: number;
  topCorrelation: number | null;
  topMatchedMajors: string[];
}

const FIT_TIER_DISPLAY_VI: Record<MiniIpFitTier, string> = {
  BEST: "Rất phù hợp",
  GOOD: "Phù hợp cao",
  OKAY: "Phù hợp",
  NO_MATCH: "Dưới ngưỡng gợi ý",
  INVALID_PROFILE: "Chưa đủ phân hóa",
};

const FIT_TIER_PRIORITY: Record<MiniIpFitTier, number> = {
  BEST: 4,
  GOOD: 3,
  OKAY: 2,
  NO_MATCH: 1,
  INVALID_PROFILE: 0,
};

/** Mã hóa 6 điểm RIASEC từ `RiasecResult` thành chuỗi ngắn `R,I,A,S,E,C` truyền qua query URL. */
export function serializeRiasecScoresParam(result: RiasecResult | null | undefined): string | null {
  if (!result || result.status === "INVALID_PROFILE" || result.isFlatProfile) return null;
  const { scores } = extractSixScoreVector(result);
  const vals = RIASEC_ORDER.map((k) => scores[k]);
  if (vals.some((v) => typeof v !== "number" || !Number.isFinite(v))) return null;
  if (computePearsonCorrelation(vals, [1, 2, 3, 4, 5, 6]) === null) return null;
  return vals.map((v) => Math.round(v * 100) / 100).join(",");
}

/** Giải mã và kiểm định chuỗi `R,I,A,S,E,C` hoặc đối tượng 6 điểm RIASEC từ request. */
export function parseRiasecScoresInput(raw: unknown): Record<RiasecType, number> | null {
  if (!raw) return null;

  let vec: number[] | null = null;
  if (typeof raw === "string") {
    const parts = raw.split(",").map((s) => Number(s.trim()));
    if (parts.length === 6 && parts.every((n) => Number.isFinite(n) && n >= 0 && n <= 100)) {
      vec = parts;
    }
  } else if (typeof raw === "object" && !Array.isArray(raw)) {
    const rec = raw as Record<string, unknown>;
    const parts = RIASEC_ORDER.map((k) => Number(rec[k]));
    if (parts.every((n) => Number.isFinite(n) && n >= 0 && n <= 100)) {
      vec = parts;
    }
  }

  if (!vec) return null;
  // Loại bỏ hồ sơ phẳng (phương sai = 0)
  if (computePearsonCorrelation(vec, [1, 2, 3, 4, 5, 6]) === null) return null;

  return {
    R: vec[0],
    I: vec[1],
    A: vec[2],
    S: vec[3],
    E: vec[4],
    C: vec[5],
  };
}

export function topThreeRiasecCode(scores: Record<RiasecType, number>): [RiasecType, RiasecType, RiasecType] {
  const ranked = [...RIASEC_ORDER].sort(
    (a, b) => scores[b] - scores[a] || RIASEC_ORDER.indexOf(a) - RIASEC_ORDER.indexOf(b),
  );
  return [ranked[0], ranked[1], ranked[2]];
}

/**
 * Đánh giá độ phù hợp thực tế của từng ngành đang so sánh với hồ sơ 6 điểm Holland của học sinh
 * trên toàn bộ tập nghề O*NET 31.0 và liên kết ngành–nghề đã xác minh.
 */
export function evaluateComparedMajorsQuizFit(params: {
  majors: readonly Major[];
  userScores: Record<RiasecType, number>;
  occupations: readonly OnetOccupationRecord[];
  mappings: readonly MajorOccupationMappingRecord[];
}): MajorQuizFitEvaluation[] {
  const { majors, userScores, occupations, mappings } = params;
  const userVec = toRiasecVector(userScores);
  const maxUser = Math.max(40, ...userVec);
  const pseudoResult = {
    percents: Object.fromEntries(
      RIASEC_ORDER.map((k) => [k, Math.round((userScores[k] / maxUser) * 100)]),
    ) as Record<RiasecType, number>,
    code: topThreeRiasecCode(userScores),
    isFlatProfile: false,
  };

  // Tính Pearson r một lần cho các nghề O*NET được tham chiếu bởi các ngành đang so sánh
  const targetMajorIds = new Set(majors.map((m) => m.id));
  const relevantLinks = mappings.filter(
    (l) => l.verificationStatus === "verified" && targetMajorIds.has(l.majorId),
  );
  const occByCode = new Map(occupations.map((o) => [o.code, o]));
  const corrByOcc = new Map<string, number>();

  for (const link of relevantLinks) {
    if (corrByOcc.has(link.onetSocCode)) continue;
    const occ = occByCode.get(link.onetSocCode);
    if (!occ) continue;
    const r = computePearsonCorrelation(userVec, toRiasecVector(occ.scores));
    if (r !== null) corrByOcc.set(occ.code, r);
  }

  return majors.map((major) => {
    const links = relevantLinks.filter((l) => l.majorId === major.id);
    let topDirect: { corr: number; title: string } | null = null;
    let topAny: { corr: number; title: string } | null = null;

    for (const link of links) {
      const r = corrByOcc.get(link.onetSocCode);
      const occ = occByCode.get(link.onetSocCode);
      if (r === undefined || !occ) continue;
      const title = occ.titleVi?.trim() || occ.titleEn;
      if (!topAny || r > topAny.corr) {
        topAny = { corr: r, title };
      }
      if (link.relationType === "direct" && (!topDirect || r > topDirect.corr)) {
        topDirect = { corr: r, title };
      }
    }

    const effective = topDirect ?? topAny;
    const fitTier = effective ? classifyMiniIpFit(effective.corr) : "NO_MATCH";
    const riasecMatchPercent = matchMajor(pseudoResult, major);

    return {
      majorId: major.id,
      majorName: major.name,
      fitTier,
      fitLabelVi: FIT_TIER_DISPLAY_VI[fitTier],
      topDirectCorrelation: topDirect ? topDirect.corr : null,
      topCorrelation: topAny ? topAny.corr : null,
      effectiveCorrelation: effective ? effective.corr : null,
      topOccupationTitle: effective ? effective.title : null,
      riasecMatchPercent,
    };
  });
}

/** Tạo thẻ Highlight tổng hợp kết quả phù hợp nhất trên trang So sánh ngành (giữ nguyên giao diện thẻ có sẵn). */
export function buildMajorQuizFitHighlight(
  userScores: Record<RiasecType, number>,
  evaluations: readonly MajorQuizFitEvaluation[],
): MajorComparisonHighlight | null {
  if (evaluations.length < 2) return null;

  const userCode = topThreeRiasecCode(userScores);
  const codeLabel = userCode.map((c) => `${c} (${RIASEC_INFO[c].label})`).join(" – ");

  const sorted = [...evaluations].sort(
    (a, b) =>
      FIT_TIER_PRIORITY[b.fitTier] - FIT_TIER_PRIORITY[a.fitTier] ||
      (b.effectiveCorrelation ?? -2) - (a.effectiveCorrelation ?? -2) ||
      b.riasecMatchPercent - a.riasecMatchPercent,
  );

  const best = sorted[0];
  const second = sorted[1];
  const isCloseTie =
    best &&
    second &&
    best.fitTier === second.fitTier &&
    Math.abs((best.effectiveCorrelation ?? 0) - (second.effectiveCorrelation ?? 0)) < 0.025;

  const perMajorDetails = evaluations
    .map((ev) => {
      const rStr = ev.effectiveCorrelation !== null ? `r = ${ev.effectiveCorrelation.toFixed(2)}` : `khớp nhãn ${ev.riasecMatchPercent}%`;
      const careerNote = ev.topOccupationTitle ? `, gắn với nghề ${ev.topOccupationTitle}` : "";
      return `${ev.majorName}: ${ev.fitLabelVi} (${rStr}${careerNote})`;
    })
    .join(" · ");

  if (best.fitTier === "NO_MATCH" || best.fitTier === "INVALID_PROFILE") {
    return {
      key: "quiz_best_fit",
      title: `Đối chiếu trắc nghiệm Holland (${userCode.join("")})`,
      headline: `Gần hơn cả: ${best.majorName} (nhưng chưa đạt ngưỡng O*NET)`,
      detail: `Hồ sơ nổi trội của bạn là ${codeLabel}. Cả ${evaluations.length} ngành đang chọn đều có hệ số tương quan dưới ngưỡng gợi ý chuẩn 0.426 (${perMajorDetails}). Bạn có thể cân nhắc thêm các ngành thuộc nhóm sở thích mạnh nhất của mình.`,
      tone: "amber",
      status: "verified",
    };
  }

  return {
    key: "quiz_best_fit",
    title: `Đối chiếu trắc nghiệm Holland (${userCode.join("")})`,
    headline: isCloseTie
      ? `Tương đồng ngang sức: ${best.majorName} & ${second.majorName} (${best.fitLabelVi})`
      : `Phù hợp nhất với bạn: ${best.majorName} (${best.fitLabelVi})`,
    detail: `Dựa trên hồ sơ sở thích ${codeLabel} đối chiếu toàn bộ nghề O*NET 31.0: ${perMajorDetails}.`,
    tone: "emerald",
    status: "verified",
  };
}

/**
 * Đánh giá các trường đang so sánh trên `/so-sanh?tab=truong` xem trường nào đào tạo nhiều ngành
 * khớp nhất với kết quả trắc nghiệm Holland và bậc học của học sinh.
 */
export function evaluateComparedSchoolsQuizFit(params: {
  schools: readonly School[];
  programsBySchool: ReadonlyMap<string, readonly Program[]>;
  allMajors: readonly Major[];
  userScores: Record<RiasecType, number>;
  occupations: readonly OnetOccupationRecord[];
  mappings: readonly MajorOccupationMappingRecord[];
}): { evaluations: SchoolQuizFitEvaluation[]; highlight: ComparisonSummaryFact | null } {
  const { schools, programsBySchool, allMajors, userScores, occupations, mappings } = params;
  if (schools.length < 2) return { evaluations: [], highlight: null };

  const majorIdsInSchools = new Set<string>();
  for (const s of schools) {
    for (const p of programsBySchool.get(s.id) ?? []) {
      if (!p.hidden && p.majorId) majorIdsInSchools.add(p.majorId);
    }
  }

  const relevantMajors = allMajors.filter((m) => !m.hidden && majorIdsInSchools.has(m.id));
  const majorEvals = evaluateComparedMajorsQuizFit({
    majors: relevantMajors,
    userScores,
    occupations,
    mappings,
  });
  const evalByMajor = new Map(majorEvals.map((e) => [e.majorId, e]));

  const evaluations: SchoolQuizFitEvaluation[] = schools.map((school) => {
    const progs = (programsBySchool.get(school.id) ?? []).filter((p) => !p.hidden);
    const progCountByMajor = new Map<string, number>();
    for (const p of progs) {
      progCountByMajor.set(p.majorId, (progCountByMajor.get(p.majorId) ?? 0) + 1);
    }
    const schoolMajorIds = [...progCountByMajor.keys()];
    const matched = schoolMajorIds
      .map((id) => evalByMajor.get(id))
      .filter((e): e is MajorQuizFitEvaluation => Boolean(e) && !/\bthí sinh\b/i.test(e!.majorName))
      .sort(
        (a, b) =>
          FIT_TIER_PRIORITY[b.fitTier] - FIT_TIER_PRIORITY[a.fitTier] ||
          Math.round((b.effectiveCorrelation ?? -2) * 20) - Math.round((a.effectiveCorrelation ?? -2) * 20) ||
          (progCountByMajor.get(b.majorId) ?? 0) - (progCountByMajor.get(a.majorId) ?? 0) ||
          (b.effectiveCorrelation ?? -2) - (a.effectiveCorrelation ?? -2) ||
          a.majorId.localeCompare(b.majorId),
      );

    const bestMajorCount = matched.filter((m) => m.fitTier === "BEST").length;
    const goodMajorCount = matched.filter((m) => m.fitTier === "GOOD").length;
    const okayMajorCount = matched.filter((m) => m.fitTier === "OKAY").length;
    const qualifying = matched.filter((m) => m.fitTier === "BEST" || m.fitTier === "GOOD" || m.fitTier === "OKAY");

    return {
      schoolId: school.id,
      schoolShortName: school.shortName || school.name,
      isCollege: isCollegeInstitution(school),
      bestMajorCount,
      goodMajorCount,
      okayMajorCount,
      topCorrelation: matched[0]?.effectiveCorrelation ?? null,
      topMatchedMajors: qualifying.slice(0, 3).map((m) => m.majorName),
    };
  });

  const sorted = [...evaluations].sort(
    (a, b) =>
      b.bestMajorCount + b.goodMajorCount - (a.bestMajorCount + a.goodMajorCount) ||
      b.bestMajorCount - a.bestMajorCount ||
      (b.topCorrelation ?? -2) - (a.topCorrelation ?? -2),
  );

  const winner = sorted[0];
  const userCode = topThreeRiasecCode(userScores).join("");
  const totalStrongWinner = winner.bestMajorCount + winner.goodMajorCount + winner.okayMajorCount;
  if (totalStrongWinner === 0) {
    return { evaluations, highlight: null };
  }

  const summaryParts = evaluations.map((ev) => {
    const strongCount = ev.bestMajorCount + ev.goodMajorCount;
    const totalFit = strongCount + ev.okayMajorCount;
    const sample = ev.topMatchedMajors.length > 0 ? ` (tiêu biểu: ${ev.topMatchedMajors.slice(0, 2).join(", ")})` : "";
    const tierTag = ev.isCollege ? "Hệ Cao đẳng" : "Hệ Đại học";
    return `${ev.schoolShortName} [${tierTag}]: ${totalFit} ngành hợp sở thích${strongCount > 0 ? `, gồm ${strongCount} ngành mức Rất phù hợp/Phù hợp cao` : ""}${sample}`;
  });

  const runnerUp = sorted[1];
  const tiedCount =
    runnerUp &&
    winner.bestMajorCount + winner.goodMajorCount === runnerUp.bestMajorCount + runnerUp.goodMajorCount &&
    winner.okayMajorCount === runnerUp.okayMajorCount;

  const highlight: ComparisonSummaryFact = {
    key: "quiz_best_fit",
    title: `Độ phủ ngành hợp trắc nghiệm (${userCode})`,
    headline: tiedCount
      ? `${winner.schoolShortName} & ${runnerUp.schoolShortName} có số ngành phù hợp tương đương`
      : `${winner.schoolShortName} có nhiều ngành khớp hồ sơ của bạn nhất`,
    detail: summaryParts.join(" · ") + ".",
    tone: "emerald",
    schoolId: tiedCount ? undefined : winner.schoolId,
    status: "verified",
  };

  return { evaluations, highlight };
}
