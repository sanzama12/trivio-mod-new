import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { RIASEC_QUESTIONS } from "../../src/domain/riasec-questions";
import type { Major, MajorGroup, Program, RiasecType, School } from "../../src/domain/types";
import type { OnetOccupationRecord } from "../../src/domain/onet-riasec";
import { scoreAnswers } from "../../src/services/riasec.service";
import {
  ALL_CROSSWALK_PROFILES,
  buildVerifiedMappingsForMajor,
  classifyOnetOccupationToFamily,
  inferCuratedMajorRiasec,
  isAuthenticMajorRecord,
  resolveMajorEducationTier,
} from "../../src/services/major-onet-crosswalk";
import { getRiasecRecommendationReport } from "../../src/services/riasec-major-suggestion.service";
import { invalidateMajorComparisonCache, majorComparisonService } from "../../src/services/major-comparison.service";
import { buildDeterministicMajorFallbackInsight } from "../../src/services/major-comparison-ai.service";
import { invalidateSchoolComparisonCache, schoolComparisonService } from "../../src/services/school-comparison.service";
import { parseRiasecScoresInput, serializeRiasecScoresParam } from "../../src/services/comparison-quiz-fit";
import { repositories } from "../repositories";

function loadOnetCodesFromSql(): Set<string> {
  const sql = fs.readFileSync(
    path.resolve(process.cwd(), "database/02_reference_schools_majors.sql"),
    "utf8",
  );
  const sectionIdx = sql.indexOf("-- Bảng: trovio.nghe_nghiep_onet");
  assert.ok(sectionIdx >= 0, "Không tìm thấy bảng trovio.nghe_nghiep_onet trong 02_reference_schools_majors.sql");
  const nextSectionIdx = sql.indexOf("\n-- Bảng: ", sectionIdx + 10);
  const sectionSql = nextSectionIdx >= 0 ? sql.slice(sectionIdx, nextSectionIdx) : sql.slice(sectionIdx);
  return new Set([...sectionSql.matchAll(/'(\d{2}-\d{4}\.\d{2})'/g)].map((m) => m[1]));
}

test("[Crosswalk Integrity] 100% of O*NET codes in crosswalk exist in 923 O*NET 31.0 catalog and all 923 codes classify cleanly", () => {
  const validCodes = loadOnetCodesFromSql();
  assert.equal(validCodes.size, 923);

  const familyKeys = new Set(ALL_CROSSWALK_PROFILES.map((p) => p.familyKey));
  for (const profile of ALL_CROSSWALK_PROFILES) {
    for (const code of [...profile.universityDirect, ...profile.collegeDirect, ...profile.extended]) {
      assert.equal(
        validCodes.has(code),
        true,
        `Mã O*NET ${code} trong nhóm ${profile.familyKey} không tồn tại trong 923 nghề chuẩn`,
      );
    }
  }

  for (const code of validCodes) {
    const classified = classifyOnetOccupationToFamily(code);
    assert.equal(
      familyKeys.has(classified.familyKey),
      true,
      `Mã O*NET ${code} phân loại sang family không tồn tại: ${classified.familyKey}`,
    );
  }
});

test("[Crosswalk Tiering] filters administrative note rows and separates University (7xx) vs College (6xx) mappings & RIASEC tags", () => {
  assert.equal(
    isAuthenticMajorRecord({ name: "Tuyển sinh theo đề án riêng của trường", code: "" }),
    false,
  );
  assert.equal(isAuthenticMajorRecord({ name: "Công nghệ thông tin", code: "7480201" }), true);
  assert.equal(isAuthenticMajorRecord({ name: "Công nghệ thông tin (Ứng dụng phần mềm)", code: "6480201" }), true);

  assert.equal(resolveMajorEducationTier({ name: "Kế toán", code: "7340301" }), "dai-hoc");
  assert.equal(resolveMajorEducationTier({ name: "Kế toán", code: "6340301" }), "cao-dang");
  assert.equal(
    resolveMajorEducationTier({ name: "Chăm sóc sắc đẹp", code: "" }, { onlyCollegeSchools: true }),
    "cao-dang",
  );

  assert.deepEqual(
    inferCuratedMajorRiasec({ name: "Kỹ thuật phần mềm", code: "7480103", groupId: "cntt", riasec: [] }),
    ["I", "C", "R"],
  );
  assert.deepEqual(
    inferCuratedMajorRiasec({ name: "Kế toán", code: "7340301", groupId: "kinh-te", riasec: [] }),
    ["C", "E", "I"],
  );
});

