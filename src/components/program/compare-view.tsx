"use client";

import Link from "next/link";
import { useMemo, useRef, useState, type ReactNode } from "react";
import {
  LuArrowLeft,
  LuArrowRight,
  LuBookOpen,
  LuBuilding2,
  LuCheck,
  LuExternalLink,
  LuMapPin,
  LuPlus,
  LuRefreshCw,
  LuRotateCcw,
  LuSearch,
  LuShare2,
  LuTrash2,
  LuX,
} from "@/components/ui/icons";
import { ADMISSION_METHODS, cutoffFor, formatMethodScore } from "@/services/scoring.service";
import { REGION_LABELS, SCHOOL_TYPE_LABELS, type EducationLevel } from "@/services/program.filters";
import { matchMajor } from "@/services/riasec.service";
import {
  ADMISSION_STATUS_LABELS,
  type AltMethodKey,
  type Major,
  type MajorGroup,
  type ProgramYearData,
  type Region,
  type School,
  type SchoolType,
} from "@/domain/types";
import type { ProgramView } from "@/services/program.service";
import { formatScore, formatTuition, hasTuitionData } from "@/lib/format";
import { isCollegeInstitution } from "@/lib/school-compare-utils";
import { cn } from "@/lib/cn";
import { useUiVersion } from "@/lib/ui-version-context";
import { MAX_COMPARE } from "@/stores/trovio-store";
import { Card } from "@/components/ui/card";
import { useModal } from "@/components/ui/use-modal";
import { SchoolLogo } from "@/components/school/school-logo";
import { safeChatHref } from "@/domain/chat";
import {
  COMPARE_TONES,
  DiffRowBadge,
  MISSING_DIFF_CELL_STYLE,
  normalizeDiffSignature,
  resolveRowDiffTones,
} from "@/components/compare/compare-primitives";
import { McdmDecisionPanel } from "@/components/compare/mcdm-decision-panel";
import {
  evaluateProgramsMcdm,
  PROGRAM_COMPARE_CRITERIA,
  PROGRAM_COMPARE_PRESETS,
  type ComparisonPresetConfig,
  type ComparisonPresetId,
  type StudentScoreProfile,
} from "@/services/comparison-mcdm.engine";
import { useProgramCompare } from "./use-program-compare";

export interface CompareViewProps {
  schools?: School[];
  majors?: Major[];
  groups?: MajorGroup[];
  variant?: "cabin" | "classic";
}

type Row = { label: string; value: (v: ProgramView) => ReactNode; raw: (v: ProgramView) => string };

function ProgramChoiceCard({
  view,
  selected,
  replaceMode,
  isClassic,
  onPick,
  onExploreSameMajor,
}: {
  view: ProgramView;
  selected: boolean;
  replaceMode: boolean;
  isClassic: boolean;
  onPick: (view: ProgramView) => void;
  onExploreSameMajor?: (majorId: string) => void;
}) {
  const latestReal = (view.program.cutoffs ?? [])
    .filter((c) => !c.estimated && c.score > 0)
    .sort((a, b) => b.year - a.year)[0];
  const hocba = cutoffFor(view.program, "hocba");
  const isCol = isCollegeInstitution(view.school);

  return (
    <div
      className={cn(
        "flex flex-col justify-between gap-3 rounded-2xl border p-3.5 transition-all",
        selected
          ? isClassic
            ? "border-[#41A336] bg-[#F4FFF4] shadow-xs"
            : "border-2 border-[#041E42] bg-[#FEF9DC] shadow-[3px_3px_0_#041E42]"
          : isClassic
            ? "border-[#CFDFE2] bg-white hover:border-[#57D061] hover:shadow-xs"
            : "border-[#CFE0F5] bg-white hover:border-[#041E42] hover:shadow-xs",
      )}
    >
      <div className="flex items-start gap-3">
        <SchoolLogo
          school={view.school}
          size="xs"
          className="size-10.5 shrink-0 rounded-xl border border-slate-200 bg-white p-1"
        />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <span
              className={cn(
                "rounded-md px-1.5 py-0.5 font-mono text-[11px] font-extrabold",
                isClassic
                  ? "bg-[#E9F3F4] text-[#073A3B]"
                  : "border border-[#041E42]/20 bg-[#FCEB92] text-[#041E42]",
              )}
            >
              {view.school.code}
            </span>
            <span className="rounded-md bg-slate-100 px-1.5 py-0.5 text-[10.5px] font-semibold text-slate-600">
              {SCHOOL_TYPE_LABELS[view.school.type]}
            </span>
            <span className="rounded-md bg-slate-100 px-1.5 py-0.5 text-[10.5px] font-semibold text-slate-600">
              {isCol ? "Cao đẳng" : "Đại học"} · {view.school.city}
            </span>
          </div>
          <p className="mt-1 line-clamp-1 text-sm font-extrabold text-slate-900" title={view.school.name}>
            {view.school.name}
          </p>
          <p className="mt-0.5 line-clamp-1 text-xs font-semibold text-primary-700" title={view.program.name}>
            Ngành: {view.program.name}
            {view.program.trainingType && view.program.trainingType !== "Chính quy"
              ? ` · ${view.program.trainingType}`
              : ""}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-3 gap-1.5 rounded-xl bg-slate-50/90 px-2.5 py-2 text-[11px]">
        <div>
          <span className="block text-[10px] text-slate-500">Điểm chuẩn</span>
          <strong className="font-extrabold text-slate-900 tabular-nums">
            {latestReal
              ? `${formatScore(latestReal.score)} (${latestReal.year})`
              : hocba
                ? `HB ${formatScore(hocba.score)}`
                : "Chưa công bố"}
          </strong>
        </div>
        <div>
          <span className="block text-[10px] text-slate-500">Học phí TB</span>
          <strong className="font-bold text-slate-800 tabular-nums">
            {formatTuition(view.program.tuitionAvg)}
          </strong>
        </div>
        <div>
          <span className="block text-[10px] text-slate-500">Tổ hợp</span>
          <strong className="line-clamp-1 font-semibold text-slate-700">
            {view.program.combos.slice(0, 3).join(", ") || "Xét riêng"}
          </strong>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        {onExploreSameMajor ? (
          <button
            type="button"
            onClick={() => onExploreSameMajor(view.major.id)}
            className="cursor-pointer text-[11.5px] font-bold text-primary-700 underline-offset-3 hover:underline"
          >
            Xem trường khác dạy ngành này →
          </button>
        ) : (
          <span className="text-[11px] text-slate-500">
            Mã XT: <span className="font-mono font-semibold text-slate-700">{view.program.admissionCode || view.major.code}</span>
          </span>
        )}

        <button
          type="button"
          onClick={() => onPick(view)}
          className={cn(
            "inline-flex h-8.5 cursor-pointer items-center gap-1.5 rounded-xl px-3 text-xs font-extrabold transition-all",
            replaceMode
              ? isClassic
                ? "bg-[#57D061] text-[#073A3B] hover:bg-[#96D962]"
                : "border-[1.5px] border-[#041E42] bg-[#FCEB92] text-[#041E42] shadow-[2px_2px_0_#041E42] hover:bg-[#FEF3AD]"
              : selected
                ? isClassic
                  ? "border border-[#41A336] bg-[#E8FFD4] text-[#073A3B] hover:bg-rose-50 hover:border-rose-300 hover:text-rose-700"
                  : "border-[1.5px] border-[#041E42] bg-[#041E42] text-[#FCEB92] hover:bg-rose-600 hover:border-rose-700 hover:text-white"
                : isClassic
                  ? "bg-[#57D061] text-[#073A3B] hover:bg-[#96D962]"
                  : "border-[1.5px] border-[#041E42] bg-[#6AB7EC] text-[#041E42] font-black hover:bg-[#FCEB92]",
          )}
        >
          {replaceMode ? (
            <>
              <LuRefreshCw className="size-3.5" aria-hidden />
              <span>Đổi sang trường này</span>
            </>
          ) : selected ? (
            <>
              <LuCheck className="size-3.5" aria-hidden />
              <span>Đã chọn (Bỏ)</span>
            </>
          ) : (
            <>
              <LuPlus className="size-3.5" aria-hidden />
              <span>Chọn so sánh</span>
            </>
          )}
        </button>
      </div>
    </div>
  );
}

