/**
 * SERVICE LAYER — BigFiveAssessmentService
 *
 * Điều phối toàn bộ vòng đời bài trắc nghiệm Big Five OCEAN (IPIP-BFM-50):
 * - Quản lý nháp làm bài 50 câu (10 trang × 5 câu), tự gộp nháp khách khi đăng nhập.
 * - Nộp bài chuẩn backend-authoritative: chỉ nhận `{ answers, assessmentVersion? }`,
 *   tự đảo điểm câu nghịch, tính 5 điểm gốc (E, A, C, ES, O), lưu bất biến bản ghi mới
 *   vào bảng dùng chung `trovio.ket_qua_trac_nghiem` (KHÔNG ghi đè lịch sử cũ).
 * - Tích hợp đọc-chỉ (read-only) với kết quả Holland Mini-IP đã lưu:
 *   TUYỆT ĐỐI không thay đổi điểm RIASEC hay thứ tự gợi ý ngành của Holland.
 * - Kiểm soát quyền sở hữu nghiêm ngặt trên mọi thao tác đọc và xóa.
 */
import "server-only";
import { randomUUID } from "node:crypto";
import { repositories } from "@database/repositories";
import type { BigFiveDraftDocument } from "@database/repositories/types";
import {
  BIGFIVE_ASSESSMENT_VERSION,
  BIGFIVE_ITEM_COUNT,
  BIGFIVE_SCORING_VERSION,
} from "@/domain/bigfive-questions";
import type { BigFiveResult, BigFiveResultRecord } from "@/domain/bigfive";
import type { RiasecResult } from "@/domain/types";
import type { VerifiedMajorRecommendation } from "@/domain/onet-riasec";
import {
  bigFiveRecordToResult,
  countCompletedBigFiveAnswers,
  sanitizeBigFiveDraftAnswers,
  scoreBigFiveAnswers,
  validateBigFiveAnswers,
  type BigFiveValidationError,
} from "./bigfive.service";
import {
  assessmentRecordToRiasecResult,
  riasecAssessmentService,
} from "./riasec-assessment.service";
import { getRiasecRecommendationReport } from "./riasec-major-suggestion.service";

export const BIGFIVE_PAGE_SIZE = 5;
export const BIGFIVE_PAGE_COUNT = BIGFIVE_ITEM_COUNT / BIGFIVE_PAGE_SIZE;

export interface BigFiveOwner {
  userId?: string | null;
  subject: string;
  guestSubject?: string | null;
}

/** Ngữ cảnh Holland đọc-chỉ (nếu người dùng đã hoàn thành Holland) — KHÔNG sửa điểm hay thứ tự ngành. */
export interface HollandIntegrationContext {
  hasHollandResult: boolean;
  latestHollandResult: RiasecResult | null;
  /** Top ngành đã xác minh từ thuật toán Holland O*NET Pearson (nguyên bản, không thay đổi thứ tự). */
  hollandVerifiedMajors: VerifiedMajorRecommendation[];
}

export type SubmitBigFiveOutcome =
  | {
      ok: true;
      resultId: string;
      result: BigFiveResult;
      record: BigFiveResultRecord;
      hollandContext: HollandIntegrationContext;
    }
  | {
      ok: false;
      error: BigFiveValidationError;
    };

function sanitizeDraftNode(raw: unknown): BigFiveDraftDocument["draft"] {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const record = raw as Record<string, unknown>;
  const answers = sanitizeBigFiveDraftAnswers(record.answers);
  const completed = countCompletedBigFiveAnswers(answers);
  const rawPage = record.page;
  const page =
    typeof rawPage === "number" && Number.isInteger(rawPage)
      ? Math.max(0, Math.min(BIGFIVE_PAGE_COUNT - 1, rawPage))
      : 0;
  if (completed === 0 && page <= 0) return null;
  const rawUpdatedAt = record.updatedAt;
  const updatedAt =
    typeof rawUpdatedAt === "number" && Number.isFinite(rawUpdatedAt) && rawUpdatedAt > 0
      ? rawUpdatedAt
      : Date.now();
  return { answers, page, updatedAt };
}

function hasUsableDraft(doc: BigFiveDraftDocument | null): doc is BigFiveDraftDocument {
  if (!doc || doc.version !== BIGFIVE_ASSESSMENT_VERSION) return false;
  return Boolean(doc.draft);
}

/** Truy xuất kết quả Holland đã lưu (chỉ đọc) để hiển thị song song cùng hồ sơ Big Five. */
async function loadReadOnlyHollandContext(owner: BigFiveOwner): Promise<HollandIntegrationContext> {
  try {
    const history = await riasecAssessmentService.listHistory(owner, 5);
    const latestValid = history.find((item) => item.status === "VALID") ?? history[0] ?? null;
    if (!latestValid) {
      return { hasHollandResult: false, latestHollandResult: null, hollandVerifiedMajors: [] };
    }
    const riasecResult = assessmentRecordToRiasecResult(latestValid);
    if (latestValid.status !== "VALID") {
      return { hasHollandResult: true, latestHollandResult: riasecResult, hollandVerifiedMajors: [] };
    }
    const report = await getRiasecRecommendationReport(riasecResult);
    return {
      hasHollandResult: true,
      latestHollandResult: riasecResult,
      hollandVerifiedMajors: report.majors.slice(0, 6),
    };
  } catch {
    return { hasHollandResult: false, latestHollandResult: null, hollandVerifiedMajors: [] };
  }
}

