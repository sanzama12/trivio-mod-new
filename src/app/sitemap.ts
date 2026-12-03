import type { MetadataRoute } from "next";
import { catalogService } from "@/services";
import { getSiteUrl } from "@/lib/site-seo";

const STATIC_ROUTES: Array<{
  path: string;
  changeFrequency: MetadataRoute.Sitemap[number]["changeFrequency"];
  priority: number;
}> = [
  { path: "/", changeFrequency: "daily", priority: 1.0 },
  { path: "/truong", changeFrequency: "daily", priority: 0.95 },
  { path: "/nganh", changeFrequency: "daily", priority: 0.95 },
  { path: "/chuong-trinh", changeFrequency: "daily", priority: 0.9 },
  { path: "/diem-cua-toi", changeFrequency: "weekly", priority: 0.9 },
  { path: "/trac-nghiem", changeFrequency: "weekly", priority: 0.9 },
  { path: "/trac-nghiem/tinh-cach-big-five", changeFrequency: "monthly", priority: 0.8 },
  { path: "/trac-nghiem/nang-luc-chon-truong", changeFrequency: "monthly", priority: 0.8 },
  { path: "/so-sanh", changeFrequency: "weekly", priority: 0.85 },
  { path: "/xu-huong-diem-chuan", changeFrequency: "weekly", priority: 0.85 },
  { path: "/dinh-huong-nghe-nghiep", changeFrequency: "monthly", priority: 0.8 },
  { path: "/gioi-thieu", changeFrequency: "monthly", priority: 0.8 },
  { path: "/cach-goi-y", changeFrequency: "monthly", priority: 0.75 },
  { path: "/ung-ho", changeFrequency: "weekly", priority: 0.7 },
  { path: "/lien-he", changeFrequency: "monthly", priority: 0.7 },
];

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const siteUrl = getSiteUrl();
  const now = new Date();

  const entries: MetadataRoute.Sitemap = STATIC_ROUTES.map((route) => ({
    url: `${siteUrl}${route.path === "/" ? "" : route.path}`,
    lastModified: now,
    changeFrequency: route.changeFrequency,
    priority: route.priority,
  }));

  try {
    const [schools, majors] = await Promise.all([
      catalogService.listSchools(),
      catalogService.getMajors(),
    ]);

    for (const school of schools) {
      if (school.hidden || !school.slug) continue;
      entries.push({
        url: `${siteUrl}/truong/${encodeURIComponent(school.slug)}`,
        lastModified: now,
        changeFrequency: "weekly",
        priority: 0.8,
      });
    }

    for (const major of majors) {
      if (major.hidden || !major.slug) continue;
      entries.push({
        url: `${siteUrl}/nganh/${encodeURIComponent(major.slug)}`,
        lastModified: now,
        changeFrequency: "weekly",
        priority: 0.8,
      });
    }
  } catch {
    // Giữ nguyên danh mục trang tĩnh nếu kết nối DB tạm gián đoạn.
  }

  return entries;
}
