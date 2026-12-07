/**
 * SERVICE LAYER — Holland RIASEC Scoring Engine (Backend-Authoritative)
 *
 * Quy chuẩn O*NET Interest Profiler Short Form (60 câu, 10 câu/nhóm, thang 0–4 -> mỗi nhóm 0–40):
 * - Chỉ chấm điểm khi có ĐÚNG 60 câu trả lời hợp lệ thuộc bộ câu hỏi hiện hành.
 * - Không tự động thay câu bỏ trống bằng 0.
 * - Không dùng trọng số nhóm, không dùng AI hay random.
 * - Xác định chính xác hồ sơ không hợp lệ (chọn cùng 1 đáp án cho 60 câu hoặc 6 nhóm điểm bằng nhau).
 * - Tương thích ngược đọc lịch sử kết quả 30 câu / 60 câu đã lưu (không ghi đè, không trộn thang điểm).
 */
import type { RiasecResult, RiasecType } from "../domain/types";
import type { AssessmentInvalidReason, AssessmentProfileStatus } from "../domain/onet-riasec";
import { RIASEC_ORDER } from "../domain/riasec";
import {
  ONET_DATA_VERSION,
  RIASEC_ASSESSMENT_VERSION,
  RIASEC_MINI_IP_MAX_GROUP_SCORE,
  RIASEC_MINI_IP_QUESTION_COUNT,
  RIASEC_QUESTION_BY_ID,
  RIASEC_QUESTIONS,
  RIASEC_SCORING_VERSION,
  VN_MAJOR_MAPPING_VERSION,
} from "../domain/riasec-questions";

export { matchMajor } from "../domain/riasec";

export const RIASEC_TYPES = RIASEC_ORDER;
export type QuizAnswers = Record<string, number>;

export interface AnswerValidationError {
  ok: false;
  code:
    | "INVALID_FORMAT"
    | "DUPLICATE_QUESTION"
    | "UNKNOWN_QUESTION"
    | "OUT_OF_RANGE"
    | "INCOMPLETE_ANSWERS";
  message: string;
  missingQuestionIds?: string[];
  invalidQuestionIds?: string[];
}

export interface AnswerValidationSuccess {
  ok: true;
  answers: QuizAnswers;
}

export type AnswerValidationResult = AnswerValidationSuccess | AnswerValidationError;

type InterestProfile = Pick<RiasecResult, "percents" | "code">;

const isRecord = (value: unknown): value is Record<string, unknown> =>
  value !== null && typeof value === "object" && !Array.isArray(value);

/** Thứ tự sắp xếp giảm dần theo điểm, đồng điểm giữ thứ tự RIASEC chuẩn cố định (R, I, A, S, E, C). */
export function rankRiasecScores(scores: Record<RiasecType, number>): RiasecType[] {
  return [...RIASEC_ORDER].sort((a, b) => scores[b] - scores[a] || RIASEC_ORDER.indexOf(a) - RIASEC_ORDER.indexOf(b));
}

/** Chuyển đổi tường minh dữ liệu thang 1–5 (nếu có từ hệ thống cũ) sang thang chuẩn 0–4 của Mini-IP. */
export function convertScale1To5To0To4(rawAnswers: Record<string, number>): QuizAnswers | null {
  const converted: QuizAnswers = {};
  for (const [id, value] of Object.entries(rawAnswers)) {
    if (!Number.isInteger(value) || value < 1 || value > 5) return null;
    converted[id] = value - 1;
  }
  return converted;
}

/**
 * Xác thực chặt chẽ dữ liệu câu trả lời gửi lên backend.
 * Chấp nhận map `{ [questionId]: 0..4 }` hoặc mảng `Array<{ questionId, value }>` (bắt trùng ID).
 */
