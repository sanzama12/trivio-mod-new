/**
 * KIỂM THỬ CHUẨN HÓA BIG FIVE OCEAN — IPIP-BFM-50 (Đầy đủ toàn bộ Mục 26.1 – 26.8)
 */
import assert from "node:assert/strict";
import test from "node:test";
import {
  BIGFIVE_ANSWERS,
  BIGFIVE_ASSESSMENT_VERSION,
  BIGFIVE_ITEM_COUNT,
  BIGFIVE_ITEMS_PER_TRAIT,
  BIGFIVE_QUESTIONS,
  type IpipRawFactor,
} from "../../src/domain/bigfive-questions";
import {
  BIGFIVE_TRAIT_META,
  IPIP_RAW_ORDER,
  OCEAN_ORDER,
  type BigFiveResultRecord,
} from "../../src/domain/bigfive";
import {
  bigFiveRecordToResult,
  convertEsToNeuroticism,
  normalizeBigFiveScore,
  scoreBigFiveAnswers,
  scoreBigFiveItem,
  validateBigFiveAnswers,
} from "../../src/services/bigfive.service";
import { bigFiveAssessmentService } from "../../src/services/bigfive-assessment.service";
import type { AssessmentResultRecord } from "../../src/domain/onet-riasec";
import type { Major } from "../../src/domain/types";
import { repositories } from "../repositories";

function allWithValue(val: number): Record<string, number> {
  return Object.fromEntries(BIGFIVE_QUESTIONS.map((q) => [q.id, val]));
}

/* ───────────────────────── 26.1. CẤU TRÚC BỘ CÂU HỎI ───────────────────────── */

test("[26.1 Structure] IPIP-BFM-50 has exact 50 items, 10 per group, 26 (+) and 24 (-), matching official IPIP key", () => {
  assert.equal(BIGFIVE_QUESTIONS.length, 50);
  assert.equal(BIGFIVE_ITEM_COUNT, 50);
  assert.equal(BIGFIVE_ITEMS_PER_TRAIT, 10);
  assert.equal(new Set(BIGFIVE_QUESTIONS.map((q) => q.id)).size, 50);
  assert.equal(new Set(BIGFIVE_QUESTIONS.map((q) => q.order)).size, 50);

  for (const factor of IPIP_RAW_ORDER) {
    assert.equal(
      BIGFIVE_QUESTIONS.filter((q) => q.factor === factor).length,
      10,
      `Nhóm ${factor} phải có đúng 10 câu`,
    );
  }

  assert.equal(BIGFIVE_QUESTIONS.filter((q) => q.direction === "+").length, 26);
  assert.equal(BIGFIVE_QUESTIONS.filter((q) => q.direction === "-").length, 24);

  // Đối chiếu 1-1 bảng khóa chính thức từ ipip.ori.org/new_ipip-50-item-scale.htm
  const expectedKey: Record<IpipRawFactor, { plus: number[]; minus: number[] }> = {
    O: { plus: [5, 15, 25, 35, 40, 45, 50], minus: [10, 20, 30] },
    C: { plus: [3, 13, 23, 33, 43, 48], minus: [8, 18, 28, 38] },
    E: { plus: [1, 11, 21, 31, 41], minus: [6, 16, 26, 36, 46] },
    A: { plus: [7, 17, 27, 37, 42, 47], minus: [2, 12, 22, 32] },
    ES: { plus: [9, 19], minus: [4, 14, 24, 29, 34, 39, 44, 49] },
  };

  for (const factor of IPIP_RAW_ORDER) {
    const plusOrders = BIGFIVE_QUESTIONS.filter((q) => q.factor === factor && q.direction === "+")
      .map((q) => q.order)
      .sort((a, b) => a - b);
    const minusOrders = BIGFIVE_QUESTIONS.filter((q) => q.factor === factor && q.direction === "-")
      .map((q) => q.order)
      .sort((a, b) => a - b);
    assert.deepEqual(plusOrders, expectedKey[factor].plus, `Sai khóa (+) cho nhóm ${factor}`);
    assert.deepEqual(minusOrders, expectedKey[factor].minus, `Sai khóa (-) cho nhóm ${factor}`);
  }

  assert.deepEqual(
    BIGFIVE_ANSWERS.map((a) => a.value),
    [1, 2, 3, 4, 5],
  );
});

