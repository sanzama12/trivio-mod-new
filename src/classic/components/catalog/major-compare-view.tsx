"use client";

import { Fragment, useId, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  LuArrowLeft,
  LuArrowRight,
  LuBookmark,
  LuBuilding2,
  LuCheck,
  LuChevronDown,
  LuChevronUp,
  LuExternalLink,
  LuEye,
  LuHeart,
  LuMapPin,
  LuPlus,
  LuRefreshCw,
  LuRotateCcw,
  LuSearch,
  LuShare2,
  LuSlidersHorizontal,
  LuTrash2,
  LuTriangleAlert,
  LuX,
} from "@/components/ui/icons";
import type { Major, MajorGroup, Region } from "@/domain/types";
import {
  MAJOR_COMPARISON_GROUPS,
  MAJOR_CRITERIA_REGISTRY,
  type ComparisonCell,
  type MajorComparisonGroupId,
} from "@/domain/major-comparison";
import { REGION_LABELS, SCHOOL_TYPE_LABELS } from "@/services/program.filters";
import { resolveMajorEnglishName } from "@/lib/major-compare-utils";
import { normalizeVi } from "@/lib/text";
import { SchoolLogo } from "@/components/school/school-logo";
import {
  COMPARE_TONES,
  DiffRowBadge,
  MISSING_DIFF_CELL_STYLE,
  resolveRowDiffTones,
  signatureForComparisonCell,
} from "@/classic/components/compare/compare-primitives";
import { useModal } from "@/components/ui/use-modal";
import { McdmDecisionPanel } from "@/components/compare/mcdm-decision-panel";
import {
  evaluateMajorsMcdm,
  MAJOR_COMPARE_CRITERIA,
  MAJOR_COMPARE_PRESETS,
  type ComparisonPresetConfig,
  type ComparisonPresetId,
} from "@/services/comparison-mcdm.engine";
import { MAX_MAJOR_COMPARE, useTrovio } from "@/stores/trovio-store";
import { cn } from "@/lib/cn";
import { MajorCompareCharts } from "./major-compare-charts";
import { MajorAiInsightPanel } from "./major-ai-insight-panel";
import { useMajorCompare } from "@/components/catalog/use-major-compare";

export interface MajorCompareViewProps {
  initialMajors: Major[];
  groups: MajorGroup[];
}

function MajorCellBadge({ cell }: { cell: ComparisonCell }) {
  if (!cell.evaluationLabel) return null;
  if (cell.evaluation === "overlapping") {
    return (
      <span className="inline-flex items-center rounded-full border border-sky-200 bg-sky-50 px-2 py-0.5 text-[10.5px] font-bold text-sky-800">
        {cell.evaluationLabel}
      </span>
    );
  }
  if (cell.evaluation === "equivalent") {
    return (
      <span className="inline-flex items-center rounded-full border border-slate-200 bg-slate-50 px-2 py-0.5 text-[10.5px] font-semibold text-slate-600">
        {cell.evaluationLabel}
      </span>
    );
  }
  return null;
}

const INITIAL_SCHOOLS_PER_COL = 6;

