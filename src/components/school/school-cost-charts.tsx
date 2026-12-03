"use client";

import { useMemo } from "react";
import { LuCoins, LuInfo, LuTrendingUp, LuWallet } from "react-icons/lu";
import type { UniversityComparisonReport } from "@/domain/school-comparison";
import { COMPARE_TONES } from "@/components/compare/compare-primitives";
import { formatVndShort } from "@/lib/school-compare-utils";
import { cn } from "@/lib/cn";

const SVG_COLORS = ["#0F4F50", "#287E29", "#D97706", "#4F46E5"];

export function SchoolCostAndCutoffCharts({ report }: { report: UniversityComparisonReport }) {
  const { tuitionRanges, tuitionOverlapNote, annualEstimatedCosts, annualCostAssumption, cutoffTrends, cutoffTrendYears, cutoffTrendComparable, cutoffTrendNote } =
    report.charts;

  const maxTuitionVnd = useMemo(() => {
    if (tuitionRanges.length === 0) return 0;
    return Math.max(...tuitionRanges.map((t) => t.maxVnd), 1);
  }, [tuitionRanges]);

  const maxAnnualVnd = useMemo(() => {
    if (annualEstimatedCosts.length === 0) return 0;
    return Math.max(...annualEstimatedCosts.map((c) => c.totalMaxVnd), 1);
  }, [annualEstimatedCosts]);

  const hasAnyCutoffPoints = cutoffTrends.some((s) => s.points.length > 0);

  if (tuitionRanges.length === 0 && annualEstimatedCosts.length === 0 && !hasAnyCutoffPoints) {
    return null;
  }

  return (
    <section aria-label="Biểu đồ trực quan chi phí và điểm chuẩn cấp trường" className="space-y-5">
      {/* 1. HAI BIỂU ĐỒ TÀI CHÍNH: HỌC PHÍ CHÍNH THỨC & TỔNG CHI PHÍ DỰ KIẾN / NĂM */}
      {(tuitionRanges.length > 0 || annualEstimatedCosts.length > 0) && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          {/* Biểu đồ khoảng học phí chính thức (VNĐ/năm) */}
          {tuitionRanges.length > 0 && (
            <div className="rounded-3xl border border-[#CFDFE2] bg-white p-5 shadow-xs">
              <div className="flex items-start justify-between gap-2 border-b border-slate-100 pb-3.5">
                <div>
                  <h3 className="flex items-center gap-2 text-base font-extrabold text-[#073A3B]">
                    <LuCoins className="size-4.5 text-[#287E29]" aria-hidden />
                    <span>Khoảng học phí chính thức / năm (VNĐ)</span>
                  </h3>
                  <p className="mt-0.5 text-xs text-slate-500">
                    Biểu diễn trọn khoảng thấp nhất – cao nhất công bố; không tự lấy trung bình.
                  </p>
                </div>
                <span className="shrink-0 rounded-full border border-[#BBE5C3] bg-[#E8FAE8] px-2.5 py-0.5 text-[10.5px] font-bold text-[#1D6320]">
                  Học phí hệ thống
                </span>
              </div>

              <div className="mt-4 space-y-4">
                {tuitionRanges.map((t, idx) => {
                  const tone = COMPARE_TONES[idx % COMPARE_TONES.length];
                  const leftPct = Math.max(0, (t.minVnd / maxTuitionVnd) * 100);
                  const widthPct = Math.max(6, ((t.maxVnd - t.minVnd) / maxTuitionVnd) * 100);
                  return (
                    <div key={t.schoolId}>
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <div className="flex items-center gap-2 font-bold text-[#073A3B]">
                          <span className={cn("size-2.5 rounded-full", tone.dot)} />
                          <span>{t.shortName}</span>
                          {t.hasStrictAdvantage && (
                            <span className="rounded-full bg-[#E8FAE8] px-2 py-0.5 text-[10px] font-extrabold text-[#1D6320]">
                              Lợi thế tài chính rõ rệt
                            </span>
                          )}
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

              <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-2.5 font-mono text-[10.5px] text-slate-400">
                <span>0 VNĐ</span>
                <span>{formatVndShort(maxTuitionVnd / 2)}</span>
                <span>{formatVndShort(maxTuitionVnd)}</span>
              </div>

              {tuitionOverlapNote && (
                <p className="mt-3 flex items-start gap-1.5 rounded-xl border border-sky-200 bg-sky-50/70 px-3 py-2 text-[11.5px] leading-relaxed text-sky-900">
                  <LuInfo className="mt-0.5 size-3.5 shrink-0 text-sky-600" aria-hidden />
                  <span>{tuitionOverlapNote}</span>
                </p>
              )}
            </div>
          )}

          {/* Biểu đồ tổng chi phí học tập & sinh hoạt dự kiến / năm */}
          {annualEstimatedCosts.length > 0 && (
            <div className="rounded-3xl border border-[#CFDFE2] bg-white p-5 shadow-xs">
              <div className="flex items-start justify-between gap-2 border-b border-slate-100 pb-3.5">
                <div>
                  <h3 className="flex items-center gap-2 text-base font-extrabold text-[#073A3B]">
                    <LuWallet className="size-4.5 text-[#0F4F50]" aria-hidden />
                    <span>Tổng chi phí dự kiến / năm (Học phí + Sinh hoạt)</span>
                  </h3>
                  <p className="mt-0.5 text-xs text-slate-500">
                    Tách bạch phần học phí chính thức và phần ước tính sinh hoạt – thuê trọ – đi lại (10 tháng).
                  </p>
                </div>
                <span className="shrink-0 rounded-full border border-sky-200 bg-sky-50 px-2.5 py-0.5 text-[10.5px] font-bold text-sky-800">
                  Dữ liệu ước tính
                </span>
              </div>

              <div className="mt-4 space-y-4">
                {annualEstimatedCosts.map((c) => {
                  const tuitionPct = Math.round((c.tuitionMaxVnd / maxAnnualVnd) * 100);
                  const livingPct = Math.round(((c.livingMaxVnd + c.commuteMaxVnd) / maxAnnualVnd) * 100);
                  const housingPct = Math.round((c.housingMaxVnd / maxAnnualVnd) * 100);
                  return (
                    <div key={c.schoolId}>
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <span className="font-bold text-[#073A3B]">{c.shortName}</span>
                        <span className="font-mono font-extrabold text-[#073A3B] tabular-nums">
                          {formatVndShort(c.totalMinVnd)} – {formatVndShort(c.totalMaxVnd)}
                        </span>
                      </div>
                      <div className="mt-2 flex h-3.5 w-full overflow-hidden rounded-full bg-[#EDF5F6]" aria-hidden="true">
                        <div
                          className="h-full bg-[#0F4F50]"
                          style={{ width: `${Math.max(4, tuitionPct)}%` }}
                          title={`Học phí tối đa: ${formatVndShort(c.tuitionMaxVnd)}`}
                        />
                        <div
                          className="h-full bg-[#57D061]"
                          style={{ width: `${Math.max(4, livingPct)}%` }}
                          title={`Sinh hoạt & đi lại (10 tháng): ${formatVndShort(c.livingMaxVnd + c.commuteMaxVnd)}`}
                        />
                        <div
                          className="h-full bg-amber-400"
                          style={{ width: `${Math.max(4, housingPct)}%` }}
                          title={`Thuê trọ tham khảo (10 tháng): ${formatVndShort(c.housingMaxVnd)}`}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="mt-4 flex flex-wrap items-center gap-3 border-t border-slate-100 pt-3 text-[11px] font-semibold text-slate-600">
                <span className="inline-flex items-center gap-1.5">
                  <span className="size-2.5 rounded-sm bg-[#0F4F50]" /> Học phí chính thức
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="size-2.5 rounded-sm bg-[#57D061]" /> Sinh hoạt &amp; đi lại (ước tính)
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="size-2.5 rounded-sm bg-amber-400" /> Thuê trọ (ước tính)
                </span>
              </div>

              <p className="mt-2.5 rounded-xl bg-slate-50 px-3 py-2 text-[11px] leading-relaxed text-slate-600">
                {annualCostAssumption}
              </p>
            </div>
          )}
        </div>
      )}

      {/* 2. BIỂU ĐỒ BIẾN ĐỘNG KHOẢNG ĐIỂM CHUẨN THPT CẤP TRƯỜNG THEO NĂM (THANG 30, KHÔNG CHỌN NGÀNH) */}
      {hasAnyCutoffPoints && cutoffTrendYears.length > 0 && (
        <SchoolWideCutoffBandChart
          series={cutoffTrends}
          years={cutoffTrendYears}
          comparable={cutoffTrendComparable}
          note={cutoffTrendNote}
        />
      )}
    </section>
  );
}

function SchoolWideCutoffBandChart({
  series,
  years,
  comparable,
  note,
}: {
  series: UniversityComparisonReport["charts"]["cutoffTrends"];
  years: number[];
  comparable: boolean;
  note: string;
}) {
  const allScores = series.flatMap((s) => s.points.flatMap((p) => [p.minScore, p.maxScore]));
  const rawMin = allScores.length ? Math.min(...allScores) : 14;
  const rawMax = allScores.length ? Math.max(...allScores) : 30;
  const yMin = Math.max(10, Math.floor(rawMin - 1));
  const yMax = Math.min(30, Math.ceil(rawMax + 0.5));

  const width = 680;
  const height = 250;
  const padL = 48;
  const padR = 28;
  const padT = 22;
  const padB = 40;
  const innerW = width - padL - padR;
  const innerH = height - padT - padB;

  const xForYear = (year: number) => {
    if (years.length <= 1) return padL + innerW / 2;
    const idx = years.indexOf(year);
    return padL + (idx / (years.length - 1)) * innerW;
  };
  const yForScore = (score: number) => {
    if (yMax === yMin) return padT + innerH / 2;
    return padT + innerH - ((score - yMin) / (yMax - yMin)) * innerH;
  };

  const yTicks = [yMin, (yMin + yMax) / 2, yMax].map((v) => Math.round(v * 10) / 10);

  return (
    <div className="rounded-3xl border border-[#CFDFE2] bg-white p-5 shadow-xs">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-3.5">
        <div>
          <h3 className="flex items-center gap-2 text-base font-extrabold text-[#073A3B]">
            <LuTrendingUp className="size-4.5 text-[#287E29]" aria-hidden />
            <span>Biến động khoảng điểm chuẩn toàn trường qua các năm (THPT – Thang 30)</span>
          </h3>
          <p className="mt-0.5 text-xs text-slate-500">
            Mỗi đoạn dọc thể hiện biên độ điểm chuẩn thấp nhất – cao nhất cấp trường trong năm công bố đó.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 text-xs font-bold">
          {series.map((s, idx) => (
            <span key={s.schoolId} className="inline-flex items-center gap-1.5 text-slate-700">
              <span
                className="size-3 rounded-full"
                style={{ backgroundColor: SVG_COLORS[idx % SVG_COLORS.length] }}
              />
              <span>{s.shortName}</span>
            </span>
          ))}
        </div>
      </div>

      {!comparable && (
        <div className="mt-3 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2 text-xs font-semibold text-amber-900">
          Không thể so sánh trực tiếp cùng năm: {note}
        </div>
      )}

      <div className="mt-4 overflow-x-auto">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="h-60 w-full min-w-[460px] select-none"
          role="img"
          aria-label="Biểu đồ biên độ điểm chuẩn THPT toàn trường qua các năm"
        >
          {yTicks.map((tick) => {
            const y = yForScore(tick);
            return (
              <g key={tick}>
                <line
                  x1={padL}
                  y1={y}
                  x2={width - padR}
                  y2={y}
                  stroke="#E2E8F0"
                  strokeDasharray="4 4"
                />
                <text x={padL - 8} y={y + 4} textAnchor="end" className="fill-slate-400 text-[11px] font-semibold">
                  {tick.toFixed(1)}
                </text>
              </g>
            );
          })}

          {years.map((year) => {
            const cx = xForYear(year);
            return (
              <g key={year}>
                <text x={cx} y={height - 12} textAnchor="middle" className="fill-slate-600 text-xs font-bold">
                  Năm {year}
                </text>
              </g>
            );
          })}

          {series.map((s, sIdx) => {
            const color = SVG_COLORS[sIdx % SVG_COLORS.length];
            const offset = (sIdx - (series.length - 1) / 2) * 18;
            return (
              <g key={s.schoolId}>
                {s.points.map((pt) => {
                  const x = xForYear(pt.year) + offset;
                  const yTop = yForScore(pt.maxScore);
                  const yBot = yForScore(pt.minScore);
                  return (
                    <g key={`${s.schoolId}-${pt.year}`}>
                      <line
                        x1={x}
                        y1={yTop}
                        x2={x}
                        y2={yBot}
                        stroke={color}
                        strokeWidth={8}
                        strokeLinecap="round"
                        opacity={0.85}
                      >
                        <title>
                          {`${s.shortName} (${pt.year}): ${pt.minScore.toFixed(2)} – ${pt.maxScore.toFixed(2)} điểm`}
                        </title>
                      </line>
                      <circle cx={x} cy={yTop} r={3.5} fill="#FFFFFF" stroke={color} strokeWidth={2} />
                      <circle cx={x} cy={yBot} r={3.5} fill="#FFFFFF" stroke={color} strokeWidth={2} />
                    </g>
                  );
                })}
              </g>
            );
          })}
        </svg>
      </div>

      <p className="mt-2 rounded-xl bg-slate-50 px-3 py-2 text-[11px] leading-relaxed text-slate-600">
        {note}
      </p>
    </div>
  );
}
