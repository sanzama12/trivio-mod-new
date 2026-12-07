/**
 * CONTROLLER LAYER (MVC Architecture) — RecommendationController
 * Tiếp nhận yêu cầu gợi ý ngành học theo sở thích, môn thế mạnh và kết quả trắc nghiệm Holland RIASEC.
 */
import { NextResponse } from "next/server";
import {
  majorRecommendationService,
  normalizeMajorRecommendationRequest,
} from "../services/major-recommendation.service";
import { apiError, apiOk, withApiErrors } from "../lib/api-response";
import { jsonBody } from "../lib/http";
import { sanitizeRiasecResult } from "../services/riasec.service";
import {
  getRiasecRecommendationReport,
  parseRiasecRecommendationOptions,
} from "../services/riasec-major-suggestion.service";

export class RecommendationController {
  static async getMajorRecommendations(req: Request): Promise<Response> {
    const { body, error } = await jsonBody(req, 48 * 1024);
    if (error) return error;
    const { input, limit, usedSavedBehavior } = normalizeMajorRecommendationRequest(
      body && typeof body === "object" && !Array.isArray(body) ? (body as Record<string, unknown>) : {},
    );
    const items = await majorRecommendationService.recommend(input, limit);
    return NextResponse.json({ items, usedSavedBehavior });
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
      const options = parseRiasecRecommendationOptions({
        jobZones: body?.jobZones,
        fitTiers: body?.fitTiers,
        override200Cap: body?.override200Cap,
      });
      const report = await getRiasecRecommendationReport(result, options);
      return apiOk(report.majors, {
        meta: { report },
        headers: { "Cache-Control": "private, no-store" },
      });
    });
  }
}
