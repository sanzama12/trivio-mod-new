"use client";

import Image from "next/image";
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
import { SchoolLogo } from "@/components/school/school-logo";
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
    <section className="relative isolate z-10 mt-2 overflow-visible rounded-[24px] border-2 border-[#CFDFE2] bg-[#073A3B] text-white shadow-[0_6px_0_#CFDFE2]">
      <div className="pointer-events-none absolute inset-0 overflow-hidden rounded-[inherit]">
        {/* ẢNH MINH HOẠ KHUÔN VIÊN ĐẠI HỌC HOẠT HÌNH PIXEL ART 16-BIT */}
        <Image
          src="/images/schools/hero-pixel-campus.webp"
          alt="Khuôn viên học viện đại học phong cách hoạt hình pixel retro RPG ấm áp, tráng lệ"
          fill
          priority
          sizes="(max-width: 1440px) 100vw, 1440px"
          className="object-cover object-[75%_center] lg:object-[68%_42%] brightness-110 saturate-75 transition-all duration-700"
        />

        {/* LỚP PHỦ GRADIENT CHIẾN THUẬT: Giữ chữ siêu nét bên trái, toả sáng toà lâu đài pixel bên phải */}
        <div
          aria-hidden
          className="absolute inset-0 bg-gradient-to-r from-[#073A3B] via-[#073A3B]/90 to-transparent lg:w-[62%]"
        />
        <div
          aria-hidden
          className="absolute inset-0 bg-gradient-to-t from-[#0F4F50]/65 via-transparent to-[#073A3B]/20"
        />

        {/* HIỆU ỨNG PIXEL GRID SCANLINE RETRO TINH TẾ */}
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 opacity-[0.04] bg-[radial-gradient(#ffffff_1px,transparent_1px)] [background-size:12px_12px]"
        />

        {/* CÁC NGÔI SAO PIXEL 8-BIT (✦) TOẢ SÁNG TRÊN BẦU TRỜI HOẠT HÌNH */}
        <div aria-hidden className="pointer-events-none absolute inset-0 select-none">
          {/* Ngôi sao Pixel Vàng Hoàng Gia 1 */}
          <div className="absolute top-8 right-[33%] hidden lg:block animate-pulse duration-1000">
            <PixelStar className="size-6 text-amber-300 drop-shadow-[0_0_10px_#f59e0b]" />
          </div>
          {/* Ngôi sao Pixel Xanh Ngọc 2 */}
          <div className="absolute top-16 right-[18%] hidden lg:block animate-pulse duration-700 delay-300">
            <PixelStar className="size-5 text-cyan-300 drop-shadow-[0_0_8px_#06b6d4]" />
          </div>
          {/* Ngôi sao Pixel Hồng Anh Đào 3 */}
          <div className="absolute top-28 right-[42%] hidden lg:block animate-pulse duration-1000 delay-500">
            <PixelSparkle className="size-4 text-pink-300 drop-shadow-[0_0_8px_#f472b6]" />
          </div>
          {/* Ngôi sao Pixel Bạc 4 */}
          <div className="absolute top-36 right-[24%] hidden lg:block animate-pulse duration-1000 delay-700">
            <PixelSparkle className="size-3 text-white drop-shadow-[0_0_6px_#ffffff]" />
          </div>
          {/* Ngôi sao Pixel Vàng 5 gần lâu đài */}
          <div className="absolute bottom-24 right-[40%] hidden lg:block animate-pulse duration-1000 delay-200">
            <PixelStar className="size-4 text-amber-400 drop-shadow-[0_0_8px_#fbbf24]" />
          </div>
        </div>

      </div>

      {/* NỘI DUNG CHÍNH: NGẮN GỌN, SÁT Ô TRƯỜNG */}
      <div className="relative z-10 grid grid-cols-1 items-center gap-4 px-5 py-4 sm:px-7 sm:py-5 lg:grid-cols-12 lg:gap-6 lg:px-9 lg:py-5">
        {/* CỘT TRÁI: Heading & Bàn điều khiển tìm kiếm (8 Cột) */}
        <div className="flex flex-col justify-center lg:col-span-8">
          <h1 className="font-sans text-2xl font-extrabold leading-tight tracking-tight text-white sm:text-3xl lg:text-[34px]">
            Tìm trường{" "}
            <span className="bg-gradient-to-r from-amber-200 via-yellow-100 to-cyan-100 bg-clip-text text-transparent">
              theo tiêu chí của bạn.
            </span>
          </h1>

          {/* SEARCH CONSOLE CONTAINER */}
          <div className="relative mt-3" ref={dropdownRef}>
            <form
              onSubmit={handleSearchSubmit}
              role="search"
              className="relative flex items-center rounded-2xl border-2 border-slate-300 bg-white p-1.5 pl-3.5 sm:pl-4 shadow-[4px_4px_0px_#94a3b8] transition-all focus-within:ring-4 focus-within:ring-primary-200/60"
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
                className="shrink-0 rounded-xl border-2 border-amber-300 bg-amber-200 px-4 sm:px-5 py-2 text-xs sm:text-sm font-black tracking-wide text-slate-950 shadow-[2px_2px_0px_#d4a94e] transition-all hover:bg-amber-300 active:translate-x-[1px] active:translate-y-[1px] active:shadow-none"
              >
                <span className="inline-flex items-center gap-1.5">
                  <PixelStar className="size-3.5 text-slate-950" />
                  <span>{pending ? "Đang quét…" : "Tìm trường"}</span>
                </span>
              </button>
            </form>

            {/* GỢI Ý TÌM TRƯỜNG THÔNG MINH (MỤC 5 — HỖ TRỢ TÊN, VIẾT TẮT, MÃ TRƯỜNG, KHÔNG DẤU, THÊM SO SÁNH NHANH) */}
            {suggestOpen && schools.length > 0 && (
              <div
                role="listbox"
                aria-label="Gợi ý trường đại học phù hợp"
                className="absolute top-[56px] right-0 left-0 z-50 overflow-hidden rounded-2xl border-2 border-[#CFDFE2] bg-white text-slate-900 shadow-2xl"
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
                          className="flex items-center justify-between gap-3 px-3.5 py-2.5 transition-colors hover:bg-[#F3F9FA]"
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
                              <p className="truncate text-sm font-bold text-[#073A3B]">{school.name}</p>
                              <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px] text-slate-500">
                                <span className="rounded bg-[#E8FAE8] px-1.5 py-0.5 font-mono font-bold text-[#1D6320]">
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
                                ? "border-[#41A336] bg-[#E8FAE8] text-[#1D6320]"
                                : "border-[#CFDFE2] bg-white text-[#073A3B] hover:border-[#57D061] hover:bg-[#F7FFF0]",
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
                    "inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs sm:text-sm font-bold transition-all border-2 border-slate-300 shadow-[3px_3px_0px_#94a3b8] active:translate-x-[1px] active:translate-y-[1px] active:shadow-none",
                    filters.level
                      ? "bg-amber-100 text-slate-900"
                      : "bg-white/90 text-slate-700 hover:bg-slate-100",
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
                  <div className="absolute top-full left-0 z-50 mt-2.5 w-56 max-w-full md:max-w-none animate-in fade-in zoom-in-95 rounded-2xl border-3 border-slate-300 bg-paper-50 p-2 text-slate-800 shadow-[6px_6px_0px_#cbd5e1] duration-150">
                    <p className="px-3 py-1.5 text-[11px] font-black tracking-wider text-primary-700 uppercase">
                      ✦ Bậc đào tạo
                    </p>
                    <button
                      type="button"
                      onClick={() => setLevel(undefined)}
                      className={cn(
                        "flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-xs sm:text-sm font-semibold transition-colors",
                        !filters.level ? "bg-amber-100 text-slate-900 font-black" : "text-slate-700 hover:bg-primary-50",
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
                              ? "bg-amber-100 text-slate-900 font-black"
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
                    "inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs sm:text-sm font-bold transition-all border-2 border-slate-300 shadow-[3px_3px_0px_#94a3b8] active:translate-x-[1px] active:translate-y-[1px] active:shadow-none",
                    filters.regions?.length
                      ? "bg-amber-100 text-slate-900"
                      : "bg-white/90 text-slate-700 hover:bg-slate-100"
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
                  <div className="absolute top-full left-0 z-50 mt-2.5 w-52 max-w-full md:max-w-none animate-in fade-in zoom-in-95 rounded-2xl border-3 border-slate-300 bg-paper-50 p-2 text-slate-800 shadow-[6px_6px_0px_#cbd5e1] duration-150">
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
                              ? "bg-amber-100 text-slate-900 font-black"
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
                    "inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs sm:text-sm font-bold transition-all border-2 border-slate-300 shadow-[3px_3px_0px_#94a3b8] active:translate-x-[1px] active:translate-y-[1px] active:shadow-none",
                    filters.types?.length
                      ? "bg-amber-100 text-slate-900"
                      : "bg-white/90 text-slate-700 hover:bg-slate-100"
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
                  <div className="absolute top-full left-0 z-50 mt-2.5 w-52 max-w-full md:max-w-none animate-in fade-in zoom-in-95 rounded-2xl border-3 border-slate-300 bg-paper-50 p-2 text-slate-800 shadow-[6px_6px_0px_#cbd5e1] duration-150">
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
                              ? "bg-amber-100 text-slate-900 font-black"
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
                    "inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs sm:text-sm font-bold transition-all border-2 border-slate-300 shadow-[3px_3px_0px_#94a3b8] active:translate-x-[1px] active:translate-y-[1px] active:shadow-none",
                    filters.tuition
                      ? "bg-amber-100 text-slate-900"
                      : "bg-white/90 text-slate-700 hover:bg-slate-100"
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
                  <div className="absolute top-full left-0 z-50 mt-2.5 w-56 max-w-full md:right-0 md:left-auto md:max-w-none animate-in fade-in zoom-in-95 rounded-2xl border-3 border-slate-300 bg-paper-50 p-2 text-slate-800 shadow-[6px_6px_0px_#cbd5e1] duration-150">
                    <p className="px-3 py-1.5 text-[11px] font-black tracking-wider text-primary-700 uppercase">
                      ✦ Mức học phí / năm
                    </p>
                    <button
                      type="button"
                      onClick={() => setTuition(undefined)}
                      className={cn(
                        "flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-xs sm:text-sm font-semibold transition-colors",
                        !filters.tuition ? "bg-amber-100 text-slate-900 font-black" : "text-slate-700 hover:bg-primary-50"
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
                              ? "bg-amber-100 text-slate-900 font-black"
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
