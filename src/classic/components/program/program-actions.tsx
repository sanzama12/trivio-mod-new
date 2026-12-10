"use client";

import { useState } from "react";
import { usePathname } from "next/navigation";
import { LuArrowLeftRight, LuCheck, LuScale, LuX } from "@/components/ui/icons";
import { cn } from "@/lib/cn";
import { MAX_COMPARE, useTrovio } from "@/stores/trovio-store";
import { useToast } from "@/components/ui/toast";
import { buttonClass } from "@/components/ui/button";
import { CompareModal } from "./compare-modal";

export function CompareButton({ id, full = false, variant = "default" }: { id: string; full?: boolean; variant?: "default" | "pill" }) {
  const { inCompare, toggleCompare, hydrated } = useTrovio();
  const toast = useToast();
  const active = hydrated && inCompare(id);
  const onClick = () => {
    const r = toggleCompare(id);
    if (r === "full") toast(`Chỉ so sánh tối đa ${MAX_COMPARE} chương trình. Bỏ bớt một chương trình để thêm mới.`, "warning");
    else toast(r === "added" ? "Đã thêm vào so sánh" : "Đã bỏ khỏi so sánh", "info");
  };

  if (variant === "pill") {
    return (
      <button
        type="button"
        onClick={onClick}
        aria-pressed={active}
        className={cn(
          "inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-all cursor-pointer",
          active
            ? "border-[#41A336] bg-[#E8FAE8] text-[#287E29] shadow-xs"
            : "border-[#CFDFE2] bg-white text-[#073A3B] hover:border-[#57D061] hover:bg-[#F7FFF0] hover:text-[#287E29]"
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
      className={buttonClass({ variant: active ? "secondary" : "outline", size: full ? "md" : "sm", full })}
    >
      {active ? <LuCheck className="size-4" aria-hidden /> : <LuArrowLeftRight className="size-4" aria-hidden />}
      {active ? "Đang so sánh" : full ? "So sánh chương trình này" : "Thêm so sánh"}
    </button>
  );
}

/** Thanh nổi cuối trang khi đang chọn chương trình để so sánh. */
const COMPARE_BAR_HIDDEN_ON = ["/trac-nghiem/lam-bai", "/so-sanh"];

/** Thanh so sánh có đang hiển thị không (để các nút nổi khác tránh che nhau). */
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
        <div data-print-hide className="fixed inset-x-0 bottom-4 z-40 flex justify-center px-4 animate-in fade-in slide-in-from-bottom-2 duration-200">
          <div className="flex items-center gap-3 rounded-2xl border border-[#CFDFE2] bg-white py-2.5 pr-2.5 pl-4 shadow-elevated">
            <div className="flex items-center gap-2">
              <span className="flex size-2 rounded-full bg-[#57D061] animate-pulse" />
              <span className="text-sm font-semibold text-[#073A3B]">
                Đang chọn <span className="font-bold text-[#287E29]">{compare.length}/{MAX_COMPARE}</span> chương trình
              </span>
            </div>

            <button
              type="button"
              onClick={clearCompare}
              className="flex size-8 items-center justify-center rounded-lg text-slate-400 hover:bg-[#F3F9FA] hover:text-[#073A3B] transition-colors cursor-pointer"
              aria-label="Bỏ chọn tất cả"
              title="Xóa danh sách so sánh"
            >
              <LuX className="size-4" />
            </button>

            <button
              type="button"
              onClick={() => setShowModal(true)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#073A3B] px-3.5 py-1.5 text-xs sm:text-sm font-bold text-white shadow-xs transition-colors hover:bg-[#0F4F50] cursor-pointer"
            >
              <LuScale className="size-4 text-[#96D962]" />
              <span>So sánh ngay</span>
            </button>
          </div>
        </div>
      ) : null}

      <CompareModal open={showModal} onClose={() => setShowModal(false)} />
    </>
  );
}

/** Nút mở bảng so sánh đặt tại các trang tìm trường, danh mục trường... */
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
          "inline-flex items-center gap-2 rounded-xl border border-[#CFDFE2] bg-white px-3.5 py-2 text-xs sm:text-sm font-bold text-[#073A3B] shadow-xs hover:bg-[#F3F9FA] transition-colors cursor-pointer",
          count > 0 && "border-[#57D061] bg-[#E8FAE8] text-[#073A3B]",
          className
        )}
      >
        <LuScale className="size-4 text-[#287E29]" />
        <span>Bảng so sánh</span>
        {count > 0 ? (
          <span className="flex size-5 items-center justify-center rounded-full bg-[#073A3B] text-[10px] font-black text-[#96D962]">
            {count}
          </span>
        ) : null}
      </button>

      <CompareModal open={open} onClose={() => setOpen(false)} />
    </>
  );
}
