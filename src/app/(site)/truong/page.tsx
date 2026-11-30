import type { Metadata } from "next";
import Link from "next/link";
import { UsageBeacon } from "@/components/layout/usage-beacon";
import { LuSearchX } from "react-icons/lu";
import { catalogService, hasActiveFilters, parseProgramFilters, programService, serializeProgramFilters } from "@/services";
import { Breadcrumb, EmptyState, Pagination } from "@/components/ui/misc";
import { buttonClass } from "@/components/ui/button";
import { SchoolCard } from "@/components/school/school-card";
import { SchoolHeroBanner } from "@/components/school/school-hero-banner";
import { PersonalizedSuggestions } from "@/components/search/personalized-suggestions";
import { OpenCompareButton } from "@/components/program/program-actions";

export const metadata: Metadata = { title: "Tìm trường" };

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export default async function SchoolsPage({ searchParams }: Props) {
  const raw = await searchParams;
  const filters = parseProgramFilters({ ...raw, majors: raw.majors ?? raw.major, regions: raw.regions ?? raw.region });
  const [result, groups] = await Promise.all([
    programService.searchSchools(filters),
    catalogService.getGroups(),
  ]);
  const href = (patch: Partial<typeof filters>) => `/truong${serializeProgramFilters({ ...filters, ...patch })}`;
  const filtered = hasActiveFilters(filters);

  return (
    <div className="bg-paper-50">
      <UsageBeacon key={filters.q ?? ""} kind="search" active={!!filters.q} />
    <div className="mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-8 min-w-0 py-4 md:py-5">
      <Breadcrumb items={[{ label: "Trang chủ", href: "/" }, { label: "Tìm trường" }]} />
      <SchoolHeroBanner filters={filters} groups={groups} totalSchools={result.total} />
      <PersonalizedSuggestions query={filters.q} />

      <div className="mt-3 flex items-center justify-end gap-3">
        <OpenCompareButton />
      </div>

      <section aria-label="Kết quả tìm kiếm" className="mt-2 min-w-0">
        {result.total === 0 ? (
          <div className="rounded-2xl border-2 border-[#CFDFE2] bg-white">
            <EmptyState
              icon={<LuSearchX />}
              title="Không có trường khớp bộ lọc"
              description="Thử bỏ bớt điều kiện hoặc kiểm tra lại từ khóa tìm kiếm."
            >
              <Link href="/truong" className={buttonClass({ variant: "outline", size: "sm" })}>
                Xoá bộ lọc
              </Link>
              <Link href="/nganh" className={buttonClass({ variant: "ghost", size: "sm" })}>
                Tìm theo ngành
              </Link>
            </EmptyState>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {result.items.map((school) => (
                <SchoolCard key={school.id} school={school} summary={result.summaries[school.id]} filtered={filtered} />
              ))}
            </div>
            <div className="mt-8">
              <Pagination page={result.page} pageCount={result.pageCount} hrefFor={(p) => href({ page: p })} />
            </div>
          </>
        )}
      </section>
    </div>
    </div>
  );
}
