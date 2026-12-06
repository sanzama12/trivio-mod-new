"use client";

import { useState } from "react";
import Link from "next/link";
import { LuArrowRight, LuCompass, LuShieldCheck, LuSparkles, LuTarget } from "react-icons/lu";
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
    label: "An toàn · Quỹ đạo Vững",
    rule: "Chênh ≥ +1.0 điểm",
    barWidth: "86%",
    icon: LuShieldCheck,
    dotClass: "bg-[#57D061] shadow-[0_0_10px_#57D061]",
    barClass: "bg-gradient-to-r from-[#287E29] via-[#57D061] to-[#96D962]",
    badgeClass: "border-[#57D061]/40 bg-[#57D061]/15 text-[#BEF264]",
    activeCardClass: "border-[#96D962]/70 bg-[#0A2D33]/95 shadow-[0_14px_34px_rgba(87,208,97,0.18)]",
    detail:
      "Điểm của bạn cao hơn điểm chuẩn từ 1.0 điểm trở lên (thang 30). Đây là bến đỗ dự phòng vững chắc ở nhóm sau của danh sách nguyện vọng.",
  },
  {
    id: "vua-suc",
    label: "Vừa sức · Tâm Quỹ đạo",
    rule: "-0.5 đến < +1.0 điểm",
    barWidth: "58%",
    icon: LuTarget,
    dotClass: "bg-[#38BDF8] shadow-[0_0_10px_#38BDF8]",
    barClass: "bg-gradient-to-r from-[#0284C7] via-[#38BDF8] to-[#7DD3FC]",
    badgeClass: "border-[#38BDF8]/40 bg-[#38BDF8]/15 text-[#BAE6FD]",
    activeCardClass: "border-[#38BDF8]/70 bg-[#082436]/95 shadow-[0_14px_34px_rgba(56,189,248,0.18)]",
    detail:
      "Nằm sát vùng điểm chuẩn năm gần nhất. Đây là nhóm nguyện vọng mục tiêu cốt lõi để tối ưu hóa cơ hội trúng tuyển đúng ngành yêu thích.",
  },
  {
    id: "thu-suc",
    label: "Thử sức · Bứt tốc Vũ trụ",
    rule: "Thấp hơn > 0.5 điểm",
    barWidth: "32%",
    icon: LuSparkles,
    dotClass: "bg-[#F5C451] shadow-[0_0_10px_#F5C451]",
    barClass: "bg-gradient-to-r from-[#D97706] via-[#F5C451] to-[#FDE68A]",
    badgeClass: "border-[#F5C451]/40 bg-[#F5C451]/15 text-[#FDE68A]",
    activeCardClass: "border-[#F5C451]/70 bg-[#261D0D]/90 shadow-[0_14px_34px_rgba(245,196,81,0.16)]",
    detail:
      "Ngành mơ ước có ngưỡng điểm nhỉnh hơn mức hiện tại. Hãy đặt ở các thứ tự đầu tiên (NV1–NV2) vì thuật toán xét tuyển lọc từ trên xuống.",
  },
];

export function MethodShowcase() {
  const [selected, setSelected] = useState<TierId>("an-toan");
  const current = TIERS.find((t) => t.id === selected) ?? TIERS[0];

  return (
    <div className="relative overflow-hidden rounded-[26px] border border-white/10 bg-[#061D24]/85 p-6 text-slate-100 shadow-[0_28px_64px_rgba(0,0,0,0.45)] backdrop-blur-xl sm:p-8">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-24 -right-20 h-60 w-60 rounded-full bg-[#57D061]/15 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-20 -left-16 h-52 w-52 rounded-full bg-[#38BDF8]/12 blur-3xl"
      />

      <div className="relative flex flex-wrap items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 rounded-full border border-[#96D962]/35 bg-[#57D061]/12 px-3 py-1 text-[10.5px] font-extrabold tracking-[0.14em] text-[#BEF264] uppercase">
          <LuCompass className="size-3.5" aria-hidden />
          Buồng lái Đối chiếu Điểm
        </span>
        <span className="rounded-full border border-white/12 bg-white/5 px-2.5 py-0.5 text-[11px] font-semibold text-slate-300 tabular-nums">
          Quy tắc 3 tầng · Thang 30
        </span>
      </div>

      <h3 className="relative mt-4 text-2xl font-extrabold tracking-tight text-white sm:text-[27px] sm:leading-[1.26]">
        Ba tầng định tuyến cho danh sách nguyện vọng.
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
                "group w-full cursor-pointer rounded-2xl border px-4 py-3.5 text-left transition-all duration-200 focus-visible:ring-2 focus-visible:ring-[#96D962] focus-visible:outline-none",
                active
                  ? tier.activeCardClass
                  : "border-white/10 bg-[#041319]/80 hover:border-white/25 hover:bg-[#08212A]",
              )}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-2.5">
                  <span className={cn("size-2.5 shrink-0 rounded-full", tier.dotClass)} aria-hidden />
                  <Icon className="size-4 text-[#96D962]" aria-hidden />
                  <strong className="text-sm font-extrabold text-white">{tier.label}</strong>
                </span>
                <span className={cn("rounded-full border px-2.5 py-0.5 text-[11px] font-bold tabular-nums", tier.badgeClass)}>
                  {tier.rule}
                </span>
              </div>

              <div className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-slate-800/90">
                <div
                  className={cn("h-full rounded-full transition-all duration-500", tier.barClass)}
                  style={{ width: tier.barWidth }}
                />
              </div>
            </button>
          );
        })}
      </div>

      <div className="relative mt-4 rounded-2xl border border-white/10 bg-[#031016]/85 px-4 py-3.5">
        <p className="text-xs leading-relaxed text-slate-300 sm:text-[13px]">{current.detail}</p>
        <div className="mt-2.5 flex items-center justify-between gap-3 border-t border-white/10 pt-2.5 text-xs">
          <span className="font-medium text-slate-400">Chạm từng tầng quỹ đạo để xem chiến lược</span>
          <Link
            href="/chuong-trinh"
            className="inline-flex items-center gap-1 font-bold text-[#96D962] transition-colors hover:text-[#FDE68A] hover:underline"
          >
            Tra cứu điểm chuẩn <LuArrowRight className="size-3.5" aria-hidden />
          </Link>
        </div>
      </div>
    </div>
  );
}
