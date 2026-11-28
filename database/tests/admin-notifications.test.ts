import assert from "node:assert/strict";
import test from "node:test";
import { repositories } from "../repositories";
import { notificationService } from "../../src/services/notification.service";
import type { AdminNotificationBatch, AppNotification, PublicUser } from "../../src/domain/types";

const adminActor: PublicUser = {
  id: "u-000",
  email: "admin@trovio.vn",
  name: "Quản trị Trovio",
  avatarUrl: null,
  verified: true,
  locked: false,
  disabled: false,
  role: "admin",
  gradYear: null,
  province: null,
  under16: false,
  parentConsent: false,
  onboarded: true,
  hasPassword: true,
  hasGoogle: false,
  admin: true,
  createdAt: "2026-01-05T00:00:00.000Z",
};

test("notificationService.sendFromAdmin sends batch notifications to all active users and records history", async () => {
  const original = {
    listRecipients: repositories.notifications.listRecipients,
    addBatch: repositories.notifications.addBatch,
    addAdminBatch: repositories.notifications.addAdminBatch,
    auditAppend: repositories.audit.append,
  };

  let savedNotifications: AppNotification[] = [];
  const savedBatches: AdminNotificationBatch[] = [];

  try {
    repositories.notifications.listRecipients = async () => [
      { id: "u-1", name: "An", email: "an@example.com", verified: true, disabled: false },
      { id: "u-2", name: "Bình", email: "binh@example.com", verified: false, disabled: false },
      { id: "u-3", name: "Khóa", email: "khoa@example.com", verified: true, disabled: true },
    ];
    repositories.notifications.addBatch = async (items) => {
      savedNotifications = items;
    };
    repositories.notifications.addAdminBatch = async (batch) => {
      savedBatches.push(batch);
    };
    repositories.audit.append = async () => undefined;

    const badHref = await notificationService.sendFromAdmin(adminActor, {
      target: "all",
      title: "Thông báo mới",
      body: "Kiểm tra đường dẫn",
      href: "https://evil.example",
    });
    assert.equal(badHref.ok, false);

    const missingUsers = await notificationService.sendFromAdmin(adminActor, {
      target: "user",
      userIds: [],
      title: "Thông báo riêng",
      body: "Nội dung thông báo riêng.",
    });
    assert.equal(missingUsers.ok, false);

    const result = await notificationService.sendFromAdmin(adminActor, {
      target: "all",
      title: "Cập nhật điểm chuẩn 2026",
      body: "Hệ thống đã bổ sung dữ liệu điểm chuẩn mới nhất.",
      href: "/nganh",
    });
    assert.equal(result.ok, true);
    assert.equal(savedNotifications.length, 2);
    assert.equal(savedNotifications[0].kind, "admin-announcement");
    assert.equal(savedNotifications[0].read, false);
    assert.equal(savedNotifications[0].href, "/nganh");
    assert.equal(savedBatches[0]?.recipientCount, 2);
    assert.equal(savedBatches[0]?.target, "all");
  } finally {
    repositories.notifications.listRecipients = original.listRecipients;
    repositories.notifications.addBatch = original.addBatch;
    repositories.notifications.addAdminBatch = original.addAdminBatch;
    repositories.audit.append = original.auditAppend;
  }
});
