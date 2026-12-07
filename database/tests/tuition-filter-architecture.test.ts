import { test } from "node:test";
import assert from "node:assert/strict";
import { NextRequest } from "next/server";
import { repositories } from "../repositories";
import { programService } from "../../src/services/program.service";
import { ProgramController } from "../../src/controllers/program.controller";
import { CatalogController } from "../../src/controllers/catalog.controller";
import { QuizAssessmentController } from "../../src/controllers/quiz-assessment.controller";
import { V1CatalogController } from "../../src/controllers/v1/catalog.controller";
import { extractStudentQuerySignals, runSmartCatalogRetrieval } from "../../src/services/chat-smart-engine";
import { normalizeMajorRecommendationRequest } from "../../src/services/major-recommendation.service";
import { riasecAssessmentService } from "../../src/services/riasec-assessment.service";
import { parseRiasecRecommendationOptions } from "../../src/services/riasec-major-suggestion.service";
import {
  filterAndSortSchoolExplorerPrograms,
  matchesTuitionBudgetCeiling,
  matchesTuitionRange,
  parseMajorDirectoryFilters,
  parseSchoolDirectoryFilters,
} from "../../src/services/program.filters";
import { normalizeVi } from "../../src/lib/text";
import type { Major, MajorGroup, Program, School } from "../../src/domain/types";

const group: MajorGroup = {
  id: "cntt",
  slug: "cntt",
  name: "Máy tính và CNTT",
  icon: "cpu",
  tone: "success",
};

const majorIt: Major = {
  id: "maj-it",
  slug: "cong-nghe-thong-tin",
  code: "7480201",
  name: "Công nghệ thông tin",
  groupId: "cntt",
  riasec: ["I", "R", "C"],
  summary: "Kỹ thuật phần mềm và hệ thống thông tin",
  description: "Đào tạo lập trình, hệ thống và dữ liệu",
};

const makeSchool = (id: string, name: string): School => ({
  id,
  slug: id,
  code: id.toUpperCase(),
  name,
  shortName: id.toUpperCase(),
  type: "cong-lap",
  region: "bac",
  city: "Hà Nội",
  campuses: ["Hà Nội"],
  highlight: "",
  website: "https://example.edu.vn",
  logoUrl: null,
  description: "",
  scholarships: "",
});

const makeProgram = (id: string, schoolId: string, tuitionAvg: number, score = 25): Program => ({
  id,
  slug: id,
  schoolId,
  majorId: majorIt.id,
  name: `CNTT (${id})`,
  admissionCode: id.toUpperCase(),
  trainingType: "Chính quy",
  campus: "Hà Nội",
  combos: ["A00", "A01"],
  cutoffs: [{ year: 2025, score }],
  altCutoffs: [],
  tuitionAvg,
  durationYears: 4,
  quota: 100,
  competition: "Cao",
  methods: [{ name: "Điểm thi THPT", tag: "THPT", key: "thpt", desc: "", requirement: "" }],
  overview: "",
  updatedAt: "2026-01-01",
  source: "Đề án tuyển sinh",
});

const BOUNDARY_SCHOOLS: School[] = [
  makeSchool("s-missing", "Đại học Chưa Công Bố Học Phí"),
  makeSchool("s-below-15", "Đại học Học Phí 14.5 Triệu"),
  makeSchool("s-exact-15", "Đại học Học Phí Đúng 15 Triệu"),
  makeSchool("s-mid-22", "Đại học Học Phí 22.5 Triệu"),
  makeSchool("s-exact-30", "Đại học Học Phí Đúng 30 Triệu"),
  makeSchool("s-above-30", "Đại học Học Phí 30.5 Triệu"),
  makeSchool("s-exact-50", "Đại học Học Phí Đúng 50 Triệu"),
  makeSchool("s-above-50", "Đại học Học Phí 65 Triệu"),
];

const BOUNDARY_PROGRAMS: Program[] = [
  makeProgram("p-missing", "s-missing", 0, 26),
  makeProgram("p-below-15", "s-below-15", 14.5, 25.5),
  makeProgram("p-exact-15", "s-exact-15", 15, 25),
  makeProgram("p-mid-22", "s-mid-22", 22.5, 24.5),
  makeProgram("p-exact-30", "s-exact-30", 30, 24),
  makeProgram("p-above-30", "s-above-30", 30.5, 23.5),
  makeProgram("p-exact-50", "s-exact-50", 50, 23),
  makeProgram("p-above-50", "s-above-50", 65, 22.5),
];

