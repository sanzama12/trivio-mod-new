import type { Metadata } from "next";
import { LuBellRing, LuMailCheck, LuSend, LuUsers } from "react-icons/lu";
import { adminPage } from "@/lib/admin-page";
import { notificationService } from "@/services/notification.service";
import { AdminHeader } from "@/components/admin/admin-header";
import { AdminBody, AdminStat, StatGrid } from "@/components/admin/ui";
import { NotificationManager } from "@/components/admin/notification-manager";

export const metadata: Metadata = {
  title: "Thông báo người dùng",
  robots: { index: false, follow: false },
};

export default async function AdminNotificationsPage() {
  await adminPage("/quan-tri/thong-bao");
  const [batches, recipients] = await Promise.all([
    notificationService.listAdminBatches(30),
    notificationService.listRecipientOptions(),
  ]);

  const verifiedCount = recipients.filter((u) => u.verified && !u.disabled).length;
  const totalDelivered = batches.reduce((sum, item) => sum + item.recipientCount, 0);

  return (
    <>
      <AdminHeader title="Thông báo người dùng" crumb="Thông báo người dùng" />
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
            label="Lượt thông báo chuông"
            value={totalDelivered.toLocaleString("vi-VN")}
            hint="Tổng lượt gửi tới tài khoản"
            Icon={LuBellRing}
          />
          <AdminStat
            label="Tài khoản hoạt động"
            value={recipients.length.toLocaleString("vi-VN")}
            hint="Có thể nhận chuông ngay"
            Icon={LuUsers}
            tone="success"
          />
          <AdminStat
            label="Email đã xác thực"
            value={verifiedCount.toLocaleString("vi-VN")}
            hint="Nhận thêm email khi bật tùy chọn"
            Icon={LuMailCheck}
            tone="accent"
          />
        </StatGrid>

        <NotificationManager initialBatches={batches} recipients={recipients} />
      </AdminBody>
    </>
  );
}
