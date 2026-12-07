"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import {
  LuBot,
  LuBotMessageSquare,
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
import { IconMedallion } from "@/components/ui/icon-medallion";
import { useToast } from "@/components/ui/toast";
import {
  ProfileCard,
  ProfileEmptyBlock,
  ProfileSectionHead,
  ProfileToggleSwitch,
} from "./profile-ui";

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
      <ProfileCard>
        <ProfileSectionHead
          icon={LuBot}
          tone="teal"
          title="Lịch sử tư vấn AI"
          description="Đồng bộ trực tiếp với hệ thống hội thoại Trợ lý AI Trovio — lưu trữ liền mạch trên mọi thiết bị."
          actions={
            <>
              <Link
                href="/tro-ly"
                className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-[#061B42] px-4 text-xs font-bold text-white shadow-xs transition-colors hover:bg-[#0A3D82]"
              >
                <LuMessageSquare className="size-3.5 text-[#FFE600]" aria-hidden />
                <span>Mở trợ lý AI</span>
              </Link>
              {items.length > 0 && (
                <button
                  type="button"
                  onClick={() => setConfirmClearAll(true)}
                  className="inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50/75 px-3.5 text-xs font-bold text-rose-700 transition-colors hover:bg-rose-100"
                >
                  <LuTrash2 className="size-3.5" aria-hidden />
                  <span>Xoá toàn bộ</span>
                </button>
              )}
            </>
          }
        />

        {/* Bật / tắt sử dụng hồ sơ cá nhân để cá nhân hoá AI */}
        <div className="mt-4 overflow-hidden rounded-2xl border border-[#DCEAEB] bg-[#F8FBFF]">
          <ProfileToggleSwitch
            checked={privacy.aiPersonalizationEnabled}
            onChange={(next) => void onToggleAiPersonalization(next)}
            label="Cá nhân hoá tư vấn AI theo hồ sơ học tập"
            description="Khi bật, Trợ lý AI Trovio được phép tham khảo ngành yêu thích và môn thế mạnh của bạn để gợi ý sát thực tế hơn. Khi tắt, AI chỉ trả lời độc lập theo câu hỏi."
          />
        </div>

        {loading ? (
          <div className="mt-5 space-y-3">
            {[1, 2, 3].map((n) => (
              <div key={n} className="h-18 animate-pulse rounded-2xl bg-[#EEF6F7]" />
            ))}
          </div>
        ) : error ? (
          <div className="mt-5 rounded-2xl border border-rose-200 bg-rose-50/80 p-6 text-center">
            <p className="text-sm font-bold text-rose-700">{error}</p>
            <button
              type="button"
              onClick={() => void loadHistory()}
              className="mt-3 inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-xl border border-rose-200 bg-white px-3.5 text-xs font-bold text-rose-700 hover:bg-rose-50"
            >
              <LuRefreshCw className="size-3.5" aria-hidden /> Thử tải lại
            </button>
          </div>
        ) : items.length === 0 ? (
          <ProfileEmptyBlock
            icon={LuBotMessageSquare}
            tone="teal"
            title="Chưa có cuộc trò chuyện AI nào"
            description="Các phiên hỏi đáp tuyển sinh & định hướng ngành học của bạn với Trợ lý AI Trovio sẽ tự động hiển thị tại đây để xem lại hoặc tiếp tục."
            actions={
              <Link
                href="/tro-ly"
                className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-[#061B42] px-4 text-xs font-bold text-white shadow-xs transition-colors hover:bg-[#0A3D82]"
              >
                <LuMessageSquare className="size-3.5 text-[#FFE600]" aria-hidden />
                <span>Bắt đầu trò chuyện</span>
              </Link>
            }
          />
        ) : (
          <div className="mt-5 space-y-3">
            {items.map((conv) => {
              const open = expandedId === conv.id;
              const editing = editingId === conv.id;
              return (
                <article
                  key={conv.id}
                  className="group overflow-hidden rounded-2xl border border-[#DCEAEB] bg-white transition-all hover:border-[#9AD3CE] hover:shadow-xs"
                >
                  <div className="flex flex-wrap items-center justify-between gap-3.5 p-4">
                    <div className="flex min-w-0 flex-1 items-center gap-3.5">
                      <IconMedallion icon={LuBotMessageSquare} tone="teal" size="md" />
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
                              className="h-9 min-w-[200px] flex-1 rounded-xl border border-[#1280DC] bg-white px-3 text-sm font-semibold text-slate-900 focus:outline-none focus:ring-4 focus:ring-[#1D9BF0]/15"
                            />
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => void handleRename(conv.id)}
                              className="inline-flex h-9 cursor-pointer items-center gap-1 rounded-xl bg-[#061B42] px-3 text-xs font-bold text-white hover:bg-[#0A3D82]"
                            >
                              <LuCheck className="size-3.5 text-[#FFE600]" aria-hidden /> Lưu
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingId(null)}
                              className="inline-flex size-9 cursor-pointer items-center justify-center rounded-xl border border-[#CFE0F5] bg-white text-slate-500 hover:bg-[#F3F8FF]"
                              aria-label="Huỷ đổi tên"
                            >
                              <LuX className="size-4" aria-hidden />
                            </button>
                          </div>
                        ) : (
                          <h3 className="truncate text-sm font-extrabold text-[#061B42]">{conv.title}</h3>
                        )}
                        <p className="mt-0.5 text-xs text-[#526E70]">
                          Cập nhật {new Date(conv.updatedAt).toLocaleString("vi-VN")} ·{" "}
                          {Math.max(1, Math.ceil(conv.messages.length / 2))} lượt hỏi đáp
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setExpandedId(open ? null : conv.id)}
                        className="inline-flex h-9 cursor-pointer items-center rounded-xl border border-[#CFE0F5] bg-white px-3 text-xs font-bold text-[#355658] transition-colors hover:border-[#0A3D82] hover:bg-[#F3F8FF] hover:text-[#061B42]"
                      >
                        {open ? "Ẩn nội dung" : "Xem lại"}
                      </button>
                      <Link
                        href={`/tro-ly?c=${encodeURIComponent(conv.id)}`}
                        className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-[#061B42] px-3 text-xs font-bold text-white transition-colors hover:bg-[#0A3D82]"
                      >
                        <span>Tiếp tục</span>
                        <LuExternalLink className="size-3.5 text-[#FFE600]" aria-hidden />
                      </Link>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingId(conv.id);
                          setDraftTitle(conv.title);
                        }}
                        className="inline-flex size-9 cursor-pointer items-center justify-center rounded-xl border border-[#CFE0F5] bg-white text-[#355658] transition-colors hover:border-[#0A3D82] hover:bg-[#F3F8FF] hover:text-[#061B42]"
                        title="Đổi tên hội thoại"
                        aria-label="Đổi tên hội thoại"
                      >
                        <LuPencil className="size-3.5" aria-hidden />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(conv)}
                        className="inline-flex size-9 cursor-pointer items-center justify-center rounded-xl border border-[#CFE0F5] bg-white text-slate-500 transition-colors hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600"
                        title="Xoá hội thoại"
                        aria-label="Xoá hội thoại"
                      >
                        <LuTrash2 className="size-3.5" aria-hidden />
                      </button>
                    </div>
                  </div>

                  {open && (
                    <div className="max-h-72 space-y-2.5 overflow-y-auto border-t border-[#E5EFFC] bg-[#F3F8FF] p-4">
                      {conv.messages.map((m) => (
                        <div
                          key={m.id}
                          className={
                            m.role === "user"
                              ? "ml-auto max-w-[85%] rounded-2xl rounded-tr-sm bg-[#061B42] px-3.5 py-2.5 text-xs leading-relaxed text-white shadow-2xs"
                              : "mr-auto max-w-[90%] rounded-2xl rounded-tl-sm border border-[#CFE0F5] bg-white px-3.5 py-2.5 text-xs leading-relaxed text-slate-700 shadow-2xs"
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
      </ProfileCard>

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
