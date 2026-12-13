"use client";

import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState, useTransition } from "react";
import {
  LuCheck,
  LuChevronDown,
  LuCoins,
  LuGraduationCap,
  LuMapPin,
  LuPlus,
  LuRotateCcw,
  LuSearch,
  LuX,
} from "@/components/ui/icons";
import Link from "next/link";
import type { Region, School, SchoolType } from "@/domain/types";
import { classifySchoolInstitution, scoreSchoolSearchMatch } from "@/lib/school-compare-utils";
import { DIRECT_SCHOOL_SEARCH_MATCH_THRESHOLD, rankSchoolsForSearch } from "@/lib/school-popularity";
import { trackUsage } from "@/lib/track";
import { SchoolLogo } from "./school-logo";
import { MAX_SCHOOL_COMPARE, useTrovio } from "@/stores/trovio-store";
import { useToast } from "@/components/ui/toast";
import {
  EDUCATION_LEVEL_LABELS,
  REGION_LABELS,
  SCHOOL_TYPE_LABELS,
  TUITION_RANGES,
  serializeProgramFilters,
  type EducationLevel,
  type ProgramFilters,
  type TuitionRange,
} from "@/services/program.filters";
import { cn } from "@/lib/cn";

interface SchoolHeroBannerProps {
  filters: ProgramFilters;
  schools?: School[];
  totalSchools?: number;
}

/** Biểu tượng ngôi sao 8-bit Pixel (Pixel Star) chuẩn RPG hoài cổ */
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

/** Biểu tượng kim cương lấp lánh Pixel 8-bit */
function PixelSparkle({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 10 10" className={className} fill="currentColor" aria-hidden="true">
      <rect x="4" y="1" width="2" height="8" />
      <rect x="1" y="4" width="8" height="2" />
      <rect x="3" y="3" width="4" height="4" />
    </svg>
  );
}

