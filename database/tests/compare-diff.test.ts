import assert from "node:assert/strict";
import test from "node:test";
import {
  COMPARE_TONES,
  normalizeDiffSignature,
  resolveRowDiffTones,
  signatureForComparisonCell,
} from "../../src/lib/compare-diff";

test("[Compare Diff] identical values across 2 or 3 columns stay neutral (hasDifference = false)", () => {
  const twoSame = resolveRowDiffTones([
    normalizeDiffSignature("Công lập"),
    normalizeDiffSignature("Công lập"),
  ]);
  assert.equal(twoSame.hasDifference, false);
  assert.deepEqual(
    twoSame.assignments.map((a) => a.kind),
    ["same", "same"],
  );

  const threeSame = resolveRowDiffTones(["4:4", "4:4", "4:4"]);
  assert.equal(threeSame.hasDifference, false);
  assert.deepEqual(
    threeSame.assignments.map((a) => a.kind),
    ["same", "same", "same"],
  );

  const allMissing = resolveRowDiffTones([null, null, null]);
  assert.equal(allMissing.hasDifference, false);
  assert.deepEqual(
    allMissing.assignments.map((a) => a.kind),
    ["same", "same", "same"],
  );
});

test("[Compare Diff] 2 or 3 distinct values get distinct contrasting tones per column", () => {
  const twoDiff = resolveRowDiffTones([
    normalizeDiffSignature("Hà Nội"),
    normalizeDiffSignature("TP. Hồ Chí Minh"),
  ]);
  assert.equal(twoDiff.hasDifference, true);
  assert.equal(twoDiff.assignments[0].kind, "diff");
  assert.equal(twoDiff.assignments[1].kind, "diff");
  assert.equal(twoDiff.assignments[0].tone.name, COMPARE_TONES[0].name);
  assert.equal(twoDiff.assignments[1].tone.name, COMPARE_TONES[1].name);
  assert.notEqual(twoDiff.assignments[0].tone.diffCell, twoDiff.assignments[1].tone.diffCell);

  const threeDiff = resolveRowDiffTones(["15:25", "28:40", "55:80"]);
  assert.equal(threeDiff.hasDifference, true);
  assert.deepEqual(
    threeDiff.assignments.map((a) => (a.kind === "diff" ? a.tone.name : a.kind)),
    ["emerald", "sky", "amber"],
  );
});

test("[Compare Diff] 3 columns where 2 match and 1 differs share tone on matching items and contrast the differing item", () => {
  const firstTwoSame = resolveRowDiffTones([
    normalizeDiffSignature("Công lập"),
    normalizeDiffSignature("Công lập"),
    normalizeDiffSignature("Tư thục"),
  ]);
  assert.equal(firstTwoSame.hasDifference, true);
  assert.deepEqual(
    firstTwoSame.assignments.map((a) => (a.kind === "diff" ? a.tone.name : a.kind)),
    ["emerald", "emerald", "amber"],
  );

  const lastTwoSame = resolveRowDiffTones([
    normalizeDiffSignature("Tư thục"),
    normalizeDiffSignature("Công lập"),
    normalizeDiffSignature("Công lập"),
  ]);
  assert.equal(lastTwoSame.hasDifference, true);
  assert.deepEqual(
    lastTwoSame.assignments.map((a) => (a.kind === "diff" ? a.tone.name : a.kind)),
    ["emerald", "sky", "sky"],
  );
});

test("[Compare Diff] missing cell in a differing row receives muted missing style instead of a false accent color", () => {
  const mixedMissing = resolveRowDiffTones(["15000000:25000000", null, "35000000:50000000"]);
  assert.equal(mixedMissing.hasDifference, true);
  assert.deepEqual(
    mixedMissing.assignments.map((a) => (a.kind === "diff" ? a.tone.name : a.kind)),
    ["emerald", "missing", "amber"],
  );

  assert.equal(
    signatureForComparisonCell({
      displayValue: "Chưa có dữ liệu",
      evaluation: "missing",
    }),
    null,
  );
  assert.equal(
    signatureForComparisonCell({
      displayValue: "15 – 30 triệu / năm",
      numericMin: 15_000_000,
      numericMax: 30_000_000,
      evaluation: "neutral",
    }),
    "15000000:30000000",
  );
});
