"use client";

import { useId, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  LuArrowLeftRight,
  LuBookOpen,
  LuBuilding2,
  LuCheck,
  LuCoins,
  LuExternalLink,
  LuEye,
  LuGraduationCap,
  LuHeart,
  LuLayers,
  LuPlus,
  LuSearch,
  LuSparkles,
  LuTrash2,
  LuTrendingUp,
  LuX,
} from "react-icons/lu";
import type { Combo, Major, MajorGroup, RiasecType, Subject } from "@/domain/types";
import { formatScore, formatTuition, hasTuitionData } from "@/lib/format";
import { REGION_LABELS, SCHOOL_TYPE_LABELS } from "@/services/program.filters";
import { MAX_COMPARE } from "@/stores/trovio-store";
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
  R: "R · Kỹ thuật",
  I: "I · Nghiên cứu",
  A: "A · Nghệ thuật",
  S: "S · Xã hội",
  E: "E · Quản lý",
  C: "C · Nghiệp vụ",
};

const majorToneStyles = [
  {
    chip: "border-emerald-200 bg-emerald-50/70",
    header: "border-t-4 border-t-emerald-500",
    badge: "bg-emerald-100 border border-emerald-300 text-emerald-950 font-bold",
    dot: "bg-emerald-500",
    bar: "bg-emerald-500",
  },
  {
    chip: "border-amber-200 bg-amber-50/70",
    header: "border-t-4 border-t-amber-500",
    badge: "bg-amber-100 border border-amber-300 text-amber-950 font-bold",
    dot: "bg-amber-500",
    bar: "bg-amber-500",
  },
  {
    chip: "border-sky-200 bg-sky-50/70",
    header: "border-t-4 border-t-sky-500",
    badge: "bg-sky-100 border border-sky-300 text-sky-950 font-bold",
    dot: "bg-sky-500",
    bar: "bg-sky-500",
  },
  {
    chip: "border-purple-200 bg-purple-50/70",
    header: "border-t-4 border-t-purple-500",
    badge: "bg-purple-100 border border-purple-300 text-purple-950 font-bold",
    dot: "bg-purple-500",
    bar: "bg-purple-500",
  },
];

