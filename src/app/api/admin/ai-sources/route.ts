import { AdminOperationsController } from "@/controllers/admin-operations.controller";

/** POST /api/admin/ai-sources — uỷ quyền AdminOperationsController */
export async function POST(req: Request) {
  return AdminOperationsController.manageAiSources(req);
}
