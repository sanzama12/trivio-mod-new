/**
 * SERVICE LAYER — thông báo trong web (chuông trên thanh menu) + email kèm theo.
 * Email đi qua `mailer.ts` (bản demo in ra terminal; production nối dịch vụ email).
 */
import { randomUUID } from "node:crypto";
import type { AdminNotificationBatch, AppNotification, NotificationKind, PublicUser } from "../domain/types";
import { repositories } from "@database/repositories";
import { sendMail } from "./mailer";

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

const appUrl = () => (process.env.APP_URL ?? "http://localhost:3000").replace(/\/$/, "");
const cleanHref = (href?: string | null) =>
  typeof href === "string" && href.trim().startsWith("/") && !href.trim().startsWith("//")
    ? href.trim().slice(0, 200)
    : null;

export const notificationService = {
  async notify(input: NotifyInput): Promise<AppNotification | null> {
    const user = await repositories.users.findById(input.userId);
    if (!user) return null;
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
      await sendMail({
        to: user.email,
        subject: `Trovio – ${n.title}`,
        text: `${n.body}${n.href ? `\n\nXem chi tiết: ${appUrl()}${n.href}` : ""}\n\n— Trovio`,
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

    if (input.sendEmail) {
      const verifiedRecipients = targets.filter((u) => u.verified);
      await Promise.allSettled(
        verifiedRecipients.map((recipient) =>
          sendMail({
            to: recipient.email,
            subject: `Trovio – ${title}`,
            text: `${body}${href ? `\n\nXem chi tiết: ${appUrl()}${href}` : ""}\n\n— Trovio`,
          }),
        ),
      );
    }

    return { ok: true, batch };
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
