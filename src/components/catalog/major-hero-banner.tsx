"use client";

import Image from "next/image";
import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState, useTransition } from "react";
import {
  LuBookOpen,
  LuCheck,
  LuChevronDown,
  LuCoins,
  LuLayers,
  LuMapPin,
  LuRotateCcw,
  LuSearch,
  LuX,
} from "react-icons/lu";
import type { Combo, MajorGroup, Region } from "@/domain/types";
import {
  REGION_LABELS,
  TUITION_RANGES,
  serializeProgramFilters,
  type ProgramFilters,
  type TuitionRange,
} from "@/services/program.filters";
import { cn } from "@/lib/cn";

interface MajorHeroBannerProps {
  filters: ProgramFilters;
  groups: MajorGroup[];
  combos: Combo[];
  totalMajors?: number;
}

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

export function MajorHeroBanner({ filters, groups, combos, totalMajors }: MajorHeroBannerProps) {
  const router = useRouter();
  const pathname = usePathname();
  const [pending, startTransition] = useTransition();

  const [query, setQuery] = useState(filters.q ?? "");
  const [activeDropdown, setActiveDropdown] = useState<"group" | "region" | "combo" | "tuition" | null>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setQuery(filters.q ?? "");
  }, [filters.q]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setActiveDropdown(null);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setActiveDropdown(null);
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

  const comboLabel =
    (filters.combos?.length ?? 0) === 0
      ? "Tổ hợp môn"
      : filters.combos!.length === 1
        ? filters.combos![0]
        : `${filters.combos!.length} tổ hợp`;

  const tuitionLabel = filters.tuition ? TUITION_RANGES[filters.tuition].label : "Học phí";

  const hasAnyFilter =
    Boolean(filters.q) ||
    Boolean(filters.groups?.length) ||
    Boolean(filters.regions?.length) ||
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
          className="absolute inset-0 bg-gradient-to-r from-[#073A3B] via-[#073A3B]/90 to-transparent lg:w-[62%]"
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
        <div className="flex flex-col justify-center lg:col-span-8">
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
            <form
              onSubmit={handleSearchSubmit}
              role="search"
              className="relative flex items-center rounded-2xl border-2 border-slate-300 bg-white p-1.5 pl-3.5 sm:pl-4 shadow-[4px_4px_0px_#94a3b8] transition-all focus-within:ring-4 focus-within:ring-primary-200/60"
            >
              <LuSearch className="size-4.5 shrink-0 text-slate-600" aria-hidden />
              <input
                type="text"
                name="q"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Tên ngành hoặc mã ngành, VD: Công nghệ thông tin, 7480201, Y khoa…"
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

            {/* 4 nút lọc nhanh đồng bộ với /truong */}
            <div className="relative mt-2.5 flex flex-wrap items-center gap-2">
              {/* 1. Filter Nhóm ngành */}
              <div className="static md:relative">
                <button
                  type="button"
                  onClick={() => setActiveDropdown((prev) => (prev === "group" ? null : "group"))}
                  className={cn(
                    "inline-flex cursor-pointer items-center gap-2 rounded-xl px-3.5 py-2 text-xs sm:text-sm font-bold transition-all border-2 border-slate-300 shadow-[3px_3px_0px_#94a3b8] active:translate-x-[1px] active:translate-y-[1px] active:shadow-none",
                    filters.groups?.length
                      ? "bg-amber-100 text-slate-900"
                      : "bg-white/90 text-slate-700 hover:bg-slate-100",
                  )}
                >
                  <LuLayers className="size-3.5" />
                  <span>{groupLabel}</span>
                  <LuChevronDown
                    className={cn(
                      "size-3.5 transition-transform duration-200",
                      activeDropdown === "group" && "rotate-180",
                    )}
                  />
                </button>

                {activeDropdown === "group" && (
                  <div className="absolute top-full left-0 z-50 mt-2.5 w-72 max-w-full md:max-w-none animate-in fade-in zoom-in-95 rounded-2xl border-3 border-slate-300 bg-paper-50 p-2 text-slate-800 shadow-[6px_6px_0px_#cbd5e1] duration-150">
                    <p className="px-3 py-1.5 text-[11px] font-black tracking-wider text-primary-700 uppercase">
                      ✦ Nhóm ngành đào tạo
                    </p>
                    <div className="max-h-64 overflow-y-auto">
                      {groups.map((g) => {
                        const isSelected = filters.groups?.includes(g.id);
                        return (
                          <button
                            key={g.id}
                            type="button"
                            onClick={() => toggleGroup(g.id)}
                            className={cn(
                              "flex w-full cursor-pointer items-center justify-between rounded-xl px-3 py-2 text-left text-xs sm:text-sm font-semibold transition-colors",
                              isSelected
                                ? "bg-amber-100 text-slate-900 font-black"
                                : "text-slate-700 hover:bg-primary-50 hover:text-primary-800",
                            )}
                          >
                            <span>{g.name}</span>
                            {isSelected && <LuCheck className="size-4 shrink-0 text-slate-950" />}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>

              {/* 2. Filter Khu vực trường */}
              <div className="static md:relative">
                <button
                  type="button"
                  onClick={() => setActiveDropdown((prev) => (prev === "region" ? null : "region"))}
                  className={cn(
                    "inline-flex cursor-pointer items-center gap-2 rounded-xl px-3.5 py-2 text-xs sm:text-sm font-bold transition-all border-2 border-slate-300 shadow-[3px_3px_0px_#94a3b8] active:translate-x-[1px] active:translate-y-[1px] active:shadow-none",
                    filters.regions?.length
                      ? "bg-amber-100 text-slate-900"
                      : "bg-white/90 text-slate-700 hover:bg-slate-100",
                  )}
                >
                  <LuMapPin className="size-3.5" />
                  <span>{regionLabel}</span>
                  <LuChevronDown
                    className={cn(
                      "size-3.5 transition-transform duration-200",
                      activeDropdown === "region" && "rotate-180",
                    )}
                  />
                </button>

                {activeDropdown === "region" && (
                  <div className="absolute top-full left-0 z-50 mt-2.5 w-52 max-w-full md:max-w-none animate-in fade-in zoom-in-95 rounded-2xl border-3 border-slate-300 bg-paper-50 p-2 text-slate-800 shadow-[6px_6px_0px_#cbd5e1] duration-150">
                    <p className="px-3 py-1.5 text-[11px] font-black tracking-wider text-primary-700 uppercase">
                      ✦ Khu vực có đào tạo
                    </p>
                    {(Object.keys(REGION_LABELS) as Region[]).map((reg) => {
                      const isSelected = filters.regions?.includes(reg);
                      return (
                        <button
                          key={reg}
                          type="button"
                          onClick={() => toggleRegion(reg)}
                          className={cn(
                            "flex w-full cursor-pointer items-center justify-between rounded-xl px-3 py-2 text-left text-xs sm:text-sm font-semibold transition-colors",
                            isSelected
                              ? "bg-amber-100 text-slate-900 font-black"
                              : "text-slate-700 hover:bg-primary-50 hover:text-primary-800",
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

              {/* 3. Filter Tổ hợp môn */}
              <div className="static md:relative">
                <button
                  type="button"
                  onClick={() => setActiveDropdown((prev) => (prev === "combo" ? null : "combo"))}
                  className={cn(
                    "inline-flex cursor-pointer items-center gap-2 rounded-xl px-3.5 py-2 text-xs sm:text-sm font-bold transition-all border-2 border-slate-300 shadow-[3px_3px_0px_#94a3b8] active:translate-x-[1px] active:translate-y-[1px] active:shadow-none",
                    filters.combos?.length
                      ? "bg-amber-100 text-slate-900"
                      : "bg-white/90 text-slate-700 hover:bg-slate-100",
                  )}
                >
                  <LuBookOpen className="size-3.5" />
                  <span>{comboLabel}</span>
                  <LuChevronDown
                    className={cn(
                      "size-3.5 transition-transform duration-200",
                      activeDropdown === "combo" && "rotate-180",
                    )}
                  />
                </button>

                {activeDropdown === "combo" && (
                  <div className="absolute top-full left-0 z-50 mt-2.5 w-64 max-w-full md:max-w-none animate-in fade-in zoom-in-95 rounded-2xl border-3 border-slate-300 bg-paper-50 p-2 text-slate-800 shadow-[6px_6px_0px_#cbd5e1] duration-150">
                    <p className="px-3 py-1.5 text-[11px] font-black tracking-wider text-primary-700 uppercase">
                      ✦ Tổ hợp xét tuyển
                    </p>
                    <div className="max-h-64 overflow-y-auto">
                      {combos.map((c) => {
                        const isSelected = filters.combos?.includes(c.code);
                        return (
                          <button
                            key={c.code}
                            type="button"
                            onClick={() => toggleCombo(c.code)}
                            className={cn(
                              "flex w-full cursor-pointer items-center justify-between gap-2 rounded-xl px-3 py-2 text-left text-xs sm:text-sm font-semibold transition-colors",
                              isSelected
                                ? "bg-amber-100 text-slate-900 font-black"
                                : "text-slate-700 hover:bg-primary-50 hover:text-primary-800",
                            )}
                          >
                            <span className="truncate">
                              <strong className="font-mono">{c.code}</strong>{" "}
                              <span className="text-xs font-normal text-slate-500">({c.subjects.join(", ")})</span>
                            </span>
                            {isSelected && <LuCheck className="size-4 shrink-0 text-slate-950" />}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>

              {/* 4. Filter Học phí */}
              <div className="static md:relative">
                <button
                  type="button"
                  onClick={() => setActiveDropdown((prev) => (prev === "tuition" ? null : "tuition"))}
                  className={cn(
                    "inline-flex cursor-pointer items-center gap-2 rounded-xl px-3.5 py-2 text-xs sm:text-sm font-bold transition-all border-2 border-slate-300 shadow-[3px_3px_0px_#94a3b8] active:translate-x-[1px] active:translate-y-[1px] active:shadow-none",
                    filters.tuition
                      ? "bg-amber-100 text-slate-900"
                      : "bg-white/90 text-slate-700 hover:bg-slate-100",
                  )}
                >
                  <LuCoins className="size-3.5" />
                  <span>{tuitionLabel}</span>
                  <LuChevronDown
                    className={cn(
                      "size-3.5 transition-transform duration-200",
                      activeDropdown === "tuition" && "rotate-180",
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
                        "flex w-full cursor-pointer items-center justify-between rounded-xl px-3 py-2 text-left text-xs sm:text-sm font-semibold transition-colors",
                        !filters.tuition ? "bg-amber-100 text-slate-900 font-black" : "text-slate-700 hover:bg-primary-50",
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
                            "flex w-full cursor-pointer items-center justify-between rounded-xl px-3 py-2 text-left text-xs sm:text-sm font-semibold transition-colors",
                            isSelected
                              ? "bg-amber-100 text-slate-900 font-black"
                              : "text-slate-700 hover:bg-primary-50 hover:text-primary-800",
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
                      groups: undefined,
                      regions: undefined,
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
