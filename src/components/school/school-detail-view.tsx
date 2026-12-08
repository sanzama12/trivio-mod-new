"use client";

import { useId, useMemo, useState } from "react";
import Link from "next/link";
import {
  LuArrowRight,
  LuArrowUpRight,
  LuBookOpen,
  LuBuilding2,
  LuCalendarCheck,
  LuCheck,
  LuCoins,
  LuCompass,
  LuExternalLink,
  LuHeart,
  LuInfo,
  LuMapPin,
  LuScale,
  LuSearch,
  LuShare2,
  LuSparkles,
  LuTrendingUp,
  LuX,
} from "@/components/ui/icons";
import type { MajorGroup, School } from "@/domain/types";
import type { ProgramView } from "@/services/program.service";
import { REGION_LABELS, SCHOOL_TYPE_LABELS } from "@/services/program.filters";
import { computeAverageTuition, formatScore, formatTuition, hasTuitionData } from "@/lib/format";
import { classifySchoolInstitution } from "@/lib/school-compare-utils";
import { SchoolLogo } from "@/components/school/school-logo";
import { SchoolProgramsExplorer } from "@/components/school/school-programs-explorer";
import { Breadcrumb } from "@/components/ui/misc";
import { MAX_SCHOOL_COMPARE, useTrovio } from "@/stores/trovio-store";
import { useLoginGate } from "@/components/auth/login-gate";
import { useToast } from "@/components/ui/toast";
import { cn } from "@/lib/cn";

interface SchoolDetailViewProps {
  school: School;
  programs: ProgramView[];
  majorGroupsCatalog?: MajorGroup[];
}

type TabKey = "overview" | "programs" | "admission" | "cutoffs" | "tuition" | "info";
type CutoffMethodView = "thpt" | "hocba";