export function validateMiniIpAnswers(raw: unknown): AnswerValidationResult {
  const answers: QuizAnswers = {};
  const unknownIds: string[] = [];
  const invalidValueIds: string[] = [];
  const duplicateIds: string[] = [];

  if (Array.isArray(raw)) {
    for (const entry of raw) {
      if (!isRecord(entry) || typeof entry.questionId !== "string") {
        return {
          ok: false,
          code: "INVALID_FORMAT",
          message: "Định dạng danh sách câu trả lời không hợp lệ.",
        };
      }
      const id = entry.questionId.trim();
      if (!RIASEC_QUESTION_BY_ID.has(id)) {
        unknownIds.push(id);
        continue;
      }
      if (id in answers) {
        duplicateIds.push(id);
        continue;
      }
      const value = entry.value;
      if (typeof value !== "number" || !Number.isInteger(value) || value < 0 || value > 4) {
        invalidValueIds.push(id);
        continue;
      }
      answers[id] = value;
    }
  } else if (isRecord(raw)) {
    for (const [rawKey, value] of Object.entries(raw)) {
      const id = rawKey.trim();
      if (!RIASEC_QUESTION_BY_ID.has(id)) {
        unknownIds.push(id);
        continue;
      }
      if (id in answers) {
        duplicateIds.push(id);
        continue;
      }
      if (typeof value !== "number" || !Number.isInteger(value) || value < 0 || value > 4) {
        invalidValueIds.push(id);
        continue;
      }
      answers[id] = value;
    }
  } else {
    return {
      ok: false,
      code: "INVALID_FORMAT",
      message: "Dữ liệu câu trả lời phải là đối tượng hoặc danh sách hợp lệ.",
    };
  }

  if (duplicateIds.length > 0) {
    return {
      ok: false,
      code: "DUPLICATE_QUESTION",
      message: `Phát hiện câu hỏi bị trùng lặp (${duplicateIds.join(", ")}).`,
      invalidQuestionIds: duplicateIds,
    };
  }

  if (unknownIds.length > 0) {
    return {
      ok: false,
      code: "UNKNOWN_QUESTION",
      message: `Phát hiện mã câu hỏi không thuộc bộ Holland 60 câu (${unknownIds.slice(0, 5).join(", ")}).`,
      invalidQuestionIds: unknownIds,
    };
  }

  if (invalidValueIds.length > 0) {
    return {
      ok: false,
      code: "OUT_OF_RANGE",
      message: "Giá trị lựa chọn phải là số nguyên từ 0 đến 4.",
      invalidQuestionIds: invalidValueIds,
    };
  }

  const missingQuestionIds = RIASEC_QUESTIONS.filter((q) => !(q.id in answers)).map((q) => q.id);
  if (missingQuestionIds.length > 0) {
    return {
      ok: false,
      code: "INCOMPLETE_ANSWERS",
      message: `Bạn cần hoàn thành đủ ${RIASEC_MINI_IP_QUESTION_COUNT} câu hỏi trước khi nộp bài (còn thiếu ${missingQuestionIds.length} câu).`,
      missingQuestionIds,
    };
  }

  return { ok: true, answers };
}

/** Phân tích xếp hạng, nhóm đồng điểm và tính hợp lệ (theo O*NET Career Returns 2025). */
export function describeScoreProfile(
  scores: Record<RiasecType, number>,
  maxScore: number,
  allSameAnswer = false,
) {
  const values = RIASEC_ORDER.map((type) => scores[type]);
  const mean = values.reduce((sum, value) => sum + value, 0) / values.length;
  const variance = values.reduce((sum, value) => sum + (value - mean) ** 2, 0) / values.length;
  const differentiation = Math.round(Math.sqrt(variance) * 100) / 100;
  const minVal = Math.min(...values);
  const maxVal = Math.max(...values);
  const equalAllSix = maxVal - minVal === 0;

  const ranking = rankRiasecScores(scores);
  const code = ranking.slice(0, 3) as [RiasecType, RiasecType, RiasecType];

  // Gom các nhóm có điểm bằng nhau tuyệt đối (hiển thị minh bạch, không thiên vị nhóm nào)
  const byScore = new Map<number, RiasecType[]>();
  for (const type of ranking) {
    const val = scores[type];
    const group = byScore.get(val);
    if (group) group.push(type);
    else byScore.set(val, [type]);
  }
  const tiedGroups = [...byScore.values()].filter((group) => group.length > 1);
  const tiedDimensions = ranking.filter((type) => scores[type] === scores[ranking[0]]);

  let status: AssessmentProfileStatus = "VALID";
  let invalidReason: AssessmentInvalidReason | null = null;
  if (allSameAnswer) {
    status = "INVALID_PROFILE";
    invalidReason = "ALL_SAME_ANSWERS";
  } else if (equalAllSix) {
    status = "INVALID_PROFILE";
    invalidReason = "FLAT_PROFILE";
  }

  // Ghi chú diễn giải khi điểm các nhóm rất gần nhau (chỉ mang tính giải thích, KHÔNG loại bỏ khỏi Pearson)
  const spreadThreshold = maxScore <= 20 ? 3 : maxScore <= 40 ? 6 : 15;
  const lowDifferentiationNote = status === "VALID" && maxVal - minVal <= spreadThreshold;

  return {
    ranking,
    code,
    differentiation,
    status,
    invalidReason,
    isFlatProfile: status === "INVALID_PROFILE",
    lowDifferentiationNote,
    tiedGroups,
    tiedDimensions,
  };
}

