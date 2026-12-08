"use client";

import Link from "next/link";
import { useEffect, useId, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import {
  LuArrowDown,
  LuArrowUp,
  LuHistory,
  LuImagePlus,
  LuMaximize2,
  LuMessageSquare,
  LuPanelLeftClose,
  LuPanelLeftOpen,
  LuSparkles,
  LuSquarePen,
  LuTrash2,
  LuX,
} from "@/components/ui/icons";
import { MAX_QUESTION } from "@/domain/chat";
import { cn } from "@/lib/cn";
import { ChatMessageItem, ChatThinkingIndicator } from "./chat-message";
import { CHAT_STARTERS, useChatSession } from "@/components/chat/use-chat-session";

interface ChatWorkspaceProps {
  variant: "widget" | "page";
  active?: boolean;
  initialPrompt?: string | null;
  initialConversationId?: string;
  onConsumeInitialPrompt?: () => void;
  onClose?: () => void;
}

export function ChatWorkspace({
  variant,
  active = true,
  initialPrompt,
  initialConversationId,
  onConsumeInitialPrompt,
  onClose,
}: ChatWorkspaceProps) {
  const session = useChatSession(active);
  const [sidebarOpen, setSidebarOpen] = useState(variant === "page");
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [showScrollDown, setShowScrollDown] = useState(false);
  const listRef = useRef<HTMLDivElement>(null);
  const openedInitialRef = useRef<string | null>(null);
  const panelId = useId();
  const titleId = useId();

  const isPage = variant === "page";
  const showHistoryPanel = isPage ? sidebarOpen : drawerOpen;

  useEffect(() => {
    if (isPage) {
      void session.loadHistory();
    }
  }, [isPage, session.loadHistory]);

  useEffect(() => {
    if (!initialConversationId || openedInitialRef.current === initialConversationId) return;
    const match = session.history.find((item) => item.id === initialConversationId);
    if (!match) return;
    openedInitialRef.current = initialConversationId;
    session.selectHistory(match);
  }, [initialConversationId, session.history, session.selectHistory]);

  const setSessionInput = session.setInput;
  const sessionInputRef = session.inputRef;
  useEffect(() => {
    if (!initialPrompt) return;
    setSessionInput(initialPrompt.slice(0, MAX_QUESTION));
    onConsumeInitialPrompt?.();
    window.setTimeout(() => sessionInputRef.current?.focus(), 40);
  }, [initialPrompt, onConsumeInitialPrompt, setSessionInput, sessionInputRef]);

  useEffect(() => {
    if (active) {
      session.inputRef.current?.focus();
    }
  }, [active, session.inputRef]);

  useEffect(() => {
    const el = listRef.current;
    if (!el) return;
    el.scrollTop = el.scrollHeight;
    setShowScrollDown(false);
  }, [session.messages, session.busy, active]);

  const handleListScroll = () => {
    const el = listRef.current;
    if (!el) return;
    const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    setShowScrollDown(distanceFromBottom > 120);
  };

  const scrollToBottom = () => {
    const el = listRef.current;
    if (!el) return;
    el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
    setShowScrollDown(false);
  };

  const toggleHistory = () => {
    if (isPage) {
      const next = !sidebarOpen;
      setSidebarOpen(next);
      if (next) void session.loadHistory();
      return;
    }
    const next = !drawerOpen;
    setDrawerOpen(next);
    if (next) void session.loadHistory();
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    void session.send(session.input);
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      void session.send(session.input);
    }
  };

  const handleTextareaChange = (value: string) => {
    session.setInput(value);
    const el = session.inputRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, isPage ? 144 : 112)}px`;
  };

  const isLimitReached = session.quota?.[session.pendingImage ? "image" : "text"].remaining === 0;
  const canSend =
    !session.busy &&
    !session.preparingImage &&
    (session.input.trim().length >= 1 || Boolean(session.pendingImage)) &&
    !isLimitReached;

  return (
    <div
      className={cn(
        "relative flex min-h-0 overflow-hidden overscroll-contain bg-slate-950 text-slate-100",
        isPage ? "h-[calc(100dvh-4.25rem)] min-h-[540px] w-full" : "h-full flex-1 w-full flex-col",
      )}
    >
      {/* Crisp pixel-art night campus background */}
      <div
        aria-hidden="true"
        className="pixel-art-bg pointer-events-none absolute inset-0 bg-cover bg-center bg-no-repeat"
        style={{ backgroundImage: "url('/images/chat/pixel-chat-bg.webp')" }}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-gradient-to-b from-slate-950/75 via-slate-950/60 to-slate-950/85"
      />

      {/* Full-page ChatGPT left history sidebar */}
      {isPage && sidebarOpen && (
        <aside className="relative z-20 hidden w-64 shrink-0 flex-col border-r border-white/10 bg-slate-950/85 backdrop-blur-xl md:flex">
          <div className="flex items-center justify-between gap-2 border-b border-white/10 px-3 py-3">
            <button
              type="button"
              onClick={() => {
                session.reset();
              }}
              className="flex flex-1 items-center gap-2 rounded-xl border border-white/10 bg-white/[0.06] px-3 py-2 text-xs font-semibold text-white transition-colors hover:bg-white/15"
            >
              <LuSquarePen className="size-3.5 text-[#57D061]" aria-hidden />
              Cuộc trò chuyện mới
            </button>
            <button
              type="button"
              onClick={() => setSidebarOpen(false)}
              className="inline-flex size-8 items-center justify-center rounded-lg text-slate-400 hover:bg-white/10 hover:text-white"
              aria-label="Thu gọn thanh lịch sử"
              title="Thu gọn"
            >
              <LuPanelLeftClose className="size-4" />
            </button>
          </div>

          <div className="chat-scrollbar min-h-0 flex-1 overflow-y-auto px-2 py-3">
            <p className="px-2 pb-2 text-[10px] font-bold tracking-wider text-slate-400 uppercase">
              Lịch sử gần đây
            </p>
            {session.historyLoading ? (
              <div className="space-y-2 px-2">
                <div className="h-8 animate-pulse rounded-lg bg-white/5" />
                <div className="h-8 animate-pulse rounded-lg bg-white/5" />
              </div>
            ) : session.history.length > 0 ? (
              <ul className="space-y-1">
                {session.history.map((conv) => (
                  <li key={conv.id} className="group flex items-center gap-1 rounded-lg hover:bg-white/[0.08]">
                    <button
                      type="button"
                      onClick={() => session.selectHistory(conv)}
                      className={cn(
                        "flex min-w-0 flex-1 items-center gap-2 px-2.5 py-2 text-left text-xs transition-colors",
                        session.conversationId === conv.id ? "font-semibold text-[#96D962]" : "text-slate-300",
                      )}
                    >
                      <LuMessageSquare className="size-3.5 shrink-0 text-slate-500" aria-hidden />
                      <span className="truncate">{conv.title}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => void session.deleteHistory(conv.id)}
                      className="mr-1 inline-flex size-7 shrink-0 items-center justify-center rounded-md text-slate-500 opacity-0 transition-opacity group-hover:opacity-100 hover:bg-rose-500/20 hover:text-rose-300"
                      aria-label={`Xóa hội thoại ${conv.title}`}
                    >
                      <LuTrash2 className="size-3.5" />
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="px-2 text-xs text-slate-500">Chưa có cuộc trò chuyện nào.</p>
            )}
          </div>
        </aside>
      )}

      {/* Main ChatGPT workspace — min-h-0 bắt buộc để flex-col kích hoạt vùng cuộn nội bộ thay vì tràn khung */}
      <div className="relative z-10 flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
        {/* Top sleek ChatGPT bar */}
        <header className="flex shrink-0 items-center justify-between gap-2 border-b border-white/10 bg-slate-950/60 px-3.5 py-2.5 backdrop-blur-md">
          <div className="flex min-w-0 items-center gap-2">
            {isPage && !sidebarOpen && (
              <button
                type="button"
                onClick={() => setSidebarOpen(true)}
                className="hidden size-8 items-center justify-center rounded-lg text-slate-300 hover:bg-white/10 md:inline-flex"
                aria-label="Mở thanh lịch sử"
                title="Mở lịch sử"
              >
                <LuPanelLeftOpen className="size-4" />
              </button>
            )}
            <span className="flex size-7 shrink-0 items-center justify-center rounded-full border border-[#57D061]/45 bg-[#57D061]/15 text-[#96D962]">
              <LuSparkles className="size-3.5" aria-hidden />
            </span>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <h2 id={titleId} className="truncate text-sm font-bold text-white">
                  TriOVO GPT
                </h2>
                <span className="rounded-full border border-white/15 bg-white/[0.08] px-2 py-0.5 font-mono text-[10px] font-medium text-[#96D962]">
                  AI
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={toggleHistory}
              aria-pressed={showHistoryPanel}
              className={cn(
                "inline-flex size-8 items-center justify-center rounded-lg text-slate-300 transition-colors hover:bg-white/10 hover:text-white",
                isPage && "md:hidden",
                showHistoryPanel && "bg-white/15 text-[#96D962]",
              )}
              aria-label="Lịch sử trò chuyện"
              title="Lịch sử"
            >
              <LuHistory className="size-4" />
            </button>

            <button
              type="button"
              onClick={() => {
                session.reset();
                if (!isPage) setDrawerOpen(false);
              }}
              className="inline-flex size-8 items-center justify-center rounded-lg text-slate-300 transition-colors hover:bg-white/10 hover:text-white"
              aria-label="Cuộc trò chuyện mới"
              title="Chat mới"
            >
              <LuSquarePen className="size-4" />
            </button>

            {!isPage && (
              <Link
                href="/tro-ly"
                onClick={onClose}
                className="inline-flex size-8 items-center justify-center rounded-lg text-slate-300 transition-colors hover:bg-white/10 hover:text-white"
                aria-label="Mở trang chat toàn màn hình"
                title="Mở toàn màn hình"
              >
                <LuMaximize2 className="size-4" />
              </Link>
            )}

            {!isPage && onClose && (
              <button
                type="button"
                onClick={onClose}
                className="inline-flex size-8 items-center justify-center rounded-lg text-slate-300 transition-colors hover:bg-white/10 hover:text-white"
                aria-label="Đóng trợ lý"
                title="Đóng"
              >
                <LuX className="size-4" />
              </button>
            )}
          </div>
        </header>

        {/* Scrollable message canvas */}
        <div
          ref={listRef}
          onScroll={handleListScroll}
          onWheel={(e) => e.stopPropagation()}
          onTouchMove={(e) => e.stopPropagation()}
          className="chat-scrollbar min-h-0 flex-1 overflow-y-scroll overscroll-contain px-3.5 py-4 sm:px-5"
          role="log"
          aria-live="polite"
          aria-relevant="additions"
          aria-busy={session.busy}
        >
          <div className={cn("mx-auto flex min-h-full flex-col", isPage ? "max-w-3xl" : "max-w-full")}>
            {!isPage && drawerOpen ? (
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-bold text-white">Lịch sử trò chuyện</h3>
                    <p className="text-[11px] text-slate-400">
                      {session.user ? "Đồng bộ theo tài khoản" : "Lưu trên trình duyệt này"}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      session.reset();
                      setDrawerOpen(false);
                    }}
                    className="rounded-lg border border-white/15 bg-white/10 px-2.5 py-1 text-xs font-semibold text-white hover:bg-white/20"
                  >
                    + Chat mới
                  </button>
                </div>
                {session.historyLoading ? (
                  <p className="py-8 text-center text-xs text-slate-400">Đang tải lịch sử…</p>
                ) : session.history.length ? (
                  <ul className="space-y-1.5">
                    {session.history.map((conversation) => (
                      <li
                        key={conversation.id}
                        className="flex items-center gap-1.5 rounded-xl border border-white/10 bg-slate-900/75 p-1.5 backdrop-blur-md"
                      >
                        <button
                          type="button"
                          onClick={() => {
                            session.selectHistory(conversation);
                            setDrawerOpen(false);
                          }}
                          className="min-w-0 flex-1 rounded-lg px-2 py-1 text-left hover:bg-white/10"
                        >
                          <span className="block truncate text-xs font-semibold text-slate-100">
                            {conversation.title}
                          </span>
                          <span className="text-[10.5px] text-slate-400">
                            {new Date(conversation.updatedAt).toLocaleString("vi-VN")} · {Math.ceil(conversation.messages.length / 2)} lượt
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={() => void session.deleteHistory(conversation.id)}
                          className="inline-flex size-8 shrink-0 items-center justify-center rounded-lg text-rose-300 hover:bg-rose-500/20"
                          aria-label={`Xóa hội thoại ${conversation.title}`}
                        >
                          <LuTrash2 className="size-3.5" />
                        </button>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <div className="rounded-2xl border border-dashed border-white/15 bg-slate-900/40 p-6 text-center">
                    <LuHistory className="mx-auto size-6 text-slate-400" />
                    <p className="mt-2 text-xs font-medium text-slate-300">Chưa có lịch sử trò chuyện</p>
                  </div>
                )}
              </div>
            ) : isPage && drawerOpen ? (
              <div className="space-y-2 md:hidden">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-200">Lịch sử</span>
                  <button
                    type="button"
                    onClick={() => setDrawerOpen(false)}
                    className="text-xs text-[#96D962]"
                  >
                    Đóng
                  </button>
                </div>
                {session.history.map((conv) => (
                  <button
                    key={conv.id}
                    type="button"
                    onClick={() => {
                      session.selectHistory(conv);
                      setDrawerOpen(false);
                    }}
                    className="block w-full truncate rounded-lg border border-white/10 bg-slate-900/75 px-3 py-2 text-left text-xs text-slate-200"
                  >
                    {conv.title}
                  </button>
                ))}
              </div>
            ) : (
              <>
                {session.messages.length === 0 ? (
                  <div className="my-auto flex flex-col items-center justify-center py-6 text-center">
                    <span className="flex size-11 items-center justify-center rounded-2xl border border-[#57D061]/45 bg-[#073A3B]/85 text-[#96D962] shadow-lg backdrop-blur-md">
                      <LuSparkles className="size-5" aria-hidden />
                    </span>
                    <h3 className={cn("mt-3.5 font-bold tracking-tight text-white", isPage ? "text-2xl" : "text-lg")}>
                      Tôi có thể giúp gì cho bạn?
                    </h3>
                    <p className="mt-1 max-w-md text-xs text-slate-300">
                      Hỏi nhanh dữ liệu ngành, trường, điểm chuẩn TriOVO hoặc mọi kiến thức rộng bên ngoài.
                    </p>
                    <div className={cn("mt-4 grid w-full gap-2", isPage ? "max-w-xl sm:grid-cols-2" : "grid-cols-1")}>
                      {CHAT_STARTERS.map((starter) => (
                        <button
                          key={starter}
                          type="button"
                          disabled={session.busy || session.quota?.text.remaining === 0}
                          onClick={() => void session.send(starter)}
                          className="rounded-xl border border-white/12 bg-slate-900/65 px-3.5 py-2.5 text-left text-xs font-medium text-slate-200 backdrop-blur-md transition-all hover:border-[#57D061]/60 hover:bg-[#073A3B]/80 hover:text-white disabled:opacity-50"
                        >
                          {starter}
                        </button>
                      ))}
                    </div>
                  </div>
                ) : (
                  <div className="space-y-4 pb-2">
                    {session.messages.map((message, idx) => (
                      <ChatMessageItem
                        key={message.id}
                        message={message}
                        onFeedback={session.feedback}
                        onPick={(q) => void session.send(q)}
                        busy={session.busy}
                        showSuggestions={idx === session.messages.length - 1}
                      />
                    ))}
                    {session.busy && <ChatThinkingIndicator />}
                  </div>
                )}
              </>
            )}
          </div>
        </div>

        {/* Nút cuộn nhanh xuống cuối hội thoại */}
        {showScrollDown && !drawerOpen && (
          <div className="pointer-events-none relative z-20 -mt-10 mb-1 flex justify-center">
            <button
              type="button"
              onClick={scrollToBottom}
              className="pointer-events-auto inline-flex items-center gap-1.5 rounded-full border border-[#57D061]/50 bg-slate-900/95 px-3 py-1 text-xs font-semibold text-[#96D962] shadow-lg backdrop-blur-md transition-all hover:border-[#96D962] hover:bg-[#073A3B]"
              aria-label="Cuộn xuống tin nhắn mới nhất"
            >
              <LuArrowDown className="size-3.5" aria-hidden />
              <span>Xuống cuối</span>
            </button>
          </div>
        )}

        {/* ChatGPT-style floating rounded composer */}
        {!drawerOpen && (
          <form
            onSubmit={handleSubmit}
            className="shrink-0 px-3 pt-1 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:px-5"
          >
            <div className={cn("mx-auto", isPage ? "max-w-3xl" : "max-w-full")}>
              {session.pendingImage && (
                <div className="mb-2 flex items-center gap-2 rounded-xl border border-white/15 bg-slate-900/85 px-2.5 py-1.5 backdrop-blur-md">
                  <img
                    src={session.pendingImage.preview}
                    alt="Ảnh chuẩn bị gửi"
                    className="size-10 rounded-lg border border-white/15 object-cover"
                  />
                  <span className="min-w-0 flex-1 truncate text-xs text-slate-200">
                    Ảnh đính kèm sẵn sàng gửi
                  </span>
                  <button
                    type="button"
                    onClick={() => session.setPendingImage(null)}
                    className="flex size-7 items-center justify-center rounded-lg text-slate-400 hover:bg-white/10 hover:text-white"
                    aria-label="Bỏ ảnh"
                  >
                    <LuX className="size-3.5" />
                  </button>
                </div>
              )}

              {session.uploadError && (
                <p role="alert" className="mb-1.5 text-xs text-rose-300">
                  {session.uploadError}
                </p>
              )}

              <input
                ref={session.fileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="sr-only"
                aria-label="Chọn ảnh để hỏi trợ lý"
                onChange={(event) => void session.chooseImage(event.target.files?.[0])}
              />
              <label htmlFor={`${panelId}-input`} className="sr-only">
                Câu hỏi của bạn
              </label>

              <div className="flex items-end gap-2 rounded-[22px] border border-white/15 bg-slate-900/85 px-2.5 py-2 shadow-[0_12px_36px_rgba(2,6,23,0.65)] backdrop-blur-xl focus-within:border-[#57D061]/65">
                <button
                  type="button"
                  onClick={() => session.fileInputRef.current?.click()}
                  disabled={session.busy || session.preparingImage || session.quota?.image.remaining === 0}
                  className="inline-flex size-8 shrink-0 items-center justify-center rounded-full text-slate-300 transition-colors hover:bg-white/10 hover:text-white disabled:opacity-40"
                  aria-label="Đính kèm ảnh"
                  title="Đính kèm ảnh"
                >
                  <LuImagePlus className="size-4" />
                </button>

                <textarea
                  ref={session.inputRef}
                  id={`${panelId}-input`}
                  rows={1}
                  value={session.input}
                  maxLength={MAX_QUESTION}
                  onChange={(e) => handleTextareaChange(e.target.value)}
                  onKeyDown={handleKeyDown}
                  placeholder={session.pendingImage ? "Hỏi về ảnh…" : "Nhắn tin cho TriOVO GPT…"}
                  className="max-h-32 min-h-[24px] flex-1 resize-none bg-transparent py-1 text-sm leading-6 text-white outline-none placeholder:text-slate-400"
                />

                <button
                  type="submit"
                  disabled={!canSend}
                  className="inline-flex size-8 shrink-0 items-center justify-center rounded-full bg-[#57D061] text-[#073A3B] transition-all hover:bg-[#96D962] disabled:cursor-not-allowed disabled:bg-white/20 disabled:text-slate-400"
                  aria-label="Gửi câu hỏi"
                  title="Gửi"
                >
                  <LuArrowUp className="size-4" strokeWidth={2.5} />
                </button>
              </div>

              <div className="mt-1.5 flex items-center justify-between px-2 text-[10.5px] text-slate-400" aria-live="polite">
                <span className="truncate">
                  {session.quotaLoading
                    ? "Đang đồng bộ lượt hỏi…"
                    : isLimitReached
                      ? "Đã hết lượt hỏi hôm nay (cấp lại lúc 00:00)"
                      : session.quota
                        ? session.quota.text.limit >= 999
                          ? "Chế độ Quản trị · Không giới hạn lượt hỏi"
                          : `Còn ${session.quota.text.remaining}/${session.quota.text.limit} câu hôm nay · ${session.quota.image.remaining}/${session.quota.image.limit} ảnh`
                        : "Trợ lý AI thông minh TriOVO"}
                </span>
                <span className="font-mono">
                  {session.preparingImage
                    ? "Đang nén ảnh…"
                    : session.input.length > 0
                      ? `${session.input.length}/${MAX_QUESTION}`
                      : "Enter để gửi"}
                </span>
              </div>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
