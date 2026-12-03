import type { Metadata } from "next";
import { EtherealBackdrop } from "@/components/ui/ethereal-backdrop";
import { Breadcrumb } from "@/components/ui/misc";
import { catalogService } from "@/services";
import { CompareTabsClient, type CompareTab } from "@/components/compare/compare-tabs-client";

export const metadata: Metadata = {
  title: "So sánh trường đại học, ngành học & chương trình đào tạo",
  description:
    "So sánh trực quan từ 2 đến 4 trường đại học, ngành đào tạo hoặc chương trình tuyển sinh theo điểm chuẩn, học phí, tổ hợp môn, thời gian học và cơ hội nghề nghiệp.",
};

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

const BREADCRUMB_LABELS: Record<CompareTab, string> = {
  truong: "So sánh trường đại học",
  nganh: "So sánh ngành đào tạo",
  "chuong-trinh": "So sánh chương trình",
};

export default async function ComparePage({ searchParams }: Props) {
  const sp = await searchParams;
  const rawTab = typeof sp.tab === "string" ? sp.tab : "";
  const tab: CompareTab =
    rawTab === "truong" ? "truong" : rawTab === "chuong-trinh" ? "chuong-trinh" : "nganh";

  const [schools, majors, groups, combos, subjects] = await Promise.all([
    catalogService.listSchools(),
    catalogService.getMajors(),
    catalogService.getGroups(),
    catalogService.getCombos(),
    catalogService.getSubjects(),
  ]);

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

        <div className="mt-4">
          <CompareTabsClient
            schools={schools}
            majors={majors}
            groups={groups}
            combos={combos}
            subjects={subjects}
            initialTab={tab}
          />
        </div>
      </div>
    </div>
  );
}