/* ───────────────────────── 26.2. KIỂM THỬ ĐẢO ĐIỂM ───────────────────────── */

test("[26.2 Reverse Scoring] positive and negative items follow exact IPIP 1-5 and 6-x rules", () => {
  assert.equal(scoreBigFiveItem(1, "+"), 1);
  assert.equal(scoreBigFiveItem(2, "+"), 2);
  assert.equal(scoreBigFiveItem(3, "+"), 3);
  assert.equal(scoreBigFiveItem(4, "+"), 4);
  assert.equal(scoreBigFiveItem(5, "+"), 5);

  assert.equal(scoreBigFiveItem(1, "-"), 5);
  assert.equal(scoreBigFiveItem(2, "-"), 4);
  assert.equal(scoreBigFiveItem(3, "-"), 3);
  assert.equal(scoreBigFiveItem(4, "-"), 2);
  assert.equal(scoreBigFiveItem(5, "-"), 1);
});

/* ───────────────────────── 26.3. KIỂM THỬ TỔNG ĐIỂM ───────────────────────── */

test("[26.3 Total Raw Scores] matches every mathematical check vector in Section 26.3", () => {
  // 1. Toàn bộ chọn 3 -> tất cả bằng 30
  const all3 = scoreBigFiveAnswers(allWithValue(3))!;
  assert.deepEqual(all3.rawScores, { E: 30, A: 30, C: 30, ES: 30, O: 30 });
  assert.deepEqual(all3.oceanRaw, { O: 30, C: 30, E: 30, A: 30, N: 30 });
  assert.equal(all3.validity.status, "REVIEW_RECOMMENDED");
  assert.equal(all3.validity.allSameAnswer, true);

  // 2. Toàn bộ chọn 5 -> O=38, C=34, E=30, A=34, ES=18, N=42
  const all5 = scoreBigFiveAnswers(allWithValue(5))!;
  assert.equal(all5.oceanRaw.O, 38);
  assert.equal(all5.oceanRaw.C, 34);
  assert.equal(all5.oceanRaw.E, 30);
  assert.equal(all5.oceanRaw.A, 34);
  assert.equal(all5.rawScores.ES, 18);
  assert.equal(all5.oceanRaw.N, 42);
  assert.equal(all5.validity.status, "REVIEW_RECOMMENDED");

  // 3. Toàn bộ chọn 1 -> O=22, C=26, E=30, A=26, ES=42, N=18
  const all1 = scoreBigFiveAnswers(allWithValue(1))!;
  assert.equal(all1.oceanRaw.O, 22);
  assert.equal(all1.oceanRaw.C, 26);
  assert.equal(all1.oceanRaw.E, 30);
  assert.equal(all1.oceanRaw.A, 26);
  assert.equal(all1.rawScores.ES, 42);
  assert.equal(all1.oceanRaw.N, 18);

  // 4. Chọn 5 cho mọi câu thuận (+) và 1 cho mọi câu nghịch (-) -> tất cả gốc = 50, ES = 50, N = 10
  const maxRaw = scoreBigFiveAnswers(
    Object.fromEntries(BIGFIVE_QUESTIONS.map((q) => [q.id, q.direction === "+" ? 5 : 1])),
  )!;
  assert.deepEqual(maxRaw.rawScores, { E: 50, A: 50, C: 50, ES: 50, O: 50 });
  assert.deepEqual(maxRaw.oceanRaw, { O: 50, C: 50, E: 50, A: 50, N: 10 });
  assert.deepEqual(maxRaw.oceanNormalized, { O: 100, C: 100, E: 100, A: 100, N: 0 });
  assert.equal(maxRaw.validity.status, "VALID");

  // 5. Chọn 1 cho mọi câu thuận (+) và 5 cho mọi câu nghịch (-) -> tất cả gốc = 10, ES = 10, N = 50
  const minRaw = scoreBigFiveAnswers(
    Object.fromEntries(BIGFIVE_QUESTIONS.map((q) => [q.id, q.direction === "+" ? 1 : 5])),
  )!;
  assert.deepEqual(minRaw.rawScores, { E: 10, A: 10, C: 10, ES: 10, O: 10 });
  assert.deepEqual(minRaw.oceanRaw, { O: 10, C: 10, E: 10, A: 10, N: 50 });
  assert.deepEqual(minRaw.oceanNormalized, { O: 0, C: 0, E: 0, A: 0, N: 100 });
  assert.equal(minRaw.validity.status, "VALID");
});

