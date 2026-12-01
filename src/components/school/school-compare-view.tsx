"use client";

import { useId, useMemo, useRef, useState } from "react";
import { useModal } from "@/components/ui/use-modal";
import Link from "next/link";
import {
  LuArrowLeftRight,
  LuCheck,
  LuCoins,
  LuExternalLink,
  LuEye,
  LuGraduationCap,
  LuHeart,
  LuHistory,
  LuLayers,
  LuMapPin,
  LuPlus,
  LuSearch,
  LuTrash2,
  LuTrendingUp,
  LuX,
} from "react-icons/lu";
import type { School } from "@/domain/types";
import type { SchoolCompareItem } from "@/models/dtos";
import { REGION_LABELS, SCHOOL_TYPE_LABELS } from "@/services/program.filters";
import { formatNumber, formatTuition, hasTuitionData } from "@/lib/format";
import { SchoolLogo } from "@/components/school/school-logo";
import { SchoolCutoffChart } from "./school-cutoff-chart";
import { MAX_COMPARE } from "@/stores/trovio-store";
import { buttonClass } from "@/components/ui/button";
import { cn } from "@/lib/cn";
import { useSchoolCompare } from "./use-school-compare";

export interface SchoolCompareViewProps {
  initialSchools?: School[];
}

const schoolToneStyles = [
  {
    box: "bg-emerald-50/80 border border-emerald-200/90 text-emerald-950 shadow-2xs",
    header: "border-t-4 border-t-emerald-500",
    badge: "bg-emerald-100 border border-emerald-300 text-emerald-950 font-bold",
    dot: "bg-emerald-500",
    name: "Trường 1 (Xanh ngọc)",
  },
  {
    box: "bg-amber-50/80 border border-amber-200/90 text-amber-950 shadow-2xs",
    header: "border-t-4 border-t-amber-500",
    badge: "bg-amber-100 border border-amber-300 text-amber-950 font-bold",
    dot: "bg-amber-500",
    name: "Trường 2 (Hổ phách)",
  },
  {
    box: "bg-sky-50/80 border border-sky-200/90 text-sky-950 shadow-2xs",
    header: "border-t-4 border-t-sky-500",
    badge: "bg-sky-100 border border-sky-300 text-sky-950 font-bold",
    dot: "bg-sky-500",
    name: "Trường 3 (Xanh da trời)",
  },
  {
    box: "bg-purple-50/80 border border-purple-200/90 text-purple-950 shadow-2xs",
    header: "border-t-4 border-t-purple-500",
    badge: "bg-purple-100 border border-purple-300 text-purple-950 font-bold",
    dot: "bg-purple-500",
    name: "Trường 4 (Tím)",
  },
];