export function CompareView({ schools = [], majors = [], groups = [], variant }: CompareViewProps = {}) {
  const { isClassic: ctxClassic } = useUiVersion();
  const isClassic = variant ? variant === "classic" : ctxClassic;

  const state = useProgramCompare({ schools, majors, groups });
  const {
    hydrated,
    compareIds,
    items,
    yearData,
    riasec,
    insights,
    builderMode,
    setBuilderMode,
    pickerModal,
    closePickerModal,
    openAddSameMajorOtherSchool,
    openAddBySchoolPicker,
    openReplaceSameMajorSchool,
    openReplaceAnySchoolMajor,
    selectedMajor,
    selectedMajorId,
    setSelectedMajorId,
    popularMajors,
    majorSearchQuery,
    setMajorSearchQuery,
    majorGroupFilter,
    setMajorGroupFilter,
    filteredMajors,
    majorProgramsLoading,
    filteredMajorPrograms,
    totalMajorPrograms,
    schoolWithinMajorQuery,
    setSchoolWithinMajorQuery,
    handleQuickCompareTopForMajor,
    selectedSchool,
    selectedSchoolId,
    setSelectedSchoolId,
    schoolSearchQuery,
    setSchoolSearchQuery,
    filteredSchools,
    schoolProgramsLoading,
    filteredSchoolPrograms,
    totalSchoolPrograms,
    majorWithinSchoolQuery,
    setMajorWithinSchoolQuery,
    quickQuery,
    setQuickQuery,
    quickResults,
    quickLoading,
    regionFilter,
    setRegionFilter,
    levelFilter,
    setLevelFilter,
    typeFilter,
    setTypeFilter,
    handlePickProgram,
    toggleCompare,
    reorderCompare,
    clearCompare,
    handleCopyShareLink,
  } = state;

  const [diffOnly, setDiffOnly] = useState(false);
  const [scoreProfile, setScoreProfile] = useState<StudentScoreProfile>({
    rawScore: null,
    area: "KV3",
    object: "NONE",
  });
  const [activePreset, setActivePreset] = useState<ComparisonPresetId | "custom">("balanced");
  const [userWeights, setUserWeights] = useState<Record<string, number>>(
    () => ({ ...PROGRAM_COMPARE_PRESETS[0].weights }),
  );
  const modalRef = useRef<HTMLDivElement>(null);
  useModal(modalRef, Boolean(pickerModal), closePickerModal);

  const mcdmResult = useMemo(() => {
    if (!items || items.length < 2) return null;
    return evaluateProgramsMcdm(items, { scoreProfile, riasec, userWeights });
  }, [items, riasec, scoreProfile, userWeights]);

  const programColIndexById = useMemo(() => {
    const map: Record<string, number> = {};
    (items ?? []).forEach((v, idx) => {
      map[v.program.id] = idx;
    });
    return map;
  }, [items]);

  const handleSelectProgramPreset = (preset: ComparisonPresetConfig) => {
    setActivePreset(preset.id);
    setUserWeights({ ...preset.weights });
  };
  const handleChangeProgramWeight = (criterionId: string, weight: number) => {
    setActivePreset("custom");
    setUserWeights((cur) => ({ ...cur, [criterionId]: weight }));
  };
  const handleResetProgramWeights = () => {
    setActivePreset("balanced");
    setUserWeights({ ...PROGRAM_COMPARE_PRESETS[0].weights });
  };

  if (!hydrated || items === null) {
    return <div className="h-96 animate-pulse rounded-3xl bg-slate-100" />;
  }

  const replaceMode = pickerModal?.kind === "replace";

  const renderFilterBar = () => (
    <div className="flex flex-wrap items-center gap-2">
      <select
        aria-label="Lọc theo khu vực"
        value={regionFilter}
        onChange={(e) => setRegionFilter(e.target.value as Region | "all")}
        className="h-9 rounded-xl border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-700 focus:border-primary-500 focus:outline-none"
      >
        <option value="all">Mọi khu vực (Bắc · Trung · Nam)</option>
        <option value="bac">Miền Bắc</option>
        <option value="trung">Miền Trung</option>
        <option value="nam">Miền Nam</option>
      </select>

      <select
        aria-label="Lọc theo bậc đào tạo"
        value={levelFilter}
        onChange={(e) => setLevelFilter(e.target.value as EducationLevel | "all")}
        className="h-9 rounded-xl border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-700 focus:border-primary-500 focus:outline-none"
      >
        <option value="all">Đại học &amp; Cao đẳng</option>
        <option value="dai-hoc">Đại học &amp; Học viện</option>
        <option value="cao-dang">Trường Cao đẳng</option>
      </select>

      <select
        aria-label="Lọc theo loại hình trường"
        value={typeFilter}
        onChange={(e) => setTypeFilter(e.target.value as SchoolType | "all")}
        className="h-9 rounded-xl border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-700 focus:border-primary-500 focus:outline-none"
      >
        <option value="all">Mọi loại hình trường</option>
        <option value="cong-lap">Công lập</option>
        <option value="tu-thuc">Tư thục</option>
        <option value="quoc-te">Quốc tế</option>
      </select>

      {(regionFilter !== "all" || levelFilter !== "all" || typeFilter !== "all") && (
        <button
          type="button"
          onClick={() => {
            setRegionFilter("all");
            setLevelFilter("all");
            setTypeFilter("all");
          }}
          className="inline-flex h-9 cursor-pointer items-center gap-1 rounded-xl px-2.5 text-xs font-bold text-rose-600 hover:bg-rose-50"
        >
          <LuRotateCcw className="size-3.5" aria-hidden /> Xóa lọc
        </button>
      )}
    </div>
  );

  const renderBuilderContent = (inModal = false) => (
    <div className="space-y-4">
      {/* 3 cách chọn linh hoạt */}
      <div className="flex flex-wrap gap-2">
        {[
          {
            id: "by-major" as const,
            label: "1. Cùng 1 ngành ở nhiều trường",
            desc: "Chọn ngành → tích chọn các trường đào tạo",
            icon: LuBookOpen,
          },
          {
            id: "by-school" as const,
            label: "2. Chọn Trường → Chọn Ngành",
            desc: "Chọn ngành của trường này rồi chọn trường khác",
            icon: LuBuilding2,
          },
          {
            id: "quick-search" as const,
            label: "3. Tìm nhanh Ngành + Trường",
            desc: "Gõ chung tên ngành và tên trường",
            icon: LuSearch,
          },
        ].map((tab) => {
          const active = builderMode === tab.id;
          const Icon = tab.icon;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setBuilderMode(tab.id)}
              className={cn(
                "flex flex-1 min-w-[210px] cursor-pointer items-center gap-2.5 rounded-2xl border px-3.5 py-2.5 text-left transition-all",
                active
                  ? isClassic
                    ? "border-[#41A336] bg-[#073A3B] text-white shadow-xs"
                    : "border-2 border-[#041E42] bg-[#FCEB92] text-[#041E42] shadow-[3px_3px_0_#041E42]"
                  : "border-slate-200 bg-slate-50/80 text-slate-700 hover:border-primary-300 hover:bg-white",
              )}
            >
              <Icon className={cn("size-4.5 shrink-0", active ? (isClassic ? "text-[#96D962]" : "text-[#041E42]") : "text-primary-600")} aria-hidden />
              <span className="min-w-0">
                <span className="block text-xs font-extrabold sm:text-[13px]">{tab.label}</span>
                <span className={cn("block text-[11px]", active ? (isClassic ? "text-[#C9F7CE]" : "text-[#041E42]/80") : "text-slate-500")}>
                  {tab.desc}
                </span>
              </span>
            </button>
          );
        })}
      </div>

      {/* MODE 1: CHỌN NGÀNH TRƯỚC -> CHỌN CÁC TRƯỜNG ĐÀO TẠO NGÀNH ĐÓ */}
      {builderMode === "by-major" && (
        <div className="space-y-4">
          {!selectedMajor ? (
            <div className="space-y-3 rounded-2xl border border-slate-200 bg-slate-50/60 p-4">
              <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
                <div className="relative flex-1">
                  <LuSearch className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-slate-400" aria-hidden />
                  <input
                    type="search"
                    value={majorSearchQuery}
                    onChange={(e) => setMajorSearchQuery(e.target.value)}
                    placeholder="Bước 1: Nhập tên ngành hoặc mã ngành 7 số (VD: Công nghệ thông tin, Marketing, 7480201)…"
                    className="h-10.5 w-full rounded-xl border border-slate-200 bg-white pr-3 pl-10 text-sm text-slate-900 placeholder:text-slate-400 focus:border-primary-500 focus:outline-none"
                  />
                </div>
                {groups.length > 0 && (
                  <select
                    aria-label="Lọc theo nhóm ngành"
                    value={majorGroupFilter}
                    onChange={(e) => setMajorGroupFilter(e.target.value)}
                    className="h-10.5 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 focus:border-primary-500 focus:outline-none"
                  >
                    <option value="all">Tất cả nhóm ngành</option>
                    {groups.map((g) => (
                      <option key={g.id} value={g.id}>
                        {g.name}
                      </option>
                    ))}
                  </select>
                )}
              </div>

              {!majorSearchQuery.trim() && popularMajors.length > 0 && (
                <div>
                  <p className="mb-1.5 text-[11px] font-bold tracking-wide text-slate-500 uppercase">
                    Ngành được học sinh so sánh nhiều:
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {popularMajors.map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => setSelectedMajorId(m.id)}
                        className={cn(
                          "cursor-pointer rounded-full border px-3 py-1.5 text-xs font-bold transition-all",
                          isClassic
                            ? "border-[#CFDFE2] bg-white text-[#073A3B] hover:border-[#57D061] hover:bg-[#F7FFF0]"
                            : "border-[#041E42]/25 bg-white text-[#041E42] hover:border-[#041E42] hover:bg-[#FCEB92]",
                        )}
                      >
                        {m.name}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div className="grid max-h-64 grid-cols-1 gap-2 overflow-y-auto pr-1 sm:grid-cols-2 lg:grid-cols-3">
                {filteredMajors.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setSelectedMajorId(m.id)}
                    className="flex cursor-pointer items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-left transition hover:border-primary-500 hover:bg-primary-50/50"
                  >
                    <span className="min-w-0">
                      <span className="block truncate text-xs font-bold text-slate-900 sm:text-[13px]">{m.name}</span>
                      <span className="font-mono text-[11px] text-slate-500">Mã ngành: {m.code}</span>
                    </span>
                    <LuArrowRight className="size-4 shrink-0 text-primary-600" aria-hidden />
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              {/* Thanh ngành đang chọn */}
              <div
                className={cn(
                  "flex flex-wrap items-center justify-between gap-3 rounded-2xl border p-3.5",
                  isClassic
                    ? "border-[#BCE8A2] bg-[#F7FFF0]"
                    : "border-2 border-[#041E42] bg-[#E8F4FF]",
                )}
              >
                <div>
                  <span className="text-[11px] font-extrabold tracking-wider text-primary-700 uppercase">
                    Ngành đang chọn để so sánh giữa các trường
                  </span>
                  <p className="text-base font-extrabold text-slate-900 sm:text-lg">
                    {selectedMajor.name}{" "}
                    <span className="font-mono text-xs font-bold text-slate-500">({selectedMajor.code})</span>
                  </p>
                  <p className="text-xs text-slate-600">
                    Tìm thấy <strong>{filteredMajorPrograms.length}</strong> / {totalMajorPrograms} chương trình đào tạo tại các trường trên toàn quốc.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {!replaceMode && filteredMajorPrograms.length >= 2 && (
                    <button
                      type="button"
                      onClick={handleQuickCompareTopForMajor}
                      className={cn(
                        "inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-xl px-3.5 text-xs font-extrabold transition",
                        isClassic
                          ? "bg-[#57D061] text-[#073A3B] hover:bg-[#96D962]"
                          : "border-[1.5px] border-[#041E42] bg-[#FCEB92] text-[#041E42] shadow-[2px_2px_0_#041E42] hover:bg-[#FEF3AD]",
                      )}
                    >
                      <LuCheck className="size-3.5" aria-hidden />
                      <span>So sánh nhanh 3 trường ngành này</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedMajorId("");
                      setSchoolWithinMajorQuery("");
                    }}
                    className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 text-xs font-bold text-slate-700 hover:bg-slate-50"
                  >
                    <LuRefreshCw className="size-3.5" aria-hidden />
                    <span>Chọn ngành khác</span>
                  </button>
                </div>
              </div>

              {/* Bộ lọc trường trong ngành này */}
              <div className="flex flex-col gap-2.5 lg:flex-row lg:items-center lg:justify-between">
                <div className="relative flex-1 max-w-md">
                  <LuSearch className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-slate-400" aria-hidden />
                  <input
                    type="search"
                    value={schoolWithinMajorQuery}
                    onChange={(e) => setSchoolWithinMajorQuery(e.target.value)}
                    placeholder={`Tìm trường đào tạo ngành ${selectedMajor.name} (tên trường, mã trường, tỉnh/thành)…`}
                    className="h-9.5 w-full rounded-xl border border-slate-200 bg-white pr-3 pl-9 text-xs font-medium text-slate-900 placeholder:text-slate-400 focus:border-primary-500 focus:outline-none sm:text-sm"
                  />
                </div>
                {renderFilterBar()}
              </div>

              {majorProgramsLoading ? (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {[1, 2, 3, 4, 5, 6].map((n) => (
                    <div key={n} className="h-36 animate-pulse rounded-2xl bg-slate-100" />
                  ))}
                </div>
              ) : filteredMajorPrograms.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-6 text-center text-sm text-slate-600">
                  Không có trường nào khớp điều kiện lọc hiện tại cho ngành <strong>{selectedMajor.name}</strong>.
                </div>
              ) : (
                <div className={cn("grid grid-cols-1 gap-3 sm:grid-cols-2", !inModal && "xl:grid-cols-3", "max-h-[420px] overflow-y-auto pr-1")}>
                  {filteredMajorPrograms.map((view) => (
                    <ProgramChoiceCard
                      key={view.program.id}
                      view={view}
                      selected={compareIds.includes(view.program.id)}
                      replaceMode={replaceMode}
                      isClassic={isClassic}
                      onPick={handlePickProgram}
                    />
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* MODE 2: CHỌN TRƯỜNG TRƯỚC -> CHỌN NGÀNH CỦA TRƯỜNG ĐÓ */}
      {builderMode === "by-school" && (
        <div className="space-y-4">
          {!selectedSchool ? (
            <div className="space-y-3 rounded-2xl border border-slate-200 bg-slate-50/60 p-4">
              <div className="flex flex-col gap-2.5 lg:flex-row lg:items-center lg:justify-between">
                <div className="relative flex-1">
                  <LuSearch className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-slate-400" aria-hidden />
                  <input
                    type="search"
                    value={schoolSearchQuery}
                    onChange={(e) => setSchoolSearchQuery(e.target.value)}
                    placeholder="Bước 1: Tìm trường đại học, học viện hoặc cao đẳng (VD: Bách khoa, BKA, Kinh tế quốc dân, FPT)…"
                    className="h-10.5 w-full rounded-xl border border-slate-200 bg-white pr-3 pl-10 text-sm text-slate-900 placeholder:text-slate-400 focus:border-primary-500 focus:outline-none"
                  />
                </div>
                {renderFilterBar()}
              </div>

              <div className="grid max-h-72 grid-cols-1 gap-2 overflow-y-auto pr-1 sm:grid-cols-2 lg:grid-cols-3">
                {filteredSchools.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => {
                      setSelectedSchoolId(s.id);
                      setMajorWithinSchoolQuery("");
                    }}
                    className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-slate-200 bg-white p-2.5 text-left transition hover:border-primary-500 hover:bg-primary-50/40"
                  >
                    <SchoolLogo
                      school={s}
                      size="xs"
                      className="size-9 shrink-0 rounded-lg border border-slate-200 bg-white p-0.5"
                    />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-xs font-extrabold text-slate-900">{s.name}</span>
                      <span className="block text-[11px] text-slate-500">
                        <span className="font-mono font-bold text-primary-700">{s.code}</span> · {s.city} · {SCHOOL_TYPE_LABELS[s.type]}
                      </span>
                    </span>
                    <LuArrowRight className="size-4 shrink-0 text-primary-600" aria-hidden />
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              <div
                className={cn(
                  "flex flex-wrap items-center justify-between gap-3 rounded-2xl border p-3.5",
                  isClassic
                    ? "border-[#BCE8A2] bg-[#F7FFF0]"
                    : "border-2 border-[#041E42] bg-[#E8F4FF]",
                )}
              >
                <div className="flex items-center gap-3">
                  <SchoolLogo
                    school={selectedSchool}
                    size="sm"
                    className="size-11 shrink-0 rounded-xl border border-slate-200 bg-white p-1"
                  />
                  <div>
                    <span className="text-[11px] font-extrabold tracking-wider text-primary-700 uppercase">
                      Trường đang xem danh sách ngành ({totalSchoolPrograms} chương trình)
                    </span>
                    <p className="text-base font-extrabold text-slate-900">
                      {selectedSchool.name}{" "}
                      <span className="font-mono text-xs font-bold text-slate-500">({selectedSchool.code})</span>
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setSelectedSchoolId("");
                    setMajorWithinSchoolQuery("");
                  }}
                  className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 text-xs font-bold text-slate-700 hover:bg-slate-50"
                >
                  <LuBuilding2 className="size-3.5" aria-hidden />
                  <span>Đổi sang trường khác để chọn tiếp</span>
                </button>
              </div>

              <div className="relative max-w-md">
                <LuSearch className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-slate-400" aria-hidden />
                <input
                  type="search"
                  value={majorWithinSchoolQuery}
                  onChange={(e) => setMajorWithinSchoolQuery(e.target.value)}
                  placeholder={`Tìm ngành của ${selectedSchool.shortName} (VD: Công nghệ thông tin, Kế toán, A00)…`}
                  className="h-9.5 w-full rounded-xl border border-slate-200 bg-white pr-3 pl-9 text-xs font-medium text-slate-900 placeholder:text-slate-400 focus:border-primary-500 focus:outline-none sm:text-sm"
                />
              </div>

              {schoolProgramsLoading ? (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {[1, 2, 3, 4, 5, 6].map((n) => (
                    <div key={n} className="h-36 animate-pulse rounded-2xl bg-slate-100" />
                  ))}
                </div>
              ) : filteredSchoolPrograms.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-6 text-center text-sm text-slate-600">
                  Không tìm thấy ngành khớp từ khóa tại <strong>{selectedSchool.name}</strong>.
                </div>
              ) : (
                <div className={cn("grid grid-cols-1 gap-3 sm:grid-cols-2", !inModal && "xl:grid-cols-3", "max-h-[420px] overflow-y-auto pr-1")}>
                  {filteredSchoolPrograms.map((view) => (
                    <ProgramChoiceCard
                      key={view.program.id}
                      view={view}
                      selected={compareIds.includes(view.program.id)}
                      replaceMode={replaceMode}
                      isClassic={isClassic}
                      onPick={handlePickProgram}
                      onExploreSameMajor={(majorId) => {
                        setBuilderMode("by-major");
                        setSelectedMajorId(majorId);
                      }}
                    />
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* MODE 3: TÌM NHANH GỘP NGÀNH + TRƯỜNG */}
      {builderMode === "quick-search" && (
        <div className="space-y-3 rounded-2xl border border-slate-200 bg-slate-50/60 p-4">
          <div className="relative">
            <LuSearch className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-slate-400" aria-hidden />
            <input
              type="search"
              value={quickQuery}
              onChange={(e) => setQuickQuery(e.target.value)}
              placeholder="Gõ tên ngành kèm tên/mã trường (VD: Công nghệ thông tin BKA, Marketing Kinh tế, Y khoa)…"
              className="h-10.5 w-full rounded-xl border border-slate-200 bg-white pr-3 pl-10 text-sm text-slate-900 placeholder:text-slate-400 focus:border-primary-500 focus:outline-none"
            />
          </div>

          {quickQuery.trim().length < 2 ? (
            <p className="py-4 text-center text-xs text-slate-500">
              Nhập ít nhất 2 ký tự để tìm trực tiếp cặp <strong>Ngành học × Trường đào tạo</strong>.
            </p>
          ) : quickLoading ? (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {[1, 2, 3].map((n) => (
                <div key={n} className="h-36 animate-pulse rounded-2xl bg-slate-100" />
              ))}
            </div>
          ) : quickResults.length === 0 ? (
            <p className="py-4 text-center text-sm text-slate-600">
              Không tìm thấy chương trình khớp với &ldquo;{quickQuery}&rdquo;.
            </p>
          ) : (
            <div className={cn("grid grid-cols-1 gap-3 sm:grid-cols-2", !inModal && "xl:grid-cols-3", "max-h-[420px] overflow-y-auto pr-1")}>
              {quickResults.map((view) => (
                <ProgramChoiceCard
                  key={view.program.id}
                  view={view}
                  selected={compareIds.includes(view.program.id)}
                  replaceMode={replaceMode}
                  isClassic={isClassic}
                  onPick={handlePickProgram}
                  onExploreSameMajor={(majorId) => {
                    setBuilderMode("by-major");
                    setSelectedMajorId(majorId);
                  }}
                />
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );

  // Build comparison table rows when items.length >= 1
  const validRiasec = riasec && !riasec.isFlatProfile && riasec.status !== "INVALID_PROFILE" ? riasec : null;
  const maxRiasecPct = validRiasec && items.length > 0 ? Math.max(...items.map((v) => matchMajor(validRiasec, v.major))) : 0;
  const altKeys = (["hocba"] as AltMethodKey[]).filter((k) => items.some((v) => cutoffFor(v.program, k)));
  const cutoffYears = [...new Set(items.flatMap((v) => v.program.cutoffs.filter((c) => !c.estimated && c.score > 0).map((c) => c.year)))]
    .sort((a, b) => b - a)
    .slice(0, 3);
  const cut = (v: ProgramView, year: number) => v.program.cutoffs.find((c) => c.year === year && !c.estimated && c.score > 0);
  const yearOf = (v: ProgramView): ProgramYearData[] => yearData[v.program.id] ?? [];
  const hasYearData = items.some((v) => yearOf(v).length > 0);
  const sharedComboSet = new Set(insights?.sharedCombos ?? []);

  const rows: Row[] = [
    {
      label: "Trường đào tạo",
      value: (v) => (
        <div>
          <Link href={`/truong/${v.school.slug}`} className="font-bold text-slate-900 hover:text-primary-700 hover:underline">
            {v.school.name}
          </Link>
          <span className="mt-0.5 block text-xs text-slate-500">
            Mã trường: <strong className="font-mono text-slate-700">{v.school.code}</strong>
          </span>
        </div>
      ),
      raw: (v) => v.school.id,
    },
    {
      label: "Khu vực & Tỉnh / Thành",
      value: (v) => (
        <span className="inline-flex items-center gap-1.5">
          <LuMapPin className="size-3.5 shrink-0 text-primary-600" aria-hidden />
          <span>
            {v.school.city} · <span className="text-slate-500">{REGION_LABELS[v.school.region]}</span>
          </span>
        </span>
      ),
      raw: (v) => `${v.school.region}:${v.school.city}`,
    },
    {
      label: "Loại hình & Bậc đào tạo",
      value: (v) => (
        <span>
          <strong>{SCHOOL_TYPE_LABELS[v.school.type]}</strong> ·{" "}
          {isCollegeInstitution(v.school) ? "Cao đẳng" : "Đại học"}
        </span>
      ),
      raw: (v) => `${v.school.type}:${isCollegeInstitution(v.school) ? "cd" : "dh"}`,
    },
    {
      label: "Ngành & Hệ đào tạo",
      value: (v) => (
        <div>
          <Link href={`/nganh/${v.major.slug}`} className="font-semibold text-primary-700 hover:underline">
            {v.major.name}
          </Link>
          <span className="mt-0.5 block text-xs text-slate-600">
            {v.program.trainingType || "Chính quy"} · Mã Bộ:{" "}
            <span className="font-mono">{v.major.code}</span>
            {v.program.admissionCode && v.program.admissionCode !== v.major.code
              ? ` · Mã XT: ${v.program.admissionCode}`
              : ""}
          </span>
        </div>
      ),
      raw: (v) => `${v.major.id}:${v.program.trainingType || "Chính quy"}`,
    },
    ...(mcdmResult
      ? [
          {
            label: mcdmResult.effectiveScore
              ? `Xác suất trúng tuyển (${mcdmResult.effectiveScore.effectiveScore.toFixed(2)}đ · Student-t)`
              : "Dự báo điểm chuẩn (Empirical Bayes · Dải 80%)",
            value: (v: ProgramView) => {
              const est = mcdmResult.probabilitiesByProgramId[v.program.id];
              if (!est) return <span className="text-slate-400 italic">Chưa đủ dữ liệu điểm chuẩn</span>;
              return (
                <div className="space-y-0.5 tabular-nums">
                  {est.probability !== null ? (
                    <p className="text-sm font-extrabold text-slate-900">
                      {Math.round(est.probability * 100)}%{" "}
                      <span className="text-xs font-bold text-primary-700">({est.tierLabelVi})</span>
                    </p>
                  ) : (
                    <p className="text-sm font-extrabold text-slate-900">
                      {est.predictedCutoff.toFixed(2)} điểm
                    </p>
                  )}
                  <p className="text-[11px] text-slate-500">
                    Dải tin cậy 80%: {est.interval80[0].toFixed(1)} – {est.interval80[1].toFixed(1)} (σ = ±
                    {est.volatilitySigma.toFixed(2)})
                  </p>
                </div>
              );
            },
            raw: (v: ProgramView) => {
              const est = mcdmResult.probabilitiesByProgramId[v.program.id];
              if (!est) return "-";
              return est.probability !== null
                ? `${Math.round(est.probability * 100)}:${est.predictedCutoff}`
                : `${est.predictedCutoff}:${est.volatilitySigma}`;
            },
          },
        ]
      : []),
    ...cutoffYears.map<Row>((year, i) => ({
      label: `Điểm chuẩn THPT ${year}`,
      value: (v) => {
        const c = cut(v, year);
        const prev = cut(v, year - 1);
        const delta = c && prev ? Math.round((c.score - prev.score) * 100) / 100 : null;
        return c ? (
          <div className="flex flex-wrap items-baseline gap-2">
            <strong className={cn("text-base tabular-nums", i === 0 ? "text-primary-700" : "text-slate-900")}>
              {formatScore(c.score)}
            </strong>
            {delta !== null && delta !== 0 && (
              <span
                className={cn(
                  "rounded-full px-1.5 py-0.5 text-[10.5px] font-bold tabular-nums",
                  delta > 0 ? "bg-rose-50 text-rose-700" : "bg-emerald-50 text-emerald-700",
                )}
              >
                {delta > 0 ? `+${delta}` : delta} so với {year - 1}
              </span>
            )}
          </div>
        ) : (
          <span className="text-slate-400 italic">Chưa có dữ liệu năm {year}</span>
        );
      },
      raw: (v) => String(cut(v, year)?.score ?? "-"),
    })),
    ...altKeys.map<Row>((k) => ({
      label: `Điểm chuẩn ${ADMISSION_METHODS[k].short}`,
      value: (v) => {
        const c = cutoffFor(v.program, k);
        return c ? (
          <strong className="tabular-nums">
            {formatMethodScore(c.score, k)} <span className="font-normal text-slate-500">({c.year})</span>
          </strong>
        ) : (
          <span className="text-slate-400">Không xét / chưa công bố</span>
        );
      },
      raw: (v) => String(cutoffFor(v.program, k)?.score ?? "-"),
    })),
    {
      label: "Học phí TB / năm",
      value: (v) => <strong className="tabular-nums">{formatTuition(v.program.tuitionAvg)}</strong>,
      raw: (v) => (hasTuitionData(v.program.tuitionAvg) ? String(v.program.tuitionAvg) : "-"),
    },
    {
      label: "Ước tính học phí toàn khóa",
      value: (v) =>
        hasTuitionData(v.program.tuitionAvg) ? (
          <span className="tabular-nums">
            Khoảng <strong>{Math.round(v.program.tuitionAvg * (v.program.durationYears || 4))} triệu</strong>{" "}
            <span className="text-xs text-slate-500">({v.program.durationYears} năm)</span>
          </span>
        ) : (
          <span className="text-slate-400 italic">Chưa cập nhật học phí</span>
        ),
      raw: (v) =>
        hasTuitionData(v.program.tuitionAvg)
          ? String(Math.round(v.program.tuitionAvg * (v.program.durationYears || 4)))
          : "-",
    },
    {
      label: "Thời gian đào tạo",
      value: (v) => `${v.program.durationYears} năm`,
      raw: (v) => String(v.program.durationYears),
    },
    {
      label: "Tổ hợp môn xét tuyển",
      value: (v) =>
        v.program.combos.length > 0 ? (
          <div className="flex flex-wrap gap-1">
            {v.program.combos.map((code) => {
              const isShared = items.length >= 2 && sharedComboSet.has(code.trim().toUpperCase());
              return (
                <span
                  key={code}
                  title={isShared ? "Tổ hợp chung có ở tất cả trường đang so sánh" : undefined}
                  className={cn(
                    "rounded-md px-2 py-0.5 font-mono text-xs font-bold",
                    isShared
                      ? isClassic
                        ? "border border-[#41A336] bg-[#E8FFD4] text-[#073A3B]"
                        : "border border-[#041E42] bg-[#FCEB92] text-[#041E42]"
                      : "bg-slate-100 text-slate-700",
                  )}
                >
                  {code}
                </span>
              );
            })}
          </div>
        ) : (
          <span className="text-slate-500">Theo đề án riêng của trường</span>
        ),
      raw: (v) => [...v.program.combos].sort().join(","),
    },
    {
      label: "Phương thức xét tuyển",
      value: (v) => v.program.methods.map((m) => m.tag || m.name).join(", ") || "Theo đề án trường",
      raw: (v) => v.program.methods.map((m) => m.tag || m.name).sort().join(","),
    },
    {
      label: "Chỉ tiêu tuyển sinh",
      value: (v) =>
        v.program.quota > 0 ? (
          <span className="tabular-nums">{v.program.quota.toLocaleString("vi-VN")} chỉ tiêu</span>
        ) : (
          <span className="text-slate-400 italic">Theo đề án chung</span>
        ),
      raw: (v) => (v.program.quota > 0 ? String(v.program.quota) : "-"),
    },
    ...(hasYearData
      ? [
        {
          label: "Trạng thái & Lịch sử chỉ tiêu",
          value: (v: ProgramView) => {
            const yrs = yearOf(v);
            if (yrs.length === 0) return <span className="text-slate-400 italic">Chưa có dữ liệu</span>;
            const latest = yrs[0];
            return (
              <div className="space-y-1">
                <span className="inline-block rounded-md bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-700">
                  {ADMISSION_STATUS_LABELS[latest.status]} ({latest.year})
                </span>
                <ul className="space-y-0.5 text-xs text-slate-600">
                  {yrs.slice(0, 3).map((y) => (
                    <li key={y.year}>
                      <strong>{y.year}:</strong>{" "}
                      {y.quota != null ? `${y.quota} CT` : "—"} ·{" "}
                      {y.tuitionAvg != null ? formatTuition(y.tuitionAvg) : "—"}
                    </li>
                  ))}
                </ul>
              </div>
            );
          },
          raw: (v: ProgramView) => yearOf(v).map((y) => `${y.year}:${y.quota}:${y.tuitionAvg}`).join("|"),
        },
      ]
      : []),
    {
      label: "Cơ sở đào tạo",
      value: (v) => v.program.campus || v.school.city,
      raw: (v) => v.program.campus || v.school.city,
    },
    ...(validRiasec
      ? [
        {
          label: `Độ hợp trắc nghiệm Holland (${validRiasec.code.join("")})`,
          value: (v: ProgramView) => {
            const pct = matchMajor(validRiasec, v.major);
            const isTop = items.length >= 2 && pct === maxRiasecPct && pct >= 60;
            const tierLabel =
              pct >= 84 ? "Rất phù hợp" : pct >= 68 ? "Phù hợp cao" : pct >= 52 ? "Phù hợp" : "Tham khảo thêm";
            return (
              <span
                className={cn(
                  "font-bold",
                  pct >= 68 ? "text-success-700" : pct >= 52 ? "text-primary-700" : "text-slate-600",
                )}
              >
                {tierLabel} ({pct}%){isTop ? " · Hợp nhất" : ""}
              </span>
            );
          },
          raw: (v: ProgramView) => String(matchMajor(validRiasec, v.major)),
        },
      ]
      : []),
    {
      label: "Đề án / Trang tuyển sinh",
      value: ({ program: p, school: s }) => {
        const href = (p.sourceUrl && safeChatHref(p.sourceUrl)) || (s.website && safeChatHref(s.website));
        return href ? (
          <a
            href={href}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 text-xs font-bold text-primary-700 underline hover:text-primary-800"
          >
            <span>{p.source || s.shortName}</span>
            <LuExternalLink className="size-3" aria-hidden />
          </a>
        ) : (
          <span className="text-xs text-slate-600">{p.source || "Danh mục tuyển sinh Trovio"}</span>
        );
      },
      raw: ({ program: p, school: s }) => p.sourceUrl || s.website || p.source || "catalog",
    },
  ];

  // Thống nhất bộ phát hiện khác biệt bằng `resolveRowDiffTones` (fix bug lọc sai khi ô rỗng/khác khoảng trắng)
  const rowsWithDiff = rows.map((row) => ({
    row,
    rowDiff: resolveRowDiffTones(
      items.map((v) => {
        const raw = row.raw(v);
        return raw === "-" || raw === "" ? null : normalizeDiffSignature(raw);
      }),
    ),
  }));
  const visibleRows = diffOnly ? rowsWithDiff.filter((entry) => entry.rowDiff.hasDifference) : rowsWithDiff;
  const cols = items.length + (items.length < MAX_COMPARE ? 1 : 0);

  return (
    <div className="space-y-6">
      {/* Header giới thiệu & Thanh khay các ngành/trường đang chọn */}
      <div
        className={cn(
          "rounded-3xl border bg-white p-5 sm:p-6",
          isClassic
            ? "border-[#CFDFE2] shadow-card"
            : "border-2 border-[#041E42] shadow-[5px_5px_0_#041E42]",
        )}
      >
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <span
              className={cn(
                "inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-extrabold",
                isClassic
                  ? "bg-[#E8FFD4] text-[#073A3B]"
                  : "border border-[#041E42] bg-[#FCEB92] text-[#041E42]",
              )}
            >
              Đối chiếu ngành học giữa các trường ({items.length}/{MAX_COMPARE})
            </span>
            <h2 className="mt-2 text-xl font-extrabold tracking-tight text-slate-900 sm:text-2xl">
              {insights?.isSameMajor && insights.sharedMajorName
                ? `So sánh ngành ${insights.sharedMajorName} giữa ${items.length} trường`
                : "So sánh ngành của trường này với ngành đó ở trường khác"}
            </h2>
            <p className="mt-1 max-w-3xl text-xs leading-relaxed text-slate-600 sm:text-sm">
              Chọn 1 ngành để đặt tối đa {MAX_COMPARE} trường đào tạo lên bàn cân điểm chuẩn 3 năm, học phí hàng năm &amp; toàn khóa, tổ hợp môn chung và chỉ tiêu tuyển sinh.
            </p>
          </div>

          {items.length > 0 && (
            <div className="flex flex-wrap items-center gap-2">
              {items.length < MAX_COMPARE && (
                <button
                  type="button"
                  onClick={() => openAddSameMajorOtherSchool()}
                  className={cn(
                    "inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-xl px-3.5 text-xs font-extrabold transition",
                    isClassic
                      ? "bg-[#57D061] text-[#073A3B] hover:bg-[#96D962]"
                      : "border-[1.5px] border-[#041E42] bg-[#FCEB92] text-[#041E42] shadow-[2px_2px_0_#041E42] hover:bg-[#FEF3AD]",
                  )}
                >
                  <LuPlus className="size-4" aria-hidden />
                  <span>Thêm trường khác cùng ngành</span>
                </button>
              )}
              {items.length < MAX_COMPARE && (
                <button
                  type="button"
                  onClick={openAddBySchoolPicker}
                  className="inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 text-xs font-bold text-slate-700 hover:bg-slate-50"
                >
                  <LuBuilding2 className="size-3.5" aria-hidden />
                  <span>Chọn theo trường bất kỳ</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => void handleCopyShareLink()}
                className="inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 text-xs font-bold text-slate-700 hover:bg-slate-50"
              >
                <LuShare2 className="size-3.5" aria-hidden />
                <span>Chép link</span>
              </button>
              <button
                type="button"
                onClick={clearCompare}
                className="inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50/60 px-3 text-xs font-bold text-rose-700 hover:bg-rose-100"
              >
                <LuTrash2 className="size-3.5" aria-hidden />
                <span>Làm mới</span>
              </button>
            </div>
          )}
        </div>

        {/* Các chip trường/ngành đã chọn */}
        {items.length > 0 && (
          <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-4">
            {items.map((v, idx) => {
              const tone = COMPARE_TONES[idx % COMPARE_TONES.length];
              return (
                <div
                  key={v.program.id}
                  className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-slate-50 py-1 pr-2 pl-2.5 text-xs"
                >
                  <span className={cn("rounded px-1.5 py-0.5 font-mono text-[10.5px] font-bold", tone.badge)}>
                    {v.school.code}
                  </span>
                  <span className="max-w-[200px] truncate font-bold text-slate-800">
                    {v.program.name} · {v.school.shortName}
                  </span>
                  <button
                    type="button"
                    onClick={() => toggleCompare(v.program.id)}
                    aria-label={`Bỏ ${v.program.name} - ${v.school.shortName}`}
                    className="inline-flex size-5 cursor-pointer items-center justify-center rounded-full text-slate-500 hover:bg-slate-200 hover:text-rose-600"
                  >
                    <LuX className="size-3.5" aria-hidden />
                  </button>
                </div>
              );
            })}
          </div>
        )}

        {/* Khi chưa đủ 2 trường/ngành, mở trực tiếp bộ chọn ngay trên trang để học sinh chọn liền tay */}
        {items.length < 2 && (
          <div className="mt-5 border-t border-slate-200 pt-5">
            {items.length === 1 && (
              <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-200 bg-amber-50/80 px-3.5 py-2.5 text-xs font-semibold text-amber-900">
                <span>
                  Bạn đã chọn <strong>{items[0].program.name}</strong> tại <strong>{items[0].school.name}</strong>. Hãy chọn thêm ít nhất 1 trường nữa bên dưới để bắt đầu đối chiếu!
                </span>
              </div>
            )}
            {renderBuilderContent(false)}
          </div>
        )}
      </div>

      {/* Bức tranh tóm tắt nhanh quyết định (khi đã chọn >= 2 trường) */}
      {insights && items.length >= 2 && (
        <section aria-label="Tóm tắt chênh lệch nổi bật" className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
            <span className="text-[11px] font-extrabold tracking-wide text-slate-500 uppercase">
              Điểm chuẩn đầu vào dễ thở nhất
            </span>
            {insights.lowestCutoff ? (
              <>
                <p className="mt-1 text-lg font-extrabold text-emerald-700 tabular-nums">
                  {formatScore(insights.lowestCutoff.score)} điểm{" "}
                  <span className="text-xs font-semibold text-slate-500">({insights.lowestCutoff.year})</span>
                </p>
                <p className="mt-0.5 truncate text-xs font-bold text-slate-800">
                  {insights.lowestCutoff.view.school.name}
                </p>
                {insights.cutoffSpread !== null && insights.highestCutoff && (
                  <p className="mt-1 text-[11px] text-slate-500">
                    Chênh <strong>{insights.cutoffSpread} điểm</strong> so với mức cao nhất ({formatScore(insights.highestCutoff.score)} · {insights.highestCutoff.view.school.shortName})
                    {insights.cutoffYearMismatch ? " · Lưu ý: mốc năm gần nhất của các trường khác nhau." : ""}
                  </p>
                )}
              </>
            ) : (
              <p className="mt-2 text-xs text-slate-500">Chưa có mốc điểm chuẩn THPT chung để đối chiếu.</p>
            )}
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
            <span className="text-[11px] font-extrabold tracking-wide text-slate-500 uppercase">
              Học phí tiết kiệm nhất
            </span>
            {insights.lowestTuition ? (
              <>
                <p className="mt-1 text-lg font-extrabold text-primary-700 tabular-nums">
                  {formatTuition(insights.lowestTuition.annual)}
                </p>
                <p className="mt-0.5 truncate text-xs font-bold text-slate-800">
                  {insights.lowestTuition.view.school.name}
                </p>
                <p className="mt-1 text-[11px] text-slate-500">
                  Ước tính toàn khóa ~{insights.lowestTuition.fullCourse} triệu ({insights.lowestTuition.view.program.durationYears} năm)
                </p>
              </>
            ) : (
              <p className="mt-2 text-xs text-slate-500">Các trường đang chọn chưa công bố mức học phí cụ thể.</p>
            )}
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
            <span className="text-[11px] font-extrabold tracking-wide text-slate-500 uppercase">
              Tổ hợp môn dùng chung
            </span>
            {insights.sharedCombos.length > 0 ? (
              <>
                <div className="mt-1.5 flex flex-wrap gap-1">
                  {insights.sharedCombos.map((c) => (
                    <span
                      key={c}
                      className={cn(
                        "rounded-md px-2 py-0.5 font-mono text-xs font-extrabold",
                        isClassic
                          ? "bg-[#E8FFD4] text-[#073A3B]"
                          : "border border-[#041E42] bg-[#FCEB92] text-[#041E42]",
                      )}
                    >
                      {c}
                    </span>
                  ))}
                </div>
                <p className="mt-1.5 text-[11px] text-slate-600">
                  Có thể dùng cùng tổ hợp này để đăng ký nguyện vọng ở cả {items.length} trường.
                </p>
              </>
            ) : (
              <p className="mt-2 text-xs text-amber-700 font-medium">
                Các trường đang chọn không có tổ hợp môn trùng nhau — cần lưu ý khối thi riêng từng trường.
              </p>
            )}
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
            <span className="text-[11px] font-extrabold tracking-wide text-slate-500 uppercase">
              Chỉ tiêu tuyển sinh rộng nhất
            </span>
            {insights.highestQuota ? (
              <>
                <p className="mt-1 text-lg font-extrabold text-slate-900 tabular-nums">
                  {insights.highestQuota.quota.toLocaleString("vi-VN")} chỉ tiêu
                </p>
                <p className="mt-0.5 truncate text-xs font-bold text-slate-800">
                  {insights.highestQuota.view.school.name}
                </p>
                <p className="mt-1 text-[11px] text-slate-500">
                  Ngành {insights.highestQuota.view.program.name}
                </p>
              </>
            ) : (
              <p className="mt-2 text-xs text-slate-500">Chỉ tiêu phân bổ theo đề án tuyển sinh từng năm.</p>
            )}
          </div>
        </section>
      )}

      {/* Bảng phân tích quyết định đa tiêu chí TOPSIS + Shannon Entropy + Biên Pareto */}
      {mcdmResult && items.length >= 2 && (
        <McdmDecisionPanel
          title="Phân tích ra quyết định đa tiêu chí chương trình đào tạo"
          analysis={mcdmResult.analysis}
          criteria={PROGRAM_COMPARE_CRITERIA.filter(
            (c) => c.id !== "riasec" || validRiasec !== null,
          )}
          presets={PROGRAM_COMPARE_PRESETS}
          userWeights={userWeights}
          activePreset={activePreset}
          onSelectPreset={handleSelectProgramPreset}
          onChangeWeight={handleChangeProgramWeight}
          onResetWeights={handleResetProgramWeights}
          enableScoreInput
          scoreProfile={scoreProfile}
          onChangeScoreProfile={setScoreProfile}
          effectiveScore={mcdmResult.effectiveScore}
          probabilitiesById={mcdmResult.probabilitiesByProgramId}
          columnIndexById={programColIndexById}
          variant={isClassic ? "classic" : "cabin"}
        />
      )}

      {/* Bảng ma trận đối chiếu chi tiết */}
      {items.length >= 1 && (
        <div>
          <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs font-semibold text-slate-600">
              Mẹo: Các ô tô màu tương phản đánh dấu tiêu chí có sự khác biệt giữa các trường.
            </p>
            {items.length >= 2 && (
              <label className="flex cursor-pointer items-center gap-2.5 text-xs font-bold text-slate-700 sm:text-sm">
                <span>Chỉ hiện tiêu chí khác biệt</span>
                <input
                  type="checkbox"
                  role="switch"
                  className="peer sr-only"
                  checked={diffOnly}
                  onChange={(e) => setDiffOnly(e.target.checked)}
                />
                <span className="relative h-6 w-11 rounded-full bg-slate-300 transition-colors peer-checked:bg-primary-600 after:absolute after:top-0.5 after:left-0.5 after:size-5 after:rounded-full after:bg-white after:transition-transform peer-checked:after:translate-x-5" />
              </label>
            )}
          </div>

          <Card className="overflow-x-auto">
            <table className="w-full min-w-[780px] table-fixed border-collapse text-sm">
              <colgroup>
                <col className="w-52" />
                {Array.from({ length: cols }).map((_, i) => (
                  <col key={i} />
                ))}
              </colgroup>
              <thead>
                <tr className="border-b-2 border-[#B8D0D4] align-top">
                  <th
                    scope="col"
                    className="border-r border-slate-200 bg-slate-50 p-5 text-left text-xs font-extrabold tracking-wider text-slate-700 uppercase"
                  >
                    Tiêu chí đối chiếu
                  </th>
                  {items.map((v, i) => {
                    const tone = COMPARE_TONES[i % COMPARE_TONES.length];
                    return (
                      <th
                        key={v.program.id}
                        scope="col"
                        className={cn(
                          "bg-white p-4 text-left font-normal transition-colors sm:p-5",
                          i > 0 ? "border-l-2 border-[#B8D0D4]" : "border-l border-slate-200",
                          tone.header,
                        )}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <SchoolLogo
                              school={v.school}
                              size="xs"
                              className="size-9 shrink-0 rounded-lg border border-slate-200 bg-white p-0.5"
                            />
                            <div>
                              <span className={cn("inline-block rounded-md px-2 py-0.5 font-mono text-[11px]", tone.badge)}>
                                {v.school.code}
                              </span>
                              <span className="ml-1.5 text-[11px] font-semibold text-slate-500">
                                {v.school.city}
                              </span>
                            </div>
                          </div>

                          <div className="flex items-center gap-0.5">
                            {items.length > 1 && (
                              <>
                                <button
                                  type="button"
                                  disabled={i === 0}
                                  onClick={() => reorderCompare(i, i - 1)}
                                  aria-label="Chuyển cột sang trái"
                                  className="inline-flex size-7 cursor-pointer items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 disabled:opacity-30"
                                >
                                  <LuArrowLeft className="size-3.5" />
                                </button>
                                <button
                                  type="button"
                                  disabled={i === items.length - 1}
                                  onClick={() => reorderCompare(i, i + 1)}
                                  aria-label="Chuyển cột sang phải"
                                  className="inline-flex size-7 cursor-pointer items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 disabled:opacity-30"
                                >
                                  <LuArrowRight className="size-3.5" />
                                </button>
                              </>
                            )}
                            <button
                              type="button"
                              onClick={() => toggleCompare(v.program.id)}
                              className="inline-flex size-7 cursor-pointer items-center justify-center rounded-lg text-slate-500 hover:bg-rose-50 hover:text-rose-600"
                              aria-label={`Bỏ ${v.program.name} (${v.school.shortName}) khỏi bảng so sánh`}
                            >
                              <LuX className="size-4" />
                            </button>
                          </div>
                        </div>

                        <Link
                          href={`/truong/${v.school.slug}`}
                          className="mt-2.5 block text-xs font-extrabold text-primary-700 hover:underline"
                        >
                          {v.school.name}
                        </Link>
                        <Link
                          href={`/chuong-trinh/${v.program.slug}`}
                          className="mt-0.5 block text-sm font-extrabold text-slate-900 hover:text-primary-700"
                        >
                          {v.program.name}
                        </Link>

                        <div className="mt-3 flex flex-wrap gap-1.5">
                          <button
                            type="button"
                            onClick={() => openReplaceSameMajorSchool(v)}
                            className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-bold text-slate-700 hover:border-primary-400 hover:text-primary-700"
                          >
                            <LuRefreshCw className="size-3" aria-hidden />
                            <span>Đổi trường cùng ngành</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => openReplaceAnySchoolMajor(v)}
                            className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] font-semibold text-slate-600 hover:bg-white"
                          >
                            <span>Đổi ngành/trường</span>
                          </button>
                        </div>
                      </th>
                    );
                  })}

                  {items.length < MAX_COMPARE && (
                    <th scope="col" className="border-l-2 border-[#B8D0D4] bg-slate-50/40 p-4 align-middle sm:p-5">
                      <div className="flex h-full min-h-32 flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-slate-300 bg-white p-3 text-center">
                        <button
                          type="button"
                          onClick={() => openAddSameMajorOtherSchool()}
                          className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-primary-50 px-3 py-2 text-xs font-extrabold text-primary-700 hover:bg-primary-100"
                        >
                          <LuPlus className="size-4" aria-hidden />
                          <span>Thêm trường cùng ngành</span>
                        </button>
                        <button
                          type="button"
                          onClick={openAddBySchoolPicker}
                          className="cursor-pointer text-[11.5px] font-semibold text-slate-600 underline-offset-3 hover:text-primary-700 hover:underline"
                        >
                          Hoặc chọn Trường → Ngành khác
                        </button>
                      </div>
                    </th>
                  )}
                </tr>
              </thead>

              <tbody className="divide-y divide-slate-200">
                {visibleRows.map(({ row: r, rowDiff }) => {
                  const differs = items.length >= 2 && rowDiff.hasDifference;
                  return (
                    <tr key={r.label}>
                      <th
                        scope="row"
                        className="border-r border-slate-200 bg-slate-50/90 p-4 text-left text-[13px] font-semibold text-slate-700"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-1.5">
                          <span>{r.label}</span>
                          {differs ? <DiffRowBadge /> : null}
                        </div>
                      </th>
                      {items.map((v, colIdx) => {
                        const assignment = items.length >= 2 ? rowDiff.assignments[colIdx] : undefined;
                        return (
                          <td
                            key={v.program.id}
                            className={cn(
                              "p-4 transition-colors",
                              assignment?.kind === "diff"
                                ? cn(assignment.tone.diffCell, assignment.tone.diffText, "font-semibold")
                                : assignment?.kind === "missing"
                                  ? MISSING_DIFF_CELL_STYLE.cell
                                  : cn(
                                    "bg-white text-slate-800",
                                    colIdx > 0 ? "border-l-2 border-[#B8D0D4]" : "border-l border-slate-200",
                                  ),
                            )}
                          >
                            {r.value(v)}
                          </td>
                        );
                      })}
                      {items.length < MAX_COMPARE && <td className="border-l-2 border-[#B8D0D4] bg-slate-50/25" />}
                    </tr>
                  );
                })}
                <tr>
                  <td className="border-r border-slate-200 bg-slate-50/90" />
                  {items.map((v, idx) => (
                    <td
                      key={v.program.id}
                      className={cn(
                        "p-4",
                        idx > 0 ? "border-l-2 border-[#B8D0D4]" : "border-l border-slate-200",
                      )}
                    >
                      <Link
                        href={`/chuong-trinh/${v.program.slug}`}
                        className="block text-center text-[13px] font-bold text-primary-700 hover:underline"
                      >
                        Xem chi tiết chương trình →
                      </Link>
                    </td>
                  ))}
                  {items.length < MAX_COMPARE && <td className="border-l-2 border-[#B8D0D4] bg-slate-50/25" />}
                </tr>
              </tbody>
            </table>
          </Card>

          {visibleRows.length === 0 && (
            <p className="mt-4 text-center text-sm text-slate-500">
              Các chương trình đang chọn giống nhau ở mọi tiêu chí.
            </p>
          )}
        </div>
      )}

      {/* Hộp thoại chọn thêm / đổi trường cùng ngành hoặc trường bất kỳ */}
      {pickerModal && (
        <div
          className="fixed inset-0 z-[85] flex items-end justify-center bg-slate-900/55 p-0 backdrop-blur-[2px] sm:items-center sm:p-4"
          onClick={closePickerModal}
          data-print-hide
        >
          <div
            ref={modalRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby="prog-picker-title"
            onClick={(e) => e.stopPropagation()}
            className={cn(
              "flex max-h-[90dvh] w-full max-w-4xl flex-col overflow-hidden rounded-t-3xl bg-white sm:rounded-3xl",
              isClassic
                ? "border border-[#CFDFE2] shadow-elevated"
                : "border-2 border-[#041E42] shadow-[8px_8px_0_#041E42]",
            )}
          >
            <div
              className={cn(
                "flex items-center justify-between gap-3 border-b px-5 py-4",
                isClassic
                  ? "border-[#CFDFE2] bg-[#F3F9FA]"
                  : "border-b-2 border-[#041E42] bg-[#6AB7EC]",
              )}
            >
              <div>
                <h3
                  id="prog-picker-title"
                  className={cn(
                    "text-base font-extrabold sm:text-lg",
                    isClassic ? "text-[#073A3B]" : "text-[#041E42]",
                  )}
                >
                  {pickerModal.kind === "replace"
                    ? `Đổi trường / ngành thay cho: ${pickerModal.targetLabel}`
                    : "Thêm ngành của trường khác vào bảng so sánh"}
                </h3>
                <p className={cn("text-xs", isClassic ? "text-slate-600" : "font-semibold text-[#041E42]/80")}>
                  Đang chọn {items.length}/{MAX_COMPARE} cột so sánh · Có thể chọn cùng một ngành ở trường khác hoặc chọn bất kỳ trường nào.
                </p>
              </div>
              <button
                type="button"
                onClick={closePickerModal}
                aria-label="Đóng hộp thoại chọn ngành theo trường"
                className={cn(
                  "inline-flex size-9 shrink-0 cursor-pointer items-center justify-center rounded-xl transition",
                  isClassic
                    ? "bg-white text-slate-700 hover:bg-slate-100"
                    : "border-[1.5px] border-[#041E42] bg-[#FCEB92] text-[#041E42] hover:bg-white",
                )}
              >
                <LuX className="size-4.5" />
              </button>
            </div>

            <div className="overflow-y-auto p-5">{renderBuilderContent(true)}</div>

            <div className="flex items-center justify-between border-t border-slate-200 bg-slate-50 px-5 py-3">
              <span className="text-xs font-semibold text-slate-600">
                Đã chọn <strong>{items.length}</strong> / {MAX_COMPARE} chương trình
              </span>
              <button
                type="button"
                onClick={closePickerModal}
                className={cn(
                  "inline-flex h-9 cursor-pointer items-center rounded-xl px-4 text-xs font-extrabold",
                  isClassic
                    ? "bg-[#073A3B] text-white hover:bg-[#0F4F50]"
                    : "border-[1.5px] border-[#041E42] bg-[#041E42] text-[#FCEB92] hover:bg-[#0A3D82]",
                )}
              >
                Xong · Xem bảng đối chiếu
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
