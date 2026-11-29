import type { Metadata } from "next";
import { catalogService, parseProgramFilters, programService } from "@/services";
import { Breadcrumb } from "@/components/ui/misc";
import { MajorExplorer } from "@/components/catalog/major-explorer";
import { FilterPanel } from "@/components/search/filter-panel";
import { UsageBeacon } from "@/components/layout/usage-beacon";
import { PersonalizedSuggestions } from "@/components/search/personalized-suggestions";

export const metadata: Metadata = {
  title: "Tìm ngành học",
  description: "Tìm ngành theo tên, mã ngành, nhóm ngành, điểm xét tuyển, tổ hợp, khu vực và học phí.",
};

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export default async function MajorsPage({ searchParams }: Props) {
  const sp = await searchParams;
  const filters = parseProgramFilters({
    ...sp,
    groups: sp.groups ?? sp.group,
    regions: sp.regions ?? sp.region,
  });

  const [discovery, items, combos, subjects, groupDefs] = await Promise.all([
    catalogService.getDiscoveryPage(),
    programService.searchMajors(filters),
    catalogService.getCombos(),
    catalogService.getSubjects(),
    catalogService.getGroups(),
  ]);

  return (
    <div className="min-h-screen bg-paper-50 pb-20">
      <UsageBeacon key={filters.q ?? ""} kind="search" active={!!filters.q} />
      <div className="container-page min-w-0 py-6">
        <Breadcrumb items={[{ label: "Trang chủ", href: "/" }, { label: "Tìm ngành" }]} />

        <PersonalizedSuggestions query={filters.q} />

        {/* Khu vực chính: Danh mục ngành đào tạo + Bộ lọc tìm kiếm */}
        <section className="mt-4">
          <h1 className="sr-only">Tìm ngành đào tạo</h1>

          <div className="grid min-w-0 gap-8 lg:grid-cols-[minmax(0,1fr)_300px] lg:items-start">
            <div className="min-w-0 lg:order-2 lg:sticky lg:top-24">
              <FilterPanel filters={filters} combos={combos} subjects={subjects} groups={groupDefs} resultKind="majors" />
            </div>

            <div className="min-w-0 lg:order-1">
              <MajorExplorer
                groups={discovery.groups}
                items={items}
                initialQuery={filters.q}
                showSidebar={false}
              />
            </div>
          </div>
        </section>

      </div>
    </div>
  );
}
