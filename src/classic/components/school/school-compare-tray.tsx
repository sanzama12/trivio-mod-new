"use client";

import Link from "next/link";
import { useMemo } from "react";
import { LuArrowRight, LuScale, LuTrash2, LuX } from "@/components/ui/icons";
import type { School } from "@/domain/types";
import { MAX_SCHOOL_COMPARE, useTrovio } from "@/stores/trovio-store";
import { useToast } from "@/components/ui/toast";
import { SchoolLogo } from "@/components/school/school-logo";
import { cn } from "@/lib/cn";

/** Nút mở trang So sánh trường trên đầu trang Tìm trường (đếm chính xác `schoolCompare`). */
export function OpenSchoolCompareButton({ className }: { className?: string }) {
  const { schoolCompare, hydrated } = useTrovio();
  const count = hydrated ? schoolCompare.length : 0;
  const href =
    count > 0
      ? `/so-sanh?tab=truong&schools=${schoolCompare.map(encodeURIComponent).join(",")}`
      : "/so-sanh?tab=truong";

  return (
    <Link
      href={href}
      className={cn(
        "inline-flex items-center gap-2 rounded-xl border border-[#CFDFE2] bg-white px-3.5 py-2 text-xs font-bold text-[#073A3B] shadow-xs transition-colors hover:bg-[#F3F9FA] sm:text-sm",
        count > 0 && "border-[#57D061] bg-[#E8FAE8] text-[#073A3B]",
        className,
      )}
    >
      <LuScale className="size-4 text-[#287E29]" aria-hidden />
      <span>So sánh trường</span>
      <span
        className={cn(
          "flex h-5 min-w-5 items-center justify-center rounded-full px-1.5 text-[10px] font-black tabular-nums",
          count > 0 ? "bg-[#073A3B] text-[#96D962]" : "bg-slate-100 text-slate-600",
        )}
      >
        {count}/{MAX_SCHOOL_COMPARE}
      </span>
    </Link>
  );
}

/** Thanh nổi phía dưới trang Tìm trường khi người dùng đã chọn 1–3 trường đại học để so sánh. */
export function SchoolCompareFloatingBar({ schools }: { schools: School[] }) {
  const { schoolCompare, toggleSchoolCompare, clearSchoolCompare, hydrated } = useTrovio();
  const toast = useToast();

  const schoolMap = useMemo(() => new Map(schools.map((s) => [s.id, s])), [schools]);
  const selected = useMemo(
    () => (hydrated ? schoolCompare.map((id) => schoolMap.get(id)).filter((s): s is School => Boolean(s)) : []),
    [hydrated, schoolCompare, schoolMap],
  );

  if (selected.length === 0) return null;

  const canCompare = selected.length >= 2;
  const href = `/so-sanh?tab=truong&schools=${selected.map((s) => encodeURIComponent(s.id)).join(",")}`;

  return (
    <div
      data-print-hide
      role="region"
      aria-label="Danh sách trường đại học đang chọn để so sánh"
      className="fixed inset-x-0 bottom-4 z-40 flex justify-center px-3 sm:px-4"
    >
      <div className="flex w-full max-w-5xl flex-wrap items-center justify-between gap-3 rounded-2xl border-2 border-[#57D061]/80 bg-white px-4 py-3 shadow-[0_18px_44px_rgba(7,58,59,0.22)] sm:px-5 sm:py-3.5">
        <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2.5">
          <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-[#E8FAE8] px-3 py-1 text-xs font-extrabold text-[#1D6320] sm:text-sm">
            <LuScale className="size-4" aria-hidden />
            <span>
              {selected.length}/{MAX_SCHOOL_COMPARE} trường
            </span>
          </span>

          <div className="flex min-w-0 flex-wrap items-center gap-2">
            {selected.map((school) => (
              <span
                key={school.id}
                className="inline-flex max-w-[220px] items-center gap-1.5 rounded-xl border border-[#CFDFE2] bg-[#F3F9FA] py-1 pr-1.5 pl-2.5 text-xs font-bold text-[#073A3B] sm:text-[13px]"
              >
                <SchoolLogo school={school} size="xs" />
                <span className="truncate">{school.shortName || school.name}</span>
                <button
                  type="button"
                  onClick={() => {
                    toggleSchoolCompare(school.id);
                    toast(`Đã bỏ ${school.shortName || school.name} khỏi so sánh trường`, "info");
                  }}
                  aria-label={`Bỏ ${school.name}`}
                  className="cursor-pointer rounded-md p-1 text-slate-500 transition-colors hover:bg-white hover:text-rose-600"
                >
                  <LuX className="size-3.5" aria-hidden />
                </button>
              </span>
            ))}
          </div>

          {!canCompare && (
            <span className="text-xs font-semibold text-amber-700">
              Chọn thêm ít nhất 1 trường nữa để so sánh
            </span>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-2.5">
          <button
            type="button"
            onClick={() => {
              clearSchoolCompare();
              toast("Đã xoá danh sách trường đang chọn", "info");
            }}
            aria-label="Xoá tất cả trường đang so sánh"
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50/70 px-3.5 py-2.5 text-xs font-bold text-rose-700 transition-colors hover:bg-rose-100 sm:text-sm"
          >
            <LuTrash2 className="size-4" aria-hidden />
            <span>Xoá hết</span>
          </button>

          <Link
            href={href}
            aria-disabled={!canCompare}
            className={cn(
              "inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-xs font-extrabold transition-colors sm:text-sm",
              canCompare
                ? "bg-[#073A3B] text-white shadow-xs hover:bg-[#0F4F50]"
                : "border border-[#CFDFE2] bg-slate-100 text-slate-500 hover:bg-slate-200",
            )}
          >
            <span>{canCompare ? `So sánh ${selected.length} trường` : "Mở bàn so sánh"}</span>
            <LuArrowRight className="size-4 text-[#96D962]" aria-hidden />
          </Link>
        </div>
      </div>
    </div>
  );
}
