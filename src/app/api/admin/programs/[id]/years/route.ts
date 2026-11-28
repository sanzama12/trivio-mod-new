import { AdminCatalogController } from "@/controllers/admin-catalog.controller";

type Ctx = { params: Promise<{ id: string }> };

/** GET /api/admin/programs/[id]/years — uỷ quyền AdminCatalogController */
export async function GET(_req: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  return AdminCatalogController.listProgramYears(id);
}

/** PUT /api/admin/programs/[id]/years — uỷ quyền AdminCatalogController */
export async function PUT(req: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  return AdminCatalogController.saveProgramYears(req, id);
}
