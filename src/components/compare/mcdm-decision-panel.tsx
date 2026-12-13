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
  enableScoreInput?: boolean;
  scoreProfile?: StudentScoreProfile;
  onChangeScoreProfile?: (next: StudentScoreProfile) => void;
  effectiveScore?: EffectiveScoreResult | null;
  probabilitiesById?: Record<string, CutoffProbabilityEstimate | null>;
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
        "rounded-2xl border bg-white p-3.5 sm:p-4",
        isClassic
          ? "border-[#CFDFE2] shadow-xs"
          : "border-2 border-[#041E42] shadow-[3px_3px_0_#041E42]",
      )}
    >
      {/* Hàng 1: Tiêu đề cực gọn + Preset + Nút mở rộng thuật toán */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <span
            className={cn(
              "inline-flex items-center rounded-md px-2 py-0.5 text-[11px] font-extrabold",
              isClassic
                ? "bg-[#073A3B] text-[#96D962]"
                : "border border-[#041E42] bg-[#FCEB92] text-[#041E42]",
            )}
          >
            Gợi ý TOPSIS
          </span>
          {analysis.comparable && (
            <span
              title={analysis.sensitivity.summary}
              className={cn(
                "inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-bold tabular-nums",
                stabilityBadgeClass(analysis.sensitivity.stabilityLevel),
              )}
            >
              Ổn định {analysis.sensitivity.stabilityPercent}%
            </span>
          )}
          <div className="flex flex-wrap items-center gap-1">
            {presets.map((preset) => {
              const active = activePreset === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => onSelectPreset(preset)}
                  title={preset.description}
                  className={cn(
                    "cursor-pointer rounded-full border px-2.5 py-0.5 text-[11px] font-bold transition-colors",
                    active
                      ? isClassic
                        ? "border-[#073A3B] bg-[#073A3B] text-white"
                        : "border-[#041E42] bg-[#041E42] text-[#FCEB92]"
                      : "border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100",
                  )}
                >
                  {preset.label}
                </button>
              );
            })}
          </div>
        </div>

        <button
          type="button"
          onClick={() => setShowAdvanced((v) => !v)}
          aria-expanded={showAdvanced}
          className={cn(
            "inline-flex h-8 cursor-pointer items-center gap-1 rounded-lg border px-2.5 text-[11px] font-bold transition-colors",
            showAdvanced
              ? isClassic
                ? "border-[#41A336] bg-[#E8FFD4] text-[#073A3B]"
                : "border-[#041E42] bg-[#E8F4FF] text-[#041E42]"
              : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50",
          )}
        >
          <LuSlidersHorizontal className="size-3.5" aria-hidden />
          <span>{showAdvanced ? "Thu gọn" : "Tùy chỉnh & Entropy"}</span>
          {showAdvanced ? <LuChevronUp className="size-3" aria-hidden /> : <LuChevronDown className="size-3" aria-hidden />}
        </button>
      </div>

      {/* Hàng 2 (tùy chọn): Ô nhập điểm 1 dòng gọn */}
      {enableScoreInput && onChangeScoreProfile && (
        <div className="mt-2.5 flex flex-wrap items-center gap-2 rounded-xl bg-slate-50/90 px-3 py-2 text-xs">
          <span className="font-bold text-slate-700">Điểm thi của bạn:</span>
          <input
            type="text"
            inputMode="decimal"
            value={scoreDraft}
            onChange={(e) => handleScoreInputChange(e.target.value)}
            placeholder="VD: 25.5"
            aria-label="Điểm thi THPT dự kiến (thang 30)"
            className="h-7.5 w-20 rounded-lg border border-slate-300 bg-white px-2 text-xs font-bold text-slate-900 tabular-nums focus:border-primary-500 focus:outline-none"
          />
          <select
            aria-label="Khu vực ưu tiên"
            value={scoreProfile?.area ?? "KV3"}
            onChange={(e) =>
              onChangeScoreProfile({
                ...(scoreProfile ?? { rawScore: null }),
                area: e.target.value as PriorityAreaCode,
              })
            }
            className="h-7.5 rounded-lg border border-slate-300 bg-white px-1.5 text-xs font-semibold text-slate-700"
          >
            <option value="KV3">KV3</option>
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
            className="h-7.5 rounded-lg border border-slate-300 bg-white px-1.5 text-xs font-semibold text-slate-700"
          >
            <option value="NONE">Không UT</option>
            <option value="UT2">UT2 (+1)</option>
            <option value="UT1">UT1 (+2)</option>
          </select>
          {scoreDraft && (
            <button
              type="button"
              onClick={() => handleScoreInputChange("")}
              className="cursor-pointer text-[11px] font-bold text-rose-600 hover:underline"
            >
              Xóa
            </button>
          )}
          {effectiveScore && (
            <span className="ml-auto rounded-md bg-emerald-50 px-2 py-0.5 text-[11px] font-extrabold text-emerald-800 tabular-nums">
              Điểm XT: {effectiveScore.effectiveScore.toFixed(2)}đ
            </span>
          )}
        </div>
      )}

      {/* Hàng 3: Dải thẻ xếp hạng siêu gọn (1 ánh nhìn ra ngay #1, điểm, Pareto, xác suất đỗ) */}
      {analysis.comparable && analysis.rankings.length >= 2 && (
        <div
          className={cn(
            "mt-3 grid grid-cols-1 gap-2.5",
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
                  "rounded-xl border px-3.5 py-2.5",
                  tone.header,
                  isTop
                    ? isClassic
                      ? "border-[#57D061] bg-[#F8FFF5]"
                      : "border-[#041E42] bg-[#FFFDF2]"
                    : "border-slate-200 bg-white",
                )}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-1.5">
                    <span
                      className={cn(
                        "shrink-0 rounded px-1.5 py-0.5 font-mono text-[11px] font-black",
                        isTop
                          ? isClassic
                            ? "bg-[#073A3B] text-[#96D962]"
                            : "bg-[#041E42] text-[#FCEB92]"
                          : "bg-slate-100 text-slate-600",
                      )}
                    >
                      #{item.rank}
                    </span>
                    <span className="truncate text-xs font-extrabold text-slate-900 sm:text-[13px]" title={item.label}>
                      {item.label}
                    </span>
                  </div>
                  <strong className="shrink-0 text-base font-black text-slate-900 tabular-nums">
                    {item.scorePercent.toFixed(1)}
                    <span className="text-[10px] font-semibold text-slate-400">/100</span>
                  </strong>
                </div>

                <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                  <div
                    className={cn("h-full rounded-full transition-all duration-300", tone.bar)}
                    style={{ width: `${Math.max(5, Math.min(100, item.scorePercent))}%` }}
                  />
                </div>

                <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[10.5px]">
                  <span
                    title={item.paretoSummary}
                    className={cn(
                      "rounded-full border px-2 py-0.5 font-bold",
                      item.paretoStatus === "optimal"
                        ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                        : "border-amber-200 bg-amber-50 text-amber-800",
                    )}
                  >
                    {item.paretoStatus === "optimal" ? "Tối ưu Pareto" : "Bị trội"}
                  </span>
                  {prob && prob.probability !== null && (
                    <span className={cn("rounded-full border px-2 py-0.5 font-bold tabular-nums", probTierClass(prob.tier))}>
                      Đỗ ~{Math.round(prob.probability * 100)}%
                    </span>
                  )}
                  {item.topStrengths[0] && (
                    <span className="truncate text-slate-500">
                      Mạnh: <strong className="text-slate-700">{item.topStrengths[0]}</strong>
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Khu vực mở rộng theo yêu cầu: XAI chi tiết + Thanh trượt trọng số + Ma trận Shannon Entropy */}
      {showAdvanced && (
        <div className="mt-4 space-y-4 border-t border-slate-200 pt-4">
          {/* Phân rã XAI & khoảng cách TOPSIS D+/D- */}
          {analysis.comparable && analysis.rankings.length >= 2 && (
            <div
              className={cn(
                "grid grid-cols-1 gap-3",
                analysis.rankings.length === 2 ? "md:grid-cols-2" : "md:grid-cols-3",
              )}
            >
              {analysis.rankings.map((item) => (
                <div key={`xai-${item.id}`} className="rounded-xl border border-slate-200 bg-slate-50/60 p-3">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="truncate font-extrabold text-slate-900">
                      #{item.rank} {item.label}
                    </span>
                    <span className="shrink-0 font-mono text-[10.5px] text-slate-500 tabular-nums">
                      D+ {item.distanceToIdeal.toFixed(3)} · D- {item.distanceToAntiIdeal.toFixed(3)}
                    </span>
                  </div>
                  <div className="mt-2 space-y-1.5">
                    {item.contributions.map((c) => (
                      <div key={c.criterionId} className="text-[11px]">
                        <div className="flex items-center justify-between gap-2">
                          <span className="truncate text-slate-600">
                            {c.shortLabel} ({Math.round(c.weight * 100)}%)
                          </span>
                          <span className={cn("font-bold tabular-nums", c.isImputed ? "italic text-slate-400" : "text-slate-800")}>
                            {c.isImputed ? "Thiếu DL" : c.displayValue}
                          </span>
                        </div>
                        <div className="mt-0.5 h-1 w-full overflow-hidden rounded-full bg-slate-200/70">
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
                  {item.paretoStatus === "dominated" && (
                    <p className="mt-2 text-[10.5px] font-semibold text-amber-800">{item.paretoSummary}</p>
                  )}
                </div>
              ))}
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            {/* Thanh trượt trọng số */}
            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
              <div className="flex items-center justify-between gap-2">
                <h4 className="text-xs font-extrabold text-slate-800 uppercase">Tùy chỉnh trọng số (0–5)</h4>
                <button
                  type="button"
                  onClick={onResetWeights}
                  className="inline-flex cursor-pointer items-center gap-1 text-[11px] font-bold text-primary-700 hover:underline"
                >
                  <LuRotateCcw className="size-3" aria-hidden />
                  Đặt lại
                </button>
              </div>
              <div className="mt-2.5 space-y-2">
                {criteria.map((c) => {
                  const weightDetail = activeWeightMap.get(c.id);
                  const currentVal = userWeights[c.id] ?? c.defaultUserWeight;
                  return (
                    <div key={c.id} className="space-y-0.5">
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-semibold text-slate-800">{c.shortLabel}</span>
                        <span className="font-mono text-[11px] font-bold text-slate-900 tabular-nums">
                          {currentVal.toFixed(1)}/5
                          {weightDetail?.active ? ` → ${Math.round(weightDetail.combinedWeight * 100)}%` : ""}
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
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Bảng Shannon Entropy & Độ nhạy */}
            <div className="rounded-xl border border-slate-200 bg-white p-3.5">
              <h4 className="text-xs font-extrabold text-slate-800 uppercase">
                Ma trận Shannon Entropy &amp; Độ nhạy (±20%)
              </h4>
              <p className="mt-1 text-[11px] text-slate-600">{analysis.sensitivity.summary}</p>
              <table className="mt-2.5 w-full border-collapse text-left text-[11px] tabular-nums">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500">
                    <th className="py-1 pr-2 font-bold">Tiêu chí</th>
                    <th className="px-2 py-1 text-right font-bold">Entropy e</th>
                    <th className="px-2 py-1 text-right font-bold">Khách quan</th>
                    <th className="py-1 pl-2 text-right font-bold">Trọng số w</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {analysis.weights.map((w) => (
                    <tr key={w.criterionId} className={!w.active ? "text-slate-400" : "text-slate-800"}>
                      <td className="py-1 pr-2 font-semibold">{w.shortLabel}</td>
                      <td className="px-2 py-1 text-right font-mono">{w.active ? w.entropy.toFixed(3) : "—"}</td>
                      <td className="px-2 py-1 text-right font-mono">
                        {w.active ? `${(w.objectiveWeight * 100).toFixed(1)}%` : "0%"}
                      </td>
                      <td className="py-1 pl-2 text-right font-mono font-extrabold">
                        {w.active ? `${(w.combinedWeight * 100).toFixed(1)}%` : "0%"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
