/**
 * SERVICE LAYER — nghiệp vụ tìm kiếm, gợi ý và so sánh chương trình đào tạo.
 * Chỉ phụ thuộc repository (qua `repositories`) và các module nghiệp vụ thuần.
 */
import type { AdmissionMethodKey, Major, MajorGroup, Program, School } from "../domain/types";
import { repositories } from "@database/repositories";
import { matchesQuery } from "../lib/text";
import { computeAverageTuition, hasTuitionData } from "../lib/format";
import { isCollegeInstitution, scoreSchoolSearchMatch } from "../lib/school-compare-utils";
import { compareSchoolsByPopularity } from "../lib/school-popularity";
import { computeFit, cutoffFor } from "./scoring.service";
import {
  matchesTuitionRange,
  type EducationLevel,
  type ProgramFilters,
  type ProgramSort,
  type TuitionRange,
} from "./program.filters";
export type { EducationLevel, ProgramFilters, ProgramSort, TuitionRange } from "./program.filters";
import type { MajorListItem, ProgramSearchResult, ProgramView, SchoolSearchSummary, SearchSuggestion } from "../models/dtos";
export type { ProgramSearchResult, ProgramView, SearchSuggestion };

const fallbackSchool: School = {
  id: "unknown",
  slug: "unknown",
  code: "UNK",
  name: "Đại học",
  shortName: "ĐH",
  type: "cong-lap",
  region: "bac",
  city: "Toàn quốc",
  campuses: [],
  highlight: "",
  website: "",
  logoUrl: null,
  description: "",
  scholarships: "",
};

const fallbackMajor: Major = {
  id: "unknown",
  slug: "unknown",
  code: "0000000",
  name: "Ngành đào tạo",
  groupId: "cntt",
  riasec: ["I", "R", "C"],
  summary: "",
  description: "",
};

function paginateSlice<T>(
  items: readonly T[],
  requestedPage: number | undefined,
  pageSize: number,
): { pageItems: T[]; total: number; page: number; pageCount: number; pageSize: number } {
  const total = items.length;
  const pageCount = Math.max(1, Math.ceil(total / pageSize));
  const page = Math.min(Math.max(1, requestedPage ?? 1), pageCount);
  const pageItems = items.slice((page - 1) * pageSize, page * pageSize);
  return { pageItems, total, page, pageCount, pageSize };
}

function matchesSchoolAttributes(
  school: School,
  filters: Pick<ProgramFilters, "regions" | "types" | "level" | "q">,
  options?: { includeCampuses?: boolean },
): boolean {
  if (filters.regions?.length && !filters.regions.includes(school.region)) return false;
  if (filters.types?.length && !filters.types.includes(school.type)) return false;
  if (filters.level) {
    const isCol = isCollegeInstitution(school);
    if (filters.level === "cao-dang" ? !isCol : isCol) return false;
  }
  if (filters.q) {
    const extra = options?.includeCampuses ? (school.campuses ?? []) : [];
    if (!matchesQuery(filters.q, school.name, school.shortName, school.code, school.city, ...extra)) {
      return false;
    }
  }
  return true;
}

async function buildViews(programs: Program[], score?: number | null, method: AdmissionMethodKey = "thpt", admin = false): Promise<ProgramView[]> {
  const [schools, majors] = admin
    ? await Promise.all([repositories.catalogAdmin.listSchools(), repositories.catalogAdmin.listMajors()])
    : await Promise.all([repositories.schools.findAll(), repositories.majors.findAll()]);
  const schoolMap = new Map(schools.map((s) => [s.id, s]));
  const majorMap = new Map(majors.map((m) => [m.id, m]));
  return programs.map((program) => ({
    program,
    school: schoolMap.get(program.schoolId) ?? fallbackSchool,
    major: majorMap.get(program.majorId) ?? fallbackMajor,
    latestCutoff: cutoffFor(program, method)?.score ?? null,
    cutoffMethod: method,
    fit: computeFit(score, program, method),
  }));
}

function applyFilters(views: ProgramView[], f: ProgramFilters): ProgramView[] {
  return views.filter(({ program, school, major, latestCutoff }) => {
    if (f.method && f.method !== "thpt" && !cutoffFor(program, f.method)) return false;
    if (f.score != null && (latestCutoff == null || latestCutoff > f.score)) return false;
    if (f.q && !matchesQuery(f.q, program.name, major.name, school.name, school.shortName, school.code, program.admissionCode)) return false;
    if (f.combos?.length && !program.combos.some((c) => f.combos!.includes(c))) return false;
    if (f.tuition && !matchesTuitionRange(program.tuitionAvg, f.tuition)) return false;
    if (!matchesSchoolAttributes(school, { regions: f.regions, types: f.types, level: f.level })) return false;
    if (f.groups?.length && !f.groups.includes(major.groupId)) return false;
    if (f.majors?.length) {
      const mLower = f.majors.map((x) => x.toLowerCase());
      if (
        !mLower.includes(major.id.toLowerCase()) &&
        !mLower.includes(major.slug.toLowerCase()) &&
        !mLower.includes(major.code.toLowerCase())
      ) {
        return false;
      }
    }
    if (f.schools?.length) {
      const sLower = f.schools.map((x) => x.toLowerCase());
      if (
        !sLower.includes(school.id.toLowerCase()) &&
        !sLower.includes(school.slug.toLowerCase()) &&
        !sLower.includes(school.code.toLowerCase())
      ) {
        return false;
      }
    }
    return true;
  });
}

