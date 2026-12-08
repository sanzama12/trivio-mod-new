import type { Metadata } from "next";
import type { ReactNode } from "react";
import { getCurrentUser } from "@/lib/auth";
import { getUiVersion } from "@/lib/ui-version.server";
import { AdminShell } from "@/components/admin/admin-shell";
import { AdminShell as ClassicAdminShell } from "@/classic/components/admin/admin-shell";
import { adminBadges } from "@/components/admin/admin-nav";

/** Khung quản trị (thanh bên A01–A09). Trang con tự kiểm tra quyền; tài khoản không có quyền không thấy khung. */
export const metadata: Metadata = { title: { default: "Trovio – Tra cứu tuyển sinh và định hướng ngành", template: "%s · Trovio" } };

export default async function AdminLayout({ children }: { children: ReactNode }) {
  const [user, uiVersion] = await Promise.all([getCurrentUser(), getUiVersion()]);
  if (!user || !user.admin) return <>{children}</>;
  const Shell = uiVersion === "classic" ? ClassicAdminShell : AdminShell;
  return (
    <Shell user={{ name: user.name, email: user.email, avatarUrl: user.avatarUrl, admin: user.admin }} badges={await adminBadges()}>
      {children}
    </Shell>
  );
}
