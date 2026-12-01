"use client";

import Link from "next/link";
import { LuScale, LuX } from "react-icons/lu";
import { cn } from "@/lib/cn";
import { MAX_COMPARE, useTrovio } from "@/stores/trovio-store";

export function OpenMajorCompareButton({ className }: { className?: string }) {
  const { majorCompare, hydrated } = useTrovio();
  const count = hydrated ? majorCompare.length : 0;

  return (
    <Link
      href="/so-sanh?tab=nganh"
      className={cn(
        "inline-flex items-center gap-2 rounded-xl border border-[#CFDFE2] bg-white px-3.5 py-2 text-xs sm:text-sm font-bold text-[#073A3B] shadow-xs transition-colors hover:bg-[#F3F9FA]",
        count > 0 && "border-[#57D061] bg-[#E8FAE8] text-[#073A3B]",
        className,
      )}
    >
      <LuScale className="size-4 text-[#287E29]" aria-hidden />
      <span>Bảng so sánh ngành</span>
      {count > 0 ? (
        <span className="flex size-5 items-center justify-center rounded-full bg-[#073A3B] text-[10px] font-black text-[#96D962]">
          {count}
        </span>
      ) : null}
    </Link>
  );
}

export function MajorCompareBar() {
  const { majorCompare, clearMajorCompare, hydrated } = useTrovio();
  if (!hydrated || majorCompare.length === 0) return null;

  return (
    <div
      data-print-hide
      className="fixed inset-x-0 bottom-4 z-40 flex justify-center px-4 animate-in fade-in slide-in-from-bottom-2 duration-200"
    >
      <div className="flex items-center gap-3 rounded-2xl border border-[#CFDFE2] bg-white py-2.5 pr-2.5 pl-4 shadow-elevated">
        <div className="flex items-center gap-2">
          <span className="flex size-2 rounded-full bg-[#57D061] animate-pulse" />
          <span className="text-sm font-semibold text-[#073A3B]">
            Đang chọn <span className="font-bold text-[#287E29]">{majorCompare.length}/{MAX_COMPARE}</span> ngành học
          </span>
        </div>

        <button
          type="button"
          onClick={clearMajorCompare}
          className="flex size-8 cursor-pointer items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-[#F3F9FA] hover:text-[#073A3B]"
          aria-label="Bỏ chọn tất cả"
          title="Xoá danh sách so sánh ngành"
        >
          <LuX className="size-4" />
        </button>

        <Link
          href="/so-sanh?tab=nganh"
          className="inline-flex items-center gap-1.5 rounded-xl bg-[#073A3B] px-3.5 py-1.5 text-xs sm:text-sm font-bold text-white shadow-xs transition-colors hover:bg-[#0F4F50]"
        >
          <LuScale className="size-4 text-[#96D962]" />
          <span>So sánh ngay</span>
        </Link>
      </div>
    </div>
  );
}
