import { AdminCatalogController } from "@/controllers/admin-catalog.controller";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/** GET /api/admin/import — uỷ quyền AdminCatalogController */
export async function GET(req: Request) {
  return AdminCatalogController.downloadImportTemplate(req);
}

/** POST /api/admin/import — uỷ quyền AdminCatalogController */
export async function POST(req: Request) {
  return AdminCatalogController.processImport(req);
}
