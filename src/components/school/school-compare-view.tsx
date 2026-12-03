"use client";

import { Fragment, useId, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  LuArrowLeft,
  LuArrowLeftRight,
  LuArrowRight,
  LuBookmark,
  LuBuilding2,
  LuCheck,
  LuChevronDown,
  LuChevronUp,
  LuCircleHelp,
  LuExternalLink,
  LuEye,
  LuHeart,
  LuInfo,
  LuPlus,
  LuRefreshCw,
  LuRotateCcw,
  LuSearch,
  LuShare2,
  LuSlidersHorizontal,
  LuTrash2,
  LuTriangleAlert,
  LuX,
} from "react-icons/lu";
import type { Region, School, SchoolType } from "@/domain/types";
import {
  COMPARISON_CRITERIA_REGISTRY,
  COMPARISON_GROUPS,
  DATA_STATUS_META,
  type ComparisonCell,
  type ComparisonGroupId,
  type DataVerificationStatus,
} from "@/domain/school-comparison";
import { REGION_LABELS, SCHOOL_TYPE_LABELS } from "@/services/program.filters";
import { classifySchoolInstitution } from "@/lib/school-compare-utils";
import { SchoolLogo } from "@/components/school/school-logo";
import { COMPARE_TONES } from "@/components/compare/compare-primitives";
import { useModal } from "@/components/ui/use-modal";
import { MAX_COMPARE } from "@/stores/trovio-store";
import { cn } from "@/lib/cn";
import { SchoolCostAndCutoffCharts } from "./school-cost-charts";
import { SchoolAiInsightPanel } from "./school-ai-insight-panel";
import { useSchoolCompare } from "./use-school-compare";

export interface SchoolCompareViewProps {
  initialSchools?: School[];
}

const STATUS_BADGE_CLASSES: Record<DataVerificationStatus, string> = {
  verified: "border-[#BBE5C3] bg-[#E8FAE8] text-[#1D6320]",
  unverified: "border-amber-200 bg-amber-50 text-amber-800",
  estimated: "border-sky-200 bg-sky-50 text-sky-800",
  projected: "border-sky-200 bg-sky-50 text-sky-800",
  needs_update: "border-amber-200 bg-amber-50 text-amber-800",
  unpublished: "border-slate-200 bg-slate-100 text-slate-600",
  no_data: "border-slate-200 bg-slate-100 text-slate-600",
  not_applicable: "border-slate-200 bg-slate-50 text-slate-500",
};

function CellEvaluationBadge({ cell }: { cell: ComparisonCell }) {
  if (!cell.evaluationLabel) return null;
  if (cell.evaluation === "advantage") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-[#BBE5C3] bg-[#E8FAE8] px-2 py-0.5 text-[10.5px] font-extrabold text-[#1D6320]">
        <LuCheck className="size-3" aria-hidden />
        <span>{cell.evaluationLabel}</span>
      </span>
    );
  }
  if (cell.evaluation === "disadvantage") {
    return (
      <span className="inline-flex items-center rounded-full border border-rose-200 bg-rose-50 px-2 py-0.5 text-[10.5px] font-bold text-rose-700">
        {cell.evaluationLabel}
      </span>
    );
  }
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