/* ───────────────────────── 26.4 & 26.5. CHUẨN HÓA & NEUROTICISM ───────────────────────── */

test("[26.4 & 26.5 Normalization & ES->N] exact Min-Max 10..50 -> 0..100 and ES + N complementarity", () => {
  assert.equal(normalizeBigFiveScore(10), 0);
  assert.equal(normalizeBigFiveScore(20), 25);
  assert.equal(normalizeBigFiveScore(30), 50);
  assert.equal(normalizeBigFiveScore(40), 75);
  assert.equal(normalizeBigFiveScore(50), 100);

  assert.equal(convertEsToNeuroticism(10), 50);
  assert.equal(convertEsToNeuroticism(30), 30);
  assert.equal(convertEsToNeuroticism(50), 10);

  for (let es = 10; es <= 50; es += 1) {
    const n = convertEsToNeuroticism(es);
    assert.equal(es + n, 60);
    const esNorm = normalizeBigFiveScore(es);
    const nNorm = normalizeBigFiveScore(n);
    assert.ok(Math.abs(esNorm + nNorm - 100) < 1e-9, `ES_norm(${es}) + N_norm(${n}) phải bằng 100`);
  }
});

/* ───────────────────────── 26.6. DỮ LIỆU KHÔNG HỢP LỆ ───────────────────────── */

test("[26.6 Invalid Inputs] rejects missing, duplicate, unknown ID, out-of-range, non-number, and wrong version", () => {
  const valid = allWithValue(3);

  // Thiếu câu hỏi
  const missing = { ...valid };
  delete missing["BFM-50"];
  const rMissing = validateBigFiveAnswers(missing);
  assert.equal(rMissing.ok, false);
  if (!rMissing.ok) {
    assert.equal(rMissing.code, "INCOMPLETE_ANSWERS");
    assert.deepEqual(rMissing.missingQuestionIds, ["BFM-50"]);
  }

  // Trùng câu hỏi (mảng)
  const dupArr = [
    ...BIGFIVE_QUESTIONS.map((q) => ({ questionId: q.id, value: 3 })),
    { questionId: "BFM-01", value: 4 },
  ];
  const rDup = validateBigFiveAnswers(dupArr);
  assert.equal(rDup.ok, false);
  if (!rDup.ok) assert.equal(rDup.code, "DUPLICATE_QUESTION");

  // Sai ID
  const rUnknown = validateBigFiveAnswers({ ...valid, "FAKE-01": 3 });
  assert.equal(rUnknown.ok, false);
  if (!rUnknown.ok) assert.equal(rUnknown.code, "UNKNOWN_QUESTION");

  // Ngoài phạm vi 1–5 (0, 6, âm, thập phân, NaN, chuỗi)
  for (const badVal of [0, 6, -1, 2.5, Number.NaN, "3" as unknown as number]) {
    const rBad = validateBigFiveAnswers({ ...valid, "BFM-05": badVal });
    assert.equal(rBad.ok, false);
    if (!rBad.ok) assert.equal(rBad.code, "OUT_OF_RANGE");
    assert.equal(scoreBigFiveAnswers({ ...valid, "BFM-05": badVal }), null);
  }

  // Sai phiên bản
  const rVer = validateBigFiveAnswers(valid, "wrong-version-v9");
  assert.equal(rVer.ok, false);
  if (!rVer.ok) assert.equal(rVer.code, "VERSION_MISMATCH");
});

/* ───────────────────────── 26.7 & 26.8. TÍCH HỢP, PHÂN QUYỀN & QUY TẮC HƯỚNG NGHIỆP ───────────────────────── */

