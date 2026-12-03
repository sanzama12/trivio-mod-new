"use client";

import { useId, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  LuArrowLeftRight,
  LuBookOpen,
  LuBuilding2,
  LuCheck,
  LuClock,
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
  LuTarget,
  LuTrash2,
  LuTrendingUp,
  LuX,
} from "react-icons/lu";
import type { School } from "@/domain/types";
import { REGION_LABELS, SCHOOL_TYPE_LABELS } from "@/services/program.filters";
import { formatNumber, formatScore, formatTuition, hasTuitionData } from "@/lib/format";
import { normalizeVi } from "@/lib/text";
import { SchoolLogo } from "@/components/school/school-logo";
import {
  COMPARE_TONES,
  CompareGroupHeaderRow,
  formatDurationRange,
  ScoreRangeBar,
} from "@/components/compare/compare-primitives";
import { useModal } from "@/components/ui/use-modal";
import { MAX_COMPARE, useTrovio } from "@/stores/trovio-store";
import { cn } from "@/lib/cn";
import { SchoolCutoffChart } from "./school-cutoff-chart";
import { useSchoolCompare } from "./use-school-compare";

export interface SchoolCompareViewProps {
  initialSchools?: School[];
}

export function SchoolCompareView({ initialSchools = [] }: SchoolCompareViewProps) {
  const searchInputId = useId();
  const modalRef = useRef<HTMLDivElement>(null);
  const store = useTrovio();

  const [diffOnly, setDiffOnly] = useState(false);
  const [sharedMajorOnly, setSharedMajorOnly] = useState(true);
  const [majorQuery, setMajorQuery] = useState("");

  const {
    selectedIds,
    items,
    loading,
    searchQuery,
    setSearchQuery,
    searchRegion,
    setSearchRegion,
    searchResults,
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

  useModal(modalRef, isAddOpen, () => setIsAddOpen(false));

  const userProfile = hydrated ? store.profile : null;
  const userThptScore =
    userProfile && (!userProfile.method || userProfile.method === "thpt") && userProfile.admission?.total > 0
      ? userProfile.admission.total
      : null;

  // Tóm tắt 5 giây giữa các trường đang đặt lên bàn cân
  const schoolInsights = useMemo(() => {
    if (items.length < 2) return null;
    const withTuition = items.filter((it) => hasTuitionData(it.tuitionMin, it.tuitionMax));
    const lowestTuition = withTuition.length
      ? [...withTuition].sort((a, b) => a.tuitionMin - b.tuitionMin)[0]
      : null;

    const mostDiverse = [...items].sort(
      (a, b) => b.majors.length - a.majors.length || b.programCount - a.programCount,
    )[0];

    const withCutoff = items.filter((it) => it.cutoffMin != null);
    const widestScore = withCutoff.length
      ? [...withCutoff].sort((a, b) => a.cutoffMin! - b.cutoffMin!)[0]
      : null;

    return {
      lowestTuitionId: lowestTuition?.school.id ?? null,
      lowestTuition,
      mostDiverseId: mostDiverse?.majors.length ? mostDiverse.school.id : null,
      mostDiverse,
      widestScoreId: widestScore?.school.id ?? null,
      widestScore,
    };
  }, [items]);

  const diffFlags = useMemo(() => {
    return {
      thpt: new Set(items.map((it) => `${it.cutoffMin ?? ""}_${it.cutoffMax ?? ""}`)).size > 1,
      hocba: new Set(items.map((it) => `${it.hocbaMin ?? ""}_${it.hocbaMax ?? ""}`)).size > 1,
      methods: new Set(items.map((it) => it.methods.map((m) => m.name).sort().join(","))).size > 1,
      combos: new Set(items.map((it) => it.topCombos.join(","))).size > 1,
      tuition: new Set(items.map((it) => `${it.tuitionMin}_${it.tuitionMax}`)).size > 1,
      durationAndSystem:
        new Set(items.map((it) => `${it.durationMin ?? ""}_${it.durationMax ?? ""}_${it.trainingTypes.join(",")}`)).size > 1,
      scale: new Set(items.map((it) => `${it.majors.length}_${it.programCount}_${it.totalQuota}`)).size > 1,
      typeAndLocation:
        new Set(items.map((it) => `${it.school.type}_${it.school.city}_${it.school.region}`)).size > 1,
    };
  }, [items]);

  // Danh sách ngành đối đầu trực tiếp (ưu tiên ngành có từ 2 trường cùng mở)
  const sharedCount = useMemo(() => commonMajors.filter((m) => m.count >= 2).length, [commonMajors]);
  const filteredMatrixMajors = useMemo(() => {
    const q = normalizeVi(majorQuery.trim());
    const base = sharedMajorOnly && sharedCount > 0 ? commonMajors.filter((m) => m.count >= 2) : commonMajors;
    return base
      .filter((m) => !q || normalizeVi(`${m.name} ${m.code}`).includes(q))
      .slice(0, 20);
  }, [commonMajors, majorQuery, sharedMajorOnly, sharedCount]);

  return (
    <div className="space-y-6">
      {/* 1. Khay 4 ô chọn trường trực quan (đồng bộ 100% với So sánh ngành) */}
      <div className="rounded-3xl border border-[#CFDFE2] bg-white p-5 shadow-xs sm:p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full bg-[#E8FAE8] px-3 py-1 text-xs font-extrabold text-[#287E29]">
              <LuArrowLeftRight className="size-3.5" aria-hidden />
              <span>
                Đang chọn {selectedIds.length}/{MAX_COMPARE} trường đại học
              </span>
            </div>
            <h1 className="mt-2 text-xl font-extrabold tracking-tight text-[#073A3B] sm:text-2xl">
              Chọn từ 2 đến 4 trường đại học để đặt lên bàn cân
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {selectedIds.length < MAX_COMPARE && (
              <button
                type="button"
                onClick={() => setIsAddOpen(true)}
                className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-[#41A336] bg-[#57D061] px-4 py-2.5 text-sm font-extrabold text-[#073A3B] shadow-2xs transition-colors hover:bg-[#96D962]"
              >
                <LuPlus className="size-4" aria-hidden />
                <span>Thêm trường đại học</span>
              </button>
            )}
            {selectedIds.length > 0 && (
              <button
                type="button"
                onClick={handleClearAll}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs font-semibold text-slate-600 transition-colors hover:bg-rose-50 hover:text-rose-600"
              >
                <LuTrash2 className="size-3.5" aria-hidden />
                <span>Xoá tất cả</span>
              </button>
            )}
          </div>
        </div>

        <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {items.map((item, idx) => {
            const tone = COMPARE_TONES[idx % COMPARE_TONES.length];
            const saved = hydrated && isSaved(`school:${item.school.id}`);
            return (
              <div
                key={item.school.id}
                className={cn(
                  "relative flex items-center gap-3 rounded-2xl border p-3.5 transition-all",
                  tone.chip,
                  tone.header,
                )}
              >
                <SchoolLogo school={item.school} size="md" />
                <div className="min-w-0 flex-1 pr-10">
                  <span className={cn("inline-block rounded-md px-1.5 py-0.5 font-mono text-[10px] uppercase", tone.badge)}>
                    Mã {item.school.code || "—"}
                  </span>
                  <h3 className="mt-1 line-clamp-1 text-sm font-extrabold text-[#073A3B]" title={item.school.name}>
                    {item.school.shortName || item.school.name}
                  </h3>
                  <p className="truncate text-xs text-slate-600">
                    {item.school.city || REGION_LABELS[item.school.region]} · {SCHOOL_TYPE_LABELS[item.school.type]}
                  </p>
                </div>

                <div className="absolute top-2.5 right-2 flex items-center gap-0.5">
                  <button
                    type="button"
                    onClick={() => handleToggleFavorite(item.school.id, item.school.shortName || item.school.name)}
                    aria-label={saved ? "Bỏ lưu trường" : "Lưu trường"}
                    className={cn(
                      "cursor-pointer rounded-lg p-1 transition-colors",
                      saved ? "text-rose-500" : "text-slate-400 hover:text-rose-500",
                    )}
                  >
                    <LuHeart className={cn("size-3.5", saved && "fill-current")} aria-hidden />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleRemoveSchool(item.school.id, item.school.shortName || item.school.name)}
                    aria-label={`Bỏ ${item.school.name}`}
                    className="cursor-pointer rounded-lg p-1 text-slate-400 transition-colors hover:bg-white hover:text-slate-800"
                  >
                    <LuX className="size-3.5" aria-hidden />
                  </button>
                </div>
              </div>
            );
          })}

          {Array.from({ length: Math.max(0, MAX_COMPARE - items.length) }).map((_, i) => (
            <button
              key={`empty-school-${i}`}
              type="button"
              onClick={() => setIsAddOpen(true)}
              className="flex min-h-[84px] cursor-pointer items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-slate-200 bg-paper-50/60 p-4 text-xs font-bold text-slate-500 transition-colors hover:border-[#57D061] hover:bg-[#F7FFF0] hover:text-[#073A3B]"
            >
              <LuPlus className="size-4" aria-hidden />
              <span>Chọn thêm trường</span>
            </button>
          ))}
        </div>
      </div>

      {/* 2. Trạng thái trống / đang tải / đủ >= 2 trường */}
      {loading ? (
        <div className="space-y-4">
          <div className="h-28 animate-pulse rounded-3xl bg-slate-100" />
          <div className="h-96 animate-pulse rounded-3xl bg-slate-100" />
        </div>
      ) : items.length < 2 ? (
        <div className="rounded-3xl border border-[#CFDFE2] bg-white p-10 text-center">
          <LuBuilding2 className="mx-auto size-12 text-slate-300" aria-hidden />
          <h3 className="mt-3 text-lg font-extrabold text-[#073A3B]">
            {items.length === 0
              ? "Chưa có trường đại học nào trên bàn cân"
              : "Chọn thêm ít nhất 1 trường nữa để bắt đầu đối chiếu"}
          </h3>
          <p className="mx-auto mt-1.5 max-w-md text-sm leading-relaxed text-slate-500">
            Đặt từ 2 đến 4 trường cạnh nhau để nhìn rõ chênh lệch điểm chuẩn đầu vào, học phí toàn khoá, hệ đào tạo và điểm chuẩn các ngành cùng mở.
          </p>
          <div className="mt-5 flex flex-wrap justify-center gap-3">
            <button
              type="button"
              onClick={() => setIsAddOpen(true)}
              className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-[#57D061] px-5 py-2.5 text-sm font-extrabold text-[#073A3B] hover:bg-[#96D962]"
            >
              <LuPlus className="size-4" aria-hidden />
              <span>Chọn trường để so sánh</span>
            </button>
            <Link
              href="/truong"
              className="inline-flex items-center gap-2 rounded-xl border border-[#CFDFE2] bg-white px-5 py-2.5 text-sm font-bold text-[#073A3B] hover:bg-[#F3F9FA]"
            >
              Mở danh mục Tìm trường
            </Link>
          </div>
        </div>
      ) : (
        <div className="space-y-6">
          {/* TÓM TẮT NHANH 5 GIÂY */}
          {schoolInsights && (
            <section aria-label="Tóm tắt lợi thế nổi bật giữa các trường" className="grid grid-cols-1 gap-3 md:grid-cols-3">
              {schoolInsights.widestScore && schoolInsights.widestScore.cutoffMin != null && (
                <div className="rounded-2xl border border-sky-200 bg-white p-4 shadow-2xs">
                  <div className="flex items-center gap-2 text-xs font-extrabold tracking-wide text-sky-700 uppercase">
                    <LuTrendingUp className="size-4 shrink-0" aria-hidden />
                    <span>Cửa vào điểm chuẩn rộng nhất</span>
                  </div>
                  <p className="mt-2 text-base font-extrabold text-[#073A3B]">
                    {schoolInsights.widestScore.school.shortName || schoolInsights.widestScore.school.name}
                  </p>
                  <p className="mt-0.5 text-xs text-slate-600">
                    Có ngành nhận từ{" "}
                    <strong className="text-[#073A3B]">{formatScore(schoolInsights.widestScore.cutoffMin)} điểm</strong> (thang 30).
                  </p>
                </div>
              )}

              {schoolInsights.lowestTuition && (
                <div className="rounded-2xl border border-[#BBE5C3] bg-white p-4 shadow-2xs">
                  <div className="flex items-center gap-2 text-xs font-extrabold tracking-wide text-[#287E29] uppercase">
                    <LuCoins className="size-4 shrink-0" aria-hidden />
                    <span>Học phí dễ tiếp cận nhất</span>
                  </div>
                  <p className="mt-2 text-base font-extrabold text-[#073A3B]">
                    {schoolInsights.lowestTuition.school.shortName || schoolInsights.lowestTuition.school.name}
                  </p>
                  <p className="mt-0.5 text-xs text-slate-600">
                    Khởi điểm từ{" "}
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
                    <LuGraduationCap className="size-4 shrink-0" aria-hidden />
                    <span>Nhiều ngành lựa chọn nhất</span>
                  </div>
                  <p className="mt-2 text-base font-extrabold text-[#073A3B]">
                    {schoolInsights.mostDiverse.school.shortName || schoolInsights.mostDiverse.school.name}
                  </p>
                  <p className="mt-0.5 text-xs text-slate-600">
                    Đào tạo <strong className="text-[#073A3B]">{schoolInsights.mostDiverse.majors.length} ngành</strong> ({schoolInsights.mostDiverse.programCount} chương trình).
                  </p>
                </div>
              )}
            </section>
          )}

          {/* BẢNG MA TRẬN 3 PHẦN TRỰC QUAN */}
          <div className="overflow-hidden rounded-3xl border border-[#CFDFE2] bg-white shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#CFDFE2] bg-[#F3F9FA] px-5 py-4 sm:px-6">
              <div>
                <h3 className="text-base font-extrabold text-[#073A3B] sm:text-lg">
                  Bảng đối chiếu tiêu chí cốt lõi ({items.length} trường)
                </h3>
                <p className="mt-0.5 text-xs text-[#486668]">
                  Chia theo 3 nhóm quyết định thực tế: <strong>Đầu vào</strong> · <strong>Học phí &amp; Hệ đào tạo</strong> · <strong>Môi trường &amp; Học bổng</strong>.
                  {userThptScore != null && (
                    <span className="ml-1.5 font-bold text-[#D94A14]">
                      (Vạch cam hiển thị điểm của bạn: {userThptScore.toFixed(2)})
                    </span>
                  )}
                </p>
              </div>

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
                <LuEye className="size-3.5 text-[#287E29]" aria-hidden />
                <span>{diffOnly ? "Đang lọc: Chỉ điểm khác biệt" : "Chỉ xem điểm khác biệt"}</span>
              </button>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full min-w-[780px] table-fixed border-collapse text-left text-sm">
                <colgroup>
                  <col className="w-56" />
                  {items.map((item) => (
                    <col key={item.school.id} />
                  ))}
                </colgroup>

                <thead>
                  <tr className="border-b border-[#CFDFE2] bg-white align-top">
                    <th scope="col" className="bg-[#F8FBFC] p-4 text-xs font-extrabold tracking-wider text-[#486668] uppercase sm:p-5">
                      Tiêu chí chọn trường
                    </th>
                    {items.map((item, idx) => {
                      const tone = COMPARE_TONES[idx % COMPARE_TONES.length];
                      return (
                        <th
                          key={item.school.id}
                          scope="col"
                          className={cn("border-l border-slate-100 p-4 align-top sm:p-5", tone.header)}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="flex items-center gap-2.5">
                              <SchoolLogo school={item.school} size="sm" />
                              <span className={cn("rounded-md px-2 py-0.5 font-mono text-[10.5px]", tone.badge)}>
                                {item.school.code || "—"}
                              </span>
                            </div>
                            <Link
                              href={`/truong/${item.school.slug}`}
                              aria-label={`Mở trang trường ${item.school.name}`}
                              className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-500 transition-colors hover:border-[#57D061] hover:text-[#073A3B]"
                            >
                              <LuExternalLink className="size-3.5" aria-hidden />
                            </Link>
                          </div>
                          <Link
                            href={`/truong/${item.school.slug}`}
                            className="mt-2.5 block text-sm leading-snug font-extrabold text-[#073A3B] hover:text-primary-700 hover:underline sm:text-base"
                          >
                            {item.school.name}
                          </Link>
                        </th>
                      );
                    })}
                  </tr>
                </thead>

                <tbody className="divide-y divide-slate-100 text-xs sm:text-sm">
                  {/* NHÓM 01: ĐẦU VÀO & CƠ HỘI TRÚNG TUYỂN */}
                  <CompareGroupHeaderRow step="01" title="Điểm đầu vào & Phương thức xét tuyển" colSpan={items.length + 1} />

                  {/* Hàng cá nhân hoá nếu học sinh đã nhập điểm */}
                  {userThptScore != null && (
                    <tr className="bg-[#FFFDF9]">
                      <th scope="row" className="bg-[#FFF9F2] p-4 align-top text-left sm:px-5">
                        <span className="inline-flex items-center gap-1.5 font-bold text-[#9A4D12]">
                          <LuTarget className="size-4 text-[#FF6531]" aria-hidden /> So với điểm của bạn
                        </span>
                        <p className="mt-0.5 text-[11px] font-normal text-[#8F5B34]">
                          Hồ sơ: {userThptScore.toFixed(2)} đ ({userProfile?.combo})
                        </p>
                      </th>
                      {items.map((item) => {
                        const withCutoff = item.majors.filter((m) => m.latestCutoff != null);
                        const eligibleCount = withCutoff.filter((m) => m.latestCutoff! <= userThptScore).length;
                        return (
                          <td key={item.school.id} className="border-l border-slate-100 p-4 align-top sm:px-5">
                            {withCutoff.length > 0 ? (
                              <div>
                                <span
                                  className={cn(
                                    "inline-flex rounded-full px-2.5 py-0.5 text-xs font-extrabold",
                                    eligibleCount > 0
                                      ? "bg-[#E8FAE8] text-[#1D6320]"
                                      : "bg-amber-50 text-amber-800",
                                  )}
                                >
                                  {eligibleCount > 0
                                    ? `Đạt ngưỡng ${eligibleCount}/${withCutoff.length} ngành`
                                    : "Cần cân nhắc phương thức khác"}
                                </span>
                                <p className="mt-1 text-[11px] text-slate-500">
                                  Đối chiếu sơ bộ với điểm chuẩn THPT gần nhất.
                                </p>
                              </div>
                            ) : (
                              <span className="text-xs text-slate-400 italic">Chưa có phổ điểm THPT</span>
                            )}
                          </td>
                        );
                      })}
                    </tr>
                  )}

                  {/* Điểm chuẩn THPT + Thanh 0–30 */}
                  {(!diffOnly || diffFlags.thpt) && (
                    <tr className="transition-colors hover:bg-slate-50/70">
                      <th scope="row" className="bg-[#F8FBFC] p-4 align-top text-left sm:px-5">
                        <span className="inline-flex items-center gap-1.5 font-bold text-[#073A3B]">
                          <LuTrendingUp className="size-4 text-[#287E29]" aria-hidden /> Điểm chuẩn THPT
                        </span>
                        <p className="mt-0.5 text-[11px] font-normal text-slate-500">
                          Khoảng điểm thấp nhất – cao nhất (thang 30)
                        </p>
                      </th>
                      {items.map((item, idx) => {
                        const tone = COMPARE_TONES[idx % COMPARE_TONES.length];
                        const isBest = schoolInsights?.widestScoreId === item.school.id;
                        return (
                          <td key={item.school.id} className="border-l border-slate-100 p-4 align-top sm:px-5">
                            {item.cutoffMin != null && item.cutoffMax != null ? (
                              <div>
                                <div className="flex flex-wrap items-center gap-2">
                                  <p className="text-base font-extrabold text-[#073A3B] tabular-nums">
                                    {item.cutoffMin === item.cutoffMax
                                      ? `${formatScore(item.cutoffMin)} điểm`
                                      : `${formatScore(item.cutoffMin)} – ${formatScore(item.cutoffMax)}`}
                                  </p>
                                  {isBest && (
                                    <span className="rounded-full bg-sky-50 px-2 py-0.5 text-[10.5px] font-extrabold text-sky-700">
                                      ✦ Dễ tiếp cận
                                    </span>
                                  )}
                                </div>
                                <ScoreRangeBar
                                  min={item.cutoffMin}
                                  max={item.cutoffMax}
                                  barClass={tone.bar}
                                  userScore={userThptScore}
                                />
                              </div>
                            ) : (
                              <span className="text-xs text-slate-400 italic">Chưa công bố điểm chuẩn THPT</span>
                            )}
                          </td>
                        );
                      })}
                    </tr>
                  )}

                  {/* Điểm xét Học bạ */}
                  {items.some((it) => it.hocbaMin != null) && (!diffOnly || diffFlags.hocba) && (
                    <tr className="transition-colors hover:bg-slate-50/70">
                      <th scope="row" className="bg-[#F8FBFC] p-4 align-top text-left sm:px-5">
                        <span className="inline-flex items-center gap-1.5 font-bold text-[#073A3B]">
                          <LuBookOpen className="size-4 text-[#287E29]" aria-hidden /> Điểm xét Học bạ
                        </span>
                        <p className="mt-0.5 text-[11px] font-normal text-slate-500">Khoảng điểm học bạ chính thức</p>
                      </th>
                      {items.map((item) => (
                        <td key={item.school.id} className="border-l border-slate-100 p-4 align-top sm:px-5">
                          {item.hocbaMin != null && item.hocbaMax != null ? (
                            <p className="font-extrabold text-[#073A3B] tabular-nums">
                              {item.hocbaMin === item.hocbaMax
                                ? `${formatScore(item.hocbaMin)} điểm`
                                : `${formatScore(item.hocbaMin)} – ${formatScore(item.hocbaMax)} điểm`}
                            </p>
                          ) : (
                            <span className="text-xs text-slate-400 italic">Không xét / chưa công bố</span>
                          )}
                        </td>
                      ))}
                    </tr>
                  )}

                  {/* Phương thức & Tổ hợp môn chủ đạo */}
                  {(!diffOnly || diffFlags.methods || diffFlags.combos) && (
                    <tr className="transition-colors hover:bg-slate-50/70">
                      <th scope="row" className="bg-[#F8FBFC] p-4 align-top text-left sm:px-5">
                        <span className="inline-flex items-center gap-1.5 font-bold text-[#073A3B]">
                          <LuLayers className="size-4 text-[#287E29]" aria-hidden /> Phương thức &amp; Tổ hợp
                        </span>
                        <p className="mt-0.5 text-[11px] font-normal text-slate-500">Cách xét tuyển &amp; khối thi phổ biến</p>
                      </th>
                      {items.map((item) => (
                        <td key={item.school.id} className="border-l border-slate-100 p-4 align-top sm:px-5">
                          {item.methods.length > 0 ? (
                            <div className="flex flex-wrap gap-1.5">
                              {item.methods.map((m, i) => (
                                <span
                                  key={i}
                                  className="rounded-md border border-[#CFDFE2] bg-[#F3F9FA] px-2 py-0.5 text-xs font-semibold text-[#073A3B]"
                                >
                                  {m.name}
                                </span>
                              ))}
                            </div>
                          ) : (
                            <span className="text-xs text-slate-400 italic">Đang cập nhật phương thức</span>
                          )}

                          {item.topCombos.length > 0 && (
                            <div className="mt-2.5 flex flex-wrap items-center gap-1">
                              <span className="text-[11px] text-slate-500">Khối chính:</span>
                              {item.topCombos.map((code) => (
                                <span
                                  key={code}
                                  className={cn(
                                    "rounded border px-1.5 py-0.5 font-mono text-[11px] font-bold",
                                    userProfile?.combo === code
                                      ? "border-[#41A336] bg-[#E8FAE8] text-[#1D6320]"
                                      : "border-slate-200 bg-white text-slate-700",
                                  )}
                                >
                                  {code}
                                </span>
                              ))}
                            </div>
                          )}
                        </td>
                      ))}
                    </tr>
                  )}

                  {/* Xu hướng điểm chuẩn 3 năm */}
                  <tr className="transition-colors hover:bg-slate-50/70">
                    <th scope="row" className="bg-[#F8FBFC] p-4 align-top text-left sm:px-5">
                      <span className="inline-flex items-center gap-1.5 font-bold text-[#073A3B]">
                        <LuHistory className="size-4 text-[#287E29]" aria-hidden /> Biến động 3 năm
                      </span>
                      <p className="mt-0.5 text-[11px] font-normal text-slate-500">Điểm TB và biên độ qua các năm</p>
                    </th>
                    {items.map((item) => {
                      const recent = item.cutoffsByYear.slice(-3);
                      return (
                        <td key={item.school.id} className="border-l border-slate-100 p-4 align-top sm:px-5">
                          {recent.length > 0 ? (
                            <div className="space-y-1.5">
                              {recent.map((c) => (
                                <div
                                  key={c.year}
                                  className="flex items-center justify-between rounded-xl border border-slate-100 bg-paper-50 px-3 py-1.5 text-xs"
                                >
                                  <span className="font-mono font-bold text-slate-600">{c.year}</span>
                                  <span className="font-extrabold text-[#073A3B] tabular-nums">
                                    TB {c.avgScore.toFixed(2)}{" "}
                                    <span className="font-normal text-slate-500">
                                      ({c.minScore.toFixed(1)}–{c.maxScore.toFixed(1)})
                                    </span>
                                  </span>
                                </div>
                              ))}
                            </div>
                          ) : (
                            <span className="text-xs text-slate-400 italic">Chưa đủ dữ liệu nhiều năm</span>
                          )}
                        </td>
                      );
                    })}
                  </tr>

                  {/* NHÓM 02: CHI PHÍ, THỜI GIAN & QUY MÔ ĐÀO TẠO */}
                  <CompareGroupHeaderRow step="02" title="Học phí, Hệ đào tạo & Quy mô tuyển sinh" colSpan={items.length + 1} />

                  {/* Học phí / năm + Ước tính toàn khoá */}
                  {(!diffOnly || diffFlags.tuition) && (
                    <tr className="transition-colors hover:bg-slate-50/70">
                      <th scope="row" className="bg-[#F8FBFC] p-4 align-top text-left sm:px-5">
                        <span className="inline-flex items-center gap-1.5 font-bold text-[#073A3B]">
                          <LuCoins className="size-4 text-[#287E29]" aria-hidden /> Học phí &amp; Tổng khoá
                        </span>
                        <p className="mt-0.5 text-[11px] font-normal text-slate-500">Mỗi năm &amp; ước tính khoá 4 năm</p>
                      </th>
                      {items.map((item) => {
                        const isBest = schoolInsights?.lowestTuitionId === item.school.id;
                        const yearsRef = item.durationMin ?? 4;
                        return (
                          <td key={item.school.id} className="border-l border-slate-100 p-4 align-top sm:px-5">
                            {hasTuitionData(item.tuitionMin, item.tuitionMax) ? (
                              <div>
                                <div className="flex flex-wrap items-center gap-2">
                                  <p className="text-base font-extrabold text-[#073A3B] tabular-nums">
                                    {formatTuition(item.tuitionMin, item.tuitionMax)}
                                    <span className="text-xs font-normal text-slate-500"> /năm</span>
                                  </p>
                                  {isBest && (
                                    <span className="rounded-full bg-[#E8FAE8] px-2 py-0.5 text-[10.5px] font-extrabold text-[#1D6320]">
                                      ✦ Tiết kiệm nhất
                                    </span>
                                  )}
                                </div>
                                <p className="mt-1 text-xs text-slate-500 tabular-nums">
                                  Ước tính {yearsRef} năm:{" "}
                                  <strong className="font-semibold text-slate-700">
                                    ~{formatTuition(item.tuitionMin * yearsRef, item.tuitionMax * yearsRef)}
                                  </strong>
                                </p>
                              </div>
                            ) : (
                              <span className="text-xs text-slate-400 italic">Chưa công bố học phí</span>
                            )}
                          </td>
                        );
                      })}
                    </tr>
                  )}

                  {/* Thời gian học & Hệ đào tạo */}
                  {(!diffOnly || diffFlags.durationAndSystem) && (
                    <tr className="transition-colors hover:bg-slate-50/70">
                      <th scope="row" className="bg-[#F8FBFC] p-4 align-top text-left sm:px-5">
                        <span className="inline-flex items-center gap-1.5 font-bold text-[#073A3B]">
                          <LuClock className="size-4 text-[#287E29]" aria-hidden /> Thời gian &amp; Hệ đào tạo
                        </span>
                        <p className="mt-0.5 text-[11px] font-normal text-slate-500">Số năm học &amp; các chương trình mở</p>
                      </th>
                      {items.map((item) => (
                        <td key={item.school.id} className="border-l border-slate-100 p-4 align-top sm:px-5">
                          <p className="font-extrabold text-[#073A3B] tabular-nums">
                            {formatDurationRange(item.durationMin, item.durationMax)}
                          </p>
                          {item.trainingTypes.length > 0 && (
                            <div className="mt-1.5 flex flex-wrap gap-1">
                              {item.trainingTypes.map((tt) => (
                                <span
                                  key={tt}
                                  className="rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-semibold text-slate-700"
                                >
                                  {tt}
                                </span>
                              ))}
                            </div>
                          )}
                        </td>
                      ))}
                    </tr>
                  )}

                  {/* Quy mô ngành, chương trình & chỉ tiêu */}
                  {(!diffOnly || diffFlags.scale) && (
                    <tr className="transition-colors hover:bg-slate-50/70">
                      <th scope="row" className="bg-[#F8FBFC] p-4 align-top text-left sm:px-5">
                        <span className="inline-flex items-center gap-1.5 font-bold text-[#073A3B]">
                          <LuGraduationCap className="size-4 text-[#287E29]" aria-hidden /> Quy mô tuyển sinh
                        </span>
                        <p className="mt-0.5 text-[11px] font-normal text-slate-500">Số ngành, chương trình &amp; chỉ tiêu</p>
                      </th>
                      {items.map((item) => {
                        const isBest = schoolInsights?.mostDiverseId === item.school.id;
                        return (
                          <td key={item.school.id} className="border-l border-slate-100 p-4 align-top sm:px-5">
                            <div className="flex flex-wrap items-center gap-2">
                              <p className="font-extrabold text-[#073A3B] tabular-nums">
                                {item.majors.length} ngành · {item.programCount} CTĐT
                              </p>
                              {isBest && (
                                <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[10.5px] font-extrabold text-amber-700">
                                  ✦ Đa dạng nhất
                                </span>
                              )}
                            </div>
                            {item.totalQuota > 0 && (
                              <p className="mt-1 text-xs text-slate-600 tabular-nums">
                                Tổng chỉ tiêu công bố: <strong>{formatNumber(item.totalQuota)}</strong>
                              </p>
                            )}
                            {item.school.students > 0 && (
                              <p className="mt-0.5 text-xs text-slate-500 tabular-nums">
                                Quy mô sinh viên: ~{formatNumber(item.school.students)}
                              </p>
                            )}
                          </td>
                        );
                      })}
                    </tr>
                  )}

                  {/* NHÓM 03: MÔI TRƯỜNG HỌC TẬP, ĐỊA ĐIỂM & HỌC BỔNG */}
                  <CompareGroupHeaderRow step="03" title="Loại hình trường, Cơ sở học & Chính sách học bổng" colSpan={items.length + 1} />

                  {/* Loại hình & Địa điểm */}
                  {(!diffOnly || diffFlags.typeAndLocation) && (
                    <tr className="transition-colors hover:bg-slate-50/70">
                      <th scope="row" className="bg-[#F8FBFC] p-4 align-top text-left sm:px-5">
                        <span className="inline-flex items-center gap-1.5 font-bold text-[#073A3B]">
                          <LuMapPin className="size-4 text-[#287E29]" aria-hidden /> Loại hình &amp; Cơ sở
                        </span>
                        <p className="mt-0.5 text-[11px] font-normal text-slate-500">Mô hình quản trị &amp; nơi học tập</p>
                      </th>
                      {items.map((item) => (
                        <td key={item.school.id} className="border-l border-slate-100 p-4 align-top sm:px-5">
                          <span className="inline-flex rounded-md border border-[#CFDFE2] bg-[#F3F9FA] px-2.5 py-0.5 text-xs font-bold text-[#0F4F50]">
                            {SCHOOL_TYPE_LABELS[item.school.type] || "Trường công lập"}
                          </span>
                          <p className="mt-2 font-bold text-[#073A3B]">
                            {item.school.city || "Toàn quốc"} ({REGION_LABELS[item.school.region]})
                          </p>
                          {item.school.campuses && item.school.campuses.length > 0 && (
                            <ul className="mt-1.5 space-y-0.5 text-xs text-slate-600">
                              {item.school.campuses.slice(0, 2).map((c, i) => (
                                <li key={i}>• {c}</li>
                              ))}
                            </ul>
                          )}
                        </td>
                      ))}
                    </tr>
                  )}

                  {/* Học bổng & Thế mạnh đào tạo */}
                  <tr className="transition-colors hover:bg-slate-50/70">
                    <th scope="row" className="bg-[#F8FBFC] p-4 align-top text-left sm:px-5">
                      <span className="font-bold text-[#073A3B]">Học bổng &amp; Thế mạnh</span>
                      <p className="mt-0.5 text-[11px] font-normal text-slate-500">Hỗ trợ tài chính &amp; định vị của trường</p>
                    </th>
                    {items.map((item) => (
                      <td key={item.school.id} className="border-l border-slate-100 p-4 align-top text-xs leading-relaxed text-slate-600 sm:px-5">
                        {item.school.scholarships && (
                          <p className="mb-2 rounded-xl border border-[#DCE9EA] bg-[#F8FBFC] p-2.5 text-slate-700">
                            <strong className="text-[#073A3B]">Học bổng: </strong>
                            <span className="line-clamp-2">{item.school.scholarships}</span>
                          </p>
                        )}
                        <p className="line-clamp-3">
                          {item.school.highlight || item.school.description || "Đang cập nhật thông tin điểm mạnh."}
                        </p>
                        <Link
                          href={`/truong/${item.school.slug}`}
                          className="mt-3 inline-flex items-center gap-1 font-bold text-[#287E29] hover:underline"
                        >
                          <span>Xem đầy đủ hồ sơ trường</span>
                          <LuExternalLink className="size-3.5" aria-hidden />
                        </Link>
                      </td>
                    ))}
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          {/* BIỂU ĐỒ XU HƯỚNG ĐIỂM CHUẨN QUA CÁC NĂM */}
          <div className="space-y-4">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h3 className="flex items-center gap-2 text-lg font-extrabold tracking-tight text-[#073A3B]">
                  <LuTrendingUp className="size-5 text-[#287E29]" aria-hidden />
                  Biểu đồ biến động điểm chuẩn qua các năm
                </h3>
                <p className="text-xs text-slate-600">
                  Chọn một ngành cụ thể bên phải để so trực tiếp đường điểm chuẩn của cùng ngành đó giữa các trường.
                </p>
              </div>

              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold text-slate-600">Chế độ biểu đồ:</span>
                <select
                  aria-label="Chế độ xem điểm chuẩn"
                  value={selectedChartMajorId}
                  onChange={(e) => setSelectedChartMajorId(e.target.value)}
                  className="rounded-xl border border-[#CFDFE2] bg-white px-3 py-2 text-xs font-bold text-[#073A3B] shadow-2xs focus:border-[#57D061] focus:outline-none"
                >
                  <option value="">Điểm chuẩn trung bình toàn trường</option>
                  {commonMajors.map((m) => (
                    <option key={m.id} value={m.id}>
                      Ngành: {m.name} ({m.count}/{items.length} trường mở)
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <SchoolCutoffChart schools={items} selectedMajorId={selectedChartMajorId || undefined} />
          </div>

          {/* BẢNG ĐỐI ĐẦU TRỰC TIẾP CÁC NGÀNH CÙNG MỞ */}
          <div className="overflow-hidden rounded-3xl border border-[#CFDFE2] bg-white shadow-xs">
            <div className="flex flex-col gap-3 border-b border-[#CFDFE2] bg-[#F3F9FA] px-5 py-4 sm:px-6 lg:flex-row lg:items-center lg:justify-between">
              <div>
                <h3 className="text-base font-extrabold text-[#073A3B] sm:text-lg">
                  Đối đầu điểm chuẩn từng ngành cụ thể
                </h3>
                <p className="mt-0.5 text-xs text-[#486668]">
                  Đặt cùng một ngành lên bàn cân để biết trường nào có điểm chuẩn mềm hơn hoặc cạnh tranh hơn.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div className="relative">
                  <LuSearch className="pointer-events-none absolute top-1/2 left-3 size-3.5 -translate-y-1/2 text-slate-400" aria-hidden />
                  <input
                    type="text"
                    value={majorQuery}
                    onChange={(e) => setMajorQuery(e.target.value)}
                    placeholder="Lọc nhanh tên hoặc mã ngành..."
                    className="rounded-xl border border-[#CFDFE2] bg-white py-1.5 pr-3 pl-8 text-xs font-medium text-slate-800 focus:border-[#57D061] focus:outline-none"
                  />
                </div>

                {sharedCount > 0 && (
                  <div className="inline-flex rounded-xl border border-[#CFDFE2] bg-white p-0.5 text-xs font-bold">
                    <button
                      type="button"
                      onClick={() => setSharedMajorOnly(true)}
                      className={cn(
                        "cursor-pointer rounded-lg px-2.5 py-1 transition-colors",
                        sharedMajorOnly ? "bg-[#073A3B] text-white" : "text-slate-600 hover:text-[#073A3B]",
                      )}
                    >
                      Ngành chung ({sharedCount})
                    </button>
                    <button
                      type="button"
                      onClick={() => setSharedMajorOnly(false)}
                      className={cn(
                        "cursor-pointer rounded-lg px-2.5 py-1 transition-colors",
                        !sharedMajorOnly ? "bg-[#073A3B] text-white" : "text-slate-600 hover:text-[#073A3B]",
                      )}
                    >
                      Tất cả ({commonMajors.length})
                    </button>
                  </div>
                )}
              </div>
            </div>

            {filteredMatrixMajors.length === 0 ? (
              <p className="p-8 text-center text-sm text-slate-500">
                Không tìm thấy ngành phù hợp với từ khoá đang lọc.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[700px] border-collapse text-left text-xs sm:text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 bg-[#F8FBFC] text-xs text-[#486668]">
                      <th className="px-4 py-3 font-extrabold sm:px-5">Ngành đào tạo</th>
                      {items.map((item, colIdx) => {
                        const tone = COMPARE_TONES[colIdx % COMPARE_TONES.length];
                        return (
                          <th key={item.school.id} className="border-l border-slate-100 px-4 py-3 font-extrabold text-[#073A3B]">
                            <span className="inline-flex items-center gap-1.5">
                              <span className={cn("size-2.5 rounded-full", tone.dot)} />
                              <span>{item.school.shortName || item.school.name}</span>
                            </span>
                          </th>
                        );
                      })}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredMatrixMajors.map((m) => {
                      const latestScores = items.map(
                        (it) => it.programs.find((p) => p.majorId === m.id)?.cutoffs?.[0]?.score ?? null,
                      );
                      const validScores = latestScores.filter((s): s is number => s !== null);
                      const minScore = validScores.length >= 2 ? Math.min(...validScores) : null;

                      return (
                        <tr key={m.id} className="transition-colors hover:bg-slate-50/70">
                          <td className="px-4 py-3.5 sm:px-5">
                            <p className="font-bold text-[#073A3B]">{m.name}</p>
                            <p className="mt-0.5 font-mono text-[11px] text-slate-500">Mã {m.code}</p>
                          </td>
                          {items.map((item) => {
                            const prog = item.programs.find((p) => p.majorId === m.id);
                            if (!prog) {
                              return (
                                <td key={item.school.id} className="border-l border-slate-100 px-4 py-3.5 text-xs text-slate-400 italic">
                                  Không mở ngành
                                </td>
                              );
                            }
                            const cutoffs = prog.cutoffs || [];
                            const latest = cutoffs[0];
                            const isLowest = latest != null && minScore != null && latest.score === minScore;
                            return (
                              <td key={item.school.id} className="border-l border-slate-100 px-4 py-3.5">
                                {latest ? (
                                  <div className="space-y-1">
                                    <div className="flex flex-wrap items-center gap-1.5">
                                      <span
                                        className={cn(
                                          "inline-flex items-center rounded-lg px-2.5 py-0.5 font-mono text-xs font-extrabold tabular-nums",
                                          isLowest
                                            ? "border border-[#BBE5C3] bg-[#E8FAE8] text-[#1D6320]"
                                            : "bg-slate-100 text-[#073A3B]",
                                        )}
                                      >
                                        {latest.score.toFixed(2)} đ ({latest.year})
                                      </span>
                                      {isLowest && (
                                        <span className="text-[10.5px] font-bold text-[#287E29]">Dễ đỗ hơn</span>
                                      )}
                                    </div>
                                    {hasTuitionData(prog.tuitionMin, prog.tuitionMax) && (
                                      <p className="text-[11px] text-slate-500 tabular-nums">
                                        HP: {formatTuition(prog.tuitionMin, prog.tuitionMax)}/năm
                                      </p>
                                    )}
                                  </div>
                                ) : (
                                  <span className="text-xs text-slate-400">Chưa có điểm</span>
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
            )}
          </div>
        </div>
      )}

      {/* MODAL CHỌN TRƯỜNG ĐẠI HỌC */}
      {isAddOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-xs"
          onClick={(e) => {
            if (e.target === e.currentTarget) setIsAddOpen(false);
          }}
        >
          <div
            ref={modalRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby="school-compare-dialog-title"
            className="flex max-h-[85vh] w-full max-w-2xl flex-col overflow-hidden rounded-3xl border border-[#CFDFE2] bg-white shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
              <div>
                <h3 id="school-compare-dialog-title" className="text-lg font-extrabold text-[#073A3B]">
                  Chọn trường đại học vào bàn cân ({selectedIds.length}/{MAX_COMPARE})
                </h3>
                <p className="text-xs text-slate-500">Tìm theo tên trường, tên viết tắt, mã trường hoặc khu vực</p>
              </div>
              <button
                aria-label="Đóng"
                type="button"
                onClick={() => setIsAddOpen(false)}
                className="cursor-pointer rounded-xl p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <LuX className="size-5" aria-hidden />
              </button>
            </div>

            <div className="space-y-3 border-b border-slate-100 bg-paper-50 px-6 py-4">
              <div className="relative">
                <LuSearch className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-slate-400" aria-hidden />
                <input
                  id={searchInputId}
                  type="text"
                  data-autofocus
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Nhập tên trường hoặc mã trường, VD: Bách Khoa, Kinh tế Quốc dân, QSB..."
                  className="w-full rounded-xl border border-[#CFDFE2] bg-white py-2.5 pr-4 pl-10 text-sm font-medium text-slate-900 focus:border-[#57D061] focus:ring-2 focus:ring-[#57D061]/25 focus:outline-none"
                />
              </div>

              <div className="flex flex-wrap gap-1.5">
                {(["all", "bac", "trung", "nam"] as const).map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => setSearchRegion(r)}
                    className={cn(
                      "cursor-pointer rounded-full px-3 py-1 text-xs font-bold transition-colors",
                      searchRegion === r
                        ? "bg-[#073A3B] text-white"
                        : "border border-[#CFDFE2] bg-white text-slate-600 hover:bg-slate-100",
                    )}
                  >
                    {r === "all" ? "Tất cả khu vực" : REGION_LABELS[r]}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex-1 space-y-2 overflow-y-auto p-4 sm:p-6">
              {searchResults.length === 0 ? (
                <p className="py-10 text-center text-sm text-slate-500">Không tìm thấy trường phù hợp.</p>
              ) : (
                searchResults.map((school) => {
                  const isSelected = selectedIds.includes(school.id);
                  return (
                    <button
                      key={school.id}
                      type="button"
                      disabled={isSelected}
                      onClick={() => handleAddSchool(school)}
                      className={cn(
                        "flex w-full cursor-pointer items-center justify-between gap-3 rounded-2xl border p-3.5 text-left transition-all",
                        isSelected
                          ? "cursor-not-allowed border-[#C9F7CE] bg-[#F4FFF4] opacity-75"
                          : "border-slate-200 bg-white hover:border-[#57D061] hover:bg-[#F7FFF0]",
                      )}
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <SchoolLogo school={school} size="sm" />
                        <div className="min-w-0">
                          <p className="truncate text-sm font-bold text-[#073A3B]">{school.name}</p>
                          <p className="text-xs text-slate-500">
                            {school.city || REGION_LABELS[school.region]} · {SCHOOL_TYPE_LABELS[school.type]}
                            {school.code ? ` · Mã ${school.code}` : ""}
                          </p>
                        </div>
                      </div>

                      {isSelected ? (
                        <span className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-[#E8FAE8] px-2.5 py-1 text-xs font-bold text-[#287E29]">
                          <LuCheck className="size-3.5" aria-hidden /> Đã chọn
                        </span>
                      ) : (
                        <span className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-[#CFDFE2] bg-white px-3 py-1.5 text-xs font-bold text-[#073A3B]">
                          <LuPlus className="size-3.5" aria-hidden /> Thêm
                        </span>
                      )}
                    </button>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
