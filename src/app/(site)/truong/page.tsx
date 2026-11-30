import type { Metadata } from "next";
import Link from "next/link";
import { UsageBeacon } from "@/components/layout/usage-beacon";
import { LuSearchX } from "react-icons/lu";
import { catalogService, hasActiveFilters, parseProgramFilters, programService, serializeProgramFilters } from "@/services";
import { Breadcrumb, EmptyState, Pagination } from "@/components/ui/misc";
import { buttonClass } from "@/components/ui/button";
import { SchoolCard } from "@/components/school/school-card";
import { SchoolHeroBanner } from "@/components/school/school-hero-banner";
import { SchoolSeoArticle } from "@/components/school/school-seo-article";
import { PersonalizedSuggestions } from "@/components/search/personalized-suggestions";
import { OpenCompareButton } from "@/components/program/program-actions";
import { buildSchoolDirectorySeo } from "@/lib/school-seo";

export const metadata: Metadata = {
  title: "Tìm trường đại học & cao đẳng tại Việt Nam — Điểm chuẩn & Học phí",
  description:
    "Tra cứu danh mục trường đại học, học viện công lập, tư thục và quốc tế tại Việt Nam. Lọc nhanh theo khu vực, loại hình, nhóm ngành, học phí và đối chiếu điểm chuẩn.",
  keywords: [
    "tìm trường đại học",
    "danh sách trường đại học Việt Nam",
    "điểm chuẩn đại học",
    "học phí đại học",
    "so sánh trường đại học",
  ],
  alternates: { canonical: "/truong" },
  openGraph: {
    title: "Tìm trường đại học & cao đẳng tại Việt Nam — Trovio",
    description:
      "Tra cứu mã trường, loại hình đào tạo, học phí và điểm chuẩn các trường đại học tại Việt Nam.",
    url: "/truong",
    type: "website",
  },
};

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export default async function SchoolsPage({ searchParams }: Props) {
  const raw = await searchParams;
  const filters = parseProgramFilters({ ...raw, majors: raw.majors ?? raw.major, regions: raw.regions ?? raw.region });
  const [result, groups, allSchools] = await Promise.all([
    programService.searchSchools(filters),
    catalogService.getGroups(),
    catalogService.listSchools(),
  ]);
  const href = (patch: Partial<typeof filters>) => `/truong${serializeProgramFilters({ ...filters, ...patch })}`;
  const filtered = hasActiveFilters(filters);
  const seo = buildSchoolDirectorySeo(allSchools.length);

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

      <SchoolSeoArticle
        kicker="CẨM NANG TÌM TRƯỜNG"
        title="Giới thiệu & Hướng dẫn tra cứu trường đại học chuẩn xác"
        sections={seo.sections}
        faqs={seo.faqs}
        showQuickLinks
      />

      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(seo.jsonLd).replace(/</g, "\\u003c") }}
      />
    </div>
    </div>
  );
}
