import { QuizAssessmentController } from "@/controllers/quiz-assessment.controller";

export const dynamic = "force-dynamic";

/** POST /api/v1/quiz/recommendations — Đối chiếu O*NET Pearson (có lọc Job Zone / mở rộng >200) hoặc khám phá theo nhóm nổi trội (IH). */
export async function POST(request: Request) {
  return QuizAssessmentController.getRecommendations(request);
}
