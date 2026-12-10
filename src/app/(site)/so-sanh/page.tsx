import { getUiVersion } from "@/lib/ui-version.server";
import ClassicPageView from "@/classic/app/(site)/so-sanh/page";
import type { Metadata } from "next";
import { EtherealBackdrop } from "@/components/ui/ethereal-backdrop";
import { Breadcrumb } from "@/components/ui/misc";
import { SchoolSeoArticle } from "@/components/school/school-seo-article";
import { buildCompareSeo, serializeJsonLd } from "@/lib/site-seo";
import { catalogService } from "@/services";
import { CompareTabsClient, type CompareTab } from "@/components/compare/compare-tabs-client";

export const metadata: Metadata = {
  title: "So sánh trường đại học, ngành học & điểm chuẩn trực quan",
  description:
    "So sánh trực quan tối đa 3 trường đại học hoặc 3 ngành đào tạo theo điểm chuẩn THPT, học bạ, học phí, tổ hợp môn và cơ hội nghề nghiệp.",
  keywords: [
    "so sánh trường đại học",
    "so sánh ngành học",
    "so sánh điểm chuẩn đại học",
    "đối chiếu học phí đại học",
    "nên học trường nào",
  ],
  alternates: { canonical: "/so-sanh" },
  openGraph: {
    title: "So sánh trường đại học, ngành học & chương trình đào tạo — Trovio",
    description:
      "Đặt song song tối đa 3 trường đại học hoặc 3 ngành học để đối chiếu điểm chuẩn, học phí, tổ hợp xét tuyển và đầu ra nghề nghiệp.",
    url: "/so-sanh",
    type: "website",
  },
};

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

const BREADCRUMB_LABELS: Record<CompareTab, string> = {
  truong: "So sánh trường đại học",
  nganh: "So sánh ngành đào tạo",
  "chuong-trinh": "So sánh ngành giữa các trường",
};

export default async function ComparePage(props: Props) {
  if ((await getUiVersion()) === "classic") return <ClassicPageView {...props} />;
  const { searchParams } = props;
  const sp = await searchParams;
  const rawTab = typeof sp.tab === "string" ? sp.tab : "";
  const tab: CompareTab =
    rawTab === "truong" ? "truong" : rawTab === "nganh" ? "nganh" : "chuong-trinh";

  const [schools, majors, groups] = await Promise.all([
    catalogService.listSchools(),
    catalogService.getMajors(),
    catalogService.getGroups(),
  ]);

  const seo = buildCompareSeo(schools.length, majors.length);

  return (
    <div className="relative min-h-screen pb-20 text-slate-900">
      <EtherealBackdrop />

      <div className="container-page min-w-0 pt-5 md:pt-7">
        <Breadcrumb
          items={[
            { label: "Trang chủ", href: "/" },
            { label: BREADCRUMB_LABELS[tab] },
          ]}
        />
        <h1 className="sr-only">
          So sánh trường đại học, ngành đào tạo và chương trình tuyển sinh theo điểm chuẩn, học phí
        </h1>

        <div className="mt-4">
          <CompareTabsClient
            schools={schools}
            majors={majors}
            groups={groups}
            initialTab={tab}
          />
        </div>

        {tab !== "truong" ? (
          <SchoolSeoArticle
            description="Giải đáp nhanh về nguyên tắc đối chiếu thang điểm, học phí trọn khoá và cách so sánh trường – ngành hiệu quả."
            faqs={seo.faqs}
            showQuickLinks
          />
        ) : null}
      </div>

      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(seo.jsonLd) }}
      />
    </div>
  );
}
