"use client";

import { cn } from "@/lib/cn";
import { useUiVersion } from "@/lib/ui-version-context";

export function UiVersionToggle({
  compact = false,
  variant = "desktop",
  onAfterToggle,
}: {
  compact?: boolean;
  variant?: "desktop" | "mobile";
  onAfterToggle?: () => void;
}) {
  const { isCabin, isPending, toggleUiVersion } = useUiVersion();

  const handleClick = () => {
    toggleUiVersion();
    onAfterToggle?.();
  };

  if (variant === "mobile") {
    return (
      <button
        type="button"
        role="switch"
        aria-checked={isCabin}
        aria-label={
          isCabin
            ? "Đang bật giao diện Cabin — bấm để chuyển về giao diện web cũ"
            : "Đang bật giao diện web cũ — bấm để bật giao diện Cabin"
        }
        onClick={handleClick}
        className={cn(
          "flex w-full cursor-pointer items-center justify-between gap-3 rounded-xl px-3 py-2.5 text-left transition-all",
          isCabin
            ? "border-2 border-[#041E42] bg-[#FCEB92] font-bold text-[#041E42] shadow-[2px_2px_0_#041E42]"
            : "border border-[#57D061]/70 bg-[#F7FFF0] font-semibold text-[#073A3B] hover:bg-[#E8FFD4]/70",
          isPending && "opacity-85",
        )}
      >
        <span className="flex flex-col leading-tight">
          <span className="text-sm font-extrabold">
            {isCabin ? "Giao diện Cabin" : "Giao diện Web cũ"}
          </span>
          <span className={cn("text-[11px]", isCabin ? "font-semibold text-[#041E42]/80" : "text-[#0F4F50]")}>
            {isCabin ? "Đang bật · Bấm để về bản cũ" : "Đang tắt Cabin · Bấm để bật Cabin"}
          </span>
        </span>
        <span
          aria-hidden="true"
          className={cn(
            "relative inline-flex h-5 w-9 shrink-0 items-center rounded-full p-0.5 transition-colors duration-200",
            isCabin ? "bg-[#041E42]" : "bg-[#B8D0D4]",
          )}
        >
          <span
            className={cn(
              "size-4 rounded-full shadow-xs transition-transform duration-200",
              isCabin ? "translate-x-4 bg-[#6AB7EC]" : "translate-x-0 bg-white",
            )}
          />
        </span>
      </button>
    );
  }

  return (
    <button
      type="button"
      role="switch"
      aria-checked={isCabin}
      data-ui-version-toggle
      title={
        isCabin
          ? "Đang bật giao diện Cabin — Bấm để chuyển về giao diện web cũ"
          : "Đang dùng giao diện web cũ — Bấm để bật giao diện Cabin"
      }
      aria-label={
        isCabin
          ? "Đang bật giao diện Cabin — bấm để chuyển về giao diện web cũ"
          : "Đang dùng giao diện web cũ — bấm để bật giao diện Cabin"
      }
      onClick={handleClick}
      className={cn(
        "group inline-flex h-8 shrink-0 cursor-pointer items-center gap-1.5 rounded-full px-2.5 text-xs transition-all duration-150 select-none",
        isCabin
          ? "border-2 border-[#041E42] bg-[#FCEB92] font-black text-[#041E42] shadow-[2px_2px_0_#041E42] hover:-translate-y-0.5 hover:bg-[#FEF3AD]"
          : "border border-[#57D061] bg-[#F7FFF0] font-bold text-[#073A3B] shadow-[0_2px_6px_rgba(7,58,59,0.08)] hover:border-[#287E29] hover:bg-[#E8FFD4]",
        isPending && "opacity-85",
      )}
    >
      <span
        aria-hidden="true"
        className={cn(
          "relative inline-flex h-4 w-7 shrink-0 items-center rounded-full p-0.5 transition-colors duration-200",
          isCabin ? "bg-[#041E42]" : "bg-[#BDD4D7]",
        )}
      >
        <span
          className={cn(
            "size-3 rounded-full transition-transform duration-200",
            isCabin ? "translate-x-3 bg-[#6AB7EC]" : "translate-x-0 bg-[#0F4F50]",
          )}
        />
      </span>
      <span className="tracking-tight whitespace-nowrap">
        {compact ? (isCabin ? "Cabin" : "Web cũ") : isCabin ? "Giao diện Cabin" : "Giao diện cũ"}
      </span>
    </button>
  );
}
