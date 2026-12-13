import { test } from "node:test";
import assert from "node:assert/strict";
import { repositories } from "../repositories";
import { programService } from "../../src/services/program.service";
import {
  compareSchoolsByPopularity,
  computeSchoolPopularityScore,
  rankSchoolsForSearch,
} from "../../src/lib/school-popularity";
import type { Program, School } from "../../src/domain/types";

const makeSchool = (
  id: string,
  code: string,
  name: string,
  patch: Partial<School> = {},
): School => ({
  id,
  slug: id,
  code,
  name,
  shortName: code,
  type: "cong-lap",
  region: "bac",
  city: "Hà Nội",
  campuses: [],
  highlight: "",
  website: "",
  logoUrl: null,
  description: "",
  scholarships: "",
  ...patch,
});

test("computeSchoolPopularityScore applies recency decay, save weight, user diversity, and daily anti-spam cap", () => {
  const nowDay = "2026-12-13";

  // Trường mới được tìm hôm nay phải điểm cao hơn trường chỉ được tìm cách đây 60 ngày (2 half-lives)
  const recent = computeSchoolPopularityScore(
    [{ day: "2026-12-13", kind: "school_view", anonId: "user-a", hits: 2 }],
    nowDay,
  );
  const stale = computeSchoolPopularityScore(
    [{ day: "2026-10-14", kind: "school_view", anonId: "user-a", hits: 2 }],
    nowDay,
  );
  assert.ok(recent.popularityScore > stale.popularityScore);
  assert.equal(recent.searchCount, 2);
  assert.equal(stale.searchCount, 2);

  // Chống spam: 1 người F5 50 lần trong cùng 1 ngày bị chặn ở mức trần 5 lượt/ngày
  const spammed = computeSchoolPopularityScore(
    [{ day: "2026-12-13", kind: "school_view", anonId: "spammer", hits: 50 }],
    nowDay,
  );
  const organicMultiUser = computeSchoolPopularityScore(
    [
      { day: "2026-12-13", kind: "school_view", anonId: "u1", hits: 1 },
      { day: "2026-12-13", kind: "school_view", anonId: "u2", hits: 1 },
      { day: "2026-12-13", kind: "school_view", anonId: "u3", hits: 1 },
      { day: "2026-12-13", kind: "school_view", anonId: "u4", hits: 1 },
    ],
    nowDay,
  );
  assert.equal(spammed.popularityScore, 6.5); // 1.0 * 5 + 1.5 * 1
  assert.equal(organicMultiUser.popularityScore, 10); // 1.0 * 4 + 1.5 * 4
  assert.ok(organicMultiUser.popularityScore > spammed.popularityScore);

  // Lượt lưu trường (school_save) có trọng số cao hơn lượt xem (school_view)
  const saved = computeSchoolPopularityScore(
    [{ day: "2026-12-13", kind: "school_save", anonId: "u1", hits: 1 }],
    nowDay,
  );
  const viewed = computeSchoolPopularityScore(
    [{ day: "2026-12-13", kind: "school_view", anonId: "u1", hits: 1 }],
    nowDay,
  );
  assert.ok(saved.popularityScore > viewed.popularityScore);
});

test("rankSchoolsForSearch surfaces most-searched schools first on empty query and breaks search ties by popularity", () => {
  const schools = [
    makeSchool("s-an", "ANH", "Học viện An ninh Nhân dân", { popularityScore: 0, searchCount: 0 }),
    makeSchool("s-bka", "BKA", "Đại học Bách khoa Hà Nội", { popularityScore: 18.5, searchCount: 12 }),
    makeSchool("s-cntt-a", "CTA", "Trường Đại học Công nghệ A", { popularityScore: 2.5, searchCount: 1 }),
    makeSchool("s-cntt-z", "CTZ", "Trường Đại học Công nghệ Z", { popularityScore: 14.0, searchCount: 9 }),
    makeSchool("s-zero-b", "ZEB", "Cao đẳng An Giang", { popularityScore: 0, searchCount: 0 }),
  ];

  // Khi chưa nhập từ khóa: trường tìm nhiều nhất đứng đầu, nhóm bằng 0 xếp A -> Z tiếng Việt
  const emptyRanked = rankSchoolsForSearch(schools, "");
  assert.deepEqual(
    emptyRanked.map((s) => s.code),
    ["BKA", "CTZ", "CTA", "ZEB", "ANH"],
  );

  // Khi gõ từ khóa chung "Công nghệ": cả CTA và CTZ cùng mức khớp tên (80), CTZ phổ biến hơn nên đứng trước
  const techRanked = rankSchoolsForSearch(schools, "Công nghệ");
  assert.deepEqual(
    techRanked.map((s) => s.code),
    ["CTZ", "CTA"],
  );

  // Khi gõ đúng mã trường ít phổ biến hơn ("CTA"): khớp chính xác mã (100) vẫn đứng đầu
  const exactCodeRanked = rankSchoolsForSearch(schools, "CTA");
  assert.equal(exactCodeRanked[0]?.code, "CTA");
});

test("programService.searchSchools ranks by popularity by default and preserves explicit alphabetical sort", async (t) => {
  const schools = [
    makeSchool("s1", "AAA", "Cao đẳng An Bình", { popularityScore: 0, searchCount: 0 }),
    makeSchool("s2", "BKA", "Đại học Bách khoa Hà Nội", { popularityScore: 25, searchCount: 15 }),
    makeSchool("s3", "KHA", "Đại học Kinh tế Quốc dân", { popularityScore: 12, searchCount: 6 }),
  ];
  t.mock.method(repositories.schools, "findAll", async () => schools);
  t.mock.method(repositories.programs, "findAll", async (): Promise<Program[]> => []);

  const defaultOrder = await programService.searchSchools({}, { schoolOnly: true });
  assert.deepEqual(
    defaultOrder.items.map((s) => s.code),
    ["BKA", "KHA", "AAA"],
  );

  const alphaOrder = await programService.searchSchools({ sort: "ten" }, { schoolOnly: true });
  assert.deepEqual(
    alphaOrder.items.map((s) => s.code),
    ["AAA", "BKA", "KHA"],
  );

  assert.ok(compareSchoolsByPopularity(schools[1], schools[2]) < 0);
});
