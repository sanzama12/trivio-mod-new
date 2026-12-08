"use client";

import { cn } from "@/lib/cn";
import {
  COMPARE_TONES,
  MISSING_DIFF_CELL_STYLE,
  normalizeDiffSignature,
  resolveRowDiffTones,
  signatureForComparisonCell,
  type CellDiffToneAssignment,
  type CompareTone,
  type RowDiffResolution,
} from "@/lib/compare-diff";

export {
  COMPARE_TONES,
  MISSING_DIFF_CELL_STYLE,
  normalizeDiffSignature,
  resolveRowDiffTones,
  signatureForComparisonCell,
  type CellDiffToneAssignment,
  type CompareTone,
  type RowDiffResolution,
};

/** Nhãn báo hiệu hàng tiêu chí có thông tin khác nhau giữa các trường / ngành / chương trình đang đặt cạnh nhau. */
export function DiffRowBadge({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center gap-1 rounded-full border border-[#B8D0D4] bg-white px-2 py-0.5 text-[10px] font-extrabold tracking-tight text-[#0F4F50] shadow-2xs",
        className,
      )}
    >
      <span className="flex items-center -space-x-0.5" aria-hidden="true">
        <span className="size-1.5 rounded-full bg-[#16A34A]" />
        <span className="size-1.5 rounded-full bg-[#0284C7]" />
        <span className="size-1.5 rounded-full bg-[#D97706]" />
      </span>
      <span>Khác biệt</span>
    </span>
  );
}

export function formatDurationRange(minYears: number | null, maxYears: number | null): string {
  if (minYears == null && maxYears == null) return "Chưa công bố";
  const min = minYears ?? maxYears!;
  const max = maxYears ?? minYears!;
  if (min === max) return `${min} năm`;
  return `${min} – ${max} năm`;
}

/** Thanh biểu diễn trực quan khoảng điểm chuẩn trên thang 30 (tập trung vùng 14–30 để thấy rõ chênh lệch). */
export function ScoreRangeBar({
  min,
  max,
  barClass,
  userScore,
}: {
  min: number;
  max: number;
  barClass: string;
  userScore?: number | null;
}) {
  const floor = 12;
  const span = 30 - floor;
  const toPct = (v: number) => Math.min(100, Math.max(0, ((v - floor) / span) * 100));

  const leftPct = toPct(min);
  const rightPct = toPct(max);
  const widthPct = Math.max(8, rightPct - leftPct);
  const userPct = userScore != null && userScore >= floor && userScore <= 30 ? toPct(userScore) : null;

  return (
    <div className="mt-2.5">
      <div className="relative h-2.5 w-full rounded-full bg-[#E8F1F2]" aria-hidden="true">
        <div
          className={cn("absolute top-0 h-full rounded-full transition-all", barClass)}
          style={{ left: `${leftPct}%`, width: `${Math.min(100 - leftPct, widthPct)}%` }}
        />
        {userPct != null && (
          <span
            title={`Điểm của bạn: ${userScore?.toFixed(2)}`}
            className="absolute -top-1 h-4.5 w-1 -translate-x-1/2 rounded-full bg-[#FF6531] ring-2 ring-white"
            style={{ left: `${userPct}%` }}
          />
        )}
      </div>
      <div className="mt-1 flex items-center justify-between font-mono text-[10px] text-slate-400 tabular-nums">
        <span>12</span>
        <span>21</span>
        <span>30 điểm</span>
      </div>
    </div>
  );
}

/** Hàng phân nhóm tiêu chí giúp bảng so sánh dễ quét bằng mắt chỉ trong vài giây. */
export function CompareGroupHeaderRow({
  step,
  title,
  colSpan,
}: {
  step: string;
  title: string;
  colSpan: number;
}) {
  return (
    <tr className="border-y border-[#D5E4E6] bg-[#EDF5F6]">
      <th
        colSpan={colSpan}
        scope="colgroup"
        className="px-4 py-2.5 text-left text-[11px] font-extrabold tracking-[0.12em] text-[#0F4F50] uppercase sm:px-5"
      >
        <span className="mr-2 rounded bg-[#073A3B] px-1.5 py-0.5 font-mono text-[10px] text-[#96D962]">
          {step}
        </span>
        {title}
      </th>
    </tr>
  );
}
