"use client";

import { useId, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  LuArrowLeftRight,
  LuBookOpen,
  LuBriefcase,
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
  LuPlus,
  LuSearch,
  LuSparkles,
  LuTarget,
  LuTrash2,
  LuTrendingUp,
  LuX,
} from "react-icons/lu";
import type { Combo, Major, MajorGroup, RiasecType, Subject } from "@/domain/types";
import { formatNumber, formatScore, formatTuition, hasTuitionData } from "@/lib/format";
import { REGION_LABELS, SCHOOL_TYPE_LABELS } from "@/services/program.filters";
import { MAX_COMPARE, useTrovio } from "@/stores/trovio-store";
import {
  COMPARE_TONES,
  CompareGroupHeaderRow,
  formatDurationRange,
  ScoreRangeBar,
} from "@/components/compare/compare-primitives";
import { GroupIcon } from "@/components/ui/group-icon";
import { useModal } from "@/components/ui/use-modal";
import { cn } from "@/lib/cn";
import { useMajorCompare } from "./use-major-compare";

export interface MajorCompareViewProps {
  initialMajors: Major[];
  groups: MajorGroup[];
  combos: Combo[];
  subjects: Subject[];
}

const RIASEC_LABELS: Record<RiasecType, string> = {
  R: "R · Thực tế kỹ thuật",
  I: "I · Nghiên cứu phân tích",
  A: "A · Sáng tạo nghệ thuật",
  S: "S · Xã hội cộng đồng",
  E: "E · Quản trị kinh doanh",
  C: "C · Nghiệp vụ quy trình",
};

