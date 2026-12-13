import assert from "node:assert/strict";
import test from "node:test";
import type { Combo, Major, MajorGroup, Program, School, Subject } from "../../src/domain/types";
import {
  computeEffectiveAdmissionScore,
  estimateCutoffProbability,
  evaluateMcdmComparison,
  evaluateMajorsMcdm,
  evaluateProgramsMcdm,
  evaluateSchoolsMcdm,
  studentTCdf,
  type McdmCriterionDefinition,
} from "../../src/services/comparison-mcdm.engine";
import { buildMajorComparisonReport } from "../../src/services/major-comparison.engine";
import { buildUniversityComparisonReport } from "../../src/services/school-comparison.engine";
import type { ProgramView } from "../../src/services/program.service";

test("[MCDM Math] studentTCdf matches exact statistical reference tables and symmetry", () => {
  assert.equal(studentTCdf(0, 5), 0.5);
  // Chuẩn bảng phân phối Student-t: t_{0.95, df=3} = 2.353363, t_{0.975, df=10} = 2.228139
  assert.ok(Math.abs(studentTCdf(2.353363, 3) - 0.95) < 1e-4, "df=3, t=2.3534 phải xấp xỉ 0.95");
  assert.ok(Math.abs(studentTCdf(2.228139, 10) - 0.975) < 1e-4, "df=10, t=2.2281 phải xấp xỉ 0.975");
  // Đối xứng: F(-t) + F(t) = 1
  for (const t of [0.5, 1.25, 2.75, 4.0]) {
    const sum = studentTCdf(-t, 6) + studentTCdf(t, 6);
    assert.ok(Math.abs(sum - 1) < 1e-6, `Đối xứng bị lệch tại t=${t}: ${sum}`);
  }
});

test("[MCDM Scoring] MOET 2023+ linear priority tapering works across all thresholds", () => {
  // Dưới 22.5 -> hưởng trọn 100% ưu tiên gốc (KV1 0.75 + UT2 1.0 = 1.75)
  const below = computeEffectiveAdmissionScore(21.0, "KV1", "UT2");
  assert.equal(below.basePriority, 1.75);
  assert.equal(below.appliedPriority, 1.75);
  assert.equal(below.effectiveScore, 22.75);

  // Đúng mốc 26.25 -> (30 - 26.25) / 7.5 = 0.5 -> hưởng đúng 50% mức ưu tiên gốc (KV1 0.75 + UT1 2.0 = 2.75 -> 1.38)
  const mid = computeEffectiveAdmissionScore(26.25, "KV1", "UT1");
  assert.equal(mid.basePriority, 2.75);
  assert.equal(mid.appliedPriority, 1.38);
  assert.equal(mid.effectiveScore, 27.63);

  // Chạm trần 30.0 -> ưu tiên áp dụng = 0, không vượt 30
  const max = computeEffectiveAdmissionScore(30.0, "KV1", "UT1");
  assert.equal(max.appliedPriority, 0);
  assert.equal(max.effectiveScore, 30);
});

test("[MCDM Forecast] Empirical Bayes volatility distinguishes stable vs volatile cutoff series and clamps short-series spikes", () => {
  // Cùng điểm chuẩn 2025 = 25.00 và cùng điểm thí sinh = 25.60, nhưng ngành ổn định có xác suất đỗ cao hơn và dải 80% hẹp hơn
  const stable = estimateCutoffProbability(
    [
      { year: 2022, score: 25.0 },
      { year: 2023, score: 25.02 },
      { year: 2024, score: 24.98 },
      { year: 2025, score: 25.0 },
    ],
    25.6,
  )!;

  const volatile = estimateCutoffProbability(
    [
      { year: 2022, score: 22.5 },
      { year: 2023, score: 26.5 },
      { year: 2024, score: 23.0 },
      { year: 2025, score: 25.0 },
    ],
    25.6,
  )!;

  assert.ok(stable.volatilitySigma < volatile.volatilitySigma, "Ngành ổn định phải có σ nhỏ hơn ngành biến động mạnh");
  assert.ok(
    (stable.probability ?? 0) > (volatile.probability ?? 0),
    "Cùng Δ = +0.60 nhưng ngành ổn định phải có xác suất đỗ cao hơn ngành dao động mạnh",
  );
  assert.ok(
    stable.interval80[1] - stable.interval80[0] < volatile.interval80[1] - volatile.interval80[0],
    "Khoảng tin cậy 80% của ngành ổn định phải hẹp hơn",
  );

  // Chuỗi 2 năm nhảy mạnh (21 -> 25) phải bị Empirical Bayes co cụm và kẹp biên độ, không ngoại suy thành 29
  const shortSpike = estimateCutoffProbability(
    [
      { year: 2024, score: 21.0 },
      { year: 2025, score: 25.0 },
    ],
    25.5,
  )!;
  assert.ok(shortSpike.predictedCutoff <= 26.25, `Dự báo chuỗi ngắn bị overfit quá mức: ${shortSpike.predictedCutoff}`);
});

