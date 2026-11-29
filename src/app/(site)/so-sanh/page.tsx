import type { Metadata } from "next";
import Image from "next/image";
import { Breadcrumb } from "@/components/ui/misc";
import { catalogService } from "@/services";
import { CompareTabsClient } from "@/components/compare/compare-tabs-client";

export const metadata: Metadata = {
  title: "So sánh trường đại học & chương trình đào tạo",
  description:
    "So sánh trực quan từ 2 đến 4 trường đại học hoặc chương trình đào tạo theo học phí, địa điểm, phương thức tuyển sinh và biểu đồ điểm chuẩn qua các năm.",
};

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export default async function ComparePage({ searchParams }: Props) {
  const sp = await searchParams;
  const tab = typeof sp.tab === "string" && sp.tab === "truong" ? "truong" : "chuong-trinh";
  const schools = await catalogService.listSchools();

  return (
    <div className="min-h-screen bg-paper-50 pb-20">
      <div className="container-page min-w-0 py-6 md:py-10">
        <Breadcrumb
          items={[
            { label: "Trang chủ", href: "/" },
            { label: tab === "truong" ? "So sánh trường" : "So sánh ngành" },
          ]}
        />

        {/* Hero banner đồng bộ hệ thống */}
        <section className="relative isolate mt-4 overflow-hidden rounded-3xl bg-[#073A3B]">
          <Image
            src="https://images.unsplash.com/photo-1523240795612-9a054b0db644?auto=format&fit=crop&w=2000&q=75"
            alt="Sinh viên trao đổi thông tin chọn trường"
            fill
            sizes="(max-width: 1024px) 100vw, 1280px"
            className="object-cover opacity-50"
            priority
          />
          <span aria-hidden className="absolute inset-0 bg-gradient-to-r from-[#073A3B]/90 via-[#073A3B]/65 to-[#0F4F50]/35" />
          <div className="relative px-5 py-8 sm:px-8 sm:py-10">
            <p className="inline-flex rounded-lg bg-[#96D962] px-3 py-1 text-xs font-black tracking-wide text-[#073A3B] uppercase">
              {tab === "truong" ? "SO SÁNH TRƯỜNG" : "SO SÁNH NGÀNH"}
            </p>
            <h1 className="mt-4 max-w-3xl text-3xl leading-tight font-black tracking-tight text-white md:text-5xl">
              {tab === "truong" ? "So sánh trường đại học" : "So sánh ngành & chương trình"}
            </h1>
            <p className="mt-3 max-w-2xl text-sm leading-relaxed text-[#E9F3F4] md:text-base">
              {tab === "truong"
                ? "Đối chiếu tổng quan cơ sở đào tạo, học phí, vị trí và thế mạnh của từng trường."
                : "Đối chiếu học phí, tổ hợp, phương thức xét tuyển và điểm chuẩn từng chương trình."}
            </p>
          </div>
        </section>

        <div className="mt-8">
          <CompareTabsClient schools={schools} initialTab={tab} />
        </div>
      </div>
    </div>
  );
}
