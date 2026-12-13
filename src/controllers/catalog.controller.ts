/**
 * CONTROLLER LAYER — CatalogController
 * Điểm vào duy nhất cho GET /api/schools, /api/majors, /api/programs/compare, /api/programs/lookup, /api/programs/[slug]
 * Nhiệm vụ: parse query, validate nhẹ, gọi catalogService/programService, trả NextResponse. Không chứa business rule.
 * Tối ưu hóa: Đính kèm Cache-Control headers (stale-while-revalidate) để CDN & trình duyệt phục vụ dữ liệu dưới 10ms.
 */
import { NextResponse, type NextRequest } from "next/server";
import { catalogService } from "@/services/catalog.service";
import { programService } from "@/services/program.service";
import { sanitizeSchoolCompareIds, schoolComparisonService } from "@/services/school-comparison.service";
import { majorComparisonService, sanitizeMajorCompareIds } from "@/services/major-comparison.service";
import {
  evaluateProgramsMcdm,
  type PriorityAreaCode,
  type PriorityObjectCode,
} from "@/services/comparison-mcdm.engine";
import { riasecAssessmentService } from "@/services/riasec-assessment.service";
import { getCurrentUser } from "@/lib/auth";
import { readQuizGuestSubject } from "@/lib/quiz-guest";
import { clientIp, jsonBody, tooMany } from "@/lib/http";
import { rateLimit } from "@/lib/rate-limit";
import type { Region, RiasecType, SchoolType } from "@/domain/types";

const CATALOG_CACHE_HEADERS = {
  "Cache-Control": "public, max-age=60, s-maxage=120, stale-while-revalidate=600",
};

const PERSONALIZED_COMPARE_HEADERS = {
  "Cache-Control": "private, max-age=30",
};

async function extractRequestRiasecScores(
  req: Request,
  explicitRaw?: unknown,
): Promise<Record<RiasecType, number> | null> {
  const cookieHeader = req.headers.get("cookie") ?? "";
  if (!cookieHeader.includes("trovio_")) {
    return riasecAssessmentService.resolveActiveRiasecScores({ explicitRaw, owner: null });
  }
  try {
    const [user, guestSubject] = await Promise.all([getCurrentUser(), readQuizGuestSubject()]);
    const subject = user?.id ? `user:${user.id}` : guestSubject;
    return riasecAssessmentService.resolveActiveRiasecScores({
      explicitRaw,
      owner: subject ? { userId: user?.id ?? null, subject, guestSubject } : null,
    });
  } catch {
    return riasecAssessmentService.resolveActiveRiasecScores({ explicitRaw, owner: null });
  }
}

function jsonWithTiming(data: unknown, headers: Record<string, string>, startedAt: number): Response {
  const dur = (performance.now() - startedAt).toFixed(1);
  return NextResponse.json(data, {
    headers: { ...headers, "Server-Timing": `app;dur=${dur}` },
  });
}

export class CatalogController {
  static async searchSchools(req: NextRequest): Promise<Response> {
    const startedAt = performance.now();
    const sp = req.nextUrl.searchParams;
    const data = await catalogService.searchSchools({
      q: sp.get("q")?.trim() || undefined,
      region: (sp.get("region")?.trim() || undefined) as Region | undefined,
      type: (sp.get("type")?.trim() || undefined) as SchoolType | undefined,
      city: sp.get("city")?.trim().toLowerCase() || undefined,
      majorId: sp.get("majorId")?.trim() || undefined,
      majorQuery: sp.get("majorQuery")?.trim() || sp.get("major")?.trim() || undefined,
      page: Number(sp.get("page")),
      limit: Number(sp.get("limit") || sp.get("pageSize")),
    });
    return jsonWithTiming(data, CATALOG_CACHE_HEADERS, startedAt);
  }

  static async compareSchools(req: NextRequest): Promise<Response> {
    const startedAt = performance.now();
    const rawIds = (req.nextUrl.searchParams.get("ids") ?? "").split(",").filter(Boolean);
    const ids = sanitizeSchoolCompareIds(rawIds);
    if (ids.length === 0) {
      const emptyReport = await schoolComparisonService.compare([]);
      return jsonWithTiming({ items: [], report: emptyReport }, CATALOG_CACHE_HEADERS, startedAt);
    }
    const riasecScores = await extractRequestRiasecScores(req, req.nextUrl.searchParams.get("riasec"));
    const [items, report] = await Promise.all([
      catalogService.compareSchools(ids),
      schoolComparisonService.compare(ids, { riasecScores }),
    ]);
    return jsonWithTiming(
      { items, report },
      riasecScores ? PERSONALIZED_COMPARE_HEADERS : CATALOG_CACHE_HEADERS,
      startedAt,
    );
  }

  static async compareMajors(req: NextRequest): Promise<Response> {
    const startedAt = performance.now();
    const rawIds = (req.nextUrl.searchParams.get("ids") ?? "").split(",").filter(Boolean);
    const ids = sanitizeMajorCompareIds(rawIds);
    if (ids.length === 0) {
      const emptyReport = await majorComparisonService.compare([]);
      return jsonWithTiming({ items: [], report: emptyReport }, CATALOG_CACHE_HEADERS, startedAt);
    }
    const riasecScores = await extractRequestRiasecScores(req, req.nextUrl.searchParams.get("riasec"));
    const [items, report] = await Promise.all([
      catalogService.compareMajors(ids),
      majorComparisonService.compare(ids, { riasecScores }),
    ]);
    return jsonWithTiming(
      { items, report },
      riasecScores ? PERSONALIZED_COMPARE_HEADERS : CATALOG_CACHE_HEADERS,
      startedAt,
    );
  }

