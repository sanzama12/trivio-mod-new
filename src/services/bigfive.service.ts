/**
 * SERVICE LAYER — IPIP-BFM-50 Reverse Scoring, ES->N Conversion, Min-Max Normalization & Balanced Interpretation
 *
 * Quy chuẩn chính thức IPIP (https://ipip.ori.org/newScoringInstructions.htm):
 * - Thang Likert 1–5 (1 = Hoàn toàn không đúng với tôi … 5 = Hoàn toàn đúng với tôi).
 * - Câu thuận (+): điểm = giá trị chọn.
 * - Câu nghịch (−): điểm = 6 − giá trị chọn.
 * - Mỗi nhóm gốc (E, A, C, ES, O) có đúng 10 câu -> tổng thô 10..50, trung điểm lý thuyết 30.
 * - Chuyển đổi Emotional Stability -> Neuroticism: N = 60 − ES (không đảo hai lần).
 * - Chuẩn hóa hiển thị 0–100 (Min-Max): (raw − 10) / 40 × 100 (không phải phân vị dân số).
 * - Hoạt động hoàn toàn nội bộ, không dùng AI, không dùng trọng số tùy ý.
 */
import {
  BIGFIVE_ASSESSMENT_VERSION,
  BIGFIVE_ITEM_COUNT,
  BIGFIVE_QUESTION_BY_ID,
  BIGFIVE_QUESTIONS,
  BIGFIVE_RAW_MAX,
  BIGFIVE_RAW_MIN,
  BIGFIVE_SCORING_VERSION,
  type IpipRawFactor,
  type ScoringDirection,
} from "../domain/bigfive-questions";
import {
  BIGFIVE_TRAIT_META,
  IPIP_RAW_ORDER,
  OCEAN_ORDER,
  type BigFiveRawScores,
  type BigFiveResult,
  type BigFiveResultRecord,
  type BigFiveTraitInterpretation,
  type BigFiveValiditySummary,
  type OceanNormalizedScores,
  type OceanRawScores,
  type OceanTrait,
} from "../domain/bigfive";

export type BigFiveAnswers = Record<string, number>;

export interface BigFiveValidationError {
  ok: false;
  code:
    | "INVALID_FORMAT"
    | "VERSION_MISMATCH"
    | "DUPLICATE_QUESTION"
    | "UNKNOWN_QUESTION"
    | "OUT_OF_RANGE"
    | "INCOMPLETE_ANSWERS";
  message: string;
  missingQuestionIds?: string[];
  invalidQuestionIds?: string[];
}

export interface BigFiveValidationSuccess {
  ok: true;
  answers: BigFiveAnswers;
}

export type BigFiveValidationResult = BigFiveValidationSuccess | BigFiveValidationError;

const isRecord = (v: unknown): v is Record<string, unknown> =>
  v !== null && typeof v === "object" && !Array.isArray(v);

/** Chấm điểm một câu đơn lẻ theo hướng '+' (thuận) hoặc '-' (nghịch: 6 − điểm chọn). */
export function scoreBigFiveItem(choice: number, direction: ScoringDirection): number {
  return direction === "+" ? choice : 6 - choice;
}

/** Chuyển đổi chính xác điểm thô Emotional Stability (10..50) sang Neuroticism (10..50): N = 60 − ES. */
export function convertEsToNeuroticism(esRaw: number): number {
  return 60 - esRaw;
}

/**
 * Chuẩn hóa Min-Max từ thang thô 10–50 sang thang hiển thị 0–100:
 *   normalized = (raw − 10) / 40 × 100
 * Phục vụ hiển thị giao diện, KHÔNG phải phân vị dân số hay % phù hợp nghề nghiệp.
 */
export function normalizeBigFiveScore(rawScore: number): number {
  const scaled = ((rawScore - BIGFIVE_RAW_MIN) / (BIGFIVE_RAW_MAX - BIGFIVE_RAW_MIN)) * 100;
  return Math.round(scaled * 100) / 100;
}

