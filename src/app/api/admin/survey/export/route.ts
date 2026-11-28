import { AdminOperationsController } from "@/controllers/admin-operations.controller";

/** GET /api/admin/survey/export — uỷ quyền AdminOperationsController */
export async function GET() {
  return AdminOperationsController.exportSurveyCsv();
}
