import { AdminOperationsController } from "@/controllers/admin-operations.controller";

/** GET /api/admin/qa — uỷ quyền AdminOperationsController */
export async function GET() {
  return AdminOperationsController.listPendingQa();
}

/** POST /api/admin/qa — uỷ quyền AdminOperationsController */
export async function POST(req: Request) {
  return AdminOperationsController.moderateQa(req);
}
