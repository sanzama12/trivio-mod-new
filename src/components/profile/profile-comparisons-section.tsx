"use client";

import Link from "next/link";
import { useState } from "react";
import {
  LuBookOpen,
  LuBuilding2,
  LuCheck,
  LuExternalLink,
  LuPencil,
  LuScale,
  LuTrash2,
  LuTriangleAlert,
  LuX,
} from "@/components/ui/icons";
import type { ResolvedSavedComparison } from "@/domain/profile-hub";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { IconMedallion } from "@/components/ui/icon-medallion";
import { useToast } from "@/components/ui/toast";
import { cn } from "@/lib/cn";
import {
  ProfileCard,
  ProfileEmptyBlock,
  ProfileSectionHead,
  ProfileSegmentedTabs,
} from "./profile-ui";

export function ProfileComparisonsSection({
  comparisons,
  onRefresh,
}: {
  comparisons: ResolvedSavedComparison[];
  onRefresh: () => Promise<void> | void;
}) {
  const toast = useToast();
  const [group, setGroup] = useState<"school" | "major">("school");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftName, setDraftName] = useState("");
  const [deleteTarget, setDeleteTarget] = useState<ResolvedSavedComparison | null>(null);
  const [busy, setBusy] = useState(false);

  const schoolList = comparisons.filter((c) => c.kind === "school");
  const majorList = comparisons.filter((c) => c.kind === "major");
  const activeList = group === "school" ? schoolList : majorList;

  const handleRename = async (id: string) => {
    const clean = draftName.trim();
    if (clean.length < 2) {
      toast("Tên bản so sánh cần ít nhất 2 ký tự.", "warning");
      return;
    }
    setBusy(true);
    try {
      const res = await fetch("/api/account/profile-hub", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "rename-comparison", id, name: clean }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.ok) {
        toast(data?.message ?? "Không đổi tên được bản so sánh.", "error");
        return;
      }
      setEditingId(null);
      toast("Đã đổi tên bản so sánh", "success");
      await onRefresh();
    } catch {
      toast("Lỗi kết nối mạng. Vui lòng thử lại.", "error");
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setBusy(true);
    try {
      const res = await fetch("/api/account/profile-hub", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "delete-comparison", id: deleteTarget.id }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.ok) {
        toast(data?.message ?? "Không xoá được bản so sánh.", "error");
        return;
      }
      setDeleteTarget(null);
      toast("Đã xoá bản so sánh", "info");
      await onRefresh();
    } catch {
      toast("Lỗi kết nối mạng. Vui lòng thử lại.", "error");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      <ProfileCard>
        <ProfileSectionHead
          icon={LuScale}
          tone="violet"
          title="Kết quả so sánh đã lưu"
          description="Chỉ lưu khi bạn chủ động bấm lưu. Khi mở lại, Trovio tự cập nhật dữ liệu mới nhất (tối đa 3 trường hoặc 3 ngành)."
          actions={
            <Link
              href={group === "school" ? "/so-sanh?tab=truong" : "/so-sanh?tab=nganh"}
              className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-[#073A3B] px-4 text-xs font-bold text-white shadow-xs transition-colors hover:bg-[#0F4F50]"
            >
              <LuScale className="size-3.5 text-[#96D962]" aria-hidden />
              <span>Tạo so sánh mới</span>
            </Link>
          }
        />

        <div className="mt-4">
          <ProfileSegmentedTabs
            value={group}
            onChange={setGroup}
            items={[
              { key: "school", label: "So sánh trường", count: schoolList.length, icon: LuBuilding2 },
              { key: "major", label: "So sánh ngành", count: majorList.length, icon: LuBookOpen },
            ]}
          />
        </div>

        {activeList.length === 0 ? (
          <ProfileEmptyBlock
            icon={LuScale}
            tone="violet"
            title={`Chưa có bản so sánh ${group === "school" ? "trường đại học" : "ngành học"} nào được lưu`}
            description="Vào trang So sánh và nhấn nút “Lưu bộ so sánh” để lưu lại những phương án bạn cần đối chiếu lâu dài."
            actions={
              <Link
                href={group === "school" ? "/so-sanh?tab=truong" : "/so-sanh?tab=nganh"}
                className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-[#073A3B] px-4 text-xs font-bold text-white shadow-xs transition-colors hover:bg-[#0F4F50]"
              >
                <LuScale className="size-3.5 text-[#96D962]" aria-hidden />
                <span>Mở công cụ so sánh</span>
              </Link>
            }
          />
        ) : (
          <div className="mt-5 space-y-3">
            {activeList.map((comp) => {
              const isEditing = editingId === comp.id;
              return (
                <article
                  key={comp.id}
                  className="group rounded-2xl border border-[#DCEAEB] bg-gradient-to-br from-white to-[#F9FCFC] p-4 transition-all hover:border-[#9AD3CE] hover:shadow-xs"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3.5">
                    <div className="flex min-w-0 flex-1 items-start gap-3.5">
                      <IconMedallion
                        icon={comp.kind === "school" ? LuBuilding2 : LuBookOpen}
                        tone={comp.kind === "school" ? "forest" : "violet"}
                        size="md"
                      />

                      <div className="min-w-0 flex-1">
                        {isEditing ? (
                          <div className="flex flex-wrap items-center gap-2">
                            <input
                              type="text"
                              value={draftName}
                              maxLength={120}
                              onChange={(e) => setDraftName(e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === "Enter") void handleRename(comp.id);
                                if (e.key === "Escape") setEditingId(null);
                              }}
                              className="h-9 min-w-[220px] flex-1 rounded-xl border border-[#41A336] bg-white px-3 text-sm font-semibold text-slate-900 focus:outline-none focus:ring-4 focus:ring-[#57D061]/15"
                            />
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => void handleRename(comp.id)}
                              className="inline-flex h-9 cursor-pointer items-center gap-1 rounded-xl bg-[#073A3B] px-3 text-xs font-bold text-white hover:bg-[#0F4F50]"
                            >
                              <LuCheck className="size-3.5 text-[#96D962]" aria-hidden /> Lưu
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingId(null)}
                              className="inline-flex size-9 cursor-pointer items-center justify-center rounded-xl border border-[#CFDFE2] bg-white text-slate-500 hover:bg-[#F3F9FA]"
                              aria-label="Huỷ đổi tên"
                            >
                              <LuX className="size-4" aria-hidden />
                            </button>
                          </div>
                        ) : (
                          <h3 className="text-sm font-extrabold text-[#073A3B]">{comp.name}</h3>
                        )}

                        <p className="mt-0.5 text-xs text-[#526E70]">
                          Lưu ngày {new Date(comp.savedAt).toLocaleDateString("vi-VN")} · {comp.items.length}{" "}
                          {comp.kind === "school" ? "trường" : "ngành"} đối chiếu
                        </p>

                        <div className="mt-2.5 flex flex-wrap gap-1.5">
                          {comp.items.map((item) => (
                            <span
                              key={item.id}
                              className={cn(
                                "rounded-lg border px-2.5 py-1 text-xs font-semibold",
                                item.available
                                  ? "border-[#CFDFE2] bg-[#F3F9FA] text-[#073A3B]"
                                  : "border-amber-200 bg-amber-50 text-amber-800",
                              )}
                            >
                              {item.name}
                            </span>
                          ))}
                        </div>

                        {comp.hasUnavailableItems && (
                          <p className="mt-2 inline-flex items-center gap-1.5 text-xs font-medium text-amber-700">
                            <LuTriangleAlert className="size-3.5 shrink-0" aria-hidden />
                            Một số mục trong bản lưu đã thay đổi hoặc không còn hiển thị trong danh mục hiện tại.
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      <Link
                        href={comp.openHref}
                        className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-[#073A3B] px-3.5 text-xs font-bold text-white transition-colors hover:bg-[#0F4F50]"
                      >
                        <span>Mở & đối chiếu</span>
                        <LuExternalLink className="size-3.5 text-[#96D962]" aria-hidden />
                      </Link>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingId(comp.id);
                          setDraftName(comp.name);
                        }}
                        className="inline-flex size-9 cursor-pointer items-center justify-center rounded-xl border border-[#CFDFE2] bg-white text-[#355658] transition-colors hover:border-[#0F4F50] hover:bg-[#F3F9FA] hover:text-[#073A3B]"
                        title="Đổi tên bản so sánh"
                        aria-label="Đổi tên bản so sánh"
                      >
                        <LuPencil className="size-3.5" aria-hidden />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(comp)}
                        className="inline-flex size-9 cursor-pointer items-center justify-center rounded-xl border border-[#CFDFE2] bg-white text-slate-500 transition-colors hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600"
                        title="Xoá bản so sánh"
                        aria-label="Xoá bản so sánh"
                      >
                        <LuTrash2 className="size-3.5" aria-hidden />
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </ProfileCard>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        tone="danger"
        title="Xoá bản so sánh đã lưu?"
        confirmLabel="Xoá"
        cancelLabel="Huỷ"
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => void handleDelete()}
      >
        Bản so sánh <strong>{deleteTarget?.name}</strong> sẽ bị xoá khỏi tài khoản của bạn.
      </ConfirmDialog>
    </div>
  );
}
