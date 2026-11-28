import { AdminOperationsController } from "@/controllers/admin-operations.controller";

/** POST /api/admin/users — uỷ quyền AdminOperationsController */
export async function POST(req: Request) {
  return AdminOperationsController.createUser(req);
}
