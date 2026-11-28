/**
 * CONTROLLER LAYER (MVC Architecture) — NotificationController
 * Quản lý thông báo chuông cho người dùng và kênh gửi thông báo từ quản trị viên.
 */
import { NextResponse } from "next/server";
import { requireAdmin, requireUser } from "@/lib/auth";
import { jsonBody, tooMany } from "@/lib/http";
import { rateLimit } from "@/lib/rate-limit";
import { notificationService } from "@/services/notification.service";

const NO_STORE_HEADERS = { "Cache-Control": "private, no-store" };

export class NotificationController {
  static async listUserNotifications(): Promise<Response> {
    const { user, error } = await requireUser();
    if (error) return error;
    const data = await notificationService.list(user.id, 20);
    return NextResponse.json({ ok: true, ...data }, { headers: NO_STORE_HEADERS });
  }

  static async markRead(req: Request): Promise<Response> {
    const { user, error } = await requireUser();
    if (error) return error;
    const { body, error: bodyError } = await jsonBody<{ ids?: unknown }>(req, 4 * 1024);
    if (bodyError) return bodyError;
    const ids = Array.isArray(body?.ids)
      ? body.ids.filter((x): x is string => typeof x === "string").slice(0, 50)
      : undefined;
    const changed = await notificationService.markRead(user.id, ids);
    return NextResponse.json({ ok: true, changed });
  }

  static async listAdmin(): Promise<Response> {
    const { error } = await requireAdmin();
    if (error) return error;
    const [batches, recipients] = await Promise.all([
      notificationService.listAdminBatches(30),
      notificationService.listRecipientOptions(),
    ]);
    return NextResponse.json({ ok: true, batches, recipients }, { headers: NO_STORE_HEADERS });
  }

  static async sendFromAdmin(req: Request): Promise<Response> {
    const { user, error } = await requireAdmin();
    if (error) return error;

    const wait = await rateLimit(`admin-notify:${user.id}`, 30, 3600);
    if (wait) return tooMany(wait);

    const parsed = await jsonBody<{
      target?: unknown;
      userIds?: unknown;
      title?: unknown;
      body?: unknown;
      href?: unknown;
      sendEmail?: unknown;
    }>(req, 16 * 1024);
    if (parsed.error) return parsed.error;

    const payload = parsed.body ?? {};
    const target = payload.target === "user" ? "user" : "all";
    const userIds = Array.isArray(payload.userIds)
      ? payload.userIds.filter((item): item is string => typeof item === "string")
      : [];

    const result = await notificationService.sendFromAdmin(user, {
      target,
      userIds,
      title: typeof payload.title === "string" ? payload.title : "",
      body: typeof payload.body === "string" ? payload.body : "",
      href: typeof payload.href === "string" ? payload.href : null,
      sendEmail: payload.sendEmail === true,
    });

    return NextResponse.json(result, { status: result.ok ? 200 : result.status });
  }
}