export function SchoolCompareView({ initialSchools = [] }: SchoolCompareViewProps) {
  const searchInputId = useId();
  const modalRef = useRef<HTMLDivElement>(null);

  const [diffOnly, setDiffOnly] = useState(false);
  const [selectedGroup, setSelectedGroup] = useState<ComparisonGroupId | "all">("all");
  const [hiddenCriteria, setHiddenCriteria] = useState<string[]>([]);
  const [criteriaMenuOpen, setCriteriaMenuOpen] = useState(false);
  const [openTooltipCode, setOpenTooltipCode] = useState<string | null>(null);
  const [collapsedGroups, setCollapsedGroups] = useState<Record<string, boolean>>(() => {
    const initial: Record<string, boolean> = {};
    for (const g of COMPARISON_GROUPS) {
      initial[g.id] = !g.defaultExpanded;
    }
    return initial;
  });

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
    searchRegion,
    setSearchRegion,
    searchType,
    setSearchType,
    searchResults,
    pickerMode,
    openAddPicker,
    openReplacePicker,
    closePicker,
    handlePickSchool,
    handleRemoveSchool,
    handleMoveSchool,
    handleToggleFavorite,
    handleClearAll,
    handleRemoveMissingIds,
    handleSaveComparison,
    handleShareComparison,
    savedSchoolComparisons,
    handleRestoreSavedComparison,
    deleteSavedSchoolComparison,
    isSaved,
    hydrated,
  } = useSchoolCompare({ initialSchools });

  useModal(modalRef, pickerMode !== null, closePicker);

  const schoolLookup = useMemo(() => new Map(initialSchools.map((s) => [s.id, s])), [initialSchools]);

  const hiddenSet = useMemo(() => new Set(hiddenCriteria), [hiddenCriteria]);
  const toggleCriterionVisibility = (code: string) => {
    setHiddenCriteria((cur) => (cur.includes(code) ? cur.filter((c) => c !== code) : [...cur, code]));
  };

  const toggleGroupCollapsed = (groupId: ComparisonGroupId) => {
    setCollapsedGroups((cur) => ({ ...cur, [groupId]: !cur[groupId] }));
  };

  const allCollapsed = useMemo(
    () => COMPARISON_GROUPS.every((g) => Boolean(collapsedGroups[g.id])),
    [collapsedGroups],
  );

  const toggleExpandCollapseAll = () => {
    const nextVal = !allCollapsed;
    const next: Record<string, boolean> = {};
    for (const g of COMPARISON_GROUPS) next[g.id] = nextVal;
    setCollapsedGroups(next);
  };

  const handleSelectGroup = (gid: ComparisonGroupId | "all") => {
    setSelectedGroup(gid);
    if (gid !== "all") {
      setCollapsedGroups((cur) => ({ ...cur, [gid]: false }));
    }
  };

  // Nhóm các hàng tiêu chí theo 10 nhóm chuẩn (đã áp dụng bộ lọc nhóm, ẩn tiêu chí & chỉ xem khác biệt)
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

  const activeSchools = report?.schools ?? [];
  const hasComparablePair = activeSchools.length >= 2;

  return (
    <div className="space-y-6">
      {/* ================================================================== */}
      {/* 1. KHU VỰC LỰA CHỌN 2–4 TRƯỜNG ĐẠI HỌC (THÊM / ĐỔI / ĐỔI THỨ TỰ / XOÁ) */}
      {/* ================================================================== */}
      <section
        aria-label="Khu vực lựa chọn trường đại học để so sánh"
        className="rounded-3xl border border-[#CFDFE2] bg-white p-5 shadow-xs sm:p-6"
      >
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-2 rounded-full bg-[#E8FAE8] px-3 py-1 text-xs font-extrabold text-[#1D6320]">
                <LuArrowLeftRight className="size-3.5" aria-hidden />
                <span>
                  Đang chọn {selectedIds.length}/{MAX_COMPARE} trường đại học
                </span>
              </span>
              {selectedIds.length >= MAX_COMPARE && (
                <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-1 text-[11px] font-bold text-amber-800">
                  <LuInfo className="size-3.5" aria-hidden />
                  Đã đạt giới hạn tối đa 4 trường
                </span>
              )}
            </div>
            <h2 className="mt-2 text-xl font-extrabold tracking-tight text-[#073A3B] sm:text-2xl">
              So sánh trường đại học cấp trường trên 10 nhóm tiêu chí chuẩn
            </h2>
            <p className="mt-1 text-xs text-slate-600 sm:text-sm">
              Chọn 2–4 trường để đối chiếu học phí (VNĐ), chi phí sinh hoạt, vị trí, tuyển sinh, kiểm định, việc làm, cơ sở vật chất, học bổng và ký túc xá.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {selectedIds.length < MAX_COMPARE && (
              <button
                type="button"
                onClick={openAddPicker}
                className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-[#41A336] bg-[#57D061] px-4 py-2.5 text-sm font-extrabold text-[#073A3B] shadow-2xs transition-colors hover:bg-[#96D962]"
              >
                <LuPlus className="size-4" aria-hidden />
                <span>Thêm trường</span>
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

        {/* 4 Ô TRƯỜNG ĐANG CHỌN */}
        <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {selectedIds.map((id, idx) => {
            const col = activeSchools.find((s) => s.id === id);
            const fallbackSchool = schoolLookup.get(id);
            const name = col?.shortName ?? fallbackSchool?.shortName ?? fallbackSchool?.name ?? id;
            const fullName = col?.name ?? fallbackSchool?.name ?? id;
            const code = col?.code ?? fallbackSchool?.code ?? "—";
            const city = col?.city ?? fallbackSchool?.city ?? "";
            const region = col?.region ?? fallbackSchool?.region ?? "bac";
            const type = col?.type ?? fallbackSchool?.type ?? "cong-lap";
            const instLabel = col?.institutionKindLabel ?? (fallbackSchool ? classifySchoolInstitution(fallbackSchool).label : "Trường Đại học");
            const tone = COMPARE_TONES[idx % COMPARE_TONES.length];
            const saved = hydrated && isSaved(`school:${id}`);

            return (
              <div
                key={id}
                className={cn(
                  "flex flex-col justify-between rounded-2xl border p-3.5 transition-all",
                  tone.chip,
                  tone.header,
                )}
              >
                <div className="flex items-start gap-3">
                  {fallbackSchool ? (
                    <SchoolLogo school={fallbackSchool} size="md" />
                  ) : (
                    <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-white text-xs font-bold text-slate-500">
                      {code}
                    </span>
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1">
                      <span className={cn("inline-block rounded-md px-1.5 py-0.5 font-mono text-[10px] uppercase", tone.badge)}>
                        {code}
                      </span>
                      {instLabel !== "Trường Đại học" && (
                        <span className="rounded-md bg-white/80 px-1.5 py-0.5 text-[10px] font-bold text-amber-800">
                          {instLabel}
                        </span>
                      )}
                    </div>
                    <h3 className="mt-1 line-clamp-1 text-sm font-extrabold text-[#073A3B]" title={fullName}>
                      {name}
                    </h3>
                    <p className="truncate text-[11.5px] text-slate-600">
                      {city || REGION_LABELS[region]} · {SCHOOL_TYPE_LABELS[type]}
                    </p>
                  </div>
                </div>

                {/* Thanh thao tác từng trường: Đổi thứ tự, Thay thế, Yêu thích, Xoá */}
                <div className="mt-3 flex items-center justify-between gap-1 border-t border-black/5 pt-2.5">
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={() => handleMoveSchool(idx, -1)}
                      aria-label={`Chuyển ${name} sang trái`}
                      title="Chuyển sang trái"
                      className="cursor-pointer rounded-lg border border-black/10 bg-white/90 p-1 text-slate-600 transition-colors hover:bg-white hover:text-[#073A3B] disabled:cursor-not-allowed disabled:opacity-35"
                    >
                      <LuArrowLeft className="size-3.5" aria-hidden />
                    </button>
                    <button
                      type="button"
                      disabled={idx === selectedIds.length - 1}
                      onClick={() => handleMoveSchool(idx, 1)}
                      aria-label={`Chuyển ${name} sang phải`}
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
                  </div>

                  <div className="flex items-center gap-0.5">
                    <button
                      type="button"
                      onClick={() => handleToggleFavorite(id, name)}
                      aria-label={saved ? `Bỏ lưu ${fullName}` : `Lưu ${fullName}`}
                      className={cn(
                        "cursor-pointer rounded-lg p-1 transition-colors",
                        saved ? "text-rose-500" : "text-slate-400 hover:bg-white hover:text-rose-500",
                      )}
                    >
                      <LuHeart className={cn("size-3.5", saved && "fill-current")} aria-hidden />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleRemoveSchool(id, name)}
                      aria-label={`Bỏ ${fullName} khỏi so sánh`}
                      className="cursor-pointer rounded-lg p-1 text-slate-400 transition-colors hover:bg-white hover:text-rose-600"
                    >
                      <LuX className="size-3.5" aria-hidden />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}

          {Array.from({ length: Math.max(0, MAX_COMPARE - selectedIds.length) }).map((_, i) => (
            <button
              key={`empty-slot-${i}`}
              type="button"
              onClick={openAddPicker}
              className="flex min-h-[116px] cursor-pointer flex-col items-center justify-center gap-1.5 rounded-2xl border-2 border-dashed border-slate-200 bg-paper-50/60 p-4 text-xs font-bold text-slate-500 transition-colors hover:border-[#57D061] hover:bg-[#F7FFF0] hover:text-[#073A3B]"
            >
              <LuPlus className="size-4.5" aria-hidden />
              <span>Thêm trường thứ {selectedIds.length + i + 1}</span>
            </button>
          ))}
        </div>

        {/* CÁC BỘ SO SÁNH ĐÃ LƯU CỤC BỘ (KHÔNG CẦN ĐĂNG NHẬP) */}
        {hydrated && savedSchoolComparisons.length > 0 && (
          <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3.5 text-xs">
            <span className="inline-flex items-center gap-1 font-bold text-slate-500">
              <LuBookmark className="size-3.5 text-[#287E29]" aria-hidden />
              Đã lưu:
            </span>
            {savedSchoolComparisons.slice(0, 5).map((entry) => (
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
                  onClick={() => deleteSavedSchoolComparison(entry.key)}
                  aria-label="Xoá bộ so sánh đã lưu"
                  className="cursor-pointer rounded-full p-0.5 text-slate-400 hover:bg-white hover:text-rose-600"
                >
                  <LuX className="size-3" aria-hidden />
                </button>
              </span>
            ))}
          </div>
        )}
      </section>

      {/* CẢNH BÁO TRƯỜNG KHÔNG CÒN TỒN TẠI TRONG LIÊN KẾT CHIA SẺ */}
      {report && report.missingIds.length > 0 && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900"
        >
          <div className="flex items-start gap-2">
            <LuTriangleAlert className="mt-0.5 size-4 shrink-0 text-amber-600" aria-hidden />
            <p>
              Một số mã trường không còn tồn tại trong hệ thống (<strong>{report.missingIds.join(", ")}</strong>) đã được loại khỏi bảng đối chiếu.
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
      {/* 2. CÁC TRẠNG THÁI: LỖI MẠNG / ĐANG TẢI / CHƯA ĐỦ 2 TRƯỜNG / HOẠT ĐỘNG */}
      {/* ================================================================== */}
      {error ? (
        <div role="alert" className="rounded-3xl border border-rose-200 bg-white p-8 text-center shadow-xs">
          <LuTriangleAlert className="mx-auto size-10 text-rose-500" aria-hidden />
          <h3 className="mt-3 text-base font-extrabold text-slate-900">Không thể tải dữ liệu so sánh</h3>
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
          <LuBuilding2 className="mx-auto size-12 text-slate-300" aria-hidden />
          <h3 className="mt-3 text-lg font-extrabold text-[#073A3B]">
            {activeSchools.length === 0
              ? "Chưa lựa chọn trường đại học nào"
              : `Đã chọn ${activeSchools[0].shortName} — hãy chọn thêm ít nhất 1 trường nữa`}
          </h3>
          <p className="mx-auto mt-1.5 max-w-lg text-sm leading-relaxed text-slate-500">
            Hệ thống hỗ trợ so sánh trực tiếp từ 2 đến 4 trường đại học ở cấp trường (không cần đăng nhập, không cần nhập điểm thi) trên đủ 10 nhóm tiêu chí chuẩn hóa.
          </p>
          <div className="mt-5 flex flex-wrap justify-center gap-3">
            <button
              type="button"
              onClick={openAddPicker}
              className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-[#57D061] px-5 py-2.5 text-sm font-extrabold text-[#073A3B] hover:bg-[#96D962]"
            >
              <LuPlus className="size-4" aria-hidden />
              <span>{activeSchools.length === 0 ? "Chọn trường đại học" : "Chọn trường thứ 2"}</span>
            </button>
            <Link
              href="/truong"
              className="inline-flex items-center gap-2 rounded-xl border border-[#CFDFE2] bg-white px-5 py-2.5 text-sm font-bold text-[#073A3B] hover:bg-[#F3F9FA]"
            >
              Mở trang Tìm trường
            </Link>
          </div>
        </div>
      ) : (
        <div className="space-y-6">
          {/* 2.1. TÓM TẮT KHÁCH QUAN TỪ COMPARISON ENGINE */}
          {report!.highlights.length > 0 && (
            <section aria-label="Điểm nổi bật khách quan từ hệ thống" className="grid grid-cols-1 gap-3 md:grid-cols-3">
              {report!.highlights.map((h) => (
                <div
                  key={h.key}
                  className={cn(
                    "rounded-2xl border bg-white p-4 shadow-2xs",
                    h.tone === "emerald"
                      ? "border-[#BBE5C3]"
                      : h.tone === "amber"
                        ? "border-amber-200"
                        : "border-sky-200",
                  )}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-extrabold tracking-wide text-[#0F4F50] uppercase">
                      {h.title}
                    </span>
                    <span
                      className={cn(
                        "rounded-full border px-2 py-0.5 text-[10px] font-bold",
                        STATUS_BADGE_CLASSES[h.status],
                      )}
                    >
                      {DATA_STATUS_META[h.status].shortLabel}
                    </span>
                  </div>
                  <p className="mt-2 text-base font-extrabold text-[#073A3B]">{h.headline}</p>
                  <p className="mt-1 text-xs leading-relaxed text-slate-600">{h.detail}</p>
                </div>
              ))}
            </section>
          )}

          {/* 2.2. KHU VỰC ĐIỀU KHIỂN: LỌC 10 NHÓM, CHỈ KHÁC BIỆT, ẨN/HIỆN TIÊU CHÍ, LƯU & CHIA SẺ */}
          <section
            aria-label="Thanh điều khiển bộ lọc so sánh"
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
                        {COMPARISON_CRITERIA_REGISTRY.map((c) => {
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
                  <span>{allCollapsed ? "Mở rộng 10 nhóm" : "Thu gọn tất cả"}</span>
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

            {/* LỌC NHANH THEO 10 NHÓM TIÊU CHÍ (THỨ TỰ ƯU TIÊN NHU CẦU MỤC 14) */}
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
                Tất cả 10 nhóm
              </button>
              {COMPARISON_GROUPS.map((g) => (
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

          {/* 2.3. BẢNG SO SÁNH 10 NHÓM TIÊU CHÍ (STICKY HEADER & CỘT TIÊU CHÍ, RESPONSIVE) */}
          <section
            aria-label="Bảng so sánh chi tiết 10 nhóm tiêu chí cấp trường"
            className="overflow-hidden rounded-3xl border border-[#CFDFE2] bg-white shadow-xs"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#CFDFE2] bg-[#F3F9FA] px-5 py-3.5 sm:px-6">
              <div>
                <h3 className="text-base font-extrabold text-[#073A3B]">
                  Bảng đối chiếu cấp trường ({activeSchools.length} trường · {totalVisibleRows} tiêu chí đang hiển thị)
                </h3>
                <p className="mt-0.5 text-xs text-[#486668]">
                  Mọi ô đều gắn trạng thái kiểm chứng, nguồn tham chiếu và giữ nguyên khoảng giá trị (không đánh đồng dữ liệu thiếu bằng 0).
                </p>
              </div>
              <span className="font-mono text-[11px] font-semibold text-slate-500">
                Engine v{report!.engineVersion}
              </span>
            </div>

            {totalVisibleRows === 0 ? (
              <div className="p-10 text-center">
                <LuInfo className="mx-auto size-10 text-slate-300" aria-hidden />
                <p className="mt-2.5 text-sm font-bold text-[#073A3B]">
                  Không có sự khác biệt nào trong nhóm tiêu chí đang chọn
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  Các trường đang có dữ liệu giống nhau ở các tiêu chí hiện hành hoặc bạn đang ẩn nhiều tiêu chí.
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
                      Hiển thị lại tất cả 10 nhóm tiêu chí
                    </button>
                  )}
                </div>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[780px] table-fixed border-collapse text-left text-sm">
                  <colgroup>
                    <col className="w-60" />
                    {activeSchools.map((s) => (
                      <col key={s.id} />
                    ))}
                  </colgroup>

                  <thead className="sticky top-0 z-20 shadow-2xs">
                    <tr className="border-b border-[#CFDFE2] bg-white align-top">
                      <th
                        scope="col"
                        className="bg-[#F8FBFC] p-4 text-xs font-extrabold tracking-wider text-[#486668] uppercase md:sticky md:left-0 md:z-30 sm:p-5"
                      >
                        Tiêu chí cấp trường
                      </th>
                      {activeSchools.map((school, idx) => {
                        const tone = COMPARE_TONES[idx % COMPARE_TONES.length];
                        const fullSchoolObj = schoolLookup.get(school.id);
                        return (
                          <th
                            key={school.id}
                            scope="col"
                            className={cn("border-l border-slate-100 bg-white p-4 align-top sm:p-5", tone.header)}
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div className="flex items-center gap-2">
                                {fullSchoolObj && <SchoolLogo school={fullSchoolObj} size="sm" />}
                                <span className={cn("rounded-md px-2 py-0.5 font-mono text-[10.5px]", tone.badge)}>
                                  {school.code || "—"}
                                </span>
                              </div>
                              <Link
                                href={`/truong/${school.slug}`}
                                aria-label={`Mở hồ sơ ${school.name}`}
                                className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-500 transition-colors hover:border-[#57D061] hover:text-[#073A3B]"
                              >
                                <LuExternalLink className="size-3.5" aria-hidden />
                              </Link>
                            </div>
                            <Link
                              href={`/truong/${school.slug}`}
                              className="mt-2 block text-sm leading-snug font-extrabold text-[#073A3B] hover:text-primary-700 hover:underline"
                            >
                              {school.name}
                            </Link>
                            <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-[11px] font-medium text-slate-500">
                              <span>{school.institutionKindLabel}</span>
                              <span>·</span>
                              <span title="Tỷ lệ tiêu chí hiện có thông tin trên tổng 32 tiêu chí">
                                Đủ {school.dataCompletenessPercent}% tiêu chí
                              </span>
                            </div>
                          </th>
                        );
                      })}
                    </tr>
                  </thead>

                  <tbody className="divide-y divide-slate-100 text-xs sm:text-[13px]">
                    {visibleGroupsWithRows.map(({ group, rows }) => {
                      const isCollapsed = selectedGroup === "all" && Boolean(collapsedGroups[group.id]);
                      return (
                        <Fragment key={group.id}>
                          <tr className="border-y border-[#D5E4E6] bg-[#EDF5F6]">
                            <th colSpan={activeSchools.length + 1} scope="colgroup" className="p-0">
                              <button
                                type="button"
                                onClick={() => toggleGroupCollapsed(group.id)}
                                aria-expanded={!isCollapsed}
                                className="flex w-full cursor-pointer items-center justify-between gap-3 px-4 py-3 text-left transition-colors hover:bg-[#E4F0F2] sm:px-5"
                              >
                                <div className="min-w-0">
                                  <div className="flex flex-wrap items-center gap-2">
                                    <span className="rounded bg-[#073A3B] px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#96D962]">
                                      {group.step}
                                    </span>
                                    <span className="text-xs font-extrabold tracking-wide text-[#073A3B] uppercase">
                                      {group.title}
                                    </span>
                                    <span className="rounded-full bg-white px-2 py-0.5 text-[10.5px] font-bold text-slate-600">
                                      {rows.length} tiêu chí
                                    </span>
                                  </div>
                                  <p className="mt-0.5 text-[11px] font-normal text-[#486668]">
                                    {group.description}
                                  </p>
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
                              const tooltipOpen = openTooltipCode === row.config.code;
                              return (
                                <tr
                                  key={row.config.code}
                                  className={cn(
                                    "transition-colors hover:bg-slate-50/70",
                                    row.hasDifference && "bg-[#FCFFFC]",
                                  )}
                                >
                                  <th
                                    scope="row"
                                    className="bg-[#F8FBFC] p-4 align-top text-left md:sticky md:left-0 md:z-10 sm:px-5"
                                  >
                                    <div className="flex items-start justify-between gap-1.5">
                                      <span className="font-bold text-[#073A3B]">{row.config.label}</span>
                                      <button
                                        type="button"
                                        onClick={() =>
                                          setOpenTooltipCode((cur) => (cur === row.config.code ? null : row.config.code))
                                        }
                                        aria-label={`Giải thích tiêu chí ${row.config.label}`}
                                        aria-expanded={tooltipOpen}
                                        className="mt-0.5 shrink-0 cursor-pointer rounded p-0.5 text-slate-400 hover:bg-white hover:text-[#073A3B]"
                                      >
                                        <LuCircleHelp className="size-3.5" aria-hidden />
                                      </button>
                                    </div>

                                    {row.config.unit && (
                                      <p className="mt-0.5 font-mono text-[10.5px] font-medium text-slate-400">
                                        Đơn vị: {row.config.unit}
                                      </p>
                                    )}

                                    {!row.comparable && (
                                      <p className="mt-1.5 inline-flex items-start gap-1 rounded-lg border border-amber-200 bg-amber-50 px-2 py-1 text-[10.5px] leading-snug font-semibold text-amber-900">
                                        <LuTriangleAlert className="mt-0.5 size-3 shrink-0 text-amber-600" aria-hidden />
                                        <span>Không thể so sánh trực tiếp</span>
                                      </p>
                                    )}

                                    {tooltipOpen && (
                                      <div className="mt-2 rounded-xl border border-[#CFDFE2] bg-white p-2.5 text-[11px] leading-relaxed font-normal text-slate-600 shadow-xs">
                                        <p>{row.config.tooltip}</p>
                                        {row.incompatibilityReason && (
                                          <p className="mt-1 font-semibold text-amber-800">
                                            Lưu ý tương thích: {row.incompatibilityReason}
                                          </p>
                                        )}
                                      </div>
                                    )}
                                  </th>

                                  {row.cells.map((cell) => {
                                    const statusInfo = DATA_STATUS_META[cell.status];
                                    const isMissing = cell.evaluation === "missing";
                                    return (
                                      <td
                                        key={cell.schoolId}
                                        className={cn(
                                          "border-l border-slate-100 p-4 align-top sm:px-5",
                                          cell.evaluation === "advantage" && "bg-[#F4FFF6]/60",
                                        )}
                                      >
                                        <div className="space-y-1.5">
                                          <p
                                            className={cn(
                                              "leading-snug",
                                              isMissing
                                                ? "text-xs text-slate-400 italic"
                                                : "font-extrabold text-[#073A3B] tabular-nums",
                                            )}
                                          >
                                            {cell.displayValue}
                                          </p>

                                          {cell.listItems && cell.listItems.length > 0 && (
                                            <ul className="space-y-1 pt-0.5 text-[11.5px] text-slate-700">
                                              {cell.listItems.slice(0, 6).map((it, i) => (
                                                <li key={i} className="flex items-start gap-1.5">
                                                  <span className="mt-1.5 size-1 shrink-0 rounded-full bg-[#287E29]" aria-hidden />
                                                  <span>{it}</span>
                                                </li>
                                              ))}
                                            </ul>
                                          )}

                                          {cell.subText && (
                                            <p className="text-[11px] leading-relaxed text-slate-500">{cell.subText}</p>
                                          )}

                                          {cell.assumption && (
                                            <p className="rounded-lg bg-sky-50/70 px-2 py-1 text-[10.5px] leading-snug text-sky-900">
                                              Giả định: {cell.assumption}
                                            </p>
                                          )}

                                          <div className="flex flex-wrap items-center gap-1.5 pt-1">
                                            <span
                                              title={statusInfo.description}
                                              className={cn(
                                                "inline-flex rounded-full border px-2 py-0.5 text-[10px] font-bold",
                                                STATUS_BADGE_CLASSES[cell.status],
                                              )}
                                            >
                                              {statusInfo.shortLabel}
                                            </span>
                                            <CellEvaluationBadge cell={cell} />
                                          </div>

                                          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 pt-0.5 text-[10.5px] text-slate-400">
                                            {cell.linkUrl && (
                                              <a
                                                href={cell.linkUrl}
                                                target="_blank"
                                                rel="noopener noreferrer"
                                                className="inline-flex items-center gap-1 font-bold text-[#287E29] hover:underline"
                                              >
                                                <span>{cell.linkLabel || "Mở liên kết"}</span>
                                                <LuExternalLink className="size-3" aria-hidden />
                                              </a>
                                            )}
                                            {cell.sourceUrl && cell.sourceUrl !== cell.linkUrl && (
                                              <a
                                                href={cell.sourceUrl}
                                                target="_blank"
                                                rel="noopener noreferrer"
                                                className="inline-flex items-center gap-0.5 font-medium text-slate-500 hover:text-[#073A3B] hover:underline"
                                              >
                                                <span>{cell.sourceLabel || "Nguồn tham khảo"}</span>
                                                <LuExternalLink className="size-2.5" aria-hidden />
                                              </a>
                                            )}
                                            {!cell.sourceUrl && cell.sourceLabel && <span>{cell.sourceLabel}</span>}
                                            {cell.updatedAt && <span>Cập nhật: {cell.updatedAt}</span>}
                                          </div>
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

          {/* 2.4. KHU VỰC BIỂU ĐỒ TRỰC QUAN CẤP TRƯỜNG (CHỈ HIỂN THỊ KHI DỮ LIỆU PHÙ HỢP) */}
          <SchoolCostAndCutoffCharts report={report!} />

          {/* 2.5. KHU VỰC AI INSIGHT ĐỘC LẬP (CHỊU LỖI — KHÔNG LÀM GIÁN ĐOẠN BẢNG SO SÁNH) */}
          <SchoolAiInsightPanel
            insight={aiInsight}
            loading={aiLoading}
            error={aiError}
            onRetry={retryAi}
          />
        </div>
      )}

      {/* ================================================================== */}
      {/* 3. MODAL TÌM KIẾM & THÊM / THAY THẾ TRƯỜNG ĐẠI HỌC THÔNG MINH */}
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
            aria-labelledby="school-compare-dialog-title"
            className="flex max-h-[85vh] w-full max-w-2xl flex-col overflow-hidden rounded-3xl border border-[#CFDFE2] bg-white shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
              <div>
                <h3 id="school-compare-dialog-title" className="text-lg font-extrabold text-[#073A3B]">
                  {pickerMode.kind === "replace"
                    ? `Thay thế "${pickerMode.targetSchoolName}" bằng trường khác`
                    : `Thêm trường đại học vào bàn cân (${selectedIds.length}/${MAX_COMPARE})`}
                </h3>
                <p className="text-xs text-slate-500">
                  Tìm kiếm thông minh không dấu theo tên trường, viết tắt, mã trường, tỉnh/thành phố hoặc cơ sở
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
                  placeholder="Nhập tên trường, viết tắt hoặc mã trường, VD: Bách Khoa, NEU, QSB, Đà Nẵng..."
                  className="w-full rounded-xl border border-[#CFDFE2] bg-white py-2.5 pr-4 pl-10 text-sm font-medium text-slate-900 focus:border-[#57D061] focus:ring-2 focus:ring-[#57D061]/25 focus:outline-none"
                />
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                {(["all", "bac", "trung", "nam"] as const).map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => setSearchRegion(r)}
                    className={cn(
                      "cursor-pointer rounded-full px-3 py-1 text-xs font-bold transition-colors",
                      searchRegion === r
                        ? "bg-[#073A3B] text-white"
                        : "border border-[#CFDFE2] bg-white text-slate-600 hover:bg-slate-100",
                    )}
                  >
                    {r === "all" ? "Mọi khu vực" : REGION_LABELS[r as Region]}
                  </button>
                ))}
                <span className="mx-1 h-4 w-px bg-slate-200" aria-hidden />
                {(["all", "cong-lap", "tu-thuc", "quoc-te"] as const).map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setSearchType(t)}
                    className={cn(
                      "cursor-pointer rounded-full px-3 py-1 text-xs font-bold transition-colors",
                      searchType === t
                        ? "bg-[#287E29] text-white"
                        : "border border-[#CFDFE2] bg-white text-slate-600 hover:bg-slate-100",
                    )}
                  >
                    {t === "all" ? "Mọi loại hình" : SCHOOL_TYPE_LABELS[t as SchoolType]}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex-1 space-y-2 overflow-y-auto p-4 sm:p-6">
              {searchResults.length === 0 ? (
                <p className="py-10 text-center text-sm text-slate-500">
                  Không tìm thấy trường đại học khớp từ khóa hoặc bộ lọc hiện tại.
                </p>
              ) : (
                searchResults.map((school) => {
                  const isSelected = selectedIds.includes(school.id);
                  const inst = classifySchoolInstitution(school);
                  return (
                    <button
                      key={school.id}
                      type="button"
                      disabled={isSelected}
                      onClick={() => handlePickSchool(school)}
                      className={cn(
                        "flex w-full cursor-pointer items-center justify-between gap-3 rounded-2xl border p-3.5 text-left transition-all",
                        isSelected
                          ? "cursor-not-allowed border-[#C9F7CE] bg-[#F4FFF4] opacity-75"
                          : "border-slate-200 bg-white hover:border-[#57D061] hover:bg-[#F7FFF0]",
                      )}
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <SchoolLogo school={school} size="sm" />
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <p className="truncate text-sm font-bold text-[#073A3B]">{school.name}</p>
                            {inst.kind !== "truong-dai-hoc" && (
                              <span className="rounded bg-amber-50 px-1.5 py-0.5 text-[10px] font-bold text-amber-800">
                                {inst.label}
                              </span>
                            )}
                          </div>
                          <p className="mt-0.5 text-xs text-slate-500">
                            Mã <strong className="font-mono text-slate-700">{school.code || "—"}</strong> ·{" "}
                            {SCHOOL_TYPE_LABELS[school.type]} · {school.city || REGION_LABELS[school.region]}
                          </p>
                        </div>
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
