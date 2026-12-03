import type { Metadata } from "next";
import { catalogService } from "@/services";
import { Breadcrumb } from "@/components/ui/misc";
import { ScoreWizard } from "@/components/score/score-wizard";
import { SchoolSeoArticle } from "@/components/school/school-seo-article";
import { buildScoreCalculatorSeo, serializeJsonLd } from "@/lib/site-seo";

export const metadata: Metadata = {
  title: "Tính điểm xét tuyển đại học THPT & học bạ — Cộng điểm ưu tiên chuẩn Bộ GD&ĐT",
  description:
    "Công cụ tính điểm xét tuyển đại học theo điểm thi tốt nghiệp THPT và học bạ, tự động cộng điểm ưu tiên giảm dần từ mốc 22,5 điểm và đối chiếu điểm chuẩn các trường.",
  keywords: [
    "tính điểm xét tuyển đại học",
    "cách tính điểm ưu tiên 2026",
    "tính điểm học bạ THPT",
    "quy đổi IELTS điểm xét tuyển",
    "đối chiếu điểm chuẩn đại học",
  ],
  alternates: { canonical: "/diem-cua-toi" },
  openGraph: {
    title: "Tính điểm xét tuyển đại học THPT & học bạ — Trovio",
    description:
      "Tính tổng điểm tổ hợp xét tuyển, áp dụng điểm ưu tiên giảm dần đúng quy chế Bộ GD&ĐT và phân loại cơ hội trúng tuyển.",
    url: "/diem-cua-toi",
    type: "website",
  },
};

export default async function ScorePage() {
  const [combos, subjects, groups, majors] = await Promise.all([
    catalogService.getCombos(),
    catalogService.getSubjects(),
    catalogService.getGroupsWithCounts(),
    catalogService.getMajors(),
  ]);
  const seo = buildScoreCalculatorSeo();

  return (
    <div className="container-page py-8">
      <Breadcrumb items={[{ label: "Trang chủ", href: "/" }, { label: "Tính điểm & hồ sơ xét tuyển" }]} />
      <div className="mx-auto mt-6 max-w-3xl min-w-0">
        <h1 className="text-left text-3xl font-bold tracking-tight md:text-4xl">
          Tính điểm xét tuyển đại học THPT &amp; học bạ
        </h1>
        <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
          Nhập điểm thi tốt nghiệp THPT hoặc điểm trung bình học bạ, chọn tổ hợp môn và khu vực/đối tượng ưu tiên để đối chiếu điểm chuẩn chính xác theo quy chế hiện hành.
        </p>
      </div>
      <div className="mt-6">
        <ScoreWizard
          combos={combos}
          subjects={subjects}
          groups={groups.map((g) => g.group)}
          majors={majors.map((m) => ({ id: m.id, name: m.name, groupId: m.groupId }))}
        />
      </div>

      <SchoolSeoArticle
        kicker="QUY CHẾ TÍNH ĐIỂM XÉT TUYỂN"
        title="Hướng dẫn tính điểm tổ hợp và điểm ưu tiên xét tuyển đại học chuẩn quy chế"
        sections={seo.sections}
        faqs={seo.faqs}
        showQuickLinks
      />

      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(seo.jsonLd) }}
      />
    </div>
  );
}
