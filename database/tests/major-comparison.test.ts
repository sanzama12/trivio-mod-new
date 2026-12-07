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
  tuitionAvg: 26,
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
  specialAdmissionNotes: null,
  prosSummary: [],
  consSummary: [],
  sourceLabel: "Danh mục ngành Bộ GD&ĐT",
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

test("MBR-01: sanitizeMajorCompareIds deduplicates, preserves order, and caps at 3 majors", () => {
  assert.deepEqual(
    sanitizeMajorCompareIds(["cntt", "marketing", "cntt", " ", "y-khoa", "luat", "duoc-hoc"]),
    ["cntt", "marketing", "y-khoa"],
  );
});

test("MBR-02 & MBR-03 & MBR-04: 4 core priority groups (tuition_duration, admission_info, pros_cons, training_schools), VND/year tuition, and estimated total course tuition", () => {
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
          mkProgram("p1", "s1", mIt.id, { tuitionAvg: 28, durationYears: 4, quota: 200 }),
          mkProgram("p2", "s2", mIt.id, { tuitionAvg: 22, durationYears: 4, quota: 200 }),
        ],
        schoolsMap,
        combosMap,
        subjectsMap,
        profile: mkProfile(mIt.id, {
          prosSummary: ["Nhu cầu chuyển đổi số rộng mở", "Lộ trình kỹ thuật rõ ràng"],
          consSummary: ["Cần tự học công nghệ liên tục"],
        }),
      },
      {
        major: mMed,
        group: gMed,
        career: mkCareer(mMed.id, { careers: ["Bác sĩ đa khoa", "Nghiên cứu y học"] }),
        programs: [
          mkProgram("p3", "s1", mMed.id, { tuitionAvg: 0, durationYears: 6, combos: ["B00"] }),
        ],
        schoolsMap,
        combosMap,
        subjectsMap,
      },
    ],
  });

  assert.equal(report.groups.length, 4);
  assert.deepEqual(
    report.groups.map((g) => g.id),
    [
      "tuition_duration",
      "admission_info",
      "pros_cons",
      "training_schools",
    ],
  );

  const tuitionRow = report.rows.find((r) => r.config.code === "tuition_annual_reference")!;
  assert.equal(tuitionRow.cells[0].numericMin, 25_000_000);
  assert.equal(tuitionRow.cells[0].numericMax, 25_000_000);
  assert.equal(tuitionRow.cells[0].evaluation, "neutral");
  assert.equal(tuitionRow.cells[1].status, "no_data");
  assert.equal(tuitionRow.cells[1].evaluation, "missing");

  const totalCourseRow = report.rows.find((r) => r.config.code === "tuition_total_course_estimate")!;
  assert.equal(totalCourseRow.cells[0].numericMin, 100_000_000);
  assert.equal(totalCourseRow.cells[0].numericMax, 100_000_000);
  assert.equal(totalCourseRow.cells[0].status, "estimated");
  assert.equal(totalCourseRow.cells[1].numericMin, null);
  assert.equal(totalCourseRow.cells[1].evaluation, "missing");

  const prosRow = report.rows.find((r) => r.config.code === "major_advantages")!;
  assert.equal(prosRow.cells[0].listItems?.length, 2);
  assert.equal(prosRow.cells[1].evaluation, "missing");

  assert.deepEqual(
    report.majors[0].trainingSchools.map((s) => s.name),
    ["Trường Đại học A", "Trường Đại học B"],
  );
});

test("MBR-05: English name resolution and accent-insensitive search rank code > Vietnamese/English > partial", () => {
  const it = mkMajor("cong-nghe-thong-tin", { name: "Công nghệ thông tin", code: "7480201" });
  const law = mkMajor("luat", { name: "Luật", code: "7380101" });

  assert.equal(resolveMajorEnglishName(it), "Information Technology (IT)");
  assert.equal(resolveMajorEnglishName(it, "Custom IT Name"), "Custom IT Name");

  assert.ok(scoreMajorSearchMatch(it, "7480201") > scoreMajorSearchMatch(it, "cong nghe thong tin"));
  assert.ok(scoreMajorSearchMatch(it, "Information Technology") > 0);
  assert.ok(scoreMajorSearchMatch(it, "cong nghe thong tin") > 0);
  assert.equal(scoreMajorSearchMatch(law, "7480201"), 0);
});

test("MBR-06: majorComparisonService handles missingIds/codes and AI fallback produces neutral URL-free insight offline", async (t) => {
  invalidateMajorComparisonCache();
  const gIt = mkGroup("cntt", "Công nghệ thông tin");
  const gBiz = mkGroup("kinh-te", "Kinh tế & Quản trị");
  const m1 = mkMajor("cong-nghe-thong-tin", { name: "Công nghệ thông tin", code: "7480201", groupId: "cntt" });
  const m2 = mkMajor("marketing", { name: "Marketing", code: "7340115", groupId: "kinh-te", riasec: ["E", "A"] });
  const s1 = mkSchool("hust", "Đại học Bách khoa Hà Nội");

  t.mock.method(repositories.majors, "findAll", async () => [m1, m2]);
  t.mock.method(repositories.majors, "findGroups", async () => [gIt, gBiz]);
  t.mock.method(repositories.programs, "findByMajor", async (id: string) => [
    mkProgram(`${id}-p1`, "hust", id, { tuitionAvg: id === "marketing" ? 24 : 30 }),
  ]);
  t.mock.method(repositories.schools, "findAll", async () => [s1]);
  t.mock.method(repositories.catalog, "findCombos", async () => [...combosMap.values()]);
  t.mock.method(repositories.catalog, "findSubjects", async () => [...subjectsMap.values()]);
  t.mock.method(repositories.majorCareers, "getMany", async () => [mkCareer(m1.id), mkCareer(m2.id)]);
  t.mock.method(repositories.majorComparisonProfiles, "findByMajorIds", async () => new Map([
    [m1.id, mkProfile(m1.id, { prosSummary: ["Cơ hội việc làm rộng"], consSummary: ["Đòi hỏi tư duy thuật toán"] })],
  ]));

  const report = await majorComparisonService.compare(["7480201", "deleted-major-id", "marketing", "cong-nghe-thong-tin"]);
  assert.deepEqual(report.majors.map((m) => m.id), ["cong-nghe-thong-tin", "marketing"]);
  assert.deepEqual(report.missingIds, ["deleted-major-id"]);

  const insight = buildDeterministicMajorFallbackInsight(report);
  assert.equal(insight.generatedBy, "deterministic-fallback");
  assert.equal(insight.majorBreakdowns.length, 2);
  assert.equal(/https?:\/\//i.test(insight.overview + insight.conclusion), false);
});
