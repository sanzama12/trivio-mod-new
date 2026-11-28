import { NotificationController } from "@/controllers/notification.controller";

export const dynamic = "force-dynamic";

/** GET /api/admin/notifications — uỷ quyền NotificationController */
export async function GET() {
  return NotificationController.listAdmin();
}

/** POST /api/admin/notifications — uỷ quyền NotificationController */
export async function POST(req: Request) {
  return NotificationController.sendFromAdmin(req);
}