/** Xác thực chặt chẽ dữ liệu 50 câu trả lời IPIP-BFM-50 gửi lên backend. */
export function validateBigFiveAnswers(
  raw: unknown,
  assessmentVersion?: unknown,
): BigFiveValidationResult {
  if (
    assessmentVersion !== undefined &&
    assessmentVersion !== null &&
    (typeof assessmentVersion !== "string" || assessmentVersion.trim() !== BIGFIVE_ASSESSMENT_VERSION)
  ) {
    return {
      ok: false,
      code: "VERSION_MISMATCH",
      message: `Phiên bản bộ câu hỏi không khớp (${BIGFIVE_ASSESSMENT_VERSION}).`,
    };
  }

  const answers: BigFiveAnswers = {};
  const unknownIds: string[] = [];
  const invalidValueIds: string[] = [];
  const duplicateIds: string[] = [];

  if (Array.isArray(raw)) {
    for (const entry of raw) {
      if (!isRecord(entry) || typeof entry.questionId !== "string") {
        return {
          ok: false,
          code: "INVALID_FORMAT",
          message: "Định dạng danh sách câu trả lời Big Five không hợp lệ.",
        };
      }
      const id = entry.questionId.trim();
      if (!BIGFIVE_QUESTION_BY_ID.has(id)) {
        unknownIds.push(id);
        continue;
      }
      if (id in answers) {
        duplicateIds.push(id);
        continue;
      }
      const val = entry.value;
      if (typeof val !== "number" || !Number.isInteger(val) || val < 1 || val > 5) {
        invalidValueIds.push(id);
        continue;
      }
      answers[id] = val;
    }
  } else if (isRecord(raw)) {
    for (const [rawKey, val] of Object.entries(raw)) {
      const id = rawKey.trim();
      if (!BIGFIVE_QUESTION_BY_ID.has(id)) {
        unknownIds.push(id);
        continue;
      }
      if (id in answers) {
        duplicateIds.push(id);
        continue;
      }
      if (typeof val !== "number" || !Number.isInteger(val) || val < 1 || val > 5) {
        invalidValueIds.push(id);
        continue;
      }
      answers[id] = val;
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
      message: `Phát hiện câu hỏi bị trùng lặp (${duplicateIds.slice(0, 5).join(", ")}).`,
      invalidQuestionIds: duplicateIds,
    };
  }

  if (unknownIds.length > 0) {
    return {
      ok: false,
      code: "UNKNOWN_QUESTION",
      message: `Phát hiện mã câu hỏi không thuộc bộ IPIP-BFM-50 (${unknownIds.slice(0, 5).join(", ")}).`,
      invalidQuestionIds: unknownIds,
    };
  }

  if (invalidValueIds.length > 0) {
    return {
      ok: false,
      code: "OUT_OF_RANGE",
      message: "Giá trị lựa chọn phải là số nguyên từ 1 đến 5.",
      invalidQuestionIds: invalidValueIds,
    };
  }

  const missingQuestionIds = BIGFIVE_QUESTIONS.filter((q) => !(q.id in answers)).map((q) => q.id);
  if (missingQuestionIds.length > 0) {
    return {
      ok: false,
      code: "INCOMPLETE_ANSWERS",
      message: `Bạn cần hoàn thành đủ ${BIGFIVE_ITEM_COUNT} câu hỏi trước khi nộp bài (còn thiếu ${missingQuestionIds.length} câu).`,
      missingQuestionIds,
    };
  }

  return { ok: true, answers };
}

/**
 * Kiểm tra chỉ báo lặp lại lựa chọn theo IPIP Validity (https://ipip.ori.org/newValidity.htm).
 * Chỉ đưa ra lưu ý khuyến khích xem lại nếu chọn lặp quá nhiều; KHÔNG thay đổi điểm và KHÔNG kết luận gian lận.
 */
export function assessResponseConsistency(answers: BigFiveAnswers): BigFiveValiditySummary {
  const counts = new Map<number, number>();
  let total = 0;
  for (const q of BIGFIVE_QUESTIONS) {
    const val = answers[q.id];
    if (typeof val === "number") {
      counts.set(val, (counts.get(val) ?? 0) + 1);
      total += 1;
    }
  }

  let dominantOption: number | null = null;
  let dominantCount = 0;
  for (const [opt, count] of counts.entries()) {
    if (count > dominantCount) {
      dominantCount = count;
      dominantOption = opt;
    }
  }

  const maxOptionRatio = total > 0 ? Math.round((dominantCount / total) * 1000) / 1000 : 0;
  const allSameAnswer = total === BIGFIVE_ITEM_COUNT && dominantCount === BIGFIVE_ITEM_COUNT;
  const highRepetition = !allSameAnswer && total === BIGFIVE_ITEM_COUNT && maxOptionRatio >= 0.85;

  if (allSameAnswer) {
    return {
      status: "REVIEW_RECOMMENDED",
      allSameAnswer: true,
      dominantOption,
      dominantCount,
      maxOptionRatio,
      note: `Bạn đã chọn cùng một mức (${dominantOption}/5) cho toàn bộ 50 câu hỏi. Hệ thống vẫn chấm đúng theo khóa câu thuận và câu nghịch của IPIP-BFM-50, nhưng bạn nên xem lại câu trả lời để đảm bảo hồ sơ phản ánh đúng trải nghiệm thực tế của mình.`,
    };
  }

  if (highRepetition) {
    return {
      status: "REVIEW_RECOMMENDED",
      allSameAnswer: false,
      dominantOption,
      dominantCount,
      maxOptionRatio,
      note: `Bạn đã chọn mức ${dominantOption}/5 cho ${dominantCount}/50 câu hỏi. Đây chỉ là lưu ý kiểm tra độ lặp lại câu trả lời (không phải kết luận không trung thực); bạn có thể xem lại hoặc làm lại bất cứ lúc nào nếu muốn cân nhắc kỹ hơn.`,
    };
  }

  return {
    status: "VALID",
    allSameAnswer: false,
    dominantOption,
    dominantCount,
    maxOptionRatio,
    note: null,
  };
}

