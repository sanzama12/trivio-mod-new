import { AdminCatalogController } from "@/controllers/admin-catalog.controller";

/** POST /api/admin/suggestions — uỷ quyền AdminCatalogController */
export async function POST(req: Request) {
  return AdminCatalogController.manageSuggestions(req);
}