test("[MCDM Core] Shannon Entropy, TOPSIS Closeness, Pareto Dominance, Missing-Data Safety & Sensitivity Analysis", () => {
  const criteria: McdmCriterionDefinition[] = [
    { id: "tuition", label: "Học phí", shortLabel: "Học phí", direction: "cost", domainMin: 10, domainMax: 100, defaultUserWeight: 3, description: "" },
    { id: "prob", label: "Xác suất đỗ", shortLabel: "Cơ hội đỗ", direction: "benefit", domainMin: 0, domainMax: 100, defaultUserWeight: 3, description: "" },
    { id: "constant", label: "Tiêu chí đồng nhất", shortLabel: "Đồng nhất", direction: "benefit", domainMin: 0, domainMax: 10, defaultUserWeight: 3, description: "" },
  ];

  // A trội tuyệt đối so với B (rẻ hơn hẳn & xác suất đỗ cao hơn hẳn); C ngang ngửa A về học phí nhưng xác suất thấp hơn A
  const result = evaluateMcdmComparison({
    criteria,
    alternatives: [
      { id: "A", label: "Trường A", values: { tuition: 20, prob: 90, constant: 4 } },
      { id: "B", label: "Trường B", values: { tuition: 65, prob: 40, constant: 4 } },
      { id: "C", label: "Trường C", values: { tuition: 22, prob: 60, constant: 4 } },
    ],
  });

  assert.equal(result.comparable, true);
  // Tiêu chí đồng nhất (4, 4, 4) phải bị loại tự động (active = false, combinedWeight = 0)
  const constWeight = result.weights.find((w) => w.criterionId === "constant")!;
  assert.equal(constWeight.active, false);
  assert.equal(constWeight.combinedWeight, 0);

  // Tổng trọng số hoạt động = 1.0
  const sumW = result.weights.filter((w) => w.active).reduce((s, w) => s + w.combinedWeight, 0);
  assert.ok(Math.abs(sumW - 1) < 1e-3, `Tổng trọng số phải bằng 1, nhận ${sumW}`);

  // A phải xếp #1 với C* = 1.0, tối ưu Pareto và trội cả B lẫn C
  assert.equal(result.rankings[0].id, "A");
  assert.equal(result.rankings[0].closenessScore, 1);
  assert.equal(result.rankings[0].paretoStatus, "optimal");
  assert.deepEqual(result.paretoFrontierIds, ["A"]);
  assert.equal(result.rankings.find((r) => r.id === "B")?.paretoStatus, "dominated");
  assert.equal(result.rankings.find((r) => r.id === "B")?.closenessScore, 0);
  assert.equal(result.sensitivity.stabilityPercent, 100);

  // Kiểm thử an toàn dữ liệu khuyết: Phương án thiếu học phí (null) KHÔNG được giả làm 0đ và KHÔNG được trội Pareto phương án đủ dữ liệu
  const missingSafe = evaluateMcdmComparison({
    criteria: criteria.slice(0, 2),
    alternatives: [
      { id: "valid-cheap", label: "Rẻ & đủ DL", values: { tuition: 20, prob: 75 } },
      { id: "valid-exp", label: "Đắt & đủ DL", values: { tuition: 80, prob: 70 } },
      { id: "missing-fee", label: "Thiếu học phí", values: { tuition: null, prob: 85 } },
    ],
  });
  const missingRow = missingSafe.rankings.find((r) => r.id === "missing-fee")!;
  const cheapRow = missingSafe.rankings.find((r) => r.id === "valid-cheap")!;
  assert.equal(missingRow.dataCoveragePercent, 50);
  assert.deepEqual(missingRow.missingCriteriaLabels, ["Học phí"]);
  assert.equal(missingRow.dominatesIds.includes("valid-cheap"), false, "Thiếu dữ liệu không bao giờ được trội Pareto phương án đủ dữ liệu");
  assert.equal(cheapRow.paretoStatus, "optimal");

  // Kiểm thử độ nhạy ±20% phát hiện đúng tình huống sát nút có thể đảo hạng
  const closeTradeoff = evaluateMcdmComparison({
    criteria: criteria.slice(0, 2),
    alternatives: [
      { id: "cheap", label: "Học phí rẻ", values: { tuition: 18, prob: 55 } },
      { id: "safe", label: "Đỗ chắc hơn", values: { tuition: 62, prob: 92 } },
    ],
    userWeights: { tuition: 3.1, prob: 3.0 },
  });
  assert.deepEqual(closeTradeoff.paretoFrontierIds.sort(), ["cheap", "safe"]);
  assert.ok(closeTradeoff.sensitivity.totalScenarios === 4);
  assert.ok(closeTradeoff.sensitivity.stabilityPercent < 100, "Hai phương án sát nút phải phát hiện nhạy với ±20% trọng số");
});

