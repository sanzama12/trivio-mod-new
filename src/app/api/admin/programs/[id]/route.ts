import { AdminCatalogController } from "@/controllers/admin-catalog.controller";

type Ctx = { params: Promise<{ id: string }> };

/** PATCH /api/admin/programs/[id] — uỷ quyền AdminCatalogController */
export async function PATCH(req: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  return AdminCatalogController.updateProgram(req, id);
}

/** POST /api/admin/programs/[id] — uỷ quyền AdminCatalogController */
export async function POST(req: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  return AdminCatalogController.verifyProgram(req, id);
}

/** DELETE /api/admin/programs/[id] — uỷ quyền AdminCatalogController */
export async function DELETE(_req: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  return AdminCatalogController.resetProgram(id);
}
