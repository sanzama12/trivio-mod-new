/**
 * SERVICE LAYER — thông báo trong web (chuông trên thanh menu) + email qua Node.js Mail (Nodemailer / Resend).
 */
import { randomUUID } from "node:crypto";
import type { AdminNotificationBatch, AppNotification, NotificationKind, PublicUser } from "../domain/types";
import { repositories } from "@database/repositories";
import { emailError } from "@/lib/email-validation";
import {
  buildAdminAnnouncementEmail,
  buildCongratulationEmail,
  READY_EMAIL_TEMPLATES,
  type ReadyEmailTemplateKey,
} from "./email-templates";
import { getMailerStatus, sendMail, type MailProvider } from "./mailer";

export interface NotifyInput {
  userId: string;
  kind: NotificationKind;
  title: string;
  body: string;
  href?: string | null;
  /** Gửi thêm email tới địa chỉ của tài khoản (chỉ tài khoản đã xác thực). */
  email?: boolean;
}

export interface AdminBroadcastInput {
  target: "all" | "user";
  userIds?: string[];
  title: string;
  body: string;
  href?: string | null;
  sendEmail?: boolean;
}

export interface DonorEmailRecipient {
  email: string;
  name: string;
  amount: number;
  txnRef: string;
  paidAt: string | null;
}

export interface AdminCongratulationEmailInput {
  template?: ReadyEmailTemplateKey;
  recipientMode: "users" | "donors" | "manual";
  sendToAll?: boolean;
  userIds?: string[];
  donorEmails?: string[];
  manualEmails?: string;
  title?: string;
  body?: string;
  href?: string | null;
  ctaLabel?: string | null;
  sendBell?: boolean;
  highlightLabel?: string | null;
  highlightValue?: string | null;
}

interface ResolvedRecipient {
  email: string;
  name: string;
  userId?: string;
  highlightLabel?: string | null;
  highlightValue?: string | null;
}

const appUrl = () => (process.env.APP_URL ?? "http://localhost:3000").replace(/\/$/, "");
const cleanHref = (href?: string | null) =>
  typeof href === "string" && href.trim().startsWith("/") && !href.trim().startsWith("//")
    ? href.trim().slice(0, 200)
    : null;

const formatVnd = (amount: number) =>
  new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND" }).format(amount);

export function parseManualEmailList(raw: string): { recipients: Array<{ email: string; name: string }>; invalid: string[] } {
  const tokens = raw
    .split(/[\n,;]+/)
    .map((item) => item.trim())
    .filter(Boolean)
    .slice(0, 120);

  const seen = new Set<string>();
  const recipients: Array<{ email: string; name: string }> = [];
  const invalid: string[] = [];

  for (const token of tokens) {
    const bracketMatch = token.match(/^([^<]+)<\s*([^>]+)\s*>$/);
    const name = bracketMatch ? bracketMatch[1].trim() : "";
    const email = (bracketMatch ? bracketMatch[2] : token).trim();
    if (emailError(email)) {
      invalid.push(token);
      continue;
    }
    const norm = email.toLowerCase();
    if (seen.has(norm)) continue;
    seen.add(norm);
    recipients.push({ email, name: name || email.split("@")[0] });
  }

  return { recipients, invalid };
}

async function sendInChunks<T>(items: T[], chunkSize: number, worker: (item: T) => Promise<void>): Promise<{ sent: number; failed: number; firstError: string | null }> {
  let sent = 0;
  let failed = 0;
  let firstError: string | null = null;

  for (let i = 0; i < items.length; i += chunkSize) {
    const chunk = items.slice(i, i + chunkSize);
    const results = await Promise.allSettled(chunk.map((item) => worker(item)));
    for (const res of results) {
      if (res.status === "fulfilled") {
        sent++;
      } else {
        failed++;
        if (!firstError) {
          firstError = res.reason instanceof Error ? res.reason.message : "Không thể gửi email tới một số người nhận.";
        }
      }
    }
  }

  return { sent, failed, firstError };
}

