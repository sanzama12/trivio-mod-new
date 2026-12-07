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
import { formatNumber, formatScore, formatTuition, hasTuitionData } from "@/lib/format";
import { classifySchoolInstitution } from "@/lib/school-compare-utils";
import { SchoolLogo } from "@/components/school/school-logo";
import { SchoolProgramsExplorer } from "@/components/school/school-programs-explorer";
import { buttonClass } from "@/components/ui/button";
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

  // Danh sách nhóm ngành (hiển thị tên tiếng Việt đầy đủ)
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

  // Phương thức xét tuyển (kèm số chương trình áp dụng)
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

  // Tổ hợp xét tuyển & số chương trình chấp nhận từng tổ hợp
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

  // Phân loại hệ/chương trình đào tạo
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

  // Khung học phí
  const tuitionPrograms = useMemo(
    () => programs.filter(({ program }) => hasTuitionData(program.tuitionMin, program.tuitionMax)),
    [programs],
  );
  const minTuition = tuitionPrograms.length > 0 ? Math.min(...tuitionPrograms.map((p) => p.program.tuitionMin)) : null;
  const maxTuition = tuitionPrograms.length > 0 ? Math.max(...tuitionPrograms.map((p) => p.program.tuitionMax)) : null;

  // Năm điểm chuẩn THPT & học bạ thực tế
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

  // Lọc bảng điểm chuẩn nhiều năm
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

  return (
    <div className="w-full">
      {/* ======================================================== */}
      {/* 1. HERO BANNER + THANH ĐIỀU HƯỚNG 6 TAB */}
      {/* ======================================================== */}
      <section className="relative overflow-hidden rounded-3xl border border-[#CFDFE2] bg-white shadow-xs">
        {/* Ảnh nền bìa trường học */}
        <div className="relative h-32 w-full overflow-hidden bg-gradient-to-r from-[#073A3B] to-[#0F4F50] sm:h-40">
          {school.coverUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={school.coverUrl}
              alt={`Ảnh khuôn viên ${school.name}`}
              className="h-full w-full object-cover opacity-35"
              loading="eager"
              decoding="async"
              referrerPolicy="no-referrer"
            />
          ) : (
            <div className="absolute inset-0 bg-[#0F4F50]/30" />
          )}
          <span aria-hidden="true" className="absolute inset-0 bg-gradient-to-t from-black/55 via-transparent to-transparent" />
        </div>

        {/* Khối nhận diện trường học & nút hành động */}
        <div className="relative px-5 pb-6 pt-0 sm:px-8">
          <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
            <div className="flex items-end gap-4 sm:gap-5">
              <div className="relative -mt-12 flex size-24 shrink-0 items-center justify-center rounded-2xl border-4 border-white bg-white p-1 shadow-md sm:-mt-14 sm:size-28">
                <SchoolLogo school={school} size="lg" className="size-full rounded-xl" />
              </div>

              <div className="min-w-0 pt-5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-md bg-[#E8FAE8] px-2.5 py-0.5 text-xs font-bold tracking-wide text-[#287E29]">
                    Mã: {school.code}
                  </span>
                  <span className="rounded-md bg-[#F3F9FA] px-2.5 py-0.5 text-xs font-semibold text-[#0F4F50]">
                    {schoolType}
                  </span>
                  {institution.kind !== "truong-dai-hoc" && (
                    <span className="rounded-md bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-800">
                      {institution.label}
                    </span>
                  )}
                  <span className="rounded-md bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-700">
                    {school.city || regionLabel}
                  </span>
                </div>

                <h1 className="mt-2 text-2xl font-bold tracking-tight text-[#073A3B] sm:text-3xl md:text-4xl">
                  {school.name}
                </h1>
                <p className="mt-0.5 text-sm font-semibold text-slate-600">
                  Tên viết tắt: <span className="text-slate-800">{school.shortName}</span>
                  {school.founded > 0 ? ` · Thành lập năm ${school.founded}` : ""}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 sm:self-end">
              {school.website ? (
                <a
                  href={school.website}
                  target="_blank"
                  rel="noreferrer noopener"
                  className={buttonClass({ variant: "secondary" })}
                >
                  <LuExternalLink className="size-4 text-slate-600" />
                  <span>Cổng tuyển sinh</span>
                </a>
              ) : null}

              <button
                type="button"
                onClick={handleToggleCompareSchool}
                aria-pressed={schoolComparing}
                className={buttonClass({ variant: schoolComparing ? "primary" : "secondary" })}
              >
                <LuScale className="size-4" />
                <span>{schoolComparing ? "Đang so sánh" : "So sánh trường"}</span>
              </button>

              <button
                type="button"
                onClick={handleToggleSaveSchool}
                className={buttonClass({ variant: "secondary" })}
              >
                <LuHeart className={cn("size-4", schoolSaved && "fill-current text-rose-500")} />
                <span>{schoolSaved ? "Đã lưu" : "Lưu"}</span>
              </button>

              <button
                aria-label="Sao chép liên kết"
                type="button"
                onClick={handleShare}
                title="Sao chép liên kết"
                className={buttonClass({ variant: "secondary", size: "icon" })}
              >
                {copied ? <LuCheck className="size-4.5 text-emerald-600" /> : <LuShare2 className="size-4.5" />}
              </button>
            </div>
          </div>
        </div>

        {/* Thanh 6 tab điều hướng ngang ngay chân khối Hero */}
        <div
          id="school-detail-tabs"
          className="scroll-mt-20 border-t border-[#E8F1F2] bg-white px-4 sm:px-8"
        >
          <nav
            role="tablist"
            aria-label="Điều hướng chi tiết trường"
            className="-mb-px flex items-center gap-5 overflow-x-auto sm:gap-7"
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
                    "inline-flex shrink-0 cursor-pointer items-center gap-2 border-b-[2.5px] py-3.5 text-sm whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-[#073A3B]",
                    isActive
                      ? "border-[#073A3B] font-extrabold text-[#073A3B]"
                      : "border-transparent font-medium text-slate-600 hover:border-[#CFDFE2] hover:text-[#073A3B]",
                  )}
                >
                  <span>{tab.label}</span>
                  {typeof tab.count === "number" ? (
                    <span
                      className={cn(
                        "rounded-full px-2 py-0.5 text-[11px] font-bold tabular-nums",
                        isActive ? "bg-[#E8FAE8] text-[#287E29]" : "bg-[#F3F9FA] text-slate-600",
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
      </section>

      {/* ======================================================== */}
      {/* 2. NỘI DUNG TỪNG TAB (HIỂN THỊ ĐÚNG DỮ LIỆU, KHÔNG LẶP) */}
      {/* ======================================================== */}

      {/* --- TAB 1: TỔNG QUAN --- */}
      {activeTab === "overview" ? (
        <section
          id="school-panel-overview"
          role="tabpanel"
          aria-labelledby="school-tab-overview"
          className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-[1.55fr_1fr]"
        >
          {/* Giới thiệu & Thế mạnh đào tạo */}
          <div className="rounded-3xl border border-[#CFDFE2] bg-white p-6 shadow-xs sm:p-8">
            <h2 className="flex items-center gap-2 text-lg font-extrabold text-[#073A3B]">
              <LuBuilding2 className="size-5 text-[#0F4F50]" aria-hidden />
              <span>Giới thiệu tổng quan</span>
            </h2>
            <p className="mt-4 whitespace-pre-line text-[15px] leading-relaxed text-slate-700">
              {school.description?.trim()
                ? school.description
                : `${school.name} (mã trường: ${school.code}) là ${schoolType === "Công lập" ? "trường công lập" : schoolType.toLowerCase()} tại ${school.city || regionLabel}. Trường hiện đào tạo ${majorCount} ngành với ${programs.length} chương trình tuyển sinh${minTuition !== null && maxTuition !== null ? `, mức học phí tham khảo ${formatTuition(minTuition, maxTuition)}` : ""}.`}
            </p>

            {school.highlight?.trim() ? (
              <div className="mt-6 rounded-2xl border border-amber-200 bg-amber-50/70 p-4 sm:p-5">
                <div className="flex items-center gap-2 text-xs font-bold tracking-wider text-amber-800 uppercase">
                  <LuSparkles className="size-4 text-amber-600" aria-hidden />
                  <span>Điểm nổi bật & Thế mạnh đào tạo</span>
                </div>
                <p className="mt-2 text-sm font-semibold leading-relaxed text-amber-950 sm:text-base">
                  {school.highlight}
                </p>
              </div>
            ) : null}

            {majorGroups.length > 0 ? (
              <div className="mt-6 border-t border-[#E8F1F2] pt-5">
                <div className="flex items-center justify-between gap-3">
                  <h3 className="text-sm font-bold text-[#073A3B]">Lĩnh vực đào tạo chính</h3>
                  <button
                    type="button"
                    onClick={() => switchTab("programs")}
                    className="inline-flex cursor-pointer items-center gap-1 text-xs font-bold text-[#287E29] hover:underline"
                  >
                    <span>Xem toàn bộ {programs.length} chương trình</span>
                    <LuArrowRight className="size-3.5" aria-hidden />
                  </button>
                </div>
                <div className="mt-3 flex flex-wrap gap-2">
                  {majorGroups.map((g) => (
                    <button
                      key={g.id}
                      type="button"
                      onClick={() => {
                        setPendingGroupFilter(g.id);
                        switchTab("programs");
                      }}
                      className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-[#CFDFE2] bg-[#F3F9FA] px-3 py-1.5 text-xs font-semibold text-[#073A3B] transition-colors hover:border-[#57D061] hover:bg-[#E8FAE8]"
                    >
                      <span>{g.name}</span>
                      <span className="font-bold text-[#0F4F50] tabular-nums">({g.count})</span>
                    </button>
                  ))}
                </div>
              </div>
            ) : null}
          </div>

          {/* Tóm tắt nhanh các mục chi tiết kèm liên kết chuyển tab */}
          <aside className="rounded-3xl border border-[#CFDFE2] bg-white p-6 shadow-xs sm:p-7">
            <h2 className="text-base font-extrabold text-[#073A3B]">Tóm tắt tuyển sinh</h2>
            <p className="mt-1 text-xs text-slate-600">
              Chọn từng mục để mở bảng dữ liệu chi tiết tương ứng.
            </p>

            <dl className="mt-5 divide-y divide-[#E8F1F2] text-sm">
              <div className="flex items-start justify-between gap-4 py-3.5 first:pt-0">
                <div>
                  <dt className="text-xs font-semibold text-slate-500">
                    {latestThptYear ? `Điểm chuẩn THPT ${latestThptYear}` : "Điểm chuẩn THPT"}
                  </dt>
                  <dd className="mt-0.5 text-base font-extrabold text-[#073A3B] tabular-nums">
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
                  className="mt-1 shrink-0 cursor-pointer text-xs font-bold text-[#287E29] hover:underline"
                >
                  Xem bảng →
                </button>
              </div>

              <div className="flex items-start justify-between gap-4 py-3.5">
                <div>
                  <dt className="text-xs font-semibold text-slate-500">Quy mô đào tạo</dt>
                  <dd className="mt-0.5 text-base font-extrabold text-[#073A3B] tabular-nums">
                    {majorCount} ngành · {programs.length} chương trình
                  </dd>
                </div>
                <button
                  type="button"
                  onClick={() => switchTab("programs")}
                  className="mt-1 shrink-0 cursor-pointer text-xs font-bold text-[#287E29] hover:underline"
                >
                  Danh sách →
                </button>
              </div>

              <div className="flex items-start justify-between gap-4 py-3.5">
                <div>
                  <dt className="text-xs font-semibold text-slate-500">Phương thức xét tuyển</dt>
                  <dd className="mt-0.5 text-base font-extrabold text-[#073A3B] tabular-nums">
                    {admissionMethods.length > 0 ? `${admissionMethods.length} phương thức` : "Theo đề án"}
                  </dd>
                </div>
                <button
                  type="button"
                  onClick={() => switchTab("admission")}
                  className="mt-1 shrink-0 cursor-pointer text-xs font-bold text-[#287E29] hover:underline"
                >
                  Đề án →
                </button>
              </div>

              <div className="flex items-start justify-between gap-4 py-3.5">
                <div>
                  <dt className="text-xs font-semibold text-slate-500">Học phí tham khảo</dt>
                  <dd className="mt-0.5 text-base font-extrabold text-[#073A3B] tabular-nums">
                    {minTuition !== null && maxTuition !== null
                      ? formatTuition(minTuition, maxTuition)
                      : "Theo đề án"}
                  </dd>
                </div>
                <button
                  type="button"
                  onClick={() => switchTab("tuition")}
                  className="mt-1 shrink-0 cursor-pointer text-xs font-bold text-[#287E29] hover:underline"
                >
                  Chi tiết →
                </button>
              </div>

              <div className="flex items-start justify-between gap-4 py-3.5 last:pb-0">
                <div>
                  <dt className="text-xs font-semibold text-slate-500">Cơ sở & liên hệ</dt>
                  <dd className="mt-0.5 text-base font-extrabold text-[#073A3B]">
                    {school.campuses && school.campuses.length > 0
                      ? `${school.campuses.length} cơ sở tại ${school.city || regionLabel}`
                      : school.city || regionLabel}
                  </dd>
                </div>
                <button
                  type="button"
                  onClick={() => switchTab("info")}
                  className="mt-1 shrink-0 cursor-pointer text-xs font-bold text-[#287E29] hover:underline"
                >
                  Thông tin →
                </button>
              </div>
            </dl>
          </aside>
        </section>
      ) : null}

      {/* --- TAB 2: NGÀNH ĐÀO TẠO (THANH TÌM KIẾM + BỘ LỌC GIỐNG PHẦN TÌM TRƯỜNG) --- */}
      {activeTab === "programs" ? (
        <section
          id="school-panel-programs"
          role="tabpanel"
          aria-labelledby="school-tab-programs"
          className="mt-6"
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
          className="mt-6 space-y-6"
        >
          {/* Các phương thức xét tuyển */}
          <div className="rounded-3xl border border-[#CFDFE2] bg-white p-6 shadow-xs sm:p-8">
            <h2 className="flex items-center gap-2 text-lg font-extrabold text-[#073A3B]">
              <LuCalendarCheck className="size-5 text-[#287E29]" aria-hidden />
              <span>Phương thức xét tuyển áp dụng</span>
            </h2>
            <p className="mt-1.5 max-w-3xl text-sm text-slate-600">
              Tổng hợp từ danh mục chương trình tuyển sinh của {school.name}.
            </p>

            {admissionMethods.length > 0 ? (
              <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-2">
                {admissionMethods.map((method, index) => (
                  <div
                    key={method.name}
                    className="rounded-2xl border border-[#CFDFE2] bg-[#F3F9FA]/70 p-5"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <span className="flex size-7 shrink-0 items-center justify-center rounded-lg bg-[#073A3B] text-xs font-extrabold text-[#96D962]">
                          {index + 1}
                        </span>
                        <h3 className="text-base font-bold leading-snug text-[#073A3B]">
                          {method.name}
                        </h3>
                      </div>
                      <span className="shrink-0 rounded-full bg-white px-2.5 py-0.5 text-[11px] font-bold text-[#0F4F50] tabular-nums">
                        {method.count} CT
                      </span>
                    </div>
                    <p className="mt-3 text-sm leading-relaxed text-slate-700">{method.desc}</p>
                    {method.requirement ? (
                      <p className="mt-2 border-t border-[#E8F1F2] pt-2 text-xs font-medium text-slate-600">
                        Điều kiện / lưu ý: {method.requirement}
                      </p>
                    ) : null}
                  </div>
                ))}
              </div>
            ) : (
              <p className="mt-4 rounded-2xl bg-[#F3F9FA] p-4 text-sm text-slate-600">
                Thông tin chi tiết về các phương thức xét tuyển đang được cập nhật theo đề án mới nhất của trường.
              </p>
            )}
          </div>

          {/* Tổ hợp xét tuyển & Hệ đào tạo */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1.5fr_1fr]">
            <div className="rounded-3xl border border-[#CFDFE2] bg-white p-6 shadow-xs sm:p-7">
              <h3 className="flex items-center gap-2 text-base font-extrabold text-[#073A3B]">
                <LuBookOpen className="size-4.5 text-[#0F4F50]" aria-hidden />
                <span>Tổ hợp môn xét tuyển ({comboStats.length})</span>
              </h3>
              {comboStats.length > 0 ? (
                <div className="mt-4 flex flex-wrap gap-2">
                  {comboStats.map((item) => (
                    <span
                      key={item.code}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-[#CFDFE2] bg-[#F3F9FA] px-3 py-1.5 text-xs"
                    >
                      <strong className="font-mono font-extrabold text-[#073A3B]">{item.code}</strong>
                      <span className="text-slate-500 tabular-nums">· {item.count} CT</span>
                    </span>
                  ))}
                </div>
              ) : (
                <p className="mt-3 text-sm text-slate-600">
                  Trường chủ yếu sử dụng các phương thức xét tuyển riêng hoặc đang cập nhật danh sách tổ hợp.
                </p>
              )}
            </div>

            <div className="rounded-3xl border border-[#CFDFE2] bg-white p-6 shadow-xs sm:p-7">
              <h3 className="text-base font-extrabold text-[#073A3B]">Loại hình chương trình</h3>
              {trainingTypeStats.length > 0 ? (
                <ul className="mt-4 divide-y divide-[#E8F1F2] text-sm">
                  {trainingTypeStats.map((t) => (
                    <li key={t.label} className="flex items-center justify-between py-2.5 first:pt-0 last:pb-0">
                      <span className="font-medium text-slate-700">{t.label}</span>
                      <span className="rounded-full bg-[#E8FAE8] px-2.5 py-0.5 text-xs font-bold text-[#287E29] tabular-nums">
                        {t.count} CT
                      </span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-3 text-sm text-slate-600">Chưa có phân loại chương trình.</p>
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
          className="mt-6 space-y-5"
        >
          <div className="flex flex-col gap-3 rounded-2xl border border-[#CFDFE2] bg-white p-4 shadow-xs sm:flex-row sm:items-center sm:justify-between">
            <div className="relative flex-1">
              <label htmlFor={cutoffSearchId} className="sr-only">
                Tìm ngành trong bảng điểm chuẩn
              </label>
              <LuSearch className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-slate-500" />
              <input
                id={cutoffSearchId}
                type="text"
                value={cutoffSearch}
                onChange={(e) => setCutoffSearch(e.target.value)}
                placeholder="Lọc nhanh tên ngành, mã xét tuyển hoặc tổ hợp..."
                className="w-full rounded-xl border border-[#CFDFE2] bg-[#F3F9FA] py-2.5 pr-12 pl-10 text-sm text-slate-800 placeholder:text-slate-500 focus:border-[#0F4F50] focus:bg-white focus:outline-none"
              />
              {cutoffSearch ? (
                <button
                  aria-label="Xóa từ khóa lọc điểm chuẩn"
                  type="button"
                  onClick={() => setCutoffSearch("")}
                  className="absolute top-1/2 right-2 inline-flex size-9 -translate-y-1/2 cursor-pointer items-center justify-center rounded-lg text-slate-500 hover:text-slate-800"
                >
                  <LuX className="size-4" />
                </button>
              ) : null}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {hocbaYears.length > 0 ? (
                <div className="inline-flex rounded-xl border border-[#CFDFE2] bg-[#F3F9FA] p-1">
                  <button
                    type="button"
                    onClick={() => setCutoffMethod("thpt")}
                    className={cn(
                      "cursor-pointer rounded-lg px-3 py-1 text-xs font-bold transition-colors",
                      cutoffMethod === "thpt" ? "bg-[#073A3B] text-white" : "text-slate-600 hover:text-[#073A3B]",
                    )}
                  >
                    Điểm thi THPT
                  </button>
                  <button
                    type="button"
                    onClick={() => setCutoffMethod("hocba")}
                    className={cn(
                      "cursor-pointer rounded-lg px-3 py-1 text-xs font-bold transition-colors",
                      cutoffMethod === "hocba" ? "bg-[#073A3B] text-white" : "text-slate-600 hover:text-[#073A3B]",
                    )}
                  >
                    Xét học bạ
                  </button>
                </div>
              ) : null}

              {cutoffMethod === "thpt" && latestThptRange && latestThptYear ? (
                <span className="inline-flex items-center gap-1.5 rounded-xl border border-[#C9F7CE] bg-[#E8FAE8] px-3 py-1.5 text-xs font-bold text-[#287E29] tabular-nums">
                  <LuTrendingUp className="size-3.5" aria-hidden />
                  <span>
                    {latestThptYear}: {formatScore(latestThptRange.min)} – {formatScore(latestThptRange.max)} điểm
                  </span>
                </span>
              ) : null}
            </div>
          </div>

          {activeCutoffYears.length === 0 ? (
            <div className="rounded-3xl border border-[#CFDFE2] bg-white p-10 text-center shadow-xs">
              <LuTrendingUp className="mx-auto size-10 text-slate-400" />
              <h2 className="mt-3 text-base font-bold text-[#073A3B]">Chưa có dữ liệu điểm chuẩn công bố</h2>
              <p className="mt-1 text-sm text-slate-600">
                Bảng điểm chuẩn của {school.name} đang được cập nhật theo thông báo chính thức từ nhà trường.
              </p>
            </div>
          ) : (
            <div className="overflow-hidden rounded-3xl border border-[#CFDFE2] bg-white shadow-xs">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[680px] border-collapse text-left text-sm">
                  <thead>
                    <tr className="border-b border-[#CFDFE2] bg-[#F3F9FA] text-xs font-extrabold tracking-wide text-[#073A3B] uppercase">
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
                  <tbody className="divide-y divide-[#E8F1F2]">
                    {cutoffRows.length === 0 ? (
                      <tr>
                        <td
                          colSpan={3 + activeCutoffYears.length + (activeCutoffYears.length >= 2 ? 1 : 0)}
                          className="px-4 py-10 text-center text-sm text-slate-500"
                        >
                          Không có ngành nào khớp với từ khóa &ldquo;{cutoffSearch}&rdquo;.
                        </td>
                      </tr>
                    ) : (
                      cutoffRows.map(({ program, byYear, delta }) => (
                        <tr key={program.id} className="transition-colors hover:bg-[#F3F9FA]/60">
                          <td className="whitespace-nowrap px-4 py-3.5 font-mono text-sm font-bold text-[#0F4F50] tabular-nums">
                            {program.admissionCode || "—"}
                          </td>
                          <td className="px-4 py-3.5">
                            <Link
                              href={`/chuong-trinh/${program.slug}`}
                              className="text-[15px] font-bold text-[#073A3B] hover:text-[#287E29] hover:underline"
                            >
                              {program.name}
                            </Link>
                            {program.trainingType ? (
                              <span className="ml-2 inline-block rounded bg-[#F3F9FA] px-2 py-0.5 text-xs font-medium text-slate-600">
                                {program.trainingType}
                              </span>
                            ) : null}
                          </td>
                          <td className="px-4 py-3 text-xs text-slate-600">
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
                                  idx === 0 ? "font-extrabold text-[#287E29]" : "font-semibold text-slate-700",
                                )}
                              >
                                {val !== undefined ? formatScore(val) : "—"}
                              </td>
                            );
                          })}
                          {activeCutoffYears.length >= 2 ? (
                            <td className="px-4 py-3 text-right tabular-nums">
                              {delta === null ? (
                                <span className="text-xs text-slate-400">—</span>
                              ) : delta > 0 ? (
                                <span className="rounded-md bg-rose-50 px-2 py-0.5 text-xs font-bold text-rose-700">
                                  +{formatScore(delta)}
                                </span>
                              ) : delta < 0 ? (
                                <span className="rounded-md bg-[#E8FAE8] px-2 py-0.5 text-xs font-bold text-[#287E29]">
                                  {formatScore(delta)}
                                </span>
                              ) : (
                                <span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-bold text-slate-600">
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
          className="mt-6 space-y-6"
        >
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <div className="rounded-3xl border border-[#CFDFE2] bg-white p-6 shadow-xs sm:p-8">
              <h2 className="flex items-center gap-2 text-lg font-extrabold text-[#073A3B]">
                <LuCoins className="size-5 text-amber-600" aria-hidden />
                <span>Khung học phí tham khảo</span>
              </h2>
              <p className="mt-2 text-sm text-slate-600">
                Mức học phí thay đổi theo số tín chỉ đăng ký và loại hình chương trình (chuẩn, chất lượng cao, liên kết).
              </p>

              <div className="mt-5 rounded-2xl border border-[#CFDFE2] bg-[#F3F9FA] p-5">
                <span className="text-xs font-bold tracking-wide text-[#0F4F50] uppercase">
                  Học phí dao động / năm học
                </span>
                <p className="mt-1 text-2xl font-extrabold text-[#073A3B] tabular-nums sm:text-3xl">
                  {minTuition !== null && maxTuition !== null
                    ? formatTuition(minTuition, maxTuition)
                    : "Đang cập nhật theo đề án mới nhất"}
                </p>
                <p className="mt-2 text-xs text-slate-600">
                  Mức thu thực tế có thể điều chỉnh theo lộ trình học phí hằng năm do nhà trường công bố.
                </p>
              </div>
            </div>

            <div className="rounded-3xl border border-[#CFDFE2] bg-white p-6 shadow-xs sm:p-8">
              <h2 className="flex items-center gap-2 text-lg font-extrabold text-[#073A3B]">
                <LuSparkles className="size-5 text-[#287E29]" aria-hidden />
                <span>Chính sách học bổng & Hỗ trợ tài chính</span>
              </h2>

              <div className="mt-4 whitespace-pre-line text-sm leading-relaxed text-slate-700">
                {school.scholarships?.trim() ? (
                  <p>{school.scholarships}</p>
                ) : (
                  <p className="text-slate-600">
                    Trovio chưa có thông tin học bổng đã xác minh của {school.name}. Vui lòng đối chiếu mục học bổng trong đề án tuyển sinh chính thức của nhà trường.
                  </p>
                )}
              </div>
            </div>
          </div>

          {tuitionPrograms.length > 0 ? (
            <div className="overflow-hidden rounded-3xl border border-[#CFDFE2] bg-white shadow-xs">
              <div className="border-b border-[#E8F1F2] px-6 py-4">
                <h3 className="text-base font-extrabold text-[#073A3B]">
                  Học phí chi tiết theo chương trình ({tuitionPrograms.length})
                </h3>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[560px] border-collapse text-left text-sm">
                  <thead>
                    <tr className="border-b border-[#CFDFE2] bg-[#F3F9FA] text-xs font-extrabold tracking-wide text-[#073A3B] uppercase">
                      <th className="px-5 py-3">Chương trình đào tạo</th>
                      <th className="px-5 py-3">Hệ đào tạo</th>
                      <th className="px-5 py-3 text-right">Học phí / năm</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E8F1F2]">
                    {tuitionPrograms.map(({ program }) => (
                      <tr key={program.id} className="hover:bg-[#F3F9FA]/60">
                        <td className="px-5 py-3">
                          <Link
                            href={`/chuong-trinh/${program.slug}`}
                            className="font-bold text-[#073A3B] hover:text-[#287E29] hover:underline"
                          >
                            {program.name}
                          </Link>
                        </td>
                        <td className="px-5 py-3 text-xs font-medium text-slate-600">
                          {program.trainingType || "Chương trình chuẩn"}
                        </td>
                        <td className="px-5 py-3 text-right font-bold text-[#073A3B] tabular-nums">
                          {formatTuition(program.tuitionMin, program.tuitionMax)}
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
          className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-[1.2fr_1fr]"
        >
          {/* Hồ sơ pháp lý & kênh thông tin chính thức */}
          <div className="rounded-3xl border border-[#CFDFE2] bg-white p-6 shadow-xs sm:p-8">
            <h2 className="flex items-center gap-2 text-lg font-extrabold text-[#073A3B]">
              <LuCompass className="size-5 text-[#287E29]" aria-hidden />
              <span>Hồ sơ & kênh thông tin chính thức</span>
            </h2>

            <dl className="mt-5 divide-y divide-[#E8F1F2] text-sm">
              <div className="flex flex-wrap items-center justify-between gap-2 py-3 first:pt-0">
                <dt className="text-slate-600">Tên chính thức</dt>
                <dd className="text-right font-bold text-[#073A3B]">{school.name}</dd>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 py-3">
                <dt className="text-slate-600">Tên viết tắt</dt>
                <dd className="font-bold text-[#073A3B]">{school.shortName}</dd>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 py-3">
                <dt className="text-slate-600">Mã trường quy ước</dt>
                <dd className="font-mono font-extrabold text-[#073A3B]">{school.code}</dd>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 py-3">
                <dt className="text-slate-600">Loại hình đào tạo</dt>
                <dd className="font-bold text-[#073A3B]">{schoolType}</dd>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 py-3">
                <dt className="text-slate-600">Phân loại đơn vị</dt>
                <dd className="font-bold text-[#073A3B]">{institution.label}</dd>
              </div>
              {school.founded > 0 ? (
                <div className="flex flex-wrap items-center justify-between gap-2 py-3">
                  <dt className="text-slate-600">Năm thành lập</dt>
                  <dd className="font-bold text-[#073A3B] tabular-nums">{school.founded}</dd>
                </div>
              ) : null}
              {school.students > 0 ? (
                <div className="flex flex-wrap items-center justify-between gap-2 py-3">
                  <dt className="text-slate-600">Quy mô sinh viên</dt>
                  <dd className="font-bold text-[#073A3B] tabular-nums">{formatNumber(school.students)}+</dd>
                </div>
              ) : null}
              <div className="flex flex-wrap items-center justify-between gap-2 py-3">
                <dt className="text-slate-600">Địa phương & khu vực</dt>
                <dd className="font-bold text-[#073A3B]">
                  {school.city ? `${school.city} · ${regionLabel}` : regionLabel}
                </dd>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 py-3 last:pb-0">
                <dt className="text-slate-600">Website tuyển sinh</dt>
                <dd>
                  {school.website ? (
                    <a
                      href={school.website}
                      target="_blank"
                      rel="noreferrer noopener"
                      className="inline-flex items-center gap-1 font-bold text-[#287E29] hover:underline"
                    >
                      <span className="break-all">{school.website.replace(/^https?:\/\//, "")}</span>
                      <LuArrowUpRight className="size-4 shrink-0" />
                    </a>
                  ) : (
                    <span className="text-slate-500">Đang cập nhật</span>
                  )}
                </dd>
              </div>
            </dl>
          </div>

          {/* Hệ thống cơ sở đào tạo */}
          <div className="rounded-3xl border border-[#CFDFE2] bg-white p-6 shadow-xs sm:p-7">
            <h2 className="flex items-center gap-2 text-lg font-extrabold text-[#073A3B]">
              <LuMapPin className="size-5 text-rose-500" aria-hidden />
              <span>Hệ thống cơ sở đào tạo</span>
            </h2>

            <div className="mt-4 space-y-3">
              {school.campuses && school.campuses.length > 0 ? (
                school.campuses.map((campus, idx) => (
                  <div
                    key={campus}
                    className="rounded-2xl border border-[#CFDFE2] bg-[#F3F9FA] p-4 transition-colors hover:border-[#57D061]"
                  >
                    <p className="text-xs font-bold tracking-wide text-[#0F4F50] uppercase">
                      {idx === 0 ? "Trụ sở chính" : `Cơ sở đào tạo ${idx + 1}`}
                    </p>
                    <p className="mt-1 text-sm font-semibold leading-snug text-[#073A3B]">{campus}</p>
                    <a
                      href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${school.name} ${campus}`)}`}
                      target="_blank"
                      rel="noreferrer noopener"
                      className="mt-2.5 inline-flex items-center gap-1 text-xs font-bold text-[#287E29] hover:underline"
                    >
                      <LuMapPin className="size-3.5" aria-hidden />
                      <span>Xem bản đồ đường đi</span>
                    </a>
                  </div>
                ))
              ) : (
                <div className="rounded-2xl bg-[#F3F9FA] p-4 text-sm text-slate-600">
                  Địa chỉ tại {school.city || regionLabel}. Vui lòng đối chiếu đề án tuyển sinh chính thức để xem chi tiết từng cơ sở đào tạo.
                </div>
              )}
            </div>
          </div>
        </section>
      ) : null}

      {/* Chú thích tính chính xác của dữ liệu */}
      <div className="mt-8 flex items-start gap-2.5 rounded-2xl border border-[#CFDFE2] bg-white p-4 text-xs text-slate-600">
        <LuInfo className="mt-0.5 size-4 shrink-0 text-[#0F4F50]" aria-hidden />
        <p>
          Dữ liệu tuyển sinh, điểm chuẩn và học phí được Trovio tổng hợp từ thông tin công bố của {school.name}. Thí sinh nên đối chiếu lại tại cổng tuyển sinh chính thức của trường trước khi đăng ký nguyện vọng.
        </p>
      </div>
    </div>
  );
}
