"use client";

import { useId, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  LuArrowRight,
  LuBookmark,
  LuEye,
  LuHeart,
  LuPlus,
  LuRefreshCw,
  LuRotateCcw,
  LuSearch,
  LuShare2,
  LuTrash2,
  LuTriangleAlert,
  LuX,
} from "@/components/ui/icons";
import type { Region, School, SchoolType } from "@/domain/types";
import { REGION_LABELS, SCHOOL_TYPE_LABELS } from "@/services/program.filters";
import { formatScore, formatTuition } from "@/lib/format";
import { classifySchoolInstitution } from "@/lib/school-compare-utils";
import {
  COMPARE_TONES,
  DiffRowBadge,
  MISSING_DIFF_CELL_STYLE,
  normalizeDiffSignature,
  resolveRowDiffTones,
  type CellDiffToneAssignment,
} from "@/classic/components/compare/compare-primitives";
import { SchoolLogo } from "@/components/school/school-logo";
import { McdmDecisionPanel } from "@/components/compare/mcdm-decision-panel";
import {
  evaluateSchoolsMcdm,
  SCHOOL_COMPARE_CRITERIA,
  SCHOOL_COMPARE_PRESETS,
  type ComparisonPresetConfig,
  type ComparisonPresetId,
  type StudentScoreProfile,
} from "@/services/comparison-mcdm.engine";
import { useModal } from "@/components/ui/use-modal";
import { MAX_SCHOOL_COMPARE } from "@/stores/trovio-store";
import { cn } from "@/lib/cn";
import { useSchoolCompare } from "@/components/school/use-school-compare";

export interface SchoolCompareViewProps {
  initialSchools?: School[];
}

function getSchoolCellSurfaceClass(assignment: CellDiffToneAssignment | undefined, colIdx: number): string {
  if (assignment?.kind === "diff") {
    return assignment.tone.diffCell;
  }
  if (assignment?.kind === "missing") {
    return MISSING_DIFF_CELL_STYLE.cell;
  }
  return cn("bg-white", colIdx > 0 && "border-l-2 border-[#B8D0D4]");
}

