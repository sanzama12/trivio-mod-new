import type { Metadata } from "next";
import Link from "next/link";
import { LuSearchX, LuX } from "react-icons/lu";
import { catalogService, hasActiveFilters, parseProgramFilters, programService, serializeProgramFilters } from "@/services";
import { REGION_LABELS, SCHOOL_TYPE_LABELS, TUITION_RANGES } from "@/services/program.filters";
import { Breadcrumb, EmptyState, Pagination } from "@/components/ui/misc";
import { buttonClass } from "@/components/ui/button";
import { MajorCard } from "@/components/catalog/major-card";
import { MajorHeroBanner } from "@/components/catalog/major-hero-banner";
import { MajorCompareBar, OpenMajorCompareButton } from "@/components/catalog/major-compare-actions";
import { SchoolSeoArticle } from "@/components/school/school-seo-article";
import { UsageBeacon } from "@/components/layout/usage-beacon";
import { PersonalizedSuggestions } from "@/components/search/personalized-suggestions";

export const metadata: Metadata = {
  title: "Tìm ngành học đại học — Mã ngành, tổ hợp môn & trường đào tạo",
  description:
    "Tra cứu danh mục ngành đào tạo đại học tại Việt Nam theo tên ngành, mã ngành 7 chữ số, nhóm ngành, tổ hợp xét tuyển, khu vực và học phí trên Trovio.",
  keywords: [
    "tìm ngành học",
    "tra cứu mã ngành đại học",
    "ngành học và tổ hợp môn",
    "chọn ngành đại học",
    "hướng nghiệp Trovio",
  ],
  alternates: { canonical: "/nganh" },
  openGraph: {
    title: "Tìm ngành học đại học — Trovio",
    description:
      "Tra cứu tên ngành, mã ngành, nhóm ngành, số trường đào tạo và học phí để chọn đúng hướng đi phù hợp.",
    url: "/nganh",
    type: "website",
  },
};