test("[26.7 & 26.8 Integration] offline submit, retake preserves history, strict ownership, and non-mutating Holland integration", async (t) => {
  const bigFiveStore = new Map<string, BigFiveResultRecord>();
  const hollandRecord: AssessmentResultRecord = {
    id: "riasec-fixed-1",
    userId: "user-A",
    subject: "user:user-A",
    scores: { R: 14, I: 19, A: 6, S: 5, E: 8, C: 15 },
    maxScore: 20,
    answered: 30,
    status: "VALID",
    invalidReason: null,
    answers: null,
    assessmentVersion: "onet-mini-ip-30-vi-v1",
    scoringModelVersion: "onet-mini-ip-sum-0-20-v1",
    onetDataVersion: "onet-31.0",
    mappingVersion: "vn-onet-31.0-v1",
    summarySnapshot: {
      code: ["I", "C", "R"],
      ranking: ["I", "C", "R", "E", "A", "S"],
      topOccupationCodes: ["15-1252.00"],
      topMajorIds: ["maj-it"],
      topMajorNames: ["Công nghệ thông tin"],
    },
    completedAt: "2026-12-01T10:00:00.000Z",
  };

  t.mock.method(repositories.bigFiveDrafts, "delete", async () => true);
  t.mock.method(repositories.bigFiveResults, "create", async (rec: BigFiveResultRecord) => {
    bigFiveStore.set(rec.id, structuredClone(rec));
    return structuredClone(rec);
  });
  t.mock.method(
    repositories.bigFiveResults,
    "listByOwner",
    async (owner: { userId?: string | null; subject: string }) =>
      [...bigFiveStore.values()]
        .filter((r) => (owner.userId ? r.userId === owner.userId || r.subject === owner.subject : r.userId === null && r.subject === owner.subject))
        .sort((a, b) => Date.parse(b.completedAt) - Date.parse(a.completedAt)),
  );
  t.mock.method(
    repositories.bigFiveResults,
    "findByIdForOwner",
    async (id: string, owner: { userId?: string | null; subject: string }) => {
      const rec = bigFiveStore.get(id);
      if (!rec) return null;
      const owns = owner.userId ? rec.userId === owner.userId || rec.subject === owner.subject : rec.userId === null && rec.subject === owner.subject;
      return owns ? structuredClone(rec) : null;
    },
  );
  t.mock.method(
    repositories.bigFiveResults,
    "deleteForOwner",
    async (id: string, owner: { userId?: string | null; subject: string }) => {
      const rec = bigFiveStore.get(id);
      if (!rec) return false;
      const owns = owner.userId ? rec.userId === owner.userId || rec.subject === owner.subject : rec.userId === null && rec.subject === owner.subject;
      if (!owns) return false;
      bigFiveStore.delete(id);
      return true;
    },
  );
  t.mock.method(
    repositories.assessmentResults,
    "listByOwner",
    async (owner: { userId?: string | null; subject: string }) => (owner.userId === "user-A" ? [hollandRecord] : []),
  );
  t.mock.method(repositories.onetOccupations, "findAll", async () => [
    {
      code: "15-1252.00",
      titleEn: "Software Developers",
      titleVi: "Kỹ sư phát triển phần mềm",
      descriptionEn: "Develop software",
      descriptionVi: null,
      scores: { R: 3.5, I: 6.5, A: 2.2, S: 1.8, E: 2.5, C: 5.5 },
      jobZone: 4,
      highPointCodes: ["I", "C", "R"] as const,
      dataVersion: "onet-31.0",
      sourceUpdatedAt: "2026-02",
    },
  ]);
  t.mock.method(repositories.majorOccupations, "findAll", async () => [
    {
      majorId: "maj-it",
      onetSocCode: "15-1252.00",
      relationType: "direct" as const,
      evidence: "Chuẩn đầu ra CNTT",
      cipRefs: ["11.0701"],
      verificationStatus: "verified" as const,
      mappingVersion: "vn-onet-31.0-v1",
    },
  ]);
  t.mock.method(repositories.catalog, "findDiscoveryCatalog", async () => ({
    groups: [{ id: "cntt", slug: "cntt", name: "CNTT", icon: "cpu", tone: "teal" }],
    majors: [
      {
        id: "maj-it",
        slug: "cong-nghe-thong-tin",
        code: "7480201",
        name: "Công nghệ thông tin",
        groupId: "cntt",
        riasec: [],
        summary: "",
        description: "",
      } as Major,
    ],
    schools: [],
    stats: {
      programCountByMajor: { "maj-it": 5 },
      schoolCountByMajor: { "maj-it": 4 },
      programCountByGroup: { cntt: 5 },
      schoolCountByGroup: { cntt: 4 },
      totalPrograms: 5,
      totalSchools: 4,
    },
  }));
  t.mock.method(repositories.catalog, "findSchoolSearchRows", async () => []);

  // 1. User A nộp lần 1 -> nhận kết quả OCEAN chính xác + đọc kết quả Holland nguyên bản
  const answers1 = Object.fromEntries(
    BIGFIVE_QUESTIONS.map((q, idx) => [q.id, q.factor === "O" && q.direction === "+" ? 5 : (idx % 4) + 1]),
  );
  const run1 = await bigFiveAssessmentService.submitAssessment(
    { rawAnswers: answers1, assessmentVersion: BIGFIVE_ASSESSMENT_VERSION },
    { userId: "user-A", subject: "user:user-A" },
  );
  assert.equal(run1.ok, true);
  if (!run1.ok) return;

  // Kiểm tra tái dựng từ DB record tối giản khớp tuyệt đối
  const rebuilt = bigFiveRecordToResult(run1.record);
  assert.deepEqual(rebuilt.oceanRaw, run1.result.oceanRaw);
  assert.deepEqual(rebuilt.oceanNormalized, run1.result.oceanNormalized);

  // Tích hợp Holland: giữ nguyên điểm Holland, giữ nguyên ngành Holland xác minh
  assert.equal(run1.hollandContext.hasHollandResult, true);
  assert.deepEqual(run1.hollandContext.latestHollandResult?.scores, hollandRecord.scores);
  assert.equal(run1.hollandContext.hollandVerifiedMajors[0]?.major.id, "maj-it");

  // 2. User A làm lại lần 2 -> tạo bản ghi mới, không ghi đè bản ghi 1
  const answers2 = Object.fromEntries(BIGFIVE_QUESTIONS.map((q) => [q.id, q.direction === "+" ? 4 : 2]));
  const run2 = await bigFiveAssessmentService.submitAssessment(
    { rawAnswers: answers2, assessmentVersion: BIGFIVE_ASSESSMENT_VERSION },
    { userId: "user-A", subject: "user:user-A" },
  );
  assert.equal(run2.ok, true);
  if (!run2.ok) return;
  assert.notEqual(run2.resultId, run1.resultId);
  assert.equal((await bigFiveAssessmentService.listHistory({ userId: "user-A", subject: "user:user-A" })).length, 2);

  // 3. Phân quyền chặt: User B không đọc và không xóa được kết quả Big Five của User A
  assert.equal(
    await bigFiveAssessmentService.getResultDetail(run1.resultId, { userId: "user-B", subject: "user:user-B" }),
    null,
  );
  assert.equal(
    await bigFiveAssessmentService.deleteResult(run1.resultId, { userId: "user-B", subject: "user:user-B" }),
    false,
  );

  // User B chưa làm Holland -> không ép tạo danh sách ngành giả lập
  const runB = await bigFiveAssessmentService.submitAssessment(
    { rawAnswers: answers2, assessmentVersion: BIGFIVE_ASSESSMENT_VERSION },
    { userId: "user-B", subject: "user:user-B" },
  );
  assert.equal(runB.ok, true);
  if (!runB.ok) return;
  assert.equal(runB.hollandContext.hasHollandResult, false);
  assert.deepEqual(runB.hollandContext.hollandVerifiedMajors, []);

  // User A xóa được bản ghi của chính mình
  assert.equal(
    await bigFiveAssessmentService.deleteResult(run1.resultId, { userId: "user-A", subject: "user:user-A" }),
    true,
  );

  // 4. Quy tắc nghiệp vụ 26.8: mô tả Big Five không chứa từ tuyệt đối / phần trăm phù hợp ngành / chẩn đoán
  for (const trait of OCEAN_ORDER) {
    const meta = BIGFIVE_TRAIT_META[trait];
    const combined = `${meta.meaning} ${meta.higherEndDescription} ${meta.lowerEndDescription} ${meta.studyEnvironmentHigher} ${meta.studyEnvironmentLower}`;
    assert.equal(/\b(luôn luôn|chắc chắn|không bao giờ)\b/i.test(combined), false, `Không dùng ngôn ngữ tuyệt đối ở ${trait}`);
    assert.equal(/%\s*phù hợp/i.test(combined), false, `Không tạo % phù hợp ngành ở ${trait}`);
  }
});
