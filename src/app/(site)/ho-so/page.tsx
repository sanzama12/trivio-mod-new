import { getUiVersion } from "@/lib/ui-version.server";
import ClassicPageView from "@/classic/app/(site)/ho-so/page";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { isGoogleConfigured, profileHubService } from "@/services";
import { isFirebaseServerConfigured } from "@/services/firebase-auth.service";
import { Breadcrumb } from "@/components/ui/misc";
import { ProfileClient } from "@/components/profile/profile-client";

export const metadata: Metadata = {
  title: "Hồ sơ cá nhân — Trovio",
  robots: { index: false, follow: false },
};

type Props = { searchParams: Promise<{ tab?: string; linked?: string; error?: string }> };

export default async function ProfilePage(props: Props) {
  if ((await getUiVersion()) === "classic") return <ClassicPageView {...props} />;
  const { searchParams } = props;
  const { tab, linked, error } = await searchParams;
  const user = await getCurrentUser();
  if (!user) {
    const nextUrl = tab ? `/ho-so?tab=${encodeURIComponent(tab)}` : "/ho-so";
    redirect(`/dang-nhap?next=${encodeURIComponent(nextUrl)}`);
  }

  const initialHub = await profileHubService.getHub(user.id).catch(() => null);

  return (
    <div className="relative min-h-screen bg-[radial-gradient(ellipse_at_top_right,rgba(29, 155, 240,0.15),transparent_50%),#F3F8FF] pb-20">
      <div className="h-1.5 bg-gradient-to-r from-[#1D9BF0] via-[#FFE600] to-[#0A3D82]" aria-hidden />
      <div className="container-page pt-5 sm:pt-7">
        <div className="mb-4">
          <Breadcrumb items={[{ label: "Trang chủ", href: "/" }, { label: "Hồ sơ cá nhân" }]} />
        </div>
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
