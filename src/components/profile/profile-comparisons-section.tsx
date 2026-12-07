"use client";

import Link from "next/link";
import { useState } from "react";
import {
  LuTriangleAlert,
  LuBookOpen,
  LuBuilding2,
  LuCheck,
  LuExternalLink,
  LuPencil,
  LuScale,
  LuTrash2,
  LuX,
} from "@/components/ui/icons";
import type { ResolvedSavedComparison } from "@/domain/profile-hub";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { useToast } from "@/components/ui/toast";
import { cn } from "@/lib/cn";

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
      <section className="rounded-xl border border-slate-200/85 bg-white p-6 shadow-2xs">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-slate-900">Kết quả so sánh đã lưu</h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Chỉ lưu khi bạn chủ động bấm lưu. Khi mở lại, hệ thống tự cập nhật dữ liệu mới nhất (tối đa 3 trường hoặc 3 ngành).
            </p>
          </div>
          <Link
            href={group === "school" ? "/so-sanh?tab=truong" : "/so-sanh?tab=nganh"}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#073A3B] px-3.5 text-xs font-bold text-white hover:bg-[#0F4F50]"
          >
            <LuScale className="size-3.5" aria-hidden />
            <span>Tạo so sánh mới</span>
          </Link>
        </div>

        <div className="mt-4 flex gap-2 border-b border-slate-200">
          <button
            type="button"
            onClick={() => setGroup("school")}
            className={cn(
              "inline-flex cursor-pointer items-center gap-2 border-b-2 px-3 py-2.5 text-sm font-semibold transition-colors",
              group === "school"
                ? "border-[#073A3B] text-[#073A3B]"
                : "border-transparent text-slate-500 hover:text-slate-800",
            )}
          >
            <LuBuilding2 className="size-4" aria-hidden />
            <span>So sánh trường ({schoolList.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setGroup("major")}
            className={cn(
              "inline-flex cursor-pointer items-center gap-2 border-b-2 px-3 py-2.5 text-sm font-semibold transition-colors",
              group === "major"
                ? "border-[#073A3B] text-[#073A3B]"
                : "border-transparent text-slate-500 hover:text-slate-800",
            )}
          >
            <LuBookOpen className="size-4" aria-hidden />
            <span>So sánh ngành ({majorList.length})</span>
          </button>
        </div>

        {activeList.length === 0 ? (
          <div className="mt-5 rounded-xl border border-dashed border-slate-200 bg-[#F8FAFC] p-8 text-center">
            <LuScale className="mx-auto size-8 text-slate-300" aria-hidden />
            <p className="mt-2 text-sm font-semibold text-slate-800">
              Chưa có bản so sánh {group === "school" ? "trường đại học" : "ngành học"} nào được lưu
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Vào trang So sánh và nhấn nút “Lưu bộ so sánh” để lưu lại những lựa chọn bạn cần theo dõi lâu dài.
            </p>
            <Link
              href={group === "school" ? "/so-sanh?tab=truong" : "/so-sanh?tab=nganh"}
              className="mt-4 inline-flex h-9 items-center rounded-lg bg-[#073A3B] px-4 text-xs font-bold text-white hover:bg-[#0F4F50]"
            >
              Mở công cụ so sánh
            </Link>
          </div>
        ) : (
          <div className="mt-4 space-y-3">
            {activeList.map((comp) => {
              const isEditing = editingId === comp.id;
              return (
                <article
                  key={comp.id}
                  className="rounded-xl border border-slate-200 bg-white p-4 transition-colors hover:border-slate-300"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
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
                            className="h-9 min-w-[220px] flex-1 rounded-lg border border-[#0F4F50] px-3 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#0F4F50]/15"
                          />
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void handleRename(comp.id)}
                            className="inline-flex h-9 cursor-pointer items-center gap-1 rounded-lg bg-[#073A3B] px-3 text-xs font-bold text-white hover:bg-[#0F4F50]"
                          >
                            <LuCheck className="size-3.5" aria-hidden /> Lưu
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingId(null)}
                            className="inline-flex size-9 cursor-pointer items-center justify-center rounded-lg border border-slate-200 text-slate-500 hover:bg-slate-50"
                            aria-label="Huỷ đổi tên"
                          >
                            <LuX className="size-4" aria-hidden />
                          </button>
                        </div>
                      ) : (
                        <h3 className="text-sm font-bold text-slate-900">{comp.name}</h3>
                      )}

                      <p className="mt-1 text-xs text-slate-500">
                        Lưu ngày {new Date(comp.savedAt).toLocaleDateString("vi-VN")} · {comp.items.length}{" "}
                        {comp.kind === "school" ? "trường" : "ngành"}
                      </p>

                      <div className="mt-2.5 flex flex-wrap gap-1.5">
                        {comp.items.map((item) => (
                          <span
                            key={item.id}
                            className={cn(
                              "rounded-md border px-2 py-0.5 text-xs font-medium",
                              item.available
                                ? "border-slate-200 bg-slate-50 text-slate-700"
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

                    <div className="flex flex-wrap items-center gap-1.5">
                      <Link
                        href={comp.openHref}
                        className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#073A3B] px-3 text-xs font-bold text-white hover:bg-[#0F4F50]"
                      >
                        <span>Mở & chỉnh sửa</span>
                        <LuExternalLink className="size-3.5" aria-hidden />
                      </Link>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingId(comp.id);
                          setDraftName(comp.name);
                        }}
                        className="inline-flex size-9 cursor-pointer items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50"
                        title="Đổi tên bản so sánh"
                        aria-label="Đổi tên bản so sánh"
                      >
                        <LuPencil className="size-3.5" aria-hidden />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(comp)}
                        className="inline-flex size-9 cursor-pointer items-center justify-center rounded-lg border border-slate-200 text-slate-500 hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600"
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
      </section>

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
