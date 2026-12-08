import { getUiVersion } from "@/lib/ui-version.server";
import ClassicPageView from "@/classic/app/(site)/chuong-trinh/(tim-kiem)/page";
import type { Metadata } from "next";
import Link from "next/link";
import { UsageBeacon } from "@/components/layout/usage-beacon";
import { LuSearch, LuSearchX } from "@/components/ui/icons";
import { catalogService, hasActiveFilters, parseProgramFilters, programService, serializeProgramFilters } from "@/services";
import { cn } from "@/lib/cn";
import { Breadcrumb, EmptyState, Pagination } from "@/components/ui/misc";
import { buttonClass } from "@/components/ui/button";
import { FilterPanel } from "@/components/search/filter-panel";
import { ProgramCard } from "@/components/program/program-card";
import { OpenCompareButton } from "@/components/program/program-actions";
import { SchoolSeoArticle } from "@/components/school/school-seo-article";
import { buildProgramsDirectorySeo, serializeJsonLd } from "@/lib/site-seo";

export const metadata: Metadata = {
  title: "Tra cứu chương trình đào tạo đại học — Điểm chuẩn, tổ hợp & học phí",
  description:
    "Tìm kiếm và lọc chương trình đào tạo đại học toàn quốc theo điểm chuẩn THPT, học bạ, mã xét tuyển, tổ hợp môn, hệ đào tạo, khu vực và mức học phí trên Trovio.",
  keywords: [
    "chương trình đào tạo đại học",
    "tra cứu điểm chuẩn theo tổ hợp",
    "lọc trường theo điểm thi THPT",
    "học phí chương trình chất lượng cao",
    "mã xét tuyển đại học",
  ],
  alternates: { canonical: "/chuong-trinh" },
  openGraph: {
    title: "Tra cứu chương trình đào tạo đại học — Điểm chuẩn & học phí | Trovio",
    description:
      "Lọc nhanh hàng nghìn chương trình tuyển sinh đại học theo điểm chuẩn, tổ hợp môn, khu vực và khung học phí.",
    url: "/chuong-trinh",
    type: "website",
  },
};

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export default async function SearchPage(props: Props) {
  if ((await getUiVersion()) === "classic") return <ClassicPageView {...props} />;
  const { searchParams } = props;
  const filters = parseProgramFilters(await searchParams);
  const [result, combos, subjects, groups] = await Promise.all([
    programService.search(filters),
    catalogService.getCombos(),
    catalogService.getSubjects(),
    catalogService.getGroups(),
  ]);
  const href = (patch: Partial<typeof filters>) => `/chuong-trinh${serializeProgramFilters({ ...filters, ...patch })}`;
  const filtered = hasActiveFilters(filters);

  const seo = buildProgramsDirectorySeo(result.total);

  return (
    <div className="bg-paper-50">
      <UsageBeacon key={filters.q ?? ""} kind="search" active={!!filters.q} />
    <div className="container-page min-w-0 py-6 md:py-10">
      <Breadcrumb items={[{ label: "Trang chủ", href: "/" }, { label: "Tìm chương trình" }]} />
      <section className="relative isolate mt-4 overflow-hidden rounded-[26px] border-[2.5px] border-[#041E42] bg-[#28A0FA] shadow-[6px_6px_0_#041E42]">
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
          <svg viewBox="0 0 1440 260" preserveAspectRatio="none" className="absolute inset-0 h-full w-full">
            <path d="M 1020 0 L 1440 0 L 1440 155 C 1285 155 1170 205 1035 260 L 720 260 Z" fill="#FFFFFF" />
            <line x1="680" y1="0" x2="1440" y2="205" stroke="#041E42" strokeWidth="3.5" />
            <line x1="1175" y1="133" x2="1175" y2="155" stroke="#041E42" strokeWidth="3" />
            <rect x="1152" y="155" width="46" height="30" rx="9" fill="#FFF000" stroke="#041E42" strokeWidth="2.5" />
            <rect x="1158" y="160" width="34" height="14" rx="4" fill="#28A0FA" stroke="#041E42" strokeWidth="1.5" />
          </svg>
        </div>
        <div className="relative z-10 px-5 py-7 sm:px-8 sm:py-9">
          <p className="inline-flex items-center gap-2 rounded-full border-[1.5px] border-[#041E42] bg-[#FFF000] px-3.5 py-1 font-display text-xs font-black tracking-[0.1em] text-[#041E42] uppercase shadow-[2px_2px_0_#041E42]">Sổ tuyển sinh</p>
          <h1 className="mt-3.5 max-w-3xl font-display text-4xl leading-[0.96] font-black tracking-[-0.02em] text-white uppercase md:text-[54px]">
            <span className="text-[#FFF000]">Chương trình</span> đào tạo
          </h1>
          <p className="mt-2.5 max-w-xl text-sm font-semibold leading-relaxed text-white md:text-base">Lọc theo điểm, tổ hợp, học phí và khu vực. Kết quả theo hồ sơ chỉ mang tính tham khảo.</p>
        </div>
      </section>
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <p className="max-w-2xl text-sm break-words text-slate-600">
          Tìm thấy <strong className="text-[#061B42]">{result.total}</strong> {filtered ? "chương trình khớp bộ lọc" : "chương trình đào tạo"}
        </p>
        <OpenCompareButton />
      </div>
      <div className="mt-5 min-w-0">
        <form action="/chuong-trinh" role="search" className="mx-auto flex w-full min-w-0 max-w-xl flex-col gap-2 rounded-2xl border border-[#CFE0F5] bg-white p-2 shadow-xs transition-all focus-within:border-[#1D9BF0] focus-within:ring-4 focus-within:ring-[#1D9BF0]/15 sm:flex-row sm:items-center">
          {Object.entries({ ...filters, q: undefined, page: undefined }).map(([k, v]) =>
            v == null || (Array.isArray(v) && v.length === 0) ? null : <input key={k} type="hidden" name={k} value={Array.isArray(v) ? v.join(",") : String(v)} />,
          )}
          <div className="flex min-w-0 flex-1 items-center gap-1">
            <LuSearch className="ml-2.5 size-4 shrink-0 text-[#0A3D82]" aria-hidden />
            <label htmlFor="s-q" className="sr-only">
              Từ khoá
            </label>
            <input id="s-q" name="q" defaultValue={filters.q} placeholder="Tên trường, ngành, mã xét tuyển…" className="h-9 min-w-0 flex-1 bg-transparent text-sm text-[#061B42] placeholder:text-slate-400 focus:outline-none" />
          </div>
          <button className={cn(buttonClass({ size: "sm" }), "w-full sm:w-auto")}>Tìm chương trình</button>
        </form>
      </div>

      <div className="mt-8 grid min-w-0 gap-8 lg:grid-cols-[minmax(0,1fr)_300px] lg:items-start">
        <div className="min-w-0 lg:order-2 lg:sticky lg:top-24">
          <FilterPanel filters={filters} combos={combos} subjects={subjects} groups={groups} />
        </div>

        <section aria-label="Kết quả tìm kiếm" className="min-w-0 lg:order-1">
          {result.total === 0 ? (
            <div className="rounded-[20px] border border-[#CFE0F5] bg-white shadow-xs">
              <EmptyState
                icon={<LuSearchX />}
                title="Không có chương trình khớp bộ lọc"
                description="Thử bỏ bớt điều kiện hoặc kiểm tra lại điểm và tổ hợp."
              >
                {result.suggestions.map((s) => (
                  <Link key={s.label} href={href({ ...s.patch, page: undefined })} className={buttonClass({ variant: "secondary", size: "sm" })}>
                    {s.label} · {s.count} kết quả
                  </Link>
                ))}
                <Link href="/chuong-trinh" className={buttonClass({ variant: "outline", size: "sm" })}>
                  Xoá bộ lọc
                </Link>
              </EmptyState>
            </div>
          ) : (
            <>
              <div className="space-y-4">
                {result.items.map((v) => (
                  <ProgramCard key={v.program.id} view={v} />
                ))}
              </div>
              <div className="mt-8">
                <Pagination page={result.page} pageCount={result.pageCount} hrefFor={(p) => href({ page: p })} />
              </div>
            </>
          )}
        </section>
      </div>

      <SchoolSeoArticle
        description="Giải đáp nhanh về cách lọc chương trình đào tạo theo hệ đào tạo, điểm chuẩn, tổ hợp môn và mức học phí."
        faqs={seo.faqs}
        showQuickLinks
      />

      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(seo.jsonLd) }}
      />
    </div>
    </div>
  );
}
