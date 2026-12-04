import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { Breadcrumb } from "@/components/ui/misc";
import { SavedView } from "@/components/program/saved-view";

export const metadata: Metadata = {
  title: "Danh sách nguyện vọng đã lưu",
  robots: { index: false, follow: false },
};
export const dynamic = "force-dynamic";

export default async function SavedPage() {
  const user = await getCurrentUser();
  if (user) redirect("/ho-so?tab=saved");
  return (
    <div className="container-page py-8">
      <Breadcrumb items={[{ label: "Trang chủ", href: "/" }, { label: "Lựa chọn của tôi" }]} />
      <SavedView />
    </div>
  );
}
