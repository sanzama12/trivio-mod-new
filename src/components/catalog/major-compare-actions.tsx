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
        "inline-flex items-center gap-2 rounded-full border-2 border-[#041E42] bg-white px-4 py-2 font-display text-xs font-black tracking-wider text-[#041E42] uppercase shadow-[3px_3px_0_#041E42] transition-all hover:-translate-y-0.5 hover:bg-[#FFF000] sm:text-sm",
        count > 0 && "bg-[#FFF000] text-[#041E42]",
        className,
      )}
    >
      <LuScale className="size-4 text-[#041E42]" aria-hidden />
      <span>Bảng so sánh ngành</span>
      {count > 0 ? (
        <span className="inline-flex items-center justify-center rounded-full border border-[#041E42] bg-[#041E42] px-2 py-0.5 text-[10px] font-black text-[#FFF000] tabular-nums">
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
        "inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-full border-2 border-[#041E42] px-4 py-2 font-display text-xs font-black tracking-wider uppercase shadow-[3px_3px_0_#041E42] transition-all hover:-translate-x-px hover:-translate-y-px hover:shadow-[4px_4px_0_#041E42] sm:text-sm",
        selected
          ? "bg-[#041E42] text-[#FFF000]"
          : "bg-[#FFF000] text-[#041E42] hover:bg-white",
        className,
      )}
    >
      {selected ? <LuCheck className="size-4" aria-hidden /> : <LuPlus className="size-4" aria-hidden />}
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
      <div className="flex w-full max-w-5xl flex-col gap-3 rounded-[24px] border-[2.5px] border-[#041E42] bg-white px-5 py-3.5 shadow-[6px_6px_0_#041E42] sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0 flex-1 space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="flex size-2.5 shrink-0 rounded-full border border-[#041E42] bg-[#FFF000]" />
            <span className="font-display text-sm font-black tracking-wide text-[#041E42] uppercase">
              Đang chọn <span className="text-[#1582E6]">{count}/{MAX_MAJOR_COMPARE}</span> ngành học
            </span>
            {count === 1 ? (
              <span className="rounded-full border-[1.5px] border-[#041E42] bg-[#FFFCE0] px-2.5 py-0.5 text-xs font-bold text-[#041E42]">
                Chọn thêm ít nhất 1 ngành nữa để so sánh
              </span>
            ) : count >= MAX_MAJOR_COMPARE ? (
              <span className="rounded-full border-[1.5px] border-[#041E42] bg-[#E8F4FF] px-2.5 py-0.5 text-xs font-bold text-[#041E42]">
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
                    className="inline-flex max-w-[260px] items-center gap-1.5 rounded-full border-[1.5px] border-[#041E42] bg-[#F3F8FF] py-1 pr-1.5 pl-3 text-xs font-bold text-[#041E42] sm:text-[13px]"
                  >
                    {m?.code ? <span className="font-mono text-[11px] font-black text-[#1582E6]">{m.code}</span> : null}
                    <span className="truncate">{label}</span>
                    <button
                      type="button"
                      onClick={() => toggleMajorCompare(id)}
                      aria-label={`Bỏ ${label} khỏi so sánh`}
                      className="cursor-pointer rounded-full p-1 text-[#041E42] transition-colors hover:bg-white hover:text-rose-600"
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
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border-2 border-[#041E42] bg-rose-50 px-3.5 py-2 text-xs font-extrabold text-rose-700 shadow-[2px_2px_0_#041E42] transition-colors hover:bg-rose-100 sm:text-sm"
            aria-label="Xoá danh sách so sánh ngành"
          >
            <LuTrash2 className="size-4" aria-hidden />
            <span>Xoá hết</span>
          </button>

          <Link
            href={compareHref}
            className={cn(
              "inline-flex items-center gap-2 rounded-full border-2 border-[#041E42] px-5 py-2 font-display text-xs font-black tracking-wider uppercase shadow-[3px_3px_0_#041E42] transition-all hover:-translate-y-0.5 sm:text-sm",
              count >= 2
                ? "bg-[#FFF000] text-[#041E42] hover:bg-[#28A0FA] hover:text-white"
                : "bg-[#E8F4FF] text-[#041E42] hover:bg-[#FFF000]",
            )}
          >
            <LuScale className="size-4" aria-hidden />
            <span>{count >= 2 ? `So sánh ${count} ngành` : "Mở bàn cân ngành"}</span>
          </Link>
        </div>
      </div>
    </div>
  );
}
