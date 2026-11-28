import { NotificationController } from "@/controllers/notification.controller";

/** GET /api/notifications — uỷ quyền NotificationController */
export async function GET() {
  return NotificationController.listUserNotifications();
}