export const notificationService = {
  async notify(input: NotifyInput): Promise<AppNotification | null> {
    const user = await repositories.users.findById(input.userId);
    if (!user) return null;
    // Tôn trọng cài đặt nhận thông báo và cảnh báo tuyển sinh trong Hồ sơ cá nhân
    const userData = await repositories.userData.get(user.id).catch(() => null);
    const privacy = userData?.privacySettings;
    if (privacy?.notificationsEnabled === false) return null;
    if (
      (input.kind === "supplementary" || input.kind === "school-submission") &&
      privacy?.admissionAlertsEnabled === false
    ) {
      return null;
    }
    const n: AppNotification = {
      id: randomUUID(),
      userId: user.id,
      kind: input.kind,
      title: input.title.slice(0, 140),
      body: input.body.slice(0, 600),
      href: cleanHref(input.href),
      createdAt: new Date().toISOString(),
      read: false,
    };
    await repositories.notifications.add(n);
    if (input.email && user.verified) {
      const fullUrl = n.href ? `${appUrl()}${n.href}` : null;
      const mail = buildAdminAnnouncementEmail({
        recipientName: user.name,
        recipientEmail: user.email,
        title: n.title,
        body: n.body,
        ctaUrl: fullUrl,
      });
      await sendMail({
        to: user.email,
        subject: mail.subject,
        text: mail.text,
        html: mail.html,
      }).catch(() => undefined);
    }
    return n;
  },

  async sendFromAdmin(
    actor: PublicUser,
    input: AdminBroadcastInput,
  ): Promise<{ ok: true; batch: AdminNotificationBatch } | { ok: false; status: number; field?: string; message: string }> {
    const title = (input.title ?? "").trim();
    const body = (input.body ?? "").trim();
    const rawHref = typeof input.href === "string" ? input.href.trim() : "";

    if (title.length < 3 || title.length > 140) {
      return { ok: false, status: 400, field: "title", message: "Tiêu đề thông báo cần từ 3 đến 140 ký tự." };
    }
    if (body.length < 3 || body.length > 600) {
      return { ok: false, status: 400, field: "body", message: "Nội dung thông báo cần từ 3 đến 600 ký tự." };
    }
    if (rawHref && !cleanHref(rawHref)) {
      return { ok: false, status: 400, field: "href", message: "Đường dẫn nội bộ phải bắt đầu bằng / (ví dụ: /nganh hoặc /trac-nghiem)." };
    }

    const href = cleanHref(rawHref);
    const allUsers = repositories.notifications.listRecipients
      ? await repositories.notifications.listRecipients()
      : [];
    const activeUsers = allUsers.filter((u) => !u.disabled);

    let targets = activeUsers;
    if (input.target === "user") {
      const wanted = new Set(Array.isArray(input.userIds) ? input.userIds.filter((id) => typeof id === "string" && id.trim()) : []);
      if (!wanted.size) {
        return { ok: false, status: 400, field: "userIds", message: "Hãy chọn ít nhất 1 người dùng để gửi thông báo." };
      }
      targets = activeUsers.filter((u) => wanted.has(u.id));
      if (!targets.length) {
        return { ok: false, status: 404, field: "userIds", message: "Không tìm thấy người dùng hợp lệ đang hoạt động." };
      }
    } else if (!targets.length) {
      return { ok: false, status: 400, message: "Chưa có người dùng đang hoạt động để nhận thông báo." };
    }

    const createdAt = new Date().toISOString();
    const notifications: AppNotification[] = targets.map((recipient) => ({
      id: randomUUID(),
      userId: recipient.id,
      kind: "admin-announcement",
      title,
      body,
      href,
      createdAt,
      read: false,
    }));

    if (repositories.notifications.addBatch) {
      await repositories.notifications.addBatch(notifications);
    } else {
      await Promise.all(notifications.map((n) => repositories.notifications.add(n)));
    }

    let emailStats: { sent: number; failed: number; provider: MailProvider } | null = null;
    if (input.sendEmail) {
      const verifiedRecipients = targets.filter((u) => u.verified);
      const ctaUrl = href ? `${appUrl()}${href}` : null;
      const mailerStatus = getMailerStatus();
      const res = await sendInChunks(verifiedRecipients, 5, async (recipient) => {
        const mail = buildAdminAnnouncementEmail({
          recipientName: recipient.name,
          recipientEmail: recipient.email,
          title,
          body,
          ctaUrl,
        });
        await sendMail({
          to: recipient.email,
          subject: mail.subject,
          text: mail.text,
          html: mail.html,
        });
      });
      emailStats = { sent: res.sent, failed: res.failed, provider: mailerStatus.provider };
    }

    const batch: AdminNotificationBatch = {
      id: randomUUID(),
      title,
      body,
      href,
      target: input.target,
      recipientCount: targets.length,
      recipientLabels:
        input.target === "all"
          ? [`Tất cả người dùng (${targets.length})`]
          : targets.slice(0, 5).map((u) => (u.name ? `${u.name} (${u.email})` : u.email)),
      sendEmail: Boolean(input.sendEmail),
      kind: "announcement",
      ...(emailStats
        ? {
            emailProvider: emailStats.provider,
            emailSentCount: emailStats.sent,
            emailFailedCount: emailStats.failed,
          }
        : {}),
      createdAt,
      createdBy: actor.id,
      createdByName: actor.name || actor.email,
    };

    if (repositories.notifications.addAdminBatch) {
      await repositories.notifications.addAdminBatch(batch);
    }

    await repositories.audit.append({
      id: randomUUID(),
      at: createdAt,
      actorId: actor.id,
      actorEmail: actor.email,
      programId: batch.id,
      targetType: "notification",
      action: "create",
      changes: [
        { field: "target", before: "—", after: input.target === "all" ? `Tất cả (${targets.length})` : `${targets.length} người dùng` },
        { field: "title", before: "—", after: title },
      ],
    });

    return { ok: true, batch };
  },

  async listDonorRecipients(limit = 100): Promise<DonorEmailRecipient[]> {
    const listDonations = repositories.donations.list;
    if (typeof listDonations !== "function") return [];
    const { items } = await listDonations({ status: "success", page: 1, limit: Math.max(limit * 2, 100) });
    const seen = new Set<string>();
    const donors: DonorEmailRecipient[] = [];

    for (const item of items) {
      const email = item.donorEmail?.trim();
      if (!email || emailError(email)) continue;
      const norm = email.toLowerCase();
      if (seen.has(norm)) continue;
      seen.add(norm);
      donors.push({
        email,
        name: item.donorName?.trim() || "Nhà hảo tâm",
        amount: item.amount,
        txnRef: item.vnpTxnRef,
        paidAt: item.paidAt ?? item.createdAt,
      });
      if (donors.length >= limit) break;
    }

    return donors;
  },

  async sendCongratulationEmails(
    actor: PublicUser,
    input: AdminCongratulationEmailInput,
  ): Promise<
    | {
        ok: true;
        batch: AdminNotificationBatch;
        emailSentCount: number;
        emailFailedCount: number;
        provider: MailProvider;
        bellCount: number;
        firstError: string | null;
      }
    | { ok: false; status: number; field?: string; message: string }
  > {
    const templateKey: ReadyEmailTemplateKey =
      input.template === "birthday"
        ? "birthday"
        : input.template === "announcement"
          ? "announcement"
          : "donation";
    const tpl = READY_EMAIL_TEMPLATES[templateKey];
    const title = (input.title ?? "").trim() || tpl.title;
    const body = (input.body ?? "").trim() || tpl.body;
    const ctaLabel = (input.ctaLabel ?? "").trim() || tpl.ctaLabel;
    const rawHref =
      typeof input.href === "string" && input.href.trim()
        ? input.href.trim()
        : tpl.defaultHref;

    if (title.length < 3 || title.length > 140) {
      return { ok: false, status: 400, field: "title", message: "Tiêu đề email cần từ 3 đến 140 ký tự." };
    }
    if (body.length < 3 || body.length > 2000) {
      return { ok: false, status: 400, field: "body", message: "Nội dung email cần từ 3 đến 2000 ký tự." };
    }
    if (rawHref && !cleanHref(rawHref)) {
      return { ok: false, status: 400, field: "href", message: "Đường dẫn nội bộ phải bắt đầu bằng / (ví dụ: /nganh hoặc /ung-ho)." };
    }

    const href = cleanHref(rawHref);
    const allUsers = repositories.notifications.listRecipients
      ? await repositories.notifications.listRecipients()
      : [];
    const activeUsers = allUsers.filter((u) => !u.disabled);
    const userByEmail = new Map(activeUsers.map((u) => [u.email.toLowerCase(), u]));

    const resolvedMap = new Map<string, ResolvedRecipient>();

    if (input.recipientMode === "users") {
      const selectedSet = new Set(Array.isArray(input.userIds) ? input.userIds : []);
      const targets = input.sendToAll
        ? activeUsers
        : activeUsers.filter((u) => selectedSet.has(u.id));

      for (const user of targets) {
        if (!user.email || emailError(user.email)) continue;
        resolvedMap.set(user.email.toLowerCase(), {
          email: user.email,
          name: user.name || user.email.split("@")[0],
          userId: user.id,
          highlightLabel: input.highlightLabel,
          highlightValue: input.highlightValue,
        });
      }
      if (!resolvedMap.size) {
        return { ok: false, status: 400, field: "userIds", message: "Hãy chọn ít nhất 1 tài khoản khách hàng có email hợp lệ." };
      }
    } else if (input.recipientMode === "donors") {
      const donors = await this.listDonorRecipients(120);
      const selectedEmails = new Set(
        (Array.isArray(input.donorEmails) ? input.donorEmails : []).map((e) => e.trim().toLowerCase()),
      );
      const targets = input.sendToAll
        ? donors
        : donors.filter((d) => selectedEmails.has(d.email.toLowerCase()));

      for (const donor of targets) {
        const matchedUser = userByEmail.get(donor.email.toLowerCase());
        resolvedMap.set(donor.email.toLowerCase(), {
          email: donor.email,
          name: donor.name,
          userId: matchedUser?.id,
          highlightLabel: input.highlightLabel || (templateKey === "donation" ? `Mã giao dịch ${donor.txnRef}` : null),
          highlightValue: input.highlightValue || (templateKey === "donation" ? formatVnd(donor.amount) : null),
        });
      }
      if (!resolvedMap.size) {
        return { ok: false, status: 400, field: "donorEmails", message: "Chưa chọn nhà hảo tâm nào có email hợp lệ." };
      }
    } else {
      const parsed = parseManualEmailList(input.manualEmails ?? "");
      if (parsed.invalid.length > 0) {
        return {
          ok: false,
          status: 400,
          field: "manualEmails",
          message: `Email không hợp lệ: ${parsed.invalid.slice(0, 3).join(", ")}`,
        };
      }
      if (!parsed.recipients.length) {
        return { ok: false, status: 400, field: "manualEmails", message: "Hãy nhập ít nhất 1 địa chỉ email khách hàng." };
      }
      for (const entry of parsed.recipients) {
        const matchedUser = userByEmail.get(entry.email.toLowerCase());
        resolvedMap.set(entry.email.toLowerCase(), {
          email: entry.email,
          name: matchedUser?.name || entry.name,
          userId: matchedUser?.id,
          highlightLabel: input.highlightLabel,
          highlightValue: input.highlightValue,
        });
      }
    }

    const recipients = [...resolvedMap.values()];
    const mailerStatus = getMailerStatus();
    const ctaUrl = href ? `${appUrl()}${href}` : null;
    const sendResult = await sendInChunks(recipients, 5, async (recipient) => {
      const emailPayload = buildCongratulationEmail({
        template: templateKey,
        recipientName: recipient.name,
        recipientEmail: recipient.email,
        title,
        body,
        ctaUrl,
        ctaLabel,
        highlightLabel: recipient.highlightLabel,
        highlightValue: recipient.highlightValue,
      });
      await sendMail({
        to: recipient.email,
        subject: emailPayload.subject,
        text: emailPayload.text,
        html: emailPayload.html,
      });
    });

    const createdAt = new Date().toISOString();
    let bellCount = 0;
    if (input.sendBell !== false) {
      const bellTargets = recipients.filter((r): r is ResolvedRecipient & { userId: string } => Boolean(r.userId));
      if (bellTargets.length > 0) {
        const bellNotes: AppNotification[] = bellTargets.map((r) => ({
          id: randomUUID(),
          userId: r.userId,
          kind: "admin-announcement",
          title: title.slice(0, 140),
          body: body.slice(0, 600),
          href,
          createdAt,
          read: false,
        }));
        if (repositories.notifications.addBatch) {
          await repositories.notifications.addBatch(bellNotes);
        } else {
          await Promise.all(bellNotes.map((n) => repositories.notifications.add(n)));
        }
        bellCount = bellNotes.length;
      }
    }

    const batch: AdminNotificationBatch = {
      id: randomUUID(),
      title,
      body: body.slice(0, 600),
      href,
      target:
        input.recipientMode === "users"
          ? input.sendToAll
            ? "all"
            : "user"
          : input.recipientMode,
      recipientCount: recipients.length,
      recipientLabels:
        input.recipientMode === "users" && input.sendToAll
          ? [`Tất cả người dùng (${recipients.length})`]
          : recipients.slice(0, 5).map((r) => (r.name ? `${r.name} (${r.email})` : r.email)),
      sendEmail: true,
      kind: "congratulation",
      emailProvider: mailerStatus.provider,
      emailSentCount: sendResult.sent,
      emailFailedCount: sendResult.failed,
      createdAt,
      createdBy: actor.id,
      createdByName: actor.name || actor.email,
    };

    if (repositories.notifications.addAdminBatch) {
      await repositories.notifications.addAdminBatch(batch);
    }

    await repositories.audit.append({
      id: randomUUID(),
      at: createdAt,
      actorId: actor.id,
      actorEmail: actor.email,
      programId: batch.id,
      targetType: "notification",
      action: "create",
      changes: [
        {
          field: "congratulation_email",
          before: "—",
          after: `${sendResult.sent}/${recipients.length} email (${mailerStatus.provider})`,
        },
        { field: "title", before: "—", after: title },
      ],
    });

    return {
      ok: true,
      batch,
      emailSentCount: sendResult.sent,
      emailFailedCount: sendResult.failed,
      provider: mailerStatus.provider,
      bellCount,
      firstError: sendResult.firstError,
    };
  },

  listAdminBatches(limit = 30) {
    return repositories.notifications.listAdminBatches
      ? repositories.notifications.listAdminBatches(limit)
      : Promise.resolve([]);
  },

  listRecipientOptions() {
    return repositories.notifications.listRecipients
      ? repositories.notifications.listRecipients()
      : Promise.resolve([]);
  },

  async list(userId: string, limit = 20) {
    const items = await repositories.notifications.listByUser(userId, limit);
    return { items, unread: items.filter((n) => !n.read).length };
  },

  markRead(userId: string, ids?: string[]) {
    return repositories.notifications.markRead(userId, ids);
  },
};