export function MajorCompareView({ initialMajors, groups, combos, subjects }: MajorCompareViewProps) {
  const searchInputId = useId();
  const modalRef = useRef<HTMLDivElement>(null);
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

  const describeCombo = (code: string) => {
    const combo = comboMap.get(code);
    if (!combo) return code;
    return `${code} (${combo.subjects.map((id) => subjectMap.get(id) ?? id).join(" · ")})`;
  };

  // Tính nhanh điểm nhấn & Smart Insights khi có >= 2 ngành
  const insights = useMemo(() => {
    if (items.length < 2) return null;
    const mostSchools = [...items].sort((a, b) => b.schoolCount - a.schoolCount)[0];
    const withCutoff = items.filter((i) => i.cutoffMin != null);
    const widestEntry = withCutoff.length ? [...withCutoff].sort((a, b) => a.cutoffMin! - b.cutoffMin!)[0] : null;
    const withTuition = items.filter((i) => i.tuitionMin > 0);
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

  // Kiểm tra các hàng có khác biệt giữa các ngành để lọc "Chỉ xem điểm khác biệt"
  const diffFlags = useMemo(() => {
    return {
      group: new Set(items.map((i) => i.group.id)).size > 1,
      scale: new Set(items.map((i) => `${i.schoolCount}_${i.programCount}`)).size > 1,
      thpt: new Set(items.map((i) => `${i.cutoffMin ?? ""}_${i.cutoffMax ?? ""}`)).size > 1,
      hocba: new Set(items.map((i) => `${i.hocbaMin ?? ""}_${i.hocbaMax ?? ""}`)).size > 1,
      tuition: new Set(items.map((i) => `${i.tuitionMin}_${i.tuitionMax}`)).size > 1,
      combos: new Set(items.map((i) => i.combos.slice(0, 6).join(","))).size > 1,
      riasec: new Set(items.map((i) => i.major.riasec.join(","))).size > 1,
    };
  }, [items]);

  return (
    <div className="space-y-6">
      {/* 1. Thanh chọn ngành & Quản lý số lượng (2 - 4 ngành) */}
      <div className="rounded-3xl border border-[#CFDFE2] bg-white p-5 sm:p-6 shadow-xs">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full bg-[#E8FAE8] px-3 py-1 text-xs font-extrabold text-[#287E29]">
              <LuArrowLeftRight className="size-3.5" />
              <span>
                Đang chọn {selectedIds.length}/{MAX_COMPARE} ngành học
              </span>
            </div>
            <h2 className="mt-2 text-xl font-extrabold tracking-tight text-[#073A3B] sm:text-2xl">
              Chọn các ngành muốn đặt lên bàn cân
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {selectedIds.length < MAX_COMPARE && (
              <button
                type="button"
                onClick={() => setIsAddOpen(true)}
                className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-[#41A336] bg-[#57D061] px-4 py-2.5 text-sm font-extrabold text-[#073A3B] shadow-2xs transition-colors hover:bg-[#96D962]"
              >
                <LuPlus className="size-4" />
                <span>Thêm ngành học</span>
              </button>
            )}

            {selectedIds.length > 0 && (
              <button
                type="button"
                onClick={handleClearAll}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs font-semibold text-slate-600 transition-colors hover:bg-rose-50 hover:text-rose-600"
              >
                <LuTrash2 className="size-3.5" />
                <span>Xoá tất cả</span>
              </button>
            )}
          </div>
        </div>

        {/* Thẻ ngành đã chọn */}
        <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {items.map((item, idx) => {
            const tone = majorToneStyles[idx % majorToneStyles.length];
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
                <div className="min-w-0 flex-1 pr-7">
                  <span className={cn("inline-block rounded-md px-1.5 py-0.5 text-[10px] font-bold uppercase", tone.badge)}>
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
                    <LuHeart className={cn("size-3.5", saved && "fill-current")} />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleRemoveMajor(item.major.id, item.major.name)}
                    aria-label={`Bỏ ${item.major.name}`}
                    className="cursor-pointer rounded-lg p-1 text-slate-400 transition-colors hover:bg-white hover:text-slate-800"
                  >
                    <LuX className="size-3.5" />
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
              className="flex min-h-[82px] cursor-pointer items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-slate-200 bg-paper-50/60 p-4 text-xs font-bold text-slate-500 transition-colors hover:border-[#57D061] hover:bg-[#F7FFF0] hover:text-[#073A3B]"
            >
              <LuPlus className="size-4" />
              <span>Chọn thêm ngành</span>
            </button>
          ))}
        </div>
      </div>

      {/* 2. Kết luận gợi ý nhanh (Smart Insights Strip) — đọc 5 giây hiểu ngay */}
      {!loading && insights && (
        <section aria-label="Tóm tắt điểm nổi bật" className="grid grid-cols-1 gap-3 md:grid-cols-3">
          {insights.mostSchoolsId && (
            <div className="rounded-2xl border border-[#C9F7CE] bg-white p-4 shadow-2xs">
              <div className="flex items-center gap-2 text-xs font-extrabold tracking-wide text-[#287E29] uppercase">
                <LuBuilding2 className="size-4 shrink-0" />
                <span>Nhiều cơ hội chọn trường nhất</span>
              </div>
              <p className="mt-2 text-base font-extrabold text-[#073A3B]">{insights.mostSchools.major.name}</p>
              <p className="mt-0.5 text-xs text-slate-600">
                Có tới <strong className="text-[#073A3B]">{insights.mostSchools.schoolCount} trường</strong> đang mở đào tạo ({insights.mostSchools.programCount} chương trình).
              </p>
            </div>
          )}

          {insights.widestEntry && (
            <div className="rounded-2xl border border-sky-200 bg-white p-4 shadow-2xs">
              <div className="flex items-center gap-2 text-xs font-extrabold tracking-wide text-sky-700 uppercase">
                <LuTrendingUp className="size-4 shrink-0" />
                <span>Ngưỡng điểm vào rộng nhất</span>
              </div>
              <p className="mt-2 text-base font-extrabold text-[#073A3B]">{insights.widestEntry.major.name}</p>
              <p className="mt-0.5 text-xs text-slate-600">
                Điểm chuẩn khởi điểm từ{" "}
                <strong className="text-[#073A3B]">{formatScore(insights.widestEntry.cutoffMin!)} điểm</strong> (dễ tìm trường vừa sức hơn).
              </p>
            </div>
          )}

          {insights.lowestTuition && (
            <div className="rounded-2xl border border-amber-200 bg-white p-4 shadow-2xs">
              <div className="flex items-center gap-2 text-xs font-extrabold tracking-wide text-amber-700 uppercase">
                <LuCoins className="size-4 shrink-0" />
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
        </section>
      )}

      {/* 3. Loading hoặc Empty state */}
      {loading ? (
        <div className="space-y-4">
          <div className="h-64 animate-pulse rounded-3xl bg-slate-100" />
          <div className="h-48 animate-pulse rounded-3xl bg-slate-100" />
        </div>
      ) : items.length === 0 ? (
        <div className="rounded-3xl border border-slate-200 bg-white p-10 text-center">
          <LuGraduationCap className="mx-auto size-12 text-slate-300" />
          <h3 className="mt-3 text-lg font-bold text-slate-900">Chưa có ngành nào được chọn</h3>
          <p className="mx-auto mt-1 max-w-md text-sm text-slate-500">
            Hãy bấm &quot;Thêm ngành học&quot; ở trên hoặc chọn nút &quot;So sánh&quot; trên từng thẻ ở trang Tìm ngành.
          </p>
          <div className="mt-5 flex flex-wrap justify-center gap-3">
            <button
              type="button"
              onClick={() => setIsAddOpen(true)}
              className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-[#57D061] px-5 py-2.5 text-sm font-extrabold text-[#073A3B] hover:bg-[#96D962]"
            >
              <LuPlus className="size-4" />
              <span>Chọn ngành để so sánh</span>
            </button>
            <Link
              href="/nganh"
              className="inline-flex items-center gap-2 rounded-xl border border-[#CFDFE2] bg-white px-5 py-2.5 text-sm font-bold text-[#073A3B] hover:bg-[#F3F9FA]"
            >
              Mở trang Tìm ngành
            </Link>
          </div>
        </div>
      ) : (
        /* 4. Bảng đối chiếu chi tiết — nền trắng sạch có điểm nhấn rõ */
        <div className="overflow-hidden rounded-3xl border border-[#CFDFE2] bg-white shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#CFDFE2] bg-[#F3F9FA] px-5 py-4 sm:px-6">
            <div>
              <h3 className="text-base font-extrabold text-[#073A3B] sm:text-lg">
                Bảng đối chiếu chi tiết ({items.length} ngành)
              </h3>
              <p className="mt-0.5 text-xs text-slate-600">
                Nhãn <span className="font-bold text-[#287E29]">màu xanh lá</span> đánh dấu lựa chọn có lợi thế nổi bật ở từng tiêu chí.
              </p>
            </div>

            {items.length >= 2 && (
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
            )}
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
                  <th scope="col" className="bg-[#F8FBFC] p-4 text-xs font-extrabold tracking-wider text-[#4A6B6E] uppercase sm:p-5">
                    Tiêu chí đối chiếu
                  </th>
                  {items.map((item, idx) => {
                    const tone = majorToneStyles[idx % majorToneStyles.length];
                    return (
                      <th key={item.major.id} scope="col" className={cn("border-l border-slate-100 p-4 align-top sm:p-5", tone.header)}>
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <span className={cn("inline-flex items-center gap-1.5 rounded-md px-2 py-0.5 text-[10.5px]", tone.badge)}>
                              <span className={cn("size-2 rounded-full", tone.dot)} />
                              Mã {item.major.code}
                            </span>
                            <Link
                              href={`/nganh/${item.major.slug}`}
                              className="mt-2 block text-base font-extrabold text-[#073A3B] hover:text-primary-700 hover:underline"
                            >
                              {item.major.name}
                            </Link>
                          </div>
                          <Link
                            href={`/nganh/${item.major.slug}`}
                            aria-label={`Xem chi tiết ${item.major.name}`}
                            className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-500 transition-colors hover:border-[#57D061] hover:text-[#073A3B]"
                          >
                            <LuExternalLink className="size-3.5" />
                          </Link>
                        </div>
                      </th>
                    );
                  })}
                </tr>
              </thead>

              <tbody className="divide-y divide-slate-100">
                {/* Nhóm ngành */}
                {(!diffOnly || diffFlags.group) && (
                  <tr className="transition-colors hover:bg-slate-50/70">
                    <th scope="row" className="bg-[#F8FBFC] p-4 align-top text-left sm:p-5">
                      <span className="inline-flex items-center gap-2 font-bold text-[#073A3B]">
                        <LuLayers className="size-4 text-[#287E29]" /> Nhóm ngành
                      </span>
                      <p className="mt-0.5 text-[11px] font-normal text-slate-500">Lĩnh vực đào tạo theo Bộ GD&amp;ĐT</p>
                    </th>
                    {items.map((item) => (
                      <td key={item.major.id} className="border-l border-slate-100 p-4 align-top sm:p-5">
                        <span className="inline-flex rounded-full bg-[#F3F9FA] px-3 py-1 text-xs font-bold text-[#073A3B]">
                          {item.group.name}
                        </span>
                      </td>
                    ))}
                  </tr>
                )}

                {/* Quy mô trường & chương trình */}
                {(!diffOnly || diffFlags.scale) && (
                  <tr className="transition-colors hover:bg-slate-50/70">
                    <th scope="row" className="bg-[#F8FBFC] p-4 align-top text-left sm:p-5">
                      <span className="inline-flex items-center gap-2 font-bold text-[#073A3B]">
                        <LuBuilding2 className="size-4 text-[#287E29]" /> Quy mô đào tạo
                      </span>
                      <p className="mt-0.5 text-[11px] font-normal text-slate-500">Càng nhiều trường, lựa chọn càng đa dạng</p>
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
                              <span className="rounded-full bg-[#E8FAE8] px-2 py-0.5 text-[10.5px] font-extrabold text-[#287E29]">
                                ✦ Phổ biến nhất
                              </span>
                            )}
                          </div>
                          <p className="mt-0.5 text-xs text-slate-500 tabular-nums">
                            {item.programCount} chương trình / hệ tuyển sinh
                          </p>
                        </td>
                      );
                    })}
                  </tr>
                )}

                {/* Điểm chuẩn THPT + Visual Bar */}
                {(!diffOnly || diffFlags.thpt) && (
                  <tr className="transition-colors hover:bg-slate-50/70">
                    <th scope="row" className="bg-[#F8FBFC] p-4 align-top text-left sm:p-5">
                      <span className="inline-flex items-center gap-2 font-bold text-[#073A3B]">
                        <LuTrendingUp className="size-4 text-[#287E29]" /> Điểm chuẩn THPT
                      </span>
                      <p className="mt-0.5 text-[11px] font-normal text-slate-500">Khoảng điểm đầu vào thang 30 giữa các trường</p>
                    </th>
                    {items.map((item, idx) => {
                      const isBest = insights?.widestEntryId === item.major.id;
                      const tone = majorToneStyles[idx % majorToneStyles.length];
                      const minPct = item.cutoffMin != null ? Math.min(100, Math.max(0, (item.cutoffMin / 30) * 100)) : 0;
                      const maxPct = item.cutoffMax != null ? Math.min(100, Math.max(0, (item.cutoffMax / 30) * 100)) : 0;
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
                              {/* Thanh khoảng điểm trực quan thang 30 */}
                              <div className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-slate-100" aria-hidden="true">
                                <div
                                  className={cn("h-full rounded-full transition-all", tone.bar)}
                                  style={{
                                    marginLeft: `${minPct}%`,
                                    width: `${Math.max(8, maxPct - minPct)}%`,
                                  }}
                                />
                              </div>
                              <div className="mt-1 flex justify-between text-[10.5px] text-slate-400 tabular-nums">
                                <span>0</span>
                                <span>Thang 30</span>
                              </div>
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
                        <LuGraduationCap className="size-4 text-[#287E29]" /> Điểm xét Học bạ
                      </span>
                      <p className="mt-0.5 text-[11px] font-normal text-slate-500">Khoảng điểm học bạ ở các trường có xét</p>
                    </th>
                    {items.map((item) => (
                      <td key={item.major.id} className="border-l border-slate-100 p-4 align-top sm:p-5">
                        {item.hocbaMin != null && item.hocbaMax != null ? (
                          <p className="font-extrabold text-[#073A3B] tabular-nums">
                            {item.hocbaMin === item.hocbaMax
                              ? `${formatScore(item.hocbaMin)} điểm`
                              : `${formatScore(item.hocbaMin)} – ${formatScore(item.hocbaMax)}`}
                          </p>
                        ) : (
                          <span className="text-xs text-slate-400 italic">Chưa có số công bố</span>
                        )}
                      </td>
                    ))}
                  </tr>
                )}

                {/* Học phí */}
                {(!diffOnly || diffFlags.tuition) && (
                  <tr className="transition-colors hover:bg-slate-50/70">
                    <th scope="row" className="bg-[#F8FBFC] p-4 align-top text-left sm:p-5">
                      <span className="inline-flex items-center gap-2 font-bold text-[#073A3B]">
                        <LuCoins className="size-4 text-[#287E29]" /> Học phí / năm
                      </span>
                      <p className="mt-0.5 text-[11px] font-normal text-slate-500">Khung học phí công bố từ thấp đến cao</p>
                    </th>
                    {items.map((item) => {
                      const isBest = insights?.lowestTuitionId === item.major.id;
                      return (
                        <td key={item.major.id} className="border-l border-slate-100 p-4 align-top sm:p-5">
                          {hasTuitionData(item.tuitionMin, item.tuitionMax) ? (
                            <div className="flex flex-wrap items-center gap-2">
                              <p className="font-extrabold text-[#073A3B] tabular-nums">
                                {formatTuition(item.tuitionMin, item.tuitionMax)}
                              </p>
                              {isBest && (
                                <span className="rounded-full bg-[#E8FAE8] px-2 py-0.5 text-[10.5px] font-extrabold text-[#287E29]">
                                  ✦ Tiết kiệm nhất
                                </span>
                              )}
                            </div>
                          ) : (
                            <span className="text-xs text-slate-400 italic">Chưa có dữ liệu học phí</span>
                          )}
                        </td>
                      );
                    })}
                  </tr>
                )}

                {/* Tổ hợp xét tuyển */}
                {(!diffOnly || diffFlags.combos) && (
                  <tr className="transition-colors hover:bg-slate-50/70">
                    <th scope="row" className="bg-[#F8FBFC] p-4 align-top text-left sm:p-5">
                      <span className="inline-flex items-center gap-2 font-bold text-[#073A3B]">
                        <LuBookOpen className="size-4 text-[#287E29]" /> Tổ hợp môn phổ biến
                      </span>
                      <p className="mt-0.5 text-[11px] font-normal text-slate-500">Khối thi thường dùng nhất để xét tuyển</p>
                    </th>
                    {items.map((item) => (
                      <td key={item.major.id} className="border-l border-slate-100 p-4 align-top sm:p-5">
                        {item.combos.length > 0 ? (
                          <div className="space-y-1.5">
                            {item.combos.slice(0, 4).map((code, i) => (
                              <div key={code} className="flex items-center gap-2 text-xs">
                                <span
                                  className={cn(
                                    "inline-flex min-w-[44px] justify-center rounded-md border px-1.5 py-0.5 font-mono font-extrabold",
                                    i === 0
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
                            ))}
                          </div>
                        ) : (
                          <span className="text-xs text-slate-400 italic">Chưa cập nhật</span>
                        )}
                      </td>
                    ))}
                  </tr>
                )}

                {/* Tính cách Holland RIASEC */}
                {(!diffOnly || diffFlags.riasec) && (
                  <tr className="transition-colors hover:bg-slate-50/70">
                    <th scope="row" className="bg-[#F8FBFC] p-4 align-top text-left sm:p-5">
                      <span className="inline-flex items-center gap-2 font-bold text-[#073A3B]">
                        <LuSparkles className="size-4 text-[#287E29]" /> Tính cách RIASEC
                      </span>
                      <p className="mt-0.5 text-[11px] font-normal text-slate-500">Nhóm sở thích nghề nghiệp phù hợp</p>
                    </th>
                    {items.map((item) => (
                      <td key={item.major.id} className="border-l border-slate-100 p-4 align-top sm:p-5">
                        {item.major.riasec.length > 0 ? (
                          <div className="flex flex-wrap gap-1.5">
                            {item.major.riasec.map((r) => (
                              <span
                                key={r}
                                className="rounded-full border border-[#C9F7CE] bg-[#F4FFF4] px-2.5 py-0.5 text-[11px] font-bold text-[#0F4F50]"
                              >
                                {RIASEC_LABELS[r] ?? r}
                              </span>
                            ))}
                          </div>
                        ) : (
                          <span className="text-xs text-slate-400 italic">Chưa phân loại</span>
                        )}
                      </td>
                    ))}
                  </tr>
                )}

                {/* Xu hướng điểm chuẩn theo năm */}
                <tr className="transition-colors hover:bg-slate-50/70">
                  <th scope="row" className="bg-[#F8FBFC] p-4 align-top text-left sm:p-5">
                    <span className="font-bold text-[#073A3B]">Xu hướng điểm 3 năm</span>
                    <p className="mt-0.5 text-[11px] font-normal text-slate-500">Điểm trung bình và biên độ từng năm</p>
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
                                <span className="font-bold text-slate-600">{row.year}</span>
                                <span className="font-extrabold text-[#073A3B] tabular-nums">
                                  TB {formatScore(row.avgScore)} <span className="font-normal text-slate-500">({formatScore(row.minScore)}–{formatScore(row.maxScore)})</span>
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

                {/* Các trường đào tạo tiêu biểu */}
                <tr className="transition-colors hover:bg-slate-50/70">
                  <th scope="row" className="bg-[#F8FBFC] p-4 align-top text-left sm:p-5">
                    <span className="font-bold text-[#073A3B]">Trường đào tạo tiêu biểu</span>
                    <p className="mt-0.5 text-[11px] font-normal text-slate-500">Top trường mở ngành theo điểm chuẩn</p>
                  </th>
                  {items.map((item) => (
                    <td key={item.major.id} className="border-l border-slate-100 p-4 align-top sm:p-5">
                      {item.schools.length > 0 ? (
                        <ul className="space-y-2">
                          {item.schools.slice(0, 4).map((s) => (
                            <li key={s.id} className="rounded-xl border border-slate-100 bg-paper-50/80 p-2.5 text-xs transition-colors hover:border-[#CFDFE2]">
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
                                  <span className="font-extrabold text-[#287E29] tabular-nums">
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
                        Xem tất cả trường ({item.schoolCount}) →
                      </Link>
                    </td>
                  ))}
                </tr>

                {/* Tổng quan */}
                <tr className="transition-colors hover:bg-slate-50/70">
                  <th scope="row" className="bg-[#F8FBFC] p-4 align-top text-left sm:p-5">
                    <span className="font-bold text-[#073A3B]">Tổng quan ngành học</span>
                  </th>
                  {items.map((item) => (
                    <td key={item.major.id} className="border-l border-slate-100 p-4 align-top text-xs leading-relaxed text-slate-600 sm:p-5">
                      {item.major.summary || item.major.description || "Đang cập nhật mô tả ngành học."}
                    </td>
                  ))}
                </tr>
              </tbody>
            </table>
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
                <LuX className="size-5" />
              </button>
            </div>

            <div className="space-y-3 border-b border-slate-100 bg-paper-50 px-6 py-4">
              <div className="relative">
                <LuSearch className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-slate-400" />
                <input
                  id={searchInputId}
                  type="text"
                  autoFocus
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
                          <LuCheck className="size-3.5" /> Đã chọn
                        </span>
                      ) : (
                        <span className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-[#CFDFE2] bg-white px-3 py-1.5 text-xs font-bold text-[#073A3B]">
                          <LuPlus className="size-3.5" /> Thêm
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
