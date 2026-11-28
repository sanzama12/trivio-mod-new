import { RIASEC_ASSESSMENT_VERSION, RIASEC_QUESTIONS } from "../domain/riasec-questions";
import type { QuizAnswers } from "./riasec.service";

export const RIASEC_DRAFT_PREFIX = "trovio:riasec-draft:";
export const RIASEC_GUEST_DRAFT_KEY = `${RIASEC_DRAFT_PREFIX}guest`;
export const RIASEC_SUBMITTED_PREFIX = "trovio:riasec-submitted:";
export const RIASEC_GUEST_SUBMITTED_KEY = `${RIASEC_SUBMITTED_PREFIX}guest`;

export interface RiasecDraft {
  version: string;
  answers: QuizAnswers;
  page: number;
  updatedAt: number;
}

export interface DraftStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export function riasecDraftKey(userId?: string | null): string {
  const trimmed = typeof userId === "string" ? userId.trim() : "";
  return `${RIASEC_DRAFT_PREFIX}${trimmed || "guest"}`;
}

export function riasecSubmittedKey(userId?: string | null): string {
  const trimmed = typeof userId === "string" ? userId.trim() : "";
  return `${RIASEC_SUBMITTED_PREFIX}${trimmed || "guest"}`;
}

export function sanitizeDraftAnswers(rawAnswers: unknown): QuizAnswers {
  if (!rawAnswers || typeof rawAnswers !== "object" || Array.isArray(rawAnswers)) {
    return {};
  }
  const record = rawAnswers as Record<string, unknown>;
  const clean: QuizAnswers = {};
  for (const question of RIASEC_QUESTIONS) {
    const answer = record[question.id];
    if (typeof answer === "number" && Number.isInteger(answer) && answer >= 0 && answer <= 4) {
      clean[question.id] = answer;
    }
  }
  return clean;
}

export function countCompletedAnswers(answers: QuizAnswers): number {
  let count = 0;
  for (const question of RIASEC_QUESTIONS) {
    const answer = answers[question.id];
    if (typeof answer === "number" && Number.isInteger(answer) && answer >= 0 && answer <= 4) {
      count += 1;
    }
  }
  return count;
}

export function firstIncompletePage(answers: QuizAnswers, pageSize: number): number {
  const safePageSize = Math.max(1, Math.floor(pageSize));
  const index = RIASEC_QUESTIONS.findIndex((question) => {
    const answer = answers[question.id];
    return typeof answer !== "number" || !Number.isInteger(answer) || answer < 0 || answer > 4;
  });
  if (index === -1) {
    return Math.max(0, Math.floor((RIASEC_QUESTIONS.length - 1) / safePageSize));
  }
  return Math.floor(index / safePageSize);
}

export function parseRiasecDraft(raw: string | null, pageCount: number): RiasecDraft | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return null;
    const record = parsed as Record<string, unknown>;
    if (record.version !== RIASEC_ASSESSMENT_VERSION) return null;

    const answers = sanitizeDraftAnswers(record.answers);
    const maxPage = Math.max(0, Math.floor(pageCount) - 1);
    const rawPage = record.page;
    const page = typeof rawPage === "number" && Number.isInteger(rawPage)
      ? Math.max(0, Math.min(maxPage, rawPage))
      : 0;
    const rawUpdatedAt = record.updatedAt;
    const updatedAt = typeof rawUpdatedAt === "number" && Number.isFinite(rawUpdatedAt) && rawUpdatedAt > 0
      ? rawUpdatedAt
      : 0;

    return {
      version: RIASEC_ASSESSMENT_VERSION,
      answers,
      page,
      updatedAt,
    };
  } catch {
    return null;
  }
}

export function serializeRiasecDraft(
  answers: QuizAnswers,
  page: number,
  pageCount: number,
  updatedAt = Date.now(),
): string {
  const maxPage = Math.max(0, Math.floor(pageCount) - 1);
  const safePage = Number.isInteger(page) ? Math.max(0, Math.min(maxPage, page)) : 0;
  const payload: RiasecDraft = {
    version: RIASEC_ASSESSMENT_VERSION,
    answers: sanitizeDraftAnswers(answers),
    page: safePage,
    updatedAt,
  };
  return JSON.stringify(payload);
}

function readDraftSafe(storage: DraftStorage, key: string, pageCount: number): RiasecDraft | null {
  try {
    return parseRiasecDraft(storage.getItem(key), pageCount);
  } catch {
    return null;
  }
}

function hasProgress(draft: RiasecDraft | null): draft is RiasecDraft {
  return draft !== null && (countCompletedAnswers(draft.answers) > 0 || draft.page > 0);
}

