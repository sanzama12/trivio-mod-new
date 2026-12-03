import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { EtherealBackdrop } from "@/components/ui/ethereal-backdrop";
import { Breadcrumb } from "@/components/ui/misc";
import { CuratedAssessmentStudio } from "@/components/quiz/curated-assessment-studio";
import { getCuratedAssessment } from "@/domain/curated-assessments";
import { quizPageService } from "@/services";

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const assessment = getCuratedAssessment(slug);
  if (!assessment) {
    return { title: "Trắc nghiệm chọn ngành & trường" };
  }
  return {
    title: assessment.title,
    description: assessment.subtitle,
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

  return (
    <div className="relative min-h-screen pb-20 text-slate-900">
      <EtherealBackdrop />

      <div className="container-page pt-5 md:pt-7">
        <Breadcrumb
          items={[
            { label: "Trang chủ", href: "/" },
            { label: "Trắc nghiệm chọn ngành & trường", href: "/trac-nghiem" },
            { label: assessment.shortTitle },
          ]}
        />
        <CuratedAssessmentStudio
          key={assessment.slug}
          slug={assessment.slug}
          groups={groups}
          schools={schools}
          majors={majors}
          schoolIdsByGroup={schoolIdsByGroup}
        />
      </div>
    </div>
  );
}
