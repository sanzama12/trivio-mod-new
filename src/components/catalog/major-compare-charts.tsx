"use client";

import { useMemo } from "react";
import { LuBriefcase, LuClock, LuCoins, LuInfo } from "react-icons/lu";
import type { MajorComparisonReport } from "@/domain/major-comparison";
import { COMPARE_TONES } from "@/components/compare/compare-primitives";
import { formatVndShort } from "@/lib/school-compare-utils";
import { cn } from "@/lib/cn";

function formatYearsLabel(minYears: number, maxYears: number): string {
  const fmt = (n: number) => n.toLocaleString("vi-VN", { maximumFractionDigits: 1 });
  return minYears === maxYears ? `${fmt(minYears)} năm` : `${fmt(minYears)} – ${fmt(maxYears)} năm`;
}

/**
 * Biểu đồ định lượng cấp ngành (Mục 9):
 * - Chỉ trực quan hoá các tiêu chí định lượng có dữ liệu thực tế:
 *   1. Khoảng học phí tham khảo / năm (VNĐ/năm)
 *   2. Thời gian đào tạo phổ biến (năm)
 *   3. Khoảng mức lương tham khảo (VNĐ/tháng) — CHỈ vẽ khi đủ dữ liệu khảo sát tương thích năm & khu vực.
 * - Tuyệt đối KHÔNG vẽ biểu đồ radar hay điểm số độ khó/tố chất/nhu cầu chủ quan.
 */
