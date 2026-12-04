import assert from "node:assert/strict";
import { test } from "node:test";
import { POST } from "../../src/app/api/v1/quiz/major-suggestions/route";
import { RIASEC_QUESTIONS } from "../../src/domain/riasec-questions";
import type { Major, MajorGroup } from "../../src/domain/types";
import type { MajorOccupationMappingRecord, OnetOccupationRecord } from "../../src/domain/onet-riasec";
import { scoreAnswers } from "../../src/services/riasec.service";
import { repositories } from "../repositories";

const resultFor = (preferred: string) =>
  scoreAnswers(
    Object.fromEntries(
      RIASEC_QUESTIONS.map((question) => [question.id, question.type === preferred ? 4 : 0]),
    ),
  )!;

const request = (result: unknown) =>
  new Request("http://localhost/api/v1/quiz/major-suggestions", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ result }),
  });

const mockSoftwareDevOcc: OnetOccupationRecord = {
  code: "15-1252.00",
  titleEn: "Software Developers",
  titleVi: "Kỹ sư phát triển phần mềm",
  descriptionEn: "Research, design, and develop computer and network software.",
  descriptionVi: null,
  scores: { R: 3.1, I: 6.8, A: 2.3, S: 1.9, E: 2.4, C: 5.5 },
  jobZone: 4,
  highPointCodes: ["I", "C", "R"],
  dataVersion: "onet-31.0",
  sourceUpdatedAt: "2026-02",
};

const mockVerifiedMapping: MajorOccupationMappingRecord = {
  majorId: "it",
  onetSocCode: "15-1252.00",
  relationType: "direct",
  evidence: "Đối chiếu chuẩn đầu ra ngành CNTT (7480201) & CIP 11.0701.",
  cipRefs: ["11.0701"],
  verificationStatus: "verified",
  mappingVersion: "vn-onet-31.0-v1",
};

test("quiz API returns verified majors backed by O*NET Pearson occupations and qualitative fit labels", async (t) => {
  const group: MajorGroup = { id: "cntt", name: "Công nghệ thông tin", slug: "cntt", icon: "cpu", tone: "primary" };
  const major = {
    id: "it",
    slug: "cong-nghe-thong-tin",
    code: "7480201",
    name: "Công nghệ thông tin",
    groupId: "cntt",
    riasec: [],
    summary: "",
    description: "",
  } as Major;

  t.mock.method(repositories.onetOccupations, "findAll", async () => [mockSoftwareDevOcc]);
  t.mock.method(repositories.majorOccupations, "findAll", async () => [mockVerifiedMapping]);
  t.mock.method(repositories.catalog, "findDiscoveryCatalog", async () => ({
    groups: [group],
    majors: [major],
    schools: [],
    stats: {
      programCountByMajor: { it: 3 },
      schoolCountByMajor: { it: 2 },
      programCountByGroup: { cntt: 3 },
      schoolCountByGroup: { cntt: 2 },
      totalPrograms: 3,
      totalSchools: 2,
    },
  }));

  const response = await POST(request(resultFor("I")));
  assert.equal(response.status, 200);
  const body = await response.json();
  assert.equal(body.data.length, 1);
  assert.equal(body.data[0].major.id, "it");
  assert.equal(body.data[0].hasDirectMatch, true);
  assert.equal(body.data[0].basisOccupations[0].code, "15-1252.00");
  assert.equal(body.data[0].programCount, 3);
  assert.equal(body.meta.report.status, "VALID");
});

test("quiz API rejects invalid results and does not query catalog for a flat/invalid profile", async (t) => {
  const lookup = t.mock.method(repositories.catalog, "findDiscoveryCatalog", async () => {
    throw new Error("must not query catalog");
  });
  assert.equal((await POST(request({ percents: {} }))).status, 400);
  const flat = scoreAnswers(Object.fromEntries(RIASEC_QUESTIONS.map((question) => [question.id, 2])))!;
  const response = await POST(request(flat));
  const body = await response.json();
  assert.deepEqual(body.data, []);
  assert.equal(body.meta.report.status, "INVALID_PROFILE");
  assert.equal(lookup.mock.callCount(), 0);
});

test("quiz API attaches only real schools actually offering the suggested verified major", async (t) => {
  const group: MajorGroup = { id: "cntt", name: "Công nghệ thông tin", slug: "cntt", icon: "cpu", tone: "primary" };
  const major = {
    id: "it",
    slug: "cong-nghe-thong-tin",
    code: "7480201",
    name: "Công nghệ thông tin",
    groupId: "cntt",
    riasec: [],
    summary: "",
    description: "",
  } as Major;

  t.mock.method(repositories.onetOccupations, "findAll", async () => [mockSoftwareDevOcc]);
  t.mock.method(repositories.majorOccupations, "findAll", async () => [mockVerifiedMapping]);
  t.mock.method(repositories.catalog, "findDiscoveryCatalog", async () => ({
    groups: [group],
    majors: [major],
    schools: [
      {
        id: "bka",
        slug: "dh-bach-khoa-hn",
        code: "BKA",
        name: "Đại học Bách khoa Hà Nội",
        shortName: "ĐHBK Hà Nội",
        region: "bac",
        city: "Hà Nội",
        type: "cong-lap",
        website: "",
        summary: "",
        highlights: [],
      },
      {
        id: "neu",
        slug: "dh-kinh-te-quoc-dan",
        code: "KHA",
        name: "Đại học Kinh tế Quốc dân",
        shortName: "KTQD",
        region: "bac",
        city: "Hà Nội",
        type: "cong-lap",
        website: "",
        summary: "",
        highlights: [],
      },
    ],
    stats: {
      programCountByMajor: { it: 2 },
      schoolCountByMajor: { it: 1 },
      programCountByGroup: { cntt: 2 },
      schoolCountByGroup: { cntt: 1 },
      totalPrograms: 2,
      totalSchools: 2,
    },
  }));
  t.mock.method(repositories.catalog, "findSchoolSearchRows", async () => [
    {
      schoolId: "bka",
      programName: "CNTT Việt Nhật",
      majorId: "it",
      majorName: "Công nghệ thông tin",
      majorCode: "7480201",
    },
  ]);

  const response = await POST(request(resultFor("I")));
  assert.equal(response.status, 200);
  const body = await response.json();
  assert.equal(body.data.length, 1);
  assert.equal(body.data[0].schools.length, 1);
  assert.equal(body.data[0].schools[0].code, "BKA");
});
