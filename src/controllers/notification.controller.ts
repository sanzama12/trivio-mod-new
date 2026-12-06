/**
 * CONTROLLER LAYER (MVC Architecture) — NotificationController
 * Skinny Controller: xác thực quyền, giới hạn tốc độ, chuẩn hoá input và uỷ quyền cho NotificationService.
 */
import { NextResponse } from "next/server";
import { requireAdmin, requireUser } from "@/lib/auth";
import { jsonBody, tooMany } from "@/lib/http";
import { rateLimit } from "@/lib/rate-limit";
import type { ReadyEmailTemplateKey } from "@/services/email-templates";
import { getMailerStatus } from "@/services/mailer";
import {
  notificationService,
  type AdminCongratulationEmailInput,
} from "@/services/notification.service";

const NO_STORE_HEADERS = { "Cache-Control": "private, no-store" };

function toStringArray(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((item): item is string => typeof item === "string") : [];
}

function parseCongratulationInput(payload: Record<string, unknown>): AdminCongratulationEmailInput {
  const recipientMode =
    payload.recipientMode === "donors"
      ? "donors"
      : payload.recipientMode === "manual"
        ? "manual"
        : "users";

  const template: ReadyEmailTemplateKey =
    payload.template === "birthday"
      ? "birthday"
      : payload.template === "announcement"
        ? "announcement"
        : "donation";

  return {
    template,
    recipientMode,
    sendToAll: payload.sendToAll === true,
    userIds: toStringArray(payload.userIds),
    donorEmails: toStringArray(payload.donorEmails),
    manualEmails: typeof payload.manualEmails === "string" ? payload.manualEmails : "",
    title: typeof payload.title === "string" ? payload.title : "",
    body: typeof payload.body === "string" ? payload.body : "",
    href: typeof payload.href === "string" ? payload.href : null,
    ctaLabel: typeof payload.ctaLabel === "string" ? payload.ctaLabel : null,
    sendBell: payload.sendBell !== false,
    highlightLabel: typeof payload.highlightLabel === "string" ? payload.highlightLabel : null,
    highlightValue: typeof payload.highlightValue === "string" ? payload.highlightValue : null,
  };
}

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
    const ids = Array.isArray(body?.ids) ? toStringArray(body.ids).slice(0, 50) : undefined;
    const changed = await notificationService.markRead(user.id, ids);
    return NextResponse.json({ ok: true, changed });
  }

  static async listAdmin(): Promise<Response> {
    const { error } = await requireAdmin();
    if (error) return error;
    const [batches, recipients, donors] = await Promise.all([
      notificationService.listAdminBatches(30),
      notificationService.listRecipientOptions(),
      notificationService.listDonorRecipients(100),
    ]);
    return NextResponse.json(
      { ok: true, batches, recipients, donors, mailer: getMailerStatus() },
      { headers: NO_STORE_HEADERS },
    );
  }

  static async sendCongratulationEmail(req: Request): Promise<Response> {
    const { user, error } = await requireAdmin();
    if (error) return error;

    const wait = await rateLimit(`admin-congrats-mail:${user.id}`, 40, 3600);
    if (wait) return tooMany(wait);

    const parsed = await jsonBody<Record<string, unknown>>(req, 32 * 1024);
    if (parsed.error) return parsed.error;

    const result = await notificationService.sendCongratulationEmails(
      user,
      parseCongratulationInput(parsed.body ?? {}),
    );
    return NextResponse.json(result, { status: result.ok ? 200 : result.status });
  }

  static async sendFromAdmin(req: Request): Promise<Response> {
    const { user, error } = await requireAdmin();
    if (error) return error;

    const wait = await rateLimit(`admin-notify:${user.id}`, 30, 3600);
    if (wait) return tooMany(wait);

    const parsed = await jsonBody<Record<string, unknown>>(req, 16 * 1024);
    if (parsed.error) return parsed.error;

    const payload = parsed.body ?? {};
    const result = await notificationService.sendFromAdmin(user, {
      target: payload.target === "user" ? "user" : "all",
      userIds: toStringArray(payload.userIds),
      title: typeof payload.title === "string" ? payload.title : "",
      body: typeof payload.body === "string" ? payload.body : "",
      href: typeof payload.href === "string" ? payload.href : null,
      sendEmail: payload.sendEmail === true,
    });

    return NextResponse.json(result, { status: result.ok ? 200 : result.status });
  }
}
