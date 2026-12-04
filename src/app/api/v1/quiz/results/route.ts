import { QuizAssessmentController } from "@/controllers/quiz-assessment.controller";

export const dynamic = "force-dynamic";

/** GET /api/v1/quiz/results — Lịch sử các lần làm bài Holland thuộc người dùng hiện tại. */
export async function GET() {
  return QuizAssessmentController.listResults();
}
