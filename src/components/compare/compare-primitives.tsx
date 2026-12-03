"use client";

import { cn } from "@/lib/cn";

export const COMPARE_TONES = [
  {
    chip: "border-[#BBE5C3] bg-[#F2FBF4]",
    header: "border-t-4 border-t-[#287E29]",
    badge: "border border-[#BBE5C3] bg-[#E8FAE8] text-[#1D6320] font-bold",
    dot: "bg-[#287E29]",
    bar: "bg-[#287E29]",
  },
  {
    chip: "border-sky-200 bg-sky-50/70",
    header: "border-t-4 border-t-sky-600",
    badge: "border border-sky-200 bg-sky-50 text-sky-900 font-bold",
    dot: "bg-sky-600",
    bar: "bg-sky-600",
  },
  {
    chip: "border-amber-200 bg-amber-50/70",
    header: "border-t-4 border-t-amber-500",
    badge: "border border-amber-200 bg-amber-50 text-amber-900 font-bold",
    dot: "bg-amber-500",
    bar: "bg-amber-500",
  },
  {
    chip: "border-indigo-200 bg-indigo-50/70",
    header: "border-t-4 border-t-indigo-600",
    badge: "border border-indigo-200 bg-indigo-50 text-indigo-900 font-bold",
    dot: "bg-indigo-600",
    bar: "bg-indigo-600",
  },
] as const;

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
