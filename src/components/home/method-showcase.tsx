"use client";

import { useState } from "react";
import Link from "next/link";
import { LuArrowRight, LuCompass, LuShieldCheck, LuSparkles, LuTarget } from "@/components/ui/icons";
import { cn } from "@/lib/cn";

type TierId = "an-toan" | "vua-suc" | "thu-suc";

const TIERS: ReadonlyArray<{
  id: TierId;
  label: string;
  rule: string;
  barWidth: string;
  icon: typeof LuShieldCheck;
  dotClass: string;
  barClass: string;
  badgeClass: string;
  activeCardClass: string;
  detail: string;
}> = [
  {
    id: "an-toan",
    label: "An toàn",
    rule: "Chênh ≥ +1.0 điểm",
    barWidth: "86%",
    icon: LuShieldCheck,
    dotClass: "bg-[#57D061]",
    barClass: "bg-gradient-to-r from-[#287E29] to-[#57D061]",
    badgeClass: "border-[#C9F7CE] bg-[#E8FAE8] text-[#287E29]",
    activeCardClass: "border-[#57D061] bg-[#F7FFF0] shadow-[0_10px_24px_rgba(87,208,97,0.16)]",
    detail: "Cao hơn điểm chuẩn từ 1.0 điểm trở lên (thang 30). Phù hợp làm nhóm nguyện vọng dự phòng vững chắc ở phần sau danh sách.",
  },
  {
    id: "vua-suc",
    label: "Vừa sức",
    rule: "-0.5 đến < +1.0 điểm",
    barWidth: "58%",
    icon: LuTarget,
    dotClass: "bg-[#0F4F50]",
    barClass: "bg-gradient-to-r from-[#073A3B] to-[#0F4F50]",
    badgeClass: "border-[#CFDFE2] bg-[#F3F9FA] text-[#073A3B]",
    activeCardClass: "border-[#0F4F50] bg-[#F3F9FA] shadow-[0_10px_24px_rgba(7,58,59,0.1)]",
    detail: "Nằm sát vùng điểm chuẩn năm gần nhất. Là nhóm nguyện vọng mục tiêu cốt lõi để cân bằng cơ hội trúng tuyển.",
  },
  {
    id: "thu-suc",
    label: "Thử sức",
    rule: "Thấp hơn > 0.5 điểm",
    barWidth: "30%",
    icon: LuSparkles,
    dotClass: "bg-[#FF6531]",
    barClass: "bg-gradient-to-r from-[#FF6531] to-[#FFA07A]",
    badgeClass: "border-[#FCD9C4] bg-[#FFF4EE] text-[#C2410C]",
    activeCardClass: "border-[#FF6531] bg-[#FFF8F4] shadow-[0_10px_24px_rgba(255,101,49,0.12)]",
    detail: "Ngành mơ ước có ngưỡng điểm nhỉnh hơn mức hiện tại. Nên đặt ở các thứ tự đầu tiên vì hệ thống lọc xét từ NV1 trở xuống.",
  },
];

export function MethodShowcase() {
  const [selected, setSelected] = useState<TierId>("an-toan");
  const current = TIERS.find((t) => t.id === selected) ?? TIERS[0];

  return (
    <div className="relative overflow-hidden rounded-[24px] border border-white/80 bg-white/80 p-6 shadow-[0_20px_50px_rgba(7,58,59,0.09)] ring-1 ring-[#CFDFE2]/80 backdrop-blur-md sm:p-8">
      {/* Subtle architectural aura */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-20 -right-20 h-56 w-56 rounded-full bg-[#96D962]/20 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-16 -left-16 h-44 w-44 rounded-full bg-[#0F4F50]/8 blur-2xl"
      />

      <div className="relative flex flex-wrap items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 rounded-full border border-[#C9F7CE] bg-[#E8FAE8] px-3 py-1 text-[10.5px] font-extrabold tracking-[0.14em] text-[#287E29] uppercase">
          <LuCompass className="size-3.5" aria-hidden />
          Đối chiếu điểm
        </span>
        <span className="rounded-full border border-[#CFDFE2] bg-white px-2.5 py-0.5 text-[11px] font-semibold text-[#4A6B6E]">
          Quy tắc 3 tầng · Thang 30
        </span>
      </div>

      <h3 className="relative mt-4 text-2xl font-extrabold tracking-tight text-[#073A3B] sm:text-[27px] sm:leading-[1.28]">
        Ba mức tham khảo cho nguyện vọng.
      </h3>

      <div className="relative mt-5 space-y-2.5" role="tablist" aria-label="Xem quy tắc từng mức tham khảo">
        {TIERS.map((tier) => {
          const Icon = tier.icon;
          const active = tier.id === selected;
          return (
            <button
              key={tier.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setSelected(tier.id)}
              onMouseEnter={() => setSelected(tier.id)}
              className={cn(
                "group w-full cursor-pointer rounded-2xl border px-4 py-3.5 text-left transition-all duration-200",
                active
                  ? tier.activeCardClass
                  : "border-[#CFDFE2] bg-white/95 hover:border-[#9CC3C7] hover:bg-white",
              )}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-2.5">
                  <span className={cn("size-2.5 shrink-0 rounded-full", tier.dotClass)} aria-hidden />
                  <Icon className="size-4 text-[#0F4F50]" aria-hidden />
                  <strong className="text-sm font-extrabold text-[#073A3B]">{tier.label}</strong>
                </span>
                <span className={cn("rounded-full border px-2.5 py-0.5 text-[11px] font-bold tabular-nums", tier.badgeClass)}>
                  {tier.rule}
                </span>
              </div>

              <div className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-[#E8F1F2]">
                <div
                  className={cn("h-full rounded-full transition-all duration-500", tier.barClass)}
                  style={{ width: tier.barWidth }}
                />
              </div>
            </button>
          );
        })}
      </div>

      <div className="relative mt-4 rounded-2xl border border-[#CFDFE2] bg-white/90 px-4 py-3.5">
        <p className="text-xs leading-relaxed text-[#365659] sm:text-[13px]">{current.detail}</p>
        <div className="mt-2.5 flex items-center justify-between gap-3 border-t border-[#E8F1F2] pt-2.5 text-xs">
          <span className="font-medium text-[#5B787A]">Bấm từng mức để xem gợi ý</span>
          <Link
            href="/chuong-trinh"
            className="inline-flex items-center gap-1 font-bold text-[#287E29] transition-colors hover:text-[#073A3B] hover:underline"
          >
            Tra cứu điểm chuẩn <LuArrowRight className="size-3.5" aria-hidden />
          </Link>
        </div>
      </div>
    </div>
  );
}
