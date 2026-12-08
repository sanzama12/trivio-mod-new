"use client";

import Link from "next/link";
import { LuArrowUpRight, LuHeart, LuMapPin, LuScale } from "@/components/ui/icons";
import type { School } from "@/domain/types";
import type { SchoolSearchSummary } from "@/models/dtos";
import { formatTuition } from "@/lib/format";
import { ADMISSION_METHODS, formatMethodScore } from "@/services/scoring.service";
import { REGION_LABELS, SCHOOL_TYPE_LABELS } from "@/services/program.filters";
import { classifySchoolInstitution } from "@/lib/school-compare-utils";
import { SchoolLogo } from "./school-logo";
import { MAX_SCHOOL_COMPARE, useTrovio } from "@/stores/trovio-store";
import { useLoginGate } from "@/components/auth/login-gate";
import { useToast } from "@/components/ui/toast";
import { cn } from "@/lib/cn";

export function SchoolCard({
  school,
  summary,
}: {
  school: School;
  summary?: SchoolSearchSummary;
}) {
  const schoolType = school.type === "cong-lap" ? "Trường công lập" : (SCHOOL_TYPE_LABELS[school.type] || "Trường công lập");
  const institution = classifySchoolInstitution(school);
  const { isFavoriteSchool, toggleFavoriteSchool, inSchoolCompare, toggleSchoolCompare, schoolCompare, hydrated } = useTrovio();
  const { requireLogin } = useLoginGate();
  const toast = useToast();
  const saved = hydrated && isFavoriteSchool(school.id);
  const comparing = hydrated && inSchoolCompare(school.id);

  const handleCompare = () => {
    const result = toggleSchoolCompare(school.id);
    if (result === "added") {
      toast(`Đã thêm ${school.shortName || school.name} vào so sánh trường (${schoolCompare.length + 1}/${MAX_SCHOOL_COMPARE})`, "success");
    } else if (result === "removed") {
      toast(`Đã bỏ ${school.shortName || school.name} khỏi so sánh trường`, "info");
    } else if (result === "full") {
      toast(`Đã đạt giới hạn tối đa ${MAX_SCHOOL_COMPARE} trường đại học. Hãy bỏ bớt 1 trường để thêm mới.`, "warning");
    }
  };

  const cutoffLabel = summary
    ? summary.cutoffMin == null
      ? "Chưa cập nhật"
      : summary.cutoffMin === summary.cutoffMax
        ? formatMethodScore(summary.cutoffMin, summary.method)
        : `${formatMethodScore(summary.cutoffMin, summary.method)} – ${formatMethodScore(summary.cutoffMax, summary.method)}`
    : null;

  const tuitionLabel = summary
    ? summary.tuitionAvg != null
      ? formatTuition(summary.tuitionAvg)
      : "Chưa cập nhật"
    : null;

  return (
    <article
      className={cn(
        "group flex h-full flex-col overflow-hidden rounded-[22px] border-2 border-[#041E42] bg-white p-4 transition-all duration-150 sm:p-5",
        comparing
          ? "ring-2 ring-[#FCEB92] shadow-[5px_5px_0_#041E42]"
          : "shadow-[4px_4px_0_#041E42] hover:-translate-x-0.5 hover:-translate-y-0.5 hover:shadow-[5px_5px_0_#041E42]",
      )}
    >
      {/* Hàng trên: Badge loại hình + phân loại cơ sở/phân hiệu + nút lưu */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="shrink-0 rounded-full border border-[#041E42] bg-[#E8F4FF] px-2.5 py-0.5 font-display text-[11px] font-black tracking-wider text-[#041E42] uppercase">
            {schoolType}
          </span>
          {institution.kind !== "truong-dai-hoc" && (
            <span className="shrink-0 rounded-full border border-[#041E42] bg-[#FCEB92] px-2 py-0.5 font-display text-[10.5px] font-black tracking-wider text-[#041E42] uppercase">
              {institution.label}
            </span>
          )}
        </div>

        <button
          type="button"
          aria-label={saved ? `Bỏ lưu ${school.name}` : `Lưu ${school.name}`}
          onClick={() => {
            requireLogin(
              {
                title: "Đăng nhập để lưu trường yêu thích",
                reason: "Danh sách trường yêu thích được lưu trực tiếp vào cơ sở dữ liệu tài khoản của bạn.",
                intent: { kind: "favorite-school", id: school.id },
              },
              () => {
                const added = toggleFavoriteSchool(school.id);
                toast(added ? `Đã lưu ${school.name} vào trường yêu thích` : `Đã bỏ ${school.name} khỏi trường yêu thích`, "success");
              },
            );
          }}
          className={cn(
            "inline-flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-full border transition-colors",
            saved
              ? "border-rose-200 bg-rose-50 text-rose-500"
              : "border-slate-200 text-slate-400 hover:border-rose-300 hover:text-rose-500",
          )}
        >
          <LuHeart className={cn("size-4", saved && "fill-current")} aria-hidden />
        </button>
      </div>

      {/* Logo + Tên trường + Địa điểm theo chiều dọc như thẻ sản phẩm */}
      <div className="mt-3.5 flex flex-col items-start">
        <Link
          href={`/truong/${school.slug}`}
          aria-label={`Xem trường ${school.name}`}
          className="flex size-16 items-center justify-center rounded-2xl border-2 border-[#041E42] bg-white p-1.5 shadow-[2px_2px_0_#041E42] focus-visible:outline-2 focus-visible:outline-[#6AB7EC]"
        >
          <SchoolLogo school={school} size="md" className="size-13" />
        </Link>

        <h2 className="mt-3 min-h-[2.75rem] text-base font-extrabold leading-snug text-[#041E42]">
          <Link href={`/truong/${school.slug}`} className="hover:text-[#4898D6] hover:underline">
            {school.name}
          </Link>{" "}
          <span className="inline-block rounded-md border border-[#041E42] bg-[#FCEB92] px-1.5 py-0.5 align-baseline font-mono text-xs font-black text-[#041E42]">
            {school.code}
          </span>
        </h2>

        <p className="mt-1 inline-flex items-center gap-1 text-xs font-medium text-slate-500">
          <LuMapPin className="size-3.5 shrink-0 text-slate-400" aria-hidden />
          <span className="truncate">{school.city || REGION_LABELS[school.region]}</span>
        </p>
      </div>

      {/* Khối thông số dọc gọn trong thẻ */}
      {summary && (
        <dl className="mt-4 space-y-2 rounded-xl border-[1.5px] border-[#041E42]/20 bg-[#F3F8FF] p-3 text-xs">
          <div className="flex items-center justify-between gap-2">
            <dt className="shrink-0 font-semibold text-[#354B6B]">Chương trình đào tạo</dt>
            <dd className="truncate text-right font-extrabold tabular-nums text-[#041E42]">
              {summary.programCount > 0 ? `${summary.programCount} chương trình` : "Đang cập nhật"}
            </dd>
          </div>
          <div className="flex items-center justify-between gap-2 border-t border-[#041E42]/12 pt-2">
            <dt className="shrink-0 font-semibold text-[#354B6B]">Học phí TB / năm</dt>
            <dd className="truncate text-right font-bold tabular-nums text-[#041E42]" title={tuitionLabel ?? undefined}>
              {tuitionLabel}
            </dd>
          </div>
          <div className="flex items-center justify-between gap-2 border-t border-[#041E42]/12 pt-2">
            <dt className="shrink-0 font-semibold text-[#354B6B]">Điểm ({ADMISSION_METHODS[summary.method].short})</dt>
            <dd className="truncate text-right font-extrabold tabular-nums text-[#4898D6]" title={cutoffLabel ?? undefined}>
              {cutoffLabel}
            </dd>
          </div>
        </dl>
      )}

      {/* Chân thẻ: So sánh + Xem chi tiết */}
      <div className="mt-auto flex items-center gap-2 pt-4">
        <button
          type="button"
          onClick={handleCompare}
          className={cn(
            "inline-flex h-10 shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-xl border-[1.5px] border-[#041E42] px-3 text-xs font-extrabold shadow-[2px_2px_0_#041E42] transition-colors",
            comparing
              ? "bg-[#041E42] text-[#FCEB92]"
              : "bg-white text-[#041E42] hover:bg-[#F3F8FF]",
          )}
        >
          <LuScale className="size-4" aria-hidden />
          <span>{comparing ? "Đang so sánh" : "So sánh"}</span>
        </button>

        <Link
          href={`/truong/${school.slug}`}
          className="inline-flex h-10 min-w-0 flex-1 items-center justify-center gap-1 rounded-xl border-[1.5px] border-[#041E42] bg-[#6AB7EC] px-3 font-display text-sm font-black tracking-wider text-white uppercase shadow-[2px_2px_0_#041E42] transition-colors hover:bg-[#FCEB92] hover:text-[#041E42]"
        >
          <span className="truncate">Xem chi tiết</span>
          <LuArrowUpRight className="size-4 shrink-0" aria-hidden />
        </Link>
      </div>
    </article>
  );
}
