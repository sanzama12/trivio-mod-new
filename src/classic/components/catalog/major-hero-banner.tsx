"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState, useTransition } from "react";
import {
  LuBookOpen,
  LuCheck,
  LuChevronDown,
  LuCoins,
  LuGraduationCap,
  LuLayers,
  LuMapPin,
  LuPlus,
  LuRotateCcw,
  LuScale,
  LuSearch,
  LuX,
} from "@/components/ui/icons";
import type { Combo, Major, MajorGroup, Region, SchoolType, Subject } from "@/domain/types";
import {
  REGION_LABELS,
  SCHOOL_TYPE_LABELS,
  TUITION_RANGES,
  serializeProgramFilters,
  type ProgramFilters,
  type TuitionRange,
} from "@/services/program.filters";
import { resolveMajorEnglishName, scoreMajorSearchMatch } from "@/lib/major-compare-utils";
import { MAX_MAJOR_COMPARE, useTrovio } from "@/stores/trovio-store";
import { useToast } from "@/components/ui/toast";
import { GroupIcon } from "@/components/ui/group-icon";
import { cn } from "@/lib/cn";

interface MajorHeroBannerProps {
  filters: ProgramFilters;
  groups: MajorGroup[];
  combos: Combo[];
  subjects: Subject[];
  majors?: Major[];
  totalMajors?: number;
}

const REGION_DESCRIPTIONS: Record<Region, string> = {
  bac: "Hà Nội & các tỉnh phía Bắc",
  trung: "Đà Nẵng, Huế & Miền Trung",
  nam: "TP.HCM & các tỉnh phía Nam",
};

const SCHOOL_TYPE_DISPLAY: Record<SchoolType, { label: string; desc: string }> = {
  "cong-lap": { label: "Trường công lập", desc: "Học phí theo khung Nhà nước" },
  "tu-thuc": { label: "Trường tư thục", desc: "Đa dạng học bổng & chương trình" },
  "quoc-te": { label: "Trường quốc tế", desc: "Liên kết & chuẩn đào tạo quốc tế" },
};

const TUITION_DISPLAY: Record<TuitionRange, string> = {
  "duoi-15": "Dưới 15 triệu đồng / năm",
  "15-30": "Từ 15 – 30 triệu đồng / năm",
  "30-50": "Từ 30 – 50 triệu đồng / năm",
  "tren-50": "Trên 50 triệu đồng / năm",
};

function PixelStar({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 16 16" className={className} fill="currentColor" aria-hidden="true">
      <rect x="7" y="1" width="2" height="3" />
      <rect x="7" y="12" width="2" height="3" />
      <rect x="1" y="7" width="3" height="2" />
      <rect x="12" y="7" width="3" height="2" />
      <rect x="5" y="4" width="6" height="8" />
      <rect x="4" y="5" width="8" height="6" />
      <rect x="6" y="3" width="4" height="2" />
      <rect x="6" y="11" width="4" height="2" />
      <rect x="3" y="6" width="2" height="4" />
      <rect x="11" y="6" width="2" height="4" />
    </svg>
  );
}

function PixelSparkle({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 10 10" className={className} fill="currentColor" aria-hidden="true">
      <rect x="4" y="1" width="2" height="8" />
      <rect x="1" y="4" width="8" height="2" />
      <rect x="3" y="3" width="4" height="4" />
    </svg>
  );
}

