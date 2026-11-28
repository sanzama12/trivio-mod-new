/**
 * SERVICE LAYER — QuizDraftService
 * Lưu trữ, khôi phục, gộp dữ liệu khách → tài khoản và chấm điểm nháp RIASEC trên cơ sở dữ liệu.
 */
import { repositories } from "@database/repositories";
import type { RiasecDraftDocument } from "@database/repositories/types";
import { RIASEC_ASSESSMENT_VERSION, RIASEC_QUESTIONS } from "@/domain/riasec-questions";
import { countCompletedAnswers, sanitizeDraftAnswers } from "./riasec-draft";
import { scoreAnswers } from "./riasec.service";

const PAGE_SIZE = 6;
const PAGE_COUNT = RIASEC_QUESTIONS.length / PAGE_SIZE;

function sanitizeDraftNode(raw: unknown): RiasecDraftDocument["draft"] {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const record = raw as Record<string, unknown>;
  const answers = sanitizeDraftAnswers(record.answers);
  const completed = countCompletedAnswers(answers);
  const rawPage = record.page;
  const page = typeof rawPage === "number" && Number.isInteger(rawPage)
    ? Math.max(0, Math.min(PAGE_COUNT - 1, rawPage))
    : 0;
  if (completed === 0 && page <= 0) return null;
  const rawUpdatedAt = record.updatedAt;
  const updatedAt = typeof rawUpdatedAt === "number" && Number.isFinite(rawUpdatedAt) && rawUpdatedAt > 0
    ? rawUpdatedAt
    : Date.now();
  return { answers, page, updatedAt };
}

function hasUsableDoc(doc: RiasecDraftDocument | null): doc is RiasecDraftDocument {
  if (!doc || doc.version !== RIASEC_ASSESSMENT_VERSION) return false;
  return Boolean(doc.draft || doc.submitted || doc.result);
}

export const quizDraftService = {
  async load(subject: string, guestSubject: string | null, isAuthenticated: boolean) {
    let doc = await repositories.riasecDrafts.get(subject);
    let migratedFromGuest = false;

    if (isAuthenticated && guestSubject && !hasUsableDoc(doc)) {
      const guestDoc = await repositories.riasecDrafts.get(guestSubject);
      if (hasUsableDoc(guestDoc)) {
        doc = await repositories.riasecDrafts.put(subject, {
          ...guestDoc,
          updatedAt: new Date().toISOString(),
        });
        await repositories.riasecDrafts.delete(guestSubject);
        migratedFromGuest = Boolean(guestDoc.draft && countCompletedAnswers(guestDoc.draft.answers) > 0);
      }
    }

    const validDoc = hasUsableDoc(doc) ? doc : null;
    return {
      draft: validDoc?.draft ?? null,
      submittedAnswers: validDoc?.submitted?.answers ?? null,
      result: validDoc?.result ?? null,
      migratedFromGuest,
    };
  },

  async save(subject: string, payload: { draft?: unknown; submittedAnswers?: unknown }) {
    const existing = await repositories.riasecDrafts.get(subject);
    const base = hasUsableDoc(existing) ? existing : null;

    let nextDraft = base?.draft ?? null;
    if ("draft" in payload) {
      nextDraft = payload.draft === null ? null : sanitizeDraftNode(payload.draft);
    }

    let nextSubmitted = base?.submitted ?? null;
    let nextResult = base?.result ?? null;
    if ("submittedAnswers" in payload) {
      if (payload.submittedAnswers === null) {
        nextSubmitted = null;
        nextResult = null;
      } else {
        const cleanSubmitted = sanitizeDraftAnswers(payload.submittedAnswers);
        if (countCompletedAnswers(cleanSubmitted) === RIASEC_QUESTIONS.length) {
          nextSubmitted = { answers: cleanSubmitted, updatedAt: Date.now() };
          nextResult = scoreAnswers(cleanSubmitted) ?? nextResult;
        }
      }
    }

    if (!nextDraft && !nextSubmitted && !nextResult) {
      await repositories.riasecDrafts.delete(subject);
    } else {
      await repositories.riasecDrafts.put(subject, {
        version: RIASEC_ASSESSMENT_VERSION,
        draft: nextDraft,
        submitted: nextSubmitted,
        result: nextResult,
        updatedAt: new Date().toISOString(),
      });
    }

    return {
      draft: nextDraft,
      submittedAnswers: nextSubmitted?.answers ?? null,
      result: nextResult,
    };
  },

  async remove(subject: string, scope: string | null): Promise<void> {
    if (scope === "all") {
      await repositories.riasecDrafts.delete(subject);
      return;
    }

    const existing = await repositories.riasecDrafts.get(subject);
    if (!hasUsableDoc(existing)) return;

    if (!existing.submitted && !existing.result) {
      await repositories.riasecDrafts.delete(subject);
      return;
    }

    await repositories.riasecDrafts.put(subject, {
      ...existing,
      draft: null,
      updatedAt: new Date().toISOString(),
    });
  },
};
