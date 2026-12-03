import { test } from "node:test";
import assert from "node:assert/strict";
import { repositories } from "../repositories";
import type { Combo, Major, MajorCareerInfo, MajorGroup, Program, School, Subject } from "../../src/domain/types";
import type { MajorComparisonProfileRecord } from "../../src/domain/major-comparison";
import { buildMajorComparisonReport } from "../../src/services/major-comparison.engine";
import {
  invalidateMajorComparisonCache,
  majorComparisonService,
  sanitizeMajorCompareIds,
} from "../../src/services/major-comparison.service";
import { buildDeterministicMajorFallbackInsight } from "../../src/services/major-comparison-ai.service";
import { resolveMajorEnglishName, scoreMajorSearchMatch } from "../../src/lib/major-compare-utils";

const mkGroup = (id: string, name: string): MajorGroup => ({
  id,
  slug: id,
  name,
  icon: "code",
  tone: "primary",
  description: `Nhóm ngành ${name}`,
});

const mkMajor = (id: string, patch: Partial<Major> = {}): Major => ({
  id,
  slug: id,
  code: "7480201",
  name: `Ngành ${id}`,
  groupId: "cntt",
  summary: `Tóm tắt đào tạo ngành ${id}`,
  description: `Mô tả chi tiết ngành ${id}`,
  riasec: ["I", "R"],
  ...patch,
});

const mkCareer = (majorId: string, patch: Partial<MajorCareerInfo> = {}): MajorCareerInfo => ({
  majorId,
  knowledge: "Toán rời rạc, cấu trúc dữ liệu, hệ điều hành và thiết kế phần mềm.",
  careerOrientation: "Làm việc tại doanh nghiệp công nghệ, ngân hàng số hoặc viện nghiên cứu.",
  careers: ["Kỹ sư phần mềm", "Chuyên viên phân tích dữ liệu", "Kỹ sư hệ thống"],
  ...patch,
});

const mkSchool = (id: string, name: string, patch: Partial<School> = {}): School => ({
  id,
  slug: id,
  code: id.toUpperCase(),
  name,
  shortName: name,
  type: "cong-lap",
  region: "bac",
  city: "Hà Nội",
  campuses: ["Hà Nội"],
  founded: 1960,
  students: 20000,
  highlight: "",
  website: `https://${id}.edu.vn`,
  logoUrl: null,
  description: "",
  scholarships: "",
  ...patch,
});

