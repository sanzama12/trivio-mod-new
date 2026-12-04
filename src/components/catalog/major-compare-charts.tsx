"use client";

import { useMemo } from "react";
import type { MajorComparisonReport } from "@/domain/major-comparison";
import { COMPARE_TONES } from "@/components/compare/compare-primitives";
import { formatVndShort } from "@/lib/school-compare-utils";
import { cn } from "@/lib/cn";

function formatYearsLabel(minYears: number, maxYears: number): string {
  const fmt = (n: number) => n.toLocaleString("vi-VN", { maximumFractionDigits: 1 });
  return minYears === maxYears ? `${fmt(minYears)} năm` : `${fmt(minYears)} – ${fmt(maxYears)} năm`;
}

export function MajorCompareCharts({ report }: { report: MajorComparisonReport }) {
  const { tuitionRanges, durations } = report.charts;

  const maxTuitionVnd = useMemo(() => {
    if (tuitionRanges.length === 0) return 0;
    return Math.max(...tuitionRanges.map((t) => t.maxVnd), 1);
  }, [tuitionRanges]);

  const maxDurationYears = useMemo(() => {
    if (durations.length === 0) return 0;
    return Math.max(...durations.map((d) => d.maxYears), 6);
  }, [durations]);

  if (tuitionRanges.length === 0 && durations.length === 0) {
    return null;
  }

  return (
    <section aria-label="Biểu đồ học phí và thời gian đào tạo" className="grid grid-cols-1 gap-5 lg:grid-cols-2">
      {tuitionRanges.length > 0 && (
        <div className="rounded-3xl border border-[#CFDFE2] bg-white p-5 shadow-xs">
          <div className="border-b border-slate-100 pb-3">
            <h3 className="text-base font-extrabold text-[#073A3B]">
              Khoảng học phí tham khảo / năm
            </h3>
          </div>

          <div className="mt-4 space-y-4">
            {tuitionRanges.map((t, idx) => {
              const tone = COMPARE_TONES[idx % COMPARE_TONES.length];
              const leftPct = Math.max(0, (t.minVnd / maxTuitionVnd) * 100);
              const widthPct = Math.max(6, ((t.maxVnd - t.minVnd) / maxTuitionVnd) * 100);
              return (
                <div key={t.majorId}>
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="flex min-w-0 items-center gap-2 font-bold text-[#073A3B]">
                      <span className={cn("size-2.5 shrink-0 rounded-full", tone.dot)} />
                      <span className="truncate">{t.name}</span>
                    </div>
                    <span className="font-mono font-extrabold text-[#073A3B] tabular-nums">
                      {t.minVnd === t.maxVnd
                        ? formatVndShort(t.minVnd)
                        : `${formatVndShort(t.minVnd)} – ${formatVndShort(t.maxVnd)}`}
                    </span>
                  </div>
                  <div className="relative mt-2 h-3 w-full rounded-full bg-[#EDF5F6]" aria-hidden="true">
                    <div
                      className={cn("absolute top-0 h-full rounded-full transition-all", tone.bar)}
                      style={{
                        left: `${Math.min(94, leftPct)}%`,
                        width: `${Math.min(100 - Math.min(94, leftPct), widthPct)}%`,
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {durations.length > 0 && (
        <div className="rounded-3xl border border-[#CFDFE2] bg-white p-5 shadow-xs">
          <div className="border-b border-slate-100 pb-3">
            <h3 className="text-base font-extrabold text-[#073A3B]">
              Thời gian đào tạo phổ biến
            </h3>
          </div>

          <div className="mt-4 space-y-4">
            {durations.map((d, idx) => {
              const tone = COMPARE_TONES[idx % COMPARE_TONES.length];
              const widthPct = Math.max(12, Math.min(100, (d.maxYears / maxDurationYears) * 100));
              return (
                <div key={d.majorId}>
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <div className="flex min-w-0 items-center gap-2 font-bold text-[#073A3B]">
                      <span className={cn("size-2.5 shrink-0 rounded-full", tone.dot)} />
                      <span className="truncate">{d.name}</span>
                    </div>
                    <span className="shrink-0 font-mono font-extrabold text-[#073A3B] tabular-nums">
                      {formatYearsLabel(d.minYears, d.maxYears)}
                    </span>
                  </div>
                  <div className="relative mt-2 h-3 w-full rounded-full bg-[#EDF5F6]" aria-hidden="true">
                    <div
                      className={cn("h-full rounded-full transition-all", tone.bar)}
                      style={{ width: `${widthPct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
}
