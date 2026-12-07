import Link from "next/link";
import { cn } from "@/lib/cn";

/** Biểu tượng Trovio 2026: hai trang sách mở tạo chữ V ("via" — con đường) nâng sao Bắc Đẩu (định hướng). */
export const LOGO_BOOK_PATH = "M12 13C9.4 10.4 6.4 9 3 8.6V18.6C6.4 19 9.4 20.2 12 22C14.6 20.2 17.6 19 21 18.6V8.6C17.6 9 14.6 10.4 12 13ZM12 13V22";
export const LOGO_STAR_PATH = "M12 1C12.6 3.7 13.3 4.4 16 5C13.3 5.6 12.6 6.3 12 9C11.4 6.3 10.7 5.6 8 5C10.7 4.4 11.4 3.7 12 1Z";

export function LogoMark({ className, tone = "brand" }: { className?: string; tone?: "brand" | "white" }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "inline-flex size-9 shrink-0 items-center justify-center rounded-xl transition-transform duration-200 group-hover:scale-105",
        tone === "white"
          ? "bg-[#1D9BF0] shadow-[0_6px_16px_rgba(29,155,240,0.35)]"
          : "bg-gradient-to-br from-[#1D9BF0] to-[#0B64C0] shadow-[0_6px_16px_-3px_rgba(29,155,240,0.42)]",
        className,
      )}
    >
      <svg viewBox="0 0 24 24" fill="none" className="size-5.5">
        <path d={LOGO_BOOK_PATH} stroke="#FFFFFF" strokeWidth="1.85" strokeLinecap="round" strokeLinejoin="round" />
        <path d={LOGO_STAR_PATH} fill="#FFE600" stroke="#FFE600" strokeWidth="1.2" strokeLinejoin="round" />
      </svg>
    </span>
  );
}

/** `compact`: bỏ khẩu hiệu; `taglineFromSm`: chỉ hiện khẩu hiệu từ màn ≥ 640px (điện thoại hẹp không bị tràn). */
export function Logo({ tone = "brand", href = "/", compact = false, taglineFromSm = false }: { tone?: "brand" | "white"; href?: string; compact?: boolean; taglineFromSm?: boolean }) {
  return (
    <Link href={href} className="group flex shrink-0 items-center gap-2.5 whitespace-nowrap" aria-label="Trovio – về trang chủ">
      <LogoMark tone={tone} />
      <span className="flex flex-col leading-none">
        <span
          className={cn(
            "font-display text-[26px] font-black tracking-[-0.03em] uppercase",
            tone === "white" ? "text-white" : "text-[#041E42]",
          )}
        >
          TROVIO
        </span>
        {!compact && (
          <span
            className={cn(
              "mt-0.5 text-[10.5px] font-extrabold tracking-[0.06em] uppercase",
              taglineFromSm && "hidden sm:block",
              tone === "white" ? "text-[#FFF000]" : "text-[#041E42]/75",
            )}
          >
            Định hướng tương lai
          </span>
        )}
      </span>
    </Link>
  );
}
