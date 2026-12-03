import type { MetadataRoute } from "next";
import { getSiteUrl } from "@/lib/site-seo";

export default function robots(): MetadataRoute.Robots {
  const siteUrl = getSiteUrl();
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: [
          "/quan-tri/",
          "/api/",
          "/ho-so",
          "/da-luu",
          "/het-phien",
          "/xac-thuc-email",
          "/quen-mat-khau",
          "/chia-se/",
        ],
      },
    ],
    sitemap: `${siteUrl}/sitemap.xml`,
    host: siteUrl,
  };
}
