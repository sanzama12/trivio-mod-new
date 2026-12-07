import type { Metadata } from "next";
import Link from "next/link";
import { UsageBeacon } from "@/components/layout/usage-beacon";
import { LuSearchX } from "@/components/ui/icons";
import { catalogService, parseProgramFilters, programService, serializeProgramFilters } from "@/services";
import { Breadcrumb, EmptyState, Pagination } from "@/components/ui/misc";
import { buttonClass } from "@/components/ui/button";
import { SchoolCard } from "@/components/school/school-card";
import { SchoolHeroBanner } from "@/components/school/school-hero-banner";
import { SchoolSeoArticle } from "@/components/school/school-seo-article";
import { OpenSchoolCompareButton, SchoolCompareFloatingBar } from "@/components/school/school-compare-tray";
import { buildSchoolDirectorySeo } from "@/lib/school-seo";

export const metadata: Metadata = {
  title: "Tìm trường đại học, học viện & cao đẳng tại Việt Nam — Điểm chuẩn & Học phí",
  description:
    "Tra cứu danh mục trường đại học, học viện và cao đẳng công lập, tư thục, quốc tế tại Việt Nam. Lọc nhanh theo bậc đào tạo, khu vực, loại hình trường, học phí và so sánh trực tiếp 2–3 trường.",
  keywords: [
    "tìm trường đại học",
    "danh sách trường đại học Việt Nam",
    "điểm chuẩn đại học",
    "học phí đại học",
    "so sánh trường đại học",
  ],
  alternates: { canonical: "/truong" },
  openGraph: {
    title: "Tìm trường đại học & học viện tại Việt Nam — Trovio",
    description:
      "Tra cứu mã trường, loại hình đào tạo, khu vực, khung học phí và so sánh các trường đại học tại Việt Nam.",
    url: "/truong",
    type: "website",
  },
};

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export default async function SchoolsPage({ searchParams }: Props) {
  const raw = await searchParams;
  // Chỉ giữ bộ lọc cấp trường (KHÔNG gộp lọc theo ngành / nhóm ngành / tổ hợp)
  const filters = parseProgramFilters({
    q: raw.q,
    regions: raw.regions ?? raw.region,
    types: raw.types ?? raw.type,
    level: raw.level,
    tuition: raw.tuition,
    sort: raw.sort,
    page: raw.page,
  });

  const [result, allSchools] = await Promise.all([
    programService.searchSchools(filters, { schoolOnly: true }),
    catalogService.listSchools(),
  ]);
  const href = (patch: Partial<typeof filters>) => `/truong${serializeProgramFilters({ ...filters, ...patch })}`;
  const seo = buildSchoolDirectorySeo(allSchools.length);

  return (
    <div className="bg-paper-50">
      <UsageBeacon key={filters.q ?? ""} kind="search" active={!!filters.q} />
      <div className="mx-auto max-w-[1440px] min-w-0 px-4 py-4 sm:px-6 md:py-5 lg:px-8">
        <Breadcrumb items={[{ label: "Trang chủ", href: "/" }, { label: "Tìm trường" }]} />
        <SchoolHeroBanner filters={filters} schools={allSchools} totalSchools={result.total} />

        <div className="mt-3 flex items-center justify-between gap-3">
          <p className="text-xs font-semibold text-slate-600">
            Hiển thị <strong className="text-[#073A3B]">{result.items.length}</strong> /{" "}
            <strong className="text-[#073A3B]">{result.total}</strong>{" "}
            {filters.level === "cao-dang"
              ? "trường cao đẳng"
              : filters.level === "dai-hoc"
                ? "trường đại học & học viện"
                : "trường đại học, học viện & cao đẳng"}
          </p>
          <OpenSchoolCompareButton />
        </div>

        <section aria-label="Kết quả tìm trường đại học" className="mt-2 min-w-0">
          {result.total === 0 ? (
            <div className="rounded-2xl border-2 border-[#CFDFE2] bg-white">
              <EmptyState
                icon={<LuSearchX />}
                title="Không có trường đại học khớp bộ lọc"
                description="Thử bỏ bớt điều kiện khu vực, loại trường, học phí hoặc kiểm tra lại tên/mã trường tìm kiếm."
              >
                <Link href="/truong" className={buttonClass({ variant: "outline", size: "sm" })}>
                  Xoá bộ lọc
                </Link>
              </EmptyState>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                {result.items.map((school) => (
                  <SchoolCard key={school.id} school={school} summary={result.summaries[school.id]} />
                ))}
              </div>
              <div className="mt-8">
                <Pagination page={result.page} pageCount={result.pageCount} hrefFor={(p) => href({ page: p })} />
              </div>
            </>
          )}
        </section>

        <SchoolSeoArticle
          description="Giải đáp nhanh về bộ lọc tìm trường theo mã trường, nguồn dữ liệu tuyển sinh và cách so sánh nhiều trường."
          faqs={seo.faqs}
          showQuickLinks={false}
        />

        <SchoolCompareFloatingBar schools={allSchools} />

        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(seo.jsonLd).replace(/</g, "\\u003c") }}
        />
      </div>
    </div>
  );
}
