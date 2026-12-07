/**
 * SERVICE LAYER — RiasecAssessmentService
 *
 * Điều phối toàn bộ vòng đời một bài trắc nghiệm Holland RIASEC 60 câu (O*NET Interest Profiler Short Form):
 * - Tiếp nhận duy nhất câu trả lời thô từ client -> backend tự xác thực & chấm điểm (không tin điểm từ frontend).
 * - Tính đối chiếu nghề nghiệp O*NET (Pearson) & ngành học Việt Nam (verified mapping).
 * - Lưu bất biến từng lần hoàn thành vào bảng `trovio.ket_qua_trac_nghiem` (không ghi đè lịch sử cũ).
 * - Đồng bộ bản tóm tắt nhẹ sang `userData` của tài khoản đăng nhập và gộp kết quả khách khi đăng nhập.
 * - Kiểm soát quyền sở hữu nghiêm ngặt cho mọi thao tác đọc và xóa.
 */
import "server-only";
import { randomUUID } from "node:crypto";
import { repositories } from "@database/repositories";
import type { RiasecResult, RiasecType } from "@/domain/types";
import type {
  AssessmentResultRecord,
  RiasecRecommendationReport,
} from "@/domain/onet-riasec";
import {
  ONET_DATA_VERSION,
  RIASEC_ASSESSMENT_VERSION,
  RIASEC_MINI_IP_MAX_GROUP_SCORE,
  RIASEC_MINI_IP_QUESTION_COUNT,
  RIASEC_SCORING_VERSION,
  VN_MAJOR_MAPPING_VERSION,
} from "@/domain/riasec-questions";
import { RIASEC_ORDER } from "@/domain/riasec";
import {
  describeScoreProfile,
  scoreAnswers,
  validateMiniIpAnswers,
  type AnswerValidationError,
} from "./riasec.service";
import {
  getRiasecRecommendationReport,
  type RiasecRecommendationOptions,
} from "./riasec-major-suggestion.service";
import { quizDraftService } from "./quiz-draft.service";
import { parseRiasecScoresInput } from "./comparison-quiz-fit";
import { buildAssessmentRecordFromRiasec, userDataService } from "./user-data.service";

export interface AssessmentOwner {
  userId?: string | null;
  subject: string;
  guestSubject?: string | null;
}

export type SubmitMiniIpOutcome =
  | {
      ok: true;
      resultId: string;
      result: RiasecResult;
      record: AssessmentResultRecord;
      report: RiasecRecommendationReport;
    }
  | {
      ok: false;
      error: AnswerValidationError;
    };

/** Tái dựng `RiasecResult` đầy đủ và nhất quán từ bản ghi PostgreSQL `ket_qua_trac_nghiem`. */
export function assessmentRecordToRiasecResult(record: AssessmentResultRecord): RiasecResult {
  const maxScore = record.maxScore > 0 ? record.maxScore : RIASEC_MINI_IP_MAX_GROUP_SCORE;
  const allSame = record.invalidReason === "ALL_SAME_ANSWERS";
  const desc = describeScoreProfile(record.scores, maxScore, allSame);

  const percents = Object.fromEntries(
    RIASEC_ORDER.map((type) => [type, Math.round(((record.scores[type] / maxScore) * 100) * 100) / 100]),
  ) as Record<RiasecType, number>;

  return {
    resultId: record.id,
    scores: { ...record.scores },
    maxScore,
    percents,
    ranking: desc.ranking,
    code: desc.code,
    differentiation: desc.differentiation,
    status: record.status,
    invalidReason: record.invalidReason,
    isFlatProfile: record.status === "INVALID_PROFILE",
    lowDifferentiationNote: desc.lowDifferentiationNote,
    tiedGroups: desc.tiedGroups,
    tiedDimensions: desc.tiedDimensions,
    completedAt: record.completedAt,
    answered: record.answered,
    questionCount: record.answered,
    assessmentVersion: record.assessmentVersion,
    scoringModelVersion: record.scoringModelVersion,
    onetDataVersion: record.onetDataVersion,
    mappingVersion: record.mappingVersion,
  };
}

