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
    "border-[#A6EAB0]/90 bg-gradient-to-br from-[#F4FFF5] via-[#E4FCE7] to-[#CCF6D2] text-[#146C2E] shadow-[inset_0_1px_0_rgba(255,255,255,0.95),0_4px_12px_-2px_rgba(40,126,41,0.16)]",
  forest:
    "border-[#9ED2CE]/85 bg-gradient-to-br from-[#F1FAF9] via-[#DFF2F0] to-[#C6E6E3] text-[#073A3B] shadow-[inset_0_1px_0_rgba(255,255,255,0.95),0_4px_12px_-2px_rgba(7,58,59,0.15)]",
  lime:
    "border-[#BBE87A]/90 bg-gradient-to-br from-[#FAFFE8] via-[#EEFCCB] to-[#DDF5A5] text-[#1A5D1A] shadow-[inset_0_1px_0_rgba(255,255,255,0.95),0_4px_12px_-2px_rgba(87,208,97,0.20)]",
  teal:
    "border-teal-200/90 bg-gradient-to-br from-teal-50 via-teal-100/80 to-cyan-100/90 text-teal-800 shadow-[inset_0_1px_0_rgba(255,255,255,0.95),0_4px_12px_-2px_rgba(13,148,136,0.16)]",
  amber:
    "border-amber-200/95 bg-gradient-to-br from-amber-50 via-amber-100/80 to-orange-100/85 text-amber-800 shadow-[inset_0_1px_0_rgba(255,255,255,0.95),0_4px_12px_-2px_rgba(217,119,6,0.16)]",
  rose:
    "border-rose-200/90 bg-gradient-to-br from-rose-50 via-rose-100/80 to-pink-100/85 text-rose-700 shadow-[inset_0_1px_0_rgba(255,255,255,0.95),0_4px_12px_-2px_rgba(225,29,72,0.15)]",
  violet:
    "border-violet-200/90 bg-gradient-to-br from-violet-50 via-violet-100/80 to-indigo-100/85 text-violet-800 shadow-[inset_0_1px_0_rgba(255,255,255,0.95),0_4px_12px_-2px_rgba(109,40,217,0.15)]",
  sky:
    "border-sky-200/90 bg-gradient-to-br from-sky-50 via-sky-100/80 to-blue-100/85 text-sky-800 shadow-[inset_0_1px_0_rgba(255,255,255,0.95),0_4px_12px_-2px_rgba(2,132,199,0.15)]",
  slate:
    "border-slate-200/95 bg-gradient-to-br from-white via-slate-50 to-slate-200/75 text-slate-700 shadow-[inset_0_1px_0_rgba(255,255,255,0.95),0_4px_10px_-2px_rgba(15,23,42,0.10)]",
  dark:
    "border-[#57D061]/45 bg-gradient-to-br from-[#0F4F50] via-[#0A3D3E] to-[#052728] text-[#96D962] shadow-[inset_0_1px_0_rgba(255,255,255,0.18),0_6px_16px_-2px_rgba(7,58,59,0.38)]",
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

/**
 * Huy hiệu biểu tượng 3D Glass & Duotone đa lớp (Boutique Medallion):
 * - Bề mặt chuyển sắc tinh tế + viền phản sáng đỉnh (inner specular highlight) + bóng đổ màu khí quyển.
 * - Kết hợp với Phosphor Duotone Icons tạo chiều sâu 2 lớp rõ nét thay cho icon nét đơn truyền thống.
 */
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
      {/* Ánh phản quang thủy tinh tinh tế ở nửa trên */}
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