test("[Level-Accurate Quiz Recommendations] aligns occupations, majors, and schools strictly to University (Zone 4) vs College (Zone 3)", async (t) => {
  const occUniDev: OnetOccupationRecord = {
    code: "15-1252.00",
    titleEn: "Software Developers",
    titleVi: "Kỹ sư phát triển phần mềm",
    descriptionEn: "Develop software applications.",
    descriptionVi: "Phát triển phần mềm ứng dụng và hệ thống thông tin trình độ đại học.",
    tasksVi: ["Thiết kế kiến trúc phần mềm", "Lập trình tính năng", "Kiểm thử tích hợp"],
    scores: { R: 3.1, I: 6.8, A: 2.3, S: 1.9, E: 2.4, C: 5.5 },
    jobZone: 4,
    highPointCodes: ["I", "C", "R"],
    dataVersion: "onet-31.0",
    sourceUpdatedAt: "2026-02",
  };

  const occColWeb: OnetOccupationRecord = {
    code: "15-1254.00",
    titleEn: "Web Developers",
    titleVi: "Lập trình viên Web",
    descriptionEn: "Build websites and web apps.",
    descriptionVi: "Thiết kế, lập trình và vận hành giao diện website thực tế tại doanh nghiệp.",
    tasksVi: ["Xây dựng giao diện web", "Kết nối cơ sở dữ liệu", "Tối ưu tốc độ tải trang"],
    scores: { R: 3.0, I: 6.5, A: 2.6, S: 1.8, E: 2.3, C: 5.4 },
    jobZone: 3,
    highPointCodes: ["I", "C", "R"],
    dataVersion: "onet-31.0",
    sourceUpdatedAt: "2026-02",
  };

  const group: MajorGroup = { id: "cntt", slug: "cntt", name: "Máy tính & CNTT", icon: "cpu", tone: "teal" };
  const uniMajor: Major = {
    id: "maj-7480201",
    slug: "cong-nghe-thong-tin",
    code: "7480201",
    name: "Công nghệ thông tin",
    groupId: "cntt",
    riasec: ["I", "C", "R"],
    summary: "",
    description: "",
  };
  const colMajor: Major = {
    id: "maj-6480201",
    slug: "cd-cong-nghe-thong-tin",
    code: "6480201",
    name: "Công nghệ thông tin",
    groupId: "cntt",
    riasec: ["I", "C", "R"],
    summary: "",
    description: "",
  };

  const uniSchool: School = {
    id: "sch-bka",
    slug: "dh-bach-khoa-hn",
    code: "BKA",
    name: "Đại học Bách khoa Hà Nội",
    shortName: "ĐHBK Hà Nội",
    type: "cong-lap",
    region: "bac",
    city: "Hà Nội",
    campuses: ["Hà Nội"],
    highlight: "",
    website: "",
    logoUrl: null,
    description: "",
    scholarships: "",
  };
  const colSchool: School = {
    id: "sch-cd-fpt",
    slug: "cao-dang-fpt-polytechnic",
    code: "CDD1308",
    name: "Trường Cao đẳng FPT Polytechnic",
    shortName: "CĐ FPT Polytechnic",
    type: "tu-thuc",
    region: "bac",
    city: "Hà Nội",
    campuses: ["Hà Nội"],
    highlight: "",
    website: "",
    logoUrl: null,
    description: "",
    scholarships: "",
  };

  const mappings = [
    ...buildVerifiedMappingsForMajor(uniMajor, { validOnetCodes: new Set(["15-1252.00"]) }),
    ...buildVerifiedMappingsForMajor(colMajor, {
      onlyCollegeSchools: true,
      validOnetCodes: new Set(["15-1254.00"]),
    }),
  ];

  t.mock.method(repositories.onetOccupations, "findAll", async () => [occUniDev, occColWeb]);
  t.mock.method(repositories.majorOccupations, "findAll", async () => mappings);
  t.mock.method(repositories.catalog, "findDiscoveryCatalog", async () => ({
    groups: [group],
    majors: [uniMajor, colMajor],
    schools: [uniSchool, colSchool],
    stats: {
      programCountByMajor: { "maj-7480201": 4, "maj-6480201": 3 },
      schoolCountByMajor: { "maj-7480201": 1, "maj-6480201": 1 },
      programCountByGroup: { cntt: 7 },
      schoolCountByGroup: { cntt: 2 },
      totalPrograms: 7,
      totalSchools: 2,
    },
  }));
  t.mock.method(repositories.catalog, "findSchoolSearchRows", async () => [
    { schoolId: "sch-bka", programName: "CNTT chuẩn", majorId: "maj-7480201", majorName: "CNTT", majorCode: "7480201" },
    { schoolId: "sch-cd-fpt", programName: "Ứng dụng phần mềm", majorId: "maj-6480201", majorName: "CNTT", majorCode: "6480201" },
  ]);

  const techProfile = scoreAnswers(
    Object.fromEntries(
      RIASEC_QUESTIONS.map((q) => [
        q.id,
        q.type === "I" ? 4 : q.type === "C" ? 3 : q.type === "R" ? 2 : 0,
      ]),
    ),
  )!;

  // 1. Khi lọc Trình độ đại học (Job Zone 4) -> chỉ trả nghề đại học, ngành 7xx và trường đại học
  const uniReport = await getRiasecRecommendationReport(techProfile, { jobZones: [4] });
  assert.equal(uniReport.occupations.length, 1);
  assert.equal(uniReport.occupations[0].code, "15-1252.00");
  assert.equal(uniReport.majors.length, 1);
  assert.equal(uniReport.majors[0].major.id, "maj-7480201");
  assert.equal(uniReport.majors[0].schools[0].id, "sch-bka");

  // 2. Khi lọc Cao đẳng / Kỹ thuật chuyên môn (Job Zone 3) -> trả nghề cao đẳng, ngành 6xx và trường cao đẳng
  const colReport = await getRiasecRecommendationReport(techProfile, { jobZones: [3] });
  assert.equal(colReport.occupations.length, 1);
  assert.equal(colReport.occupations[0].code, "15-1254.00");
  assert.equal(colReport.majors.length, 1);
  assert.equal(colReport.majors[0].major.id, "maj-6480201");
  assert.equal(colReport.majors[0].schools[0].id, "sch-cd-fpt");

  // 3. Khi xem Tất cả trình độ -> phân biệt rõ "(Hệ Cao đẳng)" khi trùng tên ngành
  const allReport = await getRiasecRecommendationReport(techProfile, { jobZones: [] });
  assert.equal(allReport.majors.length, 2);
  const colItem = allReport.majors.find((m) => m.major.id === "maj-6480201")!;
  assert.match(colItem.major.name, /Hệ Cao đẳng/);
});

