import type { Metadata } from "next";
import { LuActivity, LuShieldAlert, LuTrendingUp, LuUsers } from "@/components/ui/icons";
import { adminPage } from "@/lib/admin-page";
import { userAdminService } from "@/services/user-admin.service";
import { AdminHeader } from "@/components/admin/admin-header";
import { AdminBody, AdminStat, StatGrid } from "@/components/admin/ui";
import { UserManager } from "@/components/admin/user-manager";

export const metadata: Metadata = { title: "Quản lý Người dùng", robots: { index: false, follow: false } };

export default async function AdminUsersPage({ searchParams }: { searchParams: Promise<{ status?: string; q?: string; role?: string; since?: string; page?: string }> }) {
  const me = await adminPage("/quan-tri/nguoi-dung");
  const filters = await searchParams;
  const { status } = filters;
  const { rows, stats, total } = await userAdminService.list(filters);
  const pct = stats.total ? Math.round((stats.active30 / stats.total) * 100) : 0;
  return (
    <>
      <AdminHeader title="Quản lý Người dùng" crumb="Người dùng" />
      <AdminBody>
        <StatGrid>
          <AdminStat label="Tổng người dùng" value={stats.total.toLocaleString("vi-VN")} hint={`↑ +${stats.newThisMonth} người dùng mới tháng này`} hintTone="success" Icon={LuUsers} />
          <AdminStat label="Hoạt động" value={stats.active30.toLocaleString("vi-VN")} hint={`${pct}% đăng nhập trong 30 ngày`} hintTone="success" Icon={LuActivity} />
          <AdminStat label="Mới tháng này" value={stats.newThisMonth.toLocaleString("vi-VN")} hint="Tài khoản mới trong tháng" hintTone="slate" Icon={LuTrendingUp} tone="success" />
          <AdminStat label="Bị khóa" value={stats.locked} hint="Khoá bởi quản trị hoặc sai mật khẩu 5 lần" Icon={LuShieldAlert} tone="danger" />
        </StatGrid>
        <UserManager total={total} filters={filters} rows={rows} meId={me.id} initialStatus={["active", "unverified", "locked"].includes(status ?? "") ? status! : ""} />
      </AdminBody>
    </>
  );
}
