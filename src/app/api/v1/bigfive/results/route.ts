import { BigFiveAssessmentController } from "@/controllers/bigfive-assessment.controller";

export const dynamic = "force-dynamic";

/** GET /api/v1/bigfive/results — Lịch sử làm bài Big Five OCEAN thuộc chủ sở hữu hiện tại. */
export async function GET() {
  return BigFiveAssessmentController.listResults();
}
