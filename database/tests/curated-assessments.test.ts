import assert from "node:assert/strict";
import test from "node:test";
import {
  APTITUDE_SCHOOL_FIT_ASSESSMENT,
  BIG_FIVE_ASSESSMENT,
  getCuratedAssessment,
  scoreCuratedAssessment,
} from "../../src/domain/curated-assessments";

const VALID_GROUP_IDS = new Set([
  "cntt",
  "kinh-te",
  "y-duoc",
  "ky-thuat",
  "xa-hoi",
  "nghe-thuat",
  "giao-duc",
  "nong-lam",
]);

test("Big Five Mini-IPIP has 20 balanced items with exact reverse-keyed scoring", () => {
  assert.equal(BIG_FIVE_ASSESSMENT.questions.length, 20);
  assert.equal(new Set(BIG_FIVE_ASSESSMENT.questions.map((q) => q.id)).size, 20);

  const reverseCount = BIG_FIVE_ASSESSMENT.questions.filter((q) => q.reverse).length;
  assert.equal(reverseCount, 11);

  for (const dim of BIG_FIVE_ASSESSMENT.dimensions) {
    assert.equal(
      BIG_FIVE_ASSESSMENT.questions.filter((q) => q.dimension === dim.id).length,
      4,
    );
    for (const groupId of dim.relatedGroupIds) {
      assert.ok(VALID_GROUP_IDS.has(groupId), `Unknown groupId ${groupId}`);
    }
  }

  // Maxing Openness (1 positive = 4, 3 reversed = 0) while keeping others neutral (2)
  const answers = Object.fromEntries(
    BIG_FIVE_ASSESSMENT.questions.map((q) => {
      if (q.dimension === "O") return [q.id, q.reverse ? 0 : 4];
      return [q.id, 2];
    }),
  );
  const scored = scoreCuratedAssessment(BIG_FIVE_ASSESSMENT, answers)!;
  assert.ok(scored);
  assert.equal(scored.isFlatProfile, false);
  const openness = scored.scores.find((s) => s.dimension.id === "O")!;
  assert.equal(openness.mean, 5);
  assert.equal(openness.percent, 100);
  assert.equal(scored.topDimensions[0]?.dimension.id, "O");
  assert.equal(scored.recommendedGroupScores[0]?.groupId, "cntt");
});

test("Aptitude & School Fit assessment has 24 balanced items and rejects incomplete or flat ranking", () => {
  assert.equal(APTITUDE_SCHOOL_FIT_ASSESSMENT.questions.length, 24);
  assert.equal(new Set(APTITUDE_SCHOOL_FIT_ASSESSMENT.questions.map((q) => q.id)).size, 24);

  for (const dim of APTITUDE_SCHOOL_FIT_ASSESSMENT.dimensions) {
    assert.equal(
      APTITUDE_SCHOOL_FIT_ASSESSMENT.questions.filter((q) => q.dimension === dim.id).length,
      4,
    );
    for (const groupId of dim.relatedGroupIds) {
      assert.ok(VALID_GROUP_IDS.has(groupId), `Unknown groupId ${groupId}`);
    }
  }

  assert.equal(scoreCuratedAssessment(APTITUDE_SCHOOL_FIT_ASSESSMENT, {}), null);

  const flatAnswers = Object.fromEntries(
    APTITUDE_SCHOOL_FIT_ASSESSMENT.questions.map((q) => [q.id, 2]),
  );
  const flatResult = scoreCuratedAssessment(APTITUDE_SCHOOL_FIT_ASSESSMENT, flatAnswers)!;
  assert.equal(flatResult.isFlatProfile, true);
  assert.deepEqual(flatResult.topDimensions, []);
  assert.deepEqual(flatResult.recommendedGroupScores, []);

  assert.ok(getCuratedAssessment("big-five"));
  assert.ok(getCuratedAssessment("nang-luc-chon-truong"));
  assert.equal(getCuratedAssessment("unknown-slug"), undefined);
});
