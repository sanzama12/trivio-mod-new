import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";

export const metadata: Metadata = { title: "Lịch sử ủng hộ", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default async function DonationHistoryPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/dang-nhap?next=%2Fho-so%3Ftab%3Ddonations");
  redirect("/ho-so?tab=donations");
}