const mkProgram = (id: string, schoolId: string, majorId: string, patch: Partial<Program> = {}): Program => ({
  id,
  slug: id,
  schoolId,
  majorId,
  name: "Chương trình chuẩn",
  admissionCode: id.toUpperCase(),
  trainingType: "Chính quy",
  campus: "Hà Nội",
  combos: ["A00", "A01"],
  cutoffs: [{ year: 2025, score: 26.5 }],
  altCutoffs: [],
  tuitionMin: 20,
  tuitionMax: 32,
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
  majorId: string,
  patch: Partial<MajorComparisonProfileRecord> = {},
): MajorComparisonProfileRecord => ({
  majorId,
  englishName: null,
  trainingObjective: null,
  typicalSubjects: [],
  trainedSkills: [],
  theoryPracticeBalance: null,
  aptitudeTraits: [],
  studyPrerequisites: null,
  challengingSubjects: null,
  selfStudyPracticeDemand: null,
  tuitionCostFactors: null,
  specialAdmissionNotes: null,
  workDomains: null,
  workEnvironment: null,
  employerTypes: null,
  entrySalaryMinVnd: null,
  entrySalaryMaxVnd: null,
  expSalaryMinVnd: null,
  expSalaryMaxVnd: null,
  salaryFactors: null,
  salarySurveyRegion: null,
  salarySurveyYear: null,
  marketDemandSummary: null,
  careerTrendsSummary: null,
  prosSummary: [],
  consSummary: [],
  sourceLabel: "Báo cáo thị trường lao động",
  sourceUrl: null,
  verificationStatus: "verified",
  updatedAt: "2026-03-01",
  ...patch,
});

const combosMap = new Map<string, Combo>([
  ["A00", { code: "A00", subjects: ["toan", "ly", "hoa"] }],
  ["A01", { code: "A01", subjects: ["toan", "ly", "anh"] }],
  ["B00", { code: "B00", subjects: ["toan", "hoa", "sinh"] }],
]);

const subjectsMap = new Map<string, Subject>([
  ["toan", { id: "toan", name: "Toán", short: "Toán" }],
  ["ly", { id: "ly", name: "Vật lý", short: "Lý" }],
  ["hoa", { id: "hoa", name: "Hóa học", short: "Hóa" }],
  ["anh", { id: "anh", name: "Tiếng Anh", short: "Anh" }],
  ["sinh", { id: "sinh", name: "Sinh học", short: "Sinh" }],
]);

test("MBR-01: sanitizeMajorCompareIds deduplicates, preserves order, and caps at 4 majors", () => {
  assert.deepEqual(
    sanitizeMajorCompareIds(["cntt", "marketing", "cntt", " ", "y-khoa", "luat", "duoc-hoc"]),
    ["cntt", "marketing", "y-khoa", "luat"],
  );
});

test("MBR-02 & MBR-03 & MBR-04: 11 priority groups, VND/year tuition range, and estimated total course tuition only when both exist", () => {
  const gIt = mkGroup("cntt", "Công nghệ thông tin");
  const gMed = mkGroup("y-duoc", "Sức khỏe & Y Dược");
  const mIt = mkMajor("cong-nghe-thong-tin", { name: "Công nghệ thông tin", code: "7480201", groupId: "cntt" });
  const mMed = mkMajor("y-khoa", { name: "Y khoa", code: "7720101", groupId: "y-duoc", riasec: ["I", "S"] });

  const s1 = mkSchool("s1", "Trường Đại học B");
  const s2 = mkSchool("s2", "Trường Đại học A");
  const schoolsMap = new Map<string, School>([
    ["s1", s1],
    ["s2", s2],
  ]);

  const report = buildMajorComparisonReport({
    requestedIds: ["cong-nghe-thong-tin", "y-khoa"],
    missingIds: [],
    inputs: [
      {
        major: mIt,
        group: gIt,
        career: mkCareer(mIt.id),
        programs: [
          mkProgram("p1", "s1", mIt.id, { tuitionMin: 20, tuitionMax: 35, durationYears: 4 }),
          mkProgram("p2", "s2", mIt.id, { tuitionMin: 18, tuitionMax: 30, durationYears: 4 }),
        ],
        schoolsMap,
        combosMap,
        subjectsMap,
      },
      {
        major: mMed,
        group: gMed,
        career: mkCareer(mMed.id, { careers: ["Bác sĩ đa khoa", "Nghiên cứu y học"] }),
        programs: [
          mkProgram("p3", "s1", mMed.id, { tuitionMin: 0, tuitionMax: 0, durationYears: 6, combos: ["B00"] }),
        ],
        schoolsMap,
        combosMap,
        subjectsMap,
      },
    ],
  });

  // 11 nhóm theo đúng thứ tự ưu tiên Mục 10
  assert.equal(report.groups.length, 11);
  assert.deepEqual(
    report.groups.map((g) => g.id),
    [
      "overview",
      "learning_content",
      "career_opportunities",
      "salary_income",
      "aptitude_fit",
      "tuition_duration",
      "market_demand",
      "admission_info",
      "study_challenges",
      "pros_cons",
      "training_schools",
    ],
  );

  // Học phí VNĐ/năm giữ nguyên khoảng (18–35 triệu) và tuyệt đối trung lập (không gán advantage)
  const tuitionRow = report.rows.find((r) => r.config.code === "tuition_annual_reference")!;
  assert.equal(tuitionRow.cells[0].numericMin, 18_000_000);
  assert.equal(tuitionRow.cells[0].numericMax, 35_000_000);
  assert.equal(tuitionRow.cells[0].evaluation, "neutral");
  assert.equal(tuitionRow.cells[1].status, "no_data");
  assert.equal(tuitionRow.cells[1].evaluation, "missing");

  // Tổng học phí toàn khoá CHỈ tính khi đủ cả học phí & thời gian đào tạo, và phải gắn status "estimated"
  const totalCourseRow = report.rows.find((r) => r.config.code === "tuition_total_course_estimate")!;
  assert.equal(totalCourseRow.cells[0].numericMin, 72_000_000);
  assert.equal(totalCourseRow.cells[0].numericMax, 140_000_000);
  assert.equal(totalCourseRow.cells[0].status, "estimated");
  assert.equal(totalCourseRow.cells[1].numericMin, null);
  assert.equal(totalCourseRow.cells[1].evaluation, "missing");

  // Danh sách trường đào tạo sắp xếp trung lập theo tên chữ cái (Đại học A trước Đại học B), không xếp hạng
  assert.deepEqual(
    report.majors[0].trainingSchools.map((s) => s.name),
    ["Trường Đại học A", "Trường Đại học B"],
  );
});

test("MBR-05 & MBR-06: salary enforces survey year & region compatibility and never fabricates missing salary", () => {
  const g = mkGroup("cntt", "Công nghệ thông tin");
  const m1 = mkMajor("khoa-hoc-may-tinh", { name: "Khoa học máy tính", code: "7480101" });
  const m2 = mkMajor("ky-thuat-phan-mem", { name: "Kỹ thuật phần mềm", code: "7480103" });
  const schoolsMap = new Map<string, School>();

  // 1. Khác năm hoặc khác khu vực khảo sát -> comparable: false, charts.salaryComparable: false
  const mismatch = buildMajorComparisonReport({
    requestedIds: [m1.id, m2.id],
    missingIds: [],
    inputs: [
      {
        major: m1,
        group: g,
        career: null,
        programs: [],
        schoolsMap,
        combosMap,
        subjectsMap,
        profile: mkProfile(m1.id, {
          entrySalaryMinVnd: 12_000_000,
          entrySalaryMaxVnd: 18_000_000,
          salarySurveyYear: 2025,
          salarySurveyRegion: "TP.HCM",
        }),
      },
      {
        major: m2,
        group: g,
        career: null,
        programs: [],
        schoolsMap,
        combosMap,
        subjectsMap,
        profile: mkProfile(m2.id, {
          entrySalaryMinVnd: 10_000_000,
          entrySalaryMaxVnd: 15_000_000,
          salarySurveyYear: 2023,
          salarySurveyRegion: "Hà Nội",
        }),
      },
    ],
  });

  const entryMismatchRow = mismatch.rows.find((r) => r.config.code === "salary_entry_level")!;
  assert.equal(entryMismatchRow.comparable, false);
  assert.match(entryMismatchRow.incompatibilityReason ?? "", /Không thể so sánh trực tiếp/);
  assert.equal(mismatch.charts.salaryComparable, false);

  // 2. Cùng năm & cùng khu vực -> comparable: true, vẫn giữ trung lập (không gán advantage)
  const compatible = buildMajorComparisonReport({
    requestedIds: [m1.id, m2.id],
    missingIds: [],
    inputs: [
      {
        major: m1,
        group: g,
        career: null,
        programs: [],
        schoolsMap,
        combosMap,
        subjectsMap,
        profile: mkProfile(m1.id, {
          entrySalaryMinVnd: 12_000_000,
          entrySalaryMaxVnd: 18_000_000,
          expSalaryMinVnd: 25_000_000,
          expSalaryMaxVnd: 45_000_000,
          salarySurveyYear: 2025,
          salarySurveyRegion: "Toàn quốc",
        }),
      },
      {
        major: m2,
        group: g,
        career: null,
        programs: [],
        schoolsMap,
        combosMap,
        subjectsMap,
        profile: mkProfile(m2.id, {
          entrySalaryMinVnd: 11_000_000,
          entrySalaryMaxVnd: 17_000_000,
          expSalaryMinVnd: 24_000_000,
          expSalaryMaxVnd: 42_000_000,
          salarySurveyYear: 2025,
          salarySurveyRegion: "Toàn quốc",
        }),
      },
    ],
  });

  const entryGoodRow = compatible.rows.find((r) => r.config.code === "salary_entry_level")!;
  assert.equal(entryGoodRow.comparable, true);
  assert.equal(entryGoodRow.cells[0].evaluation, "neutral");
  assert.equal(entryGoodRow.cells[1].evaluation, "neutral");
  assert.equal(compatible.charts.salaryComparable, true);
  assert.equal(compatible.charts.salaries.length, 2);

  // 3. Không có dữ liệu lương -> không bao giờ bịa số hay quy đổi thành 0
  const noSalary = buildMajorComparisonReport({
    requestedIds: [m1.id, m2.id],
    missingIds: [],
    inputs: [
      { major: m1, group: g, career: null, programs: [], schoolsMap, combosMap, subjectsMap },
      { major: m2, group: g, career: null, programs: [], schoolsMap, combosMap, subjectsMap },
    ],
  });
  const emptySalaryRow = noSalary.rows.find((r) => r.config.code === "salary_entry_level")!;
  assert.equal(emptySalaryRow.cells[0].numericMin, null);
  assert.equal(emptySalaryRow.cells[0].evaluation, "missing");
  assert.equal(noSalary.charts.salaries.length, 0);
});

test("MBR-09: English name resolution and accent-insensitive search rank code > Vietnamese/English > partial", () => {
  const it = mkMajor("cong-nghe-thong-tin", { name: "Công nghệ thông tin", code: "7480201" });
  const law = mkMajor("luat", { name: "Luật", code: "7380101" });

  assert.equal(resolveMajorEnglishName(it), "Information Technology (IT)");
  assert.equal(resolveMajorEnglishName(it, "Custom IT Name"), "Custom IT Name");

  assert.ok(scoreMajorSearchMatch(it, "7480201") > scoreMajorSearchMatch(it, "cong nghe thong tin"));
  assert.ok(scoreMajorSearchMatch(it, "Information Technology") > 0);
  assert.ok(scoreMajorSearchMatch(it, "cong nghe thong tin") > 0);
  assert.equal(scoreMajorSearchMatch(law, "7480201"), 0);
});

test("MBR-10: majorComparisonService handles missingIds/codes and AI fallback produces neutral URL-free insight offline", async (t) => {
  invalidateMajorComparisonCache();
  const gIt = mkGroup("cntt", "Công nghệ thông tin");
  const gBiz = mkGroup("kinh-te", "Kinh tế & Quản trị");
  const m1 = mkMajor("cong-nghe-thong-tin", { name: "Công nghệ thông tin", code: "7480201", groupId: "cntt" });
  const m2 = mkMajor("marketing", { name: "Marketing", code: "7340115", groupId: "kinh-te", riasec: ["E", "A"] });
  const s1 = mkSchool("hust", "Đại học Bách khoa Hà Nội");

  t.mock.method(repositories.majors, "findAll", async () => [m1, m2]);
  t.mock.method(repositories.majors, "findGroups", async () => [gIt, gBiz]);
  t.mock.method(repositories.majorCareers, "getMany", async () => [mkCareer(m1.id), mkCareer(m2.id)]);
  t.mock.method(repositories.programs, "findByMajor", async (id: string) => [mkProgram(`${id}-p1`, "hust", id)]);
  t.mock.method(repositories.schools, "findAll", async () => [s1]);
  t.mock.method(repositories.catalog, "findCombos", async () => [...combosMap.values()]);
  t.mock.method(repositories.catalog, "findSubjects", async () => [...subjectsMap.values()]);
  t.mock.method(repositories.majorComparisonProfiles, "findByMajorIds", async () => new Map());

  // Hỗ trợ giải mã cả mã ngành 7 chữ số ("7340115") và báo thiếu mã không tồn tại
  const report = await majorComparisonService.compare(["cong-nghe-thong-tin", "deleted-major-id", "7340115", "cong-nghe-thong-tin"]);
  assert.deepEqual(
    report.majors.map((m) => m.id),
    ["cong-nghe-thong-tin", "marketing"],
  );
  assert.deepEqual(report.missingIds, ["deleted-major-id"]);

  const fallback = buildDeterministicMajorFallbackInsight(report);
  assert.equal(fallback.generatedBy, "deterministic-fallback");
  assert.equal(fallback.majorBreakdowns.length, 2);
  assert.ok(fallback.majorBreakdowns.every((b) => b.bestFitProfile.length > 10));
  assert.equal(/https?:\/\//i.test(fallback.overview + fallback.conclusion), false);
});
