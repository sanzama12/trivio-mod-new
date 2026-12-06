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
import { schoolComparisonAiService } from "@/services/school-comparison-ai.service";
import { majorComparisonService, sanitizeMajorCompareIds } from "@/services/major-comparison.service";
import { majorComparisonAiService } from "@/services/major-comparison-ai.service";
import { parseRiasecScoresInput } from "@/services/comparison-quiz-fit";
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

async function resolveCompareRiasecScores(
  req: Request,
  explicitRaw?: unknown,
): Promise<Record<RiasecType, number> | null> {
  const fromExplicit = parseRiasecScoresInput(explicitRaw);
  if (fromExplicit) return fromExplicit;

  const cookieHeader = req.headers.get("cookie") ?? "";
  if (!cookieHeader.includes("trovio_")) return null;

  try {
    const [user, guestSubject] = await Promise.all([getCurrentUser(), readQuizGuestSubject()]);
    const subject = user?.id ? `user:${user.id}` : guestSubject;
    if (!subject) return null;
    const history = await riasecAssessmentService.listHistory(
      { userId: user?.id ?? null, subject, guestSubject },
      5,
    );
    const valid = history.find((item) => item.status === "VALID");
    return valid ? parseRiasecScoresInput(valid.scores) : null;
  } catch {
    return null;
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
    const q = sp.get("q")?.trim() || undefined;
    const region = (sp.get("region")?.trim() || undefined) as Region | undefined;
    const type = (sp.get("type")?.trim() || undefined) as SchoolType | undefined;
    const city = sp.get("city")?.trim().toLowerCase() || undefined;
    const majorId = sp.get("majorId")?.trim() || undefined;
    const majorQuery = sp.get("majorQuery")?.trim() || sp.get("major")?.trim() || undefined;
    const pageRaw = Number(sp.get("page"));
    const limitRaw = Number(sp.get("limit") || sp.get("pageSize"));
    const data = await catalogService.searchSchools({
      q,
      region,
      type,
      city,
      majorId,
      majorQuery,
      page: pageRaw,
      limit: limitRaw,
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
    const riasecScores = await resolveCompareRiasecScores(req, req.nextUrl.searchParams.get("riasec"));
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

  static async compareSchoolsAi(req: NextRequest): Promise<Response> {
    const startedAt = performance.now();
    const ip = clientIp(req);
    const wait = await rateLimit(`school-compare-ai:${ip}`, 12, 60);
    if (wait) return tooMany(wait);

    const parsed = await jsonBody<{ ids?: unknown }>(req, 4 * 1024);
    if (parsed.error) return parsed.error;

    const rawIds = Array.isArray(parsed.body?.ids)
      ? parsed.body.ids.filter((x): x is string => typeof x === "string")
      : [];
    const ids = sanitizeSchoolCompareIds(rawIds);
    if (ids.length < 2) {
      return NextResponse.json(
        { ok: false, message: "Cần chọn ít nhất 2 trường đại học để phân tích so sánh." },
        { status: 400 },
      );
    }

    const report = await schoolComparisonService.compare(ids);
    if (report.schools.length < 2) {
      return NextResponse.json(
        {
          ok: false,
          message: "Không đủ 2 trường đại học tồn tại trong hệ thống để phân tích.",
          missingIds: report.missingIds,
        },
        { status: 404 },
      );
    }

    const insight = await schoolComparisonAiService.analyze(report);
    return jsonWithTiming(
      { ok: true, insight },
      { "Cache-Control": "private, max-age=120" },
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
    const riasecScores = await resolveCompareRiasecScores(req, req.nextUrl.searchParams.get("riasec"));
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
    const ids = sanitizeMajorCompareIds(rawIds);
    if (ids.length < 2) {
      return NextResponse.json(
        { ok: false, message: "Cần chọn ít nhất 2 ngành học để phân tích so sánh." },
        { status: 400 },
      );
    }

    const riasecScores = await resolveCompareRiasecScores(req, parsed.body?.riasecScores);
    const report = await majorComparisonService.compare(ids, { riasecScores });
    if (report.majors.length < 2) {
      return NextResponse.json(
        {
          ok: false,
          message: "Không đủ 2 ngành học tồn tại trong hệ thống để phân tích.",
          missingIds: report.missingIds,
        },
        { status: 404 },
      );
    }

    const quizEvaluations = riasecScores
      ? await majorComparisonService.evaluateQuizFitForMajors(
          report.majors.map((m) => m.id),
          riasecScores,
        )
      : [];

    const insight = await majorComparisonAiService.analyze(report, {
      riasecScores,
      quizEvaluations,
    });
    return jsonWithTiming(
      { ok: true, insight },
      { "Cache-Control": "private, max-age=120" },
      startedAt,
    );
  }

  static async listMajors(req: NextRequest): Promise<Response> {
    const startedAt = performance.now();
    const sp = req.nextUrl.searchParams;
    const pageRaw = Number(sp.get("page"));
    const limitRaw = Number(sp.get("limit") || sp.get("pageSize"));
    const all = await catalogService.listMajors({
      group: sp.get("group") ?? undefined,
      q: sp.get("q") ?? undefined,
      letter: sp.get("letter") ?? undefined,
    });
    const total = all.length;
    const limit = Number.isInteger(limitRaw) && limitRaw > 0 ? limitRaw : 0;
    const page = Number.isInteger(pageRaw) && pageRaw > 0 ? pageRaw : 1;
    const items = limit > 0 ? all.slice((page - 1) * limit, page * limit) : all;
    return jsonWithTiming(
      {
        items,
        total,
        page: limit > 0 ? page : 1,
        pageCount: limit > 0 ? Math.ceil(total / limit) : 1,
      },
      CATALOG_CACHE_HEADERS,
      startedAt,
    );
  }

  static async comparePrograms(req: NextRequest): Promise<Response> {
    const ids = (req.nextUrl.searchParams.get("ids") ?? "").split(",").filter(Boolean);
    const score = Number(req.nextUrl.searchParams.get("score"));
    const items = await programService.getByIds(
      ids,
      Number.isFinite(score) && score > 0 ? score : null
    );
    return NextResponse.json({ items }, { headers: CATALOG_CACHE_HEADERS });
  }

  static async lookupPrograms(req: NextRequest): Promise<Response> {
    const ids = (req.nextUrl.searchParams.get("ids") ?? "").split(",").filter(Boolean);
    const score = Number(req.nextUrl.searchParams.get("score"));
    const items = await programService.lookup(
      ids,
      Number.isFinite(score) && score > 0 ? score : null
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
