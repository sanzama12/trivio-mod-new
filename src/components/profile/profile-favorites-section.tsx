"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import {
  LuBookOpen,
  LuBuilding2,
  LuExternalLink,
  LuHeart,
  LuScale,
  LuTrash2,
  LuTriangleAlert,
} from "@/components/ui/icons";
import type { ResolvedFavoriteMajor, ResolvedFavoriteSchool } from "@/domain/profile-hub";
import { MAX_MAJOR_COMPARE, MAX_SCHOOL_COMPARE, useTrovio } from "@/stores/trovio-store";
import { IconMedallion } from "@/components/ui/icon-medallion";
import { useToast } from "@/components/ui/toast";
import { cn } from "@/lib/cn";
import {
  ProfileCard,
  ProfileEmptyBlock,
  ProfileSectionHead,
  ProfileSegmentedTabs,
} from "./profile-ui";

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
    <ProfileCard>
      <ProfileSectionHead
        icon={LuHeart}
        tone="rose"
        title="Trường đại học & ngành học yêu thích"
        description="Đồng bộ tự động trên toàn bộ hệ thống Trovio để bạn tra cứu và đưa nhanh vào bảng đối chiếu."
        actions={
          <select
            aria-label="Sắp xếp theo thời gian lưu"
            value={sortOrder}
            onChange={(e) => setSortOrder(e.target.value === "oldest" ? "oldest" : "newest")}
            className="h-9 rounded-xl border border-[#CFE0F5] bg-[#F7FBFB] px-3 text-xs font-bold text-[#061B42] focus:border-[#3E8DCA] focus:outline-none"
          >
            <option value="newest">Mới lưu gần đây</option>
            <option value="oldest">Lưu cũ nhất trước</option>
          </select>
        }
      />

      <div className="mt-4">
        <ProfileSegmentedTabs
          value={tab}
          onChange={setTab}
          items={[
            { key: "schools", label: "Trường đại học", count: favoriteSchools.length, icon: LuBuilding2 },
            { key: "majors", label: "Ngành đào tạo", count: favoriteMajors.length, icon: LuBookOpen },
          ]}
        />
      </div>

      {tab === "schools" ? (
        sortedSchools.length === 0 ? (
          <ProfileEmptyBlock
            icon={LuBuilding2}
            tone="forest"
            title="Chưa có trường đại học yêu thích nào"
            description="Nhấn biểu tượng trái tim trên bất kỳ thẻ trường nào khi tra cứu để lưu nhanh vào hồ sơ của bạn."
            actions={
              <Link
                href="/truong"
                className="inline-flex h-9 items-center rounded-xl bg-[#061B42] px-4 text-xs font-bold text-white hover:bg-[#0A3D82]"
              >
                Tìm trường đại học
              </Link>
            }
          />
        ) : (
          <ul className="mt-4 space-y-2.5">
            {sortedSchools.map((s) => {
              const comparing = store.hydrated && store.inSchoolCompare(s.id);
              return (
                <li
                  key={s.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#DCEAEB] bg-[#F9FCFC] p-3.5 transition-all hover:border-[#7CC2FF] hover:bg-white sm:px-4"
                >
                  <div className="flex min-w-0 flex-1 items-center gap-3">
                    <IconMedallion icon={LuBuilding2} tone="forest" size="sm" interactive={false} />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        {s.available && s.slug ? (
                          <Link
                            href={`/truong/${s.slug}`}
                            className="text-sm font-extrabold text-[#061B42] hover:text-[#3576BC] hover:underline"
                          >
                            {s.name}
                          </Link>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 text-sm font-bold text-amber-700">
                            <LuTriangleAlert className="size-4" aria-hidden /> {s.name}
                          </span>
                        )}
                        {s.code && (
                          <span className="rounded-md border border-[#CFE0F5] bg-white px-2 py-0.5 font-mono text-[11px] font-extrabold text-[#0A3D82]">
                            {s.code}
                          </span>
                        )}
                      </div>
                      <p className="mt-0.5 text-xs text-[#547274]">
                        {s.city ? `${s.city} · ` : ""}Lưu ngày {new Date(s.savedAt).toLocaleDateString("vi-VN")}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {s.available && (
                      <>
                        <button
                          type="button"
                          onClick={() => handleCompareSchool(s)}
                          className={cn(
                            "inline-flex h-8.5 cursor-pointer items-center gap-1.5 rounded-xl border px-3 text-xs font-bold transition-colors",
                            comparing
                              ? "border-[#58AAE4] bg-[#E6F2FF] text-[#0A4FA8]"
                              : "border-[#CFE0F5] bg-white text-[#061B42] hover:border-[#58AAE4] hover:bg-[#F3FCF2]",
                          )}
                        >
                          <LuScale className="size-3.5" aria-hidden />
                          <span>{comparing ? "Đang so sánh" : "So sánh"}</span>
                        </button>
                        {s.slug && (
                          <Link
                            href={`/truong/${s.slug}`}
                            className="inline-flex h-8.5 items-center gap-1 rounded-xl border border-[#CFE0F5] bg-white px-3 text-xs font-bold text-[#061B42] hover:border-[#58AAE4]"
                          >
                            <span>Chi tiết</span>
                            <LuExternalLink className="size-3 text-[#0A3D82]" aria-hidden />
                          </Link>
                        )}
                      </>
                    )}
                    <button
                      type="button"
                      disabled={busyId === s.id}
                      onClick={() => void handleRemove("school", s.id, s.shortName ?? s.name)}
                      className="inline-flex size-8.5 cursor-pointer items-center justify-center rounded-xl border border-[#CFE0F5] bg-white text-slate-500 transition-colors hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600"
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
        <ProfileEmptyBlock
          icon={LuBookOpen}
          tone="teal"
          title="Chưa có ngành học yêu thích nào"
          description="Nhấn biểu tượng trái tim ở trang danh mục ngành để lưu và theo dõi nhanh tại đây."
          actions={
            <Link
              href="/nganh"
              className="inline-flex h-9 items-center rounded-xl bg-[#061B42] px-4 text-xs font-bold text-white hover:bg-[#0A3D82]"
            >
              Khám phá ngành học
            </Link>
          }
        />
      ) : (
        <ul className="mt-4 space-y-2.5">
          {sortedMajors.map((m) => {
            const comparing = store.hydrated && store.inMajorCompare(m.id);
            return (
              <li
                key={m.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#DCEAEB] bg-[#F9FCFC] p-3.5 transition-all hover:border-[#7CC2FF] hover:bg-white sm:px-4"
              >
                <div className="flex min-w-0 flex-1 items-center gap-3">
                  <IconMedallion icon={LuBookOpen} tone="teal" size="sm" interactive={false} />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      {m.available && m.slug ? (
                        <Link
                          href={`/nganh/${m.slug}`}
                          className="text-sm font-extrabold text-[#061B42] hover:text-[#3576BC] hover:underline"
                        >
                          {m.name}
                        </Link>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 text-sm font-bold text-amber-700">
                          <LuTriangleAlert className="size-4" aria-hidden /> {m.name}
                        </span>
                      )}
                      {m.code && (
                        <span className="rounded-md border border-[#CFE0F5] bg-white px-2 py-0.5 font-mono text-[11px] font-extrabold text-[#0A3D82]">
                          Mã {m.code}
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 text-xs text-[#547274]">
                      {m.groupName ? `${m.groupName} · ` : ""}
                      {typeof m.schoolCount === "number" ? `${m.schoolCount} trường đào tạo · ` : ""}
                      Lưu ngày {new Date(m.savedAt).toLocaleDateString("vi-VN")}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {m.available && (
                    <>
                      <button
                        type="button"
                        onClick={() => handleCompareMajor(m)}
                        className={cn(
                          "inline-flex h-8.5 cursor-pointer items-center gap-1.5 rounded-xl border px-3 text-xs font-bold transition-colors",
                          comparing
                            ? "border-[#58AAE4] bg-[#E6F2FF] text-[#0A4FA8]"
                            : "border-[#CFE0F5] bg-white text-[#061B42] hover:border-[#58AAE4] hover:bg-[#F3FCF2]",
                        )}
                      >
                        <LuScale className="size-3.5" aria-hidden />
                        <span>{comparing ? "Đang so sánh" : "So sánh"}</span>
                      </button>
                      {m.slug && (
                        <Link
                          href={`/nganh/${m.slug}`}
                          className="inline-flex h-8.5 items-center gap-1 rounded-xl border border-[#CFE0F5] bg-white px-3 text-xs font-bold text-[#061B42] hover:border-[#58AAE4]"
                        >
                          <span>Chi tiết</span>
                          <LuExternalLink className="size-3 text-[#0A3D82]" aria-hidden />
                        </Link>
                      )}
                    </>
                  )}
                  <button
                    type="button"
                    disabled={busyId === m.id}
                    onClick={() => void handleRemove("major", m.id, m.name)}
                    className="inline-flex size-8.5 cursor-pointer items-center justify-center rounded-xl border border-[#CFE0F5] bg-white text-slate-500 transition-colors hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600"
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
    </ProfileCard>
  );
}