function mockCatalogFixtures(t: test.TestContext) {
  t.mock.method(repositories.schools, "findAll", async () => BOUNDARY_SCHOOLS);
  t.mock.method(repositories.majors, "findAll", async () => [majorIt]);
  t.mock.method(repositories.majors, "findGroups", async () => [group]);
  t.mock.method(repositories.programs, "findAll", async () => BOUNDARY_PROGRAMS);
  t.mock.method(repositories.catalog, "findDiscoveryCatalog", async () => ({
    groups: [group],
    majors: [majorIt],
    schools: BOUNDARY_SCHOOLS,
    stats: {
      totalPrograms: BOUNDARY_PROGRAMS.length,
      totalSchools: BOUNDARY_SCHOOLS.length,
      programCountByGroup: { cntt: BOUNDARY_PROGRAMS.length },
      schoolCountByGroup: { cntt: BOUNDARY_SCHOOLS.length },
      programCountByMajor: { [majorIt.id]: BOUNDARY_PROGRAMS.length },
      schoolCountByMajor: { [majorIt.id]: BOUNDARY_SCHOOLS.length },
    },
  }));
}

test("program search tuition boundaries: below, exact threshold, above, and missing tuition (0)", async (t) => {
  mockCatalogFixtures(t);

  // Half-open [min, max) observed behavior on /chuong-trinh & /api/programs:
  // - missing tuition (0) is ALWAYS excluded by hasTuitionData(0) === false
  // - duoi-15: [0, 15) with >0 check -> includes 14.5, excludes 0 and 15
  const under15 = await programService.search({ tuition: "duoi-15", pageSize: 20 });
  assert.deepEqual(
    under15.items.map((v) => v.program.id),
    ["p-below-15"],
  );

  // - 15-30: [15, 30) -> includes 15 and 22.5, excludes 30 and 30.5
  const r15To30 = await programService.search({ tuition: "15-30", pageSize: 20 });
  assert.deepEqual(
    r15To30.items.map((v) => v.program.id),
    ["p-exact-15", "p-mid-22"],
  );

  // - 30-50: [30, 50) -> includes 30 and 30.5, excludes 50
  const r30To50 = await programService.search({ tuition: "30-50", pageSize: 20 });
  assert.deepEqual(
    r30To50.items.map((v) => v.program.id),
    ["p-exact-30", "p-above-30"],
  );

  // - tren-50: [50, Infinity) -> includes exact 50 and 65
  const over50 = await programService.search({ tuition: "tren-50", pageSize: 20 });
  assert.deepEqual(
    over50.items.map((v) => v.program.id),
    ["p-exact-50", "p-above-50"],
  );
});

test("school directory (schoolOnly: true) vs filtered school search preserve exact observed boundary behavior", async (t) => {
  mockCatalogFixtures(t);

  // /truong uses schoolOnly: true (observed closed [min, max] with tuitionAvg > 0):
  // - duoi-15 includes 14.5 AND exact 15, while still excluding missing tuition (0)
  const dirUnder15 = await programService.searchSchools({ tuition: "duoi-15" }, { schoolOnly: true });
  assert.deepEqual(
    dirUnder15.items.map((s) => s.id),
    ["s-below-15", "s-exact-15"],
  );

  // - 15-30 on /truong includes exact 15, 22.5, AND exact 30; excludes 30.5 and 0
  const dir15To30 = await programService.searchSchools({ tuition: "15-30" }, { schoolOnly: true });
  assert.deepEqual(
    dir15To30.items.map((s) => s.id),
    ["s-exact-15", "s-mid-22", "s-exact-30"],
  );

  // Non-schoolOnly (/api/v1/schools?filtered=1) uses program-level applyFilters ([min, max)):
  const api15To30 = await programService.searchSchools({ tuition: "15-30" });
  assert.deepEqual(
    api15To30.items.map((s) => s.id),
    ["s-exact-15", "s-mid-22"],
  );
});

test("HTTP controller entry points GET /api/programs and GET /api/v1/programs preserve response shape and tuition boundaries", async (t) => {
  mockCatalogFixtures(t);

  const reqLegacy = new NextRequest("http://localhost:3000/api/programs?tuition=15-30&sort=hoc-phi-tang&pageSize=10");
  const resLegacy = await ProgramController.searchPrograms(reqLegacy);
  assert.equal(resLegacy.status, 200);
  assert.match(resLegacy.headers.get("Cache-Control") ?? "", /stale-while-revalidate/);
  const jsonLegacy = (await resLegacy.json()) as { items: { program: { id: string } }[]; total: number };
  assert.equal(jsonLegacy.total, 2);
  assert.deepEqual(
    jsonLegacy.items.map((v) => v.program.id),
    ["p-exact-15", "p-mid-22"],
  );

  const reqV1 = new NextRequest("http://localhost:3000/api/v1/programs?tuition=30-50&limit=10");
  const resV1 = await V1CatalogController.programs(reqV1);
  assert.equal(resV1.status, 200);
  const jsonV1 = (await resV1.json()) as {
    data: { program: { id: string } }[];
    meta: { total: number; limit: number };
  };
  assert.equal(jsonV1.meta.total, 2);
  assert.deepEqual(
    jsonV1.data.map((v) => v.program.id),
    ["p-exact-30", "p-above-30"],
  );
});

