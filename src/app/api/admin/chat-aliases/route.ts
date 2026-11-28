import { AdminOperationsController } from "@/controllers/admin-operations.controller";

/** POST /api/admin/chat-aliases — uỷ quyền AdminOperationsController */
export async function POST(req: Request) {
  return AdminOperationsController.addChatAlias(req);
}
