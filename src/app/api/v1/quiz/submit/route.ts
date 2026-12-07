import { QuizAssessmentController } from "@/controllers/quiz-assessment.controller";

export const dynamic = "force-dynamic";

/** POST /api/v1/quiz/submit — Nộp 60 câu trả lời Holland RIASEC (O*NET IP Short Form), backend tự chấm điểm và lưu lịch sử mới. */
export async function POST(request: Request) {
  return QuizAssessmentController.submit(request);
}
