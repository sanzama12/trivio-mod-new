"use client";

import { Fragment, useId, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  LuArrowLeft,
  LuArrowLeftRight,
  LuArrowRight,
  LuBookOpen,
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
} from "react-icons/lu";
import type { Major, MajorGroup, Region } from "@/domain/types";
import { DATA_STATUS_META } from "@/domain/school-comparison";
import {
  MAJOR_COMPARISON_GROUPS,
  MAJOR_CRITERIA_REGISTRY,
  type ComparisonCell,
  type DataVerificationStatus,
  type MajorComparisonGroupId,
} from "@/domain/major-comparison";
import { REGION_LABELS, SCHOOL_TYPE_LABELS } from "@/services/program.filters";
import { resolveMajorEnglishName } from "@/lib/major-compare-utils";
import { normalizeVi } from "@/lib/text";
import { GroupIcon } from "@/components/ui/group-icon";
import { SchoolLogo } from "@/components/school/school-logo";
import { COMPARE_TONES } from "@/components/compare/compare-primitives";
import { useModal } from "@/components/ui/use-modal";
import { MAX_MAJOR_COMPARE } from "@/stores/trovio-store";
import { cn } from "@/lib/cn";
import { MajorCompareCharts } from "./major-compare-charts";
import { MajorAiInsightPanel } from "./major-ai-insight-panel";
import { useMajorCompare } from "./use-major-compare";

