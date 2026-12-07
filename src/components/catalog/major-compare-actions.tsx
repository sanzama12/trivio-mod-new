"use client";

import { useMemo } from "react";
import Link from "next/link";
import { LuCheck, LuPlus, LuScale, LuTrash2, LuX } from "@/components/ui/icons";
import type { Major } from "@/domain/types";
import { cn } from "@/lib/cn";
import { MAX_MAJOR_COMPARE, useTrovio } from "@/stores/trovio-store";
import { useToast } from "@/components/ui/toast";

function buildMajorCompareHref(ids: string[]): string {
  if (ids.length === 0) return "/so-sanh?tab=nganh";
  return `/so-sanh?tab=nganh&majors=${ids.map(encodeURIComponent).join(",")}`;
}

export function OpenMajorCompareButton({ className }: { className?: string }) {
  const { majorCompare, hydrated } = useTrovio();
  const count = hydrated ? majorCompare.length : 0;
  const href = hydrated ? buildMajorCompareHref(majorCompare) : "/so-sanh?tab=nganh";

  return (
    <Link
      href={href}
      className={cn(
        "inline-flex items-center gap-2 rounded-xl border border-[#CFE0F5] bg-white px-3.5 py-2 text-xs sm:text-sm font-bold text-[#061B42] shadow-xs transition-colors hover:bg-[#F3F8FF]",
        count > 0 && "border-[#1D9BF0] bg-[#E6F2FF] text-[#061B42]",
        className,
      )}
    >
      <LuScale className="size-4 text-[#0B5ED7]" aria-hidden />
      <span>Bảng so sánh ngành</span>
      {count > 0 ? (
        <span className="inline-flex items-center justify-center rounded-full bg-[#061B42] px-2 py-0.5 text-[10px] font-black text-[#FFE600] tabular-nums">
          {count}/{MAX_MAJOR_COMPARE}
        </span>
      ) : null}
    </Link>
  );
}

export function MajorCompareDetailButton({
  majorId,
  majorName,
  className,
}: {
  majorId: string;
  majorName: string;
  className?: string;
}) {
  const { inMajorCompare, toggleMajorCompare, hydrated } = useTrovio();
  const toast = useToast();
  const selected = hydrated && inMajorCompare(majorId);

  const handleClick = () => {
    const res = toggleMajorCompare(majorId);
    if (res === "added") toast(`Đã thêm ngành ${majorName} vào danh sách so sánh`, "success");
    else if (res === "removed") toast(`Đã bỏ ngành ${majorName} khỏi danh sách so sánh`, "info");
    else if (res === "full") toast(`Đã chọn tối đa ${MAX_MAJOR_COMPARE} ngành để so sánh.`, "warning");
  };

  return (
    <button
      type="button"
      onClick={handleClick}
      className={cn(
        "inline-flex cursor-pointer items-center gap-1.5 rounded-xl border px-3.5 py-1.5 text-sm font-bold transition-colors",
        selected
          ? "border-[#1D9BF0] bg-[#E6F2FF] text-[#061B42]"
          : "border-white/30 bg-white/15 text-white backdrop-blur-xs hover:bg-white/25",
        className,
      )}
    >
      {selected ? <LuCheck className="size-4 text-[#0B5ED7]" aria-hidden /> : <LuPlus className="size-4" aria-hidden />}
      <span>{selected ? "Đang trong bàn cân so sánh" : "Thêm vào so sánh ngành"}</span>
    </button>
  );
}

export function MajorCompareBar({ majors = [] }: { majors?: Major[] }) {
  const { majorCompare, toggleMajorCompare, clearMajorCompare, hydrated } = useTrovio();
  const majorMap = useMemo(() => new Map(majors.map((m) => [m.id, m])), [majors]);

  if (!hydrated || majorCompare.length === 0) return null;

  const count = majorCompare.length;
  const compareHref = buildMajorCompareHref(majorCompare);

  return (
    <div
      data-print-hide
      className="fixed inset-x-0 bottom-4 z-40 flex justify-center px-3 sm:px-4 animate-in fade-in slide-in-from-bottom-2 duration-200"
    >
      <div className="flex w-full max-w-5xl flex-col gap-3 rounded-2xl border-2 border-[#B7D4D8] bg-white px-5 py-3.5 shadow-[0_18px_44px_rgba(6, 27, 66,0.22)] sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0 flex-1 space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="flex size-2.5 shrink-0 rounded-full bg-[#1D9BF0] animate-pulse" />
            <span className="text-sm font-extrabold text-[#061B42]">
              Đang chọn <span className="text-[#0B5ED7]">{count}/{MAX_MAJOR_COMPARE}</span> ngành học
            </span>
            {count === 1 ? (
              <span className="rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-xs font-bold text-amber-800">
                Chọn thêm ít nhất 1 ngành nữa để so sánh
              </span>
            ) : count >= MAX_MAJOR_COMPARE ? (
              <span className="rounded-full border border-[#BBE5C3] bg-[#E6F2FF] px-2.5 py-0.5 text-xs font-bold text-[#0A4FA8]">
                Đã đủ tối đa {MAX_MAJOR_COMPARE} ngành
              </span>
            ) : null}
          </div>

          {majors.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {majorCompare.map((id) => {
                const m = majorMap.get(id);
                const label = m ? m.name : id;
                return (
                  <span
                    key={id}
                    className="inline-flex max-w-[260px] items-center gap-1.5 rounded-full border border-[#CFE0F5] bg-[#F3F8FF] py-1 pr-1.5 pl-3 text-xs font-bold text-[#061B42] sm:text-[13px]"
                  >
                    {m?.code ? <span className="font-mono text-[11px] text-[#0A3D82]">{m.code}</span> : null}
                    <span className="truncate">{label}</span>
                    <button
                      type="button"
                      onClick={() => toggleMajorCompare(id)}
                      aria-label={`Bỏ ${label} khỏi so sánh`}
                      className="cursor-pointer rounded-full p-1 text-slate-500 transition-colors hover:bg-white hover:text-rose-600"
                    >
                      <LuX className="size-3.5" aria-hidden />
                    </button>
                  </span>
                );
              })}
            </div>
          )}
        </div>

        <div className="flex shrink-0 items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={clearMajorCompare}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50/70 px-3.5 py-2.5 text-xs font-bold text-rose-700 transition-colors hover:bg-rose-100 sm:text-sm"
            aria-label="Xoá danh sách so sánh ngành"
          >
            <LuTrash2 className="size-4" aria-hidden />
            <span>Xoá hết</span>
          </button>

          <Link
            href={compareHref}
            className={cn(
              "inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-xs sm:text-sm font-extrabold shadow-xs transition-colors",
              count >= 2
                ? "bg-[#061B42] text-white hover:bg-[#0A3D82]"
                : "border border-[#CFE0F5] bg-[#F3F8FF] text-[#061B42] hover:bg-[#E6F2FF]",
            )}
          >
            <LuScale className="size-4 text-[#1D9BF0]" aria-hidden />
            <span>{count >= 2 ? `So sánh ${count} ngành` : "Mở bàn cân ngành"}</span>
          </Link>
        </div>
      </div>
    </div>
  );
}
