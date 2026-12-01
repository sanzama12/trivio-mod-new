import type { Metadata } from "next";
import { Breadcrumb } from "@/components/ui/misc";
import { catalogService } from "@/services";
import { CompareTabsClient, type CompareTab } from "@/components/compare/compare-tabs-client";

export const metadata: Metadata = {
  title: "So sánh trường đại học, ngành học & chương trình đào tạo",
  description:
    "So sánh trực quan từ 2 đến 4 trường đại học, ngành đào tạo hoặc chương trình tuyển sinh theo điểm chuẩn, học phí, tổ hợp môn và xu hướng qua các năm.",
};

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

const TAB_COPY: Record<
  CompareTab,
  { breadcrumb: string; kicker: string; title: string; subtitle: string }
> = {
  truong: {
    breadcrumb: "So sánh trường",
    kicker: "BÀN CÂN SO SÁNH TRƯỜNG",
    title: "So sánh trường đại học",
    subtitle: "Đặt cạnh 2–4 trường để nhìn rõ chênh lệch học phí, ngành đào tạo, phương thức xét tuyển và điểm chuẩn qua các năm.",
  },
  nganh: {
    breadcrumb: "So sánh ngành",
    kicker: "BÀN CÂN SO SÁNH NGÀNH",
    title: "So sánh ngành đào tạo",
    subtitle: "Đối chiếu nhanh số trường mở ngành, ngưỡng điểm chuẩn, học phí, tổ hợp môn và mức độ phù hợp tính cách RIASEC.",
  },
  "chuong-trinh": {
    breadcrumb: "So sánh chương trình",
    kicker: "BÀN CÂN CHƯƠNG TRÌNH",
    title: "So sánh chương trình tuyển sinh",
    subtitle: "Đối chiếu chi tiết học phí, tổ hợp, phương thức xét tuyển và điểm chuẩn từng chương trình cụ thể.",
  },
};

export default async function ComparePage({ searchParams }: Props) {
  const sp = await searchParams;
  const rawTab = typeof sp.tab === "string" ? sp.tab : "";
  const tab: CompareTab =
    rawTab === "truong" ? "truong" : rawTab === "chuong-trinh" ? "chuong-trinh" : "nganh";
  const copy = TAB_COPY[tab];

  const [schools, majors, groups, combos, subjects] = await Promise.all([
    catalogService.listSchools(),
    catalogService.getMajors(),
    catalogService.getGroups(),
    catalogService.getCombos(),
    catalogService.getSubjects(),
  ]);

  return (
    <div className="min-h-screen bg-[#F5F9FA] pb-20">
      <div className="container-page min-w-0 py-5 md:py-7">
        <Breadcrumb
          items={[
            { label: "Trang chủ", href: "/" },
            { label: copy.breadcrumb },
          ]}
        />

        {/* Hero banner gọn sắc nét — đưa bàn cân so sánh lên ngay tầm nhìn */}
        <section className="relative isolate mt-3 overflow-hidden rounded-[24px] border border-[#0F4F50] bg-gradient-to-br from-[#073A3B] via-[#0B4647] to-[#073A3B] shadow-[0_14px_34px_rgba(7,58,59,0.16)]">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-24 -right-16 h-64 w-64 rounded-full bg-[#57D061]/20 blur-3xl"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 opacity-[0.06] bg-[radial-gradient(#ffffff_1px,transparent_1px)] [background-size:14px_14px]"
          />
          <div className="relative px-5 py-6 sm:px-8 sm:py-7">
            <span className="inline-flex items-center rounded-full border border-[#57D061]/40 bg-[#57D061]/15 px-3 py-1 text-[11px] font-extrabold tracking-wider text-[#96D962] uppercase">
              {copy.kicker}
            </span>
            <h1 className="mt-2.5 max-w-3xl text-2xl leading-tight font-black tracking-tight text-white sm:text-3xl lg:text-4xl">
              {copy.title}
            </h1>
            <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[#D6F5E3]/90">
              {copy.subtitle}
            </p>
          </div>
        </section>

        <div className="mt-6">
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