export const riasecAssessmentService = {
  /**
   * Nộp bài trắc nghiệm Holland RIASEC 60 câu.
   * Backend kiểm tra đủ 60 câu (0–4), tự chấm điểm, đối chiếu O*NET, lưu bản ghi mới và trả báo cáo.
   */
  async submitAssessment(
    rawAnswers: unknown,
    owner: AssessmentOwner,
  ): Promise<SubmitMiniIpOutcome> {
    const validated = validateMiniIpAnswers(rawAnswers);
    if (!validated.ok) {
      return { ok: false, error: validated };
    }

    const completedAt = new Date().toISOString();
    const scored = scoreAnswers(validated.answers, completedAt);
    if (!scored) {
      return {
        ok: false,
        error: {
          ok: false,
          code: "INVALID_FORMAT",
          message: "Không thể chấm điểm từ dữ liệu câu trả lời đã gửi.",
        },
      };
    }

    const report = await getRiasecRecommendationReport(scored);
    const resultId = `riasec-${randomUUID().replace(/-/g, "").slice(0, 16)}`;
    const resultWithId: RiasecResult = {
      ...scored,
      resultId,
      onetDataVersion: report.coverage.onetDataVersion || ONET_DATA_VERSION,
      mappingVersion: report.coverage.mappingVersion || VN_MAJOR_MAPPING_VERSION,
    };

    const recordInput: AssessmentResultRecord = {
      id: resultId,
      userId: owner.userId ?? null,
      subject: owner.subject,
      scores: scored.scores!,
      maxScore: scored.maxScore ?? RIASEC_MINI_IP_MAX_GROUP_SCORE,
      answered: RIASEC_MINI_IP_QUESTION_COUNT,
      status: scored.status ?? "VALID",
      invalidReason: scored.invalidReason ?? null,
      answers: validated.answers,
      assessmentVersion: RIASEC_ASSESSMENT_VERSION,
      scoringModelVersion: RIASEC_SCORING_VERSION,
      onetDataVersion: resultWithId.onetDataVersion ?? ONET_DATA_VERSION,
      mappingVersion: resultWithId.mappingVersion ?? VN_MAJOR_MAPPING_VERSION,
      summarySnapshot: {
        code: scored.code,
        ranking: scored.ranking,
        topOccupationCodes: report.occupations.slice(0, 10).map((o) => o.code),
        topMajorIds: report.majors.slice(0, 10).map((m) => m.major.id),
        topMajorNames: report.majors.slice(0, 10).map((m) => m.major.name),
      },
      completedAt,
    };

    const persisted = await repositories.assessmentResults.create(recordInput);

    // Dọn nháp đang làm dở và lưu câu trả lời vừa nộp trong bảng nháp phiên
    try {
      await quizDraftService.save(owner.subject, {
        draft: null,
        submittedAnswers: validated.answers,
      });
    } catch {
      // Không chặn luồng hoàn thành nếu cập nhật nháp phụ gặp lỗi
    }

    // Nếu đã đăng nhập, bảo toàn bản tóm tắt vào UserData mà không ghi đè lịch sử cũ
    if (owner.userId) {
      const topMajorIds = report.majors.slice(0, 6).map((m) => m.major.id);
      const historyItem = buildAssessmentRecordFromRiasec(resultWithId, topMajorIds);
      try {
        await userDataService.mutate(owner.userId, (current) => ({
          ...current,
          riasec: resultWithId,
          assessmentHistory: [
            historyItem,
            ...(current.assessmentHistory ?? []).filter((item) => item.id !== historyItem.id),
          ],
        }));
      } catch {
        // Kết quả gốc đã lưu bền vững trong `trovio.ket_qua_trac_nghiem`
      }
    }

    return {
      ok: true,
      resultId: persisted.id,
      result: resultWithId,
      record: persisted,
      report,
    };
  },

  /** Liệt kê lịch sử làm bài thuộc quyền sở hữu của người dùng / phiên khách hiện tại. */
  async listHistory(owner: AssessmentOwner, limit = 30): Promise<AssessmentResultRecord[]> {
    if (owner.userId && owner.guestSubject) {
      await repositories.assessmentResults.claimGuestResults(owner.guestSubject, owner.userId).catch(() => 0);
    }
    return repositories.assessmentResults.listByOwner(
      { userId: owner.userId ?? null, subject: owner.subject },
      limit,
    );
  },

  /** Trả về danh sách bản tóm tắt lịch sử RIASEC chuẩn hóa cho API / danh sách kết quả. */
  async listHistorySummaries(owner: AssessmentOwner, limit = 30) {
    const rows = await this.listHistory(owner, limit);
    return rows.map((row) => ({
      id: row.id,
      scores: row.scores,
      maxScore: row.maxScore,
      answered: row.answered,
      status: row.status,
      invalidReason: row.invalidReason,
      code: row.summarySnapshot?.code ?? null,
      ranking: row.summarySnapshot?.ranking ?? null,
      topMajorNames: row.summarySnapshot?.topMajorNames ?? [],
      completedAt: row.completedAt,
      assessmentVersion: row.assessmentVersion,
      scoringModelVersion: row.scoringModelVersion,
      onetDataVersion: row.onetDataVersion,
      mappingVersion: row.mappingVersion,
    }));
  },

  /**
   * Giải quyết vector 6 điểm RIASEC hợp lệ cho các luồng cá nhân hóa (So sánh trường / ngành):
   * Ưu tiên tham số tường minh hợp lệ, nếu không có thì lấy bài hoàn thành `VALID` gần nhất của chủ thể.
   */
  async resolveActiveRiasecScores(params: {
    explicitRaw?: unknown;
    owner?: AssessmentOwner | null;
  }): Promise<Record<RiasecType, number> | null> {
    const fromExplicit = parseRiasecScoresInput(params.explicitRaw);
    if (fromExplicit) return fromExplicit;
    if (!params.owner?.subject) return null;
    try {
      const history = await this.listHistory(params.owner, 5);
      const valid = history.find((item) => item.status === "VALID");
      return valid ? parseRiasecScoresInput(valid.scores) : null;
    } catch {
      return null;
    }
  },

  /**
   * Đọc lại một báo cáo kết quả cụ thể kèm đối chiếu nghề & ngành.
   * Kiểm tra nghiêm ngặt quyền sở hữu — trả `null` nếu không tồn tại hoặc thuộc người khác.
   */
  async getResultReport(
    resultId: string,
    owner: AssessmentOwner,
    options: RiasecRecommendationOptions = {},
  ): Promise<{ record: AssessmentResultRecord; result: RiasecResult; report: RiasecRecommendationReport } | null> {
    const cleanId = resultId.trim();
    if (!cleanId) return null;

    if (owner.userId && owner.guestSubject) {
      await repositories.assessmentResults.claimGuestResults(owner.guestSubject, owner.userId).catch(() => 0);
    }

    const record = await repositories.assessmentResults.findByIdForOwner(cleanId, {
      userId: owner.userId ?? null,
      subject: owner.subject,
    });
    if (!record) return null;

    const result = assessmentRecordToRiasecResult(record);
    const report = await getRiasecRecommendationReport(result, options);
    return { record, result, report };
  },

  /**
   * Xóa một kết quả trắc nghiệm theo đúng quyền sở hữu.
   * Không thể xóa kết quả thuộc tài khoản / phiên khách khác.
   */
  async deleteResult(resultId: string, owner: AssessmentOwner): Promise<boolean> {
    const cleanId = resultId.trim();
    if (!cleanId) return false;

    const deleted = await repositories.assessmentResults.deleteForOwner(cleanId, {
      userId: owner.userId ?? null,
      subject: owner.subject,
    });

    if (deleted && owner.userId) {
      await userDataService
        .mutate(owner.userId, (current) => {
          const nextHistory = (current.assessmentHistory ?? []).filter((item) => item.id !== cleanId);
          const nextRiasec = current.riasec?.resultId === cleanId ? null : current.riasec;
          return {
            ...current,
            riasec: nextRiasec,
            assessmentHistory: nextHistory,
          };
        })
        .catch(() => null);
    }

    return deleted;
  },
};
