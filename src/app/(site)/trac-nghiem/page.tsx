import type { Metadata } from "next";
import { getCurrentUser } from "@/lib/auth";
import { EtherealBackdrop } from "@/components/ui/ethereal-backdrop";
import { Breadcrumb } from "@/components/ui/misc";
import { QuizLoginRequired } from "@/components/quiz/quiz-login-required";
import { RiasecQuiz } from "@/components/quiz/riasec-quiz";
import { buildRiasecQuizSeo, serializeJsonLd } from "@/lib/site-seo";

export const metadata: Metadata = {
  title: "Trắc nghiệm Holland RIASEC Mini-IP 30 câu (chuẩn O*NET) — Chọn ngành đại học",
  description:
    "Làm bài trắc nghiệm sở thích nghề nghiệp Holland RIASEC 30 câu theo O*NET Mini Interest Profiler miễn phí trên TriOVO. Đối chiếu Pearson với dữ liệu O*NET 31.0 và ngành đại học Việt Nam.",
  keywords: [
    "trắc nghiệm Holland RIASEC",
    "O*NET Mini Interest Profiler",
    "trắc nghiệm hướng nghiệp 30 câu",
    "trắc nghiệm chọn ngành đại học",
    "định hướng nghề nghiệp học sinh THPT",
  ],
  alternates: { canonical: "/trac-nghiem" },
  openGraph: {
    title: "Trắc nghiệm Holland RIASEC Mini-IP 30 câu — TriOVO",
    description:
      "Khám phá hồ sơ 6 nhóm sở thích nghề nghiệp theo thang điểm O*NET Mini-IP (0–20/nhóm) và đối chiếu nghề nghiệp, ngành đại học Việt Nam.",
    url: "/trac-nghiem",
    type: "website",
  },
};

export default async function RiasecPage({
  searchParams,
}: {
  searchParams?: Promise<{ resultId?: string | string[] }>;
}) {
  const params = searchParams ? await searchParams : undefined;
  const rawResultId = params?.resultId;
  const initialResultId =
    typeof rawResultId === "string" && rawResultId.trim()
      ? rawResultId.trim()
      : Array.isArray(rawResultId) && typeof rawResultId[0] === "string"
        ? rawResultId[0].trim()
        : null;
  const user = await getCurrentUser();
  const nextPath = initialResultId
    ? `/trac-nghiem?resultId=${encodeURIComponent(initialResultId)}`
    : "/trac-nghiem";
  const seo = buildRiasecQuizSeo();

  return (
    <div className="relative min-h-screen pb-20 text-slate-900">
      <EtherealBackdrop />

      <div id="lam-bai" className="container-page pt-5 md:pt-7">
        <Breadcrumb items={[{ label: "Trang chủ", href: "/" }, { label: "Trắc nghiệm hướng nghiệp RIASEC" }]} />
        <h1 className="sr-only">
          Trắc nghiệm hướng nghiệp Holland RIASEC Mini-IP 30 câu (chuẩn O*NET) — Định hướng nghề nghiệp và chọn ngành đại học
        </h1>
        {user ? (
          <RiasecQuiz initialResultId={initialResultId} />
        ) : (
          <QuizLoginRequired quizKind="riasec" nextPath={nextPath} />
        )}
      </div>

      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(seo.jsonLd) }}
      />
    </div>
  );
}