export function MajorCompareView({ initialMajors, groups }: MajorCompareViewProps) {
  const searchInputId = useId();
  const modalRef = useRef<HTMLDivElement>(null);

  const [diffOnly, setDiffOnly] = useState(false);
  const [activePreset, setActivePreset] = useState<ComparisonPresetId | "custom">("balanced");
  const [userWeights, setUserWeights] = useState<Record<string, number>>(
    () => ({ ...MAJOR_COMPARE_PRESETS[0].weights }),
  );
  const { riasec } = useTrovio();
  const [selectedGroup, setSelectedGroup] = useState<MajorComparisonGroupId | "all">("all");
  const [hiddenCriteria, setHiddenCriteria] = useState<string[]>([]);
  const [criteriaMenuOpen, setCriteriaMenuOpen] = useState(false);
  const [collapsedGroups, setCollapsedGroups] = useState<Record<string, boolean>>(() => {
    const initial: Record<string, boolean> = {};
    for (const g of MAJOR_COMPARISON_GROUPS) {
      initial[g.id] = !g.defaultExpanded;
    }
    return initial;
  });

  // Bộ lọc xem trung lập danh sách trường đào tạo (Nhóm 11)
  const [schoolRegionFilter, setSchoolRegionFilter] = useState<Region | "all">("all");
  const [schoolQuery, setSchoolQuery] = useState("");
  const [expandedSchoolsByMajor, setExpandedSchoolsByMajor] = useState<Record<string, boolean>>({});

  const {
    selectedIds,
    report,
    loading,
    error,
    retryLoad,
    aiInsight,
    aiLoading,
    aiError,
    retryAi,
    searchQuery,
    setSearchQuery,
    searchGroupId,
    setSearchGroupId,
    searchResults,
    pickerMode,
    openAddPicker,
    openReplacePicker,
    closePicker,
    handlePickMajor,
    handleRemoveMajor,
    handleMoveMajor,
    handleToggleFavorite,
    handleClearAll,
    handleRemoveMissingIds,
    handleSaveComparison,
    handleShareComparison,
    savedMajorComparisons,
    handleRestoreSavedComparison,
    deleteSavedMajorComparison,
    isInterestedMajor,
    hydrated,
  } = useMajorCompare({ initialMajors });

  useModal(modalRef, pickerMode !== null, closePicker);

  const majorLookup = useMemo(() => new Map(initialMajors.map((m) => [m.id, m])), [initialMajors]);
  const groupLookup = useMemo(() => new Map(groups.map((g) => [g.id, g])), [groups]);

  const hiddenSet = useMemo(() => new Set(hiddenCriteria), [hiddenCriteria]);
  const toggleCriterionVisibility = (code: string) => {
    setHiddenCriteria((cur) => (cur.includes(code) ? cur.filter((c) => c !== code) : [...cur, code]));
  };

  const toggleGroupCollapsed = (groupId: MajorComparisonGroupId) => {
    setCollapsedGroups((cur) => ({ ...cur, [groupId]: !cur[groupId] }));
  };

  const allCollapsed = useMemo(
    () => MAJOR_COMPARISON_GROUPS.every((g) => Boolean(collapsedGroups[g.id])),
    [collapsedGroups],
  );

  const toggleExpandCollapseAll = () => {
    const nextVal = !allCollapsed;
    const next: Record<string, boolean> = {};
    for (const g of MAJOR_COMPARISON_GROUPS) next[g.id] = nextVal;
    setCollapsedGroups(next);
  };

  const handleSelectGroup = (gid: MajorComparisonGroupId | "all") => {
    setSelectedGroup(gid);
    if (gid !== "all") {
      setCollapsedGroups((cur) => ({ ...cur, [gid]: false }));
    }
  };

  const visibleGroupsWithRows = useMemo(() => {
    if (!report) return [];
    const groupsToShow =
      selectedGroup === "all"
        ? report.groups
        : report.groups.filter((g) => g.id === selectedGroup);

    return groupsToShow
      .map((group) => {
        const groupRows = report.rows.filter(
          (r) =>
            r.config.groupId === group.id &&
            !hiddenSet.has(r.config.code) &&
            (!diffOnly || r.hasDifference),
        );
        return { group, rows: groupRows };
      })
      .filter((entry) => entry.rows.length > 0);
  }, [report, selectedGroup, hiddenSet, diffOnly]);

  const totalVisibleRows = useMemo(
    () => visibleGroupsWithRows.reduce((sum, g) => sum + g.rows.length, 0),
    [visibleGroupsWithRows],
  );

  const activeMajors = report?.majors ?? [];
  const hasComparablePair = activeMajors.length >= 2;
  const validRiasec =
    riasec && !riasec.isFlatProfile && riasec.status !== "INVALID_PROFILE" ? riasec : null;
  const majorMcdm = useMemo(() => {
    if (!report || report.majors.length < 2) return null;
    return evaluateMajorsMcdm(report, { riasec: validRiasec, userWeights });
  }, [report, validRiasec, userWeights]);

  const majorColIndexById = useMemo(() => {
    const map: Record<string, number> = {};
    (report?.majors ?? []).forEach((m, idx) => {
      map[m.id] = idx;
    });
    return map;
  }, [report]);

  const handleSelectMajorPreset = (preset: ComparisonPresetConfig) => {
    setActivePreset(preset.id);
    setUserWeights({ ...preset.weights });
  };
  const handleChangeMajorWeight = (criterionId: string, weight: number) => {
    setActivePreset("custom");
    setUserWeights((cur) => ({ ...cur, [criterionId]: weight }));
  };
  const handleResetMajorWeights = () => {
    setActivePreset("balanced");
    setUserWeights({ ...MAJOR_COMPARE_PRESETS[0].weights });
  };
  const totalDiffCount = useMemo(
    () => (report ? report.rows.filter((r) => r.hasDifference).length : 0),
    [report],
  );
  const totalCriteriaCount = report?.rows.length ?? 0;
  const showTrainingSchoolsDirectory =
    hasComparablePair && (selectedGroup === "all" || selectedGroup === "training_schools");

  const normalizedSchoolQuery = normalizeVi(schoolQuery.trim()).toLowerCase();

  return (
    <div className="space-y-6">
      {/* ================================================================== */}
      {/* 1. KHU VỰC LỰA CHỌN 2–3 NGÀNH HỌC (THÊM / ĐỔI / ĐỔI THỨ TỰ / XOÁ) */}
      {/* ================================================================== */}
      <section
        aria-label="Khu vực lựa chọn ngành học để so sánh"
        className="rounded-2xl border border-[#CFDFE2] bg-white p-4 shadow-xs sm:p-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <h2 className="text-base font-extrabold tracking-tight text-[#073A3B] sm:text-lg">
              So sánh ngành học
            </h2>
            <span className="rounded-full bg-slate-100 px-2 py-0.5 font-mono text-[11px] font-bold text-slate-600">
              {selectedIds.length}/{MAX_MAJOR_COMPARE}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {selectedIds.length < MAX_MAJOR_COMPARE && (
              <button
                type="button"
                onClick={openAddPicker}
                className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-[#41A336] bg-[#57D061] px-4 py-2.5 text-sm font-extrabold text-[#073A3B] shadow-2xs transition-colors hover:bg-[#96D962]"
              >
                <LuPlus className="size-4" aria-hidden />
                <span>Thêm ngành</span>
              </button>
            )}
            {selectedIds.length > 0 && (
              <button
                type="button"
                onClick={handleClearAll}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs font-semibold text-slate-600 transition-colors hover:bg-rose-50 hover:text-rose-600"
              >
                <LuTrash2 className="size-3.5" aria-hidden />
                <span>Đặt lại</span>
              </button>
            )}
          </div>
        </div>

        {/* 3 Ô NGÀNH ĐANG CHỌN */}
        <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {selectedIds.map((id, idx) => {
            const col = activeMajors.find((m) => m.id === id);
            const fallbackMajor = majorLookup.get(id);
            const groupObj =
              (col && groupLookup.get(col.groupId)) ||
              (fallbackMajor && groupLookup.get(fallbackMajor.groupId));
            const name = col?.name ?? fallbackMajor?.name ?? id;
            const enName = col?.englishName ?? (fallbackMajor ? resolveMajorEnglishName(fallbackMajor) : null);
            const code = col?.code ?? fallbackMajor?.code ?? "";
            const groupName = col?.groupName ?? groupObj?.name ?? "Ngành đại học";
            const tone = COMPARE_TONES[idx % COMPARE_TONES.length];
            const saved = hydrated && isInterestedMajor(id);

            return (
              <div
                key={id}
                className={cn(
                  "flex flex-col justify-between rounded-2xl border p-3.5 transition-all",
                  tone.chip,
                  tone.header,
                )}
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {code ? (
                      <span className={cn("inline-block rounded-md px-1.5 py-0.5 font-mono text-[10px]", tone.badge)}>
                        {code}
                      </span>
                    ) : null}
                    <span className="truncate rounded-md bg-white/85 px-1.5 py-0.5 text-[10px] font-bold text-[#0F4F50]">
                      {groupName}
                    </span>
                  </div>
                  <h3 className="mt-1.5 line-clamp-1 text-sm font-extrabold text-[#073A3B]" title={name}>
                    {name}
                  </h3>
                  <p className="truncate text-[11px] text-slate-600" title={enName ?? undefined}>
                    {enName || (col ? `${col.trainingSchoolCount} trường đào tạo` : "Đang tải hồ sơ…")}
                  </p>
                </div>

                {/* Thanh thao tác từng ngành: Đổi thứ tự, Thay thế, Quan tâm, Xoá */}
                <div className="mt-3 flex items-center justify-between gap-1 border-t border-black/5 pt-2.5">
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={() => handleMoveMajor(idx, -1)}
                      aria-label={`Chuyển ngành ${name} sang trái`}
                      title="Chuyển sang trái"
                      className="cursor-pointer rounded-lg border border-black/10 bg-white/90 p-1 text-slate-600 transition-colors hover:bg-white hover:text-[#073A3B] disabled:cursor-not-allowed disabled:opacity-35"
                    >
                      <LuArrowLeft className="size-3.5" aria-hidden />
                    </button>
                    <button
                      type="button"
                      disabled={idx === selectedIds.length - 1}
                      onClick={() => handleMoveMajor(idx, 1)}
                      aria-label={`Chuyển ngành ${name} sang phải`}
                      title="Chuyển sang phải"
                      className="cursor-pointer rounded-lg border border-black/10 bg-white/90 p-1 text-slate-600 transition-colors hover:bg-white hover:text-[#073A3B] disabled:cursor-not-allowed disabled:opacity-35"
                    >
                      <LuArrowRight className="size-3.5" aria-hidden />
                    </button>
                    <button
                      type="button"
                      onClick={() => openReplacePicker(id, name)}
                      className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-black/10 bg-white/90 px-2 py-1 text-[11px] font-bold text-[#073A3B] transition-colors hover:bg-white"
                    >
                      <LuRefreshCw className="size-3" aria-hidden />
                      <span>Đổi</span>
                    </button>
                    <Link
                      href={`/so-sanh?tab=chuong-trinh&major=${encodeURIComponent(id)}`}
                      className="inline-flex items-center gap-1 rounded-lg border border-black/10 bg-white/90 px-2 py-1 text-[11px] font-bold text-[#073A3B] transition-colors hover:bg-white"
                      title={`So sánh ngành ${name} giữa các trường đào tạo khác nhau`}
                    >
                      <LuBuilding2 className="size-3" aria-hidden />
                      <span>Giữa các trường</span>
                    </Link>
                  </div>

                  <div className="flex items-center gap-0.5">
                    <button
                      type="button"
                      onClick={() => handleToggleFavorite(id, name)}
                      aria-label={saved ? `Bỏ lưu ngành ${name}` : `Lưu ngành ${name}`}
                      className={cn(
                        "cursor-pointer rounded-lg p-1 transition-colors",
                        saved ? "text-rose-500" : "text-slate-400 hover:bg-white hover:text-rose-500",
                      )}
                    >
                      <LuHeart className={cn("size-3.5", saved && "fill-current")} aria-hidden />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleRemoveMajor(id, name)}
                      aria-label={`Bỏ ngành ${name} khỏi so sánh`}
                      className="cursor-pointer rounded-lg p-1 text-slate-400 transition-colors hover:bg-white hover:text-rose-600"
                    >
                      <LuX className="size-3.5" aria-hidden />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}

          {Array.from({ length: Math.max(0, MAX_MAJOR_COMPARE - selectedIds.length) }).map((_, i) => (
            <button
              key={`empty-major-slot-${i}`}
              type="button"
              onClick={openAddPicker}
              className="flex min-h-[116px] cursor-pointer flex-col items-center justify-center gap-1.5 rounded-2xl border-2 border-dashed border-slate-200 bg-paper-50/60 p-4 text-xs font-bold text-slate-500 transition-colors hover:border-[#57D061] hover:bg-[#F7FFF0] hover:text-[#073A3B]"
            >
              <LuPlus className="size-4.5" aria-hidden />
              <span>Thêm ngành thứ {selectedIds.length + i + 1}</span>
            </button>
          ))}
        </div>

        {/* CÁC BỘ SO SÁNH NGÀNH ĐÃ LƯU CỤC BỘ (KHÔNG CẦN ĐĂNG NHẬP) */}
        {hydrated && savedMajorComparisons.length > 0 && (
          <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3.5 text-xs">
            <span className="inline-flex items-center gap-1 font-bold text-slate-500">
              <LuBookmark className="size-3.5 text-[#287E29]" aria-hidden />
              Đã lưu:
            </span>
            {savedMajorComparisons.slice(0, 5).map((entry) => (
              <span
                key={entry.key}
                className="inline-flex items-center gap-1 rounded-full border border-[#CFDFE2] bg-[#F8FBFC] py-0.5 pr-1.5 pl-2.5 font-semibold text-[#073A3B]"
              >
                <button
                  type="button"
                  onClick={() => handleRestoreSavedComparison(entry.ids)}
                  className="cursor-pointer hover:text-[#287E29] hover:underline"
                >
                  {entry.labels.join(" vs ")}
                </button>
                <button
                  type="button"
                  onClick={() => deleteSavedMajorComparison(entry.key)}
                  aria-label="Xoá bộ so sánh ngành đã lưu"
                  className="cursor-pointer rounded-full p-0.5 text-slate-400 hover:bg-white hover:text-rose-600"
                >
                  <LuX className="size-3" aria-hidden />
                </button>
              </span>
            ))}
          </div>
        )}
      </section>

      {/* CẢNH BÁO MÃ NGÀNH KHÔNG TỒN TẠI TRONG LIÊN KẾT CHIA SẺ */}
      {report && report.missingIds.length > 0 && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900"
        >
          <div className="flex items-start gap-2">
            <LuTriangleAlert className="mt-0.5 size-4 shrink-0 text-amber-600" aria-hidden />
            <p>
              Một số mã ngành không còn tồn tại trong hệ thống (<strong>{report.missingIds.join(", ")}</strong>) đã được loại khỏi bảng đối chiếu.
            </p>
          </div>
          <button
            type="button"
            onClick={handleRemoveMissingIds}
            className="cursor-pointer rounded-lg border border-amber-300 bg-white px-3 py-1 font-bold text-amber-900 hover:bg-amber-100"
          >
            Dọn sạch mã lỗi
          </button>
        </div>
      )}

      {/* ================================================================== */}
      {/* 2. CÁC TRẠNG THÁI: LỖI MẠNG / ĐANG TẢI / CHƯA ĐỦ 2 NGÀNH / HOẠT ĐỘNG */}
      {/* ================================================================== */}
      {error ? (
        <div role="alert" className="rounded-3xl border border-rose-200 bg-white p-8 text-center shadow-xs">
          <LuTriangleAlert className="mx-auto size-10 text-rose-500" aria-hidden />
          <h3 className="mt-3 text-base font-extrabold text-slate-900">Không thể tải dữ liệu so sánh ngành</h3>
          <p className="mx-auto mt-1 max-w-md text-sm text-slate-600">{error}</p>
          <button
            type="button"
            onClick={retryLoad}
            className="mt-4 inline-flex cursor-pointer items-center gap-2 rounded-xl bg-[#073A3B] px-5 py-2.5 text-sm font-bold text-white hover:bg-[#0F4F50]"
          >
            <LuRefreshCw className="size-4" aria-hidden />
            <span>Thử tải lại</span>
          </button>
        </div>
      ) : loading ? (
        <div className="space-y-4" role="status" aria-live="polite">
          <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
            <div className="h-24 animate-pulse rounded-2xl bg-slate-100" />
            <div className="h-24 animate-pulse rounded-2xl bg-slate-100" />
            <div className="h-24 animate-pulse rounded-2xl bg-slate-100" />
          </div>
          <div className="h-[420px] animate-pulse rounded-3xl bg-slate-100" />
        </div>
      ) : !hasComparablePair ? (
        <div className="rounded-3xl border border-[#CFDFE2] bg-white p-10 text-center shadow-xs">
          <h3 className="text-lg font-extrabold text-[#073A3B]">
            {activeMajors.length === 0
              ? "Chưa chọn ngành học nào để so sánh"
              : `Đã chọn ngành ${activeMajors[0].name} — hãy chọn thêm ít nhất 1 ngành nữa`}
          </h3>
          <p className="mx-auto mt-1.5 max-w-lg text-sm leading-relaxed text-slate-500">
            Chọn từ 2 đến 3 ngành đào tạo để đối chiếu học phí, xét tuyển, ưu &amp; hạn chế và danh sách trường mở ngành.
          </p>
          <div className="mt-5 flex flex-wrap justify-center gap-3">
            <button
              type="button"
              onClick={openAddPicker}
              className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-[#57D061] px-5 py-2.5 text-sm font-extrabold text-[#073A3B] hover:bg-[#96D962]"
            >
              <LuPlus className="size-4" aria-hidden />
              <span>{activeMajors.length === 0 ? "Chọn ngành học" : "Chọn ngành thứ 2"}</span>
            </button>
            <Link
              href="/nganh"
              className="inline-flex items-center gap-2 rounded-xl border border-[#CFDFE2] bg-white px-5 py-2.5 text-sm font-bold text-[#073A3B] hover:bg-[#F3F9FA]"
            >
              Mở trang Tìm ngành
            </Link>
          </div>
        </div>
      ) : (
        <div className="space-y-6">
          {/* 2.1. PHÂN TÍCH QUYẾT ĐỊNH ĐA TIÊU CHÍ TOPSIS + SHANNON ENTROPY + BIÊN PARETO */}
          {majorMcdm && (
            <McdmDecisionPanel
              title="Phân tích ra quyết định đa tiêu chí ngành đào tạo"
              analysis={majorMcdm}
              criteria={MAJOR_COMPARE_CRITERIA.filter(
                (c) => c.id !== "riasec" || validRiasec !== null,
              )}
              presets={MAJOR_COMPARE_PRESETS}
              userWeights={userWeights}
              activePreset={activePreset}
              onSelectPreset={handleSelectMajorPreset}
              onChangeWeight={handleChangeMajorWeight}
              onResetWeights={handleResetMajorWeights}
              columnIndexById={majorColIndexById}
              variant="classic"
            />
          )}

          {/* 2.2. THANH ĐIỀU KHIỂN: CHỈ KHÁC BIỆT, ẨN/HIỆN TIÊU CHÍ, THU GỌN, LƯU, CHIA SẺ & CÁC NHÓM */}
          <section
            aria-label="Thanh điều khiển bộ lọc so sánh ngành"
            className="rounded-3xl border border-[#CFDFE2] bg-white p-4 shadow-xs sm:p-5"
          >
            <div className="flex flex-wrap items-center justify-between gap-2.5">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setDiffOnly((v) => !v)}
                  aria-pressed={diffOnly}
                  className={cn(
                    "inline-flex cursor-pointer items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-bold transition-colors",
                    diffOnly
                      ? "border-[#41A336] bg-[#E8FAE8] text-[#073A3B]"
                      : "border-[#CFDFE2] bg-white text-slate-700 hover:bg-slate-50",
                  )}
                >
                  <LuEye className="size-3.5 text-[#287E29]" aria-hidden />
                  <span>{diffOnly ? "Đang lọc: Chỉ sự khác biệt" : "Chỉ hiển thị sự khác biệt"}</span>
                </button>

                <div className="relative">
                  <button
                    type="button"
                    onClick={() => setCriteriaMenuOpen((v) => !v)}
                    aria-expanded={criteriaMenuOpen}
                    className={cn(
                      "inline-flex cursor-pointer items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-bold transition-colors",
                      hiddenCriteria.length > 0
                        ? "border-amber-300 bg-amber-50 text-amber-900"
                        : "border-[#CFDFE2] bg-white text-slate-700 hover:bg-slate-50",
                    )}
                  >
                    <LuSlidersHorizontal className="size-3.5" aria-hidden />
                    <span>
                      Ẩn / hiện tiêu chí
                      {hiddenCriteria.length > 0 ? ` (đang ẩn ${hiddenCriteria.length})` : ""}
                    </span>
                  </button>

                  {criteriaMenuOpen && (
                    <div className="absolute top-full left-0 z-40 mt-2 w-80 max-w-[90vw] rounded-2xl border border-[#CFDFE2] bg-white p-3 shadow-xl">
                      <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                        <span className="text-xs font-extrabold text-[#073A3B]">Tuỳ chọn tiêu chí hiển thị</span>
                        <div className="flex items-center gap-2">
                          {hiddenCriteria.length > 0 && (
                            <button
                              type="button"
                              onClick={() => setHiddenCriteria([])}
                              className="cursor-pointer text-[11px] font-bold text-[#287E29] hover:underline"
                            >
                              Hiện tất cả
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => setCriteriaMenuOpen(false)}
                            aria-label="Đóng danh sách tiêu chí"
                            className="cursor-pointer rounded p-0.5 text-slate-400 hover:text-slate-700"
                          >
                            <LuX className="size-4" aria-hidden />
                          </button>
                        </div>
                      </div>
                      <div className="mt-2 max-h-64 space-y-1 overflow-y-auto pr-1">
                        {MAJOR_CRITERIA_REGISTRY.map((c) => {
                          const visible = !hiddenSet.has(c.code);
                          return (
                            <label
                              key={c.code}
                              className="flex cursor-pointer items-center gap-2 rounded-lg px-2 py-1.5 text-xs text-slate-700 hover:bg-slate-50"
                            >
                              <input
                                type="checkbox"
                                checked={visible}
                                onChange={() => toggleCriterionVisibility(c.code)}
                                className="size-3.5 rounded border-slate-300 accent-[#073A3B]"
                              />
                              <span className="truncate">{c.label}</span>
                            </label>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>

                <button
                  type="button"
                  onClick={toggleExpandCollapseAll}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-[#CFDFE2] bg-white px-3 py-2 text-xs font-bold text-slate-700 transition-colors hover:bg-slate-50"
                >
                  {allCollapsed ? <LuChevronDown className="size-3.5" aria-hidden /> : <LuChevronUp className="size-3.5" aria-hidden />}
                  <span>{allCollapsed ? `Mở rộng ${MAJOR_COMPARISON_GROUPS.length} nhóm` : "Thu gọn tất cả"}</span>
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleSaveComparison}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-[#CFDFE2] bg-white px-3 py-2 text-xs font-bold text-[#073A3B] transition-colors hover:bg-[#F3F9FA]"
                >
                  <LuBookmark className="size-3.5 text-[#287E29]" aria-hidden />
                  <span>Lưu kết quả</span>
                </button>
                <button
                  type="button"
                  onClick={handleShareComparison}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#073A3B] px-3.5 py-2 text-xs font-bold text-white transition-colors hover:bg-[#0F4F50]"
                >
                  <LuShare2 className="size-3.5 text-[#96D962]" aria-hidden />
                  <span>Chia sẻ</span>
                </button>
              </div>
            </div>

            {/* LỌC NHANH THEO 5 NHÓM TIÊU CHÍ TRỌNG TÂM */}
            <div className="mt-3 flex flex-wrap gap-1.5 border-t border-slate-100 pt-3">
              <button
                type="button"
                onClick={() => handleSelectGroup("all")}
                className={cn(
                  "cursor-pointer rounded-full px-3 py-1 text-xs font-bold transition-colors",
                  selectedGroup === "all"
                    ? "bg-[#073A3B] text-white"
                    : "border border-[#CFDFE2] bg-[#F8FBFC] text-slate-700 hover:bg-slate-100",
                )}
              >
                Tất cả {MAJOR_COMPARISON_GROUPS.length} nhóm
              </button>
              {MAJOR_COMPARISON_GROUPS.map((g) => (
                <button
                  key={g.id}
                  type="button"
                  onClick={() => handleSelectGroup(g.id)}
                  className={cn(
                    "cursor-pointer rounded-full px-3 py-1 text-xs font-bold transition-colors",
                    selectedGroup === g.id
                      ? "bg-[#073A3B] text-white"
                      : "border border-[#CFDFE2] bg-white text-slate-600 hover:border-[#57D061] hover:text-[#073A3B]",
                  )}
                >
                  {g.step}. {g.shortTitle}
                </button>
              ))}
            </div>
          </section>

          {/* 2.3. BẢNG SO SÁNH TINH GỌN CÁC Ý CHÍNH (STICKY HEADER & CỘT TIÊU CHÍ) */}
          <section
            aria-label="Bảng so sánh các tiêu chí trọng tâm ngành học"
            className="overflow-hidden rounded-3xl border border-[#CFDFE2] bg-white shadow-xs"
          >
            <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-[#CFDFE2] bg-[#F3F9FA] px-5 py-3.5 sm:px-6">
              <div>
                <h3 className="text-base font-extrabold text-[#073A3B]">
                  Bảng đối chiếu {activeMajors.length} ngành học
                </h3>
                <p className="mt-0.5 text-xs text-slate-500">
                  Ô có thông tin khác nhau được tô màu riêng theo từng ngành/giá trị; ô giống nhau giữ nền trắng.
                </p>
              </div>
              {totalCriteriaCount > 0 ? (
                <span className="inline-flex items-center gap-1.5 rounded-full border border-[#CFDFE2] bg-white px-2.5 py-1 text-[11px] font-bold text-[#0F4F50]">
                  <span className="flex items-center -space-x-0.5" aria-hidden="true">
                    <span className="size-1.5 rounded-full bg-[#16A34A]" />
                    <span className="size-1.5 rounded-full bg-[#0284C7]" />
                    <span className="size-1.5 rounded-full bg-[#D97706]" />
                  </span>
                  <span>
                    {totalDiffCount}/{totalCriteriaCount} tiêu chí khác biệt được tô màu đối chiếu
                  </span>
                </span>
              ) : null}
            </div>

            {totalVisibleRows === 0 ? (
              <div className="p-10 text-center">
                <p className="text-sm font-bold text-[#073A3B]">
                  Không có sự khác biệt nào trong nhóm tiêu chí đang chọn
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  Các ngành đang có dữ liệu giống nhau ở các tiêu chí hiện hành hoặc bạn đang ẩn nhiều tiêu chí.
                </p>
                <div className="mt-4 flex flex-wrap justify-center gap-2">
                  {diffOnly && (
                    <button
                      type="button"
                      onClick={() => setDiffOnly(false)}
                      className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-[#CFDFE2] bg-white px-4 py-2 text-xs font-bold text-[#073A3B] hover:bg-slate-50"
                    >
                      <LuRotateCcw className="size-3.5" aria-hidden />
                      Tắt lọc &ldquo;Chỉ sự khác biệt&rdquo;
                    </button>
                  )}
                  {(selectedGroup !== "all" || hiddenCriteria.length > 0) && (
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedGroup("all");
                        setHiddenCriteria([]);
                      }}
                      className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#073A3B] px-4 py-2 text-xs font-bold text-white hover:bg-[#0F4F50]"
                    >
                      Hiển thị lại tất cả {MAJOR_COMPARISON_GROUPS.length} nhóm tiêu chí
                    </button>
                  )}
                </div>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[780px] table-fixed border-collapse text-left text-sm">
                  <colgroup>
                    <col className="w-60" />
                    {activeMajors.map((m) => (
                      <col key={m.id} />
                    ))}
                  </colgroup>

                  <thead className="sticky top-0 z-20 shadow-2xs">
                    <tr className="border-b-2 border-[#B8D0D4] bg-white align-top">
                      <th
                        scope="col"
                        className="border-r border-[#CFDFE2] bg-[#F3F8F9] p-4 text-xs font-extrabold tracking-wider text-[#0F4F50] uppercase md:sticky md:left-0 md:z-30 sm:p-5"
                      >
                        Tiêu chí cấp ngành
                      </th>
                      {activeMajors.map((major, idx) => {
                        const tone = COMPARE_TONES[idx % COMPARE_TONES.length];
                        return (
                          <th
                            key={major.id}
                            scope="col"
                            className={cn(
                              "bg-white p-4 align-top sm:p-5",
                              idx > 0 ? "border-l-2 border-[#B8D0D4]" : "border-l border-[#CFDFE2]",
                              tone.header,
                            )}
                          >
                            <div className="flex items-start justify-between gap-2">
                              {major.code ? (
                                <span className={cn("rounded-md px-2 py-0.5 font-mono text-[10.5px]", tone.badge)}>
                                  {major.code}
                                </span>
                              ) : <span />}
                              <Link
                                href={`/nganh/${major.slug}`}
                                aria-label={`Mở trang chi tiết ngành ${major.name}`}
                                className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-500 transition-colors hover:border-[#57D061] hover:text-[#073A3B]"
                              >
                                <LuExternalLink className="size-3.5" aria-hidden />
                              </Link>
                            </div>
                            <Link
                              href={`/nganh/${major.slug}`}
                              className="mt-2 block text-sm leading-snug font-extrabold text-[#073A3B] hover:text-primary-700 hover:underline"
                            >
                              {major.name}
                            </Link>
                            <p className="mt-1 text-[11px] font-medium text-slate-500">
                              {major.groupName}
                            </p>
                          </th>
                        );
                      })}
                    </tr>
                  </thead>

                  <tbody className="divide-y divide-[#D5E4E6] text-xs sm:text-[13px]">
                    {visibleGroupsWithRows.map(({ group, rows }) => {
                      const isCollapsed = selectedGroup === "all" && Boolean(collapsedGroups[group.id]);
                      return (
                        <Fragment key={group.id}>
                          <tr className="border-y border-[#B8D0D4] bg-[#EAF3F4]">
                            <th colSpan={activeMajors.length + 1} scope="colgroup" className="p-0">
                              <button
                                type="button"
                                onClick={() => toggleGroupCollapsed(group.id)}
                                aria-expanded={!isCollapsed}
                                className="flex w-full cursor-pointer items-center justify-between gap-3 px-4 py-3 text-left transition-colors hover:bg-[#E4F0F2] sm:px-5"
                              >
                                <div className="flex flex-wrap items-center gap-2">
                                  <span className="rounded bg-[#073A3B] px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#96D962]">
                                    {group.step}
                                  </span>
                                  <span className="text-xs font-extrabold tracking-wide text-[#073A3B] uppercase">
                                    {group.title}
                                  </span>
                                </div>
                                <span className="shrink-0 text-[#0F4F50]">
                                  {isCollapsed ? (
                                    <LuChevronDown className="size-4" aria-hidden />
                                  ) : (
                                    <LuChevronUp className="size-4" aria-hidden />
                                  )}
                                </span>
                              </button>
                            </th>
                          </tr>

                          {!isCollapsed &&
                            rows.map((row) => {
                              const rowDiff = row.hasDifference
                                ? resolveRowDiffTones(row.cells.map(signatureForComparisonCell))
                                : null;

                              return (
                                <tr key={row.config.code} className="transition-colors">
                                  <th
                                    scope="row"
                                    className="border-r border-[#CFDFE2] bg-[#F3F8F9] p-4 align-top text-left md:sticky md:left-0 md:z-10 sm:px-5"
                                  >
                                    <div className="flex flex-wrap items-start justify-between gap-1.5">
                                      <span className="font-bold text-[#073A3B]">{row.config.label}</span>
                                      {row.hasDifference ? <DiffRowBadge /> : null}
                                    </div>

                                    {!row.comparable && (
                                      <p className="mt-1.5 inline-flex items-start gap-1 rounded-lg border border-amber-200 bg-amber-50 px-2 py-1 text-[10.5px] leading-snug font-semibold text-amber-900">
                                        <LuTriangleAlert className="mt-0.5 size-3 shrink-0 text-amber-600" aria-hidden />
                                        <span>Không thể so sánh trực tiếp</span>
                                      </p>
                                    )}
                                  </th>

                                  {row.cells.map((cell, cellIdx) => {
                                    const isMissing = cell.evaluation === "missing";
                                    const assignment = rowDiff?.assignments[cellIdx];
                                    const activeDiffTone =
                                      row.hasDifference && !isMissing
                                        ? assignment?.kind === "diff"
                                          ? assignment.tone
                                          : COMPARE_TONES[cellIdx % COMPARE_TONES.length]
                                        : null;

                                    return (
                                      <td
                                        key={cell.schoolId}
                                        className={cn(
                                          "p-4 align-top transition-colors sm:px-5",
                                          activeDiffTone
                                            ? activeDiffTone.diffCell
                                            : row.hasDifference && isMissing
                                              ? MISSING_DIFF_CELL_STYLE.cell
                                              : cn(
                                                  "bg-white",
                                                  cellIdx > 0
                                                    ? "border-l-2 border-[#B8D0D4]"
                                                    : "border-l border-[#CFDFE2]",
                                                ),
                                        )}
                                      >
                                        <div className="space-y-1.5">
                                          <p
                                            className={cn(
                                              "leading-snug",
                                              isMissing
                                                ? cn("text-xs", MISSING_DIFF_CELL_STYLE.text)
                                                : cn(
                                                    "font-extrabold tabular-nums",
                                                    activeDiffTone ? activeDiffTone.diffText : "text-[#073A3B]",
                                                  ),
                                            )}
                                          >
                                            {cell.displayValue}
                                          </p>

                                          {cell.listItems && cell.listItems.length > 0 && (
                                            <ul
                                              className={cn(
                                                "space-y-1 pt-0.5 text-[11.5px]",
                                                activeDiffTone ? activeDiffTone.diffText : "text-slate-700",
                                              )}
                                            >
                                              {cell.listItems.slice(0, 5).map((it, i) => (
                                                <li key={i} className="flex items-start gap-1.5">
                                                  <span
                                                    className={cn(
                                                      "mt-1.5 size-1.5 shrink-0 rounded-full",
                                                      activeDiffTone ? activeDiffTone.diffBullet : "bg-[#287E29]",
                                                    )}
                                                    aria-hidden
                                                  />
                                                  <span>{it}</span>
                                                </li>
                                              ))}
                                            </ul>
                                          )}

                                          {cell.subText && (
                                            <p
                                              className={cn(
                                                "text-[11px] leading-relaxed",
                                                activeDiffTone ? activeDiffTone.diffSubText : "text-slate-500",
                                              )}
                                            >
                                              {cell.subText}
                                            </p>
                                          )}

                                          <MajorCellBadge cell={cell} />

                                          {cell.sourceUrl && (
                                            <div className="pt-0.5 text-[10.5px] text-slate-400">
                                              <a
                                                href={cell.sourceUrl}
                                                target="_blank"
                                                rel="noopener noreferrer"
                                                className={cn(
                                                  "inline-flex items-center gap-0.5 font-medium hover:underline",
                                                  activeDiffTone
                                                    ? activeDiffTone.diffSubText
                                                    : "text-slate-500 hover:text-[#073A3B]",
                                                )}
                                              >
                                                <span>{cell.sourceLabel || "Nguồn tham khảo"}</span>
                                                <LuExternalLink className="size-2.5" aria-hidden />
                                              </a>
                                            </div>
                                          )}
                                        </div>
                                      </td>
                                    );
                                  })}
                                </tr>
                              );
                            })}
                        </Fragment>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          {/* 2.4. NHÓM 05: DANH SÁCH TRƯỜNG ĐÀO TẠO TRUNG LẬP (KHÔNG XẾP HẠNG CHẤT LƯỢNG TRƯỜNG) */}
          {showTrainingSchoolsDirectory && (
            <section
              aria-label="Danh sách trường đại học đào tạo các ngành đang so sánh"
              className="overflow-hidden rounded-3xl border border-[#CFDFE2] bg-white shadow-xs"
            >
              <div className="flex flex-col gap-3 border-b border-[#CFDFE2] bg-[#F3F9FA] px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="rounded bg-[#073A3B] px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#96D962]">
                      04
                    </span>
                    <h3 className="text-base font-extrabold text-[#073A3B]">
                      Các trường đại học đào tạo
                    </h3>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <div className="relative">
                    <LuSearch className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-slate-400" aria-hidden />
                    <input
                      type="text"
                      value={schoolQuery}
                      onChange={(e) => setSchoolQuery(e.target.value)}
                      placeholder="Lọc tên trường, tỉnh/TP…"
                      className="w-48 rounded-xl border border-[#CFDFE2] bg-white py-1.5 pr-3 pl-8 text-xs font-medium text-slate-800 focus:border-[#57D061] focus:outline-none"
                    />
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {(["all", "bac", "trung", "nam"] as const).map((r) => (
                      <button
                        key={r}
                        type="button"
                        onClick={() => setSchoolRegionFilter(r)}
                        className={cn(
                          "cursor-pointer rounded-full px-2.5 py-1 text-[11px] font-bold transition-colors",
                          schoolRegionFilter === r
                            ? "bg-[#073A3B] text-white"
                            : "border border-[#CFDFE2] bg-white text-slate-600 hover:bg-slate-50",
                        )}
                      >
                        {r === "all" ? "Cả nước" : REGION_LABELS[r]}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div
                className={cn(
                  "grid grid-cols-1 divide-y-2 divide-[#B8D0D4] md:divide-x-2 md:divide-y-0",
                  activeMajors.length === 2 ? "md:grid-cols-2" : "md:grid-cols-3",
                )}
              >
                {activeMajors.map((major, idx) => {
                  const tone = COMPARE_TONES[idx % COMPARE_TONES.length];
                  const filteredSchools = major.trainingSchools.filter((s) => {
                    if (schoolRegionFilter !== "all" && s.region !== schoolRegionFilter) return false;
                    if (!normalizedSchoolQuery) return true;
                    const hay = normalizeVi(`${s.name} ${s.shortName} ${s.code} ${s.city}`).toLowerCase();
                    return hay.includes(normalizedSchoolQuery);
                  });
                  const expanded = Boolean(expandedSchoolsByMajor[major.id]);
                  const visibleSchools = expanded
                    ? filteredSchools
                    : filteredSchools.slice(0, INITIAL_SCHOOLS_PER_COL);

                  return (
                    <div key={major.id} className="flex flex-col p-4 sm:p-5">
                      <div className={cn("rounded-xl border border-slate-200/80 bg-[#F8FBFC] p-3", tone.header)}>
                        <div className="flex items-center justify-between gap-2">
                          <h4 className="truncate text-sm font-extrabold text-[#073A3B]" title={major.name}>
                            {major.name}
                          </h4>
                          <span className="shrink-0 rounded-full bg-white px-2 py-0.5 text-[10.5px] font-bold text-[#0F4F50]">
                            {filteredSchools.length} trường
                          </span>
                        </div>
                      </div>

                      {visibleSchools.length === 0 ? (
                        <div className="mt-3 flex flex-1 flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 p-6 text-center text-xs text-slate-400">
                          <LuBuilding2 className="mb-1.5 size-6 text-slate-300" aria-hidden />
                          <span>
                            {major.trainingSchools.length === 0
                              ? "Chưa cập nhật danh sách trường đào tạo."
                              : "Không có trường khớp khu vực/từ khoá lọc."}
                          </span>
                        </div>
                      ) : (
                        <ul className="mt-3 space-y-2">
                          {visibleSchools.map((s) => (
                            <li
                              key={s.id}
                              className="flex items-start gap-2.5 rounded-xl border border-slate-100 bg-white p-2.5 transition-colors hover:border-[#CFDFE2] hover:bg-[#F8FBFC]"
                            >
                              <SchoolLogo school={s} size="xs" />
                              <div className="min-w-0 flex-1">
                                <Link
                                  href={`/truong/${s.slug}`}
                                  className="line-clamp-2 text-xs leading-snug font-bold text-[#073A3B] hover:text-[#287E29] hover:underline"
                                >
                                  {s.name}
                                </Link>
                                <p className="mt-0.5 flex flex-wrap items-center gap-1 text-[11px] text-slate-500">
                                  <LuMapPin className="size-3 shrink-0 text-slate-400" aria-hidden />
                                  <span>{s.city || REGION_LABELS[s.region]}</span>
                                  <span>·</span>
                                  <span>{SCHOOL_TYPE_LABELS[s.type]}</span>
                                </p>
                                <div className="mt-1 flex flex-wrap items-center gap-2 text-[10.5px] font-bold">
                                  <Link href={`/truong/${s.slug}`} className="text-[#0F4F50] hover:underline">
                                    Chi tiết trường
                                  </Link>
                                  {s.admissionUrl && (
                                    <a
                                      href={s.admissionUrl}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="inline-flex items-center gap-0.5 text-[#287E29] hover:underline"
                                    >
                                      <span>Cổng tuyển sinh</span>
                                      <LuExternalLink className="size-2.5" aria-hidden />
                                    </a>
                                  )}
                                </div>
                              </div>
                            </li>
                          ))}
                        </ul>
                      )}

                      {filteredSchools.length > INITIAL_SCHOOLS_PER_COL && (
                        <button
                          type="button"
                          onClick={() =>
                            setExpandedSchoolsByMajor((cur) => ({ ...cur, [major.id]: !cur[major.id] }))
                          }
                          className="mt-3 w-full cursor-pointer rounded-xl border border-[#CFDFE2] bg-[#F8FBFC] py-2 text-xs font-bold text-[#073A3B] transition-colors hover:bg-[#EDF5F6]"
                        >
                          {expanded
                            ? "Thu gọn danh sách"
                            : `Xem thêm ${filteredSchools.length - INITIAL_SCHOOLS_PER_COL} trường khác`}
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {/* 2.5. KHU VỰC BIỂU ĐỒ ĐỊNH LƯỢNG (HỌC PHÍ / THỜI GIAN / MỨC LƯƠNG TƯƠNG THÍCH) */}
          <MajorCompareCharts report={report!} />

          {/* 2.6. KHU VỰC AI INSIGHT ĐỘC LẬP (CHỊU LỖI — KHÔNG ẢNH HƯỞNG BẢNG & BIỂU ĐỒ) */}
          <MajorAiInsightPanel
            insight={aiInsight}
            loading={aiLoading}
            error={aiError}
            onRetry={retryAi}
          />
        </div>
      )}

      {/* ================================================================== */}
      {/* 3. MODAL TÌM KIẾM & THÊM / THAY THẾ NGÀNH HỌC THÔNG MINH */}
      {/* ================================================================== */}
      {pickerMode !== null && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-xs"
          onClick={(e) => {
            if (e.target === e.currentTarget) closePicker();
          }}
        >
          <div
            ref={modalRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby="major-compare-dialog-title"
            className="flex max-h-[85vh] w-full max-w-2xl flex-col overflow-hidden rounded-3xl border border-[#CFDFE2] bg-white shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
              <div>
                <h3 id="major-compare-dialog-title" className="text-lg font-extrabold text-[#073A3B]">
                  {pickerMode.kind === "replace"
                    ? `Thay thế ngành "${pickerMode.targetMajorName}" bằng ngành khác`
                    : `Thêm ngành học vào bàn cân (${selectedIds.length}/${MAX_MAJOR_COMPARE})`}
                </h3>
                <p className="text-xs text-slate-500">
                  Tìm kiếm thông minh không dấu theo tên tiếng Việt, tên tiếng Anh hoặc mã ngành 7 chữ số Bộ GD&amp;ĐT
                </p>
              </div>
              <button
                aria-label="Đóng"
                type="button"
                onClick={closePicker}
                className="cursor-pointer rounded-xl p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <LuX className="size-5" aria-hidden />
              </button>
            </div>

            <div className="space-y-3 border-b border-slate-100 bg-paper-50 px-6 py-4">
              <div className="relative">
                <LuSearch className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-slate-400" aria-hidden />
                <input
                  id={searchInputId}
                  type="text"
                  data-autofocus
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Nhập tên ngành (Việt/Anh) hoặc mã ngành, VD: Công nghệ thông tin, CS, 7480201, Marketing…"
                  className="w-full rounded-xl border border-[#CFDFE2] bg-white py-2.5 pr-4 pl-10 text-sm font-medium text-slate-900 focus:border-[#57D061] focus:ring-2 focus:ring-[#57D061]/25 focus:outline-none"
                />
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setSearchGroupId("all")}
                  className={cn(
                    "cursor-pointer rounded-full px-3 py-1 text-xs font-bold transition-colors",
                    searchGroupId === "all"
                      ? "bg-[#073A3B] text-white"
                      : "border border-[#CFDFE2] bg-white text-slate-600 hover:bg-slate-100",
                  )}
                >
                  Tất cả nhóm ngành
                </button>
                {groups.map((g) => (
                  <button
                    key={g.id}
                    type="button"
                    onClick={() => setSearchGroupId(g.id)}
                    className={cn(
                      "cursor-pointer rounded-full px-3 py-1 text-xs font-bold transition-colors",
                      searchGroupId === g.id
                        ? "bg-[#287E29] text-white"
                        : "border border-[#CFDFE2] bg-white text-slate-600 hover:bg-slate-100",
                    )}
                  >
                    {g.name}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex-1 space-y-2 overflow-y-auto p-4 sm:p-6">
              {searchResults.length === 0 ? (
                <p className="py-10 text-center text-sm text-slate-500">
                  Không tìm thấy ngành học khớp từ khoá hoặc nhóm ngành hiện tại.
                </p>
              ) : (
                searchResults.map((major) => {
                  const isSelected = selectedIds.includes(major.id);
                  const group = groupLookup.get(major.groupId);
                  const enName = resolveMajorEnglishName(major);
                  return (
                    <button
                      key={major.id}
                      type="button"
                      disabled={isSelected}
                      onClick={() => handlePickMajor(major)}
                      className={cn(
                        "flex w-full cursor-pointer items-center justify-between gap-3 rounded-2xl border p-3.5 text-left transition-all",
                        isSelected
                          ? "cursor-not-allowed border-[#C9F7CE] bg-[#F4FFF4] opacity-75"
                          : "border-slate-200 bg-white hover:border-[#57D061] hover:bg-[#F7FFF0]",
                      )}
                    >
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <p className="truncate text-sm font-bold text-[#073A3B]">{major.name}</p>
                          {major.code && (
                            <span className="rounded border border-[#CFDFE2] bg-[#F3F9FA] px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#0F4F50]">
                              {major.code}
                            </span>
                          )}
                        </div>
                        <p className="mt-0.5 truncate text-xs text-slate-500">
                          {enName ? `${enName} · ` : ""}
                          {group?.name ?? "Ngành đại học"}
                        </p>
                      </div>

                      {isSelected ? (
                        <span className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-[#E8FAE8] px-2.5 py-1 text-xs font-bold text-[#1D6320]">
                          <LuCheck className="size-3.5" aria-hidden /> Đã chọn
                        </span>
                      ) : (
                        <span className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-[#CFDFE2] bg-white px-3 py-1.5 text-xs font-bold text-[#073A3B]">
                          {pickerMode.kind === "replace" ? (
                            <>
                              <LuRefreshCw className="size-3.5" aria-hidden /> Chọn thay
                            </>
                          ) : (
                            <>
                              <LuPlus className="size-3.5" aria-hidden /> Thêm
                            </>
                          )}
                        </span>
                      )}
                    </button>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
