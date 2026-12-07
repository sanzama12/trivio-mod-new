"use client";

import Link from "next/link";
import { LuArrowUpRight, LuHeart, LuScale } from "@/components/ui/icons";
import type { MajorListItem } from "@/services/catalog.service";
import { MAX_MAJOR_COMPARE, useTrovio } from "@/stores/trovio-store";
import { useLoginGate } from "@/components/auth/login-gate";
import { useToast } from "@/components/ui/toast";
import { cn } from "@/lib/cn";

export function MajorCard({ item }: { item: MajorListItem }) {
  const { major, group, schoolCount, programCount } = item;
  const { isInterestedMajor, toggleInterestedMajor, inMajorCompare, toggleMajorCompare, hydrated } = useTrovio();
  const { requireLogin } = useLoginGate();
  const toast = useToast();
  const saved = hydrated && isInterestedMajor(major.id);
  const comparing = hydrated && inMajorCompare(major.id);

  const handleToggleHeart = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    requireLogin(
      {
        title: "Đăng nhập để lưu ngành quan tâm",
        reason: "Danh sách ngành quan tâm được lưu trực tiếp vào cơ sở dữ liệu tài khoản của bạn.",
        intent: { kind: "favorite-major", id: major.id },
      },
      () => {
        const added = toggleInterestedMajor(major.id);
        toast(added ? `Đã thêm ${major.name} vào ngành quan tâm` : `Đã bỏ ${major.name} khỏi ngành quan tâm`, "success");
      },
    );
  };

  const handleCompare = () => {
    const result = toggleMajorCompare(major.id);
    if (result === "added") toast(`Đã thêm ${major.name} vào bảng so sánh ngành`, "success");
    else if (result === "removed") toast(`Đã bỏ ${major.name} khỏi so sánh ngành`, "info");
    else if (result === "full") toast(`Đã chọn tối đa ${MAX_MAJOR_COMPARE} ngành để so sánh.`, "warning");
  };

  return (
    <article
      className={cn(
        "group flex h-full flex-col overflow-hidden rounded-2xl border-[1.5px] bg-white p-4 transition-all duration-150 sm:p-5",
        comparing
          ? "border-[#041E42] ring-2 ring-[#FFF000] shadow-[4px_4px_0_#041E42]"
          : "border-[#041E42]/18 shadow-[0_4px_0_rgba(4,30,66,0.05)] hover:-translate-x-0.5 hover:-translate-y-0.5 hover:border-[#041E42] hover:shadow-[4px_4px_0_#041E42]",
      )}
    >
      {/* Hàng trên: Badge nhóm ngành + Nút lưu */}
      <div className="flex items-center justify-between gap-2">
        <span className="truncate rounded-md bg-primary-50 px-2 py-1 text-[10.5px] font-extrabold tracking-wider text-primary-700 uppercase">
          {group.name}
        </span>

        <button
          type="button"
          onClick={handleToggleHeart}
          aria-label={saved ? `Bỏ lưu ${major.name}` : `Lưu ${major.name}`}
          title={saved ? "Bỏ lưu ngành" : "Lưu vào ngành quan tâm"}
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

      {/* Tên ngành + Mã ngành + Mô tả */}
      <div className="mt-3 flex flex-col items-start">
        <h2 className="min-h-[2.75rem] text-base font-bold leading-snug text-slate-900">
          <Link href={`/nganh/${major.slug}`} className="hover:text-primary-700 hover:underline">
            {major.name}
          </Link>{" "}
          {major.code ? (
            <span className="inline-block rounded-md border border-[#CFE0F5] bg-[#F3F8FF] px-2 py-0.5 align-baseline font-mono text-xs font-extrabold tracking-wide text-[#0A3D82] tabular-nums">
              Mã {major.code}
            </span>
          ) : null}
        </h2>

        <p className="mt-1.5 line-clamp-2 min-h-[2.25rem] text-xs leading-relaxed text-slate-500">
          {major.summary || major.description || "Tìm hiểu khung kiến thức đào tạo, cơ hội nghề nghiệp và các trường tuyển sinh."}
        </p>
      </div>

      {/* Khối thông số dọc gọn trong thẻ — đồng bộ SchoolCard */}
      <dl className="mt-4 space-y-2 rounded-xl border border-slate-200/75 bg-paper-50/90 p-3 text-xs">
        <div className="flex items-center justify-between gap-2">
          <dt className="shrink-0 text-slate-500">Trường đào tạo</dt>
          <dd className="font-extrabold tabular-nums text-slate-900">
            {schoolCount > 0 ? `${schoolCount} trường` : "Chưa cập nhật"}
          </dd>
        </div>
        <div className="flex items-center justify-between gap-2 border-t border-slate-200/70 pt-2">
          <dt className="shrink-0 text-slate-500">Chương trình</dt>
          <dd className="font-bold tabular-nums text-primary-700">
            {programCount > 0 ? `${programCount} chương trình` : "Đang cập nhật"}
          </dd>
        </div>
      </dl>

      {/* Chân thẻ: So sánh + Xem chi tiết (y hệt SchoolCard) */}
      <div className="mt-auto flex items-center gap-2 pt-4">
        <button
          type="button"
          onClick={handleCompare}
          className={cn(
            "inline-flex h-10 shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-xl border px-3 text-xs font-semibold transition-colors",
            comparing
              ? "border-primary-600 bg-primary-50 text-primary-700"
              : "border-slate-200 text-slate-600 hover:bg-slate-50",
          )}
        >
          <LuScale className="size-4" aria-hidden />
          <span>{comparing ? "Đang so sánh" : "So sánh"}</span>
        </button>

        <Link
          href={`/nganh/${major.slug}`}
          className="inline-flex h-10 min-w-0 flex-1 items-center justify-center gap-1 rounded-xl border-[1.5px] border-[#041E42] bg-[#28A0FA] px-3 font-display text-sm font-black tracking-wider text-white uppercase shadow-[2px_2px_0_#041E42] transition-colors hover:bg-[#FFF000] hover:text-[#041E42]"
        >
          <span className="truncate">Xem chi tiết</span>
          <LuArrowUpRight className="size-4 shrink-0" aria-hidden />
        </Link>
      </div>
    </article>
  );
}
