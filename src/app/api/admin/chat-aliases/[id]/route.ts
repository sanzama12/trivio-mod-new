import { AdminOperationsController } from "@/controllers/admin-operations.controller";

/** DELETE /api/admin/chat-aliases/[id] — uỷ quyền AdminOperationsController */
export async function DELETE(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  return AdminOperationsController.deleteChatAlias(id);
}