export function MajorCompareCharts({ report }: { report: MajorComparisonReport }) {
  const { tuitionRanges, tuitionNote, durations, salaries, salaryComparable, salaryNote } = report.charts;

  const maxTuitionVnd = useMemo(() => {
    if (tuitionRanges.length === 0) return 0;
    return Math.max(...tuitionRanges.map((t) => t.maxVnd), 1);
  }, [tuitionRanges]);

  const maxDurationYears = useMemo(() => {
    if (durations.length === 0) return 0;
    return Math.max(...durations.map((d) => d.maxYears), 6);
  }, [durations]);

  const canRenderSalaryBars = salaries.length >= 2 && salaryComparable;

  const maxSalaryVnd = useMemo(() => {
    if (!canRenderSalaryBars) return 0;
    const nums = salaries.flatMap((s) =>
      [s.entryMinVnd, s.entryMaxVnd, s.expMinVnd, s.expMaxVnd].filter((v): v is number => typeof v === "number" && v > 0),
    );
    return nums.length > 0 ? Math.max(...nums, 1) : 0;
  }, [canRenderSalaryBars, salaries]);

  if (tuitionRanges.length === 0 && durations.length === 0 && !canRenderSalaryBars && !salaryNote) {
    return null;
  }

  return (
    <section aria-label="Biểu đồ định lượng tham khảo cấp ngành học" className="space-y-5">
      {(tuitionRanges.length > 0 || durations.length > 0) && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          {/* 1. Khoảng học phí tham khảo / năm (VNĐ/năm) */}
          {tuitionRanges.length > 0 && (
            <div className="rounded-3xl border border-[#CFDFE2] bg-white p-5 shadow-xs">
              <div className="flex items-start justify-between gap-2 border-b border-slate-100 pb-3.5">
                <div>
                  <h3 className="flex items-center gap-2 text-base font-extrabold text-[#073A3B]">
                    <LuCoins className="size-4.5 text-[#287E29]" aria-hidden />
                    <span>Khoảng học phí tham khảo / năm (VNĐ)</span>
                  </h3>
                  <p className="mt-0.5 text-xs text-slate-500">
                    Tổng hợp trọn khoảng thấp nhất – cao nhất từ các trường đào tạo trên hệ thống.
                  </p>
                </div>
                <span className="shrink-0 rounded-full border border-[#BBE5C3] bg-[#E8FAE8] px-2.5 py-0.5 text-[10.5px] font-bold text-[#1D6320]">
                  VNĐ/năm
                </span>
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
                          <span className="shrink-0 rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600">
                            {t.programCount} CT
                          </span>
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

              {tuitionNote && (
                <p className="mt-3 flex items-start gap-1.5 rounded-xl border border-sky-200 bg-sky-50/70 px-3 py-2 text-[11.5px] leading-relaxed text-sky-900">
                  <LuInfo className="mt-0.5 size-3.5 shrink-0 text-sky-600" aria-hidden />
                  <span>{tuitionNote}</span>
                </p>
              )}
            </div>
          )}

          {/* 2. Thời gian đào tạo phổ biến (năm) */}
          {durations.length > 0 && (
            <div className="rounded-3xl border border-[#CFDFE2] bg-white p-5 shadow-xs">
              <div className="flex items-start justify-between gap-2 border-b border-slate-100 pb-3.5">
                <div>
                  <h3 className="flex items-center gap-2 text-base font-extrabold text-[#073A3B]">
                    <LuClock className="size-4.5 text-[#0F4F50]" aria-hidden />
                    <span>Thời gian đào tạo phổ biến (năm)</span>
                  </h3>
                  <p className="mt-0.5 text-xs text-slate-500">
                    Bậc đại học chuẩn; thời gian học ngắn hơn không đồng nghĩa ngành tốt hơn.
                  </p>
                </div>
                <span className="shrink-0 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-[10.5px] font-bold text-slate-700">
                  Đơn vị: Năm
                </span>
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

              <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-2.5 font-mono text-[10.5px] text-slate-400">
                <span>0 năm</span>
                <span>{(maxDurationYears / 2).toFixed(1)} năm</span>
                <span>{maxDurationYears.toFixed(1)} năm</span>
              </div>

              <p className="mt-3 rounded-xl bg-slate-50 px-3 py-2 text-[11px] leading-relaxed text-slate-600">
                Các ngành kỹ thuật, kiến trúc, dược thường đào tạo 4,5–5 năm; y khoa/răng hàm mặt từ 6 năm; phần lớn ngành cử nhân khác khoảng 4 năm tuỳ chương trình từng trường.
              </p>
            </div>
          )}
        </div>
      )}

      {/* 3. Khoảng mức lương tham khảo (CHỈ vẽ thanh định lượng khi cùng bối cảnh khảo sát & >= 2 ngành có số liệu) */}
      <div className="rounded-3xl border border-[#CFDFE2] bg-white p-5 shadow-xs">
        <div className="flex flex-wrap items-start justify-between gap-2 border-b border-slate-100 pb-3.5">
          <div>
            <h3 className="flex items-center gap-2 text-base font-extrabold text-[#073A3B]">
              <LuBriefcase className="size-4.5 text-[#287E29]" aria-hidden />
              <span>Khoảng mức lương tham khảo theo kinh nghiệm (VNĐ/tháng)</span>
            </h3>
            <p className="mt-0.5 text-xs text-slate-500">
              Chỉ vẽ biểu đồ so sánh khi các ngành có dữ liệu khảo sát tương thích năm &amp; khu vực — tuyệt đối không ước đoán hay cam kết thu nhập.
            </p>
          </div>
          <span
            className={cn(
              "shrink-0 rounded-full border px-2.5 py-0.5 text-[10.5px] font-bold",
              canRenderSalaryBars
                ? "border-sky-200 bg-sky-50 text-sky-800"
                : "border-slate-200 bg-slate-100 text-slate-600",
            )}
          >
            {canRenderSalaryBars ? "Khảo sát tương thích" : "Chưa đủ dữ liệu tương thích"}
          </span>
        </div>

        {canRenderSalaryBars && maxSalaryVnd > 0 ? (
          <div className="mt-4 space-y-5">
            {salaries.map((s, idx) => {
              const tone = COMPARE_TONES[idx % COMPARE_TONES.length];
              return (
                <div key={s.majorId} className="space-y-2 rounded-2xl border border-slate-100 bg-[#F8FBFC] p-3.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-xs font-extrabold text-[#073A3B]">
                      <span className={cn("size-2.5 rounded-full", tone.dot)} />
                      <span>{s.name}</span>
                    </div>
                    <span className="text-[11px] font-semibold text-slate-500">
                      {s.surveyRegion ? `Khu vực: ${s.surveyRegion}` : ""}
                      {s.surveyYear ? `${s.surveyRegion ? " · " : ""}Năm ${s.surveyYear}` : ""}
                    </span>
                  </div>

                  {s.entryMinVnd !== null && s.entryMaxVnd !== null && (
                    <div>
                      <div className="flex items-center justify-between text-[11.5px]">
                        <span className="font-semibold text-slate-600">Mới tốt nghiệp</span>
                        <span className="font-mono font-bold text-[#073A3B]">
                          {formatVndShort(s.entryMinVnd)} – {formatVndShort(s.entryMaxVnd)}/tháng
                        </span>
                      </div>
                      <div className="relative mt-1 h-2.5 w-full rounded-full bg-slate-200/70" aria-hidden="true">
                        <div
                          className="absolute top-0 h-full rounded-full bg-[#57D061]"
                          style={{
                            left: `${Math.min(92, (s.entryMinVnd / maxSalaryVnd) * 100)}%`,
                            width: `${Math.max(6, ((s.entryMaxVnd - s.entryMinVnd) / maxSalaryVnd) * 100)}%`,
                          }}
                        />
                      </div>
                    </div>
                  )}

                  {s.expMinVnd !== null && s.expMaxVnd !== null && (
                    <div>
                      <div className="flex items-center justify-between text-[11.5px]">
                        <span className="font-semibold text-slate-600">Có kinh nghiệm (3–5 năm+)</span>
                        <span className="font-mono font-bold text-[#073A3B]">
                          {formatVndShort(s.expMinVnd)} – {formatVndShort(s.expMaxVnd)}/tháng
                        </span>
                      </div>
                      <div className="relative mt-1 h-2.5 w-full rounded-full bg-slate-200/70" aria-hidden="true">
                        <div
                          className="absolute top-0 h-full rounded-full bg-[#0F4F50]"
                          style={{
                            left: `${Math.min(92, (s.expMinVnd / maxSalaryVnd) * 100)}%`,
                            width: `${Math.max(6, ((s.expMaxVnd - s.expMinVnd) / maxSalaryVnd) * 100)}%`,
                          }}
                        />
                      </div>
                    </div>
                  )}
                </div>
              );
            })}

            <p className="rounded-xl bg-slate-50 px-3 py-2 text-[11px] leading-relaxed text-slate-600">
              {salaryNote}
            </p>
          </div>
        ) : (
          <div className="mt-4 flex items-start gap-2.5 rounded-2xl border border-slate-200 bg-[#F8FBFC] p-4 text-xs leading-relaxed text-slate-600">
            <LuInfo className="mt-0.5 size-4 shrink-0 text-[#0F4F50]" aria-hidden />
            <div>
              <p className="font-bold text-[#073A3B]">Không hiển thị biểu đồ thanh mức lương để đảm bảo độ trung thực dữ liệu</p>
              <p className="mt-1">{salaryNote}</p>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