/**
 * Diễn giải thận trọng 5 chiều tính cách trên thang tự đánh giá 10–50 (trung điểm lý thuyết 30).
 * KHÔNG áp đặt nhãn "Rất thấp/Thấp/Cao/Rất cao" như chuẩn dân số IPIP.
 */
export function buildBigFiveInterpretations(
  oceanRaw: OceanRawScores,
  oceanNormalized: OceanNormalizedScores,
): BigFiveTraitInterpretation[] {
  return OCEAN_ORDER.map((trait) => {
    const rawScore = oceanRaw[trait];
    const normalizedScore = oceanNormalized[trait];
    const meta = BIGFIVE_TRAIT_META[trait];

    // Chỉ mô tả vị trí trên thang tự đánh giá 10–50 so với trung điểm lý thuyết 30 (không dùng chuẩn dân số giả)
    if (rawScore >= 34) {
      return {
        trait,
        rawScore,
        normalizedScore,
        scalePosition: "upper_half",
        scalePositionLabel: "Nghiêng về nửa trên thang tự đánh giá (trên trung điểm 30/50)",
        tendencyText: meta.higherEndDescription,
        studyConsideration: meta.studyEnvironmentHigher,
        skillSuggestion: meta.skillsToExploreHigher,
      };
    }

    if (rawScore <= 26) {
      return {
        trait,
        rawScore,
        normalizedScore,
        scalePosition: "lower_half",
        scalePositionLabel: "Nghiêng về nửa dưới thang tự đánh giá (dưới trung điểm 30/50)",
        tendencyText: meta.lowerEndDescription,
        studyConsideration: meta.studyEnvironmentLower,
        skillSuggestion: meta.skillsToExploreLower,
      };
    }

    return {
      trait,
      rawScore,
      normalizedScore,
      scalePosition: "near_midpoint",
      scalePositionLabel: "Quanh trung điểm thang tự đánh giá (gần mức 30/50)",
      tendencyText: `Điểm tự đánh giá nằm quanh vùng cân bằng giữa hai cực của chiều ${meta.label.toLowerCase()}. Tùy bối cảnh cụ thể, bạn có thể linh hoạt thể hiện cả xu hướng phía cao lẫn phía thấp.`,
      studyConsideration: `${meta.studyEnvironmentHigher} Đồng thời, trong nhiều tình huống bạn vẫn có thể thích nghi tốt với cách tiếp cận đối lập tùy môn học và mục tiêu.`,
      skillSuggestion: `Quan sát xem mình thấy thoải mái nhất trong tình huống học tập nào để chủ động chọn môi trường và phương pháp ôn luyện phù hợp.`,
    };
  });
}

/** Dựng đầy đủ hồ sơ OCEAN từ 5 điểm gốc IPIP (E, A, C, ES, O). */
export function deriveOceanProfile(rawScores: BigFiveRawScores): {
  oceanRaw: OceanRawScores;
  oceanNormalized: OceanNormalizedScores;
  esNormalized: number;
  interpretations: BigFiveTraitInterpretation[];
} {
  const nRaw = convertEsToNeuroticism(rawScores.ES);
  const oceanRaw: OceanRawScores = {
    O: rawScores.O,
    C: rawScores.C,
    E: rawScores.E,
    A: rawScores.A,
    N: nRaw,
  };
  const esNormalized = normalizeBigFiveScore(rawScores.ES);
  const oceanNormalized: OceanNormalizedScores = {
    O: normalizeBigFiveScore(oceanRaw.O),
    C: normalizeBigFiveScore(oceanRaw.C),
    E: normalizeBigFiveScore(oceanRaw.E),
    A: normalizeBigFiveScore(oceanRaw.A),
    N: Math.round((100 - esNormalized) * 100) / 100,
  };
  const interpretations = buildBigFiveInterpretations(oceanRaw, oceanNormalized);
  return { oceanRaw, oceanNormalized, esNormalized, interpretations };
}