export function SchoolHeroBanner({ filters, schools = [] }: SchoolHeroBannerProps) {
  const router = useRouter();
  const pathname = usePathname();
  const [pending, startTransition] = useTransition();
  const { inSchoolCompare, toggleSchoolCompare, schoolCompare, hydrated } = useTrovio();
  const toast = useToast();

  const [query, setQuery] = useState(filters.q ?? "");
  const [debouncedQuery, setDebouncedQuery] = useState(filters.q ?? "");
  const [suggestOpen, setSuggestOpen] = useState(false);
  const [activeDropdown, setActiveDropdown] = useState<"level" | "region" | "type" | "tuition" | null>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);

  // Debounce 150ms cho gợi ý tìm kiếm trường thông minh (không dấu, theo mã trường/viết tắt/tỉnh thành)
  useEffect(() => {
    const id = window.setTimeout(() => setDebouncedQuery(query), 150);
    return () => window.clearTimeout(id);
  }, [query]);

  const liveSuggestions = (() => {
    if (schools.length === 0) return [];
    return rankSchoolsForSearch(schools, debouncedQuery).slice(0, 7);
  })();
  const hasQuery = debouncedQuery.trim().length >= 1;
  const hasPopularSchools = !hasQuery && liveSuggestions.some((s) => (s.searchCount ?? 0) > 0);

  // Đồng bộ ô tìm kiếm khi URL thay đổi
  useEffect(() => {
    setQuery(filters.q ?? "");
  }, [filters.q]);

  // Đóng dropdown & gợi ý khi click ra ngoài hoặc bấm Escape
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setActiveDropdown(null);
        setSuggestOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setActiveDropdown(null);
        setSuggestOpen(false);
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
    [filters, pathname, router]
  );

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = query.trim();
    if (trimmed) {
      const top = rankSchoolsForSearch(schools, trimmed)[0];
      if (top && scoreSchoolSearchMatch(top, trimmed) >= DIRECT_SCHOOL_SEARCH_MATCH_THRESHOLD) {
        trackUsage("school_view", top.id);
      }
    }
    setSuggestOpen(false);
    applyPatch({ q: trimmed || undefined });
  };

  const handleQuickCompare = (school: School) => {
    const res = toggleSchoolCompare(school.id);
    if (res === "added") toast(`Đã thêm ${school.shortName || school.name} vào so sánh trường (${schoolCompare.length + 1}/${MAX_SCHOOL_COMPARE})`, "success");
    else if (res === "removed") toast(`Đã bỏ ${school.shortName || school.name} khỏi so sánh trường`, "info");
    else toast(`Đã đạt giới hạn tối đa ${MAX_SCHOOL_COMPARE} trường đại học. Bỏ bớt 1 trường để thêm mới.`, "warning");
  };

  const handleClearSearch = () => {
    setQuery("");
    applyPatch({ q: undefined });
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

  const setTuition = (range?: TuitionRange) => {
    applyPatch({ tuition: filters.tuition === range ? undefined : range });
    setActiveDropdown(null);
  };

  const setLevel = (lvl?: EducationLevel) => {
    applyPatch({ level: filters.level === lvl ? undefined : lvl });
    setActiveDropdown(null);
  };

  const levelLabel = filters.level ? EDUCATION_LEVEL_LABELS[filters.level] : "Bậc đào tạo";

  // Nhãn hiển thị trên từng nút filter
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
        ? SCHOOL_TYPE_LABELS[filters.types![0]]
        : `${filters.types!.length} loại trường`;

  const tuitionLabel = filters.tuition ? TUITION_RANGES[filters.tuition].label : "Học phí";

  const hasAnyFilter =
    Boolean(filters.q) ||
    Boolean(filters.level) ||
    Boolean(filters.regions?.length) ||
    Boolean(filters.types?.length) ||
    Boolean(filters.tuition);

  return (
    <section className="relative isolate z-10 mt-2 overflow-visible rounded-[26px] border-[2.5px] border-[#041E42] bg-[#6AB7EC] text-white shadow-[6px_6px_0_#041E42]">
      {/* ALTAVAL Flat Pure-White Diagonal Mountain Slope & Cable Line */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden rounded-[inherit]">
        <svg viewBox="0 0 1440 280" preserveAspectRatio="none" className="absolute inset-0 h-full w-full">
          <path d="M 1040 0 L 1440 0 L 1440 165 C 1290 165 1175 215 1045 280 L 735 280 Z" fill="#FFFFFF" />
          <line x1="680" y1="0" x2="1440" y2="215" stroke="#041E42" strokeWidth="3.5" />
          <line x1="1175" y1="140" x2="1175" y2="162" stroke="#041E42" strokeWidth="3" />
          <rect x="1152" y="162" width="46" height="30" rx="9" fill="#FCEB92" stroke="#041E42" strokeWidth="2.5" />
          <rect x="1158" y="167" width="34" height="14" rx="4" fill="#6AB7EC" stroke="#041E42" strokeWidth="1.5" />
        </svg>
      </div>

      {/* NỘI DUNG CHÍNH */}
      <div className="relative z-10 grid grid-cols-1 items-center gap-4 px-5 py-5 sm:px-7 sm:py-6 lg:grid-cols-12 lg:gap-6 lg:px-9 lg:py-6">
        <div className="flex flex-col justify-center lg:col-span-9">
          <h1 className="font-display text-3xl font-black leading-[0.96] tracking-[-0.02em] text-white uppercase sm:text-5xl">
            <span className="text-[#FCEB92]">Tìm trường</span> đại học &amp; học viện
          </h1>

          {/* SEARCH CONSOLE CONTAINER */}
          <div className="relative mt-3.5" ref={dropdownRef}>
            <form
              onSubmit={handleSearchSubmit}
              role="search"
              className="relative flex items-center rounded-2xl border-2 border-[#041E42] bg-white p-1.5 pl-3.5 shadow-[4px_4px_0_#041E42] transition-all focus-within:ring-4 focus-within:ring-[#FCEB92]/55 sm:pl-4"
            >
              <LuSearch className="size-4.5 shrink-0 text-slate-600" aria-hidden />
              <input
                type="text"
                name="q"
                autoComplete="off"
                value={query}
                onFocus={() => setSuggestOpen(true)}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setSuggestOpen(true);
                }}
                placeholder="Tên trường, tên viết tắt, mã trường hoặc thành phố (VD: Bách khoa, KHA, QSB)…"
                aria-label="Tìm kiếm trường đại học"
                className="min-w-0 flex-1 bg-transparent px-3 py-1 text-sm sm:text-base font-bold text-slate-900 placeholder:font-medium placeholder:text-slate-400 focus:outline-none"
              />

              {query && (
                <button
                  type="button"
                  onClick={handleClearSearch}
                  aria-label="Xoá từ khoá"
                  className="mr-1.5 rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-slate-200 hover:text-slate-800"
                >
                  <LuX className="size-4" />
                </button>
              )}

              {/* Nút bấm hành động */}
              <button
                type="submit"
                disabled={pending}
                className="shrink-0 cursor-pointer rounded-xl border-2 border-[#041E42] bg-[#FCEB92] px-4 py-2 font-display text-sm font-black tracking-wider text-[#041E42] uppercase transition-all hover:bg-[#041E42] hover:text-[#FCEB92] sm:px-5 sm:text-base"
              >
                <span className="inline-flex items-center gap-1.5">
                  <LuSearch className="size-3.5" aria-hidden />
                  <span>{pending ? "Đang quét…" : "Tìm trường"}</span>
                </span>
              </button>
            </form>

            {/* GỢI Ý TÌM TRƯỜNG THÔNG MINH (MỤC 5 — HỖ TRỢ TÊN, VIẾT TẮT, MÃ TRƯỜNG, KHÔNG DẤU, THÊM SO SÁNH NHANH) */}
            {suggestOpen && schools.length > 0 && (
              <div
                role="listbox"
                aria-label="Gợi ý trường đại học phù hợp"
                className="absolute top-[56px] right-0 left-0 z-50 overflow-hidden rounded-2xl border-2 border-[#CFE0F5] bg-white text-slate-900 shadow-2xl"
              >
                {!hasQuery && (
                  <div className="border-b border-slate-100 px-3.5 py-2 text-[11px] font-bold tracking-wide text-slate-500 uppercase">
                    {hasPopularSchools ? "Được tìm kiếm nhiều nhất" : "Khám phá các trường"}
                  </div>
                )}
                {liveSuggestions.length === 0 ? (
                  <div className="px-4 py-4 text-xs font-medium text-slate-500">
                    Không có trường khớp trực tiếp với &ldquo;{debouncedQuery.trim()}&rdquo;. Nhấn <strong>Tìm trường</strong> để lọc trên toàn hệ thống.
                  </div>
                ) : (
                  <ul className="max-h-80 divide-y divide-slate-100 overflow-y-auto">
                    {liveSuggestions.map((school) => {
                      const inst = classifySchoolInstitution(school);
                      const active = hydrated && inSchoolCompare(school.id);
                      return (
                        <li
                          key={school.id}
                          className="flex items-center justify-between gap-3 px-3.5 py-2.5 transition-colors hover:bg-[#F3F8FF]"
                        >
                          <Link
                            href={`/truong/${school.slug}`}
                            onClick={() => {
                              trackUsage("school_view", school.id);
                              setSuggestOpen(false);
                            }}
                            className="flex min-w-0 flex-1 items-center gap-3"
                          >
                            <SchoolLogo school={school} size="sm" />
                            <div className="min-w-0">
                              <p className="truncate text-sm font-bold text-[#061B42]">{school.name}</p>
                              <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px] text-slate-500">
                                <span className="rounded bg-[#E6F2FF] px-1.5 py-0.5 font-mono font-bold text-[#0A4FA8]">
                                  {school.code}
                                </span>
                                {inst.kind !== "truong-dai-hoc" && (
                                  <span className="rounded bg-amber-50 px-1.5 py-0.5 font-bold text-amber-800">
                                    {inst.label}
                                  </span>
                                )}
                                <span>{SCHOOL_TYPE_LABELS[school.type]}</span>
                                <span>·</span>
                                <span>{school.city || REGION_LABELS[school.region]}</span>
                                {(school.searchCount ?? 0) > 0 && (
                                  <>
                                    <span>·</span>
                                    <span>{school.searchCount?.toLocaleString("vi-VN")} lượt tìm</span>
                                  </>
                                )}
                              </div>
                            </div>
                          </Link>

                          <button
                            type="button"
                            onClick={() => handleQuickCompare(school)}
                            className={cn(
                              "inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-xl border px-2.5 py-1.5 text-xs font-bold transition-colors",
                              active
                                ? "border-[#3E8DCA] bg-[#E6F2FF] text-[#0A4FA8]"
                                : "border-[#CFE0F5] bg-white text-[#061B42] hover:border-[#58AAE4] hover:bg-[#F2F8FF]",
                            )}
                          >
                            {active ? <LuCheck className="size-3.5" aria-hidden /> : <LuPlus className="size-3.5" aria-hidden />}
                            <span>{active ? "Đã chọn" : "So sánh"}</span>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            )}

            {/* CÁC NÚT LỌC NHANH */}
            <div className="relative mt-2.5 flex flex-wrap items-center gap-2">
              {/* 0. Filter Bậc đào tạo (Đại học & Học viện / Cao đẳng) */}
              <div className="static md:relative">
                <button
                  type="button"
                  onClick={() => setActiveDropdown((prev) => (prev === "level" ? null : "level"))}
                  className={cn(
                    "inline-flex cursor-pointer items-center gap-2 rounded-xl border-[1.5px] border-[#041E42] px-3.5 py-2 text-xs font-extrabold shadow-[2px_2px_0_#041E42] transition-all sm:text-sm",
                    filters.level
                      ? "bg-[#F9E382] text-[#061B42] border-[#F9E382]"
                      : "bg-white/95 text-[#061B42] hover:bg-white",
                  )}
                >
                  <LuGraduationCap className="size-3.5" />
                  <span>{levelLabel}</span>
                  <LuChevronDown
                    className={cn(
                      "size-3.5 transition-transform duration-200",
                      activeDropdown === "level" && "rotate-180",
                    )}
                  />
                </button>

                {activeDropdown === "level" && (
                  <div className="absolute top-full left-0 z-50 mt-2.5 w-56 max-w-full md:max-w-none animate-in fade-in zoom-in-95 rounded-2xl border border-[#CFE0F5] bg-white p-2 text-slate-800 shadow-[0_20px_48px_rgba(6,27,66,0.2)] duration-150">
                    <p className="px-3 py-1.5 text-[11px] font-black tracking-wider text-primary-700 uppercase">
                      ✦ Bậc đào tạo
                    </p>
                    <button
                      type="button"
                      onClick={() => setLevel(undefined)}
                      className={cn(
                        "flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-xs sm:text-sm font-semibold transition-colors",
                        !filters.level ? "bg-[#F9E382] text-[#061B42] border-[#F9E382] font-black" : "text-slate-700 hover:bg-primary-50",
                      )}
                    >
                      <span>Tất cả (Đại học & Cao đẳng)</span>
                      {!filters.level && <LuCheck className="size-4 shrink-0 text-slate-950" />}
                    </button>
                    {(Object.keys(EDUCATION_LEVEL_LABELS) as EducationLevel[]).map((lvl) => {
                      const isSelected = filters.level === lvl;
                      return (
                        <button
                          key={lvl}
                          type="button"
                          onClick={() => setLevel(lvl)}
                          className={cn(
                            "flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-xs sm:text-sm font-semibold transition-colors",
                            isSelected
                              ? "bg-[#F9E382] text-[#061B42] border-[#F9E382] font-black"
                              : "text-slate-700 hover:bg-primary-50 hover:text-primary-800",
                          )}
                        >
                          <span>{EDUCATION_LEVEL_LABELS[lvl]}</span>
                          {isSelected && <LuCheck className="size-4 shrink-0 text-slate-950" />}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* 1. Filter Khu vực */}
              <div className="static md:relative">
                <button
                  type="button"
                  onClick={() => setActiveDropdown((prev) => (prev === "region" ? null : "region"))}
                  className={cn(
                    "inline-flex cursor-pointer items-center gap-2 rounded-xl border-[1.5px] border-[#041E42] px-3.5 py-2 text-xs font-extrabold shadow-[2px_2px_0_#041E42] transition-all sm:text-sm",
                    filters.regions?.length
                      ? "bg-[#F9E382] text-[#061B42] border-[#F9E382]"
                      : "bg-white/95 text-[#061B42] hover:bg-white"
                  )}
                >
                  <LuMapPin className="size-3.5" />
                  <span>{regionLabel}</span>
                  <LuChevronDown
                    className={cn(
                      "size-3.5 transition-transform duration-200",
                      activeDropdown === "region" && "rotate-180"
                    )}
                  />
                </button>

                {activeDropdown === "region" && (
                  <div className="absolute top-full left-0 z-50 mt-2.5 w-52 max-w-full md:max-w-none animate-in fade-in zoom-in-95 rounded-2xl border border-[#CFE0F5] bg-white p-2 text-slate-800 shadow-[0_20px_48px_rgba(6,27,66,0.2)] duration-150">
                    <p className="px-3 py-1.5 text-[11px] font-black tracking-wider text-primary-700 uppercase">
                      ✦ Khu vực trường
                    </p>
                    {(Object.keys(REGION_LABELS) as Region[]).map((reg) => {
                      const isSelected = filters.regions?.includes(reg);
                      return (
                        <button
                          key={reg}
                          type="button"
                          onClick={() => toggleRegion(reg)}
                          className={cn(
                            "flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-xs sm:text-sm font-semibold transition-colors",
                            isSelected
                              ? "bg-[#F9E382] text-[#061B42] border-[#F9E382] font-black"
                              : "text-slate-700 hover:bg-primary-50 hover:text-primary-800"
                          )}
                        >
                          <span>{REGION_LABELS[reg]}</span>
                          {isSelected && <LuCheck className="size-4 shrink-0 text-slate-950" />}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* 2. Filter Loại trường */}
              <div className="static md:relative">
                <button
                  type="button"
                  onClick={() => setActiveDropdown((prev) => (prev === "type" ? null : "type"))}
                  className={cn(
                    "inline-flex cursor-pointer items-center gap-2 rounded-xl border-[1.5px] border-[#041E42] px-3.5 py-2 text-xs font-extrabold shadow-[2px_2px_0_#041E42] transition-all sm:text-sm",
                    filters.types?.length
                      ? "bg-[#F9E382] text-[#061B42] border-[#F9E382]"
                      : "bg-white/95 text-[#061B42] hover:bg-white"
                  )}
                >
                  <LuGraduationCap className="size-3.5" />
                  <span>{typeLabel}</span>
                  <LuChevronDown
                    className={cn(
                      "size-3.5 transition-transform duration-200",
                      activeDropdown === "type" && "rotate-180"
                    )}
                  />
                </button>

                {activeDropdown === "type" && (
                  <div className="absolute top-full left-0 z-50 mt-2.5 w-52 max-w-full md:max-w-none animate-in fade-in zoom-in-95 rounded-2xl border border-[#CFE0F5] bg-white p-2 text-slate-800 shadow-[0_20px_48px_rgba(6,27,66,0.2)] duration-150">
                    <p className="px-3 py-1.5 text-[11px] font-black tracking-wider text-primary-700 uppercase">
                      ✦ Mô hình đào tạo
                    </p>
                    {(Object.keys(SCHOOL_TYPE_LABELS) as SchoolType[]).map((t) => {
                      const isSelected = filters.types?.includes(t);
                      return (
                        <button
                          key={t}
                          type="button"
                          onClick={() => toggleType(t)}
                          className={cn(
                            "flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-xs sm:text-sm font-semibold transition-colors",
                            isSelected
                              ? "bg-[#F9E382] text-[#061B42] border-[#F9E382] font-black"
                              : "text-slate-700 hover:bg-primary-50 hover:text-primary-800"
                          )}
                        >
                          <span>{SCHOOL_TYPE_LABELS[t]}</span>
                          {isSelected && <LuCheck className="size-4 shrink-0 text-slate-950" />}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* 3. Filter Học phí */}
              <div className="static md:relative">
                <button
                  type="button"
                  onClick={() => setActiveDropdown((prev) => (prev === "tuition" ? null : "tuition"))}
                  className={cn(
                    "inline-flex cursor-pointer items-center gap-2 rounded-xl border-[1.5px] border-[#041E42] px-3.5 py-2 text-xs font-extrabold shadow-[2px_2px_0_#041E42] transition-all sm:text-sm",
                    filters.tuition
                      ? "bg-[#F9E382] text-[#061B42] border-[#F9E382]"
                      : "bg-white/95 text-[#061B42] hover:bg-white"
                  )}
                >
                  <LuCoins className="size-3.5" />
                  <span>{tuitionLabel}</span>
                  <LuChevronDown
                    className={cn(
                      "size-3.5 transition-transform duration-200",
                      activeDropdown === "tuition" && "rotate-180"
                    )}
                  />
                </button>

                {activeDropdown === "tuition" && (
                  <div className="absolute top-full left-0 z-50 mt-2.5 w-56 max-w-full md:right-0 md:left-auto md:max-w-none animate-in fade-in zoom-in-95 rounded-2xl border border-[#CFE0F5] bg-white p-2 text-slate-800 shadow-[0_20px_48px_rgba(6,27,66,0.2)] duration-150">
                    <p className="px-3 py-1.5 text-[11px] font-black tracking-wider text-primary-700 uppercase">
                      ✦ Mức học phí / năm
                    </p>
                    <button
                      type="button"
                      onClick={() => setTuition(undefined)}
                      className={cn(
                        "flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-xs sm:text-sm font-semibold transition-colors",
                        !filters.tuition ? "bg-[#F9E382] text-[#061B42] border-[#F9E382] font-black" : "text-slate-700 hover:bg-primary-50"
                      )}
                    >
                      <span>Tất cả mức học phí</span>
                      {!filters.tuition && <LuCheck className="size-4 text-slate-950" />}
                    </button>
                    {(Object.keys(TUITION_RANGES) as TuitionRange[]).map((r) => {
                      const isSelected = filters.tuition === r;
                      return (
                        <button
                          key={r}
                          type="button"
                          onClick={() => setTuition(r)}
                          className={cn(
                            "flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-xs sm:text-sm font-semibold transition-colors",
                            isSelected
                              ? "bg-[#F9E382] text-[#061B42] border-[#F9E382] font-black"
                              : "text-slate-700 hover:bg-primary-50 hover:text-primary-800"
                          )}
                        >
                          <span>{TUITION_RANGES[r].label}</span>
                          {isSelected && <LuCheck className="size-4 shrink-0 text-slate-950" />}
                        </button>
                      );
                    })}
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
                      level: undefined,
                      regions: undefined,
                      types: undefined,
                      tuition: undefined,
                    });
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl border-2 border-rose-200 bg-rose-100 px-3.5 py-2 text-xs font-bold text-rose-700 shadow-[3px_3px_0px_#fda4af] transition-colors hover:bg-rose-200 active:translate-x-[1px] active:translate-y-[1px] active:shadow-none"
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
