import { BigFiveAssessmentController } from "@/controllers/bigfive-assessment.controller";

export const dynamic = "force-dynamic";

/** POST /api/v1/bigfive/submit — Nộp 50 câu IPIP-BFM-50, backend tự chấm & lưu bản ghi mới. */
export async function POST(request: Request) {
  return BigFiveAssessmentController.submit(request);
}