export function loadRiasecDraft(
  storage: DraftStorage,
  userId: string | null | undefined,
  pageCount: number,
): { draft: RiasecDraft | null; migratedFromGuest: boolean } {
  const targetKey = riasecDraftKey(userId);
  const userDraft = readDraftSafe(storage, targetKey, pageCount);

  if (targetKey !== RIASEC_GUEST_DRAFT_KEY) {
    const guestDraft = readDraftSafe(storage, RIASEC_GUEST_DRAFT_KEY, pageCount);
    const userCount = userDraft ? countCompletedAnswers(userDraft.answers) : 0;
    const guestCount = guestDraft ? countCompletedAnswers(guestDraft.answers) : 0;

    if (guestDraft && guestCount > 0 && userCount === 0) {
      try {
        storage.setItem(
          targetKey,
          serializeRiasecDraft(guestDraft.answers, guestDraft.page, pageCount, guestDraft.updatedAt || Date.now()),
        );
        storage.removeItem(RIASEC_GUEST_DRAFT_KEY);
      } catch {
        // Storage write blocked; still return the parsed guest draft in memory.
      }
      return { draft: guestDraft, migratedFromGuest: true };
    }
  }

  return {
    draft: hasProgress(userDraft) ? userDraft : null,
    migratedFromGuest: false,
  };
}

export function saveRiasecDraft(
  storage: DraftStorage,
  userId: string | null | undefined,
  answers: QuizAnswers,
  page: number,
  pageCount: number,
  updatedAt = Date.now(),
): boolean {
  const key = riasecDraftKey(userId);
  const clean = sanitizeDraftAnswers(answers);
  const completed = countCompletedAnswers(clean);

  try {
    if (completed === 0 && page <= 0) {
      storage.removeItem(key);
      return false;
    }
    storage.setItem(key, serializeRiasecDraft(clean, page, pageCount, updatedAt));
    return true;
  } catch {
    // Answers remain in memory if storage quota is full or blocked.
    return false;
  }
}

export function clearRiasecDraft(storage: DraftStorage, userId?: string | null): void {
  const key = riasecDraftKey(userId);
  try {
    storage.removeItem(key);
  } catch {
    // Ignore storage access errors when clearing drafts.
  }
}

function parseSubmittedPayload(raw: string | null): QuizAnswers | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return null;
    const record = parsed as Record<string, unknown>;
    if (record.version !== RIASEC_ASSESSMENT_VERSION) return null;
    const clean = sanitizeDraftAnswers(record.answers);
    return countCompletedAnswers(clean) === RIASEC_QUESTIONS.length ? clean : null;
  } catch {
    return null;
  }
}

export function loadSubmittedRiasecAnswers(
  storage: DraftStorage,
  userId?: string | null,
): QuizAnswers | null {
  const targetKey = riasecSubmittedKey(userId);
  try {
    const userSubmitted = parseSubmittedPayload(storage.getItem(targetKey));
    if (userSubmitted) return userSubmitted;

    if (targetKey !== RIASEC_GUEST_SUBMITTED_KEY) {
      const guestSubmitted = parseSubmittedPayload(storage.getItem(RIASEC_GUEST_SUBMITTED_KEY));
      if (guestSubmitted) {
        try {
          storage.setItem(
            targetKey,
            JSON.stringify({ version: RIASEC_ASSESSMENT_VERSION, answers: guestSubmitted, updatedAt: Date.now() }),
          );
          storage.removeItem(RIASEC_GUEST_SUBMITTED_KEY);
        } catch {
          // Storage write blocked; return parsed answers in memory.
        }
        return guestSubmitted;
      }
    }
  } catch {
    return null;
  }
  return null;
}

export function saveSubmittedRiasecAnswers(
  storage: DraftStorage,
  userId: string | null | undefined,
  answers: QuizAnswers,
  updatedAt = Date.now(),
): boolean {
  const clean = sanitizeDraftAnswers(answers);
  if (countCompletedAnswers(clean) !== RIASEC_QUESTIONS.length) return false;
  try {
    storage.setItem(
      riasecSubmittedKey(userId),
      JSON.stringify({ version: RIASEC_ASSESSMENT_VERSION, answers: clean, updatedAt }),
    );
    return true;
  } catch {
    return false;
  }
}

export function clearSubmittedRiasecAnswers(storage: DraftStorage, userId?: string | null): void {
  try {
    storage.removeItem(riasecSubmittedKey(userId));
  } catch {
    // Ignore storage access errors when clearing submitted answers.
  }
}
