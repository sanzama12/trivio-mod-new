"use client";

import { useState } from "react";
import { usePathname } from "next/navigation";
import { LuArrowLeftRight, LuCheck, LuScale, LuX } from "@/components/ui/icons";
import { cn } from "@/lib/cn";
import { MAX_COMPARE, useTrovio } from "@/stores/trovio-store";
import { useToast } from "@/components/ui/toast";
import { CompareModal } from "./compare-modal";

export function CompareButton({
  id,
  full = false,
  variant = "default",
}: {
  id: string;
  full?: boolean;
  variant?: "default" | "pill";
}) {
  const { inCompare, toggleCompare, hydrated } = useTrovio();
  const toast = useToast();
  const active = hydrated && inCompare(id);
  const onClick = () => {
    const r = toggleCompare(id);
    if (r === "full") {
      toast(`Chỉ so sánh tối đa ${MAX_COMPARE} chương trình. Bỏ bớt một chương trình để thêm mới.`, "warning");
    } else {
      toast(r === "added" ? "Đã thêm vào so sánh" : "Đã bỏ khỏi so sánh", "info");
    }
  };

  if (variant === "pill") {
    return (
      <button
        type="button"
        onClick={onClick}
        aria-pressed={active}
        className={cn(
          "inline-flex cursor-pointer items-center gap-1.5 rounded-full border-[1.5px] border-[#041E42] px-3.5 py-1.5 font-display text-xs font-black tracking-wider uppercase shadow-[2px_2px_0_#041E42] transition-all hover:-translate-y-0.5",
          active
            ? "bg-[#041E42] text-[#FCEB92]"
            : "bg-white text-[#041E42] hover:bg-[#FCEB92]",
        )}
      >
        <LuScale className="size-3.5" aria-hidden />
        <span>{active ? "Đang so sánh" : "So sánh"}</span>
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        "inline-flex cursor-pointer items-center justify-center gap-2 rounded-full border-2 border-[#041E42] font-display font-black tracking-wider uppercase shadow-[3px_3px_0_#041E42] transition-all hover:-translate-x-px hover:-translate-y-px hover:shadow-[4px_4px_0_#041E42]",
        full ? "min-h-11 w-full px-5 py-2.5 text-sm" : "min-h-9 px-4 py-1.5 text-xs",
        active
          ? "bg-[#041E42] text-[#FCEB92]"
          : "bg-[#FCEB92] text-[#041E42] hover:bg-[#6AB7EC] hover:text-white",
      )}
    >
      {active ? <LuCheck className="size-4" aria-hidden /> : <LuArrowLeftRight className="size-4" aria-hidden />}
      {active ? "Đang so sánh" : full ? "So sánh chương trình này" : "Thêm so sánh"}
    </button>
  );
}

/** Thanh nổi cuối trang khi đang chọn chương trình để so sánh. */
const COMPARE_BAR_HIDDEN_ON = ["/trac-nghiem/lam-bai", "/so-sanh"];

export function useCompareBarVisible(): boolean {
  const { compare, hydrated } = useTrovio();
  const pathname = usePathname();
  return hydrated && compare.length > 0 && !COMPARE_BAR_HIDDEN_ON.some((p) => pathname.startsWith(p));
}

export function CompareBar() {
  const { compare, clearCompare } = useTrovio();
  const [showModal, setShowModal] = useState(false);
  const visible = useCompareBarVisible();

  return (
    <>
      {visible ? (
        <div
          data-print-hide
          className="fixed inset-x-0 bottom-4 z-40 flex justify-center px-4 animate-in fade-in slide-in-from-bottom-2 duration-200"
        >
          <div className="flex items-center gap-3 rounded-full border-[2.5px] border-[#041E42] bg-white py-2 pr-2.5 pl-4 shadow-[5px_5px_0_#041E42]">
            <div className="flex items-center gap-2">
              <span className="flex size-2.5 rounded-full border border-[#041E42] bg-[#FCEB92]" />
              <span className="font-display text-sm font-black tracking-wide text-[#041E42] uppercase">
                Đang chọn <span className="text-[#4898D6]">{compare.length}/{MAX_COMPARE}</span> chương trình
              </span>
            </div>

            <button
              type="button"
              onClick={clearCompare}
              className="flex size-8 cursor-pointer items-center justify-center rounded-full border border-transparent text-[#041E42] transition-colors hover:border-[#041E42] hover:bg-[#F3F8FF]"
              aria-label="Bỏ chọn tất cả"
              title="Xóa danh sách so sánh"
            >
              <LuX className="size-4" />
            </button>

            <button
              type="button"
              onClick={() => setShowModal(true)}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border-2 border-[#041E42] bg-[#FCEB92] px-4 py-1.5 font-display text-xs font-black tracking-wider text-[#041E42] uppercase shadow-[2.5px_2.5px_0_#041E42] transition-all hover:bg-[#6AB7EC] hover:text-white sm:text-sm"
            >
              <LuScale className="size-4" />
              <span>So sánh ngay</span>
            </button>
          </div>
        </div>
      ) : null}

      <CompareModal open={showModal} onClose={() => setShowModal(false)} />
    </>
  );
}

export function OpenCompareButton({ className }: { className?: string }) {
  const { compare, hydrated } = useTrovio();
  const [open, setOpen] = useState(false);
  const count = hydrated ? compare.length : 0;

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={cn(
          "inline-flex cursor-pointer items-center gap-2 rounded-full border-2 border-[#041E42] bg-white px-4 py-2 font-display text-xs font-black tracking-wider text-[#041E42] uppercase shadow-[3px_3px_0_#041E42] transition-all hover:-translate-y-0.5 hover:bg-[#FCEB92] sm:text-sm",
          count > 0 && "bg-[#FCEB92] text-[#041E42]",
          className,
        )}
      >
        <LuScale className="size-4 text-[#041E42]" />
        <span>Bảng so sánh</span>
        {count > 0 ? (
          <span className="flex size-5 items-center justify-center rounded-full border border-[#041E42] bg-[#041E42] text-[10px] font-black text-[#FCEB92]">
            {count}
          </span>
        ) : null}
      </button>

      <CompareModal open={open} onClose={() => setOpen(false)} />
    </>
  );
}
