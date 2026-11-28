/**
 * CONTROLLER LAYER (MVC Architecture) — AnalyticsController
 * Tiếp nhận sự kiện hành vi ẩn danh và danh mục sở thích công khai.
 */
import { NextResponse } from "next/server";
import { clientIp, jsonBody, tooMany } from "@/lib/http";
import { rateLimit } from "@/lib/rate-limit";
import { interestService } from "@/services";
import { analyticsService } from "@/services/analytics.service";

export class AnalyticsController {
  /** POST /api/events */
  static async trackEvent(req: Request): Promise<Response> {
    const { body, error } = await jsonBody<{ event?: unknown; usage?: unknown; id?: unknown; anon?: unknown }>(req, 512);
    if (error) return error;
    const wait = await rateLimit(`events:${clientIp(req)}`, 120, 600);
    if (wait) return tooMany(wait);
    const ok =
      body?.usage !== undefined
        ? await analyticsService.trackUsage(body.usage, body.id, body.anon)
        : await analyticsService.track(body?.event, body?.anon);
    return NextResponse.json({ ok }, { status: ok ? 200 : 400 });
  }

  /** GET /api/interests */
  static async listPublicInterests(): Promise<Response> {
    const items = await interestService.listPublic();
    return NextResponse.json(
      { items },
      { headers: { "Cache-Control": "public, max-age=60, s-maxage=120, stale-while-revalidate=300" } },
    );
  }
}