export function SchoolCompareView({ initialSchools = [] }: SchoolCompareViewProps) {
  const searchInputId = useId();
  const modalRef = useRef<HTMLDivElement>(null);
  const [diffOnly, setDiffOnly] = useState(false);
  const [scoreProfile, setScoreProfile] = useState<StudentScoreProfile>({
    rawScore: null,
    area: "KV3",
    object: "NONE",
  });
  const [activePreset, setActivePreset] = useState<ComparisonPresetId | "custom">("balanced");
  const [userWeights, setUserWeights] = useState<Record<string, number>>(
    () => ({ ...SCHOOL_COMPARE_PRESETS[0].weights }),
  );

  const {
    selectedIds,
    report,
    loading,
    error,
    retryLoad,
    searchQuery,
    setSearchQuery,
    searchRegion,
    setSearchRegion,
    searchType,
    setSearchType,
    searchResults,
    pickerMode,
    openAddPicker,
    closePicker,
    handlePickSchool,
    handleRemoveSchool,
    handleToggleFavorite,
    handleClearAll,
    handleRemoveMissingIds,
    handleSaveComparison,
    handleShareComparison,
    savedSchoolComparisons,
    handleRestoreSavedComparison,
    deleteSavedSchoolComparison,
    isFavoriteSchool,
    hydrated,
  } = useSchoolCompare({ initialSchools });

  useModal(modalRef, pickerMode !== null, closePicker);

  const schools = useMemo(() => report?.schools ?? [], [report?.schools]);
  const displayYear = useMemo(() => {
    const years = schools
      .map((s) => s.thptCutoffYear ?? s.latestAdmissionYear)
      .filter((y): y is number => typeof y === "number" && y > 2000);
    return years.length > 0 ? Math.max(...years) : 2026;
  }, [schools]);

  const rowDiffs = useMemo(() => {
    const region = resolveRowDiffTones(
      schools.map((s) => normalizeDiffSignature(s.city || REGION_LABELS[s.region])),
    );
    const type = resolveRowDiffTones(
      schools.map((s) => normalizeDiffSignature(SCHOOL_TYPE_LABELS[s.type] || "Công lập")),
    );
    const tuition = resolveRowDiffTones(
      schools.map((s) =>
        s.tuitionAvgMillion != null && s.tuitionAvgMillion > 0
          ? `${s.tuitionAvgMillion}`
          : null,
      ),
    );
    const cutoff = resolveRowDiffTones(
      schools.map((s) =>
        s.thptCutoffMin != null && s.thptCutoffMax != null
          ? `${s.thptCutoffMin}:${s.thptCutoffMax}:${s.thptCutoffYear ?? displayYear}`
          : null,
      ),
    );
    const featuredPrograms = resolveRowDiffTones(
      schools.map((s) => {
        const list = s.featuredPrograms ?? [];
        if (list.length === 0) return null;
        return list
          .map((p) => normalizeDiffSignature(`${p.name}:${p.admissionCode ?? ""}:${p.latestScore ?? ""}`) ?? "")
          .sort()
          .join("|");
      }),
    );
    const admissionMethods = resolveRowDiffTones(
      schools.map((s) => {
        const tags = s.admissionMethodTags ?? [];
        if (tags.length === 0) return null;
        return [...tags]
          .map((t) => normalizeDiffSignature(t) ?? "")
          .sort()
          .join("|");
      }),
    );
    const programCount = resolveRowDiffTones(
      schools.map((s) => ((s.programCount ?? 0) > 0 ? String(s.programCount) : null)),
    );

    const allFlags = [
      region.hasDifference,
      type.hasDifference,
      tuition.hasDifference,
      cutoff.hasDifference,
      featuredPrograms.hasDifference,
      admissionMethods.hasDifference,
      programCount.hasDifference,
    ];

    return {
      region,
      type,
      tuition,
      cutoff,
      featuredPrograms,
      admissionMethods,
      programCount,
      diffCount: allFlags.filter(Boolean).length,
      totalCount: allFlags.length,
    };
  }, [schools, displayYear]);

  const sharedMethodNormalizedSet = useMemo(() => {
    const withTags = schools
      .map((s) => (s.admissionMethodTags ?? []).map((t) => normalizeDiffSignature(t) ?? "").filter(Boolean))
      .filter((arr) => arr.length > 0);
    if (withTags.length < 2) return new Set<string>();
    const [first, ...rest] = withTags;
    return new Set(first.filter((sig) => rest.every((other) => other.includes(sig))));
  }, [schools]);

  const schoolMcdm = useMemo(() => {
    if (schools.length < 2) return null;
    return evaluateSchoolsMcdm(schools, { scoreProfile, userWeights });
  }, [schools, scoreProfile, userWeights]);

  const schoolColIndexById = useMemo(() => {
    const map: Record<string, number> = {};
    schools.forEach((s, idx) => {
      map[s.id] = idx;
    });
    return map;
  }, [schools]);

  const handleSelectSchoolPreset = (preset: ComparisonPresetConfig) => {
    setActivePreset(preset.id);
    setUserWeights({ ...preset.weights });
  };
  const handleChangeSchoolWeight = (criterionId: string, weight: number) => {
    setActivePreset("custom");
    setUserWeights((cur) => ({ ...cur, [criterionId]: weight }));
  };
  const handleResetSchoolWeights = () => {
    setActivePreset("balanced");
    setUserWeights({ ...SCHOOL_COMPARE_PRESETS[0].weights });
  };

  if (!hydrated) {
    return <div className="h-72 animate-pulse rounded-3xl border border-[#CFDFE2] bg-white" />;
  }

  return (
    <div className="space-y-4">
      {/* Các bộ so sánh đã lưu */}
      {savedSchoolComparisons.length > 0 ? (
        <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-[#CFDFE2] bg-white px-4 py-2.5 text-xs shadow-xs">
          <span className="font-bold text-[#0F4F50]">Đã lưu:</span>
          {savedSchoolComparisons.map((item) => {
            const title = item.labels.join(" vs ");
            return (
              <div
                key={item.key}
                className="inline-flex items-center overflow-hidden rounded-full border border-[#CFDFE2] bg-[#F3F9FA]"
              >
                <button
                  type="button"
                  onClick={() => handleRestoreSavedComparison(item.ids)}
                  className="cursor-pointer px-3 py-1 font-semibold text-[#073A3B] hover:bg-[#E8FAE8]"
                >
                  {title}
                </button>
                <button
                  type="button"
                  onClick={() => deleteSavedSchoolComparison(item.key)}
                  aria-label={`Xoá bộ so sánh ${title}`}
                  className="cursor-pointer border-l border-[#CFDFE2] px-2 py-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                >
                  <LuTrash2 className="size-3" />
                </button>
              </div>
            );
          })}
        </div>
      ) : null}

      {/* Cảnh báo mã trường không còn tồn tại */}
      {report && report.missingIds.length > 0 ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900">
          <p className="flex items-center gap-2 font-medium">
            <LuTriangleAlert className="size-4 shrink-0 text-amber-600" aria-hidden />
            <span>Có {report.missingIds.length} mã trường không còn tồn tại trong danh mục hiện hành.</span>
          </p>
          <button
            type="button"
            onClick={handleRemoveMissingIds}
            className="cursor-pointer rounded-lg border border-amber-300 bg-white px-3 py-1 font-bold text-amber-900 hover:bg-amber-100"
          >
            Loại bỏ mã lỗi
          </button>
        </div>
      ) : null}

      {/* Thẻ nhận định đối chiếu trắc nghiệm Holland (nếu người dùng đã làm trắc nghiệm) */}
      {report && report.highlights.length > 0 && schools.length >= 2 ? (
        <div className="grid grid-cols-1 gap-3">
          {report.highlights.map((h) => (
            <div
              key={h.key}
              className="rounded-2xl border border-[#BCE8A2] bg-[#F7FFF0] px-4 py-3.5 shadow-2xs"
            >
              <span className="text-[11px] font-extrabold tracking-wide text-[#287E29] uppercase">
                {h.title}
              </span>
              <p className="mt-0.5 text-sm font-extrabold text-[#073A3B]">{h.headline}</p>
              <p className="mt-1 text-xs leading-relaxed text-slate-700">{h.detail}</p>
            </div>
          ))}
        </div>
      ) : null}

      {/* Bảng phân tích đa tiêu chí TOPSIS + Shannon Entropy + Biên Pareto */}
      {schoolMcdm && schools.length >= 2 ? (
        <McdmDecisionPanel
          title="Phân tích ra quyết định đa tiêu chí trường đại học"
          analysis={schoolMcdm.analysis}
          criteria={SCHOOL_COMPARE_CRITERIA}
          presets={SCHOOL_COMPARE_PRESETS}
          userWeights={userWeights}
          activePreset={activePreset}
          onSelectPreset={handleSelectSchoolPreset}
          onChangeWeight={handleChangeSchoolWeight}
          onResetWeights={handleResetSchoolWeights}
          enableScoreInput
          scoreProfile={scoreProfile}
          onChangeScoreProfile={setScoreProfile}
          effectiveScore={schoolMcdm.effectiveScore}
          columnIndexById={schoolColIndexById}
          variant="classic"
        />
      ) : null}

      {/* ======================================================== */}
      {/* KHUNG SO SÁNH ĐƠN GIẢN 7 TIÊU CHÍ */}
      {/* ======================================================== */}
      {selectedIds.length === 0 ? (
        <div className="rounded-3xl border border-[#CFDFE2] bg-white px-6 py-12 text-center shadow-xs sm:px-10">
          <h2 className="text-xl font-extrabold text-[#073A3B]">Chưa chọn trường nào để so sánh</h2>
          <p className="mx-auto mt-1.5 max-w-md text-sm text-slate-600">
            Thêm từ 2 đến {MAX_SCHOOL_COMPARE} trường đại học để đối chiếu nhanh khu vực, loại hình, học phí, điểm chuẩn, ngành đào tạo và phương thức xét tuyển.
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <button
              type="button"
              onClick={openAddPicker}
              className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-[#57D061] px-5 py-2.5 text-sm font-extrabold text-[#073A3B] shadow-[0_2px_0_rgba(7,58,59,0.14)] hover:bg-[#96D962]"
            >
              <LuPlus className="size-4" aria-hidden />
              <span>Chọn trường ngay</span>
            </button>
            <Link
              href="/truong"
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#CFDFE2] bg-white px-5 py-2.5 text-sm font-bold text-[#073A3B] hover:bg-[#F3F9FA]"
            >
              <span>Duyệt danh sách trường</span>
              <LuArrowRight className="size-4" aria-hidden />
            </Link>
          </div>
        </div>
      ) : error ? (
        <div className="rounded-3xl border border-rose-200 bg-white p-8 text-center shadow-xs">
          <p className="text-sm font-semibold text-rose-700">{error}</p>
          <button
            type="button"
            onClick={retryLoad}
            className="mt-4 inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#073A3B] px-4 py-2 text-xs font-bold text-white hover:bg-[#0F4F50]"
          >
            <LuRefreshCw className="size-3.5" aria-hidden />
            <span>Thử tải lại</span>
          </button>
        </div>
      ) : loading && schools.length === 0 ? (
        <div className="h-96 animate-pulse rounded-3xl border border-[#CFDFE2] bg-white" />
      ) : (
        <div className={cn("overflow-hidden rounded-3xl border border-[#CFDFE2] bg-white shadow-xs", loading && "opacity-75")}>
          {/* Thanh tiêu đề gộp liền đầu bảng */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E8F1F2] px-5 py-4">
            <div>
              <div className="flex flex-wrap items-center gap-2.5">
                <h2 className="text-xl font-extrabold tracking-tight text-[#073A3B]">
                  So sánh {schools.length} trường
                </h2>
                {schools.length >= 2 ? (
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-[#CFDFE2] bg-[#F3F9FA] px-2.5 py-0.5 text-[11px] font-bold text-[#0F4F50]">
                    <span className="flex items-center -space-x-0.5" aria-hidden="true">
                      <span className="size-1.5 rounded-full bg-[#16A34A]" />
                      <span className="size-1.5 rounded-full bg-[#0284C7]" />
                      <span className="size-1.5 rounded-full bg-[#D97706]" />
                    </span>
                    <span>
                      {rowDiffs.diffCount}/{rowDiffs.totalCount} tiêu chí khác biệt được tô màu đối chiếu
                    </span>
                  </span>
                ) : null}
              </div>
              <p className="mt-0.5 text-xs text-slate-500">
                Số liệu lấy theo dữ liệu tuyển sinh công bố mới nhất. Ô có thông tin khác nhau được tô màu riêng theo từng trường/giá trị; ô giống nhau giữ nền trắng.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {schools.length >= 2 ? (
                <button
                  type="button"
                  onClick={() => setDiffOnly((v) => !v)}
                  aria-pressed={diffOnly}
                  className={cn(
                    "inline-flex cursor-pointer items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-bold transition-colors",
                    diffOnly
                      ? "border-[#41A336] bg-[#E8FAE8] text-[#073A3B]"
                      : "border-[#CFDFE2] bg-white text-slate-700 hover:bg-[#F3F9FA]",
                  )}
                >
                  <LuEye className="size-3.5 text-[#287E29]" aria-hidden />
                  <span>{diffOnly ? "Đang lọc: Chỉ khác biệt" : "Chỉ hiện điểm khác biệt"}</span>
                </button>
              ) : null}

              {selectedIds.length < MAX_SCHOOL_COMPARE ? (
                <button
                  type="button"
                  onClick={openAddPicker}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#57D061] px-3.5 py-2 text-xs font-extrabold text-[#073A3B] shadow-[0_2px_0_rgba(7,58,59,0.14)] transition-colors hover:bg-[#96D962]"
                >
                  <LuPlus className="size-3.5" aria-hidden />
                  <span>Thêm trường ({selectedIds.length}/{MAX_SCHOOL_COMPARE})</span>
                </button>
              ) : null}

              {schools.length >= 2 ? (
                <>
                  <button
                    type="button"
                    onClick={handleSaveComparison}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-[#CFDFE2] bg-white px-3 py-2 text-xs font-bold text-[#073A3B] transition-colors hover:bg-[#F3F9FA]"
                  >
                    <LuBookmark className="size-3.5 text-[#0F4F50]" aria-hidden />
                    <span>Lưu</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleShareComparison}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-[#CFDFE2] bg-white px-3 py-2 text-xs font-bold text-[#073A3B] transition-colors hover:bg-[#F3F9FA]"
                  >
                    <LuShare2 className="size-3.5 text-[#0F4F50]" aria-hidden />
                    <span>Chia sẻ</span>
                  </button>
                </>
              ) : null}

              <button
                type="button"
                onClick={handleClearAll}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-[#CFDFE2] bg-white px-3 py-2 text-xs font-bold text-slate-600 transition-colors hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700"
              >
                <LuRotateCcw className="size-3.5" aria-hidden />
                <span>Xoá hết</span>
              </button>
            </div>
          </div>

          {schools.length === 1 ? (
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E8F1F2] bg-[#F3F9FA] px-5 py-3 text-xs text-[#0F4F50]">
              <span className="font-semibold">
                Bạn mới chọn 1 trường. Thêm ít nhất 1 trường nữa để đặt cạnh đối chiếu trực tiếp.
              </span>
              <button
                type="button"
                onClick={openAddPicker}
                className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-[#073A3B] px-3 py-1 font-bold text-white hover:bg-[#0F4F50]"
              >
                <LuPlus className="size-3.5" aria-hidden />
                <span>Thêm trường thứ 2</span>
              </button>
            </div>
          ) : null}

          {diffOnly && schools.length >= 2 && rowDiffs.diffCount === 0 ? (
            <div className="p-10 text-center">
              <p className="text-sm font-bold text-[#073A3B]">
                Các trường đang chọn có thông tin giống nhau ở cả {rowDiffs.totalCount} tiêu chí
              </p>
              <button
                type="button"
                onClick={() => setDiffOnly(false)}
                className="mt-3 inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-[#CFDFE2] bg-white px-4 py-2 text-xs font-bold text-[#073A3B] hover:bg-[#F3F9FA]"
              >
                <LuRotateCcw className="size-3.5" aria-hidden />
                <span>Hiện lại toàn bộ bảng đối chiếu</span>
              </button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[680px] border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b-2 border-[#B8D0D4] bg-white">
                    <th className="sticky left-0 z-10 w-[195px] border-r border-[#CFDFE2] bg-[#F3F9FA] px-4 py-4 align-middle text-xs font-extrabold tracking-wider text-[#0F4F50] uppercase sm:w-[235px] sm:px-5">
                      Tiêu chí đối chiếu
                    </th>
                    {schools.map((s, idx) => {
                      const saved = isFavoriteSchool(s.id);
                      const tone = COMPARE_TONES[idx % COMPARE_TONES.length];
                      return (
                        <th
                          key={s.id}
                          className={cn(
                            "min-w-[260px] bg-white px-5 py-4 align-top font-normal",
                            idx > 0 ? "border-l-2 border-[#B8D0D4]" : "border-l border-[#CFDFE2]",
                            tone.header,
                          )}
                        >
                          <div className="flex items-start justify-between gap-3">
                            <div className="flex min-w-0 items-center gap-3">
                              <SchoolLogo school={s} size="sm" className="shrink-0" />
                              <div className="min-w-0">
                                <Link
                                  href={`/truong/${s.slug}`}
                                  className="block text-base leading-snug font-extrabold text-[#073A3B] hover:text-[#287E29] hover:underline"
                                >
                                  {s.name}
                                </Link>
                                <span className={cn("mt-1 inline-block rounded-md px-2 py-0.5 font-mono text-[11px]", tone.badge)}>
                                  {s.code}
                                </span>
                              </div>
                            </div>

                            <div className="flex shrink-0 items-center gap-1">
                              <button
                                type="button"
                                onClick={() => handleToggleFavorite(s.id, s.shortName || s.name)}
                                aria-label={saved ? `Bỏ lưu ${s.name}` : `Lưu ${s.name}`}
                                className={cn(
                                  "inline-flex size-8 cursor-pointer items-center justify-center rounded-full border transition-colors",
                                  saved
                                    ? "border-rose-200 bg-rose-50 text-rose-500"
                                    : "border-[#CFDFE2] bg-white text-slate-400 hover:border-rose-300 hover:text-rose-500",
                                )}
                              >
                                <LuHeart className={cn("size-3.5", saved && "fill-current")} aria-hidden />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleRemoveSchool(s.id, s.shortName || s.name)}
                                aria-label={`Bỏ ${s.name} khỏi so sánh`}
                                className="inline-flex size-8 cursor-pointer items-center justify-center rounded-full border border-[#CFDFE2] bg-white text-slate-500 transition-colors hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600"
                              >
                                <LuX className="size-4" aria-hidden />
                              </button>
                            </div>
                          </div>
                        </th>
                      );
                    })}
                  </tr>
                </thead>

                <tbody className="divide-y divide-[#D5E4E6]">
                  {/* 1. Khu vực */}
                  {(!diffOnly || rowDiffs.region.hasDifference) && (
                    <tr>
                      <th
                        scope="row"
                        className="sticky left-0 z-10 border-r border-[#CFDFE2] bg-[#F3F8F9] px-4 py-4 align-middle font-bold text-[#073A3B] sm:px-5"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-1.5">
                          <span>Khu vực</span>
                          {rowDiffs.region.hasDifference ? <DiffRowBadge /> : null}
                        </div>
                      </th>
                      {schools.map((s, idx) => {
                        const assignment = rowDiffs.region.assignments[idx];
                        return (
                          <td
                            key={s.id}
                            className={cn(
                              "px-5 py-4 font-bold transition-colors",
                              getSchoolCellSurfaceClass(assignment, idx),
                              assignment?.kind === "diff"
                                ? assignment.tone.diffText
                                : assignment?.kind === "missing"
                                  ? MISSING_DIFF_CELL_STYLE.text
                                  : "text-[#073A3B]",
                            )}
                          >
                            {s.city || REGION_LABELS[s.region]}
                          </td>
                        );
                      })}
                    </tr>
                  )}

                  {/* 2. Loại hình */}
                  {(!diffOnly || rowDiffs.type.hasDifference) && (
                    <tr>
                      <th
                        scope="row"
                        className="sticky left-0 z-10 border-r border-[#CFDFE2] bg-[#F3F8F9] px-4 py-4 align-middle font-bold text-[#073A3B] sm:px-5"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-1.5">
                          <span>Loại hình</span>
                          {rowDiffs.type.hasDifference ? <DiffRowBadge /> : null}
                        </div>
                      </th>
                      {schools.map((s, idx) => {
                        const assignment = rowDiffs.type.assignments[idx];
                        return (
                          <td
                            key={s.id}
                            className={cn(
                              "px-5 py-4 transition-colors",
                              getSchoolCellSurfaceClass(assignment, idx),
                              assignment?.kind === "diff"
                                ? cn("font-extrabold", assignment.tone.diffText)
                                : "font-semibold text-slate-800",
                            )}
                          >
                            {SCHOOL_TYPE_LABELS[s.type] || "Công lập"}
                          </td>
                        );
                      })}
                    </tr>
                  )}

                  {/* 3. Học phí/năm */}
                  {(!diffOnly || rowDiffs.tuition.hasDifference) && (
                    <tr>
                      <th
                        scope="row"
                        className="sticky left-0 z-10 border-r border-[#CFDFE2] bg-[#F3F8F9] px-4 py-4 align-middle font-bold text-[#073A3B] sm:px-5"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-1.5">
                          <span>Học phí trung bình/năm</span>
                          {rowDiffs.tuition.hasDifference ? <DiffRowBadge /> : null}
                        </div>
                      </th>
                      {schools.map((s, idx) => {
                        const assignment = rowDiffs.tuition.assignments[idx];
                        const hasTuition = s.tuitionAvgMillion != null && s.tuitionAvgMillion > 0;
                        return (
                          <td
                            key={s.id}
                            className={cn(
                              "px-5 py-4 tabular-nums transition-colors",
                              getSchoolCellSurfaceClass(assignment, idx),
                              hasTuition
                                ? cn(
                                    "font-extrabold",
                                    assignment?.kind === "diff" ? assignment.tone.diffText : "text-[#073A3B]",
                                  )
                                : MISSING_DIFF_CELL_STYLE.text,
                            )}
                          >
                            {hasTuition ? (
                              formatTuition(s.tuitionAvgMillion!)
                            ) : (
                              <span>Chưa cập nhật</span>
                            )}
                          </td>
                        );
                      })}
                    </tr>
                  )}

                  {/* 4. Khoảng điểm chuẩn THPT (cả trường) */}
                  {(!diffOnly || rowDiffs.cutoff.hasDifference) && (
                    <tr>
                      <th
                        scope="row"
                        className="sticky left-0 z-10 border-r border-[#CFDFE2] bg-[#F3F8F9] px-4 py-4 align-top font-bold text-[#073A3B] sm:px-5"
                      >
                        <div className="flex flex-wrap items-start justify-between gap-1.5">
                          <span>Khoảng điểm chuẩn THPT {displayYear} (cả trường)</span>
                          {rowDiffs.cutoff.hasDifference ? <DiffRowBadge /> : null}
                        </div>
                      </th>
                      {schools.map((s, idx) => {
                        const assignment = rowDiffs.cutoff.assignments[idx];
                        const hasCutoff = s.thptCutoffMin != null && s.thptCutoffMax != null;
                        return (
                          <td
                            key={s.id}
                            className={cn(
                              "px-5 py-4 align-top transition-colors",
                              getSchoolCellSurfaceClass(assignment, idx),
                            )}
                          >
                            {hasCutoff ? (
                              <>
                                <p
                                  className={cn(
                                    "font-extrabold tabular-nums",
                                    assignment?.kind === "diff" ? assignment.tone.diffText : "text-[#073A3B]",
                                  )}
                                >
                                  {s.thptCutoffMin === s.thptCutoffMax
                                    ? formatScore(s.thptCutoffMin!)
                                    : `${formatScore(s.thptCutoffMin!)}–${formatScore(s.thptCutoffMax!)}`}
                                </p>
                                <p
                                  className={cn(
                                    "mt-0.5 text-xs",
                                    assignment?.kind === "diff" ? assignment.tone.diffSubText : "text-slate-500",
                                  )}
                                >
                                  Điểm {s.thptCutoffYear ?? displayYear} THPT
                                </p>
                              </>
                            ) : (
                              <span className={MISSING_DIFF_CELL_STYLE.text}>Chưa cập nhật</span>
                            )}
                          </td>
                        );
                      })}
                    </tr>
                  )}

                  {/* 5. Ngành đào tạo tiêu biểu */}
                  {(!diffOnly || rowDiffs.featuredPrograms.hasDifference) && (
                    <tr>
                      <th
                        scope="row"
                        className="sticky left-0 z-10 border-r border-[#CFDFE2] bg-[#F3F8F9] px-4 py-4 align-top font-bold text-[#073A3B] sm:px-5"
                      >
                        <div className="flex flex-wrap items-start justify-between gap-1.5">
                          <span>Ngành đào tạo tiêu biểu</span>
                          {rowDiffs.featuredPrograms.hasDifference ? <DiffRowBadge /> : null}
                        </div>
                      </th>
                      {schools.map((s, idx) => {
                        const list = s.featuredPrograms ?? [];
                        const totalCount = s.programCount ?? list.length;
                        const assignment = rowDiffs.featuredPrograms.assignments[idx];
                        return (
                          <td
                            key={s.id}
                            className={cn(
                              "px-5 py-4 align-top transition-colors",
                              getSchoolCellSurfaceClass(assignment, idx),
                            )}
                          >
                            {list.length > 0 ? (
                              <div className="space-y-3">
                                {list.map((p) => {
                                  const metaParts = [
                                    p.admissionCode || null,
                                    p.latestScore !== null ? formatScore(p.latestScore) : null,
                                    p.combos.length > 0 ? p.combos.join(", ") : null,
                                  ].filter(Boolean);
                                  return (
                                    <div key={p.id}>
                                      <Link
                                        href={`/chuong-trinh/${p.slug}`}
                                        className={cn(
                                          "block font-bold leading-snug hover:underline",
                                          assignment?.kind === "diff"
                                            ? assignment.tone.diffText
                                            : "text-[#073A3B] hover:text-[#287E29]",
                                        )}
                                      >
                                        {p.name}
                                      </Link>
                                      {metaParts.length > 0 ? (
                                        <p
                                          className={cn(
                                            "mt-0.5 font-mono text-xs tabular-nums",
                                            assignment?.kind === "diff"
                                              ? assignment.tone.diffSubText
                                              : "text-slate-500",
                                          )}
                                        >
                                          {metaParts.join(" · ")}
                                        </p>
                                      ) : null}
                                    </div>
                                  );
                                })}
                                {totalCount > list.length ? (
                                  <Link
                                    href={`/truong/${s.slug}`}
                                    className={cn(
                                      "inline-flex items-center gap-1 pt-1 text-xs font-bold hover:underline",
                                      assignment?.kind === "diff" ? assignment.tone.diffText : "text-[#287E29]",
                                    )}
                                  >
                                    <span>Xem tất cả {totalCount} ngành</span>
                                    <LuArrowRight className="size-3.5" aria-hidden />
                                  </Link>
                                ) : null}
                              </div>
                            ) : (
                              <span className={MISSING_DIFF_CELL_STYLE.text}>Đang cập nhật</span>
                            )}
                          </td>
                        );
                      })}
                    </tr>
                  )}

                  {/* 6. Phương thức xét tuyển */}
                  {(!diffOnly || rowDiffs.admissionMethods.hasDifference) && (
                    <tr>
                      <th
                        scope="row"
                        className="sticky left-0 z-10 border-r border-[#CFDFE2] bg-[#F3F8F9] px-4 py-4 align-top font-bold text-[#073A3B] sm:px-5"
                      >
                        <div className="flex flex-wrap items-start justify-between gap-1.5">
                          <span>Phương thức xét tuyển {displayYear}</span>
                          {rowDiffs.admissionMethods.hasDifference ? <DiffRowBadge /> : null}
                        </div>
                      </th>
                      {schools.map((s, idx) => {
                        const tags = s.admissionMethodTags ?? [];
                        const assignment = rowDiffs.admissionMethods.assignments[idx];
                        return (
                          <td
                            key={s.id}
                            className={cn(
                              "px-5 py-4 align-top transition-colors",
                              getSchoolCellSurfaceClass(assignment, idx),
                            )}
                          >
                            {tags.length > 0 ? (
                              <div className="flex flex-wrap gap-1.5">
                                {tags.map((tag) => {
                                  const normTag = normalizeDiffSignature(tag) ?? "";
                                  const isUniqueMethod =
                                    assignment?.kind === "diff" && !sharedMethodNormalizedSet.has(normTag);
                                  return (
                                    <span
                                      key={tag}
                                      className={cn(
                                        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-bold",
                                        assignment?.kind === "diff"
                                          ? isUniqueMethod
                                            ? assignment.tone.diffTag
                                            : "border-slate-200/90 bg-white/85 text-slate-700"
                                          : "border-[#CFDFE2] bg-[#F3F9FA] text-[#073A3B]",
                                      )}
                                    >
                                      {isUniqueMethod && assignment?.kind === "diff" ? (
                                        <span className={cn("size-1.5 rounded-full", assignment.tone.dot)} aria-hidden />
                                      ) : null}
                                      <span>{tag}</span>
                                    </span>
                                  );
                                })}
                              </div>
                            ) : (
                              <span className={MISSING_DIFF_CELL_STYLE.text}>Chưa cập nhật</span>
                            )}
                          </td>
                        );
                      })}
                    </tr>
                  )}

                  {/* 7. Số ngành đào tạo */}
                  {(!diffOnly || rowDiffs.programCount.hasDifference) && (
                    <tr>
                      <th
                        scope="row"
                        className="sticky left-0 z-10 border-r border-[#CFDFE2] bg-[#F3F8F9] px-4 py-4 align-middle font-bold text-[#073A3B] sm:px-5"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-1.5">
                          <span>Số ngành đào tạo</span>
                          {rowDiffs.programCount.hasDifference ? <DiffRowBadge /> : null}
                        </div>
                      </th>
                      {schools.map((s, idx) => {
                        const count = s.programCount ?? 0;
                        const assignment = rowDiffs.programCount.assignments[idx];
                        return (
                          <td
                            key={s.id}
                            className={cn(
                              "px-5 py-4 tabular-nums transition-colors",
                              getSchoolCellSurfaceClass(assignment, idx),
                              count > 0
                                ? cn(
                                    "font-extrabold",
                                    assignment?.kind === "diff" ? assignment.tone.diffText : "text-[#073A3B]",
                                  )
                                : MISSING_DIFF_CELL_STYLE.text,
                            )}
                          >
                            {count > 0 ? `${count} ngành` : "Chưa cập nhật"}
                          </td>
                        );
                      })}
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* ======================================================== */}
      {/* MODAL CHỌN / THÊM TRƯỜNG VÀO SO SÁNH */}
      {/* ======================================================== */}
      {pickerMode !== null ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Chọn trường đại học để so sánh"
          className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) closePicker();
          }}
        >
          <div
            ref={modalRef}
            className="flex max-h-[85vh] w-full max-w-2xl flex-col overflow-hidden rounded-3xl border border-[#CFDFE2] bg-white shadow-2xl"
          >
            <div className="flex items-center justify-between gap-3 border-b border-[#E8F1F2] px-5 py-4">
              <div>
                <h3 className="text-base font-extrabold text-[#073A3B]">
                  {pickerMode.kind === "replace"
                    ? `Đổi trường thay cho ${pickerMode.targetSchoolName}`
                    : "Thêm trường vào bảng so sánh"}
                </h3>
                <p className="text-xs text-slate-500">
                  Tìm theo tên trường, mã trường, viết tắt hoặc tỉnh/thành phố.
                </p>
              </div>
              <button
                type="button"
                onClick={closePicker}
                aria-label="Đóng hộp thoại chọn trường"
                className="inline-flex size-9 cursor-pointer items-center justify-center rounded-xl border border-[#CFDFE2] text-slate-500 hover:bg-[#F3F9FA] hover:text-[#073A3B]"
              >
                <LuX className="size-4.5" />
              </button>
            </div>

            <div className="space-y-3 border-b border-[#E8F1F2] bg-[#F3F9FA]/70 px-5 py-3.5">
              <div className="relative">
                <LuSearch className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-slate-500" />
                <label htmlFor={searchInputId} className="sr-only">
                  Tìm kiếm trường đại học
                </label>
                <input
                  id={searchInputId}
                  type="text"
                  autoFocus
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Nhập tên trường hoặc mã trường (VD: Bách khoa, QSB, Phenikaa)..."
                  className="w-full rounded-xl border border-[#CFDFE2] bg-white py-2.5 pr-10 pl-10 text-sm font-medium text-slate-900 focus:border-[#073A3B] focus:outline-none"
                />
                {searchQuery ? (
                  <button
                    type="button"
                    onClick={() => setSearchQuery("")}
                    aria-label="Xoá từ khoá"
                    className="absolute top-1/2 right-2 inline-flex size-8 -translate-y-1/2 cursor-pointer items-center justify-center rounded-lg text-slate-400 hover:text-slate-700"
                  >
                    <LuX className="size-4" />
                  </button>
                ) : null}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <select
                  aria-label="Lọc theo khu vực"
                  value={searchRegion}
                  onChange={(e) => setSearchRegion(e.target.value as Region | "all")}
                  className="rounded-lg border border-[#CFDFE2] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#073A3B]"
                >
                  <option value="all">Tất cả khu vực</option>
                  {(Object.keys(REGION_LABELS) as Region[]).map((r) => (
                    <option key={r} value={r}>
                      {REGION_LABELS[r]}
                    </option>
                  ))}
                </select>
                <select
                  aria-label="Lọc theo loại hình"
                  value={searchType}
                  onChange={(e) => setSearchType(e.target.value as SchoolType | "all")}
                  className="rounded-lg border border-[#CFDFE2] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#073A3B]"
                >
                  <option value="all">Tất cả loại hình</option>
                  {(Object.keys(SCHOOL_TYPE_LABELS) as SchoolType[]).map((t) => (
                    <option key={t} value={t}>
                      {SCHOOL_TYPE_LABELS[t]}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-3">
              {searchResults.length === 0 ? (
                <p className="py-10 text-center text-sm text-slate-500">
                  Không tìm thấy trường phù hợp.
                </p>
              ) : (
                <ul className="divide-y divide-[#E8F1F2]">
                  {searchResults.map((school) => {
                    const already = selectedIds.includes(school.id);
                    const inst = classifySchoolInstitution(school);
                    return (
                      <li key={school.id} className="flex items-center justify-between gap-3 px-2 py-2.5">
                        <div className="flex min-w-0 items-center gap-3">
                          <SchoolLogo school={school} size="sm" />
                          <div className="min-w-0">
                            <p className="truncate text-sm font-bold text-[#073A3B]">{school.name}</p>
                            <p className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-slate-500">
                              <span className="rounded bg-[#E8FAE8] px-1.5 py-0.5 font-mono font-bold text-[#287E29]">
                                {school.code}
                              </span>
                              {inst.kind !== "truong-dai-hoc" ? (
                                <span className="rounded bg-amber-50 px-1.5 py-0.5 font-semibold text-amber-800">
                                  {inst.label}
                                </span>
                              ) : null}
                              <span>{SCHOOL_TYPE_LABELS[school.type]}</span>
                              <span>·</span>
                              <span>{school.city || REGION_LABELS[school.region]}</span>
                            </p>
                          </div>
                        </div>

                        <button
                          type="button"
                          disabled={already}
                          onClick={() => handlePickSchool(school)}
                          className={cn(
                            "shrink-0 rounded-xl px-3.5 py-1.5 text-xs font-bold transition-colors",
                            already
                              ? "cursor-not-allowed border border-[#CFDFE2] bg-slate-100 text-slate-400"
                              : "cursor-pointer bg-[#57D061] text-[#073A3B] hover:bg-[#96D962]",
                          )}
                        >
                          {already ? "Đã chọn" : "Chọn"}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