function sortViews(views: ProgramView[], sort: ProgramSort, score?: number): ProgramView[] {
  const byCutoffDesc = (a: ProgramView, b: ProgramView) => (b.latestCutoff ?? -1) - (a.latestCutoff ?? -1);
  const copy = [...views];
  switch (sort) {
    case "diem-giam":
      return copy.sort(byCutoffDesc);
    case "hoc-phi-tang":
      return copy.sort((a, b) => {
        const aKnown = hasTuitionData(a.program.tuitionAvg);
        const bKnown = hasTuitionData(b.program.tuitionAvg);
        if (aKnown !== bKnown) return aKnown ? -1 : 1;
        return a.program.tuitionAvg - b.program.tuitionAvg || byCutoffDesc(a, b);
      });
    case "ten":
      return copy.sort((a, b) => a.program.name.localeCompare(b.program.name, "vi"));
    case "phu-hop":
    default: {
      if (score == null) return copy.sort(byCutoffDesc);
      // Ưu tiên nhóm "vừa sức", rồi "an toàn", cuối cùng "thử sức"; trong nhóm xếp theo điểm chuẩn cao → thấp.
      const rank = (v: ProgramView) => (v.fit?.level === "vua-suc" ? 0 : v.fit?.level === "an-toan" ? 1 : v.fit ? 2 : 3);
      return copy.sort((a, b) => rank(a) - rank(b) || byCutoffDesc(a, b));
    }
  }
}

