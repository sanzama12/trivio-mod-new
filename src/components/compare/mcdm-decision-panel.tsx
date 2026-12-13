"use client";

import { useState } from "react";
import {
  LuChevronDown,
  LuChevronUp,
  LuRotateCcw,
  LuSlidersHorizontal,
} from "@/components/ui/icons";
import type {
  ComparisonPresetConfig,
  ComparisonPresetId,
  CutoffProbabilityEstimate,
  EffectiveScoreResult,
  McdmCriterionDefinition,
  McdmDecisionAnalysis,
  PriorityAreaCode,
  PriorityObjectCode,
  StudentScoreProfile,
} from "@/services/comparison-mcdm.engine";
import { COMPARE_TONES } from "@/lib/compare-diff";
import { cn } from "@/lib/cn";

export interface McdmDecisionPanelProps {
  title: string;
  analysis: McdmDecisionAnalysis;
  criteria: readonly McdmCriterionDefinition[];
  presets: readonly ComparisonPresetConfig[];
  userWeights: Record<string, number>;
  activePreset: ComparisonPresetId | "custom";
  onSelectPreset: (preset: ComparisonPresetConfig) => void;
  onChangeWeight: (criterionId: string, weight: number) => void;
  onResetWeights: () => void;
  /** Tuỳ chọn nhập điểm dự kiến + ưu tiên Bộ GD&ĐT (dùng cho so sánh Chương trình & Trường). */
  enableScoreInput?: boolean;
  scoreProfile?: StudentScoreProfile;
  onChangeScoreProfile?: (next: StudentScoreProfile) => void;
  effectiveScore?: EffectiveScoreResult | null;
  probabilitiesById?: Record<string, CutoffProbabilityEstimate | null>;
  /** Map màu ổn định theo thứ tự cột gốc trong bảng so sánh. */
  columnIndexById?: Record<string, number>;
  variant?: "cabin" | "classic";
}

function stabilityBadgeClass(level: McdmDecisionAnalysis["sensitivity"]["stabilityLevel"]) {
  if (level === "high") return "border-emerald-200 bg-emerald-50 text-emerald-800";
  if (level === "moderate") return "border-amber-200 bg-amber-50 text-amber-800";
  return "border-rose-200 bg-rose-50 text-rose-800";
}

function probTierClass(tier: CutoffProbabilityEstimate["tier"]) {
  if (tier === "an-toan") return "border-emerald-200 bg-emerald-50 text-emerald-800";
  if (tier === "vua-suc") return "border-sky-200 bg-sky-50 text-sky-800";
  if (tier === "thu-suc") return "border-amber-200 bg-amber-50 text-amber-800";
  return "border-rose-200 bg-rose-50 text-rose-800";
}

