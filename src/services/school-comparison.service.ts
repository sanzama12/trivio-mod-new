import "server-only";
import { repositories } from "@database/repositories";
import type { Program, RiasecType, School } from "@/domain/types";
import type { UniversityComparisonReport } from "@/domain/school-comparison";
import { buildUniversityComparisonReport, type SchoolComparisonRawInput } from "./school-comparison.engine";
import { evaluateComparedSchoolsQuizFit } from "./comparison-quiz-fit";

const MAX_COMPARE_SCHOOLS = 3;
const REPORT_CACHE_TTL_MS = 120_000;

interface CachedReportEntry {
  report: UniversityComparisonReport;
  expiresAt: number;
}

const reportCache = new Map<string, CachedReportEntry>();

export function invalidateSchoolComparisonCache(): void {
  reportCache.clear();
}

/**
 * Chuẩn hóa danh sách ID đầu vào: loại bỏ chuỗi rỗng, chống trùng lặp, giữ nguyên thứ tự người dùng chọn,
 * tối đa 3 trường đại học theo BR-01.
 */
export function sanitizeSchoolCompareIds(rawIds: string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of rawIds) {
    const clean = raw.trim();
    if (!clean || clean.length > 120) continue;
    if (seen.has(clean)) continue;
    seen.add(clean);
    out.push(clean);
    if (out.length >= MAX_COMPARE_SCHOOLS) break;
  }
  return out;
}

export interface SchoolCompareOptions {
  riasecScores?: Record<RiasecType, number> | null;
}

export const schoolComparisonService = {
  async compare(rawIds: string[], options?: SchoolCompareOptions): Promise<UniversityComparisonReport> {
    const requestedIds = sanitizeSchoolCompareIds(rawIds);
    if (requestedIds.length === 0) {
      return buildUniversityComparisonReport({ requestedIds: [], missingIds: [], inputs: [] });
    }

    const riasecScores = options?.riasecScores ?? null;
    const scoreSig = riasecScores
      ? `::${riasecScores.R},${riasecScores.I},${riasecScores.A},${riasecScores.S},${riasecScores.E},${riasecScores.C}`
      : "";
    const cacheKey = `${requestedIds.join(",")}${scoreSig}`;
    const cached = reportCache.get(cacheKey);
    if (cached && cached.expiresAt > Date.now()) {
      return cached.report;
    }

    const allSchools = await repositories.schools.findAll();
    const byId = new Map(allSchools.map((s) => [s.id, s]));
    const bySlug = new Map(allSchools.map((s) => [s.slug, s]));
    const byCode = new Map(allSchools.map((s) => [s.code.toUpperCase(), s]));

    const resolvedSchools: School[] = [];
    const seenResolvedIds = new Set<string>();
    const missingIds: string[] = [];

    for (const token of requestedIds) {
      const found = byId.get(token) ?? bySlug.get(token) ?? byCode.get(token.toUpperCase());
      if (!found) {
        missingIds.push(token);
        continue;
      }
      if (seenResolvedIds.has(found.id)) continue;
      seenResolvedIds.add(found.id);
      resolvedSchools.push(found);
    }

    if (resolvedSchools.length === 0) {
      return buildUniversityComparisonReport({ requestedIds, missingIds, inputs: [] });
    }

    const resolvedIds = resolvedSchools.map((s) => s.id);
    const [programsList, profilesMap] = await Promise.all([
      Promise.all(resolvedSchools.map((s) => repositories.programs.findBySchool(s.id))),
      repositories.schoolComparisonProfiles.findBySchoolIds(resolvedIds),
    ]);

    const inputs: SchoolComparisonRawInput[] = resolvedSchools.map((school, idx) => ({
      school,
      programs: programsList[idx] ?? [],
      profile: profilesMap.get(school.id) ?? null,
    }));

    let quizHighlight = null;
    if (riasecScores && resolvedSchools.length >= 2) {
      const [allMajors, occupations, mappings] = await Promise.all([
        repositories.majors.findAll().catch(() => []),
        repositories.onetOccupations.findAll().catch(() => []),
        repositories.majorOccupations.findAll().catch(() => []),
      ]);
      if (allMajors.length > 0 && occupations.length > 0 && mappings.length > 0) {
        const programsBySchool = new Map<string, readonly Program[]>(
          resolvedSchools.map((s, idx) => [s.id, programsList[idx] ?? []]),
        );
        quizHighlight = evaluateComparedSchoolsQuizFit({
          schools: resolvedSchools,
          programsBySchool,
          allMajors,
          userScores: riasecScores,
          occupations,
          mappings,
        }).highlight;
      }
    }

    const report = buildUniversityComparisonReport({
      requestedIds,
      missingIds,
      inputs,
      quizHighlight,
    });

    if (reportCache.size > 150) {
      reportCache.clear();
    }
    reportCache.set(cacheKey, { report, expiresAt: Date.now() + REPORT_CACHE_TTL_MS });
    return report;
  },
};
