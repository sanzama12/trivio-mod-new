/**
 * CONTROLLER LAYER (MVC Architecture) — NotificationController
 * Quản lý thông báo chuông cho người dùng và kênh gửi thông báo từ quản trị viên.
 */
import { NextResponse } from "next/server";
import { requireAdmin, requireUser } from "@/lib/auth";
import { jsonBody, tooMany } from "@/lib/http";
import { rateLimit } from "@/lib/rate-limit";
import { notificationService } from "@/services/notification.service";
import type { CongratulationPresetKey, EmailDesignTheme, EmailFontFamily } from "@/services/email-templates";
import { getMailerStatus } from "@/services/mailer";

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

    const parsed = await jsonBody<{
      recipientMode?: unknown;
      sendToAll?: unknown;
      userIds?: unknown;
      donorEmails?: unknown;
      manualEmails?: unknown;
      title?: unknown;
      body?: unknown;
      href?: unknown;
      preset?: unknown;
      sendBell?: unknown;
      highlightLabel?: unknown;
      highlightValue?: unknown;
      design?: unknown;
    }>(req, 32 * 1024);
    if (parsed.error) return parsed.error;

    const payload = parsed.body ?? {};
    const rawDesign =
      payload.design && typeof payload.design === "object"
        ? (payload.design as Record<string, unknown>)
        : {};
    const theme: EmailDesignTheme =
      rawDesign.theme === "gold" || rawDesign.theme === "royal" || rawDesign.theme === "rose"
        ? rawDesign.theme
        : "emerald";
    const fontFamily: EmailFontFamily =
      rawDesign.fontFamily === "serif" || rawDesign.fontFamily === "rounded" || rawDesign.fontFamily === "mono"
        ? rawDesign.fontFamily
        : "sans";
    const recipientMode =
      payload.recipientMode === "donors"
        ? "donors"
        : payload.recipientMode === "manual"
          ? "manual"
          : "users";
    const preset: CongratulationPresetKey =
      payload.preset === "donation" ||
      payload.preset === "admission" ||
      payload.preset === "milestone"
        ? payload.preset
        : "custom";

    const result = await notificationService.sendCongratulationEmails(user, {
      recipientMode,
      sendToAll: payload.sendToAll === true,
      userIds: Array.isArray(payload.userIds)
        ? payload.userIds.filter((item): item is string => typeof item === "string")
        : [],
      donorEmails: Array.isArray(payload.donorEmails)
        ? payload.donorEmails.filter((item): item is string => typeof item === "string")
        : [],
      manualEmails: typeof payload.manualEmails === "string" ? payload.manualEmails : "",
      title: typeof payload.title === "string" ? payload.title : "",
      body: typeof payload.body === "string" ? payload.body : "",
      href: typeof payload.href === "string" ? payload.href : null,
      preset,
      sendBell: payload.sendBell !== false,
      highlightLabel: typeof payload.highlightLabel === "string" ? payload.highlightLabel : null,
      highlightValue: typeof payload.highlightValue === "string" ? payload.highlightValue : null,
      design: {
        theme,
        fontFamily,
        badgeText: typeof rawDesign.badgeText === "string" ? rawDesign.badgeText.slice(0, 80) : null,
        greetingText: typeof rawDesign.greetingText === "string" ? rawDesign.greetingText.slice(0, 80) : null,
        footerSignature: typeof rawDesign.footerSignature === "string" ? rawDesign.footerSignature.slice(0, 120) : null,
        ctaLabel: typeof rawDesign.ctaLabel === "string" ? rawDesign.ctaLabel.slice(0, 60) : null,
      },
    });

    return NextResponse.json(result, { status: result.ok ? 200 : result.status });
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
