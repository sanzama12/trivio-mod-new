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
    const q = debouncedQuery.trim();
    if (!q || schools.length === 0) return [];
    return schools
      .map((s) => ({ school: s, score: scoreSchoolSearchMatch(s, q) }))
      .filter((x) => x.score > 0)
      .sort((a, b) => b.score - a.score || a.school.name.localeCompare(b.school.name, "vi"))
      .slice(0, 7)
      .map((x) => x.school);
  })();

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
    setSuggestOpen(false);
    applyPatch({ q: query.trim() || undefined });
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
    <section className="relative isolate z-10 mt-2 overflow-visible rounded-[26px] border border-[#93CEFF]/40 bg-[linear-gradient(122deg,#061B42_0%,#0C56C4_48%,#1D9BF0_100%)] text-white shadow-[0_20px_48px_-12px_rgba(6,27,66,0.28)]">
      {/* ALTAVAL Modern Alpine Diagonal Slope & Solar Accent */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden rounded-[inherit]">
        <svg viewBox="0 0 1440 280" preserveAspectRatio="none" className="absolute inset-0 h-full w-full">
          <path d="M930 0L1440 0L1440 280L760 280Z" fill="#FFFFFF" fillOpacity="0.1" />
          <path d="M1040 280C1150 185 1270 135 1440 112L1440 280Z" fill="#FFFFFF" fillOpacity="0.12" />
          <line x1="860" y1="0" x2="1420" y2="235" stroke="#FFFFFF" strokeOpacity="0.28" strokeWidth="2" />
          <circle cx="1215" cy="148" r="36" fill="#FFE600" fillOpacity="0.92" />
          <circle cx="1215" cy="148" r="54" stroke="#FFE600" strokeOpacity="0.3" strokeWidth="1.5" fill="none" />
        </svg>
        <div className="absolute -top-20 right-[10%] h-56 w-56 rounded-full bg-[#FFE600]/16 blur-3xl" />
      </div>

      {/* NỘI DUNG CHÍNH */}
      <div className="relative z-10 grid grid-cols-1 items-center gap-4 px-5 py-5 sm:px-7 sm:py-6 lg:grid-cols-12 lg:gap-6 lg:px-9 lg:py-6">
        <div className="flex flex-col justify-center lg:col-span-9">
          <h1 className="font-sans text-2xl font-black leading-tight tracking-[-0.025em] text-white sm:text-3xl lg:text-[34px]">
            Tìm trường{" "}
            <span className="text-[#FFE600]">
              theo tiêu chí của bạn.
            </span>
          </h1>

          {/* SEARCH CONSOLE CONTAINER */}
          <div className="relative mt-3.5" ref={dropdownRef}>
            <form
              onSubmit={handleSearchSubmit}
              role="search"
              className="relative flex items-center rounded-2xl border border-white/90 bg-white p-1.5 pl-3.5 shadow-[0_14px_34px_-8px_rgba(6,27,66,0.3)] transition-all focus-within:ring-4 focus-within:ring-[#FFE600]/35 sm:pl-4"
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
                className="shrink-0 cursor-pointer rounded-xl bg-[#FFE600] px-4 py-2.5 text-xs font-black tracking-wide text-[#061B42] shadow-[0_6px_16px_-4px_rgba(255,214,0,0.55)] ring-1 ring-[#061B42]/10 transition-all hover:bg-[#FFED3D] active:translate-y-px sm:px-5 sm:text-sm"
              >
                <span className="inline-flex items-center gap-1.5">
                  <LuSearch className="size-3.5 text-[#061B42]" aria-hidden />
                  <span>{pending ? "Đang quét…" : "Tìm trường"}</span>
                </span>
              </button>
            </form>

            {/* GỢI Ý TÌM TRƯỜNG THÔNG MINH (MỤC 5 — HỖ TRỢ TÊN, VIẾT TẮT, MÃ TRƯỜNG, KHÔNG DẤU, THÊM SO SÁNH NHANH) */}
            {suggestOpen && debouncedQuery.trim().length >= 1 && (
              <div
                role="listbox"
                aria-label="Gợi ý trường đại học phù hợp"
                className="absolute top-[56px] right-0 left-0 z-50 overflow-hidden rounded-2xl border-2 border-[#CFE0F5] bg-white text-slate-900 shadow-2xl"
              >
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
                            onClick={() => setSuggestOpen(false)}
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
                              </div>
                            </div>
                          </Link>

                          <button
                            type="button"
                            onClick={() => handleQuickCompare(school)}
                            className={cn(
                              "inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-xl border px-2.5 py-1.5 text-xs font-bold transition-colors",
                              active
                                ? "border-[#1280DC] bg-[#E6F2FF] text-[#0A4FA8]"
                                : "border-[#CFE0F5] bg-white text-[#061B42] hover:border-[#1D9BF0] hover:bg-[#F2F8FF]",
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
                    "inline-flex cursor-pointer items-center gap-2 rounded-xl border border-white/25 px-3.5 py-2 text-xs font-bold shadow-xs transition-all sm:text-sm",
                    filters.level
                      ? "bg-[#FFE600] text-[#061B42] border-[#FFE600]"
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
                        !filters.level ? "bg-[#FFE600] text-[#061B42] border-[#FFE600] font-black" : "text-slate-700 hover:bg-primary-50",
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
                              ? "bg-[#FFE600] text-[#061B42] border-[#FFE600] font-black"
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
                    "inline-flex cursor-pointer items-center gap-2 rounded-xl border border-white/25 px-3.5 py-2 text-xs font-bold shadow-xs transition-all sm:text-sm",
                    filters.regions?.length
                      ? "bg-[#FFE600] text-[#061B42] border-[#FFE600]"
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
                              ? "bg-[#FFE600] text-[#061B42] border-[#FFE600] font-black"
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
                    "inline-flex cursor-pointer items-center gap-2 rounded-xl border border-white/25 px-3.5 py-2 text-xs font-bold shadow-xs transition-all sm:text-sm",
                    filters.types?.length
                      ? "bg-[#FFE600] text-[#061B42] border-[#FFE600]"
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
                              ? "bg-[#FFE600] text-[#061B42] border-[#FFE600] font-black"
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
                    "inline-flex cursor-pointer items-center gap-2 rounded-xl border border-white/25 px-3.5 py-2 text-xs font-bold shadow-xs transition-all sm:text-sm",
                    filters.tuition
                      ? "bg-[#FFE600] text-[#061B42] border-[#FFE600]"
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
                        !filters.tuition ? "bg-[#FFE600] text-[#061B42] border-[#FFE600] font-black" : "text-slate-700 hover:bg-primary-50"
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
                              ? "bg-[#FFE600] text-[#061B42] border-[#FFE600] font-black"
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
