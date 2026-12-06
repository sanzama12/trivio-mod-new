import { test } from "node:test";
import assert from "node:assert/strict";
import { repositories } from "../repositories";
import type { Program, School } from "../../src/domain/types";
import type { SchoolComparisonProfileRecord } from "../../src/domain/school-comparison";
import { buildUniversityComparisonReport, classifyInstitutionKind } from "../../src/services/school-comparison.engine";
import { invalidateSchoolComparisonCache, sanitizeSchoolCompareIds, schoolComparisonService } from "../../src/services/school-comparison.service";
import { buildDeterministicFallbackInsight } from "../../src/services/school-comparison-ai.service";
import { scoreSchoolSearchMatch } from "../../src/lib/school-compare-utils";

const mkSchool = (id: string, patch: Partial<School> = {}): School => ({
  id,
  slug: id,
  code: id.toUpperCase(),
  name: `Trường Đại học ${id.toUpperCase()}`,
  shortName: `ĐH ${id.toUpperCase()}`,
  type: "cong-lap",
  region: "bac",
  city: "Hà Nội",
  campuses: ["Cơ sở chính Hà Nội"],
  founded: 1960,
  students: 25000,
  highlight: "Đào tạo đa ngành định hướng nghiên cứu.",
  website: `https://${id}.edu.vn`,
  logoUrl: null,
  description: "",
  scholarships: "Học bổng khuyến khích học tập theo học kỳ.",
  ...patch,
});

const mkProgram = (id: string, schoolId: string, patch: Partial<Program> = {}): Program => ({
  id,
  slug: id,
  schoolId,
  majorId: "cntt",
  name: "Chương trình chuẩn",
  admissionCode: id.toUpperCase(),
  trainingType: "Chính quy",
  campus: "Hà Nội",
  combos: ["A00", "A01"],
  cutoffs: [{ year: 2025, score: 25.5 }],
  altCutoffs: [],
  tuitionMin: 20,
  tuitionMax: 30,
  durationYears: 4,
  quota: 200,
  competition: "Trung bình",
  methods: [{ name: "Xét điểm thi THPT", desc: "", requirement: "", tag: "THPT" }],
  overview: "",
  updatedAt: "2026-03",
  source: "Đề án tuyển sinh",
  ...patch,
});

const mkProfile = (
  schoolId: string,
  patch: Partial<SchoolComparisonProfileRecord> = {},
): SchoolComparisonProfileRecord => ({
  schoolId,
  dataYear: 2025,
  headquartersAddress: null,
  tuitionIncreasePolicy: null,
  mandatoryOtherFees: null,
  accreditationStatus: null,
  accreditationValidUntil: null,
  rankingsSummary: null,
  rankingSystem: null,
  rankingYear: null,
  facultyCount: null,
  phdRatioPercent: null,
  facultyReportYear: null,
  researchHighlights: null,
  internationalCooperation: null,
  employmentRatePercent: null,
  employmentSurveyYear: null,
  employmentSurveyScope: null,
  enterprisePartnersSummary: null,
  internshipSupportSummary: null,
  campusAreaDesc: null,
  facilitiesSummary: null,
  sportsLmsSummary: null,
  scholarshipPolicyDetail: null,
  financialAidSummary: null,
  hasDormitory: null,
  dormitoryCostMinVnd: null,
  dormitoryCostMaxVnd: null,
  dormitoryCapacity: null,
  dormitoryDetails: null,
  campusServicesSummary: null,
  studentClubsSummary: null,
  startupExchangeSummary: null,
  studentSatisfactionSummary: null,
  publicTransportSummary: null,
  admissionPortalUrl: null,
  sourceLabel: null,
  sourceUrl: null,
  verificationStatus: "verified",
  updatedAt: "2026-03-01",
  ...patch,
});

test("BR-01: sanitizeSchoolCompareIds deduplicates, preserves order, and caps at 3 schools", () => {
  assert.deepEqual(
    sanitizeSchoolCompareIds(["hust", "neu", "hust", " ", "ftu", "ueh", "rmit"]),
    ["hust", "neu", "ftu"],
  );
});