export interface MajorCompareViewProps {
  initialMajors: Major[];
  groups: MajorGroup[];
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
  const [selectedGroup, setSelectedGroup] = useState<MajorComparisonGroupId | "all">("all");
  const [hiddenCriteria, setHiddenCriteria] = useState<string[]>([]);
  const [criteriaMenuOpen, setCriteriaMenuOpen] = useState(false);
  const [openTooltipCode, setOpenTooltipCode] = useState<string | null>(null);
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
        className="rounded-3xl border border-[#CFDFE2] bg-white p-5 shadow-xs sm:p-6"
      >
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-2 rounded-full bg-[#E8FAE8] px-3 py-1 text-xs font-extrabold text-[#1D6320]">
                <LuArrowLeftRight className="size-3.5" aria-hidden />
                <span>
                  Đang chọn {selectedIds.length}/{MAX_MAJOR_COMPARE} ngành đào tạo
                </span>
              </span>
              {selectedIds.length >= MAX_MAJOR_COMPARE && (
                <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-1 text-[11px] font-bold text-amber-800">
                  <LuInfo className="size-3.5" aria-hidden />
                  Đã đạt giới hạn tối đa {MAX_MAJOR_COMPARE} ngành
                </span>
              )}
            </div>
            <h2 className="mt-2 text-xl font-extrabold tracking-tight text-[#073A3B] sm:text-2xl">
              So sánh ngành học theo 4 nhóm tiêu chí trọng tâm
            </h2>
            <p className="mt-1 text-xs text-slate-600 sm:text-sm">
              Đặt song song 2–3 ngành theo Học phí &amp; Thời gian, Xét tuyển, Ưu &amp; Hạn chế và Trường đào tạo.
            </p>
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
                <div className="flex items-start gap-3">
                  {groupObj ? (
                    <GroupIcon group={groupObj} className="size-11 rounded-xl bg-white/90" />
                  ) : (
                    <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-white text-xs font-bold text-[#0F4F50]">
                      <LuBookOpen className="size-5" aria-hidden />
                    </span>
                  )}

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1">
                      {code ? (
                        <span className={cn("inline-block rounded-md px-1.5 py-0.5 font-mono text-[10px]", tone.badge)}>
                          {code}
                        </span>
                      ) : null}
                      <span className="truncate rounded-md bg-white/80 px-1.5 py-0.5 text-[10px] font-bold text-[#0F4F50]">
                        {groupName}
                      </span>
                    </div>
                    <h3 className="mt-1 line-clamp-1 text-sm font-extrabold text-[#073A3B]" title={name}>
                      {name}
                    </h3>
                    <p className="truncate text-[11px] text-slate-600" title={enName ?? undefined}>
                      {enName || (col ? `${col.trainingSchoolCount} trường đào tạo trên hệ thống` : "Đang tải hồ sơ…")}
                    </p>
                  </div>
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
          <LuBookOpen className="mx-auto size-12 text-slate-300" aria-hidden />
          <h3 className="mt-3 text-lg font-extrabold text-[#073A3B]">
            {activeMajors.length === 0
              ? "Chưa chọn ngành học nào để so sánh"
              : `Đã chọn ngành ${activeMajors[0].name} — hãy chọn thêm ít nhất 1 ngành nữa`}
          </h3>
          <p className="mx-auto mt-1.5 max-w-lg text-sm leading-relaxed text-slate-500">
            Chọn từ 2 đến 3 ngành đào tạo để đối chiếu nhanh học phí, thời gian đào tạo, thông tin xét tuyển, ưu &amp; hạn chế và danh sách trường mở ngành.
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
          {/* 2.1. TÓM TẮT KHÁCH QUAN TỪ MAJOR COMPARISON ENGINE (TRUNG LẬP 100%) */}
          {report!.highlights.length > 0 && (
            <section aria-label="Điểm nổi bật khách quan giữa các ngành" className="grid grid-cols-1 gap-3 md:grid-cols-3">
              {report!.highlights.map((h) => (
                <div
                  key={h.key}
                  className={cn(
                    "rounded-2xl border bg-white p-4 shadow-2xs",
                    h.tone === "emerald"
                      ? "border-[#BBE5C3]"
                      : h.tone === "amber"
                        ? "border-amber-200"
                        : h.tone === "sky"
                          ? "border-sky-200"
                          : "border-[#CFDFE2]",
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

          {/* 2.2. THANH ĐIỀU KHIỂN: CHỈ KHÁC BIỆT, ẨN/HIỆN TIÊU CHÍ, THU GỌN, LƯU, CHIA SẺ & 5 NHÓM TRỌNG TÂM */}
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
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#CFDFE2] bg-[#F3F9FA] px-5 py-3.5 sm:px-6">
              <div>
                <h3 className="text-base font-extrabold text-[#073A3B]">
                  Bảng đối chiếu cấp ngành học ({activeMajors.length} ngành · {totalVisibleRows} tiêu chí đang hiển thị)
                </h3>
                <p className="mt-0.5 text-xs text-[#486668]">
                  Mỗi ô gắn trạng thái xác minh minh bạch; không mặc định học phí thấp, lương cao hay thời gian ngắn là ngành tốt hơn.
                </p>
              </div>
              <span className="font-mono text-[11px] font-semibold text-slate-500">
                Major Engine v{report!.engineVersion}
              </span>
            </div>

            {totalVisibleRows === 0 ? (
              <div className="p-10 text-center">
                <LuInfo className="mx-auto size-10 text-slate-300" aria-hidden />
                <p className="mt-2.5 text-sm font-bold text-[#073A3B]">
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
                              <div className="flex items-center gap-2">
                                <GroupIcon
                                  group={{ icon: major.groupIcon, tone: major.groupTone }}
                                  className="size-9 rounded-lg"
                                />
                                {major.code ? (
                                  <span className={cn("rounded-md px-2 py-0.5 font-mono text-[10.5px]", tone.badge)}>
                                    {major.code}
                                  </span>
                                ) : null}
                              </div>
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
                            {major.englishName && (
                              <p className="mt-0.5 truncate text-[11px] font-medium text-slate-500" title={major.englishName}>
                                {major.englishName}
                              </p>
                            )}
                            <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-[11px] font-medium text-slate-500">
                              <span>{major.groupName}</span>
                              <span>·</span>
                              <span title={`Tỷ lệ tiêu chí hiện có thông tin trên tổng ${MAJOR_CRITERIA_REGISTRY.length} tiêu chí trọng tâm`}>
                                Đủ {major.dataCompletenessPercent}% tiêu chí
                              </span>
                            </div>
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
                                    className="border-r border-[#CFDFE2] bg-[#F3F8F9] p-4 align-top text-left md:sticky md:left-0 md:z-10 sm:px-5"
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

                                  {row.cells.map((cell, cellIdx) => {
                                    const statusInfo = DATA_STATUS_META[cell.status];
                                    const isMissing = cell.evaluation === "missing";
                                    return (
                                      <td
                                        key={cell.schoolId}
                                        className={cn(
                                          "p-4 align-top sm:px-5",
                                          cellIdx > 0 ? "border-l-2 border-[#B8D0D4]" : "border-l border-[#CFDFE2]",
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
                                              {cell.listItems.slice(0, 5).map((it, i) => (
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
                                            <MajorCellBadge cell={cell} />
                                          </div>

                                          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 pt-0.5 text-[10.5px] text-slate-400">
                                            {cell.sourceUrl ? (
                                              <a
                                                href={cell.sourceUrl}
                                                target="_blank"
                                                rel="noopener noreferrer"
                                                className="inline-flex items-center gap-0.5 font-medium text-slate-500 hover:text-[#073A3B] hover:underline"
                                              >
                                                <span>{cell.sourceLabel || "Nguồn tham khảo"}</span>
                                                <LuExternalLink className="size-2.5" aria-hidden />
                                              </a>
                                            ) : cell.sourceLabel ? (
                                              <span>{cell.sourceLabel}</span>
                                            ) : null}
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
                      Các trường đại học đang đào tạo nhóm ngành này
                    </h3>
                  </div>
                  <p className="mt-0.5 text-xs text-[#486668]">
                    Chỉ giới thiệu danh sách trường theo thứ tự bảng chữ cái trung lập — không xếp hạng hay so sánh chất lượng giữa các trường.
                  </p>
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
                      <div className="flex min-w-0 items-center gap-3">
                        {group && <GroupIcon group={group} className="size-10 rounded-xl" />}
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