export function MajorCompareView({ initialMajors, groups, combos, subjects }: MajorCompareViewProps) {
  const searchInputId = useId();
  const modalRef = useRef<HTMLDivElement>(null);
  const store = useTrovio();
  const [diffOnly, setDiffOnly] = useState(false);

  const {
    selectedIds,
    items,
    loading,
    searchQuery,
    setSearchQuery,
    searchGroupId,
    setSearchGroupId,
    searchResults,
    groupMap,
    isAddOpen,
    setIsAddOpen,
    handleAddMajor,
    handleRemoveMajor,
    handleClearAll,
    handleToggleFavorite,
    isInterestedMajor,
    hydrated,
  } = useMajorCompare({ initialMajors, groups });

  useModal(modalRef, isAddOpen, () => setIsAddOpen(false));

  const subjectMap = useMemo(() => new Map(subjects.map((s) => [s.id, s.name])), [subjects]);
  const comboMap = useMemo(() => new Map(combos.map((c) => [c.code, c])), [combos]);

  const userProfile = hydrated ? store.profile : null;
  const userThptScore =
    userProfile && (!userProfile.method || userProfile.method === "thpt") && userProfile.admission?.total > 0
      ? userProfile.admission.total
      : null;
  const userRiasecTop = hydrated && store.riasec && !store.riasec.isFlatProfile ? store.riasec.code : null;

  // Tóm tắt 5 giây giữa các ngành
  const insights = useMemo(() => {
    if (items.length < 2) return null;
    const mostSchools = [...items].sort((a, b) => b.schoolCount - a.schoolCount)[0];
    const withCutoff = items.filter((i) => i.cutoffMin != null);
    const widestEntry = withCutoff.length ? [...withCutoff].sort((a, b) => a.cutoffMin! - b.cutoffMin!)[0] : null;
    const withTuition = items.filter((i) => hasTuitionData(i.tuitionMin, i.tuitionMax));
    const lowestTuition = withTuition.length ? [...withTuition].sort((a, b) => a.tuitionMin - b.tuitionMin)[0] : null;

    return {
      mostSchoolsId: mostSchools?.schoolCount > 0 ? mostSchools.major.id : null,
      mostSchools,
      widestEntryId: widestEntry?.major.id ?? null,
      widestEntry,
      lowestTuitionId: lowestTuition?.major.id ?? null,
      lowestTuition,
    };
  }, [items]);

  const diffFlags = useMemo(() => {
    return {
      thpt: new Set(items.map((i) => `${i.cutoffMin ?? ""}_${i.cutoffMax ?? ""}`)).size > 1,
      hocba: new Set(items.map((i) => `${i.hocbaMin ?? ""}_${i.hocbaMax ?? ""}`)).size > 1,
      combos: new Set(items.map((i) => i.combos.slice(0, 5).join(","))).size > 1,
      methods: new Set(items.map((i) => i.methods.join(","))).size > 1,
      tuition: new Set(items.map((i) => `${i.tuitionMin}_${i.tuitionMax}`)).size > 1,
      durationAndSystem:
        new Set(items.map((i) => `${i.durationMin ?? ""}_${i.durationMax ?? ""}_${i.trainingTypes.join(",")}`)).size > 1,
      scale: new Set(items.map((i) => `${i.schoolCount}_${i.publicSchoolCount}_${i.programCount}`)).size > 1,
      group: new Set(items.map((i) => i.group.id)).size > 1,
      riasec: new Set(items.map((i) => i.major.riasec.join(","))).size > 1,
      careers: new Set(items.map((i) => i.careers.join(","))).size > 1,
    };
  }, [items]);

  return (
    <div className="space-y-6">
      {/* 1. Khay 4 ô chọn ngành trực quan */}
      <div className="rounded-3xl border border-[#CFDFE2] bg-white p-5 shadow-xs sm:p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full bg-[#E8FAE8] px-3 py-1 text-xs font-extrabold text-[#287E29]">
              <LuArrowLeftRight className="size-3.5" aria-hidden />
              <span>
                Đang chọn {selectedIds.length}/{MAX_COMPARE} ngành đào tạo
              </span>
            </div>
            <h1 className="mt-2 text-xl font-extrabold tracking-tight text-[#073A3B] sm:text-2xl">
              Chọn từ 2 đến 4 ngành học để đặt lên bàn cân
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
                <span>Thêm ngành học</span>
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
            const saved = hydrated && isInterestedMajor(item.major.id);
            return (
              <div
                key={item.major.id}
                className={cn(
                  "relative flex items-center gap-3 rounded-2xl border p-3.5 transition-all",
                  tone.chip,
                  tone.header,
                )}
              >
                <span className="flex size-12 shrink-0 items-center justify-center rounded-xl border border-white bg-white p-1 shadow-2xs">
                  <GroupIcon group={item.group} className="size-9 rounded-lg" />
                </span>
                <div className="min-w-0 flex-1 pr-10">
                  <span className={cn("inline-block rounded-md px-1.5 py-0.5 font-mono text-[10px] uppercase", tone.badge)}>
                    Mã {item.major.code}
                  </span>
                  <h3 className="mt-1 line-clamp-1 text-sm font-extrabold text-[#073A3B]" title={item.major.name}>
                    {item.major.name}
                  </h3>
                  <p className="truncate text-xs text-slate-600">{item.group.name}</p>
                </div>

                <div className="absolute top-2.5 right-2 flex items-center gap-0.5">
                  <button
                    type="button"
                    onClick={() => handleToggleFavorite(item.major.id, item.major.name)}
                    aria-label={saved ? "Bỏ lưu ngành" : "Lưu ngành"}
                    className={cn(
                      "cursor-pointer rounded-lg p-1 transition-colors",
                      saved ? "text-rose-500" : "text-slate-400 hover:text-rose-500",
                    )}
                  >
                    <LuHeart className={cn("size-3.5", saved && "fill-current")} aria-hidden />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleRemoveMajor(item.major.id, item.major.name)}
                    aria-label={`Bỏ ${item.major.name}`}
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
              key={`empty-${i}`}
              type="button"
              onClick={() => setIsAddOpen(true)}
              className="flex min-h-[84px] cursor-pointer items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-slate-200 bg-paper-50/60 p-4 text-xs font-bold text-slate-500 transition-colors hover:border-[#57D061] hover:bg-[#F7FFF0] hover:text-[#073A3B]"
            >
              <LuPlus className="size-4" aria-hidden />
              <span>Chọn thêm ngành</span>
            </button>
          ))}
        </div>
      </div>

      {/* 2. Trạng thái đang tải / chưa đủ 2 ngành / ma trận đối chiếu */}
      {loading ? (
        <div className="space-y-4">
          <div className="h-28 animate-pulse rounded-3xl bg-slate-100" />
          <div className="h-96 animate-pulse rounded-3xl bg-slate-100" />
        </div>
      ) : items.length < 2 ? (
        <div className="rounded-3xl border border-[#CFDFE2] bg-white p-10 text-center">
          <LuGraduationCap className="mx-auto size-12 text-slate-300" aria-hidden />
          <h3 className="mt-3 text-lg font-extrabold text-[#073A3B]">
            {items.length === 0
              ? "Chưa có ngành học nào trên bàn cân"
              : "Chọn thêm ít nhất 1 ngành nữa để bắt đầu đối chiếu"}
          </h3>
          <p className="mx-auto mt-1.5 max-w-md text-sm leading-relaxed text-slate-500">
            Đặt từ 2 đến 4 ngành cạnh nhau để so điểm chuẩn đầu vào, học phí toàn khoá, thời gian học, vị trí việc làm sau tốt nghiệp và các trường đại học mở ngành.
          </p>
          <div className="mt-5 flex flex-wrap justify-center gap-3">
            <button
              type="button"
              onClick={() => setIsAddOpen(true)}
              className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-[#57D061] px-5 py-2.5 text-sm font-extrabold text-[#073A3B] hover:bg-[#96D962]"
            >
              <LuPlus className="size-4" aria-hidden />
              <span>Chọn ngành để so sánh</span>
            </button>
            <Link
              href="/nganh"
              className="inline-flex items-center gap-2 rounded-xl border border-[#CFDFE2] bg-white px-5 py-2.5 text-sm font-bold text-[#073A3B] hover:bg-[#F3F9FA]"
            >
              Mở danh mục Tìm ngành
            </Link>
          </div>
        </div>
      ) : (
        <div className="space-y-6">
          {/* TÓM TẮT NHANH 5 GIÂY */}
          {insights && (
            <section aria-label="Tóm tắt điểm nổi bật" className="grid grid-cols-1 gap-3 md:grid-cols-3">
              {insights.widestEntry && (
                <div className="rounded-2xl border border-sky-200 bg-white p-4 shadow-2xs">
                  <div className="flex items-center gap-2 text-xs font-extrabold tracking-wide text-sky-700 uppercase">
                    <LuTrendingUp className="size-4 shrink-0" aria-hidden />
                    <span>Ngưỡng điểm vào dễ tiếp cận nhất</span>
                  </div>
                  <p className="mt-2 text-base font-extrabold text-[#073A3B]">{insights.widestEntry.major.name}</p>
                  <p className="mt-0.5 text-xs text-slate-600">
                    Điểm chuẩn khởi điểm từ{" "}
                    <strong className="text-[#073A3B]">{formatScore(insights.widestEntry.cutoffMin!)} điểm</strong> (thang 30).
                  </p>
                </div>
              )}

              {insights.lowestTuition && (
                <div className="rounded-2xl border border-[#BBE5C3] bg-white p-4 shadow-2xs">
                  <div className="flex items-center gap-2 text-xs font-extrabold tracking-wide text-[#287E29] uppercase">
                    <LuCoins className="size-4 shrink-0" aria-hidden />
                    <span>Học phí khởi điểm mềm nhất</span>
                  </div>
                  <p className="mt-2 text-base font-extrabold text-[#073A3B]">{insights.lowestTuition.major.name}</p>
                  <p className="mt-0.5 text-xs text-slate-600">
                    Mức học phí bắt đầu từ{" "}
                    <strong className="text-[#073A3B]">
                      {formatTuition(insights.lowestTuition.tuitionMin, insights.lowestTuition.tuitionMin)}
                    </strong>
                    /năm.
                  </p>
                </div>
              )}

              {insights.mostSchoolsId && (
                <div className="rounded-2xl border border-amber-200 bg-white p-4 shadow-2xs">
                  <div className="flex items-center gap-2 text-xs font-extrabold tracking-wide text-amber-700 uppercase">
                    <LuBuilding2 className="size-4 shrink-0" aria-hidden />
                    <span>Rộng cửa chọn trường nhất</span>
                  </div>
                  <p className="mt-2 text-base font-extrabold text-[#073A3B]">{insights.mostSchools.major.name}</p>
                  <p className="mt-0.5 text-xs text-slate-600">
                    Mở đào tạo tại <strong className="text-[#073A3B]">{insights.mostSchools.schoolCount} trường</strong> ({insights.mostSchools.publicSchoolCount} công lập).
                  </p>
                </div>
              )}
            </section>
          )}

          {/* BẢNG ĐỐI CHIẾU 3 NHÓM TIÊU CHÍ CHUẨN QUYẾT ĐỊNH CHỌN NGÀNH */}
          <div className="overflow-hidden rounded-3xl border border-[#CFDFE2] bg-white shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#CFDFE2] bg-[#F3F9FA] px-5 py-4 sm:px-6">
              <div>
                <h3 className="text-base font-extrabold text-[#073A3B] sm:text-lg">
                  Bảng đối chiếu chuyên sâu ({items.length} ngành)
                </h3>
                <p className="mt-0.5 text-xs text-[#486668]">
                  Chia theo 3 góc nhìn: <strong>Đầu vào &amp; Tổ hợp môn</strong> · <strong>Học phí, Thời gian &amp; Quy mô trường</strong> · <strong>Việc làm đầu ra &amp; Tính cách</strong>.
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
                    <col key={item.major.id} />
                  ))}
                </colgroup>

                <thead>
                  <tr className="border-b border-[#CFDFE2] bg-white align-top">
                    <th scope="col" className="bg-[#F8FBFC] p-4 text-xs font-extrabold tracking-wider text-[#486668] uppercase sm:p-5">
                      Tiêu chí chọn ngành
                    </th>
                    {items.map((item, idx) => {
                      const tone = COMPARE_TONES[idx % COMPARE_TONES.length];
                      return (
                        <th
                          key={item.major.id}
                          scope="col"
                          className={cn("border-l border-slate-100 p-4 align-top sm:p-5", tone.header)}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <span className={cn("inline-flex items-center gap-1.5 rounded-md px-2 py-0.5 font-mono text-[10.5px]", tone.badge)}>
                                <span className={cn("size-2 rounded-full", tone.dot)} />
                                Mã {item.major.code}
                              </span>
                              <Link
                                href={`/nganh/${item.major.slug}`}
                                className="mt-2 block text-base font-extrabold text-[#073A3B] hover:text-primary-700 hover:underline"
                              >
                                {item.major.name}
                              </Link>
                              <p className="mt-0.5 text-xs font-normal text-slate-500">{item.group.name}</p>
                            </div>
                            <Link
                              href={`/nganh/${item.major.slug}`}
                              aria-label={`Xem chi tiết ${item.major.name}`}
                              className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-500 transition-colors hover:border-[#57D061] hover:text-[#073A3B]"
                            >
                              <LuExternalLink className="size-3.5" aria-hidden />
                            </Link>
                          </div>
                        </th>
                      );
                    })}
                  </tr>
                </thead>

                <tbody className="divide-y divide-slate-100 text-xs sm:text-sm">
                  {/* NHÓM 01: ĐIỂM ĐẦU VÀO & TỔ HỢP MÔN */}
                  <CompareGroupHeaderRow step="01" title="Điểm chuẩn đầu vào, Tổ hợp môn & Phương thức xét" colSpan={items.length + 1} />

                  {/* Hàng cá nhân hoá nếu học sinh đã nhập điểm */}
                  {userThptScore != null && (
                    <tr className="bg-[#FFFDF9]">
                      <th scope="row" className="bg-[#FFF9F2] p-4 align-top text-left sm:px-5">
                        <span className="inline-flex items-center gap-1.5 font-bold text-[#9A4D12]">
                          <LuTarget className="size-4 text-[#FF6531]" aria-hidden /> Cơ hội theo điểm của bạn
                        </span>
                        <p className="mt-0.5 text-[11px] font-normal text-[#8F5B34]">
                          Hồ sơ: {userThptScore.toFixed(2)} đ ({userProfile?.combo})
                        </p>
                      </th>
                      {items.map((item) => {
                        const withCutoff = item.schools.filter((s) => s.latestCutoff != null);
                        const eligibleSchools = withCutoff.filter((s) => s.latestCutoff! <= userThptScore).length;
                        return (
                          <td key={item.major.id} className="border-l border-slate-100 p-4 align-top sm:px-5">
                            {withCutoff.length > 0 ? (
                              <div>
                                <span
                                  className={cn(
                                    "inline-flex rounded-full px-2.5 py-0.5 text-xs font-extrabold",
                                    eligibleSchools > 0
                                      ? "bg-[#E8FAE8] text-[#1D6320]"
                                      : "bg-amber-50 text-amber-800",
                                  )}
                                >
                                  {eligibleSchools > 0
                                    ? `Đạt ngưỡng tại ${eligibleSchools}/${withCutoff.length} trường`
                                    : "Cao hơn điểm hiện tại"}
                                </span>
                                {userProfile?.combo && item.combos.includes(userProfile.combo) && (
                                  <p className="mt-1 text-[11px] font-semibold text-[#287E29]">
                                    ✓ Có xét tổ hợp {userProfile.combo} của bạn
                                  </p>
                                )}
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
                      <th scope="row" className="bg-[#F8FBFC] p-4 align-top text-left sm:p-5">
                        <span className="inline-flex items-center gap-2 font-bold text-[#073A3B]">
                          <LuTrendingUp className="size-4 text-[#287E29]" aria-hidden /> Điểm chuẩn THPT
                        </span>
                        <p className="mt-0.5 text-[11px] font-normal text-slate-500">Khoảng điểm đầu vào thang 30</p>
                      </th>
                      {items.map((item, idx) => {
                        const isBest = insights?.widestEntryId === item.major.id;
                        const tone = COMPARE_TONES[idx % COMPARE_TONES.length];
                        return (
                          <td key={item.major.id} className="border-l border-slate-100 p-4 align-top sm:p-5">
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
                                      ✦ Ngưỡng vào rộng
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
                              <span className="text-xs text-slate-400 italic">Chưa có dữ liệu điểm chuẩn</span>
                            )}
                          </td>
                        );
                      })}
                    </tr>
                  )}

                  {/* Điểm Học bạ */}
                  {items.some((item) => item.hocbaMin != null) && (!diffOnly || diffFlags.hocba) && (
                    <tr className="transition-colors hover:bg-slate-50/70">
                      <th scope="row" className="bg-[#F8FBFC] p-4 align-top text-left sm:p-5">
                        <span className="inline-flex items-center gap-2 font-bold text-[#073A3B]">
                          <LuGraduationCap className="size-4 text-[#287E29]" aria-hidden /> Điểm xét Học bạ
                        </span>
                        <p className="mt-0.5 text-[11px] font-normal text-slate-500">Khoảng điểm học bạ chính thức</p>
                      </th>
                      {items.map((item) => (
                        <td key={item.major.id} className="border-l border-slate-100 p-4 align-top sm:p-5">
                          {item.hocbaMin != null && item.hocbaMax != null ? (
                            <p className="font-extrabold text-[#073A3B] tabular-nums">
                              {item.hocbaMin === item.hocbaMax
                                ? `${formatScore(item.hocbaMin)} điểm`
                                : `${formatScore(item.hocbaMin)} – ${formatScore(item.hocbaMax)} điểm`}
                            </p>
                          ) : (
                            <span className="text-xs text-slate-400 italic">Chưa có số công bố</span>
                          )}
                        </td>
                      ))}
                    </tr>
                  )}

                  {/* Tổ hợp môn xét tuyển */}
                  {(!diffOnly || diffFlags.combos) && (
                    <tr className="transition-colors hover:bg-slate-50/70">
                      <th scope="row" className="bg-[#F8FBFC] p-4 align-top text-left sm:p-5">
                        <span className="inline-flex items-center gap-2 font-bold text-[#073A3B]">
                          <LuBookOpen className="size-4 text-[#287E29]" aria-hidden /> Tổ hợp môn xét tuyển
                        </span>
                        <p className="mt-0.5 text-[11px] font-normal text-slate-500">Các khối môn cần ôn tập trọng tâm</p>
                      </th>
                      {items.map((item) => (
                        <td key={item.major.id} className="border-l border-slate-100 p-4 align-top sm:p-5">
                          {item.combos.length > 0 ? (
                            <div className="space-y-1.5">
                              {item.combos.slice(0, 4).map((code, i) => {
                                const isUserCombo = userProfile?.combo === code;
                                return (
                                  <div key={code} className="flex items-center gap-2 text-xs">
                                    <span
                                      className={cn(
                                        "inline-flex min-w-[44px] justify-center rounded-md border px-1.5 py-0.5 font-mono font-extrabold",
                                        isUserCombo || i === 0
                                          ? "border-[#57D061] bg-[#E8FAE8] text-[#073A3B]"
                                          : "border-[#CFDFE2] bg-[#F3F9FA] text-[#073A3B]",
                                      )}
                                    >
                                      {code}
                                    </span>
                                    <span className="text-slate-600">
                                      {comboMap.get(code)?.subjects.map((id) => subjectMap.get(id) ?? id).join(" · ") || ""}
                                    </span>
                                  </div>
                                );
                              })}
                            </div>
                          ) : (
                            <span className="text-xs text-slate-400 italic">Chưa cập nhật</span>
                          )}
                        </td>
                      ))}
                    </tr>
                  )}

                  {/* Phương thức & Xu hướng 3 năm */}
                  <tr className="transition-colors hover:bg-slate-50/70">
                    <th scope="row" className="bg-[#F8FBFC] p-4 align-top text-left sm:p-5">
                      <span className="inline-flex items-center gap-2 font-bold text-[#073A3B]">
                        <LuHistory className="size-4 text-[#287E29]" aria-hidden /> Biến động điểm 3 năm
                      </span>
                      <p className="mt-0.5 text-[11px] font-normal text-slate-500">Điểm TB &amp; phương thức áp dụng</p>
                    </th>
                    {items.map((item) => {
                      const recent = item.cutoffsByYear.slice(-3);
                      return (
                        <td key={item.major.id} className="border-l border-slate-100 p-4 align-top sm:p-5">
                          {recent.length > 0 ? (
                            <div className="space-y-1.5">
                              {recent.map((row) => (
                                <div
                                  key={row.year}
                                  className="flex items-center justify-between gap-2 rounded-xl border border-slate-100 bg-paper-50 px-3 py-1.5 text-xs"
                                >
                                  <span className="font-mono font-bold text-slate-600">{row.year}</span>
                                  <span className="font-extrabold text-[#073A3B] tabular-nums">
                                    TB {formatScore(row.avgScore)}{" "}
                                    <span className="font-normal text-slate-500">
                                      ({formatScore(row.minScore)}–{formatScore(row.maxScore)})
                                    </span>
                                  </span>
                                </div>
                              ))}
                            </div>
                          ) : (
                            <span className="text-xs text-slate-400 italic">Chưa đủ dữ liệu nhiều năm</span>
                          )}
                          {item.methods.length > 0 && (
                            <div className="mt-2.5 flex flex-wrap gap-1">
                              {item.methods.slice(0, 3).map((m) => (
                                <span
                                  key={m}
                                  className="rounded border border-slate-200 bg-white px-2 py-0.5 text-[11px] text-slate-600"
                                >
                                  {m}
                                </span>
                              ))}
                            </div>
                          )}
                        </td>
                      );
                    })}
                  </tr>

                  {/* NHÓM 02: CHI PHÍ, THỜI GIAN HỌC & PHÂN BỐ TRƯỜNG ĐÀO TẠO */}
                  <CompareGroupHeaderRow step="02" title="Học phí, Thời gian học & Phân bố trường mở ngành" colSpan={items.length + 1} />

                  {/* Học phí / năm + Tổng khoá */}
                  {(!diffOnly || diffFlags.tuition) && (
                    <tr className="transition-colors hover:bg-slate-50/70">
                      <th scope="row" className="bg-[#F8FBFC] p-4 align-top text-left sm:p-5">
                        <span className="inline-flex items-center gap-2 font-bold text-[#073A3B]">
                          <LuCoins className="size-4 text-[#287E29]" aria-hidden /> Học phí &amp; Tổng khoá
                        </span>
                        <p className="mt-0.5 text-[11px] font-normal text-slate-500">Mỗi năm &amp; ước tính trọn khoá học</p>
                      </th>
                      {items.map((item) => {
                        const isBest = insights?.lowestTuitionId === item.major.id;
                        const yearsRef = item.durationMin ?? 4;
                        return (
                          <td key={item.major.id} className="border-l border-slate-100 p-4 align-top sm:p-5">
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
                              <span className="text-xs text-slate-400 italic">Chưa có dữ liệu học phí</span>
                            )}
                          </td>
                        );
                      })}
                    </tr>
                  )}

                  {/* Thời gian đào tạo & Hệ đào tạo */}
                  {(!diffOnly || diffFlags.durationAndSystem) && (
                    <tr className="transition-colors hover:bg-slate-50/70">
                      <th scope="row" className="bg-[#F8FBFC] p-4 align-top text-left sm:p-5">
                        <span className="inline-flex items-center gap-2 font-bold text-[#073A3B]">
                          <LuClock className="size-4 text-[#287E29]" aria-hidden /> Thời gian &amp; Hệ đào tạo
                        </span>
                        <p className="mt-0.5 text-[11px] font-normal text-slate-500">Cử nhân 4 năm hay Kỹ sư / Bác sĩ</p>
                      </th>
                      {items.map((item) => (
                        <td key={item.major.id} className="border-l border-slate-100 p-4 align-top sm:p-5">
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

                  {/* Độ phủ trường mở ngành (Công lập & 3 miền) */}
                  {(!diffOnly || diffFlags.scale) && (
                    <tr className="transition-colors hover:bg-slate-50/70">
                      <th scope="row" className="bg-[#F8FBFC] p-4 align-top text-left sm:p-5">
                        <span className="inline-flex items-center gap-2 font-bold text-[#073A3B]">
                          <LuBuilding2 className="size-4 text-[#287E29]" aria-hidden /> Độ phủ trường mở ngành
                        </span>
                        <p className="mt-0.5 text-[11px] font-normal text-slate-500">Tỷ lệ công lập &amp; phân bố Bắc–Trung–Nam</p>
                      </th>
                      {items.map((item) => {
                        const isBest = insights?.mostSchoolsId === item.major.id;
                        return (
                          <td key={item.major.id} className="border-l border-slate-100 p-4 align-top sm:p-5">
                            <div className="flex flex-wrap items-center gap-2">
                              <p className="text-base font-extrabold text-[#073A3B] tabular-nums">
                                {item.schoolCount > 0 ? `${item.schoolCount} trường` : "Chưa cập nhật"}
                              </p>
                              {isBest && (
                                <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[10.5px] font-extrabold text-amber-700">
                                  ✦ Nhiều lựa chọn nhất
                                </span>
                              )}
                            </div>
                            <p className="mt-1 text-xs text-slate-600 tabular-nums">
                              <strong>{item.publicSchoolCount}</strong> công lập · <strong>{item.programCount}</strong> chương trình
                              {item.totalQuota > 0 ? ` · ~${formatNumber(item.totalQuota)} chỉ tiêu` : ""}
                            </p>
                            {item.schoolCount > 0 && (
                              <div className="mt-2 flex flex-wrap gap-1 text-[11px] font-semibold text-slate-600">
                                <span className="rounded bg-slate-100 px-2 py-0.5">Bắc: {item.regionCounts.bac}</span>
                                <span className="rounded bg-slate-100 px-2 py-0.5">Trung: {item.regionCounts.trung}</span>
                                <span className="rounded bg-slate-100 px-2 py-0.5">Nam: {item.regionCounts.nam}</span>
                              </div>
                            )}
                          </td>
                        );
                      })}
                    </tr>
                  )}

                  {/* NHÓM 03: ĐẦU RA NGHỀ NGHIỆP, KIẾN THỨC & TRƯỜNG TIÊU BIỂU */}
                  <CompareGroupHeaderRow step="03" title="Việc làm sau tốt nghiệp, Tính cách phù hợp & Trường tiêu biểu" colSpan={items.length + 1} />

                  {/* Vị trí việc làm & Định hướng nghề nghiệp */}
                  {(!diffOnly || diffFlags.careers) && (
                    <tr className="transition-colors hover:bg-slate-50/70">
                      <th scope="row" className="bg-[#F8FBFC] p-4 align-top text-left sm:p-5">
                        <span className="inline-flex items-center gap-2 font-bold text-[#073A3B]">
                          <LuBriefcase className="size-4 text-[#287E29]" aria-hidden /> Ra trường làm nghề gì?
                        </span>
                        <p className="mt-0.5 text-[11px] font-normal text-slate-500">Vị trí công việc &amp; kiến thức cốt lõi</p>
                      </th>
                      {items.map((item) => (
                        <td key={item.major.id} className="border-l border-slate-100 p-4 align-top sm:p-5">
                          {item.careers.length > 0 ? (
                            <div className="flex flex-wrap gap-1.5">
                              {item.careers.slice(0, 5).map((job) => (
                                <span
                                  key={job}
                                  className="rounded-lg border border-[#CBE2E0] bg-[#EAF5F4] px-2.5 py-1 text-xs font-bold text-[#0F4F50]"
                                >
                                  {job}
                                </span>
                              ))}
                            </div>
                          ) : null}

                          <p className={cn("text-xs leading-relaxed text-slate-600", item.careers.length > 0 && "mt-2.5")}>
                            {item.careerOrientation ||
                              item.knowledge ||
                              item.major.summary ||
                              item.major.description ||
                              "Đang cập nhật mô tả nghề nghiệp chi tiết."}
                          </p>
                        </td>
                      ))}
                    </tr>
                  )}

                  {/* Tính cách Holland RIASEC + Khớp hồ sơ người dùng */}
                  {(!diffOnly || diffFlags.riasec) && (
                    <tr className="transition-colors hover:bg-slate-50/70">
                      <th scope="row" className="bg-[#F8FBFC] p-4 align-top text-left sm:p-5">
                        <span className="inline-flex items-center gap-2 font-bold text-[#073A3B]">
                          <LuSparkles className="size-4 text-[#287E29]" aria-hidden /> Độ hợp tính cách RIASEC
                        </span>
                        <p className="mt-0.5 text-[11px] font-normal text-slate-500">Nhóm sở thích hoạt động tương ứng</p>
                      </th>
                      {items.map((item) => {
                        const matchedTypes = userRiasecTop
                          ? item.major.riasec.filter((r) => userRiasecTop.includes(r))
                          : [];
                        return (
                          <td key={item.major.id} className="border-l border-slate-100 p-4 align-top sm:p-5">
                            {item.major.riasec.length > 0 ? (
                              <div>
                                <div className="flex flex-wrap gap-1.5">
                                  {item.major.riasec.map((r) => (
                                    <span
                                      key={r}
                                      className={cn(
                                        "rounded-full border px-2.5 py-0.5 text-[11px] font-bold",
                                        userRiasecTop?.includes(r)
                                          ? "border-[#41A336] bg-[#E8FAE8] text-[#1D6320]"
                                          : "border-[#CFDFE2] bg-[#F8FBFC] text-[#0F4F50]",
                                      )}
                                    >
                                      {RIASEC_LABELS[r] ?? r}
                                    </span>
                                  ))}
                                </div>
                                {matchedTypes.length > 0 && (
                                  <p className="mt-1.5 text-[11px] font-bold text-[#287E29]">
                                    ✓ Khớp {matchedTypes.length} nhóm dẫn đầu trong bài RIASEC của bạn
                                  </p>
                                )}
                              </div>
                            ) : (
                              <span className="text-xs text-slate-400 italic">Chưa phân loại</span>
                            )}
                          </td>
                        );
                      })}
                    </tr>
                  )}

                  {/* Các trường đào tạo tiêu biểu */}
                  <tr className="transition-colors hover:bg-slate-50/70">
                    <th scope="row" className="bg-[#F8FBFC] p-4 align-top text-left sm:p-5">
                      <span className="inline-flex items-center gap-2 font-bold text-[#073A3B]">
                        <LuLayers className="size-4 text-[#287E29]" aria-hidden /> Trường đào tạo tiêu biểu
                      </span>
                      <p className="mt-0.5 text-[11px] font-normal text-slate-500">Điểm chuẩn &amp; khu vực tham khảo</p>
                    </th>
                    {items.map((item) => (
                      <td key={item.major.id} className="border-l border-slate-100 p-4 align-top sm:p-5">
                        {item.schools.length > 0 ? (
                          <ul className="space-y-2">
                            {item.schools.slice(0, 4).map((s) => (
                              <li
                                key={s.id}
                                className="rounded-xl border border-slate-100 bg-paper-50/80 p-2.5 text-xs transition-colors hover:border-[#CFDFE2]"
                              >
                                <Link
                                  href={`/truong/${s.slug}`}
                                  className="font-bold text-[#073A3B] hover:text-primary-700 hover:underline"
                                >
                                  {s.name} ({s.code})
                                </Link>
                                <div className="mt-1 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
                                  <span>
                                    {REGION_LABELS[s.region]} · {SCHOOL_TYPE_LABELS[s.type]}
                                  </span>
                                  {s.latestCutoff != null && (
                                    <span className="font-mono font-extrabold text-[#287E29] tabular-nums">
                                      {formatScore(s.latestCutoff)} đ
                                    </span>
                                  )}
                                </div>
                              </li>
                            ))}
                          </ul>
                        ) : (
                          <span className="text-xs text-slate-400 italic">Chưa có danh sách trường</span>
                        )}
                        <Link
                          href={`/chuong-trinh?majors=${encodeURIComponent(item.major.id)}`}
                          className="mt-3 inline-flex items-center gap-1 text-xs font-bold text-[#287E29] hover:underline"
                        >
                          Xem tất cả trường mở ngành ({item.schoolCount}) →
                        </Link>
                      </td>
                    ))}
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Modal chọn thêm ngành */}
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
            aria-labelledby="add-major-compare-title"
            className="flex max-h-[85vh] w-full max-w-2xl flex-col overflow-hidden rounded-3xl border border-[#CFDFE2] bg-white shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
              <div>
                <h3 id="add-major-compare-title" className="text-lg font-extrabold text-[#073A3B]">
                  Chọn ngành học vào bàn cân ({selectedIds.length}/{MAX_COMPARE})
                </h3>
                <p className="text-xs text-slate-500">Tìm theo tên ngành, mã ngành 7 chữ số hoặc lọc theo nhóm ngành</p>
              </div>
              <button
                type="button"
                onClick={() => setIsAddOpen(false)}
                aria-label="Đóng"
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
                  placeholder="Nhập tên ngành hoặc mã ngành, VD: Công nghệ thông tin, 7480201…"
                  className="w-full rounded-xl border border-[#CFDFE2] bg-white py-2.5 pr-4 pl-10 text-sm font-medium text-slate-900 focus:border-[#57D061] focus:ring-2 focus:ring-[#57D061]/25 focus:outline-none"
                />
              </div>

              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => setSearchGroupId("all")}
                  className={cn(
                    "cursor-pointer rounded-full px-3 py-1 text-xs font-bold transition-colors",
                    searchGroupId === "all"
                      ? "bg-[#073A3B] text-white"
                      : "border border-[#CFDFE2] bg-white text-slate-600 hover:bg-slate-100",
                  )}
                >
                  Tất cả nhóm ngành
                </button>
                {groups.map((g) => (
                  <button
                    key={g.id}
                    type="button"
                    onClick={() => setSearchGroupId(g.id)}
                    className={cn(
                      "cursor-pointer rounded-full px-3 py-1 text-xs font-bold transition-colors",
                      searchGroupId === g.id
                        ? "bg-[#073A3B] text-white"
                        : "border border-[#CFDFE2] bg-white text-slate-600 hover:bg-slate-100",
                    )}
                  >
                    {g.name}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex-1 space-y-2 overflow-y-auto p-4 sm:p-6">
              {searchResults.length === 0 ? (
                <p className="py-10 text-center text-sm text-slate-500">Không tìm thấy ngành phù hợp.</p>
              ) : (
                searchResults.map((major) => {
                  const already = selectedIds.includes(major.id);
                  const grp = groupMap.get(major.groupId);
                  return (
                    <button
                      key={major.id}
                      type="button"
                      disabled={already}
                      onClick={() => handleAddMajor(major)}
                      className={cn(
                        "flex w-full cursor-pointer items-center justify-between gap-3 rounded-2xl border p-3.5 text-left transition-all",
                        already
                          ? "cursor-not-allowed border-[#C9F7CE] bg-[#F4FFF4] opacity-75"
                          : "border-slate-200 bg-white hover:border-[#57D061] hover:bg-[#F7FFF0]",
                      )}
                    >
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-bold text-[#073A3B]">{major.name}</span>
                          {major.code && (
                            <span className="rounded-md border border-[#CFDFE2] bg-[#F3F9FA] px-2 py-0.5 font-mono text-[11px] font-bold text-[#0F4F50]">
                              Mã {major.code}
                            </span>
                          )}
                        </div>
                        {grp && <p className="mt-0.5 text-xs text-slate-500">{grp.name}</p>}
                      </div>

                      {already ? (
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
