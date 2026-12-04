import { QuizAssessmentController } from "@/controllers/quiz-assessment.controller";

export const dynamic = "force-dynamic";

/** GET /api/v1/quiz/results/[id] — Xem lại báo cáo một lần làm bài (kiểm tra quyền sở hữu). */
export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  return QuizAssessmentController.getResult(request, id);
}

/** DELETE /api/v1/quiz/results/[id] — Xóa một kết quả trắc nghiệm thuộc quyền sở hữu. */
export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  return QuizAssessmentController.deleteResult(id);
}