test("chatbot budgetMaxMillion handles annual threshold inclusively (<=) and ignores semester suffix without conversion", () => {
  const qAnnual = "Tìm ngành CNTT học phí dưới 30 triệu/năm";
  const sigAnnual = extractStudentQuerySignals(qAnnual, ` ${normalizeVi(qAnnual).toLowerCase()} `);
  assert.equal(sigAnnual.budgetMaxMillion, 30);

  const retrieval = runSmartCatalogRetrieval({
    rawQuestion: qAnnual,
    normQuestion: ` ${normalizeVi(qAnnual).toLowerCase()} `,
    catalog: {
      schools: BOUNDARY_SCHOOLS,
      majors: [majorIt],
      programs: BOUNDARY_PROGRAMS,
    },
    majorIds: [majorIt.id],
    schoolIds: [],
  });
  // Observed behavior: p.tuitionAvg > 30 is excluded; exact 30 and missing tuition (0) are NOT excluded!
  const returnedIds = new Set(retrieval.items.map((x) => x.programId));
  assert.equal(returnedIds.has("p-mid-22"), true);
  assert.equal(returnedIds.has("p-exact-30"), true);
  assert.equal(returnedIds.has("p-missing"), true);
  assert.equal(returnedIds.has("p-above-30"), false);

  // Semester fee check: "15 triệu/học kỳ" is parsed literally as 15 (not multiplied by 2)
  const qSemester = "Ngành CNTT học phí khoảng 15 triệu/học kỳ";
  const sigSemester = extractStudentQuerySignals(qSemester, ` ${normalizeVi(qSemester).toLowerCase()} `);
  assert.equal(sigSemester.budgetMaxMillion, 15);
  assert.equal(matchesTuitionBudgetCeiling(30, 30), true);
  assert.equal(matchesTuitionBudgetCeiling(30.01, 30), false);
  assert.equal(matchesTuitionBudgetCeiling(0, 30), true);
});

test("single authoritative tuition rule and extracted school explorer business filter preserve all boundary cases", () => {
  // Default half-open [min, max) vs inclusiveMax [min, max]
  assert.equal(matchesTuitionRange(0, "duoi-15"), false);
  assert.equal(matchesTuitionRange(0, "duoi-15", { inclusiveMax: true }), false);
  assert.equal(matchesTuitionRange(14.99, "duoi-15"), true);
  assert.equal(matchesTuitionRange(15, "duoi-15"), false);
  assert.equal(matchesTuitionRange(15, "duoi-15", { inclusiveMax: true }), true);
  assert.equal(matchesTuitionRange(30, "15-30"), false);
  assert.equal(matchesTuitionRange(30, "15-30", { inclusiveMax: true }), true);
  assert.equal(matchesTuitionRange(50, "tren-50"), true);

  const explorerItems = BOUNDARY_PROGRAMS.map((program) => ({ program, major: majorIt }));
  const explorerFiltered = filterAndSortSchoolExplorerPrograms(explorerItems, {
    selectedTuition: "15-30",
    scoreBracket: "24-27",
    sortBy: "tuition-asc",
  });
  // SchoolProgramsExplorer uses inclusiveMax: true ([15, 30]) and scoreBracket [24, 27)
  assert.deepEqual(
    explorerFiltered.map((x) => x.program.id),
    ["p-exact-15", "p-mid-22", "p-exact-30"],
  );

  // Directory URL filter helpers preserve alias normalization and school-only scoping
  const schoolFilters = parseSchoolDirectoryFilters({
    region: "bac",
    type: "cong-lap",
    tuition: "15-30",
    groups: "cntt", // must be ignored at school directory level
  });
  assert.deepEqual(schoolFilters.regions, ["bac"]);
  assert.deepEqual(schoolFilters.types, ["cong-lap"]);
  assert.equal(schoolFilters.tuition, "15-30");
  assert.deepEqual(schoolFilters.groups, []);

  const majorFilters = parseMajorDirectoryFilters({
    group: "cntt",
    region: "nam",
    combo: "A00,A01",
    type: "tu-thuc",
  });
  assert.deepEqual(majorFilters.groups, ["cntt"]);
  assert.deepEqual(majorFilters.regions, ["nam"]);
  assert.deepEqual(majorFilters.combos, ["A00", "A01"]);
  assert.deepEqual(majorFilters.types, ["tu-thuc"]);
});

