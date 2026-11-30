import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { UsageBeacon } from "@/components/layout/usage-beacon";
import { catalogService, programService } from "@/services";
import { Breadcrumb } from "@/components/ui/misc";
import { SchoolDetailView } from "@/components/school/school-detail-view";
import { SchoolSeoArticle } from "@/components/school/school-seo-article";
import { buildSchoolProfileSeo } from "@/lib/school-seo";

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const school = await catalogService.getSchoolBySlug((await params).slug);
  if (!school) return { title: "Không tìm thấy trường" };
  const programs = await programService.listBySchool(school.id);
  const seo = buildSchoolProfileSeo(school, programs);
  return {
    title: seo.title,
    description: seo.description,
    keywords: seo.keywords,
    alternates: { canonical: `/truong/${school.slug}` },
    openGraph: {
      title: seo.title,
      description: seo.description,
      url: `/truong/${school.slug}`,
      type: "article",
    },
  };
}

export default async function SchoolPage({ params }: Props) {
  const { slug } = await params;
  const school = await catalogService.getSchoolBySlug(slug);
  if (!school) notFound();

  const programs = await programService.listBySchool(school.id);
  const seo = buildSchoolProfileSeo(school, programs);

  return (
    <div className="min-h-screen bg-paper-50 pb-20">
      <UsageBeacon kind="school_view" id={school.id} />
      <div className="container-page py-6">
        <Breadcrumb
          items={[
            { label: "Trang chủ", href: "/" },
            { label: "Danh mục trường", href: "/truong" },
            { label: school.shortName || school.name },
          ]}
        />
        <div className="mt-4">
          <SchoolDetailView school={school} programs={programs} />
        </div>
        <SchoolSeoArticle
          kicker={`HỒ SƠ TRƯỜNG · ${school.code}`}
          title={`Bài giới thiệu chi tiết về ${school.name}`}
          sections={seo.sections}
          faqs={seo.faqs}
          showQuickLinks
        />
      </div>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(seo.jsonLd).replace(/</g, "\\u003c") }}
      />
    </div>
  );
}
