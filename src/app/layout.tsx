import type { Metadata, Viewport } from "next";
import { Barlow_Condensed, Be_Vietnam_Pro, Playfair_Display } from "next/font/google";
import { Suspense, type ReactNode } from "react";
import { getCurrentUser } from "@/lib/auth";
import { getSiteUrl, SITE_NAME } from "@/lib/site-seo";
import { getUiVersion } from "@/lib/ui-version.server";
import { Providers } from "./providers";
import { NavProgress } from "@/components/layout/nav-progress";
import { DualSiteFooter } from "@/components/layout/dual-site-footer";
import { FooterFrame } from "@/components/layout/footer-frame";
import "./globals.css";

// All pages use the current session and live PostgreSQL data.
// Do not query the database while attempting static generation during builds.
export const dynamic = "force-dynamic";

const font = Be_Vietnam_Pro({
  subsets: ["latin", "vietnamese"],
  weight: ["400", "500", "600", "700", "800"],
  variable: "--font-be-vietnam",
  display: "swap",
});

const displayFont = Barlow_Condensed({
  subsets: ["latin", "vietnamese"],
  weight: ["700", "800", "900"],
  variable: "--font-display",
  display: "swap",
});

const serifFont = Playfair_Display({
  subsets: ["latin", "vietnamese"],
  weight: ["600", "700", "800"],
  variable: "--font-serif",
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL(getSiteUrl()),
  applicationName: SITE_NAME,
  title: {
    default: "Trovio — Tra cứu điểm chuẩn đại học, học phí & hướng nghiệp RIASEC",
    template: "%s | Trovio",
  },
  description:
    "Tra cứu điểm chuẩn đại học, học phí, mã ngành và tổ hợp xét tuyển toàn quốc. So sánh trường – ngành và làm trắc nghiệm Holland RIASEC miễn phí.",
  keywords: [
    "tra cứu điểm chuẩn đại học",
    "điểm chuẩn đại học 2026",
    "học phí đại học",
    "tra cứu mã ngành đại học",
    "so sánh trường đại học",
    "trắc nghiệm hướng nghiệp Holland RIASEC",
    "Trovio",
  ],
  icons: { icon: "/logo-mark.svg" },
  openGraph: {
    type: "website",
    locale: "vi_VN",
    siteName: SITE_NAME,
    title: "Trovio — Tra cứu điểm chuẩn đại học, học phí & hướng nghiệp RIASEC",
    description:
      "Cổng dữ liệu điểm chuẩn đại học, học phí, tổ hợp môn, so sánh trường – ngành và trắc nghiệm sở thích nghề nghiệp Holland RIASEC miễn phí.",
  },
  twitter: {
    card: "summary_large_image",
    title: "Trovio — Tra cứu điểm chuẩn đại học, học phí & hướng nghiệp RIASEC",
    description:
      "Tra cứu điểm chuẩn đại học, học phí, so sánh trường – ngành và làm trắc nghiệm hướng nghiệp Holland RIASEC miễn phí.",
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-snippet": -1,
      "max-image-preview": "large",
      "max-video-preview": -1,
    },
  },
};

export const viewport: Viewport = {
  themeColor: "#58AAE4",
  width: "device-width",
  initialScale: 1,
};

export default async function RootLayout({ children }: { children: ReactNode }) {
  const [user, uiVersion] = await Promise.all([getCurrentUser(), getUiVersion()]);
  const session = user ? { id: user.id, name: user.name, email: user.email, avatarUrl: user.avatarUrl } : null;
  return (
    <html
      lang="vi"
      data-ui={uiVersion}
      className={`${font.variable} ${displayFont.variable} ${serifFont.variable}`}
      data-scroll-behavior="smooth"
    >
      <body>
        <Suspense fallback={null}>
          <NavProgress />
        </Suspense>
        <Providers user={session} initialUiVersion={uiVersion}>
          {children}
          <FooterFrame><DualSiteFooter /></FooterFrame>
        </Providers>
      </body>
    </html>
  );
}