/** Kiểm tra 5 điểm gốc IPIP (E, A, C, ES, O) hợp lệ trong [10, 50]. */
export function isValidBigFiveRawScores(raw: unknown): raw is BigFiveRawScores {
  if (!isRecord(raw)) return false;
  return IPIP_RAW_ORDER.every((factor) => {
    const val = raw[factor];
    return typeof val === "number" && Number.isInteger(val) && val >= BIGFIVE_RAW_MIN && val <= BIGFIVE_RAW_MAX;
  });
}

/**
 * Chấm điểm chính thức IPIP-BFM-50 tại backend.
 * - Trả `null` nếu thiếu câu, sai ID, trùng ID, giá trị ngoài 1–5 hoặc sai phiên bản.
 * - Khi chọn cùng 1 đáp án cho cả 50 câu: VẪN chấm đúng khóa thuận/nghịch và gắn lưu ý REVIEW_RECOMMENDED.
 */
export function scoreBigFiveAnswers(
  rawAnswers: unknown,
  completedAt = new Date().toISOString(),
  assessmentVersion?: unknown,
): BigFiveResult | null {
  const checked = validateBigFiveAnswers(rawAnswers, assessmentVersion);
  if (!checked.ok) return null;
  const answers = checked.answers;

  const rawScores: BigFiveRawScores = { E: 0, A: 0, C: 0, ES: 0, O: 0 };
  for (const question of BIGFIVE_QUESTIONS) {
    const choice = answers[question.id];
    rawScores[question.factor] += scoreBigFiveItem(choice, question.direction);
  }

  const validity = assessResponseConsistency(answers);
  const { oceanRaw, oceanNormalized, esNormalized, interpretations } = deriveOceanProfile(rawScores);

  return {
    rawScores,
    oceanRaw,
    oceanNormalized,
    esNormalized,
    validity,
    interpretations,
    answered: BIGFIVE_ITEM_COUNT,
    questionCount: BIGFIVE_ITEM_COUNT,
    completedAt,
    assessmentVersion: BIGFIVE_ASSESSMENT_VERSION,
    scoringModelVersion: BIGFIVE_SCORING_VERSION,
  };
}

/** Tái dựng đầy đủ `BigFiveResult` từ bản ghi PostgreSQL tối giản (chỉ lưu 5 điểm gốc E, A, C, ES, O). */
export function bigFiveRecordToResult(record: BigFiveResultRecord): BigFiveResult {
  const { oceanRaw, oceanNormalized, esNormalized, interpretations } = deriveOceanProfile(record.rawScores);
  const validity: BigFiveValiditySummary = record.answers
    ? assessResponseConsistency(record.answers)
    : {
        status: record.status,
        allSameAnswer: false,
        dominantOption: null,
        dominantCount: 0,
        maxOptionRatio: 0,
        note: record.validityNote,
      };

  return {
    resultId: record.id,
    rawScores: { ...record.rawScores },
    oceanRaw,
    oceanNormalized,
    esNormalized,
    validity,
    interpretations,
    answered: record.answered,
    questionCount: record.answered,
    completedAt: record.completedAt,
    assessmentVersion: record.assessmentVersion,
    scoringModelVersion: record.scoringModelVersion,
  };
}

/* ───────────────────────── HỖ TRỢ NHÁP LÀM BÀI (50 CÂU) ───────────────────────── */

export function sanitizeBigFiveDraftAnswers(raw: unknown): BigFiveAnswers {
  if (!isRecord(raw)) return {};
  const clean: BigFiveAnswers = {};
  for (const q of BIGFIVE_QUESTIONS) {
    const val = raw[q.id];
    if (typeof val === "number" && Number.isInteger(val) && val >= 1 && val <= 5) {
      clean[q.id] = val;
    }
  }
  return clean;
}

export function countCompletedBigFiveAnswers(answers: BigFiveAnswers): number {
  let count = 0;
  for (const q of BIGFIVE_QUESTIONS) {
    const val = answers[q.id];
    if (typeof val === "number" && Number.isInteger(val) && val >= 1 && val <= 5) {
      count += 1;
    }
  }
  return count;
}

export function firstIncompleteBigFivePage(answers: BigFiveAnswers, pageSize: number): number {
  const safeSize = Math.max(1, Math.floor(pageSize));
  const idx = BIGFIVE_QUESTIONS.findIndex((q) => {
    const val = answers[q.id];
    return typeof val !== "number" || !Number.isInteger(val) || val < 1 || val > 5;
  });
  if (idx === -1) return Math.max(0, Math.floor((BIGFIVE_QUESTIONS.length - 1) / safeSize));
  return Math.floor(idx / safeSize);
}
