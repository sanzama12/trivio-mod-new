import { getUiVersion } from "@/lib/ui-version.server";
import ClassicPageView from "@/classic/app/(site)/trac-nghiem/page";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { EtherealBackdrop } from "@/components/ui/ethereal-backdrop";
import { Breadcrumb } from "@/components/ui/misc";
import { RiasecQuiz } from "@/components/quiz/riasec-quiz";
import { buildRiasecQuizSeo, serializeJsonLd } from "@/lib/site-seo";

export const metadata: Metadata = {
  title: "Trắc nghiệm Holland RIASEC 60 câu (chuẩn O*NET) — Chọn ngành đại học",
  description:
    "Làm bài trắc nghiệm sở thích nghề nghiệp Holland RIASEC 60 câu chuẩn O*NET Interest Profiler miễn phí trên TriOVO. Xem Bản đồ Holland, chân dung tính cách và nghề phù hợp theo O*NET.",
  keywords: [
    "trắc nghiệm Holland RIASEC",
    "trắc nghiệm Holland 60 câu",
    "trắc nghiệm hướng nghiệp 60 câu",
    "trắc nghiệm chọn ngành đại học",
    "định hướng nghề nghiệp học sinh THPT",
  ],
  alternates: { canonical: "/trac-nghiem" },
  openGraph: {
    title: "Trắc nghiệm Holland RIASEC 60 câu — TriOVO",
    description:
      "Khám phá Bản đồ Holland 6 nhóm sở thích nghề nghiệp (0–100%), chân dung nghề nghiệp cá nhân và danh sách nghề phù hợp theo O*NET.",
    url: "/trac-nghiem",
    type: "website",
  },
};

export default async function RiasecPage(props: {
  searchParams?: Promise<{ resultId?: string | string[] }>;
}) {
  if ((await getUiVersion()) === "classic") return <ClassicPageView {...props} />;
  const {
  searchParams,
} = props;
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
  if (!user) {
    redirect(`/dang-nhap?next=${encodeURIComponent(nextPath)}`);
  }
  const seo = buildRiasecQuizSeo();

  return (
    <div className="relative min-h-screen pb-20 text-slate-900">
      <EtherealBackdrop />

      <div id="lam-bai" className="container-page pt-5 md:pt-7">
        <Breadcrumb items={[{ label: "Trang chủ", href: "/" }, { label: "Trắc nghiệm hướng nghiệp RIASEC" }]} />
        <h1 className="sr-only">
          Trắc nghiệm hướng nghiệp Holland RIASEC 60 câu (chuẩn O*NET) — Định hướng nghề nghiệp và chọn ngành đại học
        </h1>
        <RiasecQuiz initialResultId={initialResultId} />
      </div>

      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(seo.jsonLd) }}
      />
    </div>
  );
}
