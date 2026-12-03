import { NotificationController } from "@/controllers/notification.controller";

export const dynamic = "force-dynamic";

/** POST /api/admin/notifications/congratulate — gửi email chúc mừng khách hàng qua Node.js Mail */
export async function POST(req: Request) {
  return NotificationController.sendCongratulationEmail(req);
}
