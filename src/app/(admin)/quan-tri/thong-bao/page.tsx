import { getUiVersion } from "@/lib/ui-version.server";
import ClassicPageView from "@/classic/app/(admin)/quan-tri/thong-bao/page";
import type { Metadata } from "next";
import { LuBellRing, LuMailCheck, LuSend, LuUsers } from "@/components/ui/icons";
import { adminPage } from "@/lib/admin-page";
import { getMailerStatus } from "@/services/mailer";
import { notificationService } from "@/services/notification.service";
import { AdminHeader } from "@/components/admin/admin-header";
import { AdminBody, AdminStat, StatGrid } from "@/components/admin/ui";
import { NotificationManager } from "@/components/admin/notification-manager";

export const metadata: Metadata = {
  title: "Gửi Email & Thông báo người dùng",
  robots: { index: false, follow: false },
};

export default async function AdminNotificationsPage() {
  if ((await getUiVersion()) === "classic") return <ClassicPageView />;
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
      <AdminHeader title="Gửi Email & Thông báo" crumb="Email & Thông báo" />
      <AdminBody>
        <StatGrid>
          <AdminStat
            label="Đợt gửi đã lưu"
            value={batches.length.toLocaleString("vi-VN")}
            hint="Lưu trực tiếp trên cơ sở dữ liệu"
            Icon={LuSend}
            valueTone="primary"
          />
          <AdminStat
            label="Tổng lượt nhận"
            value={totalDelivered.toLocaleString("vi-VN")}
            hint="Email và thông báo chuông"
            Icon={LuBellRing}
          />
          <AdminStat
            label="Người ủng hộ có email"
            value={donors.length.toLocaleString("vi-VN")}
            hint={`${recipients.length.toLocaleString("vi-VN")} tài khoản thành viên`}
            Icon={LuUsers}
            tone="success"
          />
          <AdminStat
            label="Cổng gửi Email"
            value={
              mailerStatus.provider === "nodemailer"
                ? "SMTP sẵn sàng"
                : mailerStatus.provider === "resend"
                  ? "Resend API"
                  : "Chế độ xem thử"
            }
            hint={mailerStatus.configured ? mailerStatus.from ?? "Đã kết nối gửi thư thật" : `${verifiedCount} email thành viên đã xác thực`}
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
