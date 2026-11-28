import { NotificationController } from "@/controllers/notification.controller";

/** POST /api/notifications/read — uỷ quyền NotificationController */
export async function POST(req: Request) {
  return NotificationController.markRead(req);
}
