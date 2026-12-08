"use client";

import Link from "next/link";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import {
  LuArrowRight,
  LuArrowUpDown,
  LuBookOpen,
  LuCalendarCheck,
  LuCheck,
  LuChevronDown,
  LuCoins,
  LuGraduationCap,
  LuLayers,
  LuRotateCcw,
  LuSearch,
  LuTrendingUp,
  LuX,
} from "@/components/ui/icons";
import type { MajorGroup } from "@/domain/types";
import type { ProgramView } from "@/services/program.service";
import {
  filterAndSortSchoolExplorerPrograms,
  latestOfficialProgramCutoff,
  TUITION_RANGES,
  type SchoolExplorerScoreBracket as ScoreBracket,
  type SchoolExplorerSortKey as SortKey,
  type TuitionRange,
} from "@/services/program.filters";
import { formatScore, formatTuition, hasTuitionData } from "@/lib/format";
import { GroupGlyph } from "@/components/ui/group-icon";
import { cn } from "@/lib/cn";

type DropdownKey = "group" | "method" | "combo" | "score" | "tuition" | "training" | "sort";

interface SchoolProgramsExplorerProps {
  programs: ProgramView[];
  majorGroupsCatalog: MajorGroup[];
  initialGroupId?: string | null;
  onConsumeInitialGroup?: () => void;
}

const TONE_DOT: Record<MajorGroup["tone"], string> = {
  primary: "bg-[#0F766E]",
  accent: "bg-amber-600",
  success: "bg-[#3576BC]",
  danger: "bg-rose-600",
  pink: "bg-pink-600",
  teal: "bg-teal-600",
  violet: "bg-indigo-600",
  slate: "bg-slate-500",
};

const SCORE_BRACKETS: ReadonlyArray<{ key: Exclude<ScoreBracket, "all">; label: string }> = [
  { key: "under-20", label: "Dưới 20 điểm" },
  { key: "20-24", label: "20 – 24 điểm" },
  { key: "24-27", label: "24 – 27 điểm" },
  { key: "over-27", label: "Từ 27 điểm trở lên" },
];

const SORT_LABELS: Record<SortKey, string> = {
  "cutoff-desc": "Điểm chuẩn cao → thấp",
  "cutoff-asc": "Điểm chuẩn thấp → cao",
  "tuition-asc": "Học phí thấp → cao",
  "name-asc": "Tên ngành A → Z",
};