export const bigFiveAssessmentService = {
  async loadDraft(subject: string, guestSubject: string | null, isAuthenticated: boolean) {
    let doc = await repositories.bigFiveDrafts.get(subject);
    let migratedFromGuest = false;

    if (isAuthenticated && guestSubject && !hasUsableDraft(doc)) {
      const guestDoc = await repositories.bigFiveDrafts.get(guestSubject);
      if (hasUsableDraft(guestDoc)) {
        doc = await repositories.bigFiveDrafts.put(subject, {
          ...guestDoc,
          updatedAt: new Date().toISOString(),
        });
        await repositories.bigFiveDrafts.delete(guestSubject);
        migratedFromGuest = Boolean(guestDoc.draft && countCompletedBigFiveAnswers(guestDoc.draft.answers) > 0);
      }
    }

    const validDoc = hasUsableDraft(doc) ? doc : null;
    return {
      draft: validDoc?.draft ?? null,
      migratedFromGuest,
    };
  },

  async saveDraft(subject: string, rawDraft: unknown) {
    const nextDraft = rawDraft === null ? null : sanitizeDraftNode(rawDraft);
    if (!nextDraft) {
      await repositories.bigFiveDrafts.delete(subject);
      return { draft: null };
    }
    await repositories.bigFiveDrafts.put(subject, {
      version: BIGFIVE_ASSESSMENT_VERSION,
      draft: nextDraft,
      updatedAt: new Date().toISOString(),
    });
    return { draft: nextDraft };
  },

  async removeDraft(subject: string): Promise<void> {
    await repositories.bigFiveDrafts.delete(subject);
  },

  /**
   * Nộp bài Big Five IPIP-BFM-50:
   * - Backend tự xác thực 50 câu, đảo điểm 24 câu nghịch, lưu 5 điểm gốc (E, A, C, ES, O) vào bảng dùng chung.
   * - Tạo bản ghi mới, không ghi đè lịch sử cũ.
   */
  async submitAssessment(
    input: { rawAnswers: unknown; assessmentVersion?: unknown },
    owner: BigFiveOwner,
  ): Promise<SubmitBigFiveOutcome> {
    const validated = validateBigFiveAnswers(input.rawAnswers, input.assessmentVersion);
    if (!validated.ok) {
      return { ok: false, error: validated };
    }

    const completedAt = new Date().toISOString();
    const scored = scoreBigFiveAnswers(validated.answers, completedAt, BIGFIVE_ASSESSMENT_VERSION);
    if (!scored) {
      return {
        ok: false,
        error: {
          ok: false,
          code: "INVALID_FORMAT",
          message: "Không thể chấm điểm từ dữ liệu câu trả lời Big Five đã gửi.",
        },
      };
    }

    const resultId = `bfm-${randomUUID().replace(/-/g, "").slice(0, 16)}`;
    const recordInput: BigFiveResultRecord = {
      id: resultId,
      userId: owner.userId ?? null,
      subject: owner.subject,
      rawScores: scored.rawScores,
      answered: BIGFIVE_ITEM_COUNT,
      status: scored.validity.status,
      validityNote: scored.validity.note,
      answers: validated.answers,
      assessmentVersion: BIGFIVE_ASSESSMENT_VERSION,
      scoringModelVersion: BIGFIVE_SCORING_VERSION,
      completedAt,
    };

    const persisted = await repositories.bigFiveResults.create(recordInput);
    const resultWithId: BigFiveResult = { ...scored, resultId: persisted.id };

    await repositories.bigFiveDrafts.delete(owner.subject).catch(() => false);
    const hollandContext = await loadReadOnlyHollandContext(owner);

    return {
      ok: true,
      resultId: persisted.id,
      result: resultWithId,
      record: persisted,
      hollandContext,
    };
  },

  async listHistory(owner: BigFiveOwner, limit = 30): Promise<BigFiveResult[]> {
    if (owner.userId && owner.guestSubject) {
      await repositories.bigFiveResults.claimGuestResults(owner.guestSubject, owner.userId).catch(() => 0);
    }
    const rows = await repositories.bigFiveResults.listByOwner(
      { userId: owner.userId ?? null, subject: owner.subject },
      limit,
    );
    return rows.map(bigFiveRecordToResult);
  },

  async listHistorySummaries(owner: BigFiveOwner, limit = 30) {
    const items = await this.listHistory(owner, limit);
    return items.map((item) => ({
      id: item.resultId!,
      rawScores: item.rawScores,
      oceanRaw: item.oceanRaw,
      oceanNormalized: item.oceanNormalized,
      status: item.validity.status,
      completedAt: item.completedAt,
      assessmentVersion: item.assessmentVersion,
      scoringModelVersion: item.scoringModelVersion,
    }));
  },

  async getResultDetail(
    resultId: string,
    owner: BigFiveOwner,
  ): Promise<{ result: BigFiveResult; hollandContext: HollandIntegrationContext } | null> {
    const cleanId = resultId.trim();
    if (!cleanId) return null;

    if (owner.userId && owner.guestSubject) {
      await repositories.bigFiveResults.claimGuestResults(owner.guestSubject, owner.userId).catch(() => 0);
    }

    const record = await repositories.bigFiveResults.findByIdForOwner(cleanId, {
      userId: owner.userId ?? null,
      subject: owner.subject,
    });
    if (!record) return null;

    const result = bigFiveRecordToResult(record);
    const hollandContext = await loadReadOnlyHollandContext(owner);
    return { result, hollandContext };
  },

  async deleteResult(resultId: string, owner: BigFiveOwner): Promise<boolean> {
    const cleanId = resultId.trim();
    if (!cleanId) return false;
    return repositories.bigFiveResults.deleteForOwner(cleanId, {
      userId: owner.userId ?? null,
      subject: owner.subject,
    });
  },
};
