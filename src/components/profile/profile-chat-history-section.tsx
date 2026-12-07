"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import {
  LuCheck,
  LuExternalLink,
  LuMessageSquare,
  LuPencil,
  LuRefreshCw,
  LuTrash2,
  LuX,
} from "@/components/ui/icons";
import type { ChatConversationView } from "@/domain/chat";
import type { UserPrivacySettings } from "@/domain/profile-hub";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { useToast } from "@/components/ui/toast";

export function ProfileChatHistorySection({
  privacy,
  onToggleAiPersonalization,
  onChanged,
}: {
  privacy: UserPrivacySettings;
  onToggleAiPersonalization: (next: boolean) => Promise<void>;
  onChanged: () => Promise<void> | void;
}) {
  const toast = useToast();
  const [items, setItems] = useState<ChatConversationView[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftTitle, setDraftTitle] = useState("");
  const [deleteTarget, setDeleteTarget] = useState<ChatConversationView | null>(null);
  const [confirmClearAll, setConfirmClearAll] = useState(false);
  const [busy, setBusy] = useState(false);

  const loadHistory = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/chat", { cache: "no-store" });
      if (!res.ok) throw new Error("Không tải được lịch sử trò chuyện.");
      const data = (await res.json()) as { ok?: boolean; items?: ChatConversationView[] };
      setItems(Array.isArray(data.items) ? data.items : []);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Lỗi kết nối mạng khi tải lịch sử AI.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadHistory();
  }, [loadHistory]);

  const handleRename = async (id: string) => {
    const clean = draftTitle.trim();
    if (clean.length < 2) {
      toast("Tên cuộc trò chuyện cần ít nhất 2 ký tự.", "warning");
      return;
    }
    setBusy(true);
    try {
      const res = await fetch("/api/chat", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, title: clean }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.ok) {
        toast(data?.message ?? "Không đổi tên được hội thoại.", "error");
        return;
      }
      setItems((prev) => prev.map((c) => (c.id === id ? { ...c, title: data.title } : c)));
      setEditingId(null);
      toast("Đã đổi tên cuộc trò chuyện", "success");
    } catch {
      toast("Lỗi kết nối mạng.", "error");
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteOne = async () => {
    if (!deleteTarget) return;
    setBusy(true);
    try {
      const res = await fetch(`/api/chat?id=${encodeURIComponent(deleteTarget.id)}`, { method: "DELETE" });
      if (!res.ok) {
        toast("Không xoá được cuộc trò chuyện.", "error");
        return;
      }
      setItems((prev) => prev.filter((c) => c.id !== deleteTarget.id));
      setDeleteTarget(null);
      toast("Đã xoá cuộc trò chuyện", "info");
      await onChanged();
    } catch {
      toast("Lỗi kết nối mạng.", "error");
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteAll = async () => {
    setBusy(true);
    try {
      const res = await fetch("/api/chat?all=1", { method: "DELETE" });
      if (!res.ok) {
        toast("Không xoá được toàn bộ lịch sử.", "error");
        return;
      }
      setItems([]);
      setConfirmClearAll(false);
      toast("Đã xoá toàn bộ lịch sử tư vấn AI", "info");
      await onChanged();
    } catch {
      toast("Lỗi kết nối mạng.", "error");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      <section className="rounded-xl border border-slate-200/85 bg-white p-6 shadow-2xs">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-slate-900">Lịch sử tư vấn AI</h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Đồng bộ trực tiếp với hệ thống hội thoại TriOVO GPT hiện có — không lưu trùng lặp.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Link
              href="/tro-ly"
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#073A3B] px-3.5 text-xs font-bold text-white hover:bg-[#0F4F50]"
            >
              <LuMessageSquare className="size-3.5" aria-hidden />
              <span>Mở trợ lý AI</span>
            </Link>
            {items.length > 0 && (
              <button
                type="button"
                onClick={() => setConfirmClearAll(true)}
                className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50/70 px-3 text-xs font-bold text-rose-700 hover:bg-rose-100"
              >
                <LuTrash2 className="size-3.5" aria-hidden />
                <span>Xoá toàn bộ</span>
              </button>
            )}
          </div>
        </div>

        {/* Bật / tắt sử dụng hồ sơ cá nhân để cá nhân hoá AI */}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200/80 bg-[#F8FAFC] p-4">
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold text-slate-900">Cá nhân hoá tư vấn AI theo hồ sơ</p>
            <p className="mt-0.5 text-xs text-slate-500">
              Khi bật, trợ lý AI được phép tham khảo ngành yêu thích và môn thế mạnh của bạn để gợi ý sát hơn. Khi tắt, AI chỉ trả lời độc lập theo câu hỏi.
            </p>
          </div>
          <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-bold text-slate-700">
            <input
              type="checkbox"
              checked={privacy.aiPersonalizationEnabled}
              onChange={(e) => void onToggleAiPersonalization(e.target.checked)}
              className="size-4 accent-[#073A3B]"
            />
            <span>{privacy.aiPersonalizationEnabled ? "Đang bật" : "Đang tắt"}</span>
          </label>
        </div>

        {loading ? (
          <div className="mt-5 space-y-3">
            {[1, 2, 3].map((n) => (
              <div key={n} className="h-16 animate-pulse rounded-xl bg-slate-100" />
            ))}
          </div>
        ) : error ? (
          <div className="mt-5 rounded-xl border border-rose-200 bg-rose-50 p-5 text-center">
            <p className="text-sm font-semibold text-rose-700">{error}</p>
            <button
              type="button"
              onClick={() => void loadHistory()}
              className="mt-3 inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg border border-rose-200 bg-white px-3.5 text-xs font-bold text-rose-700 hover:bg-rose-50"
            >
              <LuRefreshCw className="size-3.5" aria-hidden /> Thử tải lại
            </button>
          </div>
        ) : items.length === 0 ? (
          <div className="mt-5 rounded-xl border border-dashed border-slate-200 bg-[#F8FAFC] p-8 text-center">
            <LuMessageSquare className="mx-auto size-8 text-slate-300" aria-hidden />
            <p className="mt-2 text-sm font-semibold text-slate-800">Chưa có cuộc trò chuyện AI nào</p>
            <p className="mt-1 text-xs text-slate-500">
              Các cuộc hỏi đáp của bạn với TriOVO GPT sẽ tự động hiển thị tại đây để xem lại hoặc tiếp tục.
            </p>
            <Link
              href="/tro-ly"
              className="mt-4 inline-flex h-9 items-center rounded-lg bg-[#073A3B] px-4 text-xs font-bold text-white hover:bg-[#0F4F50]"
            >
              Bắt đầu trò chuyện
            </Link>
          </div>
        ) : (
          <div className="mt-5 space-y-3">
            {items.map((conv) => {
              const open = expandedId === conv.id;
              const editing = editingId === conv.id;
              return (
                <article key={conv.id} className="overflow-hidden rounded-xl border border-slate-200 bg-white">
                  <div className="flex flex-wrap items-center justify-between gap-3 p-4">
                    <div className="min-w-0 flex-1">
                      {editing ? (
                        <div className="flex flex-wrap items-center gap-2">
                          <input
                            type="text"
                            maxLength={80}
                            value={draftTitle}
                            onChange={(e) => setDraftTitle(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === "Enter") void handleRename(conv.id);
                              if (e.key === "Escape") setEditingId(null);
                            }}
                            className="h-9 min-w-[200px] flex-1 rounded-lg border border-[#0F4F50] px-3 text-sm text-slate-900"
                          />
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void handleRename(conv.id)}
                            className="inline-flex h-9 cursor-pointer items-center gap-1 rounded-lg bg-[#073A3B] px-3 text-xs font-bold text-white"
                          >
                            <LuCheck className="size-3.5" aria-hidden /> Lưu
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingId(null)}
                            className="inline-flex size-9 cursor-pointer items-center justify-center rounded-lg border border-slate-200 text-slate-500"
                            aria-label="Huỷ đổi tên"
                          >
                            <LuX className="size-4" aria-hidden />
                          </button>
                        </div>
                      ) : (
                        <h3 className="truncate text-sm font-bold text-slate-900">{conv.title}</h3>
                      )}
                      <p className="mt-0.5 text-xs text-slate-500">
                        Cập nhật {new Date(conv.updatedAt).toLocaleString("vi-VN")} · {Math.max(1, Math.ceil(conv.messages.length / 2))} lượt hỏi đáp
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setExpandedId(open ? null : conv.id)}
                        className="inline-flex h-8 cursor-pointer items-center rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                      >
                        {open ? "Ẩn nội dung" : "Xem lại"}
                      </button>
                      <Link
                        href={`/tro-ly?c=${encodeURIComponent(conv.id)}`}
                        className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-semibold text-[#073A3B] hover:bg-[#F3F9FA]"
                      >
                        <span>Tiếp tục</span>
                        <LuExternalLink className="size-3" aria-hidden />
                      </Link>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingId(conv.id);
                          setDraftTitle(conv.title);
                        }}
                        className="inline-flex size-8 cursor-pointer items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50"
                        title="Đổi tên hội thoại"
                        aria-label="Đổi tên hội thoại"
                      >
                        <LuPencil className="size-3.5" aria-hidden />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(conv)}
                        className="inline-flex size-8 cursor-pointer items-center justify-center rounded-lg border border-slate-200 text-slate-500 hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600"
                        title="Xoá hội thoại"
                        aria-label="Xoá hội thoại"
                      >
                        <LuTrash2 className="size-3.5" aria-hidden />
                      </button>
                    </div>
                  </div>

                  {open && (
                    <div className="max-h-72 space-y-2.5 overflow-y-auto border-t border-slate-100 bg-[#F8FAFC] p-4">
                      {conv.messages.map((m) => (
                        <div
                          key={m.id}
                          className={
                            m.role === "user"
                              ? "ml-auto max-w-[85%] rounded-xl bg-[#073A3B] px-3.5 py-2.5 text-xs text-white"
                              : "mr-auto max-w-[90%] rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs leading-relaxed text-slate-700"
                          }
                        >
                          <p className="whitespace-pre-line">
                            {m.role === "user" ? m.text : (m.answer?.text ?? "")}
                          </p>
                        </div>
                      ))}
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </section>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        tone="danger"
        title="Xoá cuộc trò chuyện?"
        confirmLabel="Xoá"
        cancelLabel="Huỷ"
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => void handleDeleteOne()}
      >
        Cuộc trò chuyện <strong>{deleteTarget?.title}</strong> sẽ bị xoá vĩnh viễn khỏi lịch sử AI của bạn.
      </ConfirmDialog>

      <ConfirmDialog
        open={confirmClearAll}
        tone="danger"
        title="Xoá toàn bộ lịch sử tư vấn AI?"
        confirmLabel="Xoá tất cả"
        cancelLabel="Huỷ"
        onCancel={() => setConfirmClearAll(false)}
        onConfirm={() => void handleDeleteAll()}
      >
        Tất cả <strong>{items.length}</strong> cuộc trò chuyện AI đã lưu trong tài khoản của bạn sẽ bị xoá vĩnh viễn và không thể khôi phục.
      </ConfirmDialog>
    </div>
  );
}
