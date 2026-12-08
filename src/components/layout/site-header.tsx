import { getCurrentUser } from "@/lib/auth";
import { DualHeaderClient } from "./dual-header-client";

/** Server component: đọc phiên đăng nhập rồi giao phần tương tác cho DualHeaderClient (hỗ trợ cả Cabin & Web cũ). */
export async function SiteHeader() {
  const user = await getCurrentUser();
  return (
    <DualHeaderClient
      user={user ? { name: user.name, email: user.email, avatarUrl: user.avatarUrl, admin: user.admin } : null}
    />
  );
}
