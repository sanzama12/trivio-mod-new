import { AdminCatalogController } from "@/controllers/admin-catalog.controller";

/** GET /api/admin/unified-entry — uỷ quyền AdminCatalogController */
export async function GET(req: Request) {
  return AdminCatalogController.listUnifiedEntry(req);
}

/** POST /api/admin/unified-entry — uỷ quyền AdminCatalogController */
export async function POST(req: Request) {
  return AdminCatalogController.saveUnifiedEntry(req);
}

/** PATCH /api/admin/unified-entry — uỷ quyền AdminCatalogController */
export async function PATCH(req: Request) {
  return AdminCatalogController.quickUpdateUnifiedEntry(req);
}
