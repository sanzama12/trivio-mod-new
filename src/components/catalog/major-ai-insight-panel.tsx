"use client";

import {
  LuBookOpen,
  LuBriefcase,
  LuCircleCheck,
  LuCompass,
  LuInfo,
  LuRefreshCw,
  LuSparkles,
  LuTriangleAlert,
  LuUserCheck,
} from "react-icons/lu";
import type { MajorComparisonAiInsight } from "@/domain/major-comparison";
import { COMPARE_TONES } from "@/components/compare/compare-primitives";
import { cn } from "@/lib/cn";

interface MajorAiInsightPanelProps {
  insight: MajorComparisonAiInsight | null;
  loading: boolean;
  error: string | null;
  onRetry: () => void;
}

export function MajorAiInsightPanel({
  insight,
  loading,
  error,
  onRetry,
}: MajorAiInsightPanelProps) {
  return (
    <section
      aria-label="Phân tích AI khách quan cấp ngành học"
      className="overflow-hidden rounded-3xl border border-[#CFDFE2] bg-white shadow-xs"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#CFDFE2] bg-[#F3F9FA] px-5 py-4 sm:px-6">
        <div className="flex items-start gap-3">
          <span className="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-2xl bg-[#073A3B] text-[#96D962] shadow-xs">
            <LuSparkles className="size-4.5" aria-hidden />
          </span>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-base font-extrabold text-[#073A3B] sm:text-lg">
                AI Insight — So sánh khác biệt ngành học khách quan
              </h3>
              {insight && (
                <span
                  className={cn(
                    "rounded-full border px-2.5 py-0.5 text-[10.5px] font-bold",
                    insight.generatedBy === "ai"
                      ? "border-[#BBE5C3] bg-[#E8FAE8] text-[#1D6320]"
                      : "border-sky-200 bg-sky-50 text-sky-800",
                  )}
                >
                  {insight.generatedBy === "ai"
                    ? "Phân tích AI có kiểm chứng"
                    : "Tổng hợp xác định từ Comparison Engine"}
                </span>
              )}
            </div>
            <p className="mt-0.5 text-xs text-[#486668]">
              Chỉ phân tích dựa trên dữ liệu đã chuẩn hoá từ hệ thống — không bịa mức lương hay % tăng trưởng, không áp đặt chọn ngành thay học sinh.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onRetry}
          disabled={loading}
          className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-[#CFDFE2] bg-white px-3 py-1.5 text-xs font-bold text-[#073A3B] transition-colors hover:bg-slate-50 disabled:opacity-50"
        >
          <LuRefreshCw className={cn("size-3.5", loading && "animate-spin")} aria-hidden />
          <span>{loading ? "Đang phân tích…" : "Phân tích lại"}</span>
        </button>
      </div>

      <div className="p-5 sm:p-6">
        {loading ? (
          <div className="space-y-3" role="status" aria-live="polite">
            <div className="h-4 w-2/3 animate-pulse rounded-full bg-slate-100" />
            <div className="h-4 w-full animate-pulse rounded-full bg-slate-100" />
            <div className="grid grid-cols-1 gap-3 pt-2 md:grid-cols-2">
              <div className="h-28 animate-pulse rounded-2xl bg-slate-100" />
              <div className="h-28 animate-pulse rounded-2xl bg-slate-100" />
            </div>
          </div>
        ) : error ? (
          <div
            role="alert"
            className="flex flex-col items-start justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50/80 p-4 sm:flex-row sm:items-center"
          >
            <div className="flex items-start gap-2.5 text-xs leading-relaxed text-amber-900">
              <LuTriangleAlert className="mt-0.5 size-4 shrink-0 text-amber-600" aria-hidden />
              <div>
                <p className="font-bold">AI Insight tạm thời không khả dụng</p>
                <p className="mt-0.5">{error}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={onRetry}
              className="inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-xl border border-amber-300 bg-white px-3.5 py-2 text-xs font-bold text-amber-900 hover:bg-amber-100"
            >
              <LuRefreshCw className="size-3.5" aria-hidden />
              <span>Thử lại</span>
            </button>
          </div>
        ) : insight ? (
          <div className="space-y-5">
            {/* 1. Tổng quan */}
            <div className="rounded-2xl border border-[#DCE9EA] bg-[#F8FBFC] p-4">
              <p className="text-xs font-extrabold tracking-wide text-[#0F4F50] uppercase">
                Tổng quan khác biệt giữa các ngành đang so sánh
              </p>
              <p className="mt-1.5 text-sm leading-relaxed text-slate-800">{insight.overview}</p>
            </div>

            {/* 2. Khác biệt cốt lõi + Học tập/Tố chất & Việc làm/Tài chính */}
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              <div className="rounded-2xl border border-slate-200 bg-white p-4">
                <p className="flex items-center gap-1.5 text-xs font-extrabold tracking-wide text-[#073A3B] uppercase">
                  <LuCompass className="size-4 text-[#287E29]" aria-hidden />
                  <span>Những điểm khác biệt trọng tâm</span>
                </p>
                <ul className="mt-2.5 space-y-2 text-xs leading-relaxed text-slate-700">
                  {insight.keyDifferences.map((item, i) => (
                    <li key={i} className="flex items-start gap-2">
                      <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-[#57D061]" aria-hidden />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="space-y-3">
                <div className="rounded-2xl border border-[#BBE5C3] bg-[#F4FFF6] p-4">
                  <p className="flex items-center gap-1.5 text-xs font-extrabold tracking-wide text-[#1D6320] uppercase">
                    <LuBookOpen className="size-4" aria-hidden />
                    <span>Khác biệt nội dung học tập &amp; tố chất phù hợp</span>
                  </p>
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-700">{insight.learningAndAptitudeDiff}</p>
                </div>

                <div className="rounded-2xl border border-sky-200 bg-sky-50/50 p-4">
                  <p className="flex items-center gap-1.5 text-xs font-extrabold tracking-wide text-sky-900 uppercase">
                    <LuBriefcase className="size-4 text-sky-600" aria-hidden />
                    <span>Cơ hội việc làm, học phí &amp; thu nhập tham khảo</span>
                  </p>
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-700">{insight.careerAndFinanceDiff}</p>
                </div>
              </div>
            </div>

            {/* 3. Phân tích từng ngành: Điểm mạnh, Hạn chế & Nhóm học sinh phù hợp */}
            <div>
              <p className="text-xs font-extrabold tracking-wide text-[#073A3B] uppercase">
                Điểm mạnh, lưu ý &amp; nhóm học sinh phù hợp theo từng ngành
              </p>
              <div
                className={cn(
                  "mt-2.5 grid grid-cols-1 gap-3",
                  insight.majorBreakdowns.length >= 3 ? "md:grid-cols-2 xl:grid-cols-4" : "md:grid-cols-2",
                )}
              >
                {insight.majorBreakdowns.map((b, idx) => {
                  const tone = COMPARE_TONES[idx % COMPARE_TONES.length];
                  return (
                    <div
                      key={b.majorId}
                      className={cn("flex flex-col rounded-2xl border border-slate-200 bg-white p-4", tone.header)}
                    >
                      <h4 className="text-sm font-extrabold text-[#073A3B]">{b.majorName}</h4>

                      <div className="mt-2.5 flex-1 space-y-2.5 text-xs">
                        <div>
                          <p className="font-bold text-[#1D6320]">Lợi thế ghi nhận</p>
                          <ul className="mt-1 space-y-1 text-slate-700">
                            {b.strengths.map((s, i) => (
                              <li key={i} className="flex items-start gap-1.5">
                                <LuCircleCheck className="mt-0.5 size-3.5 shrink-0 text-[#287E29]" aria-hidden />
                                <span>{s}</span>
                              </li>
                            ))}
                          </ul>
                        </div>

                        <div className="border-t border-slate-100 pt-2">
                          <p className="font-bold text-amber-800">Hạn chế / Điểm cần cân nhắc</p>
                          <ul className="mt-1 space-y-1 text-slate-600">
                            {b.limitations.map((l, i) => (
                              <li key={i} className="flex items-start gap-1.5">
                                <LuInfo className="mt-0.5 size-3.5 shrink-0 text-amber-600" aria-hidden />
                                <span>{l}</span>
                              </li>
                            ))}
                          </ul>
                        </div>

                        <div className="mt-auto rounded-xl border border-[#DCE9EA] bg-[#F8FBFC] p-2.5">
                          <p className="flex items-center gap-1 font-bold text-[#0F4F50]">
                            <LuUserCheck className="size-3.5 shrink-0 text-[#287E29]" aria-hidden />
                            <span>Phù hợp với học sinh nào?</span>
                          </p>
                          <p className="mt-1 leading-relaxed text-slate-700">{b.bestFitProfile}</p>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* 4. Dữ liệu còn thiếu cần đối chiếu & Yếu tố cần cân nhắc */}
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              <div className="rounded-2xl border border-amber-200/80 bg-amber-50/40 p-4">
                <p className="text-xs font-extrabold tracking-wide text-amber-900 uppercase">
                  Thông tin còn thiếu cần kiểm chứng thêm
                </p>
                <ul className="mt-2 space-y-1.5 text-xs leading-relaxed text-slate-700">
                  {insight.missingDataToVerify.map((item, i) => (
                    <li key={i} className="flex items-start gap-2">
                      <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-amber-500" aria-hidden />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-slate-50/60 p-4">
                <p className="text-xs font-extrabold tracking-wide text-[#073A3B] uppercase">
                  Yếu tố học sinh &amp; phụ huynh nên cân nhắc
                </p>
                <ul className="mt-2 space-y-1.5 text-xs leading-relaxed text-slate-700">
                  {insight.factorsToConsider.map((item, i) => (
                    <li key={i} className="flex items-start gap-2">
                      <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-[#0F4F50]" aria-hidden />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            {/* 5. Kết luận khách quan & Lưu ý minh bạch */}
            <div className="rounded-2xl border border-[#CFDFE2] bg-[#073A3B] p-4 text-white">
              <p className="text-xs font-extrabold tracking-wide text-[#96D962] uppercase">Kết luận định hướng mở</p>
              <p className="mt-1.5 text-sm leading-relaxed text-slate-100">{insight.conclusion}</p>
              <p className="mt-2.5 border-t border-white/15 pt-2 text-[11px] text-slate-300">
                {insight.disclaimer}
              </p>
            </div>
          </div>
        ) : null}
      </div>
    </section>
  );
}
