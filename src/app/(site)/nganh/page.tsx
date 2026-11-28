import type { Metadata } from "next";
import { catalogService } from "@/services";
import { Breadcrumb } from "@/components/ui/misc";
import { MajorExplorer } from "@/components/catalog/major-explorer";
import { UsageBeacon } from "@/components/layout/usage-beacon";
import { PersonalizedSuggestions } from "@/components/search/personalized-suggestions";

export const metadata: Metadata = {
  title: "Tìm ngành học",
  description: "Tìm ngành theo tên, mã ngành hoặc nhóm ngành. Xem giới thiệu ngành trước khi khám phá các trường đào tạo.",
};

type Props = { searchParams: Promise<Record<string, string | undefined>> };

export default async function MajorsPage({ searchParams }: Props) {
  const sp = await searchParams;
  const group = sp.group || undefined;
  const q = sp.q?.trim() || undefined;

  const { groups, items } = await catalogService.getDiscoveryPage();

  const totals = groups.reduce(
    (acc, item) => ({
      majors: acc.majors + item.majorCount,
      programs: acc.programs + item.programCount,
      schools: acc.schools + item.schoolCount,
    }),
    { majors: 0, programs: 0, schools: 0 }
  );

  return (
    <div className="min-h-screen bg-paper-50 pb-20">
      <UsageBeacon key={q ?? ""} kind="search" active={!!q} />
      <div className="container-page min-w-0 py-6">
        <Breadcrumb items={[{ label: "Trang chủ", href: "/" }, { label: "Khám phá ngành" }]} />

        <PersonalizedSuggestions query={q} />

        {/* Khu vực chính: Danh mục ngành đào tạo */}
        <section className="mt-6">
          <div className="mb-5 flex flex-col gap-1">
            <h1 className="text-xl font-black tracking-tight text-slate-900 sm:text-2xl">
              Tất cả ngành đào tạo ({totals.majors})
            </h1>
          </div>
          <MajorExplorer
            groups={groups}
            items={items}
            initialGroup={group}
            initialQuery={q}
          />
        </section>

      </div>
    </div>
  );
}
