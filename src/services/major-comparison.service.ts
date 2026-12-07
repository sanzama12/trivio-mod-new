import "server-only";
import { repositories } from "@database/repositories";
import type { Major, MajorGroup, RiasecType } from "@/domain/types";
import type { MajorComparisonReport } from "@/domain/major-comparison";
import { buildMajorComparisonReport, type MajorComparisonRawInput } from "./major-comparison.engine";
import {
  buildMajorQuizFitHighlight,
  evaluateComparedMajorsQuizFit,
  type MajorQuizFitEvaluation,
} from "./comparison-quiz-fit";
import { majorComparisonAiService } from "./major-comparison-ai.service";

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

export interface MajorCompareOptions {
  riasecScores?: Record<RiasecType, number> | null;
}

export const majorComparisonService = {
  async compare(rawIds: string[], options?: MajorCompareOptions): Promise<MajorComparisonReport> {
    const requestedIds = sanitizeMajorCompareIds(rawIds);
    if (requestedIds.length === 0) {
      return buildMajorComparisonReport({ requestedIds: [], missingIds: [], inputs: [] });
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

    const [allMajors, allGroups, allSchools, allCombos, allSubjects] = await Promise.all([
      repositories.majors.findAll(),
      repositories.majors.findGroups(),
      repositories.schools.findAll(),
      repositories.catalog.findCombos(),
      repositories.catalog.findSubjects(),
    ]);

    const byId = new Map(allMajors.map((m) => [m.id, m]));
    const bySlug = new Map(allMajors.map((m) => [m.slug, m]));
    const byCode = new Map<string, Major>();
    for (const m of allMajors) {
      if (!m.code) continue;
      const prev = byCode.get(m.code);
      if (!prev) {
        byCode.set(m.code, m);
        continue;
      }
      const prevHasParen = /[()]/.test(prev.name);
      const curHasParen = /[()]/.test(m.name);
      if ((prevHasParen && !curHasParen) || (prevHasParen === curHasParen && m.name.length < prev.name.length)) {
        byCode.set(m.code, m);
      }
    }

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

    let quizHighlight = null;
    if (riasecScores && resolvedMajors.length >= 2) {
      const [occupations, mappings] = await Promise.all([
        repositories.onetOccupations.findAll().catch(() => []),
        repositories.majorOccupations.findAll().catch(() => []),
      ]);
      if (occupations.length > 0 && mappings.length > 0) {
        const evals = evaluateComparedMajorsQuizFit({
          majors: resolvedMajors,
          userScores: riasecScores,
          occupations,
          mappings,
        });
        quizHighlight = buildMajorQuizFitHighlight(riasecScores, evals);
      }
    }

    const report = buildMajorComparisonReport({ requestedIds, missingIds, inputs, quizHighlight });
    if (reportCache.size > 150) reportCache.clear();
    reportCache.set(cacheKey, { report, expiresAt: Date.now() + REPORT_CACHE_TTL_MS });
    return report;
  },

  async evaluateQuizFitForMajors(
    majorIds: string[],
    riasecScores: Record<RiasecType, number>,
  ): Promise<MajorQuizFitEvaluation[]> {
    const [allMajors, occupations, mappings] = await Promise.all([
      repositories.majors.findAll(),
      repositories.onetOccupations.findAll().catch(() => []),
      repositories.majorOccupations.findAll().catch(() => []),
    ]);
    if (occupations.length === 0 || mappings.length === 0) return [];
    const byId = new Map(allMajors.map((m) => [m.id, m]));
    const resolved = majorIds.map((id) => byId.get(id)).filter((m): m is Major => Boolean(m));
    return evaluateComparedMajorsQuizFit({
      majors: resolved,
      userScores: riasecScores,
      occupations,
      mappings,
    });
  },

  /**
   * Điều phối trọn gói luồng phân tích AI So sánh ngành (kiểm tra số lượng ngành hợp lệ,
   * đối chiếu RIASEC O*NET nếu có và gọi động cơ phân tích AI/fallback).
   */
  async analyzeWithAi(rawIds: string[], options?: MajorCompareOptions) {
    const ids = sanitizeMajorCompareIds(rawIds);
    if (ids.length < 2) {
      return {
        ok: false as const,
        status: 400 as const,
        message: "Cần chọn ít nhất 2 ngành học để phân tích so sánh.",
      };
    }
    const riasecScores = options?.riasecScores ?? null;
    const report = await this.compare(ids, { riasecScores });
    if (report.majors.length < 2) {
      return {
        ok: false as const,
        status: 404 as const,
        message: "Không đủ 2 ngành học tồn tại trong hệ thống để phân tích.",
        missingIds: report.missingIds,
      };
    }
    const quizEvaluations = riasecScores
      ? await this.evaluateQuizFitForMajors(
          report.majors.map((m) => m.id),
          riasecScores,
        )
      : [];
    const insight = await majorComparisonAiService.analyze(report, {
      riasecScores,
      quizEvaluations,
    });
    return { ok: true as const, insight };
  },
};
