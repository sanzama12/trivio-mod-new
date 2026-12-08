import { getUiVersion } from "@/lib/ui-version.server";
import ClassicPageView from "@/classic/app/(site)/trac-nghiem/big-five/page";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { EtherealBackdrop } from "@/components/ui/ethereal-backdrop";
import { Breadcrumb } from "@/components/ui/misc";
import { BigFiveQuiz } from "@/components/quiz/bigfive-quiz";

export const metadata: Metadata = {
  title: "Trắc nghiệm tính cách Big Five OCEAN (IPIP-BFM-50 · 50 câu) — TriOVO",
  description:
    "Làm bài trắc nghiệm tính cách Big Five OCEAN chuẩn 50 câu IPIP-BFM-50 (Goldberg, 1992) miễn phí trên TriOVO. Khám phá 5 chiều tính cách liên tục và phong cách học tập.",
  keywords: [
    "trắc nghiệm Big Five OCEAN",
    "IPIP-BFM-50",
    "trắc nghiệm tính cách 50 câu",
    "khám phá bản thân học sinh THPT",
    "định hướng học tập",
  ],
  alternates: { canonical: "/trac-nghiem/big-five" },
  openGraph: {
    title: "Trắc nghiệm tính cách Big Five OCEAN (IPIP-BFM-50) — TriOVO",
    description:
      "Tự đánh giá 5 chiều tính cách O–C–E–A–N theo bộ 50 câu IPIP-BFM-50 phạm vi công cộng, hỗ trợ hiểu phong cách học tập và kết hợp cùng Holland RIASEC.",
    url: "/trac-nghiem/big-five",
    type: "website",
  },
};

export default async function BigFivePage(props: {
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
    ? `/trac-nghiem/big-five?resultId=${encodeURIComponent(initialResultId)}`
    : "/trac-nghiem/big-five";
  if (!user) {
    redirect(`/dang-nhap?next=${encodeURIComponent(nextPath)}`);
  }

  return (
    <div className="relative min-h-screen pb-20 text-slate-900">
      <EtherealBackdrop />

      <div id="lam-bai-bigfive" className="container-page pt-5 md:pt-7">
        <Breadcrumb
          items={[
            { label: "Trang chủ", href: "/" },
            { label: "Trắc nghiệm", href: "/trac-nghiem" },
            { label: "Big Five OCEAN (50 câu)" },
          ]}
        />
        <h1 className="sr-only">
          Trắc nghiệm tính cách Big Five OCEAN (IPIP-BFM-50 · 50 câu) — Khám phá bản thân và phong cách học tập
        </h1>
        <BigFiveQuiz initialResultId={initialResultId} />
      </div>
    </div>
  );
}