export function SchoolDetailView({ school, programs, majorGroupsCatalog = [] }: SchoolDetailViewProps) {
  const [activeTab, setActiveTab] = useState<TabKey>("overview");
  const [pendingGroupFilter, setPendingGroupFilter] = useState<string | null>(null);
  const [cutoffSearch, setCutoffSearch] = useState("");
  const [cutoffMethod, setCutoffMethod] = useState<CutoffMethodView>("thpt");
  const [copied, setCopied] = useState(false);

  const cutoffSearchId = useId();

  const {
    isFavoriteSchool,
    toggleFavoriteSchool,
    inSchoolCompare,
    toggleSchoolCompare,
    schoolCompare,
    hydrated,
  } = useTrovio();
  const { requireLogin } = useLoginGate();
  const toast = useToast();
  const schoolSaved = hydrated && isFavoriteSchool(school.id);
  const schoolComparing = hydrated && inSchoolCompare(school.id);
  const institution = classifySchoolInstitution(school);

  const handleToggleCompareSchool = () => {
    const res = toggleSchoolCompare(school.id);
    if (res === "added") {
      toast(
        `Đã thêm ${school.shortName || school.name} vào so sánh trường (${schoolCompare.length + 1}/${MAX_SCHOOL_COMPARE})`,
        "success",
      );
    } else if (res === "removed") {
      toast(`Đã bỏ ${school.shortName || school.name} khỏi so sánh trường`, "info");
    } else {
      toast(`Chỉ so sánh tối đa ${MAX_SCHOOL_COMPARE} trường đại học cùng lúc. Hãy bỏ bớt 1 trường để thêm mới.`, "warning");
    }
  };

  const handleToggleSaveSchool = () => {
    requireLogin(
      {
        title: "Đăng nhập để lưu trường yêu thích",
        reason: "Danh sách trường yêu thích được lưu trực tiếp vào cơ sở dữ liệu tài khoản của bạn.",
        intent: { kind: "favorite-school", id: school.id },
      },
      () => {
        const added = toggleFavoriteSchool(school.id);
        toast(
          added ? `Đã lưu ${school.name} vào trường yêu thích` : `Đã bỏ ${school.name} khỏi trường yêu thích`,
          "success",
        );
      },
    );
  };

  const handleShare = async () => {
    if (typeof window === "undefined") return;
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      toast("Đã sao chép liên kết trường vào bộ nhớ tạm", "success");
      setTimeout(() => setCopied(false), 2500);
    } catch {
      toast("Không thể sao chép liên kết", "error");
    }
  };

  const switchTab = (tab: TabKey) => {
    setActiveTab(tab);
    if (typeof window !== "undefined") {
      document.getElementById("school-detail-tabs")?.scrollIntoView({ behavior: "smooth", block: "nearest" });
    }
  };

  const majorGroupNames = useMemo(
    () => Object.fromEntries(majorGroupsCatalog.map((g) => [g.id, g.name])),
    [majorGroupsCatalog],
  );
  const majorGroups = useMemo(() => {
    const map = new Map<string, { id: string; name: string; count: number }>();
    for (const p of programs) {
      const gId = p.major.groupId || "khac";
      const gName = majorGroupNames[gId] || (gId === "khac" ? "Khác" : gId);
      const entry = map.get(gId);
      if (entry) {
        entry.count += 1;
      } else {
        map.set(gId, { id: gId, name: gName, count: 1 });
      }
    }
    return Array.from(map.values()).sort((a, b) => b.count - a.count);
  }, [programs, majorGroupNames]);

  const admissionMethods = useMemo(() => {
    const map = new Map<string, { name: string; desc: string; requirement: string; count: number }>();
    for (const p of programs) {
      const seenInProgram = new Set<string>();
      for (const m of p.program.methods || []) {
        if (!m.name || seenInProgram.has(m.name)) continue;
        seenInProgram.add(m.name);
        const existing = map.get(m.name);
        if (existing) {
          existing.count += 1;
        } else {
          map.set(m.name, {
            name: m.name,
            desc: m.desc ? m.desc.replace(/\s*Điểm chuẩn \d{4}.*$/, "").trim() : "Phương thức xét tuyển theo đề án của trường.",
            requirement: m.requirement?.trim() || "",
            count: 1,
          });
        }
      }
    }
    return Array.from(map.values()).sort((a, b) => b.count - a.count);
  }, [programs]);

  const comboStats = useMemo(() => {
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

  const trainingTypeStats = useMemo(() => {
    const map = new Map<string, number>();
    for (const { program } of programs) {
      const label = program.trainingType?.trim() || "Chương trình chuẩn";
      map.set(label, (map.get(label) ?? 0) + 1);
    }
    return Array.from(map.entries())
      .map(([label, count]) => ({ label, count }))
      .sort((a, b) => b.count - a.count);
  }, [programs]);

  const tuitionPrograms = useMemo(
    () => programs.filter(({ program }) => hasTuitionData(program.tuitionAvg)),
    [programs],
  );
  const avgTuition = useMemo(
    () => computeAverageTuition(programs.map(({ program }) => program)),
    [programs],
  );

  const thptYears = useMemo(() => {
    const years = new Set<number>();
    for (const { program } of programs) {
      for (const c of program.cutoffs || []) {
        if (c.score > 0 && !c.estimated) years.add(c.year);
      }
    }
    return Array.from(years).sort((a, b) => b - a).slice(0, 4);
  }, [programs]);

  const hocbaYears = useMemo(() => {
    const years = new Set<number>();
    for (const { program } of programs) {
      for (const c of program.altCutoffs || []) {
        if (c.method === "hocba" && c.score > 0 && !c.estimated) years.add(c.year);
      }
    }
    return Array.from(years).sort((a, b) => b - a).slice(0, 4);
  }, [programs]);

  const latestThptYear = thptYears[0] ?? null;
  const latestThptRange = useMemo(() => {
    if (latestThptYear === null) return null;
    const scores: number[] = [];
    for (const { program } of programs) {
      const match = (program.cutoffs || []).find((c) => c.year === latestThptYear && !c.estimated && c.score > 0);
      if (match) scores.push(match.score);
    }
    if (scores.length === 0) return null;
    return { min: Math.min(...scores), max: Math.max(...scores) };
  }, [programs, latestThptYear]);

  const activeCutoffYears = cutoffMethod === "hocba" && hocbaYears.length > 0 ? hocbaYears : thptYears;
  const cutoffRows = useMemo(() => {
    const q = cutoffSearch.trim().toLowerCase();
    return programs
      .filter(({ program, major }) => {
        if (!q) return true;
        return (
          program.name.toLowerCase().includes(q) ||
          (program.admissionCode || "").toLowerCase().includes(q) ||
          major.name.toLowerCase().includes(q) ||
          (program.combos || []).join(" ").toLowerCase().includes(q)
        );
      })
      .map(({ program, major }) => {
        const byYear = new Map<number, number>();
        if (cutoffMethod === "hocba" && hocbaYears.length > 0) {
          for (const c of program.altCutoffs || []) {
            if (c.method === "hocba" && !c.estimated && c.score > 0) byYear.set(c.year, c.score);
          }
        } else {
          for (const c of program.cutoffs || []) {
            if (!c.estimated && c.score > 0) byYear.set(c.year, c.score);
          }
        }
        const latestScore = activeCutoffYears[0] != null ? byYear.get(activeCutoffYears[0]) ?? null : null;
        const prevScore = activeCutoffYears[1] != null ? byYear.get(activeCutoffYears[1]) ?? null : null;
        const delta = latestScore !== null && prevScore !== null ? Number((latestScore - prevScore).toFixed(2)) : null;
        return { program, major, byYear, latestScore, delta };
      })
      .sort((a, b) => (b.latestScore ?? -1) - (a.latestScore ?? -1) || a.program.name.localeCompare(b.program.name, "vi"));
  }, [programs, cutoffSearch, cutoffMethod, hocbaYears.length, activeCutoffYears]);

  const majorCount = useMemo(() => new Set(programs.map(({ major }) => major.id)).size, [programs]);
  const schoolType = SCHOOL_TYPE_LABELS[school.type] || "Đại học Công lập";
  const regionLabel = REGION_LABELS[school.region] || "Toàn quốc";

  const tabs: ReadonlyArray<{ key: TabKey; label: string; count?: number }> = [
    { key: "overview", label: "Tổng quan" },
    { key: "programs", label: "Ngành đào tạo", count: programs.length },
    { key: "admission", label: "Đề án tuyển sinh 2026" },
    { key: "cutoffs", label: latestThptYear ? `Điểm chuẩn ${latestThptYear}` : "Điểm chuẩn" },
    { key: "tuition", label: "Học phí và học bổng" },
    { key: "info", label: "Thông tin trường" },
  ];

  const actionBtnBase =
    "inline-flex min-h-10 cursor-pointer items-center justify-center gap-2 rounded-full border-2 border-[#041E42] px-4 py-2 font-display text-xs font-black tracking-wider uppercase shadow-[3px_3px_0_#041E42] transition-all hover:-translate-x-px hover:-translate-y-px hover:shadow-[4px_4px_0_#041E42] sm:text-[13px]";

  return (
    <div className="w-full">
      {/* ======================================================== */}
      {/* 1. ALTAVAL FULL-BLEED SWISS-ALPINE POSTER HERO */}
      {/* ======================================================== */}
      <section className="relative isolate z-10 -mt-16 overflow-hidden border-b-[2.5px] border-[#041E42] bg-[#28A0FA] pt-16 text-white md:-mt-20 md:pt-20">
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 hidden overflow-hidden md:block">
          <svg
            viewBox="0 0 1440 420"
            preserveAspectRatio="none"
            className="absolute inset-0 h-full w-full"
          >
            <path
              d="M 1265 0 L 1440 0 L 1440 250 C 1310 244 1185 305 1035 420 L 895 420 Z"
              fill="#FFFFFF"
            />
            <line x1="910" y1="84" x2="1440" y2="292" stroke="#041E42" strokeWidth="3.5" />
            <g transform="translate(1070, 147)">
              <rect x="-10" y="-4" width="20" height="7" rx="2.5" fill="#041E42" />
              <line x1="0" y1="3" x2="0" y2="22" stroke="#041E42" strokeWidth="3" />
              <rect x="-22" y="22" width="44" height="29" rx="8.5" fill="#FFF000" stroke="#041E42" strokeWidth="2.5" />
              <rect x="-15.5" y="27" width="31" height="13" rx="4" fill="#28A0FA" stroke="#041E42" strokeWidth="1.5" />
            </g>
          </svg>
        </div>

        <div className="container-page relative z-10 pt-4 pb-8 sm:pt-6 sm:pb-10">
          <div className="[&_a]:font-semibold [&_a]:text-white/90 [&_a:hover]:text-[#FFF000] [&_span[aria-current='page']]:font-extrabold [&_span[aria-current='page']]:text-[#FFF000] [&_svg]:text-white/70">
            <Breadcrumb
              inverse
              items={[
                { label: "Trang chủ", href: "/" },
                { label: "Danh mục trường", href: "/truong" },
                { label: school.shortName || school.name },
              ]}
            />
          </div>

          <div className="mt-5 flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
            <div className="flex flex-col items-start gap-4 sm:flex-row sm:items-center sm:gap-6">
              <div className="flex size-24 shrink-0 items-center justify-center rounded-[22px] border-[2.5px] border-[#041E42] bg-white p-2 shadow-[5px_5px_0_#041E42] sm:size-28">
                <SchoolLogo school={school} size="lg" className="size-full rounded-xl" />
              </div>

              <div className="min-w-0 max-w-3xl">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-full border-[1.5px] border-[#041E42] bg-[#FFF000] px-3 py-0.5 font-display text-xs font-black tracking-wider text-[#041E42] uppercase shadow-[2px_2px_0_#041E42]">
                    Mã trường: {school.code}
                  </span>
                  <span className="rounded-full border-[1.5px] border-[#041E42] bg-white px-3 py-0.5 font-display text-xs font-black tracking-wider text-[#041E42] uppercase shadow-[2px_2px_0_#041E42]">
                    {schoolType}
                  </span>
                  {institution.kind !== "truong-dai-hoc" && (
                    <span className="rounded-full border-[1.5px] border-[#041E42] bg-[#041E42] px-3 py-0.5 font-display text-xs font-black tracking-wider text-[#FFF000] uppercase">
                      {institution.label}
                    </span>
                  )}
                  <span className="rounded-full border-[1.5px] border-[#041E42] bg-[#E8F4FF] px-3 py-0.5 font-display text-xs font-black tracking-wider text-[#041E42] uppercase shadow-[2px_2px_0_#041E42]">
                    {school.city || regionLabel}
                  </span>
                </div>

                <h1 className="mt-3 font-display text-3xl leading-[1.12] font-black tracking-[-0.02em] text-white uppercase [text-shadow:2.5px_2.5px_0_#041E42] sm:text-4xl lg:text-[46px]">
                  {school.name}
                </h1>
                {school.shortName && school.shortName.trim().toLowerCase() !== school.name.trim().toLowerCase() ? (
                  <p className="mt-1.5 text-sm font-bold text-white/95">
                    Tên viết tắt:{" "}
                    <span className="rounded-md border border-[#041E42] bg-[#FFF000] px-2 py-0.5 font-display text-xs font-black tracking-wider text-[#041E42] uppercase">
                      {school.shortName}
                    </span>
                  </p>
                ) : null}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 lg:justify-end">
              {school.website ? (
                <a
                  href={school.website}
                  target="_blank"
                  rel="noreferrer noopener"
                  className={cn(actionBtnBase, "bg-white text-[#041E42] hover:bg-[#FFF000]")}
                >
                  <LuExternalLink className="size-4" />
                  <span>Cổng tuyển sinh</span>
                </a>
              ) : null}

              <button
                type="button"
                onClick={handleToggleCompareSchool}
                aria-pressed={schoolComparing}
                className={cn(
                  actionBtnBase,
                  schoolComparing
                    ? "bg-[#041E42] text-[#FFF000]"
                    : "bg-[#FFF000] text-[#041E42] hover:bg-white",
                )}
              >
                <LuScale className="size-4" />
                <span>{schoolComparing ? "Đang so sánh" : "So sánh trường"}</span>
              </button>

              <button
                type="button"
                onClick={handleToggleSaveSchool}
                className={cn(
                  actionBtnBase,
                  schoolSaved
                    ? "bg-[#FFF000] text-[#041E42]"
                    : "bg-white text-[#041E42] hover:bg-[#FFF000]",
                )}
              >
                <LuHeart className={cn("size-4", schoolSaved && "fill-current text-rose-600")} />
                <span>{schoolSaved ? "Đã lưu" : "Lưu"}</span>
              </button>

              <button
                aria-label="Sao chép liên kết"
                type="button"
                onClick={handleShare}
                title="Sao chép liên kết"
                className="inline-flex size-10 shrink-0 cursor-pointer items-center justify-center rounded-full border-2 border-[#041E42] bg-white text-[#041E42] shadow-[3px_3px_0_#041E42] transition-all hover:-translate-x-px hover:-translate-y-px hover:bg-[#FFF000] hover:shadow-[4px_4px_0_#041E42]"
              >
                {copied ? <LuCheck className="size-4.5 text-emerald-700" /> : <LuShare2 className="size-4" />}
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* THANH 6 TAB ĐIỀU HƯỚNG NGANG CHUẨN SWISS-ALPINE POSTER */}
      <div
        id="school-detail-tabs"
        className="sticky top-16 z-30 scroll-mt-20 border-b-[2.5px] border-[#041E42] bg-white/95 backdrop-blur-md md:top-20"
      >
        <div className="container-page">
          <nav
            role="tablist"
            aria-label="Điều hướng chi tiết trường"
            className="flex items-center gap-2 overflow-x-auto py-2.5"
          >
            {tabs.map((tab) => {
              const isActive = activeTab === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  aria-controls={`school-panel-${tab.key}`}
                  id={`school-tab-${tab.key}`}
                  onClick={() => setActiveTab(tab.key)}
                  className={cn(
                    "inline-flex shrink-0 cursor-pointer items-center gap-2 rounded-full border-2 px-4 py-2 font-display text-sm font-black tracking-wider whitespace-nowrap uppercase transition-all focus-visible:outline-2 focus-visible:outline-[#28A0FA]",
                    isActive
                      ? "border-[#041E42] bg-[#FFF000] text-[#041E42] shadow-[2.5px_2.5px_0_#041E42]"
                      : "border-transparent bg-transparent text-[#354B6B] hover:border-[#041E42] hover:bg-[#F3F8FF] hover:text-[#041E42]",
                  )}
                >
                  <span>{tab.label}</span>
                  {typeof tab.count === "number" ? (
                    <span
                      className={cn(
                        "rounded-full border border-[#041E42] px-2 py-0.5 text-[11px] font-black tabular-nums",
                        isActive ? "bg-[#041E42] text-[#FFF000]" : "bg-[#E8F4FF] text-[#041E42]",
                      )}
                    >
                      {tab.count}
                    </span>
                  ) : null}
                </button>
              );
            })}
          </nav>
        </div>
      </div>

      {/* ======================================================== */}
      {/* 2. NỘI DUNG TỪNG TAB */}
      {/* ======================================================== */}
      <div className="container-page pt-7">
        {/* --- TAB 1: TỔNG QUAN --- */}
        {activeTab === "overview" ? (
          <section
            id="school-panel-overview"
            role="tabpanel"
            aria-labelledby="school-tab-overview"
            className="grid grid-cols-1 gap-6 lg:grid-cols-[1.55fr_1fr]"
          >
            {/* Giới thiệu & Thế mạnh đào tạo */}
            <div className="rounded-[26px] border-2 border-[#041E42] bg-white p-6 shadow-[5px_5px_0_#041E42] sm:p-8">
              <div className="flex items-center gap-3">
                <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-xl border-2 border-[#041E42] bg-[#28A0FA] text-white shadow-[2px_2px_0_#041E42]">
                  <LuBuilding2 className="size-5" aria-hidden />
                </span>
                <h2 className="font-display text-2xl font-black tracking-tight text-[#041E42] uppercase">
                  Giới thiệu tổng quan
                </h2>
              </div>

              <p className="mt-4 whitespace-pre-line text-[15px] font-medium leading-relaxed text-[#354B6B]">
                {school.description?.trim()
                  ? school.description
                  : `${school.name} (mã trường: ${school.code}) là ${schoolType === "Công lập" ? "trường công lập" : schoolType.toLowerCase()} tại ${school.city || regionLabel}. Trường hiện đào tạo ${majorCount} ngành với ${programs.length} chương trình tuyển sinh${avgTuition !== null ? `, mức học phí trung bình tham khảo ${formatTuition(avgTuition)}` : ""}.`}
              </p>

              {school.highlight?.trim() ? (
                <div className="mt-6 rounded-2xl border-2 border-[#041E42] bg-[#FFFCE0] p-4 shadow-[3px_3px_0_#041E42] sm:p-5">
                  <div className="inline-flex items-center gap-1.5 rounded-full border-[1.5px] border-[#041E42] bg-[#FFF000] px-3 py-0.5 font-display text-xs font-black tracking-wider text-[#041E42] uppercase">
                    <LuSparkles className="size-3.5 text-[#041E42]" aria-hidden />
                    <span>Điểm nổi bật &amp; Thế mạnh đào tạo</span>
                  </div>
                  <p className="mt-2.5 text-sm font-bold leading-relaxed text-[#041E42] sm:text-base">
                    {school.highlight}
                  </p>
                </div>
              ) : null}

              {majorGroups.length > 0 ? (
                <div className="mt-6 border-t-2 border-[#041E42]/12 pt-5">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <h3 className="font-display text-lg font-black tracking-wide text-[#041E42] uppercase">
                      Lĩnh vực đào tạo chính
                    </h3>
                    <button
                      type="button"
                      onClick={() => switchTab("programs")}
                      className="inline-flex cursor-pointer items-center gap-1 font-display text-xs font-black tracking-wider text-[#1582E6] uppercase hover:text-[#041E42] hover:underline"
                    >
                      <span>Xem toàn bộ {programs.length} chương trình</span>
                      <LuArrowRight className="size-3.5" aria-hidden />
                    </button>
                  </div>
                  <div className="mt-3.5 flex flex-wrap gap-2">
                    {majorGroups.map((g) => (
                      <button
                        key={g.id}
                        type="button"
                        onClick={() => {
                          setPendingGroupFilter(g.id);
                          switchTab("programs");
                        }}
                        className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border-[1.5px] border-[#041E42] bg-[#F3F8FF] px-3.5 py-1.5 text-xs font-bold text-[#041E42] shadow-[2px_2px_0_#041E42] transition-all hover:-translate-y-0.5 hover:bg-[#FFF000]"
                      >
                        <span>{g.name}</span>
                        <span className="rounded-full border border-[#041E42] bg-white px-1.5 py-0.2 text-[11px] font-black text-[#041E42] tabular-nums">
                          {g.count}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              ) : null}
            </div>

            {/* Tóm tắt nhanh các mục chi tiết kèm liên kết chuyển tab */}
            <aside className="rounded-[26px] border-2 border-[#041E42] bg-white p-6 shadow-[5px_5px_0_#041E42] sm:p-7">
              <span className="inline-flex rounded-full border-[1.5px] border-[#041E42] bg-[#FFF000] px-3 py-0.5 font-display text-xs font-black tracking-wider text-[#041E42] uppercase shadow-[2px_2px_0_#041E42]">
                Số liệu trọng tâm
              </span>
              <h2 className="mt-2.5 font-display text-2xl font-black tracking-tight text-[#041E42] uppercase">
                Tóm tắt tuyển sinh
              </h2>
              <p className="mt-1 text-xs font-semibold text-[#354B6B]">
                Chọn từng mục để mở bảng dữ liệu chi tiết tương ứng.
              </p>

              <dl className="mt-5 divide-y-2 divide-[#041E42]/10 text-sm">
                <div className="flex items-start justify-between gap-4 py-3.5 first:pt-0">
                  <div>
                    <dt className="font-display text-xs font-black tracking-wider text-[#354B6B] uppercase">
                      {latestThptYear ? `Điểm chuẩn THPT ${latestThptYear}` : "Điểm chuẩn THPT"}
                    </dt>
                    <dd className="mt-1 font-display text-xl font-black text-[#041E42] tabular-nums">
                      {latestThptRange
                        ? latestThptRange.min === latestThptRange.max
                          ? `${formatScore(latestThptRange.min)} điểm`
                          : `${formatScore(latestThptRange.min)} – ${formatScore(latestThptRange.max)} điểm`
                        : "Đang cập nhật"}
                    </dd>
                  </div>
                  <button
                    type="button"
                    onClick={() => switchTab("cutoffs")}
                    className="mt-1 shrink-0 cursor-pointer rounded-full border-[1.5px] border-[#041E42] bg-[#E8F4FF] px-3 py-1 font-display text-xs font-black tracking-wider text-[#041E42] uppercase transition hover:bg-[#FFF000]"
                  >
                    Xem bảng →
                  </button>
                </div>

                <div className="flex items-start justify-between gap-4 py-3.5">
                  <div>
                    <dt className="font-display text-xs font-black tracking-wider text-[#354B6B] uppercase">Quy mô đào tạo</dt>
                    <dd className="mt-1 font-display text-xl font-black text-[#041E42] tabular-nums">
                      {majorCount} ngành · {programs.length} chương trình
                    </dd>
                  </div>
                  <button
                    type="button"
                    onClick={() => switchTab("programs")}
                    className="mt-1 shrink-0 cursor-pointer rounded-full border-[1.5px] border-[#041E42] bg-[#E8F4FF] px-3 py-1 font-display text-xs font-black tracking-wider text-[#041E42] uppercase transition hover:bg-[#FFF000]"
                  >
                    Danh sách →
                  </button>
                </div>

                <div className="flex items-start justify-between gap-4 py-3.5">
                  <div>
                    <dt className="font-display text-xs font-black tracking-wider text-[#354B6B] uppercase">Phương thức xét tuyển</dt>
                    <dd className="mt-1 font-display text-xl font-black text-[#041E42] tabular-nums">
                      {admissionMethods.length > 0 ? `${admissionMethods.length} phương thức` : "Theo đề án"}
                    </dd>
                  </div>
                  <button
                    type="button"
                    onClick={() => switchTab("admission")}
                    className="mt-1 shrink-0 cursor-pointer rounded-full border-[1.5px] border-[#041E42] bg-[#E8F4FF] px-3 py-1 font-display text-xs font-black tracking-wider text-[#041E42] uppercase transition hover:bg-[#FFF000]"
                  >
                    Đề án →
                  </button>
                </div>

                <div className="flex items-start justify-between gap-4 py-3.5">
                  <div>
                    <dt className="font-display text-xs font-black tracking-wider text-[#354B6B] uppercase">Học phí trung bình</dt>
                    <dd className="mt-1 font-display text-xl font-black text-[#041E42] tabular-nums">
                      {avgTuition !== null ? formatTuition(avgTuition) : "Theo đề án"}
                    </dd>
                  </div>
                  <button
                    type="button"
                    onClick={() => switchTab("tuition")}
                    className="mt-1 shrink-0 cursor-pointer rounded-full border-[1.5px] border-[#041E42] bg-[#E8F4FF] px-3 py-1 font-display text-xs font-black tracking-wider text-[#041E42] uppercase transition hover:bg-[#FFF000]"
                  >
                    Chi tiết →
                  </button>
                </div>

                <div className="flex items-start justify-between gap-4 py-3.5 last:pb-0">
                  <div>
                    <dt className="font-display text-xs font-black tracking-wider text-[#354B6B] uppercase">Cơ sở &amp; liên hệ</dt>
                    <dd className="mt-1 font-display text-xl font-black text-[#041E42]">
                      {school.campuses && school.campuses.length > 0
                        ? `${school.campuses.length} cơ sở tại ${school.city || regionLabel}`
                        : school.city || regionLabel}
                    </dd>
                  </div>
                  <button
                    type="button"
                    onClick={() => switchTab("info")}
                    className="mt-1 shrink-0 cursor-pointer rounded-full border-[1.5px] border-[#041E42] bg-[#E8F4FF] px-3 py-1 font-display text-xs font-black tracking-wider text-[#041E42] uppercase transition hover:bg-[#FFF000]"
                  >
                    Thông tin →
                  </button>
                </div>
              </dl>
            </aside>
          </section>
        ) : null}

        {/* --- TAB 2: NGÀNH ĐÀO TẠO --- */}
        {activeTab === "programs" ? (
          <section
            id="school-panel-programs"
            role="tabpanel"
            aria-labelledby="school-tab-programs"
          >
            <SchoolProgramsExplorer
              programs={programs}
              majorGroupsCatalog={majorGroupsCatalog}
              initialGroupId={pendingGroupFilter}
              onConsumeInitialGroup={() => setPendingGroupFilter(null)}
            />
          </section>
        ) : null}

        {/* --- TAB 3: ĐỀ ÁN TUYỂN SINH 2026 --- */}
        {activeTab === "admission" ? (
          <section
            id="school-panel-admission"
            role="tabpanel"
            aria-labelledby="school-tab-admission"
            className="space-y-6"
          >
            <div className="rounded-[26px] border-2 border-[#041E42] bg-white p-6 shadow-[5px_5px_0_#041E42] sm:p-8">
              <div className="flex items-center gap-3">
                <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-xl border-2 border-[#041E42] bg-[#FFF000] text-[#041E42] shadow-[2px_2px_0_#041E42]">
                  <LuCalendarCheck className="size-5" aria-hidden />
                </span>
                <div>
                  <h2 className="font-display text-2xl font-black tracking-tight text-[#041E42] uppercase">
                    Phương thức xét tuyển áp dụng
                  </h2>
                  <p className="text-xs font-semibold text-[#354B6B]">
                    Tổng hợp từ danh mục chương trình tuyển sinh của {school.name}.
                  </p>
                </div>
              </div>

              {admissionMethods.length > 0 ? (
                <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-2">
                  {admissionMethods.map((method, index) => (
                    <div
                      key={method.name}
                      className="rounded-2xl border-2 border-[#041E42] bg-[#F8FBFF] p-5 shadow-[3px_3px_0_#041E42]"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-center gap-3">
                          <span className="flex size-7 shrink-0 items-center justify-center rounded-lg border-[1.5px] border-[#041E42] bg-[#FFF000] font-display text-sm font-black text-[#041E42]">
                            {index + 1}
                          </span>
                          <h3 className="text-base font-extrabold leading-snug text-[#041E42]">
                            {method.name}
                          </h3>
                        </div>
                        <span className="shrink-0 rounded-full border-[1.5px] border-[#041E42] bg-white px-2.5 py-0.5 font-display text-xs font-black text-[#041E42] tabular-nums">
                          {method.count} CT
                        </span>
                      </div>
                      <p className="mt-3 text-sm font-medium leading-relaxed text-[#354B6B]">{method.desc}</p>
                      {method.requirement ? (
                        <p className="mt-2.5 border-t border-[#041E42]/12 pt-2 text-xs font-bold text-[#041E42]">
                          Điều kiện / lưu ý: {method.requirement}
                        </p>
                      ) : null}
                    </div>
                  ))}
                </div>
              ) : (
                <p className="mt-4 rounded-2xl border-2 border-[#041E42] bg-[#F3F8FF] p-4 text-sm font-semibold text-[#354B6B]">
                  Thông tin chi tiết về các phương thức xét tuyển đang được cập nhật theo đề án mới nhất của trường.
                </p>
              )}
            </div>

            <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1.5fr_1fr]">
              <div className="rounded-[26px] border-2 border-[#041E42] bg-white p-6 shadow-[5px_5px_0_#041E42] sm:p-7">
                <h3 className="flex items-center gap-2.5 font-display text-xl font-black text-[#041E42] uppercase">
                  <LuBookOpen className="size-5 text-[#28A0FA]" aria-hidden />
                  <span>Tổ hợp môn xét tuyển ({comboStats.length})</span>
                </h3>
                {comboStats.length > 0 ? (
                  <div className="mt-4 flex flex-wrap gap-2">
                    {comboStats.map((item) => (
                      <span
                        key={item.code}
                        className="inline-flex items-center gap-1.5 rounded-xl border-[1.5px] border-[#041E42] bg-[#F3F8FF] px-3 py-1.5 text-xs shadow-[2px_2px_0_#041E42]"
                      >
                        <strong className="font-mono font-black text-[#041E42]">{item.code}</strong>
                        <span className="font-bold text-[#354B6B] tabular-nums">· {item.count} CT</span>
                      </span>
                    ))}
                  </div>
                ) : (
                  <p className="mt-3 text-sm font-medium text-[#354B6B]">
                    Trường chủ yếu sử dụng các phương thức xét tuyển riêng hoặc đang cập nhật danh sách tổ hợp.
                  </p>
                )}
              </div>

              <div className="rounded-[26px] border-2 border-[#041E42] bg-white p-6 shadow-[5px_5px_0_#041E42] sm:p-7">
                <h3 className="font-display text-xl font-black text-[#041E42] uppercase">Loại hình chương trình</h3>
                {trainingTypeStats.length > 0 ? (
                  <ul className="mt-4 divide-y-2 divide-[#041E42]/10 text-sm">
                    {trainingTypeStats.map((t) => (
                      <li key={t.label} className="flex items-center justify-between py-2.5 first:pt-0 last:pb-0">
                        <span className="font-bold text-[#041E42]">{t.label}</span>
                        <span className="rounded-full border-[1.5px] border-[#041E42] bg-[#FFF000] px-2.5 py-0.5 font-display text-xs font-black text-[#041E42] tabular-nums">
                          {t.count} CT
                        </span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="mt-3 text-sm font-medium text-[#354B6B]">Chưa có phân loại chương trình.</p>
                )}
              </div>
            </div>
          </section>
        ) : null}

        {/* --- TAB 4: ĐIỂM CHUẨN NHIỀU NĂM --- */}
        {activeTab === "cutoffs" ? (
          <section
            id="school-panel-cutoffs"
            role="tabpanel"
            aria-labelledby="school-tab-cutoffs"
            className="space-y-5"
          >
            <div className="flex flex-col gap-3 rounded-[22px] border-2 border-[#041E42] bg-white p-4 shadow-[4px_4px_0_#041E42] sm:flex-row sm:items-center sm:justify-between">
              <div className="relative flex-1">
                <label htmlFor={cutoffSearchId} className="sr-only">
                  Tìm ngành trong bảng điểm chuẩn
                </label>
                <LuSearch className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-[#041E42]" />
                <input
                  id={cutoffSearchId}
                  type="text"
                  value={cutoffSearch}
                  onChange={(e) => setCutoffSearch(e.target.value)}
                  placeholder="Lọc nhanh tên ngành, mã xét tuyển hoặc tổ hợp..."
                  className="w-full rounded-xl border-2 border-[#041E42] bg-[#F8FBFF] py-2.5 pr-10 pl-10 text-sm font-semibold text-[#041E42] placeholder:font-medium placeholder:text-[#6B82A3] focus:bg-white focus:shadow-[3px_3px_0_#28A0FA] focus:outline-none"
                />
                {cutoffSearch ? (
                  <button
                    aria-label="Xóa từ khóa lọc điểm chuẩn"
                    type="button"
                    onClick={() => setCutoffSearch("")}
                    className="absolute top-1/2 right-2 inline-flex size-8 -translate-y-1/2 cursor-pointer items-center justify-center rounded-lg text-[#041E42] hover:bg-[#E8F4FF]"
                  >
                    <LuX className="size-4" />
                  </button>
                ) : null}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {hocbaYears.length > 0 ? (
                  <div className="inline-flex rounded-full border-2 border-[#041E42] bg-[#F3F8FF] p-1">
                    <button
                      type="button"
                      onClick={() => setCutoffMethod("thpt")}
                      className={cn(
                        "cursor-pointer rounded-full px-3.5 py-1 font-display text-xs font-black tracking-wider uppercase transition-colors",
                        cutoffMethod === "thpt" ? "bg-[#041E42] text-[#FFF000]" : "text-[#041E42] hover:bg-white",
                      )}
                    >
                      Điểm thi THPT
                    </button>
                    <button
                      type="button"
                      onClick={() => setCutoffMethod("hocba")}
                      className={cn(
                        "cursor-pointer rounded-full px-3.5 py-1 font-display text-xs font-black tracking-wider uppercase transition-colors",
                        cutoffMethod === "hocba" ? "bg-[#041E42] text-[#FFF000]" : "text-[#041E42] hover:bg-white",
                      )}
                    >
                      Xét học bạ
                    </button>
                  </div>
                ) : null}

                {cutoffMethod === "thpt" && latestThptRange && latestThptYear ? (
                  <span className="inline-flex items-center gap-1.5 rounded-full border-2 border-[#041E42] bg-[#FFF000] px-3.5 py-1.5 font-display text-xs font-black tracking-wider text-[#041E42] uppercase tabular-nums shadow-[2px_2px_0_#041E42]">
                    <LuTrendingUp className="size-3.5" aria-hidden />
                    <span>
                      {latestThptYear}: {formatScore(latestThptRange.min)} – {formatScore(latestThptRange.max)} điểm
                    </span>
                  </span>
                ) : null}
              </div>
            </div>

            {activeCutoffYears.length === 0 ? (
              <div className="rounded-[26px] border-2 border-[#041E42] bg-white p-10 text-center shadow-[4px_4px_0_#041E42]">
                <LuTrendingUp className="mx-auto size-10 text-[#28A0FA]" />
                <h2 className="mt-3 font-display text-xl font-black text-[#041E42] uppercase">
                  Chưa có dữ liệu điểm chuẩn công bố
                </h2>
                <p className="mt-1 text-sm font-medium text-[#354B6B]">
                  Bảng điểm chuẩn của {school.name} đang được cập nhật theo thông báo chính thức từ nhà trường.
                </p>
              </div>
            ) : (
              <div className="overflow-hidden rounded-[26px] border-2 border-[#041E42] bg-white shadow-[5px_5px_0_#041E42]">
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[680px] border-collapse text-left text-sm">
                    <thead>
                      <tr className="border-b-2 border-[#041E42] bg-[#E8F4FF] font-display text-xs font-black tracking-wider text-[#041E42] uppercase">
                        <th className="whitespace-nowrap px-4 py-3.5">Mã ngành</th>
                        <th className="px-4 py-3.5">Ngành / Chương trình</th>
                        <th className="whitespace-nowrap px-4 py-3.5">Tổ hợp</th>
                        {activeCutoffYears.map((yr) => (
                          <th key={yr} className="whitespace-nowrap px-4 py-3.5 text-right tabular-nums">
                            Năm {yr}
                          </th>
                        ))}
                        {activeCutoffYears.length >= 2 ? (
                          <th className="whitespace-nowrap px-4 py-3.5 text-right">Biến động</th>
                        ) : null}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#041E42]/12">
                      {cutoffRows.length === 0 ? (
                        <tr>
                          <td
                            colSpan={3 + activeCutoffYears.length + (activeCutoffYears.length >= 2 ? 1 : 0)}
                            className="px-4 py-10 text-center text-sm font-semibold text-[#354B6B]"
                          >
                            Không có ngành nào khớp với từ khóa &ldquo;{cutoffSearch}&rdquo;.
                          </td>
                        </tr>
                      ) : (
                        cutoffRows.map(({ program, byYear, delta }) => (
                          <tr key={program.id} className="transition-colors hover:bg-[#F3F8FF]">
                            <td className="whitespace-nowrap px-4 py-3.5 font-mono text-sm font-extrabold text-[#041E42] tabular-nums">
                              {program.admissionCode || "—"}
                            </td>
                            <td className="px-4 py-3.5">
                              <Link
                                href={`/chuong-trinh/${program.slug}`}
                                className="text-[15px] font-extrabold text-[#041E42] hover:text-[#1582E6] hover:underline"
                              >
                                {program.name}
                              </Link>
                              {program.trainingType ? (
                                <span className="ml-2 inline-block rounded-md border border-[#041E42]/20 bg-[#F3F8FF] px-2 py-0.5 text-xs font-bold text-[#354B6B]">
                                  {program.trainingType}
                                </span>
                              ) : null}
                            </td>
                            <td className="px-4 py-3 font-mono text-xs font-bold text-[#354B6B]">
                              {program.combos && program.combos.length > 0 ? program.combos.slice(0, 4).join(", ") : "—"}
                              {program.combos && program.combos.length > 4 ? ` +${program.combos.length - 4}` : ""}
                            </td>
                            {activeCutoffYears.map((yr, idx) => {
                              const val = byYear.get(yr);
                              return (
                                <td
                                  key={yr}
                                  className={cn(
                                    "px-4 py-3 text-right tabular-nums",
                                    idx === 0 ? "font-black text-[#041E42]" : "font-semibold text-[#354B6B]",
                                  )}
                                >
                                  {val !== undefined ? (
                                    idx === 0 ? (
                                      <span className="inline-block rounded-lg border-[1.5px] border-[#041E42] bg-[#FFF000] px-2.5 py-0.5 font-display text-sm font-black text-[#041E42]">
                                        {formatScore(val)}
                                      </span>
                                    ) : (
                                      formatScore(val)
                                    )
                                  ) : (
                                    "—"
                                  )}
                                </td>
                              );
                            })}
                            {activeCutoffYears.length >= 2 ? (
                              <td className="px-4 py-3 text-right tabular-nums">
                                {delta === null ? (
                                  <span className="text-xs text-slate-400">—</span>
                                ) : delta > 0 ? (
                                  <span className="rounded-full border border-rose-300 bg-rose-50 px-2.5 py-0.5 text-xs font-extrabold text-rose-700">
                                    +{formatScore(delta)}
                                  </span>
                                ) : delta < 0 ? (
                                  <span className="rounded-full border border-[#041E42]/30 bg-[#E8F4FF] px-2.5 py-0.5 text-xs font-extrabold text-[#1582E6]">
                                    {formatScore(delta)}
                                  </span>
                                ) : (
                                  <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-bold text-slate-600">
                                    0
                                  </span>
                                )}
                              </td>
                            ) : null}
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </section>
        ) : null}

        {/* --- TAB 5: HỌC PHÍ VÀ HỌC BỔNG --- */}
        {activeTab === "tuition" ? (
          <section
            id="school-panel-tuition"
            role="tabpanel"
            aria-labelledby="school-tab-tuition"
            className="space-y-6"
          >
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
              <div className="rounded-[26px] border-2 border-[#041E42] bg-white p-6 shadow-[5px_5px_0_#041E42] sm:p-8">
                <div className="flex items-center gap-3">
                  <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-xl border-2 border-[#041E42] bg-[#FFF000] text-[#041E42] shadow-[2px_2px_0_#041E42]">
                    <LuCoins className="size-5" aria-hidden />
                  </span>
                  <h2 className="font-display text-2xl font-black text-[#041E42] uppercase">
                    Học phí trung bình tham khảo
                  </h2>
                </div>
                <p className="mt-3 text-sm font-medium text-[#354B6B]">
                  Mức học phí trung bình được tính theo công thức thuật toán chuẩn từ các chương trình đào tạo đã công bố học phí của trường.
                </p>

                <div className="mt-5 rounded-2xl border-2 border-[#041E42] bg-[#E8F4FF] p-5 shadow-[3px_3px_0_#041E42]">
                  <span className="font-display text-xs font-black tracking-wider text-[#041E42] uppercase">
                    Học phí trung bình / năm học
                  </span>
                  <p className="mt-1 font-display text-3xl font-black text-[#041E42] tabular-nums sm:text-4xl">
                    {avgTuition !== null ? formatTuition(avgTuition) : "Đang cập nhật theo đề án mới nhất"}
                  </p>
                  <p className="mt-2 text-xs font-semibold text-[#354B6B]">
                    Mức thu thực tế có thể điều chỉnh theo lộ trình học phí hằng năm do nhà trường công bố.
                  </p>
                </div>
              </div>

              <div className="rounded-[26px] border-2 border-[#041E42] bg-white p-6 shadow-[5px_5px_0_#041E42] sm:p-8">
                <div className="flex items-center gap-3">
                  <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-xl border-2 border-[#041E42] bg-[#28A0FA] text-white shadow-[2px_2px_0_#041E42]">
                    <LuSparkles className="size-5" aria-hidden />
                  </span>
                  <h2 className="font-display text-2xl font-black text-[#041E42] uppercase">
                    Chính sách học bổng &amp; Hỗ trợ
                  </h2>
                </div>

                <div className="mt-4 whitespace-pre-line text-sm font-medium leading-relaxed text-[#354B6B]">
                  {school.scholarships?.trim() ? (
                    <p>{school.scholarships}</p>
                  ) : (
                    <p>
                      Trovio chưa có thông tin học bổng đã xác minh của {school.name}. Vui lòng đối chiếu mục học bổng trong đề án tuyển sinh chính thức của nhà trường.
                    </p>
                  )}
                </div>
              </div>
            </div>

            {tuitionPrograms.length > 0 ? (
              <div className="overflow-hidden rounded-[26px] border-2 border-[#041E42] bg-white shadow-[5px_5px_0_#041E42]">
                <div className="border-b-2 border-[#041E42] bg-[#F8FBFF] px-6 py-4">
                  <h3 className="font-display text-xl font-black text-[#041E42] uppercase">
                    Học phí chi tiết theo chương trình ({tuitionPrograms.length})
                  </h3>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[560px] border-collapse text-left text-sm">
                    <thead>
                      <tr className="border-b-2 border-[#041E42] bg-[#E8F4FF] font-display text-xs font-black tracking-wider text-[#041E42] uppercase">
                        <th className="px-5 py-3">Chương trình đào tạo</th>
                        <th className="px-5 py-3">Hệ đào tạo</th>
                        <th className="px-5 py-3 text-right">Học phí TB / năm</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#041E42]/12">
                      {tuitionPrograms.map(({ program }) => (
                        <tr key={program.id} className="hover:bg-[#F3F8FF]">
                          <td className="px-5 py-3">
                            <Link
                              href={`/chuong-trinh/${program.slug}`}
                              className="font-extrabold text-[#041E42] hover:text-[#1582E6] hover:underline"
                            >
                              {program.name}
                            </Link>
                          </td>
                          <td className="px-5 py-3 text-xs font-semibold text-[#354B6B]">
                            {program.trainingType || "Chương trình chuẩn"}
                          </td>
                          <td className="px-5 py-3 text-right font-extrabold text-[#041E42] tabular-nums">
                            {formatTuition(program.tuitionAvg)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            ) : null}
          </section>
        ) : null}

        {/* --- TAB 6: THÔNG TIN TRƯỜNG --- */}
        {activeTab === "info" ? (
          <section
            id="school-panel-info"
            role="tabpanel"
            aria-labelledby="school-tab-info"
            className="grid grid-cols-1 gap-6 lg:grid-cols-[1.2fr_1fr]"
          >
            <div className="rounded-[26px] border-2 border-[#041E42] bg-white p-6 shadow-[5px_5px_0_#041E42] sm:p-8">
              <div className="flex items-center gap-3">
                <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-xl border-2 border-[#041E42] bg-[#28A0FA] text-white shadow-[2px_2px_0_#041E42]">
                  <LuCompass className="size-5" aria-hidden />
                </span>
                <h2 className="font-display text-2xl font-black text-[#041E42] uppercase">
                  Hồ sơ &amp; kênh thông tin chính thức
                </h2>
              </div>

              <dl className="mt-5 divide-y-2 divide-[#041E42]/10 text-sm">
                <div className="flex flex-wrap items-center justify-between gap-2 py-3 first:pt-0">
                  <dt className="font-semibold text-[#354B6B]">Tên chính thức</dt>
                  <dd className="text-right font-extrabold text-[#041E42]">{school.name}</dd>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 py-3">
                  <dt className="font-semibold text-[#354B6B]">Tên viết tắt</dt>
                  <dd className="font-extrabold text-[#041E42]">{school.shortName}</dd>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 py-3">
                  <dt className="font-semibold text-[#354B6B]">Mã trường quy ước</dt>
                  <dd className="rounded-md border border-[#041E42] bg-[#FFF000] px-2 py-0.5 font-mono font-black text-[#041E42]">{school.code}</dd>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 py-3">
                  <dt className="font-semibold text-[#354B6B]">Loại hình đào tạo</dt>
                  <dd className="font-extrabold text-[#041E42]">{schoolType}</dd>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 py-3">
                  <dt className="font-semibold text-[#354B6B]">Phân loại đơn vị</dt>
                  <dd className="font-extrabold text-[#041E42]">{institution.label}</dd>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 py-3">
                  <dt className="font-semibold text-[#354B6B]">Địa phương &amp; khu vực</dt>
                  <dd className="font-extrabold text-[#041E42]">
                    {school.city ? `${school.city} · ${regionLabel}` : regionLabel}
                  </dd>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 py-3 last:pb-0">
                  <dt className="font-semibold text-[#354B6B]">Website tuyển sinh</dt>
                  <dd>
                    {school.website ? (
                      <a
                        href={school.website}
                        target="_blank"
                        rel="noreferrer noopener"
                        className="inline-flex items-center gap-1 font-extrabold text-[#1582E6] hover:underline"
                      >
                        <span className="break-all">{school.website.replace(/^https?:\/\//, "")}</span>
                        <LuArrowUpRight className="size-4 shrink-0" />
                      </a>
                    ) : (
                      <span className="text-[#354B6B]">Đang cập nhật</span>
                    )}
                  </dd>
                </div>
              </dl>
            </div>

            <div className="rounded-[26px] border-2 border-[#041E42] bg-white p-6 shadow-[5px_5px_0_#041E42] sm:p-7">
              <div className="flex items-center gap-3">
                <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-xl border-2 border-[#041E42] bg-[#FFF000] text-[#041E42] shadow-[2px_2px_0_#041E42]">
                  <LuMapPin className="size-5" aria-hidden />
                </span>
                <h2 className="font-display text-2xl font-black text-[#041E42] uppercase">
                  Hệ thống cơ sở đào tạo
                </h2>
              </div>

              <div className="mt-4 space-y-3">
                {school.campuses && school.campuses.length > 0 ? (
                  school.campuses.map((campus, idx) => (
                    <div
                      key={campus}
                      className="rounded-2xl border-2 border-[#041E42] bg-[#F8FBFF] p-4 shadow-[3px_3px_0_#041E42]"
                    >
                      <span className="inline-flex rounded-full border border-[#041E42] bg-[#FFF000] px-2.5 py-0.5 font-display text-[11px] font-black tracking-wider text-[#041E42] uppercase">
                        {idx === 0 ? "Trụ sở chính" : `Cơ sở đào tạo ${idx + 1}`}
                      </span>
                      <p className="mt-2 text-sm font-bold leading-snug text-[#041E42]">{campus}</p>
                      <a
                        href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${school.name} ${campus}`)}`}
                        target="_blank"
                        rel="noreferrer noopener"
                        className="mt-2.5 inline-flex items-center gap-1 font-display text-xs font-black tracking-wider text-[#1582E6] uppercase hover:underline"
                      >
                        <LuMapPin className="size-3.5" aria-hidden />
                        <span>Xem bản đồ đường đi</span>
                      </a>
                    </div>
                  ))
                ) : (
                  <div className="rounded-2xl border-2 border-[#041E42] bg-[#F3F8FF] p-4 text-sm font-semibold text-[#354B6B]">
                    Địa chỉ tại {school.city || regionLabel}. Vui lòng đối chiếu đề án tuyển sinh chính thức để xem chi tiết từng cơ sở đào tạo.
                  </div>
                )}
              </div>
            </div>
          </section>
        ) : null}

        {/* Chú thích tính chính xác của dữ liệu */}
        <div className="mt-8 flex items-start gap-3 rounded-2xl border-2 border-[#041E42] bg-white p-4 text-xs font-semibold text-[#354B6B] shadow-[3px_3px_0_#041E42]">
          <LuInfo className="mt-0.5 size-4 shrink-0 text-[#28A0FA]" aria-hidden />
          <p>
            Dữ liệu tuyển sinh, điểm chuẩn và học phí được Trovio tổng hợp từ thông tin công bố của <strong className="text-[#041E42]">{school.name}</strong>. Thí sinh nên đối chiếu lại tại cổng tuyển sinh chính thức của trường trước khi đăng ký nguyện vọng.
          </p>
        </div>
      </div>
    </div>
  );
}
