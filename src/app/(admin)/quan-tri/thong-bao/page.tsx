import type { Metadata } from "next";
import { LuBellRing, LuMailCheck, LuSend, LuUsers } from "react-icons/lu";
import { adminPage } from "@/lib/admin-page";
import { getMailerStatus } from "@/services/mailer";
import { notificationService } from "@/services/notification.service";
import { AdminHeader } from "@/components/admin/admin-header";
import { AdminBody, AdminStat, StatGrid } from "@/components/admin/ui";
import { NotificationManager } from "@/components/admin/notification-manager";

export const metadata: Metadata = {
  title: "Thông báo & Email chúc mừng",
  robots: { index: false, follow: false },
};

export default async function AdminNotificationsPage() {
  await adminPage("/quan-tri/thong-bao");
  const [batches, recipients, donors] = await Promise.all([
    notificationService.listAdminBatches(30),
    notificationService.listRecipientOptions(),
    notificationService.listDonorRecipients(100),
  ]);

  const mailerStatus = getMailerStatus();
  const verifiedCount = recipients.filter((u) => u.verified && !u.disabled).length;
  const totalDelivered = batches.reduce((sum, item) => sum + item.recipientCount, 0);

  return (
    <>
      <AdminHeader title="Thông báo & Email chúc mừng" crumb="Thông báo người dùng" />
      <AdminBody>
        <StatGrid>
          <AdminStat
            label="Đợt đã gửi"
            value={batches.length.toLocaleString("vi-VN")}
            hint="Lưu trữ trong PostgreSQL"
            Icon={LuSend}
            valueTone="primary"
          />
          <AdminStat
            label="Lượt gửi thông báo"
            value={totalDelivered.toLocaleString("vi-VN")}
            hint="Tổng lượt gửi tới khách hàng"
            Icon={LuBellRing}
          />
          <AdminStat
            label="Khách hàng ủng hộ có email"
            value={donors.length.toLocaleString("vi-VN")}
            hint={`${recipients.length.toLocaleString("vi-VN")} tài khoản hoạt động`}
            Icon={LuUsers}
            tone="success"
          />
          <AdminStat
            label="Cổng Node.js Mail"
            value={
              mailerStatus.provider === "nodemailer"
                ? "Nodemailer SMTP"
                : mailerStatus.provider === "resend"
                  ? "Resend API"
                  : "Chế độ Dev Log"
            }
            hint={mailerStatus.configured ? mailerStatus.from ?? "Đã sẵn sàng gửi thật" : `${verifiedCount} email tài khoản đã xác thực`}
            Icon={LuMailCheck}
            tone="accent"
          />
        </StatGrid>

        <NotificationManager
          initialBatches={batches}
          recipients={recipients}
          donors={donors}
          mailerStatus={mailerStatus}
        />
      </AdminBody>
    </>
  );
}
