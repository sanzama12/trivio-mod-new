import { AnalyticsController } from "@/controllers/analytics.controller";

/** POST /api/events — uỷ quyền AnalyticsController */
export async function POST(req: Request) {
  return AnalyticsController.trackEvent(req);
}
