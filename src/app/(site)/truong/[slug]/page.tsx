import { getUiVersion } from "@/lib/ui-version.server";
import ClassicPageView from "@/classic/app/(site)/truong/[slug]/page";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { UsageBeacon } from "@/components/layout/usage-beacon";
import { catalogService, programService } from "@/services";
import { SchoolDetailView } from "@/components/school/school-detail-view";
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

export default async function SchoolPage(props: Props) {
  if ((await getUiVersion()) === "classic") return <ClassicPageView {...props} />;
  const { params } = props;
  const { slug } = await params;
  const school = await catalogService.getSchoolBySlug(slug);
  if (!school) notFound();

  const [programs, groups] = await Promise.all([
    programService.listBySchool(school.id),
    catalogService.getGroups(),
  ]);
  const seo = buildSchoolProfileSeo(school, programs);

  return (
    <div className="min-h-screen bg-[#F3F8FF] pb-20 text-[#041E42]">
      <UsageBeacon kind="school_view" id={school.id} />
      <SchoolDetailView
        school={school}
        programs={programs}
        majorGroupsCatalog={groups}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(seo.jsonLd).replace(/</g, "\\u003c") }}
      />
    </div>
  );
}
