import assert from "node:assert/strict";
import test from "node:test";
import { RIASEC_ASSESSMENT_VERSION, RIASEC_QUESTIONS } from "../../src/domain/riasec-questions";
import {
  clearRiasecDraft,
  clearSubmittedRiasecAnswers,
  countCompletedAnswers,
  firstIncompletePage,
  loadRiasecDraft,
  loadSubmittedRiasecAnswers,
  parseRiasecDraft,
  RIASEC_GUEST_DRAFT_KEY,
  riasecDraftKey,
  riasecSubmittedKey,
  saveRiasecDraft,
  saveSubmittedRiasecAnswers,
  type DraftStorage,
} from "../../src/services/riasec-draft";

class MemoryStorage implements DraftStorage {
  private map = new Map<string, string>();
  getItem(key: string): string | null {
    return this.map.has(key) ? this.map.get(key)! : null;
  }
  setItem(key: string, value: string): void {
    this.map.set(key, value);
  }
  removeItem(key: string): void {
    this.map.delete(key);
  }
}

const PAGE_SIZE = 6;
const PAGE_COUNT = RIASEC_QUESTIONS.length / PAGE_SIZE;

test("saveRiasecDraft and loadRiasecDraft preserve guest answers and resume page", () => {
  const storage = new MemoryStorage();
  const q1 = RIASEC_QUESTIONS[0].id;
  const q7 = RIASEC_QUESTIONS[6].id;

  const saved = saveRiasecDraft(storage, null, { [q1]: 3, [q7]: 4 }, 1, PAGE_COUNT, 1700000000000);
  assert.equal(saved, true);

  const loaded = loadRiasecDraft(storage, null, PAGE_COUNT);
  assert.equal(loaded.migratedFromGuest, false);
  assert.ok(loaded.draft);
  assert.deepEqual(loaded.draft.answers, { [q1]: 3, [q7]: 4 });
  assert.equal(loaded.draft.page, 1);
  assert.equal(loaded.draft.updatedAt, 1700000000000);
});

test("parseRiasecDraft ignores invalid versions, unknown IDs, and out-of-range answers", () => {
  const q1 = RIASEC_QUESTIONS[0].id;
  const badVersion = JSON.stringify({
    version: "old-version",
    answers: { [q1]: 2 },
    page: 2,
  });
  assert.equal(parseRiasecDraft(badVersion, PAGE_COUNT), null);

  const mixed = JSON.stringify({
    version: RIASEC_ASSESSMENT_VERSION,
    answers: { [q1]: 2, bogus: 4, [RIASEC_QUESTIONS[1].id]: 99, [RIASEC_QUESTIONS[2].id]: -1 },
    page: 999,
  });
  const parsed = parseRiasecDraft(mixed, PAGE_COUNT);
  assert.ok(parsed);
  assert.deepEqual(parsed.answers, { [q1]: 2 });
  assert.equal(parsed.page, PAGE_COUNT - 1);
});

test("loadRiasecDraft migrates unfinished guest draft into authenticated user slot", () => {
  const storage = new MemoryStorage();
  const q1 = RIASEC_QUESTIONS[0].id;
  const q2 = RIASEC_QUESTIONS[1].id;
  saveRiasecDraft(storage, null, { [q1]: 4, [q2]: 1 }, 2, PAGE_COUNT, 1700000100000);

  const loaded = loadRiasecDraft(storage, "user-42", PAGE_COUNT);
  assert.equal(loaded.migratedFromGuest, true);
  assert.ok(loaded.draft);
  assert.deepEqual(loaded.draft.answers, { [q1]: 4, [q2]: 1 });
  assert.equal(loaded.draft.page, 2);
  assert.equal(storage.getItem(RIASEC_GUEST_DRAFT_KEY), null);
  assert.ok(storage.getItem(riasecDraftKey("user-42")));
});

test("saveRiasecDraft removes empty page-0 state and clearRiasecDraft deletes stored draft", () => {
  const storage = new MemoryStorage();
  const q1 = RIASEC_QUESTIONS[0].id;
  saveRiasecDraft(storage, null, { [q1]: 2 }, 0, PAGE_COUNT);
  assert.ok(storage.getItem(RIASEC_GUEST_DRAFT_KEY));

  // Clearing answers on page 0 removes the draft cleanly
  const savedEmpty = saveRiasecDraft(storage, null, {}, 0, PAGE_COUNT);
  assert.equal(savedEmpty, false);
  assert.equal(storage.getItem(RIASEC_GUEST_DRAFT_KEY), null);

  saveRiasecDraft(storage, "u-1", { [q1]: 1 }, 1, PAGE_COUNT);
  assert.ok(storage.getItem(riasecDraftKey("u-1")));
  clearRiasecDraft(storage, "u-1");
  assert.equal(storage.getItem(riasecDraftKey("u-1")), null);
});

test("firstIncompletePage locates the earliest page with unanswered items", () => {
  const answers: Record<string, number> = {};
  for (let i = 0; i < 12; i += 1) {
    answers[RIASEC_QUESTIONS[i].id] = 2;
  }
  assert.equal(countCompletedAnswers(answers), 12);
  assert.equal(firstIncompletePage(answers, PAGE_SIZE), 2);
});

test("saveSubmittedRiasecAnswers stores complete submissions for post-result editing and migrates guest submissions", () => {
  const storage = new MemoryStorage();
  const partial = { [RIASEC_QUESTIONS[0].id]: 3 };
  assert.equal(saveSubmittedRiasecAnswers(storage, null, partial), false);

  const complete = Object.fromEntries(RIASEC_QUESTIONS.map((q, idx) => [q.id, idx % 5]));
  assert.equal(saveSubmittedRiasecAnswers(storage, null, complete), true);

  const loaded = loadSubmittedRiasecAnswers(storage, "user-99");
  assert.deepEqual(loaded, complete);
  assert.ok(storage.getItem(riasecSubmittedKey("user-99")));

  clearSubmittedRiasecAnswers(storage, "user-99");
  assert.equal(loadSubmittedRiasecAnswers(storage, "user-99"), null);
});
