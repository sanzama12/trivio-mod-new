import assert from "node:assert/strict";
import test from "node:test";
import { repositories } from "../repositories";
import { notificationService, parseManualEmailList } from "../../src/services/notification.service";
import {
  buildAdminAnnouncementEmail,
  buildBirthdayEmail,
  buildCongratulationEmail,
  buildSecurityEmail,
  DEFAULT_CONGRATULATION_TEMPLATE,
} from "../../src/services/email-templates";
import { getMailerStatus } from "../../src/services/mailer";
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

test("buildCongratulationEmail escapes HTML safely and includes highlight details", () => {
  const mail = buildCongratulationEmail({
    recipientName: "<script>alert(1)</script> Minh",
    title: "Chúc mừng ủng hộ thành công!",
    body: "Cảm ơn bạn đã ủng hộ <b>Trovio</b>.",
    highlightLabel: "Mã GD TQ123",
    highlightValue: "50.000 ₫",
    ctaUrl: "https://triovo.vn/ung-ho",
  });

  assert.equal(mail.subject, "Trovio – Chúc mừng ủng hộ thành công!");
  assert.ok(!mail.html.includes("<script>"));
  assert.ok(mail.html.includes("&lt;script&gt;alert(1)&lt;/script&gt; Minh"));
  assert.ok(mail.html.includes("50.000 ₫"));
  assert.ok(mail.text.includes("Mã GD TQ123: 50.000 ₫"));
});

test("buildCongratulationEmail renders minimalist sparkling donation template and escapes custom fields", () => {
  const mail = buildCongratulationEmail({
    recipientName: "Người ủng hộ ẩn danh",
    recipientEmail: "donor@example.com",
    heroHeading: `${DEFAULT_CONGRATULATION_TEMPLATE.heroHeading} <img src=x>`,
    ctaUrl: "https://triovo.vn/ung-ho",
  });

  assert.ok(mail.html.includes("Thư cảm ơn ủng hộ"));
  assert.ok(mail.html.includes("Xác nhận và cảm ơn bạn đã ủng hộ Trovio"));
  assert.ok(mail.html.includes("Xin chào bạn,"));
  assert.ok(mail.html.includes("ủng hộ kinh phí"));
  assert.ok(!mail.html.includes("[[ủng hộ"));
  assert.ok(mail.html.includes("Trân trọng từng sự sẻ chia"));
  assert.ok(mail.html.includes("Cảm ơn bạn đã đồng hành &lt;img src=x&gt;"));
  assert.ok(!mail.html.includes("<img src=x>"));

  const unsafeUrlMail = buildCongratulationEmail({
    ctaUrl: "javascript:alert(1)",
  });
  assert.ok(!unsafeUrlMail.html.includes("javascript:alert(1)"));
});

test("buildBirthdayEmail and buildAdminAnnouncementEmail render clear personalized templates", () => {
  const mail = buildBirthdayEmail({
    recipientName: "Minh Anh",
    recipientEmail: "minhanh@example.com",
    ctaUrl: "https://triovo-main.vercel.app/trac-nghiem",
  });

  assert.equal(mail.subject, "Trovio – Chúc bạn tuổi mới nhiều niềm vui và vững bước tương lai");
  assert.ok(mail.html.includes("Thiệp mừng sinh nhật"));
  assert.ok(mail.html.includes("Chúc mừng sinh nhật Minh Anh,"));
  assert.ok(mail.html.includes("sinh nhật ấm áp"));
  assert.ok(!mail.html.includes("[[sinh nhật"));
  assert.ok(mail.html.includes("Tuổi mới rạng rỡ &amp; bình an"));
  assert.ok(mail.html.includes("Tuổi mới tỏa sáng · Tự tin chạm tới ước mơ"));

  const announcement = buildAdminAnnouncementEmail({
    recipientName: "Hoàng",
    recipientEmail: "hoang@example.com",
    title: "Đã cập nhật điểm chuẩn 2026",
    body: "Mời bạn kiểm tra **điểm chuẩn** mới nhất.",
    ctaUrl: "https://triovo-main.vercel.app/truong",
  });
  assert.equal(announcement.subject, "Trovio – Đã cập nhật điểm chuẩn 2026");
  assert.ok(announcement.html.includes("Xin chào Hoàng,"));
  assert.ok(!announcement.html.includes("600+ trường Đại học &amp; Cao đẳng toàn quốc"));

  const security = buildSecurityEmail({
    recipientEmail: "hoang@example.com",
    badge: "Xác thực tài khoản",
    title: "Mã xác thực email",
    intro: "Nhập mã sau:",
    code: "482910",
    validityNote: "Hiệu lực 15 phút.",
  });
  assert.ok(security.html.includes("482910"));
  assert.ok(security.html.includes("Hiệu lực 15 phút."));
});