/** Chuyển kết quả hợp lệ hoặc legacy về chuẩn 6 điểm số (0–20 cho Mini-IP, 0–40 cho legacy 60 câu). */
export function extractSixScoreVector(
  result: Pick<RiasecResult, "scores" | "percents" | "maxScore" | "questionCount">,
): { scores: Record<RiasecType, number>; maxScore: number } {
  const inferredMax =
    result.maxScore === 20 || result.maxScore === 40
      ? result.maxScore
      : result.questionCount === 30
        ? 20
        : result.questionCount === 60
          ? 40
          : RIASEC_MINI_IP_MAX_GROUP_SCORE;

  if (result.scores) {
    const valid = RIASEC_ORDER.every(
      (type) =>
        typeof result.scores?.[type] === "number" &&
        Number.isFinite(result.scores[type]) &&
        result.scores[type] >= 0 &&
        result.scores[type] <= inferredMax,
    );
    if (valid) {
      return {
        scores: Object.fromEntries(RIASEC_ORDER.map((type) => [type, result.scores![type]])) as Record<RiasecType, number>,
        maxScore: inferredMax,
      };
    }
  }

  // Fallback từ percents (0–100) của bản ghi cũ -> giữ nguyên hình dạng vector tuyến tính
  const scores = Object.fromEntries(
    RIASEC_ORDER.map((type) => {
      const pct = result.percents[type];
      const scaled = Math.round(((pct / 100) * inferredMax) * 100) / 100;
      return [type, scaled];
    }),
  ) as Record<RiasecType, number>;
  return { scores, maxScore: inferredMax };
}

export function sanitizeRiasec(value: unknown): InterestProfile | null {
  if (!isRecord(value)) return null;

  // Chấp nhận cả `scores` (0–20/0–40) lẫn `percents` (0–100)
  if (isRecord(value.percents)) {
    const percents = {} as Record<RiasecType, number>;
    for (const type of RIASEC_ORDER) {
      const score = value.percents[type];
      if (typeof score !== "number" || !Number.isFinite(score) || score < 0 || score > 100) return null;
      percents[type] = Math.round(score * 100) / 100;
    }
    const ranking = rankRiasecScores(percents);
    return { percents, code: ranking.slice(0, 3) as InterestProfile["code"] };
  }

  if (isRecord(value.scores)) {
    const rawMax = value.maxScore === 20 ? 20 : value.maxScore === 40 ? 40 : RIASEC_MINI_IP_MAX_GROUP_SCORE;
    const percents = {} as Record<RiasecType, number>;
    for (const type of RIASEC_ORDER) {
      const score = value.scores[type];
      if (typeof score !== "number" || !Number.isFinite(score) || score < 0 || score > rawMax) return null;
      percents[type] = Math.round(((score / rawMax) * 100) * 100) / 100;
    }
    const ranking = rankRiasecScores(percents);
    return { percents, code: ranking.slice(0, 3) as InterestProfile["code"] };
  }

  return null;
}