export const programService = {
  /** Apply admissions filters, then count and paginate distinct schools. When `schoolOnly` is true, filters strictly at school level (never matching major/group). */
  async searchSchools(filters: ProgramFilters, options?: { schoolOnly?: boolean }) {
    const [schools, programs] = await Promise.all([
      repositories.schools.findAll(),
      repositories.programs.findAll(),
    ]);

    if (options?.schoolOnly) {
      const programsBySchool = new Map<string, Program[]>();
      for (const p of programs) {
        if (p.hidden) continue;
        const arr = programsBySchool.get(p.schoolId) ?? [];
        arr.push(p);
        programsBySchool.set(p.schoolId, arr);
      }

      const items = schools.filter((school) => {
        if (!matchesSchoolAttributes(school, filters, { includeCampuses: true })) return false;
        if (filters.tuition) {
          const sp = programsBySchool.get(school.id) ?? [];
          const hasMatchingTuition = sp.some((p) =>
            matchesTuitionRange(p.tuitionAvg, filters.tuition!, { inclusiveMax: true }),
          );
          if (!hasMatchingTuition) return false;
        }
        return true;
      });

      if (filters.sort === "ten") {
        items.sort((a, b) => a.name.localeCompare(b.name, "vi"));
      } else if (filters.q?.trim()) {
        const q = filters.q.trim();
        items.sort((a, b) => scoreSchoolSearchMatch(b, q) - scoreSchoolSearchMatch(a, q) || compareSchoolsByPopularity(a, b));
      } else if (items.some((s) => (s.popularityScore ?? 0) > 0 || (s.searchCount ?? 0) > 0)) {
        items.sort(compareSchoolsByPopularity);
      }
      const { pageItems, total, page, pageCount, pageSize } = paginateSlice(items, filters.page, filters.pageSize ?? 24);
      const summaries: Record<string, SchoolSearchSummary> = {};
      for (const school of pageItems) {
        const sp = programsBySchool.get(school.id) ?? [];
        const cutoffs = sp
          .map((p) => p.cutoffs[0]?.score)
          .filter((score): score is number => typeof score === "number" && Number.isFinite(score) && score > 0);
        summaries[school.id] = {
          programCount: sp.length,
          tuitionAvg: computeAverageTuition(sp),
          cutoffMin: cutoffs.length ? Math.min(...cutoffs) : null,
          cutoffMax: cutoffs.length ? Math.max(...cutoffs) : null,
          method: "thpt",
        };
      }
      return { items: pageItems, summaries, total, page, pageCount, pageSize };
    }

    const views = await buildViews(programs, filters.score, filters.method);
    const matching = sortViews(applyFilters(views, filters), filters.sort ?? "phu-hop", filters.score);
    const visibleSchools = new Map(schools.map((school) => [school.id, school]));
    const distinct = new Map<string, School>();
    const matchesBySchool = new Map<string, ProgramView[]>();
    for (const view of matching) {
      const school = visibleSchools.get(view.school.id);
      if (!school) continue;
      distinct.set(school.id, school);
      const matches = matchesBySchool.get(school.id) ?? [];
      matches.push(view);
      matchesBySchool.set(school.id, matches);
    }
    // School-only searches also include schools whose programs have not been entered yet.
    const needsProgram = Boolean(
      filters.score != null ||
        filters.method ||
        filters.combos?.length ||
        filters.tuition ||
        filters.groups?.length ||
        filters.majors?.length,
    );
    if (!needsProgram) {
      for (const school of schools) {
        if (!matchesSchoolAttributes(school, filters)) continue;
        if (!distinct.has(school.id)) distinct.set(school.id, school);
      }
    }
    const items = [...distinct.values()];
    if (filters.sort === "ten") items.sort((a, b) => a.name.localeCompare(b.name, "vi"));
    const { pageItems, total, page, pageCount, pageSize } = paginateSlice(items, filters.page, filters.pageSize ?? 24);
    const summaries: Record<string, SchoolSearchSummary> = {};
    for (const school of pageItems) {
      const matches = matchesBySchool.get(school.id) ?? [];
      const cutoffs = matches.map((view) => view.latestCutoff).filter((score): score is number => score != null);
      summaries[school.id] = {
        programCount: matches.length,
        tuitionAvg: computeAverageTuition(matches.map(({ program }) => program)),
        cutoffMin: cutoffs.length ? Math.min(...cutoffs) : null,
        cutoffMax: cutoffs.length ? Math.max(...cutoffs) : null,
        method: filters.method ?? "thpt",
      };
    }
    return { items: pageItems, summaries, total, page, pageCount, pageSize };
  },

  /** Lọc danh sách ngành học theo bộ lọc tuyển sinh dùng chung (điểm, phương thức, tổ hợp, nhóm ngành, khu vực, học phí, loại hình trường). */
  async searchMajors(filters: ProgramFilters): Promise<MajorListItem[]> {
    const needsProgram = Boolean(
      filters.score != null ||
        filters.method ||
        filters.combos?.length ||
        filters.tuition ||
        filters.regions?.length ||
        filters.types?.length ||
        filters.level ||
        filters.majors?.length,
    );
    const { groups, majors, stats } = await repositories.catalog.findDiscoveryCatalog();
    const groupMap = new Map(groups.map((g) => [g.id, g]));
    const defaultGroup: MajorGroup = { id: "khac", slug: "khac", name: "Khác", icon: "book", tone: "slate" };

    if (!needsProgram) {
      return majors
        .filter((m) => !filters.groups?.length || filters.groups.includes(m.groupId))
        .filter((m) => !filters.q || matchesQuery(filters.q, m.name, m.code, m.summary))
        .map((major) => ({
          major,
          group: groupMap.get(major.groupId) ?? defaultGroup,
          programCount: stats.programCountByMajor[major.id] ?? 0,
          schoolCount: stats.schoolCountByMajor?.[major.id] ?? stats.programCountByMajor[major.id] ?? 0,
        }))
        .sort((a, b) => a.major.name.localeCompare(b.major.name, "vi"));
    }

    const programs = await repositories.programs.findAll();
    const matching = applyFilters(await buildViews(programs, filters.score, filters.method), filters);
    const countsByMajor = new Map<string, { programs: number; schools: Set<string> }>();
    for (const view of matching) {
      const entry = countsByMajor.get(view.major.id) ?? { programs: 0, schools: new Set<string>() };
      entry.programs += 1;
      entry.schools.add(view.school.id);
      countsByMajor.set(view.major.id, entry);
    }

    return majors
      .filter((m) => countsByMajor.has(m.id))
      .map((major) => {
        const counts = countsByMajor.get(major.id)!;
        return {
          major,
          group: groupMap.get(major.groupId) ?? defaultGroup,
          programCount: counts.programs,
          schoolCount: counts.schools.size,
        };
      })
      .sort((a, b) => a.major.name.localeCompare(b.major.name, "vi"));
  },

  async search(filters: ProgramFilters): Promise<ProgramSearchResult> {
    let list: Program[];
    if (filters.schools?.length === 1 && !filters.majors?.length) {
      const token = filters.schools[0].toLowerCase();
      const schools = await repositories.schools.findAll();
      const matched = schools.find(
        (s) =>
          s.id.toLowerCase() === token ||
          s.slug.toLowerCase() === token ||
          s.code.toLowerCase() === token,
      );
      list = matched ? await repositories.programs.findBySchool(matched.id) : [];
    } else if (filters.majors?.length === 1 && !filters.schools?.length) {
      const token = filters.majors[0].toLowerCase();
      const majors = await repositories.majors.findAll();
      const matched = majors.find(
        (m) =>
          m.id.toLowerCase() === token ||
          m.slug.toLowerCase() === token ||
          m.code.toLowerCase() === token,
      );
      list = matched ? await repositories.programs.findByMajor(matched.id) : [];
    } else {
      list = await repositories.programs.findAll();
    }
    const all = await buildViews(list, filters.score, filters.method);
    const filtered = sortViews(applyFilters(all, filters), filters.sort ?? "phu-hop", filters.score);
    const { pageItems, total, page, pageCount, pageSize } = paginateSlice(filtered, filters.page, filters.pageSize ?? 6);

    const suggestions: SearchSuggestion[] = [];
    if (filtered.length === 0) {
      const tryRelax = (label: string, patch: Partial<ProgramFilters>) => {
        const count = applyFilters(all, { ...filters, ...patch }).length;
        if (count > 0) suggestions.push({ label, patch, count });
      };
      if (filters.score != null) tryRelax("Bỏ giới hạn điểm", { score: undefined });
      if (filters.tuition) tryRelax("Bỏ giới hạn học phí", { tuition: undefined });
      if (filters.regions?.length) tryRelax("Mở rộng ra mọi khu vực", { regions: [] });
      if (filters.types?.length) tryRelax("Tất cả loại hình trường", { types: [] });
      if (filters.level) tryRelax("Tất cả bậc đào tạo (Đại học & Cao đẳng)", { level: undefined });
      if (filters.combos?.length) tryRelax("Mọi tổ hợp xét tuyển", { combos: [] });
      if (filters.method && filters.method !== "thpt") tryRelax("Mọi phương thức xét tuyển", { method: undefined, score: undefined });
      if (filters.q) tryRelax(`Bỏ từ khoá “${filters.q}”`, { q: undefined });
      if (suggestions.length === 0 && filters.q) {
        tryRelax(`Chỉ giữ từ khoá “${filters.q}”`, { tuition: undefined, regions: [], types: [], combos: [], groups: [], majors: [] });
      }
    }

    return {
      items: pageItems,
      total,
      page,
      pageCount,
      pageSize,
      suggestions,
    };
  },

  async getBySlug(slug: string, score?: number | null) {
    const program = await repositories.programs.findBySlug(slug);
    if (!program) return null;
    const [view] = await buildViews([program], score);
    const similar = (await buildViews(await repositories.programs.findByMajor(program.majorId), score))
      .filter((v) => v.program.id !== program.id)
      .sort((a, b) => (b.latestCutoff ?? 0) - (a.latestCutoff ?? 0))
      .slice(0, 3);
    return { ...view, similar };
  },

  /** Tối đa 4 chương trình cho trang so sánh. */
  async getByIds(ids: string[], score?: number | null) {
    return buildViews(await repositories.programs.findByIds(ids.slice(0, 4)), score);
  },

  /** Tra cứu nhiều chương trình (danh sách đã lưu, nguyện vọng). */
  async lookup(ids: string[], score?: number | null, method: AdmissionMethodKey = "thpt") {
    return buildViews(await repositories.programs.findByIds(ids.slice(0, 100)), score, method);
  },

  /** Toàn bộ chương trình kèm trường/ngành (dùng cho gợi ý, trang quản trị). */
  async listAll() {
    return buildViews(await repositories.programs.findAll());
  },

  /** Quản trị: gồm cả chương trình/trường/ngành đang ẩn. */
  async listAllAdmin() {
    const views = await buildViews(await repositories.catalogAdmin.listPrograms(), null, "thpt", true);
    return views.filter((v) => v.school && v.major);
  },

  async lookupAdmin(ids: string[]) {
    const set = new Set(ids);
    const views = await buildViews((await repositories.catalogAdmin.listPrograms()).filter((p) => set.has(p.id)), null, "thpt", true);
    return views.filter((v) => v.school && v.major);
  },

  async listBySchool(schoolId: string, score?: number | null) {
    return (await buildViews(await repositories.programs.findBySchool(schoolId), score)).sort(
      (a, b) => (b.latestCutoff ?? 0) - (a.latestCutoff ?? 0),
    );
  },

  async listByMajor(majorId: string, score?: number | null) {
    return (await buildViews(await repositories.programs.findByMajor(majorId), score)).sort(
      (a, b) => (b.latestCutoff ?? 0) - (a.latestCutoff ?? 0),
    );
  },

  async stats() {
    const stats = await repositories.catalog.findDiscoveryStats();
    return { programs: stats.totalPrograms, schools: stats.totalSchools };
  },
};
