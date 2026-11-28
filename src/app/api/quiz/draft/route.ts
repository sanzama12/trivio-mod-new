import { QuizDraftController } from "@/controllers/quiz-draft.controller";

export const dynamic = "force-dynamic";

/** GET /api/quiz/draft — uỷ quyền QuizDraftController */
export async function GET() {
  return QuizDraftController.get();
}

/** PUT /api/quiz/draft — uỷ quyền QuizDraftController */
export async function PUT(req: Request) {
  return QuizDraftController.save(req);
}

/** POST /api/quiz/draft — uỷ quyền QuizDraftController */
export async function POST(req: Request) {
  return QuizDraftController.save(req);
}

/** DELETE /api/quiz/draft — uỷ quyền QuizDraftController */
export async function DELETE(req: Request) {
  return QuizDraftController.remove(req);
}