test("assessment, recommendation, and comparison MVC boundaries preserve contracts and rules", async (t) => {
  // 1. Unified RIASEC report options parser handles both query-string and JSON array inputs
  assert.deepEqual(
    parseRiasecRecommendationOptions({
      jobZones: "0, 3, 4, 6, abc",
      fitTiers: "best,okay,invalid",
      override200Cap: "1",
    }),
    { jobZones: [3, 4], fitTiers: ["BEST", "OKAY"], override200Cap: true },
  );
  assert.deepEqual(
    parseRiasecRecommendationOptions({
      jobZones: [2, 5, 9],
      fitTiers: ["GOOD", "NOPE"],
      override200Cap: false,
    }),
    { jobZones: [2, 5], fitTiers: ["GOOD"], override200Cap: false },
  );

  // 2. Major recommendation request normalizer enforces ID regex, caps, and behavior toggles
  const recWithoutSaved = normalizeMajorRecommendationRequest({
    groupIds: ["cntt", "cntt", "INVALID UPPER"],
    behaviorProgramIds: ["prog-1", "prog-2"],
    useSavedBehavior: false,
    limit: 6,
    query: "  Kỹ thuật phần mềm  ",
  });
  assert.equal(recWithoutSaved.usedSavedBehavior, false);
  assert.deepEqual(recWithoutSaved.input.groupIds, ["cntt"]);
  assert.deepEqual(recWithoutSaved.input.behaviorProgramIds, []);
  assert.equal(recWithoutSaved.input.query, "Kỹ thuật phần mềm");
  assert.equal(recWithoutSaved.limit, 6);

  // 3. Active RIASEC vector resolver prefers explicit valid vector, falls back to latest VALID history
  const explicitScores = await riasecAssessmentService.resolveActiveRiasecScores({
    explicitRaw: "12,18,6,8,10,14",
    owner: null,
  });
  assert.deepEqual(explicitScores, { R: 12, I: 18, A: 6, S: 8, E: 10, C: 14 });
  // Flat profile must be rejected
  assert.equal(
    await riasecAssessmentService.resolveActiveRiasecScores({
      explicitRaw: "10,10,10,10,10,10",
      owner: null,
    }),
    null,
  );

  // 4. QuizAssessmentController.getOccupationDetail preserves HTTP 400 and 404 contracts
  const missingCodeRes = await QuizAssessmentController.getOccupationDetail(
    new NextRequest("http://localhost:3000/api/v1/quiz/occupation-detail"),
  );
  assert.equal(missingCodeRes.status, 400);
  const missingBody = (await missingCodeRes.json()) as { error: { code: string } };
  assert.equal(missingBody.error.code, "MISSING_CODE");

  const invalidCodeRes = await QuizAssessmentController.getOccupationDetail(
    new NextRequest("http://localhost:3000/api/v1/quiz/occupation-detail?code=INVALID"),
  );
  assert.equal(invalidCodeRes.status, 404);

  // 5. CatalogController.listMajors delegates pagination to catalogService.searchMajorsPaginated
  mockCatalogFixtures(t);
  t.mock.method(repositories.catalog, "findDiscoveryStats", async () => ({
    totalPrograms: BOUNDARY_PROGRAMS.length,
    totalSchools: BOUNDARY_SCHOOLS.length,
    programCountByGroup: { cntt: BOUNDARY_PROGRAMS.length },
    schoolCountByGroup: { cntt: BOUNDARY_SCHOOLS.length },
    programCountByMajor: { [majorIt.id]: BOUNDARY_PROGRAMS.length },
    schoolCountByMajor: { [majorIt.id]: BOUNDARY_SCHOOLS.length },
  }));
  const majorsRes = await CatalogController.listMajors(
    new NextRequest("http://localhost:3000/api/majors?group=cntt&page=1&limit=5"),
  );
  assert.equal(majorsRes.status, 200);
  const majorsJson = (await majorsRes.json()) as { total: number; page: number; pageCount: number };
  assert.equal(majorsJson.total, 1);
  assert.equal(majorsJson.page, 1);
  assert.equal(majorsJson.pageCount, 1);
});


