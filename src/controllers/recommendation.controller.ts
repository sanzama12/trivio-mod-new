/**
 * CONTROLLER LAYER (MVC Architecture) — RecommendationController
 * Tiếp nhận yêu cầu gợi ý ngành học theo sở thích, môn thế mạnh và kết quả trắc nghiệm Holland RIASEC.
 */
import { NextResponse } from "next/server";
import { majorRecommendationService } from "../services/major-recommendation.service";
import { apiError, apiOk, withApiErrors } from "../lib/api-response";
import { jsonBody } from "../lib/http";
import { sanitizeRiasec, sanitizeRiasecResult } from "../services/riasec.service";
import { getRiasecRecommendationReport } from "../services/riasec-major-suggestion.service";
import type { MatchedFitTier } from "../domain/onet-riasec";
import { sanitizeContentViews } from "../domain/browsing";

export class RecommendationController {
  static async getMajorRecommendations(req: Request): Promise<Response> {
    const { body, error } = await jsonBody(req, 48 * 1024);
    if (error) return error;
    const source = body ?? {};
    const ids = (value: unknown, max: number) =>
      Array.isArray(value)
        ? Array.from(new Set(value.filter((id): id is string => typeof id === "string" && /^[a-z0-9][a-z0-9-]{0,99}$/.test(id)))).slice(0, max)
        : [];
    const useSavedBehavior = source.useSavedBehavior === true;
    const items = await majorRecommendationService.recommend(
      {
        groupIds: ids(source.groupIds, 12),
        interestMajorIds: ids(source.interestMajorIds, 20),
        strongSubjectIds: ids(source.strongSubjectIds, 12),
        interestIds: ids(source.interestIds, 20),
        behaviorProgramIds: useSavedBehavior ? ids(source.behaviorProgramIds, 200) : [],
        riasec: sanitizeRiasec(source.riasec),
        contentViews: source.useBrowsingBehavior === true ? sanitizeContentViews(source.contentViews) : [],
        query: typeof source.query === "string" ? source.query.trim().slice(0, 100) : undefined,
      },
      typeof source.limit === "number" && Number.isInteger(source.limit) ? source.limit : 8,
    );
    return NextResponse.json({ items, usedSavedBehavior: useSavedBehavior });
  }

  /** POST /api/v1/quiz/major-suggestions */
  static async getQuizMajorSuggestions(request: Request): Promise<Response> {
    return withApiErrors(async () => {
      const { body, error } = await jsonBody<{
        result?: unknown;
        jobZones?: unknown;
        fitTiers?: unknown;
        override200Cap?: unknown;
      }>(request, 12 * 1024);
      if (error) return error;
      const result = sanitizeRiasecResult(body?.result);
      if (!result) {
        const response = apiError(400, "VALIDATION_ERROR", "Kết quả trắc nghiệm không hợp lệ.");
        response.headers.set("Cache-Control", "private, no-store");
        return response;
      }
      const jobZones = Array.isArray(body?.jobZones)
        ? body.jobZones.map((n) => Number(n)).filter((n) => Number(n) && Number.isInteger(n) && n >= 1 && n <= 5)
        : [];
      const validTiers: MatchedFitTier[] = ["BEST", "GOOD", "OKAY"];
      const fitTiers = Array.isArray(body?.fitTiers)
        ? body.fitTiers.filter((t): t is MatchedFitTier => typeof t === "string" && validTiers.includes(t as MatchedFitTier))
        : [];
      const report = await getRiasecRecommendationReport(result, {
        jobZones,
        fitTiers,
        override200Cap: body?.override200Cap === true,
      });
      return apiOk(report.majors, {
        meta: { report },
        headers: { "Cache-Control": "private, no-store" },
      });
    });
  }
}
