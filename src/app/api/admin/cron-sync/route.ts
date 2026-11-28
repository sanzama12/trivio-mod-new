import { AdminCatalogController } from "@/controllers/admin-catalog.controller";

/** POST /api/admin/cron-sync — uỷ quyền AdminCatalogController */
export async function POST() {
  return AdminCatalogController.runCronSync();
}
