import { AdminCatalogController } from "@/controllers/admin-catalog.controller";

/** POST /api/admin/catalog — uỷ quyền AdminCatalogController */
export async function POST(req: Request) {
  return AdminCatalogController.manageCatalog(req);
}
