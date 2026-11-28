import { AdminCatalogController } from "@/controllers/admin-catalog.controller";

/** GET /api/admin/scores — uỷ quyền AdminCatalogController */
export async function GET() {
  return AdminCatalogController.exportScoresCsv();
}

/** POST /api/admin/scores — uỷ quyền AdminCatalogController */
export async function POST(req: Request) {
  return AdminCatalogController.manageScores(req);
}