  static async compareMajorsAi(req: NextRequest): Promise<Response> {
    const startedAt = performance.now();
    const ip = clientIp(req);
    const wait = await rateLimit(`major-compare-ai:${ip}`, 12, 60);
    if (wait) return tooMany(wait);

    const parsed = await jsonBody<{ ids?: unknown; riasecScores?: unknown }>(req, 4 * 1024);
    if (parsed.error) return parsed.error;

    const rawIds = Array.isArray(parsed.body?.ids)
      ? parsed.body.ids.filter((x): x is string => typeof x === "string")
      : [];
    const riasecScores = await extractRequestRiasecScores(req, parsed.body?.riasecScores);
    const outcome = await majorComparisonService.analyzeWithAi(rawIds, { riasecScores });
    if (!outcome.ok) {
      return NextResponse.json(
        outcome.status === 404
          ? { ok: false, message: outcome.message, missingIds: outcome.missingIds }
          : { ok: false, message: outcome.message },
        { status: outcome.status },
      );
    }
    return jsonWithTiming(
      { ok: true, insight: outcome.insight },
      { "Cache-Control": "private, max-age=120" },
      startedAt,
    );
  }

  static async listMajors(req: NextRequest): Promise<Response> {
    const startedAt = performance.now();
    const sp = req.nextUrl.searchParams;
    const data = await catalogService.searchMajorsPaginated({
      group: sp.get("group") ?? undefined,
      q: sp.get("q") ?? undefined,
      letter: sp.get("letter") ?? undefined,
      page: Number(sp.get("page")),
      limit: Number(sp.get("limit") || sp.get("pageSize")),
    });
    return jsonWithTiming(data, CATALOG_CACHE_HEADERS, startedAt);
  }

  static async comparePrograms(req: NextRequest): Promise<Response> {
    const sp = req.nextUrl.searchParams;
    const ids = (sp.get("ids") ?? "").split(",").filter(Boolean);
    const rawScore = Number(sp.get("score"));
    const validScore = Number.isFinite(rawScore) && rawScore >= 10 && rawScore <= 30 ? rawScore : null;
    const rawArea = (sp.get("area") ?? "").trim().toUpperCase();
    const area: PriorityAreaCode =
      rawArea === "KV1" || rawArea === "KV2-NT" || rawArea === "KV2" || rawArea === "KV3" ? rawArea : "KV3";
    const rawObject = (sp.get("object") ?? "").trim().toUpperCase();
    const object: PriorityObjectCode = rawObject === "UT1" || rawObject === "UT2" ? rawObject : "NONE";

    const items = await programService.getByIds(ids, validScore);
    const mcdm =
      items.length >= 2
        ? evaluateProgramsMcdm(items, {
            scoreProfile: validScore !== null ? { rawScore: validScore, area, object } : null,
          })
        : null;

    return NextResponse.json(
      {
        items,
        ...(mcdm
          ? {
              decisionAnalysis: mcdm.analysis,
              effectiveScore: mcdm.effectiveScore,
              probabilitiesByProgramId: mcdm.probabilitiesByProgramId,
            }
          : {}),
      },
      { headers: CATALOG_CACHE_HEADERS },
    );
  }

  static async lookupPrograms(req: NextRequest): Promise<Response> {
    const ids = (req.nextUrl.searchParams.get("ids") ?? "").split(",").filter(Boolean);
    const score = Number(req.nextUrl.searchParams.get("score"));
    const items = await programService.lookup(
      ids,
      Number.isFinite(score) && score > 0 ? score : null,
    );
    return NextResponse.json({ items }, { headers: CATALOG_CACHE_HEADERS });
  }

  static async getSchoolDetail(_req: Request, params: { id: string }): Promise<Response> {
    const detail = await catalogService.getSchoolDetail(params.id);
    if (!detail) return NextResponse.json({ error: "not_found" }, { status: 404 });
    return NextResponse.json(detail, {
      headers: { "Cache-Control": "public, max-age=60, s-maxage=300, stale-while-revalidate=86400" },
    });
  }

  static async getMajorDetail(_req: Request, params: { slug: string }): Promise<Response> {
    const detail = await catalogService.getMajorDetail(params.slug);
    if (!detail) return NextResponse.json({ error: "not_found" }, { status: 404 });
    return NextResponse.json(detail, {
      headers: { "Cache-Control": "public, max-age=60, s-maxage=300, stale-while-revalidate=86400" },
    });
  }

  static async getProgramDetail(_req: Request, params: { slug: string }): Promise<Response> {
    const detail = await programService.getBySlug(params.slug);
    if (!detail) return NextResponse.json({ error: "not_found" }, { status: 404 });
    return NextResponse.json(detail, {
      headers: { "Cache-Control": "public, max-age=60, s-maxage=300, stale-while-revalidate=86400" },
    });
  }
}
