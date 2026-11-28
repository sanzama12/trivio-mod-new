import { AdminOperationsController } from "@/controllers/admin-operations.controller";

type Ctx = { params: Promise<{ id: string }> };

/** GET /api/admin/users/[id] — uỷ quyền AdminOperationsController */
export async function GET(_req: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  return AdminOperationsController.getUserDetail(id);
}

/** POST /api/admin/users/[id] — uỷ quyền AdminOperationsController */
export async function POST(req: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  return AdminOperationsController.handleUserAction(req, id);
}