test("BR-03 & BR-04: tuition ranges normalize to VND and overlapping ranges never claim strict financial advantage", () => {
  const sA = mkSchool("a");
  const sB = mkSchool("b");

  // 1. Chồng lấn: [20..35] triệu vs [25..40] triệu -> phải gắn "overlapping"
  const overlapReport = buildUniversityComparisonReport({
    requestedIds: ["a", "b"],
    missingIds: [],
    inputs: [
      { school: sA, programs: [mkProgram("p1", "a", { tuitionMin: 20, tuitionMax: 35 })] },
      { school: sB, programs: [mkProgram("p2", "b", { tuitionMin: 25, tuitionMax: 40 })] },
    ],
  });
  const overlapRow = overlapReport.rows.find((r) => r.config.code === "tuition_annual_range")!;
  assert.equal(overlapRow.cells[0].numericMin, 20_000_000);
  assert.equal(overlapRow.cells[0].numericMax, 35_000_000);
  assert.equal(overlapRow.cells[0].evaluation, "overlapping");
  assert.equal(overlapRow.cells[1].evaluation, "overlapping");
  assert.match(overlapReport.charts.tuitionOverlapNote ?? "", /chồng lấn/i);

  // 2. Không chồng lấn: [15..22] triệu vs [35..50] triệu -> Trường A có lợi thế tài chính rõ rệt
  const strictReport = buildUniversityComparisonReport({
    requestedIds: ["a", "b"],
    missingIds: [],
    inputs: [
      { school: sA, programs: [mkProgram("p1", "a", { tuitionMin: 15, tuitionMax: 22 })] },
      { school: sB, programs: [mkProgram("p2", "b", { tuitionMin: 35, tuitionMax: 50 })] },
    ],
  });
  const strictRow = strictReport.rows.find((r) => r.config.code === "tuition_annual_range")!;
  assert.equal(strictRow.cells[0].evaluation, "advantage");
  assert.equal(strictRow.cells[1].evaluation, "disadvantage");
  assert.equal(strictReport.charts.tuitionRanges[0].hasStrictAdvantage, true);
});

test("BR-05 & BR-06: cutoffs require same year compatibility and neutral criteria never assign superiority", () => {
  const olderPublic = mkSchool("pub", { type: "cong-lap", founded: 1956, students: 40000 });
  const newerPrivate = mkSchool("prv", { type: "tu-thuc", founded: 2006, students: 12000 });

  // Khác năm công bố (2025 vs 2024) -> Không thể so sánh trực tiếp
  const mismatchYearReport = buildUniversityComparisonReport({
    requestedIds: ["pub", "prv"],
    missingIds: [],
    inputs: [
      { school: olderPublic, programs: [mkProgram("p1", "pub", { cutoffs: [{ year: 2025, score: 28 }] })] },
      { school: newerPrivate, programs: [mkProgram("p2", "prv", { cutoffs: [{ year: 2024, score: 22 }] })] },
    ],
  });

  const cutoffRow = mismatchYearReport.rows.find((r) => r.config.code === "admission_thpt_cutoff_range")!;
  assert.equal(cutoffRow.comparable, false);
  assert.match(cutoffRow.incompatibilityReason ?? "", /Không thể so sánh trực tiếp/);
  assert.equal(cutoffRow.cells[0].evaluation, "neutral");
  assert.equal(cutoffRow.cells[1].evaluation, "neutral");

  // Các tiêu chí trung lập bắt buộc (năm thành lập, quy mô SV, loại hình, phương thức)
  for (const code of ["overview_founded", "overview_students", "overview_type", "admission_methods_list"]) {
    const row = mismatchYearReport.rows.find((r) => r.config.code === code)!;
    assert.equal(row.cells[0].evaluation, "neutral", `${code} cell 0 must stay neutral`);
    assert.equal(row.cells[1].evaluation, "neutral", `${code} cell 1 must stay neutral`);
  }
});

test("BR-07 & BR-08: missing data never converts to 0, never penalizes school, and annual cost requires official tuition", () => {
  const complete = mkSchool("full", { city: "Hà Nội" });
  const incomplete = mkSchool("empty", { founded: 0, students: 0, scholarships: "", campuses: [], website: "" });

  const report = buildUniversityComparisonReport({
    requestedIds: ["full", "empty"],
    missingIds: [],
    inputs: [
      { school: complete, programs: [mkProgram("p1", "full", { tuitionMin: 20, tuitionMax: 25 })] },
      { school: incomplete, programs: [mkProgram("p2", "empty", { tuitionMin: 0, tuitionMax: 0, quota: 0, cutoffs: [] })] },
    ],
  });

  const studentsRow = report.rows.find((r) => r.config.code === "overview_students")!;
  assert.equal(studentsRow.cells[1].numericMin, null);
  assert.equal(studentsRow.cells[1].status, "no_data");
  assert.equal(studentsRow.cells[1].evaluation, "missing");

  const tuitionRow = report.rows.find((r) => r.config.code === "tuition_annual_range")!;
  assert.equal(tuitionRow.cells[1].status, "unpublished");
  assert.equal(tuitionRow.cells[1].evaluation, "missing");

  const annualRow = report.rows.find((r) => r.config.code === "total_estimated_annual_cost")!;
  assert.equal(annualRow.cells[0].status, "estimated");
  assert.equal(annualRow.cells[1].status, "no_data");
  assert.equal(annualRow.cells[1].numericMin, null);
  assert.equal(annualRow.cells[1].evaluation, "missing");
});