export function MajorHeroBanner({ filters, groups, combos, subjects, majors = [], totalMajors }: MajorHeroBannerProps) {
  const router = useRouter();
  const pathname = usePathname();
  const [pending, startTransition] = useTransition();
  const { inMajorCompare, toggleMajorCompare, hydrated } = useTrovio();
  const toast = useToast();

  const [query, setQuery] = useState(filters.q ?? "");
  const [debouncedQuery, setDebouncedQuery] = useState(filters.q ?? "");
  const [searchFocused, setSearchFocused] = useState(false);
  const [activeDropdown, setActiveDropdown] = useState<"group" | "region" | "type" | "combo" | "tuition" | null>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);

  const subjectMap = useMemo(() => new Map(subjects.map((s) => [s.id, s])), [subjects]);
  const groupMap = useMemo(() => new Map(groups.map((g) => [g.id, g])), [groups]);

  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedQuery(query), 150);
    return () => window.clearTimeout(timer);
  }, [query]);

  const autocompleteMatches = useMemo(() => {
    const trimmed = debouncedQuery.trim();
    if (!trimmed || majors.length === 0) return [];
    return majors
      .map((m) => ({ major: m, score: scoreMajorSearchMatch(m, trimmed) }))
      .filter((x) => x.score > 0)
      .sort((a, b) => b.score - a.score || a.major.name.localeCompare(b.major.name, "vi"))
      .slice(0, 6)
      .map((x) => x.major);
  }, [majors, debouncedQuery]);

  const showAutocomplete = searchFocused && debouncedQuery.trim().length > 0 && autocompleteMatches.length > 0;

  const handleQuickCompare = (major: Major) => {
    const res = toggleMajorCompare(major.id);
    if (res === "added") toast(`Đã thêm ${major.name} vào bảng so sánh ngành`, "success");
    else if (res === "removed") toast(`Đã bỏ ${major.name} khỏi danh sách so sánh`, "info");
    else if (res === "full") toast(`Đã chọn tối đa ${MAX_MAJOR_COMPARE} ngành để so sánh.`, "warning");
  };

  const formatComboSubjects = useCallback(
    (subjectIds: readonly string[], mode: "name" | "short" = "name") =>
      subjectIds
        .map((id) => {
          const s = subjectMap.get(id);
          if (!s) return id;
          return mode === "short" ? s.short : s.name;
        })
        .join(" · "),
    [subjectMap],
  );

  useEffect(() => {
    setQuery(filters.q ?? "");
  }, [filters.q]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setActiveDropdown(null);
        setSearchFocused(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setActiveDropdown(null);
        setSearchFocused(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, []);

  const applyPatch = useCallback(
    (patch: Partial<ProgramFilters>) => {
      const next = { ...filters, ...patch, page: undefined };
      const q = serializeProgramFilters(next);
      startTransition(() => {
        router.push(`${pathname}${q}`, { scroll: false });
      });
    },
    [filters, pathname, router],
  );

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    applyPatch({ q: query.trim() || undefined });
  };

  const handleClearSearch = () => {
    setQuery("");
    applyPatch({ q: undefined });
  };

  const toggleGroup = (groupId: string) => {
    const current = filters.groups ?? [];
    const next = current.includes(groupId) ? current.filter((g) => g !== groupId) : [...current, groupId];
    applyPatch({ groups: next.length ? next : undefined });
  };

  const toggleRegion = (reg: Region) => {
    const current = filters.regions ?? [];
    const next = current.includes(reg) ? current.filter((r) => r !== reg) : [...current, reg];
    applyPatch({ regions: next.length ? next : undefined });
  };

  const toggleType = (t: SchoolType) => {
    const current = filters.types ?? [];
    const next = current.includes(t) ? current.filter((item) => item !== t) : [...current, t];
    applyPatch({ types: next.length ? next : undefined });
  };

  const toggleCombo = (code: string) => {
    const current = filters.combos ?? [];
    const next = current.includes(code) ? current.filter((c) => c !== code) : [...current, code];
    applyPatch({ combos: next.length ? next : undefined });
  };

  const setTuition = (range?: TuitionRange) => {
    applyPatch({ tuition: filters.tuition === range ? undefined : range });
    setActiveDropdown(null);
  };

  const groupLabel =
    (filters.groups?.length ?? 0) === 0
      ? "Nhóm ngành"
      : filters.groups!.length === 1
        ? groups.find((g) => g.id === filters.groups![0])?.name || "1 nhóm ngành"
        : `${filters.groups!.length} nhóm ngành`;

  const regionLabel =
    (filters.regions?.length ?? 0) === 0
      ? "Khu vực"
      : filters.regions!.length === 1
        ? REGION_LABELS[filters.regions![0]]
        : `${filters.regions!.length} khu vực`;

  const typeLabel =
    (filters.types?.length ?? 0) === 0
      ? "Loại trường"
      : filters.types!.length === 1
        ? SCHOOL_TYPE_DISPLAY[filters.types![0]].label
        : `${filters.types!.length} loại trường`;

  const comboLabel = (() => {
    const selected = filters.combos ?? [];
    if (selected.length === 0) return "Tổ hợp xét tuyển";
    if (selected.length === 1) {
      const c = combos.find((item) => item.code === selected[0]);
      return c ? `${c.code} (${formatComboSubjects(c.subjects, "short")})` : selected[0];
    }
    return `${selected.length} tổ hợp (${selected.slice(0, 2).join(", ")}${selected.length > 2 ? "…" : ""})`;
  })();

  const tuitionLabel = filters.tuition ? TUITION_RANGES[filters.tuition].label : "Mức học phí";

  const hasAnyFilter =
    Boolean(filters.q) ||
    Boolean(filters.groups?.length) ||
    Boolean(filters.regions?.length) ||
    Boolean(filters.types?.length) ||
    Boolean(filters.combos?.length) ||
    Boolean(filters.tuition);

  return (
    <section className="relative isolate z-10 mt-2 overflow-visible rounded-[24px] border-2 border-[#CFDFE2] bg-[#073A3B] text-white shadow-[0_6px_0_#CFDFE2]">
      <div className="pointer-events-none absolute inset-0 overflow-hidden rounded-[inherit]">
        <Image
          src="/images/schools/hero-pixel-campus.webp"
          alt="Không gian tra cứu ngành học và định hướng nghề nghiệp Trovio"
          fill
          priority
          sizes="(max-width: 1440px) 100vw, 1440px"
          className="object-cover object-[75%_center] lg:object-[68%_42%] brightness-110 saturate-75 transition-all duration-700"
        />
        <div
          aria-hidden
          className="absolute inset-0 bg-gradient-to-r from-[#073A3B] via-[#073A3B]/92 to-transparent lg:w-[68%]"
        />
        <div
          aria-hidden
          className="absolute inset-0 bg-gradient-to-t from-[#0F4F50]/65 via-transparent to-[#073A3B]/20"
        />
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 opacity-[0.04] bg-[radial-gradient(#ffffff_1px,transparent_1px)] [background-size:12px_12px]"
        />
        <div aria-hidden className="pointer-events-none absolute inset-0 select-none">
          <div className="absolute top-8 right-[33%] hidden lg:block animate-pulse duration-1000">
            <PixelStar className="size-6 text-amber-300 drop-shadow-[0_0_10px_#f59e0b]" />
          </div>
          <div className="absolute top-16 right-[18%] hidden lg:block animate-pulse duration-700 delay-300">
            <PixelStar className="size-5 text-cyan-300 drop-shadow-[0_0_8px_#06b6d4]" />
          </div>
          <div className="absolute top-28 right-[42%] hidden lg:block animate-pulse duration-1000 delay-500">
            <PixelSparkle className="size-4 text-pink-300 drop-shadow-[0_0_8px_#f472b6]" />
          </div>
          <div className="absolute top-36 right-[24%] hidden lg:block animate-pulse duration-1000 delay-700">
            <PixelSparkle className="size-3 text-white drop-shadow-[0_0_6px_#ffffff]" />
          </div>
          <div className="absolute bottom-24 right-[40%] hidden lg:block animate-pulse duration-1000 delay-200">
            <PixelStar className="size-4 text-amber-400 drop-shadow-[0_0_8px_#fbbf24]" />
          </div>
        </div>
      </div>

      <div className="relative z-10 grid grid-cols-1 items-center gap-4 px-5 py-4 sm:px-7 sm:py-5 lg:grid-cols-12 lg:gap-6 lg:px-9 lg:py-5">
        <div className="flex flex-col justify-center lg:col-span-9">
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="font-sans text-2xl font-extrabold leading-tight tracking-tight text-white sm:text-3xl lg:text-[34px]">
              Tìm ngành học{" "}
              <span className="bg-gradient-to-r from-amber-200 via-yellow-100 to-cyan-100 bg-clip-text text-transparent">
                theo định hướng của bạn.
              </span>
            </h1>
            {typeof totalMajors === "number" && (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-white/25 bg-white/15 px-3 py-1 text-xs font-extrabold text-[#D6F5E3] backdrop-blur-xs">
                <LuBookOpen className="size-3.5 text-[#96D962]" aria-hidden />
                {totalMajors} ngành đào tạo
              </span>
            )}
          </div>

          <div className="mt-3" ref={dropdownRef}>
            <div className="relative">
              <form
                onSubmit={(e) => {
                  setSearchFocused(false);
                  handleSearchSubmit(e);
                }}
                role="search"
                className="relative flex items-center rounded-2xl border-2 border-slate-300 bg-white p-1.5 pl-3.5 sm:pl-4 shadow-[4px_4px_0px_#94a3b8] transition-all focus-within:ring-4 focus-within:ring-primary-200/60"
              >
                <LuSearch className="size-4.5 shrink-0 text-slate-600" aria-hidden />
                <input
                  type="text"
                  name="q"
                  value={query}
                  onFocus={() => {
                    setSearchFocused(true);
                    setActiveDropdown(null);
                  }}
                  onChange={(e) => {
                    setQuery(e.target.value);
                    setSearchFocused(true);
                  }}
                  autoComplete="off"
                  placeholder="Nhập tên ngành (Việt/Anh) hoặc mã ngành, VD: Công nghệ thông tin, IT, 7480201, Marketing…"
                  className="min-w-0 flex-1 bg-transparent px-3 py-1 text-sm sm:text-base font-bold text-slate-900 placeholder:font-medium placeholder:text-slate-400 focus:outline-none"
                />

                {query && (
                  <button
                    type="button"
                    onClick={handleClearSearch}
                    aria-label="Xoá từ khoá"
                    className="mr-1.5 cursor-pointer rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-slate-200 hover:text-slate-800"
                  >
                    <LuX className="size-4" />
                  </button>
                )}

                <button
                  type="submit"
                  disabled={pending}
                  className="shrink-0 cursor-pointer rounded-xl border-2 border-amber-300 bg-amber-200 px-4 sm:px-5 py-2 text-xs sm:text-sm font-black tracking-wide text-slate-950 shadow-[2px_2px_0px_#d4a94e] transition-all hover:bg-amber-300 active:translate-x-[1px] active:translate-y-[1px] active:shadow-none"
                >
                  <span className="inline-flex items-center gap-1.5">
                    <PixelStar className="size-3.5 text-slate-950" />
                    <span>{pending ? "Đang lọc…" : "Tìm ngành"}</span>
                  </span>
                </button>
              </form>

              {showAutocomplete && (
                <div
                  role="listbox"
                  aria-label="Gợi ý ngành đào tạo"
                  className="absolute top-full right-0 left-0 z-50 mt-2 overflow-hidden rounded-2xl border-2 border-[#CFDFE2] bg-white text-slate-800 shadow-[0_20px_48px_rgba(7,58,59,0.22)]"
                >
                  <div className="flex items-center justify-between border-b border-slate-100 bg-[#F8FBFC] px-4 py-2 text-[11px] font-bold text-slate-500">
                    <span>Gợi ý ngành khớp tên Việt / Anh / mã 7 chữ số</span>
                    <span className="inline-flex items-center gap-1 text-[#287E29]">
                      <LuScale className="size-3" aria-hidden /> Chọn nhanh để so sánh
                    </span>
                  </div>
                  <ul className="divide-y divide-slate-100">
                    {autocompleteMatches.map((m) => {
                      const group = groupMap.get(m.groupId);
                      const enName = resolveMajorEnglishName(m);
                      const selected = hydrated && inMajorCompare(m.id);
                      return (
                        <li
                          key={m.id}
                          className="flex items-center justify-between gap-3 px-3.5 py-2.5 transition-colors hover:bg-[#F3F9FA]"
                        >
                          <Link
                            href={`/nganh/${m.slug}`}
                            onClick={() => setSearchFocused(false)}
                            className="flex min-w-0 flex-1 items-center gap-3"
                          >
                            {group && <GroupIcon group={group} className="size-9 rounded-lg" />}
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className="truncate text-sm font-extrabold text-[#073A3B]">{m.name}</span>
                                {m.code && (
                                  <span className="rounded border border-[#CFDFE2] bg-[#F3F9FA] px-1.5 py-0.5 font-mono text-[10.5px] font-bold text-[#0F4F50]">
                                    {m.code}
                                  </span>
                                )}
                              </div>
                              <p className="truncate text-[11.5px] text-slate-500">
                                {enName ? `${enName} · ` : ""}
                                {group?.name ?? "Ngành đại học"}
                              </p>
                            </div>
                          </Link>

                          <button
                            type="button"
                            onClick={() => handleQuickCompare(m)}
                            className={cn(
                              "inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-xl border px-2.5 py-1.5 text-xs font-bold transition-colors",
                              selected
                                ? "border-[#41A336] bg-[#E8FAE8] text-[#1D6320]"
                                : "border-[#CFDFE2] bg-white text-[#073A3B] hover:border-[#57D061] hover:bg-[#F7FFF0]",
                            )}
                          >
                            {selected ? (
                              <>
                                <LuCheck className="size-3.5" aria-hidden /> Đã chọn
                              </>
                            ) : (
                              <>
                                <LuPlus className="size-3.5" aria-hidden /> So sánh
                              </>
                            )}
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              )}
            </div>

            {/* 5 nút lọc chuẩn nghiệp vụ tuyển sinh */}
            <div className="relative mt-2.5 flex flex-wrap items-center gap-2">
              {/* 1. Nhóm ngành đào tạo */}
              <div className="static md:relative">
                <button
                  type="button"
                  onClick={() => setActiveDropdown((prev) => (prev === "group" ? null : "group"))}
                  className={cn(
                    "inline-flex cursor-pointer items-center gap-2 rounded-xl px-3.5 py-2 text-xs sm:text-sm font-bold transition-all border-2 border-slate-300 shadow-[3px_3px_0px_#94a3b8] active:translate-x-[1px] active:translate-y-[1px] active:shadow-none",
                    filters.groups?.length
                      ? "bg-amber-100 text-slate-900"
                      : "bg-white/95 text-slate-700 hover:bg-slate-100",
                  )}
                >
                  <LuLayers className="size-3.5 shrink-0" />
                  <span>{groupLabel}</span>
                  <LuChevronDown
                    className={cn(
                      "size-3.5 shrink-0 transition-transform duration-200",
                      activeDropdown === "group" && "rotate-180",
                    )}
                  />
                </button>

                {activeDropdown === "group" && (
                  <div className="absolute top-full left-0 z-50 mt-2.5 w-80 max-w-full md:max-w-none animate-in fade-in zoom-in-95 rounded-2xl border-2 border-[#CFDFE2] bg-white p-2.5 text-slate-800 shadow-[0_18px_42px_rgba(7,58,59,0.2)] duration-150">
                    <div className="flex items-center justify-between border-b border-slate-100 px-2.5 pb-2">
                      <div>
                        <p className="text-xs font-extrabold tracking-wider text-[#073A3B] uppercase">
                          Nhóm ngành đào tạo
                        </p>
                        <p className="text-[11px] text-slate-500">Có thể chọn nhiều nhóm ngành</p>
                      </div>
                      {filters.groups?.length ? (
                        <button
                          type="button"
                          onClick={() => applyPatch({ groups: undefined })}
                          className="cursor-pointer text-[11px] font-bold text-rose-600 hover:underline"
                        >
                          Bỏ chọn
                        </button>
                      ) : null}
                    </div>
                    <div className="mt-1.5 max-h-64 space-y-1 overflow-y-auto pr-1">
                      {groups.map((g) => {
                        const isSelected = filters.groups?.includes(g.id);
                        return (
                          <button
                            key={g.id}
                            type="button"
                            onClick={() => toggleGroup(g.id)}
                            className={cn(
                              "flex w-full cursor-pointer items-center justify-between gap-2 rounded-xl px-3 py-2 text-left text-xs sm:text-sm transition-colors",
                              isSelected
                                ? "bg-[#E8FAE8] font-bold text-[#073A3B]"
                                : "font-medium text-slate-700 hover:bg-[#F3F9FA] hover:text-[#073A3B]",
                            )}
                          >
                            <span>{g.name}</span>
                            {isSelected && <LuCheck className="size-4 shrink-0 text-[#287E29]" />}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>

              {/* 2. Tổ hợp môn xét tuyển */}
              <div className="static md:relative">
                <button
                  type="button"
                  onClick={() => setActiveDropdown((prev) => (prev === "combo" ? null : "combo"))}
                  className={cn(
                    "inline-flex cursor-pointer items-center gap-2 rounded-xl px-3.5 py-2 text-xs sm:text-sm font-bold transition-all border-2 border-slate-300 shadow-[3px_3px_0px_#94a3b8] active:translate-x-[1px] active:translate-y-[1px] active:shadow-none",
                    filters.combos?.length
                      ? "bg-amber-100 text-slate-900"
                      : "bg-white/95 text-slate-700 hover:bg-slate-100",
                  )}
                >
                  <LuBookOpen className="size-3.5 shrink-0" />
                  <span>{comboLabel}</span>
                  <LuChevronDown
                    className={cn(
                      "size-3.5 shrink-0 transition-transform duration-200",
                      activeDropdown === "combo" && "rotate-180",
                    )}
                  />
                </button>

                {activeDropdown === "combo" && (
                  <div className="absolute top-full left-0 z-50 mt-2.5 w-84 max-w-full md:max-w-none animate-in fade-in zoom-in-95 rounded-2xl border-2 border-[#CFDFE2] bg-white p-2.5 text-slate-800 shadow-[0_18px_42px_rgba(7,58,59,0.2)] duration-150">
                    <div className="flex items-center justify-between border-b border-slate-100 px-2.5 pb-2">
                      <div>
                        <p className="text-xs font-extrabold tracking-wider text-[#073A3B] uppercase">
                          Tổ hợp môn xét tuyển
                        </p>
                        <p className="text-[11px] text-slate-500">Ngành có trường xét ít nhất 1 tổ hợp đã chọn</p>
                      </div>
                      {filters.combos?.length ? (
                        <button
                          type="button"
                          onClick={() => applyPatch({ combos: undefined })}
                          className="cursor-pointer text-[11px] font-bold text-rose-600 hover:underline"
                        >
                          Bỏ chọn
                        </button>
                      ) : null}
                    </div>
                    <div className="mt-1.5 max-h-72 space-y-1 overflow-y-auto pr-1">
                      {combos.map((c) => {
                        const isSelected = filters.combos?.includes(c.code);
                        const subjectsText = formatComboSubjects(c.subjects, "name");
                        return (
                          <button
                            key={c.code}
                            type="button"
                            onClick={() => toggleCombo(c.code)}
                            className={cn(
                              "flex w-full cursor-pointer items-center justify-between gap-2.5 rounded-xl px-2.5 py-2 text-left transition-colors",
                              isSelected
                                ? "bg-[#E8FAE8] text-[#073A3B]"
                                : "text-slate-700 hover:bg-[#F3F9FA] hover:text-[#073A3B]",
                            )}
                          >
                            <div className="flex min-w-0 items-center gap-2.5">
                              <span
                                className={cn(
                                  "inline-flex min-w-[46px] shrink-0 items-center justify-center rounded-lg border px-2 py-0.5 font-mono text-xs font-extrabold",
                                  isSelected
                                    ? "border-[#41A336] bg-[#57D061] text-[#073A3B]"
                                    : "border-[#CFDFE2] bg-[#F3F9FA] text-[#073A3B]",
                                )}
                              >
                                {c.code}
                              </span>
                              <span className={cn("truncate text-xs sm:text-[13px]", isSelected ? "font-bold" : "font-medium")}>
                                {subjectsText}
                              </span>
                            </div>
                            {isSelected && <LuCheck className="size-4 shrink-0 text-[#287E29]" />}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>

              {/* 3. Khu vực trường đào tạo */}
              <div className="static md:relative">
                <button
                  type="button"
                  onClick={() => setActiveDropdown((prev) => (prev === "region" ? null : "region"))}
                  className={cn(
                    "inline-flex cursor-pointer items-center gap-2 rounded-xl px-3.5 py-2 text-xs sm:text-sm font-bold transition-all border-2 border-slate-300 shadow-[3px_3px_0px_#94a3b8] active:translate-x-[1px] active:translate-y-[1px] active:shadow-none",
                    filters.regions?.length
                      ? "bg-amber-100 text-slate-900"
                      : "bg-white/95 text-slate-700 hover:bg-slate-100",
                  )}
                >
                  <LuMapPin className="size-3.5 shrink-0" />
                  <span>{regionLabel}</span>
                  <LuChevronDown
                    className={cn(
                      "size-3.5 shrink-0 transition-transform duration-200",
                      activeDropdown === "region" && "rotate-180",
                    )}
                  />
                </button>

                {activeDropdown === "region" && (
                  <div className="absolute top-full left-0 z-50 mt-2.5 w-72 max-w-full md:max-w-none animate-in fade-in zoom-in-95 rounded-2xl border-2 border-[#CFDFE2] bg-white p-2.5 text-slate-800 shadow-[0_18px_42px_rgba(7,58,59,0.2)] duration-150">
                    <div className="border-b border-slate-100 px-2.5 pb-2">
                      <p className="text-xs font-extrabold tracking-wider text-[#073A3B] uppercase">
                        Khu vực trường đào tạo
                      </p>
                      <p className="text-[11px] text-slate-500">Chọn vùng có trường tuyển sinh ngành</p>
                    </div>
                    <div className="mt-1.5 space-y-1">
                      {(Object.keys(REGION_LABELS) as Region[]).map((reg) => {
                        const isSelected = filters.regions?.includes(reg);
                        return (
                          <button
                            key={reg}
                            type="button"
                            onClick={() => toggleRegion(reg)}
                            className={cn(
                              "flex w-full cursor-pointer items-center justify-between gap-2 rounded-xl px-3 py-2 text-left transition-colors",
                              isSelected
                                ? "bg-[#E8FAE8] text-[#073A3B]"
                                : "text-slate-700 hover:bg-[#F3F9FA] hover:text-[#073A3B]",
                            )}
                          >
                            <div>
                              <span className={cn("block text-xs sm:text-sm", isSelected ? "font-bold" : "font-semibold")}>
                                {REGION_LABELS[reg]}
                              </span>
                              <span className="block text-[11px] text-slate-500">{REGION_DESCRIPTIONS[reg]}</span>
                            </div>
                            {isSelected && <LuCheck className="size-4 shrink-0 text-[#287E29]" />}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>

              {/* 4. Loại hình trường đào tạo */}
              <div className="static md:relative">
                <button
                  type="button"
                  onClick={() => setActiveDropdown((prev) => (prev === "type" ? null : "type"))}
                  className={cn(
                    "inline-flex cursor-pointer items-center gap-2 rounded-xl px-3.5 py-2 text-xs sm:text-sm font-bold transition-all border-2 border-slate-300 shadow-[3px_3px_0px_#94a3b8] active:translate-x-[1px] active:translate-y-[1px] active:shadow-none",
                    filters.types?.length
                      ? "bg-amber-100 text-slate-900"
                      : "bg-white/95 text-slate-700 hover:bg-slate-100",
                  )}
                >
                  <LuGraduationCap className="size-3.5 shrink-0" />
                  <span>{typeLabel}</span>
                  <LuChevronDown
                    className={cn(
                      "size-3.5 shrink-0 transition-transform duration-200",
                      activeDropdown === "type" && "rotate-180",
                    )}
                  />
                </button>

                {activeDropdown === "type" && (
                  <div className="absolute top-full left-0 z-50 mt-2.5 w-72 max-w-full md:max-w-none animate-in fade-in zoom-in-95 rounded-2xl border-2 border-[#CFDFE2] bg-white p-2.5 text-slate-800 shadow-[0_18px_42px_rgba(7,58,59,0.2)] duration-150">
                    <div className="border-b border-slate-100 px-2.5 pb-2">
                      <p className="text-xs font-extrabold tracking-wider text-[#073A3B] uppercase">
                        Loại hình trường
                      </p>
                      <p className="text-[11px] text-slate-500">Lọc theo khối trường mở ngành</p>
                    </div>
                    <div className="mt-1.5 space-y-1">
                      {(Object.keys(SCHOOL_TYPE_LABELS) as SchoolType[]).map((t) => {
                        const isSelected = filters.types?.includes(t);
                        const info = SCHOOL_TYPE_DISPLAY[t];
                        return (
                          <button
                            key={t}
                            type="button"
                            onClick={() => toggleType(t)}
                            className={cn(
                              "flex w-full cursor-pointer items-center justify-between gap-2 rounded-xl px-3 py-2 text-left transition-colors",
                              isSelected
                                ? "bg-[#E8FAE8] text-[#073A3B]"
                                : "text-slate-700 hover:bg-[#F3F9FA] hover:text-[#073A3B]",
                            )}
                          >
                            <div>
                              <span className={cn("block text-xs sm:text-sm", isSelected ? "font-bold" : "font-semibold")}>
                                {info.label}
                              </span>
                              <span className="block text-[11px] text-slate-500">{info.desc}</span>
                            </div>
                            {isSelected && <LuCheck className="size-4 shrink-0 text-[#287E29]" />}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>

              {/* 5. Mức học phí / năm */}
              <div className="static md:relative">
                <button
                  type="button"
                  onClick={() => setActiveDropdown((prev) => (prev === "tuition" ? null : "tuition"))}
                  className={cn(
                    "inline-flex cursor-pointer items-center gap-2 rounded-xl px-3.5 py-2 text-xs sm:text-sm font-bold transition-all border-2 border-slate-300 shadow-[3px_3px_0px_#94a3b8] active:translate-x-[1px] active:translate-y-[1px] active:shadow-none",
                    filters.tuition
                      ? "bg-amber-100 text-slate-900"
                      : "bg-white/95 text-slate-700 hover:bg-slate-100",
                  )}
                >
                  <LuCoins className="size-3.5 shrink-0" />
                  <span>{tuitionLabel}</span>
                  <LuChevronDown
                    className={cn(
                      "size-3.5 shrink-0 transition-transform duration-200",
                      activeDropdown === "tuition" && "rotate-180",
                    )}
                  />
                </button>

                {activeDropdown === "tuition" && (
                  <div className="absolute top-full left-0 z-50 mt-2.5 w-72 max-w-full md:right-0 md:left-auto md:max-w-none animate-in fade-in zoom-in-95 rounded-2xl border-2 border-[#CFDFE2] bg-white p-2.5 text-slate-800 shadow-[0_18px_42px_rgba(7,58,59,0.2)] duration-150">
                    <div className="border-b border-slate-100 px-2.5 pb-2">
                      <p className="text-xs font-extrabold tracking-wider text-[#073A3B] uppercase">
                        Học phí tham khảo / năm
                      </p>
                      <p className="text-[11px] text-slate-500">Tính theo mức công bố của chương trình</p>
                    </div>
                    <div className="mt-1.5 space-y-1">
                      <button
                        type="button"
                        onClick={() => setTuition(undefined)}
                        className={cn(
                          "flex w-full cursor-pointer items-center justify-between rounded-xl px-3 py-2 text-left text-xs sm:text-sm transition-colors",
                          !filters.tuition
                            ? "bg-[#E8FAE8] font-bold text-[#073A3B]"
                            : "font-medium text-slate-700 hover:bg-[#F3F9FA]",
                        )}
                      >
                        <span>Tất cả mức học phí</span>
                        {!filters.tuition && <LuCheck className="size-4 text-[#287E29]" />}
                      </button>
                      {(Object.keys(TUITION_RANGES) as TuitionRange[]).map((r) => {
                        const isSelected = filters.tuition === r;
                        return (
                          <button
                            key={r}
                            type="button"
                            onClick={() => setTuition(r)}
                            className={cn(
                              "flex w-full cursor-pointer items-center justify-between rounded-xl px-3 py-2 text-left text-xs sm:text-sm transition-colors",
                              isSelected
                                ? "bg-[#E8FAE8] font-bold text-[#073A3B]"
                                : "font-medium text-slate-700 hover:bg-[#F3F9FA] hover:text-[#073A3B]",
                            )}
                          >
                            <span>{TUITION_DISPLAY[r]}</span>
                            {isSelected && <LuCheck className="size-4 shrink-0 text-[#287E29]" />}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>

              {/* Nút Đặt lại bộ lọc */}
              {hasAnyFilter && (
                <button
                  type="button"
                  onClick={() => {
                    setQuery("");
                    applyPatch({
                      q: undefined,
                      groups: undefined,
                      regions: undefined,
                      types: undefined,
                      combos: undefined,
                      tuition: undefined,
                    });
                  }}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border-2 border-rose-200 bg-rose-100 px-3.5 py-2 text-xs font-bold text-rose-700 shadow-[3px_3px_0px_#fda4af] transition-colors hover:bg-rose-200 active:translate-x-[1px] active:translate-y-[1px] active:shadow-none"
                >
                  <LuRotateCcw className="size-3" />
                  <span>Đặt lại</span>
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