export function SchoolCompareView({ initialSchools = [] }: SchoolCompareViewProps) {
  const searchInputId = useId();
  const [diffOnly, setDiffOnly] = useState(false);
  const {
    selectedIds,
    items,
    loading,
    searchQuery,
    setSearchQuery,
    searchRegion,
    setSearchRegion,
    searchResults,
    searching,
    isAddOpen,
    setIsAddOpen,
    selectedChartMajorId,
    setSelectedChartMajorId,
    handleAddSchool,
    handleRemoveSchool,
    handleToggleFavorite,
    handleClearAll,
    commonMajors,
    isSaved,
    hydrated,
  } = useSchoolCompare({ initialSchools });

  const modalRef = useRef<HTMLDivElement>(null);
  useModal(modalRef, isAddOpen, () => setIsAddOpen(false));

  const schoolInsights = useMemo(() => {
    if (items.length < 2) return null;
    const withTuition = items.filter((it) => hasTuitionData(it.tuitionMin, it.tuitionMax));
    const lowestTuition = withTuition.length ? [...withTuition].sort((a, b) => a.tuitionMin - b.tuitionMin)[0] : null;
    const mostDiverse = [...items].sort((a, b) => b.majors.length - a.majors.length || b.programCount - a.programCount)[0];
    const withScore = items.filter((it) => it.cutoffsByYear.length > 0);
    const widestScore = withScore.length
      ? [...withScore].sort((a, b) => {
          const aMin = a.cutoffsByYear[a.cutoffsByYear.length - 1].minScore;
          const bMin = b.cutoffsByYear[b.cutoffsByYear.length - 1].minScore;
          return aMin - bMin;
        })[0]
      : null;
    return {
      lowestTuitionId: lowestTuition?.school.id ?? null,
      lowestTuition,
      mostDiverseId: mostDiverse?.majors.length ? mostDiverse.school.id : null,
      mostDiverse,
      widestScoreId: widestScore?.school.id ?? null,
      widestScore,
      widestScoreMin: widestScore ? widestScore.cutoffsByYear[widestScore.cutoffsByYear.length - 1].minScore : null,
    };
  }, [items]);

  return (
    <div className="space-y-8">
      {/* 1. Thanh chọn trường & Quản lý số lượng (2 - 4 trường) */}
      <div className="rounded-3xl border border-slate-200 bg-white p-5 sm:p-6 shadow-xs">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full bg-primary-50 px-3 py-1 text-xs font-semibold text-primary-700">
              <LuArrowLeftRight className="size-3.5" />
              <span>
                Đang so sánh: {selectedIds.length} / {MAX_COMPARE} trường đại học
              </span>
            </div>
            <h2 className="mt-2 text-2xl font-bold text-slate-900 tracking-tight">
              Bàn cân so sánh trường đại học
            </h2>
            <p className="mt-1 text-xs sm:text-sm text-slate-600">
              Đặt cạnh nhau từ 2 đến 4 trường để đối chiếu địa điểm, học phí, phương thức xét tuyển và xu hướng điểm chuẩn qua các năm.
            </p>
          </div>

          <div className="flex items-center gap-3">
            {selectedIds.length < MAX_COMPARE && (
              <button
                type="button"
                onClick={() => setIsAddOpen(true)}
                className={buttonClass({ size: "sm" })}
              >
                <LuPlus className="size-4" />
                <span>Thêm vào so sánh</span>
              </button>
            )}
            {selectedIds.length > 0 && (
              <button
                type="button"
                onClick={handleClearAll}
                className={buttonClass({ variant: "secondary", size: "sm" })}
              >
                <LuTrash2 className="size-3.5" />
                <span>Xóa hết</span>
              </button>
            )}
          </div>
        </div>

        {/* Danh sách chip các trường đang chọn */}
        <div className="mt-5 flex flex-wrap items-center gap-2.5 border-t border-slate-100 pt-4">
          <span className="text-xs font-semibold text-slate-600">Các trường đã chọn:</span>
          {items.map((item) => (
            <div
              key={item.school.id}
              className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-800"
            >
              <SchoolLogo school={item.school} size="sm" />
              <span>{item.school.shortName || item.school.name}</span>
              <button
                aria-label="Bỏ trường này"
                type="button"
                onClick={() => handleRemoveSchool(item.school.id, item.school.shortName || item.school.name)}
                className="inline-flex min-h-10 min-w-10 shrink-0 items-center justify-center rounded-full p-0.5 text-slate-600 hover:bg-slate-200 hover:text-slate-700"
                title="Bỏ trường này"
              >
                <LuX className="size-3.5" />
              </button>
            </div>
          ))}

          {selectedIds.length < 2 && (
            <span className="text-xs font-semibold text-amber-800 bg-amber-50 border border-amber-200 px-3 py-1 rounded-lg">
              * Vui lòng chọn thêm ít nhất {2 - selectedIds.length} trường để bắt đầu so sánh
            </span>
          )}
        </div>
      </div>

      {/* 2. Modal tìm & thêm trường so sánh */}
      {isAddOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-primary-900/60 p-4 backdrop-blur-xs animate-in fade-in duration-200">
          <div ref={modalRef} role="dialog" aria-modal="true" aria-labelledby="school-compare-dialog-title" className="relative w-full max-w-2xl max-h-[85vh] flex flex-col rounded-3xl border border-slate-200 bg-white p-6 shadow-2xl">
            {/* Header Modal */}
            <div className="flex items-center justify-between border-b border-slate-100 pb-4">
              <div>
                <h3 id="school-compare-dialog-title" className="text-lg font-semibold text-slate-900">
                  Thêm trường đại học vào so sánh
                </h3>
                <p className="text-xs text-slate-600 mt-0.5">
                  Tìm kiếm theo tên trường, khu vực hoặc ngành đào tạo
                </p>
              </div>
              <button
                aria-label="Đóng"
                type="button"
                onClick={() => setIsAddOpen(false)}
                className="inline-flex min-h-10 min-w-10 shrink-0 items-center justify-center rounded-xl p-2 text-slate-600 hover:bg-slate-100 hover:text-slate-700"
              >
                <LuX className="size-5" />
              </button>
            </div>

            {/* Thanh tìm kiếm & Lọc khu vực */}
            <div className="mt-4 space-y-3">
              <div className="relative">
                <LuSearch className="absolute left-3.5 top-1/2 -translate-y-1/2 size-4.5 text-slate-600" />
                <input
                  id={searchInputId}
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Nhập tên trường, mã trường, hoặc ngành đào tạo (VD: Bách Khoa, CNTT, Luật)..."
                  className="w-full rounded-xl border border-slate-300 bg-slate-50/50 pl-10 pr-4 py-3 text-sm focus:border-slate-900 focus:bg-white focus:outline-none focus:ring-4 focus:ring-slate-100"
                  data-autofocus
                />
              </div>

              {/* Lọc nhanh theo khu vực */}
              <div className="flex flex-wrap items-center gap-1.5 text-xs">
                <span className="font-semibold text-slate-600 mr-1">Khu vực:</span>
                {(["all", "bac", "trung", "nam"] as const).map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => setSearchRegion(r)}
                    className={cn(
                      "inline-flex h-9 items-center rounded-full border px-4 text-sm font-semibold transition-all",
                      searchRegion === r
                        ? "border-primary-600 bg-primary-600 text-white"
                        : "border-slate-300 bg-white text-slate-700 hover:border-slate-400"
                    )}
                  >
                    {r === "all" ? "Tất cả khu vực" : REGION_LABELS[r]}
                  </button>
                ))}
              </div>
            </div>

            {/* Danh sách kết quả trường */}
            <div className="mt-4 flex-1 overflow-y-auto space-y-2 pr-1 min-h-[220px]">
              {searching ? (
                <div className="py-12 text-center text-sm text-slate-600">Đang tìm kiếm trường...</div>
              ) : searchResults.length === 0 ? (
                <div className="py-12 text-center text-sm text-slate-600">
                  Không tìm thấy trường nào phù hợp với từ khóa này.
                </div>
              ) : (
                searchResults.map((school) => {
                  const isSelected = selectedIds.includes(school.id);
                  return (
                    <div
                      key={school.id}
                      className={cn(
                        "flex items-center justify-between gap-3 rounded-2xl border p-3.5 transition-all",
                        isSelected
                          ? "border-emerald-200 bg-emerald-50/50"
                          : "border-slate-200 hover:border-slate-400 bg-white"
                      )}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <SchoolLogo school={school} size="sm" />
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-slate-900 truncate">
                            {school.name}
                          </p>
                          <p className="text-xs text-slate-600">
                            {school.city || "Toàn quốc"} · {school.type === "cong-lap" ? "Trường công lập" : SCHOOL_TYPE_LABELS[school.type]}
                            {school.code ? ` · Mã: ${school.code}` : ""}
                          </p>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => handleAddSchool(school)}
                        disabled={isSelected}
                        className={buttonClass({ variant: "secondary", size: "sm" })}
                      >
                        {isSelected ? (
                          <span className="flex items-center gap-1">
                            <LuCheck className="size-3.5" /> Đã chọn
                          </span>
                        ) : (
                          <span className="flex items-center gap-1">
                            <LuPlus className="size-3.5" /> Chọn so sánh
                          </span>
                        )}
                      </button>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}

      {/* 3. Bảng so sánh 2 - 4 trường */}
      {selectedIds.length < 2 ? (
        <div className="rounded-3xl border border-dashed border-slate-300 bg-slate-50/80 p-12 text-center">
          <div className="mx-auto flex size-14 items-center justify-center rounded-2xl bg-white border border-slate-200 text-slate-700 shadow-xs">
            <LuArrowLeftRight className="size-6 text-slate-600" />
          </div>
          <h3 className="mt-4 text-lg font-semibold text-slate-900">
            Chưa đủ số lượng trường để so sánh
          </h3>
          <p className="mt-1 text-sm text-slate-600 max-w-md mx-auto">
            Hệ thống hỗ trợ so sánh từ 2 đến 4 trường đại học. Vui lòng bấm &ldquo;Thêm vào so sánh&rdquo; để đặt các trường cạnh nhau.
          </p>
          <button
            type="button"
            onClick={() => setIsAddOpen(true)}
            className={buttonClass({ className: "mt-5" })}
          >
            <LuPlus className="size-4" />
            <span>Thêm vào so sánh</span>
          </button>
        </div>
      ) : loading ? (
        <div className="h-96 animate-pulse rounded-3xl bg-slate-100" />
      ) : (
        <div className="space-y-6">
          {/* TÓM TẮT ĐIỂM NỔI BẬT (SMART INSIGHTS) */}
          {schoolInsights && (
            <section aria-label="Tóm tắt điểm nổi bật giữa các trường" className="grid grid-cols-1 gap-3 md:grid-cols-3">
              {schoolInsights.lowestTuition && (
                <div className="rounded-2xl border border-[#C9F7CE] bg-white p-4 shadow-2xs">
                  <div className="flex items-center gap-2 text-xs font-extrabold tracking-wide text-[#287E29] uppercase">
                    <LuCoins className="size-4 shrink-0" />
                    <span>Học phí khởi điểm mềm nhất</span>
                  </div>
                  <p className="mt-2 text-base font-extrabold text-[#073A3B]">
                    {schoolInsights.lowestTuition.school.shortName || schoolInsights.lowestTuition.school.name}
                  </p>
                  <p className="mt-0.5 text-xs text-slate-600">
                    Từ{" "}
                    <strong className="text-[#073A3B]">
                      {formatTuition(schoolInsights.lowestTuition.tuitionMin, schoolInsights.lowestTuition.tuitionMin)}
                    </strong>
                    /năm.
                  </p>
                </div>
              )}

              {schoolInsights.mostDiverse && (
                <div className="rounded-2xl border border-amber-200 bg-white p-4 shadow-2xs">
                  <div className="flex items-center gap-2 text-xs font-extrabold tracking-wide text-amber-700 uppercase">
                    <LuGraduationCap className="size-4 shrink-0" />
                    <span>Đa dạng ngành đào tạo nhất</span>
                  </div>
                  <p className="mt-2 text-base font-extrabold text-[#073A3B]">
                    {schoolInsights.mostDiverse.school.shortName || schoolInsights.mostDiverse.school.name}
                  </p>
                  <p className="mt-0.5 text-xs text-slate-600">
                    <strong className="text-[#073A3B]">{schoolInsights.mostDiverse.majors.length} ngành</strong> ({schoolInsights.mostDiverse.programCount} chương trình).
                  </p>
                </div>
              )}

              {schoolInsights.widestScore && schoolInsights.widestScoreMin != null && (
                <div className="rounded-2xl border border-sky-200 bg-white p-4 shadow-2xs">
                  <div className="flex items-center gap-2 text-xs font-extrabold tracking-wide text-sky-700 uppercase">
                    <LuTrendingUp className="size-4 shrink-0" />
                    <span>Ngưỡng điểm vào rộng nhất</span>
                  </div>
                  <p className="mt-2 text-base font-extrabold text-[#073A3B]">
                    {schoolInsights.widestScore.school.shortName || schoolInsights.widestScore.school.name}
                  </p>
                  <p className="mt-0.5 text-xs text-slate-600">
                    Ngành có điểm chuẩn khởi điểm từ{" "}
                    <strong className="text-[#073A3B]">{schoolInsights.widestScoreMin.toFixed(2)} điểm</strong>.
                  </p>
                </div>
              )}
            </section>
          )}

          {/* A. BẢNG SO SÁNH TỔNG QUAN CHI TIẾT THEO CỘT */}
          <div className="overflow-hidden rounded-3xl border border-[#CFDFE2] bg-white shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#CFDFE2] bg-[#F3F9FA] px-5 py-4 sm:px-6">
              <div>
                <h3 className="text-base font-extrabold text-[#073A3B] sm:text-lg">
                  Bảng đối chiếu chi tiết ({items.length} trường)
                </h3>
                <p className="mt-0.5 text-xs text-[#4A6B6E]">
                  Nhãn <span className="font-bold text-[#287E29]">màu xanh lá</span> đánh dấu thế mạnh nổi bật ở từng tiêu chí để bạn dễ quét nhanh.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600">
                <button
                  type="button"
                  onClick={() => setDiffOnly((v) => !v)}
                  aria-pressed={diffOnly}
                  className={cn(
                    "inline-flex cursor-pointer items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-bold transition-colors",
                    diffOnly
                      ? "border-[#41A336] bg-[#E8FAE8] text-[#073A3B]"
                      : "border-[#CFDFE2] bg-white text-slate-700 hover:bg-slate-50",
                  )}
                >
                  <LuEye className="size-3.5 text-[#287E29]" />
                  <span>{diffOnly ? "Đang lọc: Chỉ điểm khác biệt" : "Chỉ xem điểm khác biệt"}</span>
                </button>
                <div className="hidden sm:flex items-center gap-3">
                  {items.map((it, i) => {
                    const t = schoolToneStyles[i % schoolToneStyles.length];
                    return (
                      <span key={it.school.id} className="inline-flex items-center gap-1.5 font-semibold text-[#073A3B]">
                        <span className={cn("size-2.5 rounded-full", t.dot)} />
                        <span>{it.school.code || it.school.shortName}</span>
                      </span>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full min-w-[740px] table-fixed border-collapse text-left text-sm">
                <colgroup>
                  <col className="w-52" />
                  {items.map((item) => (
                    <col key={item.school.id} />
                  ))}
                </colgroup>
                <thead>
                  <tr className="border-b border-[#CFDFE2] bg-white align-top">
                    <th scope="col" className="bg-[#F8FBFC] p-4 text-xs font-extrabold tracking-wider text-[#4A6B6E] uppercase sm:p-5">
                      Tiêu chí đối chiếu
                    </th>
                    {items.map((item, idx) => {
                      const sSaved = hydrated && isSaved(`school:${item.school.id}`);
                      const tone = schoolToneStyles[idx % schoolToneStyles.length];
                      return (
                        <th
                          key={item.school.id}
                          scope="col"
                          className={cn("border-l border-slate-100 p-4 text-left font-normal sm:p-5", tone.header)}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <SchoolLogo school={item.school} size="md" />
                            <div className="flex items-center gap-1">
                              <button
                                aria-label="Lưu trường yêu thích"
                                type="button"
                                onClick={() => handleToggleFavorite(item.school.id, item.school.shortName || item.school.name)}
                                className={cn(
                                  "inline-flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-lg transition-colors",
                                  sSaved ? "bg-rose-50 text-rose-500" : "text-slate-400 hover:bg-slate-100 hover:text-rose-500"
                                )}
                                title="Lưu trường yêu thích"
                              >
                                <LuHeart className={cn("size-4", sSaved && "fill-current")} />
                              </button>
                              <button
                                aria-label="Xóa trường khỏi so sánh"
                                type="button"
                                onClick={() => handleRemoveSchool(item.school.id, item.school.shortName || item.school.name)}
                                className="inline-flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                                title="Xóa trường khỏi so sánh"
                              >
                                <LuX className="size-4" />
                              </button>
                            </div>
                          </div>
                          <Link
                            href={`/truong/${item.school.slug}`}
                            className="mt-3 block text-sm font-extrabold leading-snug text-[#073A3B] hover:text-primary-700 hover:underline sm:text-base"
                          >
                            {item.school.name}{" "}
                            <span className="inline-block rounded-md border border-[#CFDFE2] bg-[#F3F9FA] px-1.5 py-0.5 text-[11px] font-extrabold text-[#0F4F50]">
                              {item.school.code || "—"}
                            </span>
                          </Link>
                        </th>
                      );
                    })}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs sm:text-sm">
                  {/* 1. Loại hình đào tạo */}
                  {(() => {
                    const isDiff = new Set(items.map((it) => it.school.type)).size > 1;
                    if (diffOnly && !isDiff) return null;
                    return (
                      <tr className="transition-colors hover:bg-slate-50/70">
                        <th scope="row" className="bg-[#F8FBFC] p-4 align-top text-left sm:px-5">
                          <span className="font-bold text-[#073A3B]">Loại hình trường</span>
                          <p className="mt-0.5 text-[11px] font-normal text-slate-500">Công lập, tư thục hay quốc tế</p>
                        </th>
                        {items.map((item) => (
                          <td key={item.school.id} className="border-l border-slate-100 p-4 align-top sm:px-5">
                            <span className="inline-flex rounded-md border border-[#CFDFE2] bg-[#F3F9FA] px-2.5 py-1 text-xs font-extrabold text-[#0F4F50] uppercase">
                              {item.school.type === "cong-lap" ? "Trường công lập" : (SCHOOL_TYPE_LABELS[item.school.type] || "Trường công lập")}
                            </span>
                          </td>
                        ))}
                      </tr>
                    );
                  })()}

                  {/* 2. Địa điểm & Khu vực */}
                  {(() => {
                    const isDiff = new Set(items.map((it) => `${it.school.city || ""}_${it.school.region || ""}`)).size > 1;
                    if (diffOnly && !isDiff) return null;
                    return (
                      <tr className="transition-colors hover:bg-slate-50/70">
                        <th scope="row" className="bg-[#F8FBFC] p-4 align-top text-left sm:px-5">
                          <span className="inline-flex items-center gap-1.5 font-bold text-[#073A3B]">
                            <LuMapPin className="size-4 text-[#287E29]" /> Địa điểm &amp; cơ sở
                          </span>
                          <p className="mt-0.5 text-[11px] font-normal text-slate-500">Thành phố và vùng tuyển sinh</p>
                        </th>
                        {items.map((item) => (
                          <td key={item.school.id} className="border-l border-slate-100 p-4 align-top sm:px-5">
                            <p className="font-extrabold text-[#073A3B]">{item.school.city || "Toàn quốc"}</p>
                            <p className="mt-0.5 text-xs text-slate-500">{REGION_LABELS[item.school.region]}</p>
                            {item.school.campuses && item.school.campuses.length > 0 && (
                              <ul className="mt-2 space-y-0.5 text-xs text-slate-600">
                                {item.school.campuses.slice(0, 2).map((c, i) => (
                                  <li key={i}>• {c}</li>
                                ))}
                              </ul>
                            )}
                          </td>
                        ))}
                      </tr>
                    );
                  })()}

                  {/* 3. Học phí / năm */}
                  {(() => {
                    const isDiff = new Set(items.map((it) => `${it.tuitionMin}_${it.tuitionMax}`)).size > 1;
                    if (diffOnly && !isDiff) return null;
                    return (
                      <tr className="transition-colors hover:bg-slate-50/70">
                        <th scope="row" className="bg-[#F8FBFC] p-4 align-top text-left sm:px-5">
                          <span className="inline-flex items-center gap-1.5 font-bold text-[#073A3B]">
                            <LuCoins className="size-4 text-[#287E29]" /> Học phí / năm
                          </span>
                          <p className="mt-0.5 text-[11px] font-normal text-slate-500">Mức tham khảo giữa các chương trình</p>
                        </th>
                        {items.map((item) => {
                          const isBest = schoolInsights?.lowestTuitionId === item.school.id;
                          return (
                            <td key={item.school.id} className="border-l border-slate-100 p-4 align-top sm:px-5">
                              <div className="flex flex-wrap items-center gap-2">
                                <p className="font-extrabold text-[#073A3B] tabular-nums">
                                  {hasTuitionData(item.tuitionMin, item.tuitionMax)
                                    ? formatTuition(item.tuitionMin, item.tuitionMax)
                                    : "Chưa công bố"}
                                </p>
                                {isBest && (
                                  <span className="rounded-full bg-[#E8FAE8] px-2 py-0.5 text-[10.5px] font-extrabold text-[#287E29]">
                                    ✦ Tiết kiệm nhất
                                  </span>
                                )}
                              </div>
                              {item.school.scholarships && (
                                <p className="mt-1.5 line-clamp-2 text-xs text-slate-600">
                                  <strong>Học bổng:</strong> {item.school.scholarships}
                                </p>
                              )}
                            </td>
                          );
                        })}
                      </tr>
                    );
                  })()}

                  {/* 4. Quy mô & Chương trình đào tạo */}
                  {(() => {
                    const isDiff = new Set(items.map((it) => `${it.programCount}_${it.majors.length}`)).size > 1;
                    if (diffOnly && !isDiff) return null;
                    return (
                      <tr className="transition-colors hover:bg-slate-50/70">
                        <th scope="row" className="bg-[#F8FBFC] p-4 align-top text-left sm:px-5">
                          <span className="inline-flex items-center gap-1.5 font-bold text-[#073A3B]">
                            <LuGraduationCap className="size-4 text-[#287E29]" /> Quy mô đào tạo
                          </span>
                          <p className="mt-0.5 text-[11px] font-normal text-slate-500">Số ngành, chương trình &amp; sinh viên</p>
                        </th>
                        {items.map((item) => {
                          const isBest = schoolInsights?.mostDiverseId === item.school.id;
                          return (
                            <td key={item.school.id} className="border-l border-slate-100 p-4 align-top sm:px-5">
                              <div className="flex flex-wrap items-center gap-2">
                                <p className="font-extrabold text-[#073A3B] tabular-nums">
                                  {item.majors.length} ngành ({item.programCount} CT)
                                </p>
                                {isBest && (
                                  <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[10.5px] font-extrabold text-amber-700">
                                    ✦ Đa dạng nhất
                                  </span>
                                )}
                              </div>
                              {item.school.students ? (
                                <p className="mt-1 text-xs text-slate-500">Quy mô: ~{formatNumber(item.school.students)} sinh viên</p>
                              ) : null}
                              {item.school.founded ? (
                                <p className="mt-0.5 text-xs text-slate-500">Thành lập năm {item.school.founded}</p>
                              ) : null}
                            </td>
                          );
                        })}
                      </tr>
                    );
                  })()}

                  {/* 5. Phương thức xét tuyển */}
                  {(() => {
                    const isDiff = new Set(items.map((it) => it.methods.map((m) => m.name).sort().join(","))).size > 1;
                    if (diffOnly && !isDiff) return null;
                    return (
                      <tr className="transition-colors hover:bg-slate-50/70">
                        <th scope="row" className="bg-[#F8FBFC] p-4 align-top text-left sm:px-5">
                          <span className="inline-flex items-center gap-1.5 font-bold text-[#073A3B]">
                            <LuLayers className="size-4 text-[#287E29]" /> Phương thức xét tuyển
                          </span>
                          <p className="mt-0.5 text-[11px] font-normal text-slate-500">Các cách thức xét đầu vào của trường</p>
                        </th>
                        {items.map((item) => (
                          <td key={item.school.id} className="border-l border-slate-100 p-4 align-top sm:px-5">
                            {item.methods.length > 0 ? (
                              <div className="flex flex-wrap gap-1.5">
                                {item.methods.map((m, i) => (
                                  <span key={i} className="inline-flex items-center rounded-md border border-[#CFDFE2] bg-[#F3F9FA] px-2 py-0.5 text-xs font-semibold text-[#073A3B]">
                                    {m.name}
                                  </span>
                                ))}
                              </div>
                            ) : (
                              <span className="text-xs text-slate-400 italic">Đang cập nhật</span>
                            )}
                          </td>
                        ))}
                      </tr>
                    );
                  })()}

                  {/* 6. Điểm chuẩn TB từng năm */}
                  <tr className="transition-colors hover:bg-slate-50/70">
                    <th scope="row" className="bg-[#F8FBFC] p-4 align-top text-left sm:px-5">
                      <span className="inline-flex items-center gap-1.5 font-bold text-[#073A3B]">
                        <LuHistory className="size-4 text-[#287E29]" /> Điểm chuẩn các năm
                      </span>
                      <p className="mt-0.5 text-[11px] font-normal text-slate-500">Trung bình &amp; biên độ thấp–cao</p>
                    </th>
                    {items.map((item) => {
                      const isBest = schoolInsights?.widestScoreId === item.school.id;
                      return (
                        <td key={item.school.id} className="border-l border-slate-100 p-4 align-top sm:px-5">
                          {isBest && (
                            <span className="mb-2 inline-block rounded-full bg-sky-50 px-2 py-0.5 text-[10.5px] font-extrabold text-sky-700">
                              ✦ Ngưỡng vào rộng
                            </span>
                          )}
                          {item.cutoffsByYear.length > 0 ? (
                            <div className="space-y-1.5">
                              {item.cutoffsByYear.map((c) => (
                                <div key={c.year} className="flex items-center justify-between rounded-xl border border-slate-100 bg-paper-50 px-3 py-1.5 text-xs">
                                  <span className="font-bold text-slate-600">{c.year}</span>
                                  <span className="font-extrabold text-[#073A3B] tabular-nums">
                                    TB {c.avgScore.toFixed(2)} <span className="font-normal text-slate-500">({c.minScore.toFixed(1)}–{c.maxScore.toFixed(1)})</span>
                                  </span>
                                </div>
                              ))}
                            </div>
                          ) : (
                            <span className="text-xs text-slate-400 italic">Chưa có điểm chuẩn</span>
                          )}
                        </td>
                      );
                    })}
                  </tr>

                  {/* 7. Thế mạnh & Liên kết */}
                  <tr className="transition-colors hover:bg-slate-50/70">
                    <th scope="row" className="bg-[#F8FBFC] p-4 align-top text-left sm:px-5">
                      <span className="font-bold text-[#073A3B]">Điểm nổi bật</span>
                    </th>
                    {items.map((item) => (
                      <td key={item.school.id} className="border-l border-slate-100 p-4 align-top text-xs text-slate-600 sm:px-5">
                        <p className="line-clamp-3 leading-relaxed">{item.school.highlight || "Đang cập nhật giới thiệu chi tiết."}</p>
                        <Link
                          href={`/truong/${item.school.slug}`}
                          className="mt-3 inline-flex items-center gap-1 font-bold text-[#287E29] hover:underline"
                        >
                          <span>Xem hồ sơ trường</span>
                          <LuExternalLink className="size-3.5" />
                        </Link>
                      </td>
                    ))}
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          {/* B. BIỂU ĐỒ ĐIỂM CHUẨN QUA CÁC NĂM */}
          <div className="space-y-4">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h3 className="text-lg font-semibold text-slate-900 tracking-tight flex items-center gap-2">
                  <LuTrendingUp className="size-5 text-primary-600" />
                  Biểu đồ so sánh điểm chuẩn qua các năm
                </h3>
                <p className="text-xs text-slate-600">
                  Xu hướng biến động điểm chuẩn các năm gần nhất của các trường được chọn.
                </p>
              </div>

              {/* Bộ chọn so sánh: Toàn trường vs Ngành cụ thể */}
              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold text-slate-600">Chế độ xem:</span>
                <select
                  aria-label="Chế độ xem điểm chuẩn"
                  value={selectedChartMajorId}
                  onChange={(e) => setSelectedChartMajorId(e.target.value)}
                  className="rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 shadow-2xs focus:border-slate-900 focus:outline-none"
                >
                  <option value="">Điểm chuẩn trung bình toàn trường</option>
                  {commonMajors.map((m) => (
                    <option key={m.id} value={m.id}>
                      Ngành: {m.name} ({m.count}/{items.length} trường đào tạo)
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <SchoolCutoffChart
              schools={items}
              selectedMajorId={selectedChartMajorId || undefined}
            />
          </div>

          {/* D. BẢNG SO SÁNH ĐIỂM CHUẨN TỪNG NGÀNH HỌC */}
          <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xs space-y-4">
            <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  So sánh điểm chuẩn từng năm theo ngành đào tạo
                </h3>
                <p className="text-xs text-slate-600">
                  Đối chiếu điểm chuẩn phương thức điểm thi THPT của các ngành học giữa các trường. Khi điểm chuẩn khác biệt, điểm sẽ được tô màu riêng tương ứng với từng trường.
                </p>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/70 text-slate-600">
                    <th className="py-3 px-3 font-bold">Ngành học</th>
                    {items.map((item, colIdx) => {
                      const tone = schoolToneStyles[colIdx % schoolToneStyles.length];
                      return (
                        <th key={item.school.id} className="py-3 px-3 font-bold">
                          <span className="inline-flex items-center gap-1.5">
                            <span className={cn("size-2 rounded-full", tone.dot)} />
                            <span>{item.school.shortName || item.school.name}</span>
                          </span>
                        </th>
                      );
                    })}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-slate-800">
                  {commonMajors.slice(0, 15).map((m) => {
                    const latestScores = items.map((it) => it.programs.find((p) => p.majorId === m.id)?.cutoffs?.[0]?.score ?? null);
                    const validScores = latestScores.filter((s): s is number => s !== null);
                    const isScoreDiff = new Set(validScores.map((s) => s.toFixed(2))).size > 1;

                    return (
                      <tr key={m.id} className="hover:bg-slate-50/60 transition-colors">
                        <td className="py-3 px-3 font-semibold">
                          <div className="flex items-center gap-1.5">
                            <p className="text-slate-900 font-bold">{m.name}</p>
                            {isScoreDiff && (
                              <span className="rounded-full bg-slate-200/90 px-1.5 py-0.2 text-xs font-semibold text-slate-700">
                                Khác biệt
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-slate-600">Mã: {m.code}</p>
                        </td>
                        {items.map((item, colIdx) => {
                          const prog = item.programs.find((p) => p.majorId === m.id);
                          const tone = schoolToneStyles[colIdx % schoolToneStyles.length];
                          if (!prog) {
                            return (
                              <td key={item.school.id} className="py-3 px-3 text-slate-600 italic">
                                Không đào tạo
                              </td>
                            );
                          }
                          const cutoffs = prog.cutoffs || [];
                          const latest = cutoffs[0];
                          return (
                            <td key={item.school.id} className="py-3 px-3">
                              {latest ? (
                                <div className="space-y-1">
                                  <span
                                    className={cn(
                                      "inline-flex items-center rounded-lg px-2.5 py-1 text-xs font-semibold shadow-2xs",
                                      isScoreDiff ? tone.badge : "text-primary-800 bg-slate-100"
                                    )}
                                  >
                                    {latest.score.toFixed(2)}{" "}
                                    <span className="text-xs font-normal opacity-75 ml-1">
                                      ({latest.year})
                                    </span>
                                  </span>
                                  {cutoffs.length > 1 && (
                                    <p className="text-xs text-slate-600">
                                      {cutoffs.slice(1).map((c) => `${c.year}: ${c.score.toFixed(2)}`).join(" · ")}
                                    </p>
                                  )}
                                </div>
                              ) : (
                                <span className="text-slate-600">Chưa có</span>
                              )}
                            </td>
                          );
                        })}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