export function sanitizeRiasecResult(value: unknown): RiasecResult | null {
  const profile = sanitizeRiasec(value);
  if (
    !profile ||
    !isRecord(value) ||
    typeof value.completedAt !== "string" ||
    !Number.isFinite(Date.parse(value.completedAt))
  ) {
    return null;
  }
  const answered = value.answered;
  const count = value.questionCount ?? answered;
  if (
    typeof answered !== "number" ||
    !Number.isInteger(answered) ||
    answered < 6 ||
    answered > 300 ||
    count !== answered
  ) {
    return null;
  }

  const maxScore =
    value.maxScore === 20 || value.maxScore === 40
      ? value.maxScore
      : answered === 30
        ? 20
        : answered === 60
          ? 40
          : 20;

  let scores: Record<RiasecType, number>;
  if (isRecord(value.scores)) {
    const validScores = RIASEC_ORDER.every((type) => {
      const s = value.scores && (value.scores as Record<string, unknown>)[type];
      return typeof s === "number" && Number.isFinite(s) && s >= 0 && s <= maxScore;
    });
    if (validScores) {
      scores = Object.fromEntries(
        RIASEC_ORDER.map((type) => [type, Number((value.scores as Record<string, unknown>)[type])]),
      ) as Record<RiasecType, number>;
    } else {
      scores = Object.fromEntries(
        RIASEC_ORDER.map((type) => [type, Math.round(((profile.percents[type] / 100) * maxScore) * 100) / 100]),
      ) as Record<RiasecType, number>;
    }
  } else {
    scores = Object.fromEntries(
      RIASEC_ORDER.map((type) => [type, Math.round(((profile.percents[type] / 100) * maxScore) * 100) / 100]),
    ) as Record<RiasecType, number>;
  }

  const allSame = value.invalidReason === "ALL_SAME_ANSWERS";
  const desc = describeScoreProfile(scores, maxScore, allSame);
  const percents = Object.fromEntries(
    RIASEC_ORDER.map((type) => [type, Math.round(((scores[type] / maxScore) * 100) * 100) / 100]),
  ) as Record<RiasecType, number>;

  return {
    scores,
    maxScore,
    percents,
    ranking: desc.ranking,
    code: desc.code,
    differentiation: desc.differentiation,
    status: desc.status,
    invalidReason: desc.invalidReason,
    isFlatProfile: desc.isFlatProfile,
    lowDifferentiationNote: desc.lowDifferentiationNote,
    tiedGroups: desc.tiedGroups,
    tiedDimensions: desc.tiedDimensions,
    completedAt: new Date(value.completedAt).toISOString(),
    answered,
    questionCount: answered,
    assessmentVersion: typeof value.assessmentVersion === "string" ? value.assessmentVersion.slice(0, 100) : "legacy",
    scoringModelVersion: typeof value.scoringModelVersion === "string" ? value.scoringModelVersion.slice(0, 100) : "legacy",
    ...(typeof value.resultId === "string" && value.resultId.trim() ? { resultId: value.resultId.trim().slice(0, 100) } : {}),
    ...(typeof value.onetDataVersion === "string" ? { onetDataVersion: value.onetDataVersion.slice(0, 60) } : {}),
    ...(typeof value.mappingVersion === "string" ? { mappingVersion: value.mappingVersion.slice(0, 60) } : {}),
  };
}

/**
 * Chấm điểm chính thức O*NET Interest Profiler Short Form 60 câu (10 câu/nhóm × thang 0–4 -> điểm mỗi nhóm 0–40).
 * Trả về `null` nếu thiếu câu hỏi, chứa ID không hợp lệ hoặc điểm nằm ngoài [0, 4].
 */
export function scoreAnswers(rawAnswers: unknown, completedAt = new Date().toISOString()): RiasecResult | null {
  const checked = validateMiniIpAnswers(rawAnswers);
  if (!checked.ok) return null;
  const answers = checked.answers;

  const scores: Record<RiasecType, number> = { R: 0, I: 0, A: 0, S: 0, E: 0, C: 0 };
  const answerValues: number[] = [];

  for (const question of RIASEC_QUESTIONS) {
    const value = answers[question.id];
    scores[question.type] += value;
    answerValues.push(value);
  }

  const allSameAnswer = answerValues.every((v) => v === answerValues[0]);
  const desc = describeScoreProfile(scores, RIASEC_MINI_IP_MAX_GROUP_SCORE, allSameAnswer);

  // Quy đổi tuyến tính chính xác sang thang phần trăm 0–100% (mỗi nhóm tối đa 40 điểm -> * 2.5)
  const percents = Object.fromEntries(
    RIASEC_ORDER.map((type) => [
      type,
      Math.round(((scores[type] / RIASEC_MINI_IP_MAX_GROUP_SCORE) * 100) * 100) / 100,
    ]),
  ) as Record<RiasecType, number>;

  return {
    scores,
    maxScore: RIASEC_MINI_IP_MAX_GROUP_SCORE,
    percents,
    ranking: desc.ranking,
    code: desc.code,
    differentiation: desc.differentiation,
    status: desc.status,
    invalidReason: desc.invalidReason,
    isFlatProfile: desc.isFlatProfile,
    lowDifferentiationNote: desc.lowDifferentiationNote,
    tiedGroups: desc.tiedGroups,
    tiedDimensions: desc.tiedDimensions,
    completedAt,
    answered: RIASEC_QUESTIONS.length,
    questionCount: RIASEC_QUESTIONS.length,
    assessmentVersion: RIASEC_ASSESSMENT_VERSION,
    scoringModelVersion: RIASEC_SCORING_VERSION,
    onetDataVersion: ONET_DATA_VERSION,
    mappingVersion: VN_MAJOR_MAPPING_VERSION,
  };
}