test("[MCDM Adapters & Bug Fixes] Program/School/Major comparison engines integrate TOPSIS + Pareto and unify diff normalization", () => {
  const s1: School = {
    id: "hust",
    slug: "hust",
    code: "BKA",
    name: "Đại học Bách khoa Hà Nội",
    shortName: "ĐHBK HN",
    type: "cong-lap",
    region: "bac",
    city: "Hà Nội",
    campuses: ["Cơ sở 1"],
    highlight: "",
    website: "https://hust.edu.vn",
    logoUrl: null,
    description: "",
    scholarships: "",
  };
  const s2: School = {
    ...s1,
    id: "fpt",
    slug: "fpt",
    code: "FPT",
    name: "Trường Đại học FPT",
    shortName: "ĐH FPT",
    type: "tu-thuc",
    campuses: ["Hà Nội", "TP.HCM", "Đà Nẵng"],
  };
  const mIt: Major = {
    id: "cntt",
    slug: "cntt",
    code: "7480201",
    name: "Công nghệ thông tin",
    groupId: "cntt",
    riasec: ["I", "C", "R"],
    summary: "",
    description: "",
  };
  const mMkt: Major = {
    id: "mkt",
    slug: "mkt",
    code: "7340115",
    name: "Marketing",
    groupId: "kinh-te",
    riasec: ["E", "A", "C"],
    summary: "",
    description: "",
  };
  const p1: Program = {
    id: "p-bka",
    slug: "p-bka",
    schoolId: "hust",
    majorId: "cntt",
    name: "Công nghệ thông tin",
    admissionCode: "IT1",
    trainingType: "Chính quy",
    campus: "Hà Nội",
    combos: ["A00", "A01"],
    cutoffs: [{ year: 2025, score: 27.5 }, { year: 2024, score: 27.2 }],
    altCutoffs: [],
    tuitionAvg: 28,
    durationYears: 4,
    quota: 300,
    competition: "Cao",
    methods: [{ name: "THPT", desc: "", requirement: "", tag: "THPT" }],
    overview: "",
    updatedAt: "2026-03",
    source: "Đề án",
  };
  const p2: Program = {
    ...p1,
    id: "p-fpt",
    slug: "p-fpt",
    schoolId: "fpt",
    majorId: "cntt",
    admissionCode: "FPT-IT",
    combos: ["A00", "A01", "D01", "D07"],
    cutoffs: [{ year: 2025, score: 22.5 }, { year: 2024, score: 22.0 }],
    tuitionAvg: 65,
    quota: 500,
    methods: [
      { name: "THPT", desc: "", requirement: "", tag: "THPT" },
      { name: "Học bạ", desc: "", requirement: "", tag: "Học bạ" },
    ],
  };

  // 1. Program Compare Adapter với điểm thí sinh 25.0 KV1 (cộng +0.5 -> 25.5đ)
  const views: ProgramView[] = [
    { program: p1, school: s1, major: mIt, latestCutoff: 27.5, cutoffMethod: "thpt", fit: null },
    { program: p2, school: s2, major: mIt, latestCutoff: 22.5, cutoffMethod: "thpt", fit: null },
  ];
  const progMcdm = evaluateProgramsMcdm(views, { scoreProfile: { rawScore: 25.0, area: "KV1", object: "NONE" } });
  assert.equal(progMcdm.effectiveScore?.effectiveScore, 25.5);
  assert.equal(progMcdm.analysis.comparable, true);
  assert.ok((progMcdm.probabilitiesByProgramId["p-fpt"]?.probability ?? 0) > 0.85);
  assert.ok((progMcdm.probabilitiesByProgramId["p-bka"]?.probability ?? 1) < 0.2);

  // 2. School Comparison Report tự động đính kèm decisionAnalysis
  const schoolReport = buildUniversityComparisonReport({
    requestedIds: ["hust", "fpt"],
    missingIds: [],
    inputs: [
      { school: s1, programs: [p1] },
      { school: s2, programs: [p2] },
    ],
  });
  assert.ok(schoolReport.decisionAnalysis?.comparable);
  assert.equal(schoolReport.decisionAnalysis?.rankings.length, 2);

  // 3. Major Comparison Report đính kèm decisionAnalysis & fix bug diff trên listItems khác chữ hoa/khoảng trắng
  const groups = new Map<string, MajorGroup>([
    ["cntt", { id: "cntt", slug: "cntt", name: "CNTT", icon: "cpu", tone: "teal" }],
    ["kinh-te", { id: "kinh-te", slug: "kinh-te", name: "Kinh tế", icon: "briefcase", tone: "accent" }],
  ]);
  const majorReport = buildMajorComparisonReport({
    requestedIds: ["cntt", "mkt"],
    missingIds: [],
    inputs: [
      {
        major: mIt,
        group: groups.get("cntt")!,
        career: null,
        programs: [p1],
        schoolsMap: new Map([[s1.id, s1]]),
        combosMap: new Map<string, Combo>(),
        subjectsMap: new Map<string, Subject>(),
        profile: {
          majorId: "cntt",
          englishName: "IT",
          specialAdmissionNotes: null,
          prosSummary: ["Cơ hội việc làm rộng mở"],
          consSummary: [],
          sourceLabel: "Test",
          sourceUrl: null,
          verificationStatus: "verified",
          updatedAt: "2026-03-01",
        },
      },
      {
        major: mMkt,
        group: groups.get("kinh-te")!,
        career: null,
        programs: [{ ...p2, majorId: "mkt" }],
        schoolsMap: new Map([[s2.id, s2]]),
        combosMap: new Map<string, Combo>(),
        subjectsMap: new Map<string, Subject>(),
        profile: {
          majorId: "mkt",
          englishName: "Marketing",
          specialAdmissionNotes: null,
          prosSummary: ["  cơ hội   việc làm rộng mở "],
          consSummary: [],
          sourceLabel: "Test",
          sourceUrl: null,
          verificationStatus: "verified",
          updatedAt: "2026-03-01",
        },
      },
    ],
  });
  const prosRow = majorReport.rows.find((r) => r.config.code === "major_advantages")!;
  assert.equal(prosRow.hasDifference, false, "listItems giống nhau sau chuẩn hóa tiếng Việt/khoảng trắng không được đánh dấu khác biệt");
  assert.ok(majorReport.decisionAnalysis?.comparable);
  assert.equal(evaluateMajorsMcdm(majorReport).rankings.length, 2);
});
