import { test } from "node:test";
import assert from "node:assert/strict";
import { repositories } from "../repositories";
import type { Program, School } from "../../src/domain/types";
import { buildUniversityComparisonReport, classifyInstitutionKind } from "../../src/services/school-comparison.engine";
import { invalidateSchoolComparisonCache, sanitizeSchoolCompareIds, schoolComparisonService } from "../../src/services/school-comparison.service";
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
  tuitionAvg: 25,
  durationYears: 4,
  quota: 200,
  competition: "Trung bình",
  methods: [{ name: "Xét điểm thi THPT", desc: "", requirement: "", tag: "THPT" }],
  overview: "",
  updatedAt: "2026-03",
  source: "Đề án tuyển sinh",
  ...patch,
});

test("BR-01: sanitizeSchoolCompareIds deduplicates, preserves order, and caps at 3 schools", () => {
  assert.deepEqual(
    sanitizeSchoolCompareIds(["hust", "neu", "hust", " ", "ftu", "ueh", "rmit"]),
    ["hust", "neu", "ftu"],
  );
});

test("BR-02: average tuition follows quota-weighted / arithmetic mean formula and missing tuition stays null", () => {
  const sA = mkSchool("a");
  const sB = mkSchool("b");

  // Trường A: (20 tr * 300 chỉ tiêu + 32 tr * 100 chỉ tiêu) / 400 = 23 triệu/năm; chương trình chưa công bố (0) bị loại khỏi mẫu số
  const report = buildUniversityComparisonReport({
    requestedIds: ["a", "b"],
    missingIds: [],
    inputs: [
      {
        school: sA,
        programs: [
          mkProgram("p1", "a", { tuitionAvg: 20, quota: 300 }),
          mkProgram("p1b", "a", { tuitionAvg: 32, quota: 100 }),
          mkProgram("p1c", "a", { tuitionAvg: 0, quota: 200 }),
        ],
      },
      {
        school: sB,
        programs: [mkProgram("p2", "b", { tuitionAvg: 0, quota: 0, cutoffs: [] })],
      },
    ],
  });

  assert.equal(report.schools[0].tuitionAvgMillion, 23);
  assert.equal(report.schools[1].tuitionAvgMillion, null);
  assert.equal(report.schools[1].thptCutoffMin, null);
  assert.equal(report.schools[1].thptCutoffMax, null);
});

test("BR-03: 7 core school comparison summary fields compute cutoffs, methods, featured programs, and counts accurately", () => {
  const s = mkSchool("hust", { code: "BKA", region: "bac", type: "cong-lap", city: "Hà Nội" });
  const report = buildUniversityComparisonReport({
    requestedIds: ["hust"],
    missingIds: [],
    inputs: [
      {
        school: s,
        programs: [
          mkProgram("p1", "hust", {
            majorId: "cntt",
            name: "Khoa học máy tính",
            cutoffs: [{ year: 2025, score: 28.5 }, { year: 2024, score: 28.1 }],
            methods: [{ name: "Xét điểm thi tốt nghiệp THPT", desc: "", requirement: "", tag: "THPT" }],
          }),
          mkProgram("p2", "hust", {
            majorId: "dien-tu",
            name: "Kỹ thuật điện tử",
            cutoffs: [{ year: 2025, score: 26.2 }],
            methods: [{ name: "Xét học bạ THPT", desc: "", requirement: "", tag: "Học bạ" }],
          }),
        ],
      },
    ],
  });

  const col = report.schools[0];
  assert.equal(col.region, "bac");
  assert.equal(col.type, "cong-lap");
  assert.equal(col.thptCutoffYear, 2025);
  assert.equal(col.thptCutoffMin, 26.2);
  assert.equal(col.thptCutoffMax, 28.5);
  assert.equal(col.programCount, 2);
  assert.equal(col.majorCount, 2);
  assert.deepEqual(col.admissionMethodTags, ["THPT", "Học bạ"]);
  assert.equal(col.featuredPrograms[0].name, "Khoa học máy tính");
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

test("BR-04: schoolComparisonService resolves IDs/codes/slugs and reports missingIds gracefully", async (t) => {
  invalidateSchoolComparisonCache();
  const s1 = mkSchool("hust", { code: "BKA", city: "Hà Nội" });
  const s2 = mkSchool("dut", { code: "DDK", city: "Đà Nẵng", region: "trung" });

  t.mock.method(repositories.schools, "findAll", async () => [s1, s2]);
  t.mock.method(repositories.programs, "findBySchool", async (id: string) => [
    mkProgram(`${id}-p1`, id, { tuitionAvg: id === "dut" ? 18 : 29 }),
  ]);

  const report = await schoolComparisonService.compare(["hust", "deleted-school-id", "dut", "hust"]);
  assert.deepEqual(report.schools.map((s) => s.id), ["hust", "dut"]);
  assert.deepEqual(report.missingIds, ["deleted-school-id"]);
  assert.equal(report.schools[0].tuitionAvgMillion, 29);
  assert.equal(report.schools[1].tuitionAvgMillion, 18);
});
