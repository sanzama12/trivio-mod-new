import type { Metadata } from "next";
import { EtherealBackdrop } from "@/components/ui/ethereal-backdrop";
import { Breadcrumb } from "@/components/ui/misc";
import { RiasecQuiz } from "@/components/quiz/riasec-quiz";
import { SchoolSeoArticle } from "@/components/school/school-seo-article";
import { buildRiasecQuizSeo, serializeJsonLd } from "@/lib/site-seo";
import { quizPageService } from "@/services";

export const metadata: Metadata = {
  title: "Trắc nghiệm Holland RIASEC 60 câu miễn phí — Chọn ngành đại học",
  description:
    "Làm bài trắc nghiệm hướng nghiệp Holland RIASEC 60 câu miễn phí trên Trovio. Nhận diện 6 nhóm sở thích nghề nghiệp và gợi ý ngành học, trường đại học phù hợp.",
  keywords: [
    "trắc nghiệm Holland RIASEC",
    "trắc nghiệm hướng nghiệp miễn phí",
    "trắc nghiệm chọn ngành đại học",
    "mật mã Holland 60 câu",
    "định hướng nghề nghiệp học sinh THPT",
  ],
  alternates: { canonical: "/trac-nghiem" },
  openGraph: {
    title: "Trắc nghiệm hướng nghiệp Holland RIASEC 60 câu — Trovio",
    description:
      "Khám phá mã sở thích nghề nghiệp 3 ký tự qua 60 câu hỏi chuẩn hoá và đối chiếu trực tiếp với ngành đào tạo đại học tại Việt Nam.",
    url: "/trac-nghiem",
    type: "website",
  },
};

export default async function RiasecPage() {
  const studyGroups = await quizPageService.getRiasecStudyGroups();
  const seo = buildRiasecQuizSeo();

  return (
    <div className="relative min-h-screen pb-20 text-slate-900">
      <EtherealBackdrop />

      <div id="lam-bai" className="container-page pt-5 md:pt-7">
        <Breadcrumb items={[{ label: "Trang chủ", href: "/" }, { label: "Trắc nghiệm hướng nghiệp RIASEC" }]} />
        <h1 className="sr-only">
          Trắc nghiệm hướng nghiệp Holland RIASEC 60 câu miễn phí — Chọn ngành và trường đại học
        </h1>
        <RiasecQuiz groups={studyGroups} />

        <SchoolSeoArticle
          kicker="KHOA HỌC HƯỚNG NGHIỆP"
          title="Tìm hiểu mô hình mật mã nghề nghiệp Holland RIASEC và cách chọn ngành đại học"
          sections={seo.sections}
          faqs={seo.faqs}
          showQuickLinks
        />
      </div>

      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(seo.jsonLd) }}
      />
    </div>
  );
}