export function McdmDecisionPanel({
  title,
  analysis,
  criteria,
  presets,
  userWeights,
  activePreset,
  onSelectPreset,
  onChangeWeight,
  onResetWeights,
  enableScoreInput = false,
  scoreProfile,
  onChangeScoreProfile,
  effectiveScore,
  probabilitiesById,
  columnIndexById,
  variant = "cabin",
}: McdmDecisionPanelProps) {
  const isClassic = variant === "classic";
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [scoreDraft, setScoreDraft] = useState<string>(
    scoreProfile?.rawScore != null ? String(scoreProfile.rawScore) : "",
  );

  const handleScoreInputChange = (raw: string) => {
    setScoreDraft(raw);
    if (!onChangeScoreProfile) return;
    const normalized = raw.replace(",", ".").trim();
    if (!normalized) {
      onChangeScoreProfile({ ...(scoreProfile ?? { rawScore: null }), rawScore: null });
      return;
    }
    const parsed = Number(normalized);
    if (Number.isFinite(parsed) && parsed >= 10 && parsed <= 30) {
      onChangeScoreProfile({ ...(scoreProfile ?? { rawScore: null }), rawScore: parsed });
    }
  };

  const activeWeightMap = new Map(analysis.weights.map((w) => [w.criterionId, w]));

  return (
    <section
      aria-label={title}
      className={cn(
        "rounded-3xl border bg-white p-5 sm:p-6",
        isClassic
          ? "border-[#CFDFE2] shadow-card"
          : "border-2 border-[#041E42] shadow-[4px_4px_0_#041E42]",
      )}
    >
      {/* 1. Đầu mục thuật toán & kết luận nhanh */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={cn(
                "inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-extrabold tracking-wide uppercase",
                isClassic
                  ? "bg-[#073A3B] text-[#96D962]"
                  : "border border-[#041E42] bg-[#FCEB92] text-[#041E42]",
              )}
            >
              TOPSIS · Shannon Entropy · Biên Pareto
            </span>
            {analysis.comparable && (
              <span
                className={cn(
                  "inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-bold",
                  stabilityBadgeClass(analysis.sensitivity.stabilityLevel),
                )}
              >
                Độ ổn định ±20%: {analysis.sensitivity.stabilityPercent}%
              </span>
            )}
          </div>
          <h3 className="mt-2 text-base font-extrabold tracking-tight text-slate-900 sm:text-lg">
            {analysis.headline}
          </h3>
          <p className="mt-1 text-xs leading-relaxed text-slate-600 sm:text-[13px]">
            {analysis.explanation}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowAdvanced((v) => !v)}
            aria-expanded={showAdvanced}
            className={cn(
              "inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-xl border px-3 text-xs font-bold transition-colors",
              showAdvanced
                ? isClassic
                  ? "border-[#41A336] bg-[#E8FFD4] text-[#073A3B]"
                  : "border-[#041E42] bg-[#E8F4FF] text-[#041E42]"
                : "border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100",
            )}
          >
            <LuSlidersHorizontal className="size-3.5" aria-hidden />
            <span>Tùy chỉnh trọng số &amp; Ma trận Entropy</span>
            {showAdvanced ? (
              <LuChevronUp className="size-3.5" aria-hidden />
            ) : (
              <LuChevronDown className="size-3.5" aria-hidden />
            )}
          </button>
        </div>
      </div>

      {/* 2. Thanh nhập điểm dự kiến & ưu tiên Bộ GD&ĐT (tính xác suất Student-t) */}
      {enableScoreInput && onChangeScoreProfile && (
        <div
          className={cn(
            "mt-4 flex flex-col gap-2.5 rounded-2xl border p-3.5 sm:flex-row sm:flex-wrap sm:items-center",
            isClassic
              ? "border-[#D8E7EA] bg-[#F4FAFA]"
              : "border-[#CFE0F5] bg-[#F3F8FF]",
          )}
        >
          <span className="text-xs font-extrabold text-slate-800">
            Tính xác suất đỗ cá nhân (Student-t):
          </span>

          <div className="flex flex-wrap items-center gap-2">
            <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700">
              <span>Điểm thi</span>
              <input
                type="text"
                inputMode="decimal"
                value={scoreDraft}
                onChange={(e) => handleScoreInputChange(e.target.value)}
                placeholder="VD: 25.5"
                aria-label="Điểm thi THPT dự kiến (thang 30)"
                className="h-8.5 w-24 rounded-lg border border-slate-300 bg-white px-2.5 text-xs font-bold text-slate-900 tabular-nums focus:border-primary-500 focus:outline-none"
              />
            </label>

            <select
              aria-label="Khu vực ưu tiên"
              value={scoreProfile?.area ?? "KV3"}
              onChange={(e) =>
                onChangeScoreProfile({
                  ...(scoreProfile ?? { rawScore: null }),
                  area: e.target.value as PriorityAreaCode,
                })
              }
              className="h-8.5 rounded-lg border border-slate-300 bg-white px-2 text-xs font-semibold text-slate-700 focus:border-primary-500 focus:outline-none"
            >
              <option value="KV3">KV3 (+0)</option>
              <option value="KV2">KV2 (+0.25)</option>
              <option value="KV2-NT">KV2-NT (+0.5)</option>
              <option value="KV1">KV1 (+0.75)</option>
            </select>

            <select
              aria-label="Đối tượng ưu tiên"
              value={scoreProfile?.object ?? "NONE"}
              onChange={(e) =>
                onChangeScoreProfile({
                  ...(scoreProfile ?? { rawScore: null }),
                  object: e.target.value as PriorityObjectCode,
                })
              }
              className="h-8.5 rounded-lg border border-slate-300 bg-white px-2 text-xs font-semibold text-slate-700 focus:border-primary-500 focus:outline-none"
            >
              <option value="NONE">Không UT (+0)</option>
              <option value="UT2">Đối tượng UT2 (+1.0)</option>
              <option value="UT1">Đối tượng UT1 (+2.0)</option>
            </select>

            {scoreDraft && (
              <button
                type="button"
                onClick={() => handleScoreInputChange("")}
                className="cursor-pointer rounded-lg px-2 py-1 text-[11px] font-bold text-rose-600 hover:bg-rose-50"
              >
                Xóa điểm
              </button>
            )}
          </div>

          {effectiveScore && (
            <span className="ml-auto inline-flex items-center rounded-lg border border-emerald-200 bg-white px-2.5 py-1 text-xs font-extrabold text-emerald-800 tabular-nums">
              Điểm XT: {effectiveScore.effectiveScore.toFixed(2)}đ
              {effectiveScore.appliedPriority > 0
                ? ` (ưu tiên +${effectiveScore.appliedPriority.toFixed(2)}đ)`
                : ""}
            </span>
          )}
        </div>
      )}

      {/* 3. Các preset chiến lược 1 chạm */}
      <div className="mt-3.5 flex flex-wrap items-center gap-1.5">
        <span className="mr-1 text-[11px] font-bold tracking-wide text-slate-500 uppercase">
          Chiến lược ưu tiên:
        </span>
        {presets.map((preset) => {
          const active = activePreset === preset.id;
          return (
            <button
              key={preset.id}
              type="button"
              onClick={() => onSelectPreset(preset)}
              title={preset.description}
              className={cn(
                "cursor-pointer rounded-full border px-3 py-1 text-xs font-bold transition-all",
                active
                  ? isClassic
                    ? "border-[#073A3B] bg-[#073A3B] text-[#96D962]"
                    : "border-[#041E42] bg-[#041E42] text-[#FCEB92]"
                  : "border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50",
              )}
            >
              {preset.label}
            </button>
          );
        })}
        {activePreset === "custom" && (
          <button
            type="button"
            onClick={onResetWeights}
            className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-bold text-slate-600 hover:bg-slate-100"
          >
            <LuRotateCcw className="size-3" aria-hidden />
            Đặt lại mặc định
          </button>
        )}
      </div>

      {/* 4. Thẻ xếp hạng TOPSIS + Biên Pareto + Giải thích XAI từng phương án */}
      {analysis.comparable && analysis.rankings.length >= 2 && (
        <div
          className={cn(
            "mt-4 grid grid-cols-1 gap-3",
            analysis.rankings.length === 2 ? "md:grid-cols-2" : "md:grid-cols-3",
          )}
        >
          {analysis.rankings.map((item) => {
            const origIdx = columnIndexById?.[item.id] ?? item.rank - 1;
            const tone = COMPARE_TONES[origIdx % COMPARE_TONES.length];
            const prob = probabilitiesById?.[item.id] ?? null;
            const isTop = item.rank === 1;

            return (
              <div
                key={item.id}
                className={cn(
                  "flex flex-col justify-between rounded-2xl border p-4 transition-all",
                  tone.header,
                  isTop
                    ? isClassic
                      ? "border-[#57D061] bg-[#F8FFF5]"
                      : "border-[#041E42] bg-[#FFFDF2]"
                    : "border-slate-200 bg-white",
                )}
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span
                          className={cn(
                            "inline-flex items-center rounded-md px-2 py-0.5 font-mono text-[11px] font-black",
                            isTop
                              ? isClassic
                                ? "bg-[#073A3B] text-[#96D962]"
                                : "bg-[#041E42] text-[#FCEB92]"
                              : "bg-slate-100 text-slate-700",
                          )}
                        >
                          #{item.rank}
                        </span>
                        <span
                          title={item.paretoSummary}
                          className={cn(
                            "inline-flex items-center rounded-full border px-2 py-0.5 text-[10.5px] font-bold",
                            item.paretoStatus === "optimal"
                              ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                              : "border-amber-200 bg-amber-50 text-amber-800",
                          )}
                        >
                          {item.paretoStatus === "optimal" ? "Tối ưu Pareto" : "Bị trội Pareto"}
                        </span>
                      </div>
                      <h4 className="mt-1.5 line-clamp-2 text-sm font-extrabold text-slate-900">
                        {item.label}
                      </h4>
                      {item.subtitle && (
                        <p className="text-[11px] font-medium text-slate-500">{item.subtitle}</p>
                      )}
                    </div>

                    <div className="shrink-0 text-right">
                      <span className="block text-[10px] font-bold tracking-wide text-slate-500 uppercase">
                        TOPSIS C*
                      </span>
                      <strong className="text-xl font-black text-slate-900 tabular-nums">
                        {item.scorePercent.toFixed(1)}
                      </strong>
                      <span className="text-[11px] font-semibold text-slate-500">/100</span>
                    </div>
                  </div>

                  {/* Thanh điểm C* */}
                  <div className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-slate-100">
                    <div
                      className={cn("h-full rounded-full transition-all duration-300", tone.bar)}
                      style={{ width: `${Math.max(4, Math.min(100, item.scorePercent))}%` }}
                    />
                  </div>

                  {/* Xác suất trúng tuyển Student-t nếu có */}
                  {prob && (
                    <div className="mt-3 flex flex-wrap items-center justify-between gap-1.5 rounded-xl border border-slate-200/80 bg-slate-50/80 px-2.5 py-2 text-[11px]">
                      {prob.probability !== null ? (
                        <>
                          <span className="font-semibold text-slate-700">
                            Xác suất đỗ (Student-t):
                          </span>
                          <span
                            className={cn(
                              "rounded-full border px-2 py-0.5 font-extrabold tabular-nums",
                              probTierClass(prob.tier),
                            )}
                          >
                            {Math.round(prob.probability * 100)}% · {prob.tierLabelVi}
                          </span>
                        </>
                      ) : (
                        <>
                          <span className="font-semibold text-slate-600">
                            Dự báo ĐC (dải 80%):
                          </span>
                          <span className="font-bold text-slate-800 tabular-nums">
                            {prob.predictedCutoff.toFixed(2)} ({prob.interval80[0].toFixed(1)}–{prob.interval80[1].toFixed(1)})
                          </span>
                        </>
                      )}
                    </div>
                  )}

                  {/* Giải thích XAI: đóng góp theo từng tiêu chí hoạt động */}
                  <div className="mt-3 space-y-1.5">
                    {item.contributions.slice(0, 5).map((c) => (
                      <div key={c.criterionId} className="text-[11px]">
                        <div className="flex items-center justify-between gap-2">
                          <span className="truncate font-semibold text-slate-700">
                            {c.shortLabel}{" "}
                            <span className="font-normal text-slate-400">
                              ({Math.round(c.weight * 100)}%)
                            </span>
                          </span>
                          <span
                            className={cn(
                              "shrink-0 font-bold tabular-nums",
                              c.isImputed ? "italic text-slate-400" : "text-slate-800",
                            )}
                          >
                            {c.isImputed ? "Thiếu DL" : c.displayValue}
                          </span>
                        </div>
                        <div className="mt-0.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                          <div
                            className={cn(
                              "h-full rounded-full",
                              c.isImputed
                                ? "bg-slate-300"
                                : c.relativeScore >= 65
                                  ? "bg-emerald-500"
                                  : c.relativeScore >= 35
                                    ? "bg-sky-500"
                                    : "bg-amber-400",
                            )}
                            style={{ width: `${Math.max(6, c.relativeScore)}%` }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Chú thích Pareto & độ phủ dữ liệu */}
                <div className="mt-3 space-y-1 border-t border-slate-100 pt-2.5 text-[11px] text-slate-600">
                  {item.paretoStatus === "dominated" && (
                    <p className="font-semibold text-amber-800">{item.paretoSummary}</p>
                  )}
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[10.5px] text-slate-500 tabular-nums">
                    <span>
                      D+ = {item.distanceToIdeal.toFixed(3)} · D- = {item.distanceToAntiIdeal.toFixed(3)}
                    </span>
                    <span>
                      Đủ dữ liệu: <strong>{item.dataCoveragePercent}%</strong>
                    </span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* 5. Khu vực mở rộng: Thanh trượt trọng số trực tiếp + Ma trận Entropy & Độ nhạy ±20% */}
      {showAdvanced && (
        <div className="mt-5 space-y-4 border-t border-slate-200 pt-4">
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            {/* Sliders điều chỉnh ưu tiên */}
            <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4">
              <div className="flex items-center justify-between gap-2">
                <h4 className="text-xs font-extrabold tracking-wide text-slate-800 uppercase">
                  Điều chỉnh mức ưu tiên cá nhân (0 = tắt · 5 = rất quan trọng)
                </h4>
                <button
                  type="button"
                  onClick={onResetWeights}
                  className="cursor-pointer text-[11px] font-bold text-primary-700 hover:underline"
                >
                  Đặt lại
                </button>
              </div>
              <div className="mt-3 space-y-2.5">
                {criteria.map((c) => {
                  const weightDetail = activeWeightMap.get(c.id);
                  const currentVal = userWeights[c.id] ?? c.defaultUserWeight;
                  return (
                    <div key={c.id} className="space-y-1">
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-bold text-slate-800" title={c.description}>
                          {c.shortLabel}{" "}
                          <span className="text-[10.5px] font-normal text-slate-500">
                            ({c.direction === "benefit" ? "cao hơn tốt hơn" : "thấp hơn tốt hơn"})
                          </span>
                        </span>
                        <span className="font-mono text-xs font-extrabold text-slate-900 tabular-nums">
                          {currentVal.toFixed(1)}/5
                          {weightDetail?.active ? (
                            <span className="ml-1.5 text-[10.5px] font-semibold text-primary-700">
                              → {Math.round(weightDetail.combinedWeight * 100)}%
                            </span>
                          ) : null}
                        </span>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={5}
                        step={0.5}
                        value={currentVal}
                        onChange={(e) => onChangeWeight(c.id, Number(e.target.value))}
                        aria-label={`Trọng số ưu tiên cho ${c.shortLabel}`}
                        className="h-1.5 w-full cursor-pointer accent-primary-600"
                      />
                      {weightDetail && !weightDetail.active && weightDetail.inactiveReason && (
                        <p className="text-[10.5px] text-slate-500">{weightDetail.inactiveReason}</p>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Bảng minh bạch Shannon Entropy & Kiểm định độ nhạy */}
            <div className="rounded-2xl border border-slate-200 bg-white p-4">
              <h4 className="text-xs font-extrabold tracking-wide text-slate-800 uppercase">
                Bảng Trọng số Shannon Entropy &amp; Kiểm định Độ nhạy (±20%)
              </h4>
              <p className="mt-1 text-[11px] leading-relaxed text-slate-600">
                {analysis.sensitivity.summary}
              </p>
              <div className="mt-3 overflow-x-auto">
                <table className="w-full border-collapse text-left text-[11px] tabular-nums">
                  <thead>
                    <tr className="border-b border-slate-200 text-slate-500">
                      <th className="py-1.5 pr-2 font-bold">Tiêu chí</th>
                      <th className="px-2 py-1.5 text-right font-bold">Entropy e</th>
                      <th className="px-2 py-1.5 text-right font-bold">Khách quan</th>
                      <th className="py-1.5 pl-2 text-right font-bold">Trọng số w</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {analysis.weights.map((w) => (
                      <tr key={w.criterionId} className={!w.active ? "text-slate-400" : "text-slate-800"}>
                        <td className="py-1.5 pr-2 font-semibold">{w.shortLabel}</td>
                        <td className="px-2 py-1.5 text-right font-mono">
                          {w.active ? w.entropy.toFixed(3) : "—"}
                        </td>
                        <td className="px-2 py-1.5 text-right font-mono">
                          {w.active ? `${(w.objectiveWeight * 100).toFixed(1)}%` : "0%"}
                        </td>
                        <td className="py-1.5 pl-2 text-right font-mono font-extrabold">
                          {w.active ? `${(w.combinedWeight * 100).toFixed(1)}%` : "0%"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
