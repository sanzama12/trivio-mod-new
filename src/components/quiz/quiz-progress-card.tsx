"use client";

import type { ReactNode } from "react";
import { LuCheck } from "@/components/ui/icons";
import { cn } from "@/lib/cn";

export interface QuizProgressCardProps {
  completedCount: number;
  totalQuestions: number;
  page: number;
  pageCount: number;
  /** Số cột của lưới chuyển trang (VD: 5 cho 10 trang, 4 cho 4 trang). */
  gridColsClass?: "grid-cols-4" | "grid-cols-5";
  statusNode: ReactNode;
  mapLabel?: string;
  disabled?: boolean;
  isPageCompleted: (pageIndex: number) => boolean;
  isPageCurrent?: (pageIndex: number) => boolean;
  onSelectPage: (pageIndex: number) => void;
}

const RING_RADIUS = 26;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;

export function QuizProgressCard({
  completedCount,
  totalQuestions,
  page,
  pageCount,
  gridColsClass = "grid-cols-5",
  statusNode,
  mapLabel = "Chuyển nhanh các trang",
  disabled = false,
  isPageCompleted,
  isPageCurrent,
  onSelectPage,
}: QuizProgressCardProps) {
  const progressPct = totalQuestions > 0 ? Math.round((completedCount / totalQuestions) * 100) : 0;
  const ringOffset = RING_CIRCUMFERENCE - (progressPct / 100) * RING_CIRCUMFERENCE;

  return (
    <div className="rounded-[24px] border border-[#C7D8DC] bg-white p-6 shadow-[0_12px_34px_rgba(6, 27, 66,0.06)]">
      <div className="flex items-center gap-4">
        <div className="relative flex size-[72px] shrink-0 items-center justify-center">
          <svg className="size-[72px] -rotate-90" viewBox="0 0 64 64" aria-hidden="true">
            <circle cx="32" cy="32" r={RING_RADIUS} fill="none" stroke="#E9F3F4" strokeWidth="6" />
            <circle
              cx="32"
              cy="32"
              r={RING_RADIUS}
              fill="none"
              stroke="#3E8DCA"
              strokeWidth="6"
              strokeLinecap="round"
              strokeDasharray={RING_CIRCUMFERENCE}
              strokeDashoffset={ringOffset}
              className="transition-all duration-300 motion-reduce:transition-none"
            />
          </svg>
          <span className="absolute font-mono text-sm font-extrabold text-[#061B42] tabular-nums">
            {progressPct}%
          </span>
        </div>

        <div className="min-w-0">
          <p className="text-sm font-semibold text-slate-500">Tiến độ hoàn thành</p>
          <p className="mt-0.5 text-2xl font-extrabold text-[#061B42] tabular-nums">
            {completedCount}{" "}
            <span className="text-base font-semibold text-slate-400">/ {totalQuestions} câu</span>
          </p>
          {statusNode}
        </div>
      </div>

      <progress
        value={completedCount}
        max={totalQuestions}
        aria-label="Tiến độ trả lời trắc nghiệm"
        className="sr-only"
      />

      <div className="mt-5 border-t border-[#E4EFF1] pt-4">
        <div className="flex items-center justify-between text-sm font-bold text-[#061B42]">
          <span>{mapLabel}</span>
          <span className="font-mono text-xs text-slate-500 tabular-nums">
            {page + 1}/{pageCount}
          </span>
        </div>

        <div
          className={cn("mt-3 grid gap-2", gridColsClass)}
          role="group"
          aria-label="Chọn nhanh trang câu hỏi để kiểm tra hoặc sửa"
        >
          {Array.from({ length: pageCount }, (_, pageIndex) => {
            const pageDone = isPageCompleted(pageIndex);
            const isCurrent = isPageCurrent ? isPageCurrent(pageIndex) : pageIndex === page;
            return (
              <button
                key={pageIndex}
                type="button"
                disabled={disabled}
                onClick={() => onSelectPage(pageIndex)}
                aria-current={isCurrent ? "page" : undefined}
                title={`Chuyển tới trang ${pageIndex + 1}${pageDone ? " (đã trả lời đủ)" : ""}`}
                className={cn(
                  "inline-flex min-h-11 cursor-pointer items-center justify-center gap-0.5 rounded-xl border font-mono text-sm font-bold transition-colors tabular-nums",
                  isCurrent
                    ? "border-[#061B42] bg-[#061B42] text-white shadow-2xs"
                    : pageDone
                      ? "border-[#8BD791] bg-[#E6F2FF] text-[#0A4FA8] hover:border-[#3E8DCA]"
                      : "border-[#CFE0F5] bg-white text-slate-700 hover:border-[#58AAE4] hover:text-[#061B42]",
                )}
              >
                <span>{pageIndex + 1}</span>
                {pageDone && !isCurrent && <LuCheck className="size-3.5" aria-hidden />}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