const PAGE_SIZE = 16;

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export default async function MajorsPage({ searchParams }: Props) {
  const sp = await searchParams;
  const filters = parseProgramFilters({
    ...sp,
    groups: sp.groups ?? sp.group,
    regions: sp.regions ?? sp.region,
    combos: sp.combos ?? sp.combo,
    types: sp.types ?? sp.type,
  });

  const [items, allMajors, combos, subjects, groupDefs] = await Promise.all([
    programService.searchMajors(filters),
    catalogService.getMajors(),
    catalogService.getCombos(),
    catalogService.getSubjects(),
    catalogService.getGroups(),
  ]);

  const subjectMap = new Map(subjects.map((s) => [s.id, s.name]));
  const comboLabel = (code: string) => {
    const combo = combos.find((c) => c.code === code);
    if (!combo) return `Tổ hợp ${code}`;
    return `Tổ hợp ${combo.code} (${combo.subjects.map((id) => subjectMap.get(id) ?? id).join(" · ")})`;
  };

  const pageCount = Math.max(1, Math.ceil(items.length / PAGE_SIZE));
  const page = Math.min(Math.max(1, filters.page ?? 1), pageCount);
  const start = (page - 1) * PAGE_SIZE;
  const pageItems = items.slice(start, start + PAGE_SIZE);
  const href = (patch: Partial<typeof filters>) => `/nganh${serializeProgramFilters({ ...filters, ...patch, page: patch.page ?? undefined })}`;
  const filtered = hasActiveFilters(filters);

  const activeChips: { key: string; label: string; removeHref: string }[] = [
    ...(filters.q ? [{ key: `q:${filters.q}`, label: `Từ khoá: “${filters.q}”`, removeHref: href({ q: undefined }) }] : []),
    ...(filters.groups ?? []).map((id) => ({
      key: `g:${id}`,
      label: `Nhóm ngành: ${groupDefs.find((g) => g.id === id)?.name ?? id}`,
      removeHref: href({ groups: filters.groups?.filter((x) => x !== id) }),
    })),
    ...(filters.combos ?? []).map((code) => ({
      key: `c:${code}`,
      label: comboLabel(code),
      removeHref: href({ combos: filters.combos?.filter((x) => x !== code) }),
    })),
    ...(filters.regions ?? []).map((r) => ({
      key: `r:${r}`,
      label: `Khu vực: ${REGION_LABELS[r]}`,
      removeHref: href({ regions: filters.regions?.filter((x) => x !== r) }),
    })),
    ...(filters.types ?? []).map((t) => ({
      key: `t:${t}`,
      label: `Loại trường: ${SCHOOL_TYPE_LABELS[t]}`,
      removeHref: href({ types: filters.types?.filter((x) => x !== t) }),
    })),
    ...(filters.tuition
      ? [
          {
            key: `tuition:${filters.tuition}`,
            label: `Học phí: ${TUITION_RANGES[filters.tuition].label}`,
            removeHref: href({ tuition: undefined }),
          },
        ]
      : []),
  ];

  const seoSections = [
    {
      id: "cach-tra-cuu-nganh-hoc",
      heading: "Cách tra cứu ngành học và mã ngành đại học hiệu quả",
      paragraphs: [
        "Trên hệ thống tìm ngành của Trovio, bạn có thể nhập trực tiếp tên ngành (ví dụ: Công nghệ thông tin, Marketing, Y khoa) hoặc mã ngành theo quy định của Bộ GD&ĐT để thu hẹp danh mục nhanh chóng.",
        "Bộ lọc nhanh ngay trên thanh tìm kiếm hỗ trợ kết hợp đồng thời Nhóm ngành, Khu vực trường đào tạo, Tổ hợp xét tuyển (A00, A01, D01, B00…) và mức Học phí tham khảo theo năm.",
      ],
    },
    {
      id: "chon-nganh-hay-chon-truong",
      heading: "Nên chọn ngành trước hay chọn trường trước?",
      paragraphs: [
        "Nếu bạn đã có định hướng nghề nghiệp rõ ràng (hoặc vừa hoàn thành trắc nghiệm sở thích Holland RIASEC), việc tìm ngành trước sẽ giúp bạn nhìn thấy toàn cảnh các trường đang đào tạo cùng một ngành, từ đó so sánh điểm chuẩn, học phí và chương trình đào tạo khách quan hơn.",
        "Ngược lại, nếu bạn ưu tiên vị trí địa lý hoặc môi trường học tập của một trường cụ thể, bạn có thể chuyển sang mục Tìm trường hoặc Đối chiếu chương trình để cân bằng cả hai tiêu chí.",
      ],
    },
  ];

  const seoFaqs = [
    {
      question: "Mã ngành 7 chữ số trên Trovio có ý nghĩa gì?",
      answer:
        "Mã ngành 7 chữ số tuân theo danh mục giáo dục đào tạo cấp IV của Bộ GD&ĐT, giúp phân biệt chính xác các ngành học gần tên nhau khi tra cứu điểm chuẩn và đăng ký nguyện vọng.",
    },
    {
      question: "Làm sao biết ngành này có những trường nào đào tạo?",
      answer:
        "Mỗi thẻ ngành hiển thị sẵn số trường và số chương trình đang mở tuyển sinh. Bạn có thể bấm nút 'Tìm trường' trên thẻ hoặc vào 'Xem chi tiết' để xem danh sách đầy đủ các trường kèm điểm chuẩn từng năm.",
    },
    {
      question: "Nếu chưa biết mình hợp ngành nào thì làm sao?",
      answer:
        "Bạn có thể làm bài trắc nghiệm sở thích Holland RIASEC (60 câu miễn phí) trên Trovio để nhận gợi ý nhóm ngành phù hợp với tính cách và năng lực học tập.",
    },
  ];

  const jsonLd = [
    {
      "@context": "https://schema.org",
      "@type": "CollectionPage",
      name: "Tìm ngành học đại học — Trovio",
      description: "Danh mục tra cứu ngành đào tạo đại học theo mã ngành, nhóm ngành, tổ hợp môn và học phí.",
      url: "https://trovio.vn/nganh",
    },
    {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Trang chủ", item: "https://trovio.vn/" },
        { "@type": "ListItem", position: 2, name: "Tìm ngành", item: "https://trovio.vn/nganh" },
      ],
    },
    {
      "@context": "https://schema.org",
      "@type": "FAQPage",
      mainEntity: seoFaqs.map((faq) => ({
        "@type": "Question",
        name: faq.question,
        acceptedAnswer: { "@type": "Answer", text: faq.answer },
      })),
    },
  ];

  return (
    <div className="bg-paper-50">
      <UsageBeacon key={filters.q ?? ""} kind="search" active={!!filters.q} />
      <div className="mx-auto max-w-[1440px] min-w-0 px-4 py-4 sm:px-6 md:py-5 lg:px-8">
        <Breadcrumb items={[{ label: "Trang chủ", href: "/" }, { label: "Tìm ngành" }]} />
        <MajorHeroBanner
          filters={filters}
          groups={groupDefs}
          combos={combos}
          subjects={subjects}
          majors={allMajors}
          totalMajors={items.length}
        />
        <PersonalizedSuggestions query={filters.q} />

        {filtered && activeChips.length > 0 && (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-2.5 rounded-2xl border border-[#CFDFE2] bg-white px-4 py-2.5 shadow-2xs">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-extrabold tracking-wide text-[#073A3B] uppercase">Đang lọc:</span>
              {activeChips.map((chip) => (
                <Link
                  key={chip.key}
                  href={chip.removeHref}
                  className="inline-flex items-center gap-1.5 rounded-full border border-[#C9F7CE] bg-[#E8FAE8] px-3 py-1 text-xs font-bold text-[#073A3B] transition-colors hover:bg-[#d5f5d6]"
                >
                  <span>{chip.label}</span>
                  <LuX className="size-3.5 text-[#287E29]" aria-hidden />
                </Link>
              ))}
            </div>
            <Link href="/nganh" className="text-xs font-bold text-rose-600 hover:underline">
              Xoá tất cả bộ lọc
            </Link>
          </div>
        )}

        <div className="mt-3 flex items-center justify-end gap-3">
          <OpenMajorCompareButton />
        </div>

        <section aria-label="Kết quả tìm ngành" className="mt-2 min-w-0">
          {items.length === 0 ? (
            <div className="rounded-2xl border-2 border-[#CFDFE2] bg-white">
              <EmptyState
                icon={<LuSearchX />}
                title="Không có ngành khớp bộ lọc"
                description="Thử bỏ bớt điều kiện tổ hợp, khu vực hoặc kiểm tra lại tên/mã ngành tìm kiếm."
              >
                <Link href="/nganh" className={buttonClass({ variant: "outline", size: "sm" })}>
                  Xoá bộ lọc
                </Link>
                <Link href="/truong" className={buttonClass({ variant: "ghost", size: "sm" })}>
                  Tìm theo trường
                </Link>
              </EmptyState>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                {pageItems.map((item) => (
                  <MajorCard key={item.major.id} item={item} />
                ))}
              </div>
              {pageCount > 1 && (
                <div className="mt-8">
                  <Pagination page={page} pageCount={pageCount} hrefFor={(p) => href({ page: p })} />
                </div>
              )}
            </>
          )}
        </section>

        <SchoolSeoArticle
          kicker="CẨM NANG TÌM NGÀNH"
          title="Giới thiệu & Hướng dẫn tra cứu ngành đào tạo chuẩn xác"
          sections={seoSections}
          faqs={seoFaqs}
          showQuickLinks
        />

        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }}
        />
      </div>
      <MajorCompareBar majors={allMajors} />
    </div>
  );
}