test("BR-09: employment rate compares advantage only when survey year and scope match", () => {
  const s1 = mkSchool("s1");
  const s2 = mkSchool("s2");

  const incompatible = buildUniversityComparisonReport({
    requestedIds: ["s1", "s2"],
    missingIds: [],
    inputs: [
      {
        school: s1,
        programs: [mkProgram("p1", "s1")],
        profile: mkProfile("s1", { employmentRatePercent: 96, employmentSurveyYear: 2025, employmentSurveyScope: "Sau 12 tháng" }),
      },
      {
        school: s2,
        programs: [mkProgram("p2", "s2")],
        profile: mkProfile("s2", { employmentRatePercent: 90, employmentSurveyYear: 2023, employmentSurveyScope: "Sau 6 tháng" }),
      },
    ],
  });
  const empBad = incompatible.rows.find((r) => r.config.code === "employment_rate")!;
  assert.equal(empBad.comparable, false);
  assert.equal(empBad.cells[0].evaluation, "neutral");

  const compatible = buildUniversityComparisonReport({
    requestedIds: ["s1", "s2"],
    missingIds: [],
    inputs: [
      {
        school: s1,
        programs: [mkProgram("p1", "s1")],
        profile: mkProfile("s1", { employmentRatePercent: 96, employmentSurveyYear: 2025, employmentSurveyScope: "Sau 12 tháng" }),
      },
      {
        school: s2,
        programs: [mkProgram("p2", "s2")],
        profile: mkProfile("s2", { employmentRatePercent: 89, employmentSurveyYear: 2025, employmentSurveyScope: "Sau 12 tháng" }),
      },
    ],
  });
  const empGood = compatible.rows.find((r) => r.config.code === "employment_rate")!;
  assert.equal(empGood.comparable, true);
  assert.equal(empGood.cells[0].evaluation, "advantage");
});

test("Section 5: institution kind distinguishes university, branch, campus, academy and accent-insensitive search ranks accurately", () => {
  assert.equal(classifyInstitutionKind({ name: "Phân hiệu Đại học Đà Nẵng tại Kon Tum", shortName: "UDN Kon Tum" }), "phan-hieu");
  assert.equal(classifyInstitutionKind({ name: "Học viện Công nghệ Bưu chính Viễn thông (Cơ sở TP.HCM)", shortName: "PTIT HCM" }), "co-so");
  assert.equal(classifyInstitutionKind({ name: "Học viện Tài chính", shortName: "AOF" }), "hoc-vien");
  assert.equal(classifyInstitutionKind({ name: "Đại học Bách khoa Hà Nội", shortName: "HUST" }), "truong-dai-hoc");
  assert.equal(classifyInstitutionKind({ name: "Trường Cao đẳng Kỹ thuật Cao Thắng", shortName: "CTEC" }), "truong-cao-dang");

  const hust = mkSchool("hust", { code: "BKA", name: "Đại học Bách khoa Hà Nội", shortName: "Bách khoa HN" });
  const other = mkSchool("other", { code: "XYZ", name: "Trường Đại học Xây dựng", shortName: "Xây dựng" });
  assert.ok(scoreSchoolSearchMatch(hust, "BKA") > scoreSchoolSearchMatch(hust, "bach khoa"));
  assert.ok(scoreSchoolSearchMatch(hust, "bach khoa") > 0);
  assert.equal(scoreSchoolSearchMatch(other, "BKA"), 0);
});

test("BR-10: schoolComparisonService handles missingIds gracefully and AI fallback produces objective insight without external LLM", async (t) => {
  invalidateSchoolComparisonCache();
  const s1 = mkSchool("hust", { code: "BKA", city: "Hà Nội" });
  const s2 = mkSchool("dut", { code: "DDK", city: "Đà Nẵng", region: "trung" });

  t.mock.method(repositories.schools, "findAll", async () => [s1, s2]);
  t.mock.method(repositories.programs, "findBySchool", async (id: string) => [
    mkProgram(`${id}-p1`, id, { tuitionMin: id === "dut" ? 16 : 26, tuitionMax: id === "dut" ? 20 : 32 }),
  ]);
  t.mock.method(repositories.schoolComparisonProfiles, "findBySchoolIds", async () => new Map());

  const report = await schoolComparisonService.compare(["hust", "deleted-school-id", "dut", "hust"]);
  assert.deepEqual(report.schools.map((s) => s.id), ["hust", "dut"]);
  assert.deepEqual(report.missingIds, ["deleted-school-id"]);
  assert.equal(report.groups.length, 10);

  const fallback = buildDeterministicFallbackInsight(report);
  assert.equal(fallback.generatedBy, "deterministic-fallback");
  assert.equal(fallback.schoolBreakdowns.length, 2);
  assert.match(fallback.financialAdvantage, /ĐH DUT/);
  assert.equal(/https?:\/\//i.test(fallback.overview + fallback.conclusion), false);
});
