import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { isGoogleConfigured, profileHubService } from "@/services";
import { isFirebaseServerConfigured } from "@/services/firebase-auth.service";
import { ProfileClient } from "@/components/profile/profile-client";

export const metadata: Metadata = {
  title: "Hồ sơ cá nhân — Trung tâm tài khoản",
  robots: { index: false, follow: false },
};

type Props = { searchParams: Promise<{ tab?: string; linked?: string; error?: string }> };

export default async function ProfilePage({ searchParams }: Props) {
  const { tab, linked, error } = await searchParams;
  const user = await getCurrentUser();
  if (!user) {
    const nextUrl = tab ? `/ho-so?tab=${encodeURIComponent(tab)}` : "/ho-so";
    redirect(`/dang-nhap?next=${encodeURIComponent(nextUrl)}`);
  }

  const initialHub = await profileHubService.getHub(user.id).catch(() => null);

  return (
    <div className="min-h-screen bg-[#F5F7FA] pb-16 pt-6 sm:pt-8">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <ProfileClient
          initialUser={user}
          initialHub={initialHub}
          googleConfigured={isGoogleConfigured() || isFirebaseServerConfigured()}
          initialTab={tab}
          notice={{ linked, error }}
        />
      </div>
    </div>
  );
}
