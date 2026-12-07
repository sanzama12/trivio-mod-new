/**
 * SERVICE LAYER — danh mục trường, ngành, tổ hợp môn.
 */
import type { Major, MajorGroup, Program, Region, School, SchoolType } from "../domain/types";
import { repositories } from "@database/repositories";
import { isPrimaryDocumentUrl } from "./chatbot-evidence";
import { computeAverageTuition } from "../lib/format";
import { firstLetterVi, matchesQuery } from "../lib/text";

import { countBy } from '../lib/collections';

import type { MajorCompareItem, MajorGroupSummary, MajorListItem, SchoolCompareItem } from "../models/dtos";
export type { MajorCompareItem, MajorGroupSummary, MajorListItem, SchoolCompareItem };

export const catalogService = {
  async getDiscoveryPage(opts: { group?: string; q?: string; letter?: string } = {}) {
    const { groups, majors, schools, stats } = await repositories.catalog.findDiscoveryCatalog();
    const countByGroup = countBy(majors, (major) => major.groupId);
    const summaries: MajorGroupSummary[] = groups.map((group) => ({
      group,
      majorCount: countByGroup.get(group.id) ?? 0,
      programCount: stats.programCountByGroup[group.id] ?? 0,
      schoolCount: stats.schoolCountByGroup[group.id] ?? 0,
    }));
    const groupMap = new Map(groups.map((group) => [group.id, group]));
    const defaultGroup: MajorGroup = { id: "khac", slug: "khac", name: "Khác", icon: "book", tone: "slate" };
    const items: MajorListItem[] = majors
      .filter((major) => !opts.group || major.groupId === opts.group)
      .filter((major) => !opts.q || matchesQuery(opts.q, major.name, major.code, major.summary))
      .filter((major) => !opts.letter || firstLetterVi(major.name) === opts.letter)
      .map((major) => ({
        major,
        group: groupMap.get(major.groupId) ?? defaultGroup,
        programCount: stats.programCountByMajor[major.id] ?? 0,
        schoolCount: stats.schoolCountByMajor?.[major.id] ?? stats.programCountByMajor[major.id] ?? 0,
      }))
      .sort((a, b) => a.major.name.localeCompare(b.major.name, "vi"));
    return { groups: summaries, items, schools };
  },

  /** Danh mục công khai theo thứ tự gốc, dùng cho các luồng lập kế hoạch. */
  async getMajors(): Promise<Major[]> {
    return repositories.majors.findAll();
  },

  async getGroups(): Promise<MajorGroup[]> {
    return repositories.majors.findGroups();
  },

  async getCombos() {
    return repositories.catalog.findCombos();
  },

  async getSubjects() {
    return repositories.catalog.findSubjects();
  },

  async getFaqGroups() {
    return repositories.catalog.findFaq();
  },

  async getGroupsWithCounts(): Promise<MajorGroupSummary[]> {
    const [groups, majors, stats] = await Promise.all([
      repositories.majors.findGroups(),
      repositories.majors.findAll(),
      repositories.catalog.findDiscoveryStats(),
    ]);
    const countByGroup = countBy(majors, (major) => major.groupId);
    return groups.map((group) => ({
      group,
      majorCount: countByGroup.get(group.id) ?? 0,
      programCount: stats.programCountByGroup[group.id] ?? 0,
      schoolCount: stats.schoolCountByGroup[group.id] ?? 0,
    }));
  },

  async listMajors(opts: { group?: string; q?: string; letter?: string } = {}): Promise<MajorListItem[]> {
    const [groups, majors, stats] = await Promise.all([
      repositories.majors.findGroups(),
      repositories.majors.findAll(),
      repositories.catalog.findDiscoveryStats(),
    ]);
    const groupMap = new Map(groups.map((g) => [g.id, g]));
    const defaultGroup: MajorGroup = { id: "khac", slug: "khac", name: "Khác", icon: "book", tone: "slate" };
    return majors
      .filter((m) => !opts.group || m.groupId === opts.group)
      .filter((m) => !opts.q || matchesQuery(opts.q, m.name, m.code, m.summary))
      .filter((m) => !opts.letter || firstLetterVi(m.name) === opts.letter)
      .map((major) => ({
        major,
        group: groupMap.get(major.groupId) ?? defaultGroup,
        programCount: stats.programCountByMajor[major.id] ?? 0,
        schoolCount: stats.schoolCountByMajor?.[major.id] ?? stats.programCountByMajor[major.id] ?? 0,
      }))
      .sort((a, b) => a.major.name.localeCompare(b.major.name, "vi"));
  },

  async searchMajorsPaginated(opts: {
    group?: string;
    q?: string;
    letter?: string;
    page?: number;
    limit?: number;
  } = {}) {
    const all = await this.listMajors(opts);
    const total = all.length;
    const limit = Number.isInteger(opts.limit) && (opts.limit ?? 0) > 0 ? (opts.limit as number) : 0;
    const page = Number.isInteger(opts.page) && (opts.page ?? 0) > 0 ? (opts.page as number) : 1;
    return {
      items: limit > 0 ? all.slice((page - 1) * limit, page * limit) : all,
      total,
      page: limit > 0 ? page : 1,
      pageCount: limit > 0 ? Math.ceil(total / limit) : 1,
    };
  },

  async getMajorByIdOrSlug(idOrSlug: string): Promise<Major | null> {
    const majors = await repositories.majors.findAll();
    return majors.find((item) => item.id === idOrSlug || item.slug === idOrSlug) ?? null;
  },

  async getMajorBySlug(slug: string) {
    const major = await repositories.majors.findBySlug(slug);
    if (!major) return null;
    const groups = await repositories.majors.findGroups();
    const defaultGroup: MajorGroup = { id: "khac", slug: "khac", name: "Khác", icon: "book", tone: "slate" };
    return { major, group: groups.find((g) => g.id === major.groupId) ?? defaultGroup };
  },

  async getSchoolByIdOrSlug(idOrSlug: string) {
    const [byId, bySlug] = await Promise.all([repositories.schools.findById(idOrSlug), repositories.schools.findBySlug(idOrSlug)]);
    return byId ?? bySlug;
  },

  async getSchoolDetail(idOrSlug: string) {
    const school = await this.getSchoolByIdOrSlug(idOrSlug);
    if (!school) return null;
    return { school, programs: await repositories.programs.findBySchool(school.id) };
  },

  async getMajorDetail(slug: string) {
    const detail = await this.getMajorBySlug(slug);
    if (!detail) return null;
    return { ...detail, programs: await repositories.programs.findByMajor(detail.major.id) };
  },

  async listSchools(): Promise<School[]> {
    return repositories.schools.findAll();
  },

  /** Tìm trường theo tên, khu vực, ngành đào tạo. */
  async searchSchools(input: {
    q?: string;
    region?: Region;
    type?: SchoolType;
    city?: string;
    majorId?: string;
    majorQuery?: string;
    page?: number;
    limit?: number;
  }) {
    let schools = await repositories.schools.findAll();
    const scopedMajorId = input.majorId && !input.majorQuery && !input.q ? input.majorId : undefined;
    const textFilter =
      input.majorQuery && !input.q
        ? input.majorQuery
        : input.q && !input.majorQuery
          ? input.q
          : undefined;
    const programRows = input.majorId || input.majorQuery || input.q
      ? await repositories.catalog.findSchoolSearchRows(scopedMajorId, textFilter)
      : [];

    if (input.majorId || input.majorQuery) {
      const matchedSchoolIds = new Set<string>();

      for (const p of programRows) {
        if (input.majorId && p.majorId === input.majorId) {
          matchedSchoolIds.add(p.schoolId);
        } else if (input.majorQuery) {
          if (matchesQuery(input.majorQuery, p.programName, p.majorName, p.majorCode)) {
            matchedSchoolIds.add(p.schoolId);
          }
        }
      }
      schools = schools.filter((s) => matchedSchoolIds.has(s.id));
    }

    if (input.q) {
      const schoolProgramMap = new Set<string>();
      for (const p of programRows) {
        if (matchesQuery(input.q, p.programName)) {
          schoolProgramMap.add(p.schoolId);
        }
      }
      schools = schools.filter(
        (s) =>
          matchesQuery(input.q!, s.name, s.shortName, s.code, s.city, s.description) ||
          schoolProgramMap.has(s.id),
      );
    }
    if (input.region) schools = schools.filter((s) => s.region === input.region);
    if (input.type) schools = schools.filter((s) => s.type === input.type);
    if (input.city) schools = schools.filter((s) => s.city.toLowerCase().includes(input.city!));

    const total = schools.length;
    const limit = Number.isInteger(input.limit) && (input.limit ?? 0) > 0 ? (input.limit as number) : 0;
    const page = Number.isInteger(input.page) && (input.page ?? 0) > 0 ? (input.page as number) : 1;
    return {
      items: limit > 0 ? schools.slice((page - 1) * limit, page * limit) : schools,
      total,
      page: limit > 0 ? page : 1,
      pageCount: limit > 0 ? Math.ceil(total / limit) : 1,
    };
  },

  async getSchoolBySlug(slug: string) {
    return repositories.schools.findBySlug(slug);
  },

  /** So sánh từ 2 đến 3 trường đại học chi tiết. */
  async compareSchools(schoolIds: string[]): Promise<SchoolCompareItem[]> {
    const safeIds = schoolIds.slice(0, 3);
    if (safeIds.length === 0) return [];

    const [allSchools, allMajors] = await Promise.all([
      repositories.schools.findAll(),
      repositories.majors.findAll(),
    ]);
    const schoolMap = new Map(allSchools.map((s) => [s.id, s]));
    const majorMap = new Map(allMajors.map((m) => [m.id, m]));
    const selected = safeIds
      .map((id) => schoolMap.get(id) ?? allSchools.find((school) => school.slug === id))
      .filter((school): school is School => !!school);
    const programsBySchool = await Promise.all(selected.map((school) => repositories.programs.findBySchool(school.id)));

    const result: SchoolCompareItem[] = [];

    for (const [index, school] of selected.entries()) {
      const rawPrograms = programsBySchool[index];
      const unverifiedProgramCount = rawPrograms.filter(
        (p) => !(isPrimaryDocumentUrl(p.sourceUrl) && p.sourceCheckedAt),
      ).length;

      const tuitionAvg = computeAverageTuition(rawPrograms);

      const latestThptScores: number[] = [];
      const latestHocbaScores: number[] = [];
      const comboCounts = new Map<string, number>();
      const trainingTypeSet = new Set<string>();
      const durations: number[] = [];
      let totalQuota = 0;

      // Unique methods
      const methodMap = new Map<string, string>();
      for (const p of rawPrograms) {
        if (p.trainingType) trainingTypeSet.add(p.trainingType);
        if (typeof p.durationYears === "number" && p.durationYears > 0) {
          durations.push(p.durationYears);
        }
        if (typeof p.quota === "number" && p.quota > 0) {
          totalQuota += p.quota;
        }
        for (const code of p.combos ?? []) {
          comboCounts.set(code, (comboCounts.get(code) ?? 0) + 1);
        }

        const officialThpt = (p.cutoffs ?? [])
          .filter((c) => !c.estimated && typeof c.score === "number" && c.score > 0)
          .sort((a, b) => b.year - a.year);
        if (officialThpt[0]?.score != null) {
          latestThptScores.push(officialThpt[0].score);
        }

        const officialHocba = (p.altCutoffs ?? [])
          .filter((mc) => mc.method === "hocba" && !mc.estimated && typeof mc.score === "number" && mc.score > 0)
          .sort((a, b) => b.year - a.year);
        if (officialHocba[0]?.score != null) {
          latestHocbaScores.push(officialHocba[0].score);
        }

        for (const m of p.methods || []) {
          if (!methodMap.has(m.name)) {
            methodMap.set(m.name, m.tag);
          }
        }
      }
      const methods = Array.from(methodMap.entries()).map(([name, tag]) => ({ name, tag }));
      const topCombos = Array.from(comboCounts.entries())
        .sort((a, b) => b[1] - a[1])
        .slice(0, 6)
        .map(([code]) => code);

      // Unique majors & latest cutoffs
      const majorsDict = new Map<string, { id: string; name: string; code: string; latestCutoff: number | null }>();
      for (const p of rawPrograms) {
        const m = majorMap.get(p.majorId);
        const mName = m?.name ?? p.name;
        const mCode = m?.code ?? p.admissionCode;
        const sortedCutoffs = [...(p.cutoffs ?? [])]
          .filter((c) => typeof c.score === "number" && c.score > 0)
          .sort((a, b) => b.year - a.year);
        const latest = sortedCutoffs[0]?.score ?? null;
        if (!majorsDict.has(p.majorId)) {
          majorsDict.set(p.majorId, {
            id: p.majorId,
            name: mName,
            code: mCode,
            latestCutoff: latest,
          });
        }
      }
      const majors = Array.from(majorsDict.values());

      // Cutoffs by year
      const yearScoresMap = new Map<number, number[]>();
      for (const p of rawPrograms) {
        for (const c of p.cutoffs || []) {
          if (typeof c.score === "number" && c.score > 0) {
            if (!yearScoresMap.has(c.year)) yearScoresMap.set(c.year, []);
            yearScoresMap.get(c.year)!.push(c.score);
          }
        }
      }
      const cutoffsByYear = Array.from(yearScoresMap.entries())
        .map(([year, scores]) => ({
          year,
          avgScore: Math.round((scores.reduce((a, b) => a + b, 0) / scores.length) * 100) / 100,
          minScore: Math.min(...scores),
          maxScore: Math.max(...scores),
          count: scores.length,
        }))
        .sort((a, b) => a.year - b.year);

      const programsFormatted = rawPrograms.map((p) => ({
        id: p.id,
        sourceUrl: p.sourceUrl,
        sourceCheckedAt: p.sourceCheckedAt,
        name: p.name,
        admissionCode: p.admissionCode,
        majorId: p.majorId,
        majorName: majorMap.get(p.majorId)?.name ?? p.name,
        tuitionAvg: p.tuitionAvg,
        combos: p.combos ?? [],
        methods: (p.methods ?? []).map((m) => ({ name: m.name, tag: m.tag })),
        cutoffs: [...(p.cutoffs ?? [])]
          .filter((c) => typeof c.score === "number" && c.score > 0)
          .sort((a, b) => b.year - a.year)
          .map((c) => ({ year: c.year, score: c.score })),
      }));

      result.push({
        school,
        unverifiedProgramCount,
        tuitionAvg,
        cutoffMin: latestThptScores.length ? Math.min(...latestThptScores) : null,
        cutoffMax: latestThptScores.length ? Math.max(...latestThptScores) : null,
        hocbaMin: latestHocbaScores.length ? Math.min(...latestHocbaScores) : null,
        hocbaMax: latestHocbaScores.length ? Math.max(...latestHocbaScores) : null,
        topCombos,
        trainingTypes: [...trainingTypeSet],
        durationMin: durations.length ? Math.min(...durations) : null,
        durationMax: durations.length ? Math.max(...durations) : null,
        totalQuota,
        programCount: rawPrograms.length,
        majors,
        methods,
        cutoffsByYear,
        programs: programsFormatted,
      });
    }

    return result;
  },

  /** So sánh từ 2 đến 3 ngành học chi tiết. */
  async compareMajors(majorIds: string[]): Promise<MajorCompareItem[]> {
    const safeIds = majorIds.slice(0, 3);
    if (safeIds.length === 0) return [];

    const [allMajors, allGroups, allSchools] = await Promise.all([
      repositories.majors.findAll(),
      repositories.majors.findGroups(),
      repositories.schools.findAll(),
    ]);
    const majorMap = new Map(allMajors.map((m) => [m.id, m]));
    const groupMap = new Map(allGroups.map((g) => [g.id, g]));
    const schoolMap = new Map(allSchools.map((s) => [s.id, s]));
    const defaultGroup: MajorGroup = { id: "khac", slug: "khac", name: "Khác", icon: "book", tone: "slate" };

    const selected = safeIds
      .map((id) => majorMap.get(id) ?? allMajors.find((m) => m.slug === id))
      .filter((m): m is Major => !!m);

    const [programsByMajor, careerRows] = await Promise.all([
      Promise.all(selected.map((m) => repositories.programs.findByMajor(m.id))),
      typeof repositories.majorCareers?.getMany === "function"
        ? repositories.majorCareers.getMany(selected.map((m) => m.id)).catch(() => [])
        : Promise.resolve([]),
    ]);
    const careerMap = new Map(careerRows.map((c) => [c.majorId, c]));
    const result: MajorCompareItem[] = [];

    for (const [index, major] of selected.entries()) {
      const rawPrograms = programsByMajor[index];
      const group = groupMap.get(major.groupId) ?? defaultGroup;
      const careerInfo = careerMap.get(major.id);

      const tuitionAvg = computeAverageTuition(rawPrograms);

      // Điểm chuẩn THPT & các thuộc tính học thuật thực tế
      const thptScores: number[] = [];
      const hocbaScores: number[] = [];
      const comboCounts = new Map<string, number>();
      const methodCounts = new Map<string, number>();
      const trainingTypeSet = new Set<string>();
      const durations: number[] = [];
      let totalQuota = 0;
      const yearScoresMap = new Map<number, number[]>();
      const schoolProgramsDict = new Map<string, Program[]>();
      const schoolsDict = new Map<
        string,
        {
          id: string;
          slug: string;
          name: string;
          shortName: string;
          code: string;
          region: Region;
          type: SchoolType;
          latestCutoff: number | null;
          tuitionAvg: number | null;
        }
      >();

      for (const p of rawPrograms) {
        if (p.trainingType) trainingTypeSet.add(p.trainingType);
        if (typeof p.durationYears === "number" && p.durationYears > 0) {
          durations.push(p.durationYears);
        }
        if (typeof p.quota === "number" && p.quota > 0) {
          totalQuota += p.quota;
        }
        for (const m of p.methods ?? []) {
          if (m.name) methodCounts.set(m.name, (methodCounts.get(m.name) ?? 0) + 1);
        }

        const officialCutoffs = (p.cutoffs ?? []).filter((c) => !c.estimated && typeof c.score === "number" && c.score > 0);
        const sortedCutoffs = [...officialCutoffs].sort((a, b) => b.year - a.year);
        const latestThpt = sortedCutoffs[0]?.score ?? null;
        if (latestThpt != null) thptScores.push(latestThpt);

        for (const c of officialCutoffs) {
          if (!yearScoresMap.has(c.year)) yearScoresMap.set(c.year, []);
          yearScoresMap.get(c.year)!.push(c.score);
        }

        const hocbaCutoffs = (p.altCutoffs ?? [])
          .filter((mc) => mc.method === "hocba" && !mc.estimated && typeof mc.score === "number" && mc.score > 0)
          .sort((a, b) => b.year - a.year);
        if (hocbaCutoffs[0]?.score != null) hocbaScores.push(hocbaCutoffs[0].score);

        for (const code of p.combos ?? []) {
          comboCounts.set(code, (comboCounts.get(code) ?? 0) + 1);
        }

        const school = schoolMap.get(p.schoolId);
        if (school) {
          const listForSchool = schoolProgramsDict.get(school.id) ?? [];
          listForSchool.push(p);
          schoolProgramsDict.set(school.id, listForSchool);

          const existing = schoolsDict.get(school.id);
          if (!existing) {
            schoolsDict.set(school.id, {
              id: school.id,
              slug: school.slug,
              name: school.name,
              shortName: school.shortName,
              code: school.code,
              region: school.region,
              type: school.type,
              latestCutoff: latestThpt,
              tuitionAvg: computeAverageTuition(listForSchool),
            });
          } else {
            if (latestThpt != null && (existing.latestCutoff == null || latestThpt > existing.latestCutoff)) {
              existing.latestCutoff = latestThpt;
            }
            existing.tuitionAvg = computeAverageTuition(listForSchool);
          }
        }
      }

      const combos = Array.from(comboCounts.entries())
        .sort((a, b) => b[1] - a[1])
        .map(([code]) => code);

      const methods = Array.from(methodCounts.entries())
        .sort((a, b) => b[1] - a[1])
        .slice(0, 5)
        .map(([name]) => name);

      const cutoffsByYear = Array.from(yearScoresMap.entries())
        .map(([year, scores]) => ({
          year,
          avgScore: Math.round((scores.reduce((a, b) => a + b, 0) / scores.length) * 100) / 100,
          minScore: Math.min(...scores),
          maxScore: Math.max(...scores),
          count: scores.length,
        }))
        .sort((a, b) => a.year - b.year);

      const schools = Array.from(schoolsDict.values()).sort(
        (a, b) => (b.latestCutoff ?? 0) - (a.latestCutoff ?? 0),
      );

      const regionCounts: Record<Region, number> = { bac: 0, trung: 0, nam: 0 };
      let publicSchoolCount = 0;
      for (const s of schools) {
        if (s.type === "cong-lap") publicSchoolCount += 1;
        if (s.region in regionCounts) regionCounts[s.region] += 1;
      }

      result.push({
        major,
        group,
        programCount: rawPrograms.length,
        schoolCount: schools.length,
        publicSchoolCount,
        regionCounts,
        tuitionAvg,
        cutoffMin: thptScores.length ? Math.min(...thptScores) : null,
        cutoffMax: thptScores.length ? Math.max(...thptScores) : null,
        hocbaMin: hocbaScores.length ? Math.min(...hocbaScores) : null,
        hocbaMax: hocbaScores.length ? Math.max(...hocbaScores) : null,
        combos,
        methods,
        trainingTypes: [...trainingTypeSet],
        durationMin: durations.length ? Math.min(...durations) : null,
        durationMax: durations.length ? Math.max(...durations) : null,
        totalQuota,
        careers: careerInfo?.careers ?? [],
        knowledge: careerInfo?.knowledge ?? "",
        careerOrientation: careerInfo?.careerOrientation ?? "",
        cutoffsByYear,
        schools,
      });
    }

    return result;
  },
};
