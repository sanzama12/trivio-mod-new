import type { ReactNode } from "react";
import type { PremiumIcon } from "./icons";
import { cn } from "@/lib/cn";

export type MedallionTone =
  | "emerald"
  | "forest"
  | "lime"
  | "teal"
  | "amber"
  | "rose"
  | "violet"
  | "sky"
  | "slate"
  | "dark";

export type MedallionSize = "xs" | "sm" | "md" | "lg" | "xl";

const TONE_CLASSES: Record<MedallionTone, string> = {
  emerald:
    "border-[#93CEFF]/90 bg-gradient-to-br from-[#F2F9FF] via-[#E0F0FF] to-[#C7E3FF] text-[#0B5ED7] shadow-[inset_0_1px_0_rgba(255,255,255,0.95),0_4px_12px_-2px_rgba(29,155,240,0.18)]",
  forest:
    "border-[#B4CCF0]/90 bg-gradient-to-br from-[#F4F8FF] via-[#E3EDFC] to-[#CCDDF7] text-[#061B42] shadow-[inset_0_1px_0_rgba(255,255,255,0.95),0_4px_12px_-2px_rgba(6,27,66,0.16)]",
  lime:
    "border-[#FDE047]/95 bg-gradient-to-br from-[#FFFDF0] via-[#FEF9C3] to-[#FEF08A] text-[#061B42] shadow-[inset_0_1px_0_rgba(255,255,255,0.95),0_4px_12px_-2px_rgba(234,179,8,0.22)]",
  teal:
    "border-sky-200/90 bg-gradient-to-br from-sky-50 via-sky-100/80 to-cyan-100/90 text-sky-800 shadow-[inset_0_1px_0_rgba(255,255,255,0.95),0_4px_12px_-2px_rgba(14,165,233,0.16)]",
  amber:
    "border-amber-300/95 bg-gradient-to-br from-[#FFFDF2] via-[#FEF3C7] to-[#FDE68A] text-[#92400E] shadow-[inset_0_1px_0_rgba(255,255,255,0.95),0_4px_12px_-2px_rgba(217,119,6,0.16)]",
  rose:
    "border-rose-200/90 bg-gradient-to-br from-rose-50 via-rose-100/80 to-pink-100/85 text-rose-700 shadow-[inset_0_1px_0_rgba(255,255,255,0.95),0_4px_12px_-2px_rgba(225,29,72,0.15)]",
  violet:
    "border-indigo-200/90 bg-gradient-to-br from-indigo-50 via-indigo-100/80 to-blue-100/85 text-indigo-800 shadow-[inset_0_1px_0_rgba(255,255,255,0.95),0_4px_12px_-2px_rgba(79,70,229,0.15)]",
  sky:
    "border-sky-200/90 bg-gradient-to-br from-sky-50 via-sky-100/80 to-blue-100/85 text-sky-800 shadow-[inset_0_1px_0_rgba(255,255,255,0.95),0_4px_12px_-2px_rgba(2,132,199,0.15)]",
  slate:
    "border-slate-200/95 bg-gradient-to-br from-white via-slate-50 to-slate-200/75 text-slate-700 shadow-[inset_0_1px_0_rgba(255,255,255,0.95),0_4px_10px_-2px_rgba(15,23,42,0.10)]",
  dark:
    "border-[#1D9BF0]/45 bg-gradient-to-br from-[#0D3B7A] via-[#082654] to-[#051636] text-[#FFE600] shadow-[inset_0_1px_0_rgba(255,255,255,0.18),0_6px_16px_-2px_rgba(6,27,66,0.38)]",
};

const SIZE_CLASSES: Record<MedallionSize, { box: string; glyph: string }> = {
  xs: { box: "size-7 rounded-lg", glyph: "size-3.5" },
  sm: { box: "size-8 rounded-xl", glyph: "size-4" },
  md: { box: "size-10 rounded-xl", glyph: "size-5" },
  lg: { box: "size-12 rounded-2xl", glyph: "size-6" },
  xl: { box: "size-16 rounded-2xl", glyph: "size-8" },
};

export interface IconMedallionProps {
  icon?: PremiumIcon;
  children?: ReactNode;
  tone?: MedallionTone;
  size?: MedallionSize;
  interactive?: boolean;
  className?: string;
  iconClassName?: string;
}

export function IconMedallion({
  icon: Icon,
  children,
  tone = "forest",
  size = "md",
  interactive = true,
  className,
  iconClassName,
}: IconMedallionProps) {
  const sz = SIZE_CLASSES[size];
  return (
    <span
      aria-hidden="true"
      className={cn(
        "relative inline-flex shrink-0 items-center justify-center overflow-hidden border select-none",
        TONE_CLASSES[tone],
        sz.box,
        interactive && "transition-transform duration-200 group-hover:scale-[1.05]",
        className,
      )}
    >
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-1/2 bg-gradient-to-b from-white/45 to-transparent"
      />
      {Icon ? (
        <Icon
          aria-hidden
          className={cn("relative z-10 drop-shadow-[0_1px_1px_rgba(0,0,0,0.06)]", sz.glyph, iconClassName)}
        />
      ) : (
        <span className={cn("relative z-10 flex items-center justify-center [&>svg]:drop-shadow-[0_1px_1px_rgba(0,0,0,0.06)]", iconClassName)}>
          {children}
        </span>
      )}
    </span>
  );
}
