/**
 * THUẬT TOÁN XẾP HẠNG TRƯỜNG ĐƯỢC TÌM KIẾM NHIỀU NHẤT (Recency-Weighted Popularity Ranking).
 *
 * Nguồn dữ liệu: bảng `trovio.su_kien_su_dung` (`school_view`, `school_save`) — 100% lượt tìm kiếm,
 * xem và lưu thực tế của người dùng, không tạo số liệu giả.
 *
 * Công thức (khớp tuyệt đối giữa SQL trong `postgres.ts` và TypeScript thuần):
 *   score = SUM(weight(loai) * min(so_luot, 5) * 0.5^(ageDays / 30)) + 1.5 * distinctUsers
 *   - `school_view`: trọng số 1.0 (tìm kiếm chọn trường / xem chi tiết trường)
 *   - `school_save`: trọng số 2.5 (lưu trường / thêm so sánh trường)
 *   - Giới hạn tối đa 5 lượt / phiên ẩn danh / ngày (chống spam F5 thao túng bảng xếp hạng)
 *   - Chu kỳ bán rã (half-life) = 30 ngày: trường được tìm nhiều gần đây sẽ tự động lên đầu
 *   - Thưởng đa dạng người dùng: +1.5 điểm cho mỗi phiên ẩn danh khác nhau
 *   - Khi bằng điểm (hoặc đều bằng 0): xếp ổn định theo thứ tự tiếng Việt A -> Z.
 */
import { scoreSchoolSearchMatch, type SearchableSchoolLike } from "./school-compare-utils";

export const SCHOOL_POPULARITY_HALF_LIFE_DAYS = 30;
export const SCHOOL_POPULARITY_MAX_HITS_PER_USER_DAY = 5;
export const SCHOOL_POPULARITY_WEIGHTS = {
  school_view: 1.0,
  school_save: 2.5,
  distinctUserBonus: 1.5,
} as const;

/** Ngưỡng điểm khớp đủ mạnh để ghi nhận từ khóa tìm kiếm nhắm trực tiếp tới trường (VD: mã trường hoặc đầu tên). */
export const DIRECT_SCHOOL_SEARCH_MATCH_THRESHOLD = 85;

export interface SchoolPopularityEventRow {
  day: string; // YYYY-MM-DD
  kind: "school_view" | "school_save";
  anonId: string;
  hits: number;
}

export interface PopularitySortableSchool {
  name: string;
  popularityScore?: number;
  searchCount?: number;
}

export type RankableSchool = SearchableSchoolLike & PopularitySortableSchool;

function parseDayMs(day: string): number {
  const parsed = Date.parse(`${day}T00:00:00Z`);
  return Number.isFinite(parsed) ? parsed : 0;
}

/** Tính điểm phổ biến suy giảm theo thời gian khớp công thức SQL trên PostgreSQL. */
export function computeSchoolPopularityScore(
  events: readonly SchoolPopularityEventRow[],
  nowDay: string,
): { popularityScore: number; searchCount: number } {
  if (!events.length) return { popularityScore: 0, searchCount: 0 };

  const nowMs = parseDayMs(nowDay);
  const distinctUsers = new Set<string>();
  let weightedSum = 0;
  let totalHits = 0;

  for (const ev of events) {
    const hits = Math.max(0, Math.floor(ev.hits));
    if (hits === 0) continue;
    totalHits += hits;
    distinctUsers.add(ev.anonId);

    const ageDays = Math.max(0, Math.round((nowMs - parseDayMs(ev.day)) / 86_400_000));
    const decay = Math.pow(0.5, ageDays / SCHOOL_POPULARITY_HALF_LIFE_DAYS);
    const weight = ev.kind === "school_save"
      ? SCHOOL_POPULARITY_WEIGHTS.school_save
      : SCHOOL_POPULARITY_WEIGHTS.school_view;
    const cappedHits = Math.min(hits, SCHOOL_POPULARITY_MAX_HITS_PER_USER_DAY);
    weightedSum += weight * cappedHits * decay;
  }

  const rawScore = weightedSum + SCHOOL_POPULARITY_WEIGHTS.distinctUserBonus * distinctUsers.size;
  return {
    popularityScore: Math.round(rawScore * 100) / 100,
    searchCount: totalHits,
  };
}

/** Bộ so sánh chuẩn: điểm phổ biến giảm dần -> tổng lượt tìm giảm dần -> tên A-Z tiếng Việt. */
export function compareSchoolsByPopularity(
  a: PopularitySortableSchool,
  b: PopularitySortableSchool,
): number {
  const scoreDiff = (b.popularityScore ?? 0) - (a.popularityScore ?? 0);
  if (scoreDiff !== 0) return scoreDiff;
  const countDiff = (b.searchCount ?? 0) - (a.searchCount ?? 0);
  if (countDiff !== 0) return countDiff;
  return a.name.localeCompare(b.name, "vi");
}

/**
 * Xếp hạng danh sách trường cho ô tìm kiếm & trang danh mục:
 * - Khi chưa nhập từ khóa: trường được tìm kiếm nhiều nhất hiển thị đầu tiên.
 * - Khi có từ khóa: lọc theo mức độ khớp thông minh (mã trường -> viết tắt -> đầu tên -> chứa từ khóa),
 *   cùng mức khớp thì trường được tìm kiếm nhiều hơn đứng trước.
 */
export function rankSchoolsForSearch<T extends RankableSchool>(
  schools: readonly T[],
  rawQuery: string,
): T[] {
  const q = rawQuery.trim();
  if (!q) {
    return [...schools].sort(compareSchoolsByPopularity);
  }
  return schools
    .map((school) => ({ school, matchScore: scoreSchoolSearchMatch(school, q) }))
    .filter((entry) => entry.matchScore > 0)
    .sort((a, b) => b.matchScore - a.matchScore || compareSchoolsByPopularity(a.school, b.school))
    .map((entry) => entry.school);
}
