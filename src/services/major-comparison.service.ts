import "server-only";
import { repositories } from "@database/repositories";
import type { Major, MajorGroup } from "@/domain/types";
import type { MajorComparisonReport } from "@/domain/major-comparison";
import { buildMajorComparisonReport, type MajorComparisonRawInput } from "./major-comparison.engine";

const MAX_COMPARE_MAJORS = 3;
const REPORT_CACHE_TTL_MS = 120_000;

interface CachedMajorReport {
  report: MajorComparisonReport;
  expiresAt: number;
}

const reportCache = new Map<string, CachedMajorReport>();

export function invalidateMajorComparisonCache(): void {
  reportCache.clear();
}

export function sanitizeMajorCompareIds(rawIds: string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of rawIds) {
    const clean = raw.trim();
    if (!clean || clean.length > 120) continue;
    if (seen.has(clean)) continue;
    seen.add(clean);
    out.push(clean);
    if (out.length >= MAX_COMPARE_MAJORS) break;
  }
  return out;
}

const FALLBACK_GROUP: MajorGroup = {
  id: "khac",
  slug: "khac",
  name: "Nhóm ngành khác",
  icon: "book",
  tone: "slate",
};

export const majorComparisonService = {
  async compare(rawIds: string[]): Promise<MajorComparisonReport> {
    const requestedIds = sanitizeMajorCompareIds(rawIds);
    if (requestedIds.length === 0) {
      return buildMajorComparisonReport({ requestedIds: [], missingIds: [], inputs: [] });
    }

    const cacheKey = requestedIds.join(",");
    const cached = reportCache.get(cacheKey);
    if (cached && cached.expiresAt > Date.now()) {
      return cached.report;
    }

    const [allMajors, allGroups, allSchools, allCombos, allSubjects] = await Promise.all([
      repositories.majors.findAll(),
      repositories.majors.findGroups(),
      repositories.schools.findAll(),
      repositories.catalog.findCombos(),
      repositories.catalog.findSubjects(),
    ]);

    const byId = new Map(allMajors.map((m) => [m.id, m]));
    const bySlug = new Map(allMajors.map((m) => [m.slug, m]));
    const byCode = new Map(allMajors.map((m) => [m.code, m]));

    const resolvedMajors: Major[] = [];
    const seenIds = new Set<string>();
    const missingIds: string[] = [];

    for (const token of requestedIds) {
      const found = byId.get(token) ?? bySlug.get(token) ?? byCode.get(token);
      if (!found) {
        missingIds.push(token);
        continue;
      }
      if (seenIds.has(found.id)) continue;
      seenIds.add(found.id);
      resolvedMajors.push(found);
    }

    if (resolvedMajors.length === 0) {
      return buildMajorComparisonReport({ requestedIds, missingIds, inputs: [] });
    }

    const resolvedIds = resolvedMajors.map((m) => m.id);
    const [programsList, careerRows, profilesMap] = await Promise.all([
      Promise.all(resolvedMajors.map((m) => repositories.programs.findByMajor(m.id))),
      typeof repositories.majorCareers?.getMany === "function"
        ? repositories.majorCareers.getMany(resolvedIds).catch(() => [])
        : Promise.resolve([]),
      repositories.majorComparisonProfiles.findByMajorIds(resolvedIds),
    ]);

    const groupMap = new Map(allGroups.map((g) => [g.id, g]));
    const schoolsMap = new Map(allSchools.map((s) => [s.id, s]));
    const combosMap = new Map(allCombos.map((c) => [c.code, c]));
    const subjectsMap = new Map(allSubjects.map((s) => [s.id, s]));
    const careerMap = new Map(careerRows.map((c) => [c.majorId, c]));

    const inputs: MajorComparisonRawInput[] = resolvedMajors.map((major, idx) => ({
      major,
      group: groupMap.get(major.groupId) ?? FALLBACK_GROUP,
      career: careerMap.get(major.id) ?? null,
      programs: programsList[idx] ?? [],
      schoolsMap,
      combosMap,
      subjectsMap,
      profile: profilesMap.get(major.id) ?? null,
    }));

    const report = buildMajorComparisonReport({ requestedIds, missingIds, inputs });
    if (reportCache.size > 150) reportCache.clear();
    reportCache.set(cacheKey, { report, expiresAt: Date.now() + REPORT_CACHE_TTL_MS });
    return report;
  },
};
