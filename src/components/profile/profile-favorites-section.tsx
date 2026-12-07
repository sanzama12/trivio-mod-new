"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import {
  LuTriangleAlert,
  LuBookOpen,
  LuBuilding2,
  LuExternalLink,
  LuScale,
  LuTrash2,
} from "@/components/ui/icons";
import type { ResolvedFavoriteMajor, ResolvedFavoriteSchool } from "@/domain/profile-hub";
import { MAX_MAJOR_COMPARE, MAX_SCHOOL_COMPARE, useTrovio } from "@/stores/trovio-store";
import { useToast } from "@/components/ui/toast";
import { cn } from "@/lib/cn";

export function ProfileFavoritesSection({
  favoriteSchools,
  favoriteMajors,
  onRefresh,
}: {
  favoriteSchools: ResolvedFavoriteSchool[];
  favoriteMajors: ResolvedFavoriteMajor[];
  onRefresh: () => Promise<void> | void;
}) {
  const toast = useToast();
  const store = useTrovio();
  const [tab, setTab] = useState<"schools" | "majors">("schools");
  const [sortOrder, setSortOrder] = useState<"newest" | "oldest">("newest");
  const [busyId, setBusyId] = useState<string | null>(null);

  const sortedSchools = useMemo(() => {
    const copy = [...favoriteSchools];
    copy.sort((a, b) =>
      sortOrder === "newest"
        ? Date.parse(b.savedAt) - Date.parse(a.savedAt)
        : Date.parse(a.savedAt) - Date.parse(b.savedAt),
    );
    return copy;
  }, [favoriteSchools, sortOrder]);

  const sortedMajors = useMemo(() => {
    const copy = [...favoriteMajors];
    copy.sort((a, b) =>
      sortOrder === "newest"
        ? Date.parse(b.savedAt) - Date.parse(a.savedAt)
        : Date.parse(a.savedAt) - Date.parse(b.savedAt),
    );
    return copy;
  }, [favoriteMajors, sortOrder]);

  const handleRemove = async (kind: "school" | "major", id: string, name: string) => {
    setBusyId(id);
    try {
      const res = await fetch("/api/account/profile-hub", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "toggle-favorite", kind, op: "remove", entityId: id }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.ok) {
        toast(data?.message ?? "Không thể xoá khỏi danh sách yêu thích.", "error");
        return;
      }
      // Đồng bộ trạng thái yêu thích tức thì trên toàn bộ website
      if (kind === "school" && store.isFavoriteSchool(id)) store.toggleFavoriteSchool(id);
      if (kind === "major" && store.isInterestedMajor(id)) store.toggleInterestedMajor(id);
      toast(`Đã bỏ ${name} khỏi danh sách yêu thích`, "info");
      await onRefresh();
    } catch {
      toast("Lỗi kết nối mạng. Vui lòng thử lại.", "error");
    } finally {
      setBusyId(null);
    }
  };

  const handleCompareSchool = (school: ResolvedFavoriteSchool) => {
    if (!school.available) return;
    const res = store.toggleSchoolCompare(school.id);
    if (res === "added") toast(`Đã thêm ${school.shortName ?? school.name} vào so sánh trường`, "success");
    else if (res === "removed") toast(`Đã bỏ ${school.shortName ?? school.name} khỏi so sánh trường`, "info");
    else toast(`Đã đạt tối đa ${MAX_SCHOOL_COMPARE} trường để so sánh.`, "warning");
  };

  const handleCompareMajor = (major: ResolvedFavoriteMajor) => {
    if (!major.available) return;
    const res = store.toggleMajorCompare(major.id);
    if (res === "added") toast(`Đã thêm ngành ${major.name} vào so sánh ngành`, "success");
    else if (res === "removed") toast(`Đã bỏ ngành ${major.name} khỏi so sánh ngành`, "info");
    else toast(`Đã chọn tối đa ${MAX_MAJOR_COMPARE} ngành để so sánh.`, "warning");
  };

  return (
    <section className="rounded-xl border border-slate-200/85 bg-white p-6 shadow-2xs">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-slate-900">Trường & ngành yêu thích</h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Đồng bộ tự động trên toàn website và luôn hiển thị thông tin mới nhất từ hệ thống.
          </p>
        </div>

        <select
          aria-label="Sắp xếp theo thời gian lưu"
          value={sortOrder}
          onChange={(e) => setSortOrder(e.target.value === "oldest" ? "oldest" : "newest")}
          className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 focus:border-[#0F4F50] focus:outline-none"
        >
          <option value="newest">Mới lưu gần đây</option>
          <option value="oldest">Lưu cũ nhất trước</option>
        </select>
      </div>

      {/* 2 tab: Trường yêu thích & Ngành yêu thích */}
      <div className="mt-4 flex gap-2 border-b border-slate-200">
        <button
          type="button"
          onClick={() => setTab("schools")}
          className={cn(
            "inline-flex cursor-pointer items-center gap-2 border-b-2 px-3 py-2.5 text-sm font-semibold transition-colors",
            tab === "schools"
              ? "border-[#073A3B] text-[#073A3B]"
              : "border-transparent text-slate-500 hover:text-slate-800",
          )}
        >
          <LuBuilding2 className="size-4" aria-hidden />
          <span>Trường đại học ({favoriteSchools.length})</span>
        </button>
        <button
          type="button"
          onClick={() => setTab("majors")}
          className={cn(
            "inline-flex cursor-pointer items-center gap-2 border-b-2 px-3 py-2.5 text-sm font-semibold transition-colors",
            tab === "majors"
              ? "border-[#073A3B] text-[#073A3B]"
              : "border-transparent text-slate-500 hover:text-slate-800",
          )}
        >
          <LuBookOpen className="size-4" aria-hidden />
          <span>Ngành học ({favoriteMajors.length})</span>
        </button>
      </div>

      {tab === "schools" ? (
        sortedSchools.length === 0 ? (
          <div className="mt-5 rounded-xl border border-dashed border-slate-200 bg-[#F8FAFC] p-8 text-center">
            <LuBuilding2 className="mx-auto size-8 text-slate-300" aria-hidden />
            <p className="mt-2 text-sm font-semibold text-slate-800">Chưa có trường đại học yêu thích nào</p>
            <p className="mt-1 text-xs text-slate-500">
              Nhấn biểu tượng trái tim trên bất kỳ thẻ trường nào để lưu vào đây.
            </p>
            <Link
              href="/truong"
              className="mt-4 inline-flex h-9 items-center rounded-lg bg-[#073A3B] px-4 text-xs font-bold text-white hover:bg-[#0F4F50]"
            >
              Tìm trường đại học
            </Link>
          </div>
        ) : (
          <ul className="mt-4 divide-y divide-slate-100">
            {sortedSchools.map((s) => {
              const comparing = store.hydrated && store.inSchoolCompare(s.id);
              return (
                <li key={s.id} className="flex flex-wrap items-center justify-between gap-3 py-3.5">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      {s.available && s.slug ? (
                        <Link
                          href={`/truong/${s.slug}`}
                          className="text-sm font-bold text-slate-900 hover:text-[#073A3B] hover:underline"
                        >
                          {s.name}
                        </Link>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-amber-700">
                          <LuTriangleAlert className="size-4" aria-hidden /> {s.name}
                        </span>
                      )}
                      {s.code && (
                        <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[11px] font-bold text-slate-600">
                          {s.code}
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 text-xs text-slate-500">
                      {s.city ? `${s.city} · ` : ""}Lưu ngày {new Date(s.savedAt).toLocaleDateString("vi-VN")}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {s.available && (
                      <>
                        <button
                          type="button"
                          onClick={() => handleCompareSchool(s)}
                          className={cn(
                            "inline-flex h-8 cursor-pointer items-center gap-1 rounded-lg border px-2.5 text-xs font-semibold transition-colors",
                            comparing
                              ? "border-[#57D061] bg-[#E8FAE8] text-[#1D6320]"
                              : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50",
                          )}
                        >
                          <LuScale className="size-3.5" aria-hidden />
                          <span>{comparing ? "Đang so sánh" : "So sánh"}</span>
                        </button>
                        {s.slug && (
                          <Link
                            href={`/truong/${s.slug}`}
                            className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                          >
                            <span>Chi tiết</span>
                            <LuExternalLink className="size-3" aria-hidden />
                          </Link>
                        )}
                      </>
                    )}
                    <button
                      type="button"
                      disabled={busyId === s.id}
                      onClick={() => void handleRemove("school", s.id, s.shortName ?? s.name)}
                      className="inline-flex size-8 cursor-pointer items-center justify-center rounded-lg border border-slate-200 text-slate-500 hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600"
                      aria-label={`Xoá ${s.name} khỏi yêu thích`}
                    >
                      <LuTrash2 className="size-3.5" aria-hidden />
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )
      ) : sortedMajors.length === 0 ? (
        <div className="mt-5 rounded-xl border border-dashed border-slate-200 bg-[#F8FAFC] p-8 text-center">
          <LuBookOpen className="mx-auto size-8 text-slate-300" aria-hidden />
          <p className="mt-2 text-sm font-semibold text-slate-800">Chưa có ngành học yêu thích nào</p>
          <p className="mt-1 text-xs text-slate-500">
            Nhấn biểu tượng trái tim ở trang danh mục ngành để lưu và theo dõi nhanh tại đây.
          </p>
          <Link
            href="/nganh"
            className="mt-4 inline-flex h-9 items-center rounded-lg bg-[#073A3B] px-4 text-xs font-bold text-white hover:bg-[#0F4F50]"
          >
            Khám phá ngành học
          </Link>
        </div>
      ) : (
        <ul className="mt-4 divide-y divide-slate-100">
          {sortedMajors.map((m) => {
            const comparing = store.hydrated && store.inMajorCompare(m.id);
            return (
              <li key={m.id} className="flex flex-wrap items-center justify-between gap-3 py-3.5">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    {m.available && m.slug ? (
                      <Link
                        href={`/nganh/${m.slug}`}
                        className="text-sm font-bold text-slate-900 hover:text-[#073A3B] hover:underline"
                      >
                        {m.name}
                      </Link>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-amber-700">
                        <LuTriangleAlert className="size-4" aria-hidden /> {m.name}
                      </span>
                    )}
                    {m.code && (
                      <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[11px] font-bold text-slate-600">
                        {m.code}
                      </span>
                    )}
                  </div>
                  <p className="mt-0.5 text-xs text-slate-500">
                    {m.groupName ? `${m.groupName} · ` : ""}
                    {typeof m.schoolCount === "number" ? `${m.schoolCount} trường đào tạo · ` : ""}
                    Lưu ngày {new Date(m.savedAt).toLocaleDateString("vi-VN")}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {m.available && (
                    <>
                      <button
                        type="button"
                        onClick={() => handleCompareMajor(m)}
                        className={cn(
                          "inline-flex h-8 cursor-pointer items-center gap-1 rounded-lg border px-2.5 text-xs font-semibold transition-colors",
                          comparing
                            ? "border-[#57D061] bg-[#E8FAE8] text-[#1D6320]"
                            : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50",
                        )}
                      >
                        <LuScale className="size-3.5" aria-hidden />
                        <span>{comparing ? "Đang so sánh" : "So sánh"}</span>
                      </button>
                      {m.slug && (
                        <Link
                          href={`/nganh/${m.slug}`}
                          className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                        >
                          <span>Chi tiết</span>
                          <LuExternalLink className="size-3" aria-hidden />
                        </Link>
                      )}
                    </>
                  )}
                  <button
                    type="button"
                    disabled={busyId === m.id}
                    onClick={() => void handleRemove("major", m.id, m.name)}
                    className="inline-flex size-8 cursor-pointer items-center justify-center rounded-lg border border-slate-200 text-slate-500 hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600"
                    aria-label={`Xoá ${m.name} khỏi yêu thích`}
                  >
                    <LuTrash2 className="size-3.5" aria-hidden />
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
