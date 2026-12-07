import { type NextRequest } from "next/server";
import { QuizAssessmentController } from "@/controllers/quiz-assessment.controller";

/** GET /api/v1/quiz/occupation-detail?code=53-2021.00 — Uỷ quyền QuizAssessmentController. */
export async function GET(req: NextRequest): Promise<Response> {
  return QuizAssessmentController.getOccupationDetail(req);
}
