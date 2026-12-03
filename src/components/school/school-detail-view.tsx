"use client";

import { buttonClass } from "@/components/ui/button";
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
  LuFilter,
  LuGraduationCap,
  LuHeart,
  LuInfo,
  LuLayers,
  LuMapPin,
  LuScale,
  LuSearch,
  LuShare2,
  LuSparkles,
  LuTrendingUp,
  LuUsers,
  LuX,
} from "react-icons/lu";
import type { School } from "@/domain/types";
import type { ProgramView } from "@/services/program.service";
import { REGION_LABELS, SCHOOL_TYPE_LABELS } from "@/services/program.filters";
import { formatNumber, formatScore, formatTuition, hasTuitionData } from "@/lib/format";
import { SchoolLogo } from "@/components/school/school-logo";
import { MAX_COMPARE, useTrovio } from "@/stores/trovio-store";
import { classifySchoolInstitution } from "@/lib/school-compare-utils";
import { useToast } from "@/components/ui/toast";
import { cn } from "@/lib/cn";

interface SchoolDetailViewProps {
  school: School;
  programs: ProgramView[];
}

type TabKey = "programs" | "admission" | "tuition";

export function SchoolDetailView({ school, programs }: SchoolDetailViewProps) {
  const [activeTab, setActiveTab] = useState<TabKey>("programs");
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedGroup, setSelectedGroup] = useState<string>("all");
  const [copied, setCopied] = useState(false);
  const searchInputId = useId();

  const { isSaved, toggleSaved, inSchoolCompare, toggleSchoolCompare, schoolCompare, hydrated } = useTrovio();
  const toast = useToast();
  const schoolSaved = hydrated && isSaved(`school:${school.id}`);
  const schoolComparing = hydrated && inSchoolCompare(school.id);
  const institution = classifySchoolInstitution(school);

  const handleToggleCompareSchool = () => {
    const res = toggleSchoolCompare(school.id);
    if (res === "added") {
      toast(`Đã thêm ${school.shortName || school.name} vào so sánh trường (${schoolCompare.length + 1}/${MAX_COMPARE})`, "success");
    } else if (res === "removed") {
      toast(`Đã bỏ ${school.shortName || school.name} khỏi so sánh trường`, "info");
    } else {
      toast(`Chỉ so sánh tối đa ${MAX_COMPARE} trường đại học cùng lúc. Hãy bỏ bớt 1 trường để thêm mới.`, "warning");
    }
  };

  const handleToggleSaveSchool = () => {
    const added = toggleSaved(`school:${school.id}`);
    toast(added ? `Đã lưu trường ${school.name}` : `Đã bỏ lưu trường ${school.name}`, "success");
  };

  const handleShare = async () => {
    if (typeof window !== "undefined") {
      try {
        await navigator.clipboard.writeText(window.location.href);
        setCopied(true);
        toast("Đã sao chép liên kết trường vào bộ nhớ tạm", "success");
        setTimeout(() => setCopied(false), 2500);
      } catch {
        toast("Không thể sao chép liên kết", "error");
      }
    }
  };

  // Trích xuất danh sách các nhóm ngành có mặt tại trường
  const majorGroups = useMemo(() => {
    const map = new Map<string, { id: string; name: string; count: number }>();
    for (const p of programs) {
      const gId = p.major.groupId || "khac";
      const gName = p.major.name ? p.major.groupId : "Khác";
      if (!map.has(gId)) {
        map.set(gId, { id: gId, name: p.major.groupId, count: 0 });
      }
      map.get(gId)!.count += 1;
    }
    return Array.from(map.values());
  }, [programs]);

  // Trích xuất các phương thức xét tuyển
  const admissionMethods = useMemo(() => {
    const methodsMap = new Map<string, { name: string; desc: string }>();
    for (const p of programs) {
      for (const m of p.program.methods || []) {
        if (!methodsMap.has(m.name)) {
          methodsMap.set(m.name, {
            name: m.name,
            desc: m.desc ? m.desc.replace(/ Điểm chuẩn \d{4}.*$/, "") : "Phương thức xét tuyển của trường.",
          });
        }
      }
    }
    return Array.from(methodsMap.values());
  }, [programs]);

  // Tính toán khung học phí
  const tuitionPrograms = useMemo(() => {
    return programs.filter(({ program }) => hasTuitionData(program.tuitionMin, program.tuitionMax));
  }, [programs]);

  const minTuition = tuitionPrograms.length > 0 ? Math.min(...tuitionPrograms.map((p) => p.program.tuitionMin)) : null;
  const maxTuition = tuitionPrograms.length > 0 ? Math.max(...tuitionPrograms.map((p) => p.program.tuitionMax)) : null;

  // Lọc chương trình đào tạo
  const filteredPrograms = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return programs.filter(({ program, major }) => {
      if (selectedGroup !== "all" && major.groupId !== selectedGroup) return false;
      if (!q) return true;
      const name = program.name.toLowerCase();
      const code = (program.admissionCode || "").toLowerCase();
      const majorName = major.name.toLowerCase();
      const combos = (program.combos || []).join(" ").toLowerCase();
      return name.includes(q) || code.includes(q) || majorName.includes(q) || combos.includes(q);
    });
  }, [programs, searchQuery, selectedGroup]);

  const majorCount = new Set(programs.map(({ major }) => major.id)).size;
  const schoolType = SCHOOL_TYPE_LABELS[school.type] || "Đại học Công lập";
  const regionLabel = REGION_LABELS[school.region] || "Toàn quốc";

  return (
    <div className="w-full">
      {/* ======================================================== */}
      {/* 1. HERO BANNER: THÔNG TIN TỔNG QUAN VỀ TRƯỜNG */}
      {/* ======================================================== */}
      <section className="relative overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-xs">
        {/* Ảnh nền bìa trường học */}
        <div className="relative h-32 sm:h-40 w-full overflow-hidden bg-gradient-to-r from-primary-900 to-primary-700">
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
            <div className="absolute inset-0 bg-primary-800/30" />
          )}
          <span aria-hidden="true" className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent" />
        </div>

        {/* Khối thông tin trung tâm trường học */}
        <div className="relative px-6 pb-6 pt-0 sm:px-8 sm:pb-8">
          <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
            {/* Logo trường */}
            <div className="flex items-end gap-4 sm:gap-5">
              <div className="relative -mt-12 flex size-24 sm:-mt-14 sm:size-28 shrink-0 items-center justify-center rounded-2xl border-4 border-white bg-white p-1 shadow-md">
                <SchoolLogo school={school} size="lg" className="size-full rounded-xl" />
              </div>

              <div className="min-w-0 pt-5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-md bg-primary-50 px-2.5 py-0.5 text-xs font-semibold text-primary-700 tracking-wide">
                    Mã: {school.code}
                  </span>
                  <span className="rounded-md bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-700">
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

                <h1 className="mt-2 text-slate-900 text-3xl md:text-4xl font-bold tracking-tight">
                  {school.name}
                </h1>
                <p className="mt-0.5 text-sm font-semibold text-slate-600">
                  Tên viết tắt: <span className="text-slate-800">{school.shortName}</span>
                  {school.founded ? ` · Thành lập năm ${school.founded}` : ""}
                </p>
              </div>
            </div>

            {/* Các nút hành động nhanh */}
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
                <LuHeart className={cn("size-4", schoolSaved && "fill-current text-primary-500")} />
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

          {/* Dải 4 chỉ số nổi bật của trường */}
          <div className="mt-8 grid grid-cols-2 gap-3 border-t border-slate-100 pt-6 sm:grid-cols-4 sm:gap-4">
            <div className="rounded-2xl border border-paper-200 bg-paper-50 p-3.5 sm:p-4">
              <div className="flex items-center gap-2 text-xs font-semibold text-slate-600">
                <LuGraduationCap className="size-4 text-[#00629B]" />
                <span>Ngành đào tạo</span>
              </div>
              <p className="mt-1.5 text-xl sm:text-2xl font-black text-slate-900">
                {majorCount} <span className="text-xs font-bold text-slate-600">ngành</span>
              </p>
            </div>

            <div className="rounded-2xl border border-paper-200 bg-paper-50 p-3.5 sm:p-4">
              <div className="flex items-center gap-2 text-xs font-semibold text-slate-600">
                <LuUsers className="size-4 text-emerald-600" />
                <span>Quy mô sinh viên</span>
              </div>
              <p className="mt-1.5 text-xl sm:text-2xl font-bold text-slate-900">
                {school.students ? `${formatNumber(school.students)}+` : "Đang cập nhật"}
              </p>
            </div>

            <div className="rounded-2xl border border-paper-200 bg-paper-50 p-3.5 sm:p-4">
              <div className="flex items-center gap-2 text-xs font-semibold text-slate-600">
                <LuCoins className="size-4 text-accent-800" />
                <span>Mức học phí/năm</span>
              </div>
              <p className="mt-1.5 text-lg font-semibold text-slate-900 truncate">
                {minTuition !== null && maxTuition !== null
                  ? formatTuition(minTuition, maxTuition)
                  : "Theo đề án"}
              </p>
            </div>

            <div className="rounded-2xl border border-paper-200 bg-paper-50 p-3.5 sm:p-4">
              <div className="flex items-center gap-2 text-xs font-semibold text-slate-600">
                <LuMapPin className="size-4 text-primary-500" />
                <span>Cơ sở đào tạo</span>
              </div>
              <p className="mt-1.5 text-xl sm:text-2xl font-bold text-slate-900">
                {school.campuses && school.campuses.length > 0 ? `${school.campuses.length} cơ sở` : school.city}
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* ======================================================== */}
      {/* 2. THANH CHUYỂN TAB ĐIỀU HƯỚNG CHI TIẾT */}
      {/* ======================================================== */}
      {/* --- TAB 2: TỔNG QUAN & CƠ SỞ ĐÀO TẠO --- */}

        <section aria-labelledby="heading-overview" className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-[1.5fr_1fr]">
          <h2 id="heading-overview" className="sr-only">Tổng quan trường và cơ sở đào tạo</h2>
          {/* Cột trái: Mô tả và thế mạnh trường */}
          <div className="space-y-6">
            <div className="rounded-3xl border border-[#CFDFE2] bg-white p-6 sm:p-8 shadow-xs">
              <h3 className="text-lg font-extrabold text-[#073A3B] flex items-center gap-2">
                <LuBuilding2 className="size-5 text-[#0F4F50]" />
                <span>Giới thiệu về trường</span>
              </h3>
              <p className="mt-4 text-[15px] leading-relaxed text-slate-700 whitespace-pre-line">
                {school.description?.trim()
                  ? school.description
                  : `${school.name} (mã trường: ${school.code}) là ${schoolType === "Công lập" ? "trường công lập" : schoolType.toLowerCase()} tại ${school.city || regionLabel}. Trường hiện đào tạo ${majorCount} ngành với ${programs.length} chương trình tuyển sinh${minTuition !== null && maxTuition !== null ? `, mức học phí tham khảo từ ${minTuition} – ${maxTuition} triệu/năm` : ""}.`}
              </p>

              {school.highlight ? (
                <div className="mt-6 rounded-2xl border border-amber-200 bg-amber-50/70 p-4 sm:p-5">
                  <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-amber-800">
                    <LuSparkles className="size-4 text-amber-600" />
                    <span>Điểm nổi bật & Thế mạnh đào tạo</span>
                  </div>
                  <p className="mt-2 text-sm sm:text-base font-semibold leading-relaxed text-amber-950">
                    {school.highlight}
                  </p>
                </div>
              ) : null}
            </div>

            {/* Thông tin website & cổng tuyển sinh */}
            <div className="rounded-3xl border border-paper-200 bg-white p-6 sm:p-8 shadow-xs">
              <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <LuCompass className="size-5 text-emerald-600" />
                <span>Kênh thông tin chính thức</span>
              </h3>
              <div className="mt-4 space-y-3 text-sm">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2.5">
                  <span className="text-slate-600">Website tuyển sinh:</span>
                  {school.website ? <a
                    href={school.website}
                    target="_blank"
                    rel="noreferrer noopener"
                    className="font-bold text-[#00629B] hover:underline inline-flex items-center gap-1"
                  >
                    <span className="break-all">{school.website.replace(/^https?:\/\//, "")}</span>
                    <LuArrowUpRight className="size-4" />
                  </a> : <span className="text-slate-600">Đang cập nhật</span>}
                </div>
                <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
                  <span className="text-slate-600">Mã trường quy ước:</span>
                  <span className="font-mono font-bold text-slate-900">{school.code}</span>
                </div>
                <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
                  <span className="text-slate-600">Loại hình:</span>
                  <span className="font-bold text-slate-900">{schoolType}</span>
                </div>
                {school.founded > 0 && <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
                  <span className="text-slate-600">Năm thành lập:</span>
                  <span className="font-bold text-slate-900">{school.founded}</span>
                </div>}
                <div className="flex items-center justify-between">
                  <span className="text-slate-600">Khu vực địa lý:</span>
                  <span className="font-bold text-slate-900">{regionLabel}</span>
                </div>
              </div>
            </div>
          </div>

          {/* Cột phải: Danh sách cơ sở đào tạo */}
          <div>
            <div className="rounded-3xl border border-paper-200 bg-white p-6 sm:p-7 shadow-xs">
              <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <LuMapPin className="size-5 text-rose-500" />
                <span>Hệ thống cơ sở đào tạo</span>
              </h3>

              <div className="mt-4 space-y-3">
                {school.campuses && school.campuses.length > 0 ? (
                  school.campuses.map((campus, idx) => (
                    <div
                      key={campus}
                      className="rounded-2xl border border-slate-200 bg-paper-50 p-4 transition-colors hover:border-slate-300"
                    >
                      <p className="text-xs font-bold text-slate-600 uppercase tracking-wide">
                        {idx === 0 ? "Trụ sở chính" : `Cơ sở đào tạo ${idx + 1}`}
                      </p>
                      <p className="mt-1 text-sm font-semibold leading-snug text-slate-900">
                        {campus}
                      </p>
                      <a
                        href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${school.name} ${campus}`)}`}
                        target="_blank"
                        rel="noreferrer noopener"
                        className="mt-2.5 inline-flex items-center gap-1 text-xs font-bold text-[#00629B] hover:underline"
                      >
                        <LuMapPin className="size-3.5" />
                        <span>Xem bản đồ đường đi</span>
                      </a>
                    </div>
                  ))
                ) : (
                  <div className="rounded-xl bg-slate-50 p-4 text-sm text-slate-600">
                    Địa chỉ tại thành phố {school.city}. Vui lòng tham khảo đề án tuyển sinh chính thức để biết các điểm học tập cụ thể.
                  </div>
                )}
              </div>
            </div>
          </div>
        </section>



      <div id="nganh-dao-tao" className="mt-10 scroll-mt-24">
        <h2 className="text-2xl font-bold tracking-tight text-slate-900">Trường đào tạo những ngành gì?</h2>
        <p className="mt-2 text-sm text-slate-600">{majorCount} ngành với {programs.length} chương trình đào tạo. Chọn chương trình để xem thông tin tuyển sinh chi tiết.</p>
      </div>
      <nav aria-label="Điều hướng thông tin đào tạo" className="mt-5 flex flex-wrap gap-2 border-b border-slate-200 pb-3">
        {[
          { key: "programs", label: `Chương trình đào tạo (${programs.length})`, icon: LuGraduationCap },

          { key: "admission", label: `Phương thức tuyển sinh (${admissionMethods.length})`, icon: LuCalendarCheck },
          { key: "tuition", label: "Học phí & Học bổng", icon: LuCoins },
        ].map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => setActiveTab(tab.key as TabKey)}
              className={cn(
                "inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition-all cursor-pointer",
                isActive
                  ? "bg-primary-600 text-white"
                  : "bg-white text-slate-600 border border-slate-200 hover:bg-slate-50 hover:text-slate-900"
              )}
            >
              <Icon className={cn("size-4", isActive ? "text-white" : "text-slate-400")} />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </nav>

      {/* ======================================================== */}
      {/* 3. NỘI DUNG TỪNG TAB */}
      {/* ======================================================== */}

      {/* --- TAB 1: CHƯƠNG TRÌNH ĐÀO TẠO & ĐIỂM CHUẨN --- */}
      {activeTab === "programs" ? (
        <section aria-labelledby="heading-programs" className="mt-6 space-y-6">
          <h2 id="heading-programs" className="sr-only">Danh sách chương trình đào tạo và điểm chuẩn</h2>
          {/* Thanh tìm kiếm & lọc chương trình bên trong trường */}
          <div className="flex flex-col gap-3 rounded-2xl border border-paper-200 bg-white p-4 shadow-xs sm:flex-row sm:items-center sm:justify-between">
            <div className="relative flex-1">
              <label htmlFor={searchInputId} className="sr-only">
                Tìm kiếm chương trình hoặc mã ngành
              </label>
              <LuSearch className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-slate-600" />
              <input
                id={searchInputId}
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Tìm tên ngành, mã xét tuyển (vd: 7480201), tổ hợp (vd: A00)..."
                className="w-full rounded-xl border border-slate-200 bg-paper-50 py-2.5 pl-10 pr-14 text-sm text-slate-800 placeholder:text-slate-600 focus:bg-white focus:border-slate-400 focus:outline-none"
              />
              {searchQuery ? (
                <button
                  aria-label="Xóa từ khóa"
                  type="button"
                  onClick={() => setSearchQuery("")}
                  className="inline-flex min-h-10 min-w-10 shrink-0 items-center justify-center absolute right-3 top-1/2 -translate-y-1/2 text-slate-600 hover:text-slate-700"
                >
                  <LuX className="size-4" />
                </button>
              ) : null}
            </div>

            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold text-slate-600 whitespace-nowrap">
                Hiển thị <strong className="text-slate-900">{filteredPrograms.length}</strong> / {programs.length} chương trình
              </span>
            </div>
          </div>

          {/* Danh sách thẻ chương trình */}
          {filteredPrograms.length === 0 ? (
            <div className="rounded-2xl border border-paper-200 bg-white p-12 text-center shadow-xs">
              <LuGraduationCap className="mx-auto size-12 text-slate-600" />
              <h3 className="mt-3 text-base font-bold text-slate-900">Không tìm thấy chương trình phù hợp</h3>
              <p className="mt-1 text-sm text-slate-600">
                Thử xóa từ khóa tìm kiếm để xem tất cả các chương trình đào tạo của trường.
              </p>
              <button
                type="button"
                onClick={() => setSearchQuery("")}
                className={buttonClass({ className: "mt-4" })}
              >
                Xóa từ khóa
              </button>
            </div>
          ) : (
            <div className={cn("grid gap-4", filteredPrograms.length > 1 ? "grid-cols-1 lg:grid-cols-2" : "grid-cols-1 max-w-3xl")}>
              {filteredPrograms.map(({ program, major, latestCutoff }) => {
                const cutoffs = program.cutoffs || [];
                const sortedCutoffs = [...cutoffs].sort((a, b) => b.year - a.year);
                const latest = sortedCutoffs[0];
                const previous = sortedCutoffs[1];

                return (
                  <article
                    key={program.id}
                    className="group flex h-full flex-col justify-between rounded-[20px] border border-[#CFDFE2] bg-white p-5 shadow-xs transition-all hover:border-[#57D061] hover:shadow-md"
                  >
                    <div>
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="rounded-md border border-[#CFDFE2] bg-[#F3F9FA] px-2.5 py-0.5 font-mono text-xs font-extrabold tracking-wide text-[#073A3B] tabular-nums">
                            {program.admissionCode ? `Mã ${program.admissionCode}` : "Mã đang cập nhật"}
                          </span>
                          <span className="rounded-md bg-[#E8FAE8] px-2.5 py-0.5 text-xs font-bold text-[#287E29]">
                            {program.trainingType || "Chương trình chuẩn"}
                          </span>
                          {major.name ? (
                            <Link
                              href={`/nganh/${major.slug}`}
                              className="text-xs font-semibold text-slate-600 hover:text-[#287E29] hover:underline"
                            >
                              Nhóm: {major.name}
                            </Link>
                          ) : null}
                        </div>

                        <div className="text-right">
                          <span className="text-[11px] font-bold tracking-wide text-slate-500 uppercase">
                            Điểm chuẩn {latest?.year ?? ""}
                          </span>
                          <p className="text-2xl font-extrabold leading-tight text-[#287E29] tabular-nums">
                            {latest ? formatScore(latest.score) : "Chưa có"}
                          </p>
                          {previous ? (
                            <p className="text-[11px] text-slate-500 tabular-nums">
                              {previous.year}: <span className="font-bold text-[#073A3B]">{formatScore(previous.score)}</span>
                            </p>
                          ) : null}
                        </div>
                      </div>

                      <h3 className="mt-2.5 text-lg font-extrabold tracking-tight text-[#073A3B] transition-colors group-hover:text-[#287E29]">
                        <Link href={`/chuong-trinh/${program.slug}`}>
                          {program.name}
                        </Link>
                      </h3>

                      {/* Tổ hợp & Học phí gọn cạnh nhau, tránh khoảng trắng thừa */}
                      <div className="mt-3.5 grid gap-2.5 rounded-xl border border-[#E8F1F2] bg-[#F3F9FA]/75 p-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
                        <div className="flex flex-wrap items-center gap-1.5 text-xs">
                          <span className="font-bold text-[#073A3B]">Tổ hợp môn:</span>
                          {program.combos && program.combos.length > 0 ? (
                            program.combos.map((cb) => (
                              <span
                                key={cb}
                                className="rounded-md border border-[#CFDFE2] bg-white px-2 py-0.5 font-mono font-bold text-[#073A3B]"
                              >
                                {cb}
                              </span>
                            ))
                          ) : (
                            <span className="text-slate-600">Xét học bạ / ĐGNL</span>
                          )}
                        </div>

                        <div className="text-xs sm:border-l sm:border-[#CFDFE2] sm:pl-3">
                          <span className="text-slate-500">Học phí: </span>
                          <span className="font-bold text-[#073A3B] tabular-nums">
                            {formatTuition(program.tuitionMin, program.tuitionMax)}
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Dòng hành động phía dưới */}
                    <div className="mt-4 flex items-center justify-between gap-3 border-t border-[#E8F1F2] pt-3">
                      <div className="text-xs font-medium text-slate-600">
                        {program.durationYears ? `Thời gian đào tạo: ${program.durationYears} năm` : "Bằng cử nhân / kỹ sư"}
                      </div>

                      <div className="flex items-center gap-2">
                        <Link
                          href={`/chuong-trinh/${program.slug}`}
                          className={buttonClass({ size: "sm" })}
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
        </section>
      ) : null}

      {/* --- TAB 3: PHƯƠNG THỨC XÉT TUYỂN --- */}
      {activeTab === "admission" ? (
        <section aria-labelledby="heading-admission" className="mt-6 space-y-6">
          <h2 id="heading-admission" className="sr-only">Phương thức xét tuyển áp dụng</h2>
          <div className="rounded-3xl border border-paper-200 bg-white p-6 sm:p-8 shadow-xs">
            <h3 className="text-lg font-semibold text-slate-900 flex items-center gap-2">
              <LuCalendarCheck className="size-5 text-primary-600" />
              <span>Các phương thức xét tuyển tuyển sinh 2026</span>
            </h3>
            <p className="mt-2 text-sm text-slate-600 max-w-3xl">
              Trường áp dụng nhiều phương thức xét tuyển độc lập nhằm tạo điều kiện thuận lợi nhất cho thí sinh phát huy thế mạnh năng lực bản thân.
            </p>

            <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-2">
              {admissionMethods.map((method, index) => (
                <div
                  key={method.name}
                  className="rounded-2xl border border-slate-200 bg-paper-50 p-5 transition-all hover:border-slate-300 hover:shadow-xs"
                >
                  <div className="flex items-center gap-3">
                    <span className="flex size-7 shrink-0 items-center justify-center rounded-lg bg-slate-900 text-xs font-semibold text-accent-200">
                      {index + 1}
                    </span>
                    <h4 className="text-base font-bold text-slate-900 leading-snug">
                      {method.name}
                    </h4>
                  </div>
                  <p className="mt-3 text-sm leading-relaxed text-slate-600 max-w-prose">
                    {method.desc}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>
      ) : null}

      {/* --- TAB 4: HỌC PHÍ & HỌC BỔNG --- */}
      {activeTab === "tuition" ? (
        <section aria-labelledby="heading-tuition" className="mt-6 space-y-6">
          <h2 id="heading-tuition" className="sr-only">Học phí và chính sách học bổng</h2>
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            {/* Khung học phí */}
            <div className="rounded-3xl border border-paper-200 bg-white p-6 sm:p-8 shadow-xs">
              <h3 className="text-lg font-semibold text-slate-900 flex items-center gap-2">
                <LuCoins className="size-5 text-accent-800" />
                <span>Khung học phí tham khảo</span>
              </h3>
              <p className="mt-2 text-sm text-slate-600">
                Mức thu học phí được tính theo tín chỉ hoặc theo năm học, tuỳ thuộc vào chương trình chuẩn, chương trình chất lượng cao hay chương trình liên kết.
              </p>

              <div className="mt-6 rounded-2xl bg-gradient-to-br from-accent-50 to-paper-50 border border-accent-200/80 p-5">
                <span className="text-xs font-semibold text-accent-800 tracking-wide">
                  Học phí dao động
                </span>
                <p className="mt-1 text-2xl sm:text-3xl font-bold text-slate-900">
                  {minTuition !== null && maxTuition !== null
                    ? `${minTuition} – ${maxTuition} triệu VNĐ / năm`
                    : "Đang cập nhật theo đề án mới nhất"}
                </p>
                <p className="mt-2 text-xs text-slate-600">
                  Lưu ý: Học phí có thể điều chỉnh tăng hàng năm theo quy định của Nhà nước (không quá 10–12%/năm).
                </p>
              </div>
            </div>

            {/* Chính sách học bổng */}
            <div className="rounded-3xl border border-paper-200 bg-white p-6 sm:p-8 shadow-xs">
              <h3 className="text-lg font-semibold text-slate-900 flex items-center gap-2">
                <LuSparkles className="size-5 text-emerald-600" />
                <span>Chính sách học bổng & Hỗ trợ tài chính</span>
              </h3>

              <div className="mt-4 text-sm leading-relaxed text-slate-700 whitespace-pre-line">
                {school.scholarships ? (
                  <p>{school.scholarships}</p>
                ) : (
                  <p className="text-slate-600">
                    Trovio chưa có thông tin học bổng đã xác minh của {school.name}. Hãy xem mục học bổng trong đề án tuyển sinh hoặc website chính thức của trường.
                  </p>
                )}
              </div>
            </div>
          </div>
        </section>
      ) : null}

      {/* Chú thích tính chính xác của dữ liệu */}
      <div className="mt-10 flex items-start gap-2.5 rounded-2xl border border-slate-200 bg-paper-50 p-4 text-xs text-slate-600">
        <LuInfo className="mt-0.5 size-4 shrink-0 text-slate-600" />
        <p>
          Dữ liệu tuyển sinh, chỉ tiêu, điểm chuẩn và học phí được Trovio tổng hợp từ đề án tuyển sinh chính thức được công bố của {school.name}. Thí sinh nên đối chiếu lại tại cổng tuyển sinh chính thức của trường trước khi hoàn thiện hồ sơ đăng ký nguyện vọng.
        </p>
      </div>
    </div>
  );
}