test("parseManualEmailList parses valid emails, deduplicates, and flags invalid ones", () => {
  const parsed = parseManualEmailList("An <an@example.com>, an@example.com\nbinh@example.com; bad-email");
  assert.equal(parsed.recipients.length, 2);
  assert.deepEqual(parsed.recipients[0], { email: "an@example.com", name: "An" });
  assert.deepEqual(parsed.recipients[1], { email: "binh@example.com", name: "binh" });
  assert.deepEqual(parsed.invalid, ["bad-email"]);
});

test("getMailerStatus detects Nodemailer SMTP config from env without leaking secrets", () => {
  const saved = {
    SMTP_HOST: process.env.SMTP_HOST,
    SMTP_USER: process.env.SMTP_USER,
    SMTP_PASS: process.env.SMTP_PASS,
    SMTP_PORT: process.env.SMTP_PORT,
    RESEND_API_KEY: process.env.RESEND_API_KEY,
    MAIL_FROM: process.env.MAIL_FROM,
  };
  try {
    delete process.env.SMTP_HOST;
    delete process.env.RESEND_API_KEY;
    delete process.env.MAIL_FROM;
    process.env.SMTP_USER = "trovio.support@gmail.com";
    process.env.SMTP_PASS = "app-secret-password";
    process.env.SMTP_PORT = "465";

    const status = getMailerStatus();
    assert.equal(status.configured, true);
    assert.equal(status.provider, "nodemailer");
    assert.equal(status.host, "smtp.gmail.com:465");
    assert.equal(status.from, "Trovio <trovio.support@gmail.com>");
  } finally {
    for (const [k, v] of Object.entries(saved)) {
      if (v === undefined) delete process.env[k];
      else process.env[k] = v;
    }
  }
});

test("notificationService.sendCongratulationEmails sends manual emails and bell alerts for registered users", async () => {
  const original = {
    listRecipients: repositories.notifications.listRecipients,
    addBatch: repositories.notifications.addBatch,
    addAdminBatch: repositories.notifications.addAdminBatch,
    auditAppend: repositories.audit.append,
    smtpUser: process.env.SMTP_USER,
    smtpPass: process.env.SMTP_PASS,
    resendKey: process.env.RESEND_API_KEY,
  };

  let bellSaved: AppNotification[] = [];
  const savedBatches: AdminNotificationBatch[] = [];

  try {
    delete process.env.SMTP_USER;
    delete process.env.SMTP_PASS;
    delete process.env.RESEND_API_KEY;

    repositories.notifications.listRecipients = async () => [
      { id: "u-1", name: "Khách An", email: "an@example.com", verified: true, disabled: false },
    ];
    repositories.notifications.addBatch = async (items) => {
      bellSaved = items;
    };
    repositories.notifications.addAdminBatch = async (batch) => {
      savedBatches.push(batch);
    };
    repositories.audit.append = async () => undefined;

    const result = await notificationService.sendCongratulationEmails(adminActor, {
      recipientMode: "manual",
      manualEmails: "an@example.com, khachmoi@example.com",
      sendBell: true,
    });

    assert.equal(result.ok, true);
    if (result.ok) {
      assert.equal(result.emailSentCount, 2);
      assert.equal(result.emailFailedCount, 0);
      assert.equal(result.bellCount, 1);
      assert.equal(result.batch.kind, "congratulation");
      assert.equal(savedBatches[0]?.recipientCount, 2);
      assert.equal(bellSaved.length, 1);
      assert.equal(bellSaved[0]?.userId, "u-1");
    }
  } finally {
    repositories.notifications.listRecipients = original.listRecipients;
    repositories.notifications.addBatch = original.addBatch;
    repositories.notifications.addAdminBatch = original.addAdminBatch;
    repositories.audit.append = original.auditAppend;
    if (original.smtpUser === undefined) delete process.env.SMTP_USER;
    else process.env.SMTP_USER = original.smtpUser;
    if (original.smtpPass === undefined) delete process.env.SMTP_PASS;
    else process.env.SMTP_PASS = original.smtpPass;
    if (original.resendKey === undefined) delete process.env.RESEND_API_KEY;
    else process.env.RESEND_API_KEY = original.resendKey;
  }
});