export function SchoolProgramsExplorer({
  programs,
  majorGroupsCatalog,
  initialGroupId,
  onConsumeInitialGroup,
}: SchoolProgramsExplorerProps) {
  const searchInputId = useId();
  const dropdownRef = useRef<HTMLDivElement>(null);

  const [query, setQuery] = useState("");
  const [selectedGroups, setSelectedGroups] = useState<string[]>(() =>
    initialGroupId && initialGroupId !== "all" ? [initialGroupId] : [],
  );
  const [selectedMethods, setSelectedMethods] = useState<string[]>([]);
  const [selectedCombos, setSelectedCombos] = useState<string[]>([]);
  const [selectedTraining, setSelectedTraining] = useState<string>("");
  const [selectedTuition, setSelectedTuition] = useState<TuitionRange | "">("");
  const [scoreBracket, setScoreBracket] = useState<ScoreBracket>("all");
  const [sortBy, setSortBy] = useState<SortKey>("cutoff-desc");
  const [activeDropdown, setActiveDropdown] = useState<DropdownKey | null>(null);

  useEffect(() => {
    if (initialGroupId && initialGroupId !== "all") {
      setSelectedGroups([initialGroupId]);
      onConsumeInitialGroup?.();
    }
  }, [initialGroupId, onConsumeInitialGroup]);

  useEffect(() => {
    const onOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setActiveDropdown(null);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setActiveDropdown(null);
    };
    document.addEventListener("mousedown", onOutside);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onOutside);
      document.removeEventListener("keydown", onKey);
    };
  }, []);

  const groupMetaMap = useMemo(
    () => new Map(majorGroupsCatalog.map((g) => [g.id, g])),
    [majorGroupsCatalog],
  );

  // Nhóm ngành
  const groupFacets = useMemo(() => {
    const map = new Map<string, { id: string; name: string; icon: string; tone: MajorGroup["tone"]; count: number }>();
    for (const { major } of programs) {
      const gId = major.groupId || "khac";
      const meta = groupMetaMap.get(gId);
      const entry = map.get(gId);
      if (entry) {
        entry.count += 1;
      } else {
        map.set(gId, {
          id: gId,
          name: meta?.name || (gId === "khac" ? "Khác" : gId),
          icon: meta?.icon || "book",
          tone: meta?.tone || "teal",
          count: 1,
        });
      }
    }
    return Array.from(map.values()).sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, "vi"));
  }, [programs, groupMetaMap]);

  // Phương thức xét tuyển
  const methodFacets = useMemo(() => {
    const map = new Map<string, number>();
    for (const { program } of programs) {
      const seen = new Set<string>();
      for (const m of program.methods || []) {
        if (!m.name || seen.has(m.name)) continue;
        seen.add(m.name);
        map.set(m.name, (map.get(m.name) ?? 0) + 1);
      }
    }
    return Array.from(map.entries())
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count);
  }, [programs]);

  // Tổ hợp môn
  const comboFacets = useMemo(() => {
    const map = new Map<string, number>();
    for (const { program } of programs) {
      for (const cb of program.combos || []) {
        const key = cb.trim().toUpperCase();
        if (!key) continue;
        map.set(key, (map.get(key) ?? 0) + 1);
      }
    }
    return Array.from(map.entries())
      .map(([code, count]) => ({ code, count }))
      .sort((a, b) => b.count - a.count || a.code.localeCompare(b.code));
  }, [programs]);

  // Hệ đào tạo
  const trainingFacets = useMemo(() => {
    const map = new Map<string, number>();
    for (const { program } of programs) {
      const label = program.trainingType?.trim() || "Chương trình chuẩn";
      map.set(label, (map.get(label) ?? 0) + 1);
    }
    return Array.from(map.entries())
      .map(([label, count]) => ({ label, count }))
      .sort((a, b) => b.count - a.count);
  }, [programs]);

  const hasAnyTuition = useMemo(
    () => programs.some(({ program }) => hasTuitionData(program.tuitionAvg)),
    [programs],
  );
  const hasAnyCutoff = useMemo(
    () => programs.some(({ program }) => latestOfficialProgramCutoff(program) !== null),
    [programs],
  );

  // Lọc & sắp xếp chương trình (uỷ quyền quy tắc nghiệp vụ cho tầng Business `program.filters`)
  const filteredPrograms = useMemo(
    () =>
      filterAndSortSchoolExplorerPrograms(programs, {
        query,
        selectedGroups,
        selectedMethods,
        selectedCombos,
        selectedTraining,
        selectedTuition,
        scoreBracket,
        sortBy,
      }),
    [
      programs,
      query,
      selectedGroups,
      selectedMethods,
      selectedCombos,
      selectedTraining,
      selectedTuition,
      scoreBracket,
      sortBy,
    ],
  );

  const toggleGroup = (gId: string) => {
    setSelectedGroups((prev) => (prev.includes(gId) ? prev.filter((x) => x !== gId) : [...prev, gId]));
  };

  const toggleMethod = (name: string) => {
    setSelectedMethods((prev) => (prev.includes(name) ? prev.filter((x) => x !== name) : [...prev, name]));
  };

  const toggleCombo = (code: string) => {
    setSelectedCombos((prev) => (prev.includes(code) ? prev.filter((x) => x !== code) : [...prev, code]));
  };

  const clearAllFilters = () => {
    setQuery("");
    setSelectedGroups([]);
    setSelectedMethods([]);
    setSelectedCombos([]);
    setSelectedTraining("");
    setSelectedTuition("");
    setScoreBracket("all");
    setSortBy("cutoff-desc");
    setActiveDropdown(null);
  };

  const hasAnyFilter =
    query.trim().length > 0 ||
    selectedGroups.length > 0 ||
    selectedMethods.length > 0 ||
    selectedCombos.length > 0 ||
    Boolean(selectedTraining) ||
    Boolean(selectedTuition) ||
    scoreBracket !== "all";

  const groupBtnLabel =
    selectedGroups.length === 0
      ? "Nhóm ngành"
      : selectedGroups.length === 1
        ? groupFacets.find((g) => g.id === selectedGroups[0])?.name || "1 nhóm ngành"
        : `${selectedGroups.length} nhóm ngành`;

  const methodBtnLabel =
    selectedMethods.length === 0
      ? "Phương thức"
      : selectedMethods.length === 1
        ? selectedMethods[0]
        : `${selectedMethods.length} phương thức`;

  const comboBtnLabel =
    selectedCombos.length === 0
      ? "Tổ hợp môn"
      : selectedCombos.length === 1
        ? `Tổ hợp ${selectedCombos[0]}`
        : `${selectedCombos.length} tổ hợp`;

  const scoreBtnLabel =
    scoreBracket === "all"
      ? "Mức điểm"
      : SCORE_BRACKETS.find((b) => b.key === scoreBracket)?.label || "Mức điểm";

  const activeChips: Array<{ id: string; label: string; onRemove: () => void }> = [
    ...(query.trim() ? [{ id: "q", label: `“${query.trim()}”`, onRemove: () => setQuery("") }] : []),
    ...selectedGroups.map((gId) => ({
      id: `g-${gId}`,
      label: groupFacets.find((g) => g.id === gId)?.name || gId,
      onRemove: () => setSelectedGroups((prev) => prev.filter((x) => x !== gId)),
    })),
    ...selectedMethods.map((m) => ({
      id: `mt-${m}`,
      label: m,
      onRemove: () => setSelectedMethods((prev) => prev.filter((x) => x !== m)),
    })),
    ...selectedCombos.map((c) => ({
      id: `cb-${c}`,
      label: `Tổ hợp ${c}`,
      onRemove: () => setSelectedCombos((prev) => prev.filter((x) => x !== c)),
    })),
    ...(selectedTraining
      ? [{ id: "tr", label: selectedTraining, onRemove: () => setSelectedTraining("") }]
      : []),
    ...(selectedTuition
      ? [{ id: "tu", label: TUITION_RANGES[selectedTuition].label, onRemove: () => setSelectedTuition("") }]
      : []),
    ...(scoreBracket !== "all"
      ? [
          {
            id: "sc",
            label: SCORE_BRACKETS.find((b) => b.key === scoreBracket)?.label || "",
            onRemove: () => setScoreBracket("all"),
          },
        ]
      : []),
  ];

  const pillCls = (active: boolean) =>
    cn(
      "inline-flex max-w-[220px] cursor-pointer items-center gap-1.5 rounded-full border-2 border-[#041E42] px-3.5 py-2 text-xs font-extrabold shadow-[2.5px_2.5px_0_#041E42] transition-all hover:-translate-y-0.5 active:translate-x-[1px] active:translate-y-[1px] active:shadow-none sm:text-sm",
      active ? "bg-[#FCEB92] text-[#041E42]" : "bg-white text-[#041E42] hover:bg-[#FCEB92]",
    );

  return (
    <div className="space-y-4">
      {/* ======================================================== */}
      {/* THANH TÌM KIẾM & BỘ LỌC CHUẨN POSTER ALTAVAL */}
      {/* ======================================================== */}
      <div
        ref={dropdownRef}
        className="relative z-20 rounded-[24px] border-[2.5px] border-[#041E42] bg-[#6AB7EC] p-4 text-white shadow-[5px_5px_0_#041E42] sm:p-5"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            setActiveDropdown(null);
          }}
          role="search"
          className="relative flex items-center rounded-2xl border-2 border-[#041E42] bg-white p-1.5 pl-3.5 shadow-[4px_4px_0_#041E42] transition-all focus-within:ring-4 focus-within:ring-[#FCEB92]/60 sm:pl-4"
        >
          <LuSearch className="size-4.5 shrink-0 text-[#041E42]" aria-hidden />
          <label htmlFor={searchInputId} className="sr-only">
            Tìm kiếm ngành đào tạo, mã xét tuyển hoặc tổ hợp môn
          </label>
          <input
            id={searchInputId}
            type="text"
            autoComplete="off"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Tên ngành, mã xét tuyển hoặc tổ hợp môn (VD: Khoa học máy tính, 7480201, A00)…"
            className="min-w-0 flex-1 bg-transparent px-3 py-1 text-sm font-bold text-[#041E42] placeholder:font-medium placeholder:text-slate-400 focus:outline-none sm:text-base"
          />
          {query ? (
            <button
              type="button"
              onClick={() => setQuery("")}
              aria-label="Xoá từ khoá"
              className="mr-1.5 cursor-pointer rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-[#E8F4FF] hover:text-[#041E42]"
            >
              <LuX className="size-4" />
            </button>
          ) : null}
          <button
            type="submit"
            className="shrink-0 cursor-pointer rounded-xl border-2 border-[#041E42] bg-[#FCEB92] px-4 py-2 font-display text-xs font-black tracking-wider text-[#041E42] uppercase shadow-[2px_2px_0_#041E42] transition-all hover:bg-[#041E42] hover:text-[#FCEB92] sm:px-5 sm:text-sm"
          >
            Tìm ngành
          </button>
        </form>

        {/* Hàng nút lọc gọn bên dưới thanh tìm kiếm */}
        <div className="relative mt-3 flex flex-wrap items-center gap-2">
          {/* 1. Nhóm ngành */}
          {groupFacets.length > 1 ? (
            <div className="static md:relative">
              <button
                type="button"
                onClick={() => setActiveDropdown((prev) => (prev === "group" ? null : "group"))}
                className={pillCls(selectedGroups.length > 0)}
              >
                <LuLayers className="size-3.5 shrink-0" aria-hidden />
                <span className="truncate">{groupBtnLabel}</span>
                <LuChevronDown
                  className={cn("size-3.5 shrink-0 transition-transform", activeDropdown === "group" && "rotate-180")}
                />
              </button>

              {activeDropdown === "group" ? (
                <div className="absolute top-full left-0 z-50 mt-2.5 w-72 max-w-[calc(100vw-2rem)] rounded-2xl border-2 border-[#041E42] bg-white p-2 text-[#041E42] shadow-[5px_5px_0_#041E42]">
                  <p className="px-3 py-1.5 text-[11px] font-black tracking-wider text-[#041E42] uppercase">
                    ✦ Nhóm ngành đào tạo
                  </p>
                  <div className="max-h-72 space-y-1 overflow-y-auto">
                    {groupFacets.map((group) => {
                      const active = selectedGroups.includes(group.id);
                      const dotClass = TONE_DOT[group.tone] || "bg-[#0F766E]";
                      return (
                        <button
                          key={group.id}
                          type="button"
                          onClick={() => toggleGroup(group.id)}
                          className={cn(
                            "flex w-full cursor-pointer items-center justify-between gap-2 rounded-xl px-3 py-2 text-left text-xs font-semibold transition-colors sm:text-sm",
                            active
                              ? "bg-[#FCEB92] font-black text-[#041E42]"
                              : "text-[#041E42] hover:bg-[#E8F4FF] hover:text-[#041E42]",
                          )}
                        >
                          <span className="flex min-w-0 items-center gap-2">
                            <span className={cn("size-2 shrink-0 rounded-full", dotClass)} aria-hidden />
                            <GroupGlyph group={{ icon: group.icon }} className="size-4 shrink-0 text-[#0A3D82]" />
                            <span className="truncate">{group.name}</span>
                          </span>
                          <span className="flex shrink-0 items-center gap-1.5">
                            <span className="text-xs font-bold text-slate-500 tabular-nums">{group.count}</span>
                            {active ? <LuCheck className="size-4 text-slate-950" /> : null}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              ) : null}
            </div>
          ) : null}

          {/* 2. Phương thức xét tuyển */}
          {methodFacets.length > 0 ? (
            <div className="static md:relative">
              <button
                type="button"
                onClick={() => setActiveDropdown((prev) => (prev === "method" ? null : "method"))}
                className={pillCls(selectedMethods.length > 0)}
              >
                <LuCalendarCheck className="size-3.5 shrink-0" aria-hidden />
                <span className="truncate">{methodBtnLabel}</span>
                <LuChevronDown
                  className={cn("size-3.5 shrink-0 transition-transform", activeDropdown === "method" && "rotate-180")}
                />
              </button>

              {activeDropdown === "method" ? (
                <div className="absolute top-full left-0 z-50 mt-2.5 w-72 max-w-[calc(100vw-2rem)] rounded-2xl border-2 border-[#041E42] bg-white p-2 text-[#041E42] shadow-[5px_5px_0_#041E42]">
                  <p className="px-3 py-1.5 text-[11px] font-black tracking-wider text-[#041E42] uppercase">
                    ✦ Phương thức xét tuyển
                  </p>
                  <div className="max-h-64 space-y-1 overflow-y-auto">
                    {methodFacets.map((method) => {
                      const active = selectedMethods.includes(method.name);
                      return (
                        <button
                          key={method.name}
                          type="button"
                          onClick={() => toggleMethod(method.name)}
                          className={cn(
                            "flex w-full cursor-pointer items-center justify-between gap-2 rounded-xl px-3 py-2 text-left text-xs font-semibold transition-colors sm:text-sm",
                            active
                              ? "bg-[#FCEB92] font-black text-[#041E42]"
                              : "text-[#041E42] hover:bg-[#E8F4FF] hover:text-[#041E42]",
                          )}
                        >
                          <span className="leading-snug">{method.name}</span>
                          <span className="flex shrink-0 items-center gap-1.5">
                            <span className="text-xs font-bold text-slate-500 tabular-nums">{method.count}</span>
                            {active ? <LuCheck className="size-4 text-slate-950" /> : null}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              ) : null}
            </div>
          ) : null}

          {/* 3. Tổ hợp môn */}
          {comboFacets.length > 0 ? (
            <div className="static md:relative">
              <button
                type="button"
                onClick={() => setActiveDropdown((prev) => (prev === "combo" ? null : "combo"))}
                className={pillCls(selectedCombos.length > 0)}
              >
                <LuBookOpen className="size-3.5 shrink-0" aria-hidden />
                <span className="truncate">{comboBtnLabel}</span>
                <LuChevronDown
                  className={cn("size-3.5 shrink-0 transition-transform", activeDropdown === "combo" && "rotate-180")}
                />
              </button>

              {activeDropdown === "combo" ? (
                <div className="absolute top-full left-0 z-50 mt-2.5 w-80 max-w-[calc(100vw-2rem)] rounded-2xl border-2 border-[#041E42] bg-white p-3.5 text-[#041E42] shadow-[5px_5px_0_#041E42] sm:w-[340px]">
                  <p className="px-1.5 pb-2 text-xs font-black tracking-wider text-primary-700 uppercase">
                    ✦ Tổ hợp môn xét tuyển
                  </p>
                  <div className="flex max-h-64 flex-wrap gap-2 overflow-y-auto p-0.5">
                    {comboFacets.map((cb) => {
                      const active = selectedCombos.includes(cb.code);
                      return (
                        <button
                          key={cb.code}
                          type="button"
                          onClick={() => toggleCombo(cb.code)}
                          className={cn(
                            "inline-flex cursor-pointer items-center gap-1.5 rounded-xl border px-3.5 py-2 text-sm font-bold transition-colors",
                            active
                              ? "border-[#041E42] bg-[#FCEB92] text-[#041E42]"
                              : "border-[#041E42]/30 bg-white text-[#041E42] hover:border-[#041E42] hover:bg-[#E8F4FF]",
                          )}
                        >
                          <span className="font-mono">{cb.code}</span>
                          <span className="text-xs font-semibold text-slate-500 tabular-nums">({cb.count})</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              ) : null}
            </div>
          ) : null}

          {/* 4. Mức điểm chuẩn */}
          {hasAnyCutoff ? (
            <div className="static md:relative">
              <button
                type="button"
                onClick={() => setActiveDropdown((prev) => (prev === "score" ? null : "score"))}
                className={pillCls(scoreBracket !== "all")}
              >
                <LuTrendingUp className="size-3.5 shrink-0" aria-hidden />
                <span className="truncate">{scoreBtnLabel}</span>
                <LuChevronDown
                  className={cn("size-3.5 shrink-0 transition-transform", activeDropdown === "score" && "rotate-180")}
                />
              </button>

              {activeDropdown === "score" ? (
                <div className="absolute top-full left-0 z-50 mt-2.5 w-56 rounded-2xl border-2 border-[#041E42] bg-white p-2 text-[#041E42] shadow-[5px_5px_0_#041E42]">
                  <p className="px-3 py-1.5 text-[11px] font-black tracking-wider text-[#041E42] uppercase">
                    ✦ Điểm chuẩn THPT
                  </p>
                  {SCORE_BRACKETS.map((b) => {
                    const active = scoreBracket === b.key;
                    return (
                      <button
                        key={b.key}
                        type="button"
                        onClick={() => {
                          setScoreBracket(active ? "all" : b.key);
                          setActiveDropdown(null);
                        }}
                        className={cn(
                          "flex w-full cursor-pointer items-center justify-between rounded-xl px-3 py-2 text-left text-xs font-semibold transition-colors sm:text-sm",
                          active
                            ? "bg-[#FCEB92] font-black text-[#041E42]"
                            : "text-[#041E42] hover:bg-[#E8F4FF] hover:text-[#041E42]",
                        )}
                      >
                        <span>{b.label}</span>
                        {active ? <LuCheck className="size-4 text-slate-950" /> : null}
                      </button>
                    );
                  })}
                </div>
              ) : null}
            </div>
          ) : null}

          {/* 5. Học phí */}
          {hasAnyTuition ? (
            <div className="static md:relative">
              <button
                type="button"
                onClick={() => setActiveDropdown((prev) => (prev === "tuition" ? null : "tuition"))}
                className={pillCls(Boolean(selectedTuition))}
              >
                <LuCoins className="size-3.5 shrink-0" aria-hidden />
                <span className="truncate">
                  {selectedTuition ? TUITION_RANGES[selectedTuition].label : "Học phí"}
                </span>
                <LuChevronDown
                  className={cn("size-3.5 shrink-0 transition-transform", activeDropdown === "tuition" && "rotate-180")}
                />
              </button>

              {activeDropdown === "tuition" ? (
                <div className="absolute top-full left-0 z-50 mt-2.5 w-56 rounded-2xl border-2 border-[#041E42] bg-white p-2 text-[#041E42] shadow-[5px_5px_0_#041E42]">
                  <p className="px-3 py-1.5 text-[11px] font-black tracking-wider text-[#041E42] uppercase">
                    ✦ Mức học phí / năm
                  </p>
                  {(Object.keys(TUITION_RANGES) as TuitionRange[]).map((range) => {
                    const active = selectedTuition === range;
                    return (
                      <button
                        key={range}
                        type="button"
                        onClick={() => {
                          setSelectedTuition(active ? "" : range);
                          setActiveDropdown(null);
                        }}
                        className={cn(
                          "flex w-full cursor-pointer items-center justify-between rounded-xl px-3 py-2 text-left text-xs font-semibold transition-colors sm:text-sm",
                          active
                            ? "bg-[#FCEB92] font-black text-[#041E42]"
                            : "text-[#041E42] hover:bg-[#E8F4FF] hover:text-[#041E42]",
                        )}
                      >
                        <span>{TUITION_RANGES[range].label}</span>
                        {active ? <LuCheck className="size-4 text-slate-950" /> : null}
                      </button>
                    );
                  })}
                </div>
              ) : null}
            </div>
          ) : null}

          {/* 6. Hệ đào tạo */}
          {trainingFacets.length > 1 ? (
            <div className="static md:relative">
              <button
                type="button"
                onClick={() => setActiveDropdown((prev) => (prev === "training" ? null : "training"))}
                className={pillCls(Boolean(selectedTraining))}
              >
                <LuGraduationCap className="size-3.5 shrink-0" aria-hidden />
                <span className="truncate">{selectedTraining || "Hệ đào tạo"}</span>
                <LuChevronDown
                  className={cn("size-3.5 shrink-0 transition-transform", activeDropdown === "training" && "rotate-180")}
                />
              </button>

              {activeDropdown === "training" ? (
                <div className="absolute top-full left-0 z-50 mt-2.5 w-60 rounded-2xl border-2 border-[#041E42] bg-white p-2 text-[#041E42] shadow-[5px_5px_0_#041E42]">
                  <p className="px-3 py-1.5 text-[11px] font-black tracking-wider text-[#041E42] uppercase">
                    ✦ Hệ đào tạo
                  </p>
                  {trainingFacets.map((item) => {
                    const active = selectedTraining === item.label;
                    return (
                      <button
                        key={item.label}
                        type="button"
                        onClick={() => {
                          setSelectedTraining(active ? "" : item.label);
                          setActiveDropdown(null);
                        }}
                        className={cn(
                          "flex w-full cursor-pointer items-center justify-between rounded-xl px-3 py-2 text-left text-xs font-semibold transition-colors sm:text-sm",
                          active
                            ? "bg-[#FCEB92] font-black text-[#041E42]"
                            : "text-[#041E42] hover:bg-[#E8F4FF] hover:text-[#041E42]",
                        )}
                      >
                        <span className="truncate">{item.label}</span>
                        <span className="ml-2 shrink-0 text-xs text-slate-500 tabular-nums">{item.count}</span>
                      </button>
                    );
                  })}
                </div>
              ) : null}
            </div>
          ) : null}

          {/* 7. Sắp xếp */}
          <div className="static md:relative">
            <button
              type="button"
              onClick={() => setActiveDropdown((prev) => (prev === "sort" ? null : "sort"))}
              className={pillCls(sortBy !== "cutoff-desc")}
            >
              <LuArrowUpDown className="size-3.5 shrink-0" aria-hidden />
              <span className="truncate">{SORT_LABELS[sortBy]}</span>
              <LuChevronDown
                className={cn("size-3.5 shrink-0 transition-transform", activeDropdown === "sort" && "rotate-180")}
              />
            </button>

            {activeDropdown === "sort" ? (
              <div className="absolute top-full left-0 z-50 mt-2.5 w-56 rounded-2xl border-2 border-[#041E42] bg-white p-2 text-[#041E42] shadow-[5px_5px_0_#041E42] md:right-0 md:left-auto">
                <p className="px-3 py-1.5 text-[11px] font-black tracking-wider text-[#041E42] uppercase">
                  ✦ Sắp xếp kết quả
                </p>
                {(Object.keys(SORT_LABELS) as SortKey[]).map((key) => {
                  const active = sortBy === key;
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => {
                        setSortBy(key);
                        setActiveDropdown(null);
                      }}
                      className={cn(
                        "flex w-full cursor-pointer items-center justify-between rounded-xl px-3 py-2 text-left text-xs font-semibold transition-colors sm:text-sm",
                        active
                          ? "bg-[#FCEB92] font-black text-[#041E42]"
                          : "text-[#041E42] hover:bg-[#E8F4FF] hover:text-[#041E42]",
                      )}
                    >
                      <span>{SORT_LABELS[key]}</span>
                      {active ? <LuCheck className="size-4 text-slate-950" /> : null}
                    </button>
                  );
                })}
              </div>
            ) : null}
          </div>

          {hasAnyFilter ? (
            <button
              type="button"
              onClick={clearAllFilters}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border-2 border-[#041E42] bg-[#041E42] px-3.5 py-2 text-xs font-extrabold text-[#FCEB92] shadow-[2px_2px_0_#FFFFFF] transition-colors hover:bg-white hover:text-[#041E42] sm:text-sm"
            >
              <LuRotateCcw className="size-3.5" aria-hidden />
              <span>Xoá lọc</span>
            </button>
          ) : null}
        </div>
      </div>

      {/* Thanh tóm tắt kết quả + chip lọc đang áp dụng */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs font-semibold text-slate-600">
          Hiển thị <strong className="text-[#061B42]">{filteredPrograms.length}</strong> /{" "}
          <strong className="text-[#061B42]">{programs.length}</strong> chương trình đào tạo
        </p>

        {activeChips.length > 0 ? (
          <div className="flex flex-wrap items-center gap-1.5">
            {activeChips.map((chip) => (
              <button
                key={chip.id}
                type="button"
                onClick={chip.onRemove}
                className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-[#061B42] bg-white px-2.5 py-0.5 text-xs font-bold text-[#061B42] transition-colors hover:bg-[#F3F8FF]"
              >
                <span>{chip.label}</span>
                <LuX className="size-3" aria-hidden />
              </button>
            ))}
          </div>
        ) : null}
      </div>

      {/* ======================================================== */}
      {/* LƯỚI THẺ CHƯƠNG TRÌNH ĐÀO TẠO TOÀN CHIỀU RỘNG */}
      {/* ======================================================== */}
      {filteredPrograms.length === 0 ? (
        <div className="rounded-[24px] border-2 border-[#041E42] bg-white p-12 text-center shadow-[4px_4px_0_#041E42]">
          <LuGraduationCap className="mx-auto size-12 text-[#6AB7EC]" />
          <h3 className="mt-3 font-display text-xl font-black text-[#041E42] uppercase">
            Không tìm thấy ngành đào tạo phù hợp
          </h3>
          <p className="mt-1 text-sm font-medium text-[#354B6B]">
            Thử bỏ bớt điều kiện lọc hoặc đổi từ khóa tìm kiếm để xem thêm chương trình của trường.
          </p>
          <button
            type="button"
            onClick={clearAllFilters}
            className="mt-4 inline-flex cursor-pointer items-center justify-center rounded-full border-2 border-[#041E42] bg-[#FCEB92] px-5 py-2.5 font-display text-sm font-black tracking-wider text-[#041E42] uppercase shadow-[3px_3px_0_#041E42] transition hover:bg-[#6AB7EC] hover:text-white"
          >
            Đặt lại bộ lọc
          </button>
        </div>
      ) : (
        <div className={cn("grid gap-4", filteredPrograms.length > 1 ? "grid-cols-1 lg:grid-cols-2" : "max-w-3xl grid-cols-1")}>
          {filteredPrograms.map(({ program, major }) => {
            const sortedCutoffs = [...(program.cutoffs || [])]
              .filter((c) => !c.estimated && c.score > 0)
              .sort((a, b) => b.year - a.year);
            const latest = sortedCutoffs[0];
            const previous = sortedCutoffs[1];

            return (
              <article
                key={program.id}
                className="group flex h-full flex-col rounded-[22px] border-2 border-[#041E42] bg-white p-5 shadow-[4px_4px_0_#041E42] transition-all hover:-translate-y-0.5 hover:shadow-[5px_5px_0_#041E42]"
              >
                {/* 1. Đầu thẻ cố định 2 cột: Trái (Mã, Hệ, Tên, Ngành) | Phải (Khung Điểm chuẩn) */}
                <div className="flex items-start justify-between gap-4">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-full border-[1.5px] border-[#041E42] bg-[#FCEB92] px-2.5 py-0.5 font-mono text-xs font-black tracking-wide text-[#041E42] tabular-nums">
                        {program.admissionCode ? `Mã ${program.admissionCode}` : "Mã đang cập nhật"}
                      </span>
                      <span className="rounded-full border-[1.5px] border-[#041E42] bg-[#E8F4FF] px-2.5 py-0.5 text-xs font-extrabold text-[#041E42]">
                        {program.trainingType || "Chương trình chuẩn"}
                      </span>
                    </div>

                    <h3 className="mt-2.5 text-lg leading-snug font-extrabold tracking-tight text-[#041E42] transition-colors group-hover:text-[#4898D6]">
                      <Link href={`/chuong-trinh/${program.slug}`}>{program.name}</Link>
                    </h3>

                    {major.name ? (
                      <p className="mt-1 truncate text-xs font-semibold text-[#354B6B]">
                        Ngành:{" "}
                        <Link
                          href={`/nganh/${major.slug}`}
                          className="font-bold text-[#041E42] hover:text-[#4898D6] hover:underline"
                        >
                          {major.name}
                        </Link>
                      </p>
                    ) : null}
                  </div>

                  <div className="shrink-0 rounded-2xl border-2 border-[#041E42] bg-[#F3F8FF] px-3 py-2 text-right shadow-[2px_2px_0_#041E42]">
                    <span className="block font-display text-[10.5px] font-black tracking-wider whitespace-nowrap text-[#354B6B] uppercase">
                      Điểm chuẩn {latest?.year ?? ""}
                    </span>
                    <p className="mt-0.5 font-display text-2xl leading-none font-black text-[#041E42] tabular-nums">
                      {latest ? formatScore(latest.score) : "Chưa có"}
                    </p>
                    {previous ? (
                      <p className="mt-1 text-[11px] whitespace-nowrap font-semibold text-[#354B6B] tabular-nums">
                        {previous.year}: <span className="font-extrabold text-[#041E42]">{formatScore(previous.score)}</span>
                      </p>
                    ) : null}
                  </div>
                </div>

                {/* 2. Khối thông số & chân thẻ căn thẳng đáy */}
                <div className="mt-auto pt-4">
                  <div className="grid gap-2.5 rounded-xl border-[1.5px] border-[#041E42]/20 bg-[#F3F8FF] p-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
                    <div className="flex flex-wrap items-center gap-1.5 text-xs">
                      <span className="font-extrabold text-[#041E42]">Tổ hợp môn:</span>
                      {program.combos && program.combos.length > 0 ? (
                        program.combos.map((cb) => (
                          <span
                            key={cb}
                            className="rounded-md border-[1.5px] border-[#041E42] bg-white px-2 py-0.5 font-mono font-extrabold text-[#041E42]"
                          >
                            {cb}
                          </span>
                        ))
                      ) : (
                        <span className="font-semibold text-[#354B6B]">Xét học bạ / theo đề án</span>
                      )}
                    </div>

                    <div className="text-xs sm:border-l sm:border-[#041E42]/15 sm:pl-3">
                      <span className="font-semibold text-[#354B6B]">Học phí TB: </span>
                      <span className="font-extrabold text-[#041E42] tabular-nums">
                        {formatTuition(program.tuitionAvg)}
                      </span>
                    </div>
                  </div>

                  <div className="mt-4 flex items-center justify-between gap-3 border-t-2 border-[#041E42]/10 pt-3">
                    <div className="text-xs font-bold text-[#354B6B]">
                      {program.durationYears ? `Thời gian đào tạo: ${program.durationYears} năm` : "Bằng cử nhân / kỹ sư"}
                    </div>
                    <Link
                      href={`/chuong-trinh/${program.slug}`}
                      className="inline-flex items-center gap-1.5 rounded-full border-2 border-[#041E42] bg-[#FCEB92] px-4 py-1.5 font-display text-xs font-black tracking-wider text-[#041E42] uppercase shadow-[2.5px_2.5px_0_#041E42] transition-all hover:-translate-x-px hover:-translate-y-px hover:bg-[#6AB7EC] hover:text-white hover:shadow-[3.5px_3.5px_0_#041E42]"
                    >
                      <span>Xem chi tiết</span>
                      <LuArrowRight className="size-3.5" />
                    </Link>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
