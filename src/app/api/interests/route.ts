import { AnalyticsController } from "@/controllers/analytics.controller";

export const dynamic = "force-dynamic";

/** GET /api/interests — uỷ quyền AnalyticsController */
export async function GET() {
  return AnalyticsController.listPublicInterests();
}
