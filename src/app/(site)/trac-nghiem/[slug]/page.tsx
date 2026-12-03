import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { EtherealBackdrop } from "@/components/ui/ethereal-backdrop";
import { Breadcrumb } from "@/components/ui/misc";
import { CuratedAssessmentStudio } from "@/components/quiz/curated-assessment-studio";
import { getCuratedAssessment } from "@/domain/curated-assessments";
import { buildPageJsonLd, serializeJsonLd } from "@/lib/site-seo";
import { quizPageService } from "@/services";

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const assessment = getCuratedAssessment(slug);
  if (!assessment) {
    return { title: "Trắc nghiệm chọn ngành & trường đại học" };
  }
  return {
    title: `${assessment.title} — Định hướng chọn trường & ngành học`,
    description: assessment.subtitle,
    alternates: { canonical: `/trac-nghiem/${assessment.slug}` },
    openGraph: {
      title: `${assessment.title} — Trovio`,
      description: assessment.subtitle,
      url: `/trac-nghiem/${assessment.slug}`,
      type: "website",
    },
  };
}

export default async function CuratedAssessmentPage({ params }: Props) {
  const { slug } = await params;
  if (slug === "holland" || slug === "riasec") {
    redirect("/trac-nghiem");
  }

  const pageData = await quizPageService.getCuratedAssessmentPageData(slug);
  if (!pageData) {
    notFound();
  }

  const { assessment, groups, schools, majors, schoolIdsByGroup } = pageData;
  const jsonLd = buildPageJsonLd({
    path: `/trac-nghiem/${assessment.slug}`,
    name: assessment.title,
    description: assessment.subtitle,
    breadcrumbs: [
      { name: "Trang chủ", path: "/" },
      { name: "Trắc nghiệm hướng nghiệp", path: "/trac-nghiem" },
      { name: assessment.shortTitle, path: `/trac-nghiem/${assessment.slug}` },
    ],
  });

  return (
    <div className="relative min-h-screen pb-20 text-slate-900">
      <EtherealBackdrop />

      <div className="container-page pt-5 md:pt-7">
        <Breadcrumb
          items={[
            { label: "Trang chủ", href: "/" },
            { label: "Trắc nghiệm hướng nghiệp", href: "/trac-nghiem" },
            { label: assessment.shortTitle },
          ]}
        />
        <h1 className="sr-only">{assessment.title}</h1>
        <CuratedAssessmentStudio
          key={assessment.slug}
          slug={assessment.slug}
          groups={groups}
          schools={schools}
          majors={majors}
          schoolIdsByGroup={schoolIdsByGroup}
        />
      </div>

      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(jsonLd) }}
      />
    </div>
  );
}