test("[Quiz-Aware Comparison] majorComparisonService & schoolComparisonService highlight the exact best-fitting option for the user's quiz profile", async (t) => {
  invalidateMajorComparisonCache();
  invalidateSchoolComparisonCache();

  const occSw: OnetOccupationRecord = {
    code: "15-1252.00",
    titleEn: "Software Developers",
    titleVi: "Kỹ sư phát triển phần mềm",
    descriptionEn: "",
    descriptionVi: "Phát triển phần mềm.",
    scores: { R: 3.1, I: 6.8, A: 2.3, S: 1.9, E: 2.4, C: 5.5 },
    jobZone: 4,
    highPointCodes: ["I", "C", "R"],
    dataVersion: "onet-31.0",
    sourceUpdatedAt: "2026-02",
  };
  const occMkt: OnetOccupationRecord = {
    code: "11-2021.00",
    titleEn: "Marketing Managers",
    titleVi: "Quản lý Marketing",
    descriptionEn: "",
    descriptionVi: "Quản lý chiến dịch Marketing.",
    scores: { R: 1.0, I: 2.9, A: 2.45, S: 2.82, E: 7.0, C: 4.7 },
    jobZone: 4,
    highPointCodes: ["E", "C"],
    dataVersion: "onet-31.0",
    sourceUpdatedAt: "2026-02",
  };

  const gIt: MajorGroup = { id: "cntt", slug: "cntt", name: "Công nghệ thông tin", icon: "cpu", tone: "teal" };
  const gBiz: MajorGroup = { id: "kinh-te", slug: "kinh-te", name: "Kinh tế", icon: "briefcase", tone: "accent" };
  const mIt: Major = {
    id: "maj-it",
    slug: "ky-thuat-phan-mem",
    code: "7480103",
    name: "Kỹ thuật phần mềm",
    groupId: "cntt",
    riasec: ["I", "C", "R"],
    summary: "",
    description: "",
  };
  const mMkt: Major = {
    id: "maj-mkt",
    slug: "marketing",
    code: "7340115",
    name: "Marketing",
    groupId: "kinh-te",
    riasec: ["E", "C", "A"],
    summary: "",
    description: "",
  };

  const sTech: School = {
    id: "sch-tech",
    slug: "dh-cong-nghe",
    code: "QHI",
    name: "Trường Đại học Công nghệ",
    shortName: "ĐH Công nghệ",
    type: "cong-lap",
    region: "bac",
    city: "Hà Nội",
    campuses: ["Hà Nội"],
    highlight: "",
    website: "",
    logoUrl: null,
    description: "",
    scholarships: "",
  };
  const sBiz: School = {
    id: "sch-biz",
    slug: "dh-thuong-mai",
    code: "TMA",
    name: "Trường Đại học Thương mại",
    shortName: "ĐH Thương mại",
    type: "cong-lap",
    region: "bac",
    city: "Hà Nội",
    campuses: ["Hà Nội"],
    highlight: "",
    website: "",
    logoUrl: null,
    description: "",
    scholarships: "",
  };

  const progIt: Program = {
    id: "p-it",
    slug: "p-it",
    schoolId: "sch-tech",
    majorId: "maj-it",
    name: "Kỹ thuật phần mềm",
    admissionCode: "CN08",
    trainingType: "Chính quy",
    campus: "Hà Nội",
    combos: ["A00", "A01"],
    cutoffs: [{ year: 2025, score: 27.2 }],
    altCutoffs: [],
    tuitionAvg: 30,
    durationYears: 4,
    quota: 200,
    competition: "Cao",
    methods: [],
    overview: "",
    updatedAt: "2026-03",
    source: "Đề án",
  };
  const progMkt: Program = {
    ...progIt,
    id: "p-mkt",
    slug: "p-mkt",
    schoolId: "sch-biz",
    majorId: "maj-mkt",
    name: "Marketing thương mại",
    tuitionAvg: 26,
  };

  const mappings = [
    ...buildVerifiedMappingsForMajor(mIt, { validOnetCodes: new Set(["15-1252.00"]) }),
    ...buildVerifiedMappingsForMajor(mMkt, { validOnetCodes: new Set(["11-2021.00"]) }),
  ];

  t.mock.method(repositories.majors, "findAll", async () => [mIt, mMkt]);
  t.mock.method(repositories.majors, "findGroups", async () => [gIt, gBiz]);
  t.mock.method(repositories.schools, "findAll", async () => [sTech, sBiz]);
  t.mock.method(repositories.catalog, "findCombos", async () => []);
  t.mock.method(repositories.catalog, "findSubjects", async () => []);
  t.mock.method(repositories.majorCareers, "getMany", async () => []);
  t.mock.method(repositories.majorComparisonProfiles, "findByMajorIds", async () => new Map());
  t.mock.method(repositories.onetOccupations, "findAll", async () => [occSw, occMkt]);
  t.mock.method(repositories.majorOccupations, "findAll", async () => mappings);
  t.mock.method(repositories.programs, "findByMajor", async (id: string) => (id === "maj-it" ? [progIt] : [progMkt]));
  t.mock.method(repositories.programs, "findBySchool", async (id: string) => (id === "sch-tech" ? [progIt] : [progMkt]));

  const userQuiz = scoreAnswers(
    Object.fromEntries(
      RIASEC_QUESTIONS.map((q) => [
        q.id,
        q.type === "I" ? 4 : q.type === "C" ? 3 : q.type === "R" ? 2 : 0,
      ]),
    ),
  )!;
  const serialized = serializeRiasecScoresParam(userQuiz);
  assert.ok(serialized);
  const parsedScores: Record<RiasecType, number> = parseRiasecScoresInput(serialized)!;
  assert.ok(parsedScores);

  // 1. So sánh ngành chỉ đích danh Kỹ thuật phần mềm là ngành phù hợp nhất với hồ sơ I-C-R
  const majorReport = await majorComparisonService.compare(["maj-it", "maj-mkt"], {
    riasecScores: parsedScores,
  });
  const quizHighlight = majorReport.highlights.find((h) => h.key === "quiz_best_fit");
  assert.ok(quizHighlight);
  assert.match(quizHighlight.headline, /Phù hợp nhất với bạn: Kỹ thuật phần mềm/);

  const evals = await majorComparisonService.evaluateQuizFitForMajors(["maj-it", "maj-mkt"], parsedScores);
  const insight = buildDeterministicMajorFallbackInsight(majorReport, {
    riasecScores: parsedScores,
    quizEvaluations: evals,
  });
  assert.match(insight.conclusion, /Kỹ thuật phần mềm/);

  // 2. So sánh trường chỉ đích danh ĐH Công nghệ có nhiều ngành khớp hồ sơ I-C-R nhất
  const schoolReport = await schoolComparisonService.compare(["sch-tech", "sch-biz"], {
    riasecScores: parsedScores,
  });
  const schoolQuizHighlight = schoolReport.highlights.find((h) => h.key === "quiz_best_fit");
  assert.ok(schoolQuizHighlight);
  assert.equal(schoolQuizHighlight.schoolId, "sch-tech");
  assert.match(schoolQuizHighlight.headline, /ĐH Công nghệ/);
});
