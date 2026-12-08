"use client";

import Link from "next/link";
import { useEffect, useId, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import {
  LuArrowDown,
  LuArrowRight,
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
import { CHAT_STARTERS, useChatSession } from "./use-chat-session";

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

  const activeQuotaBucket = session.quota?.[session.pendingImage ? "image" : "text"];
  const isLimitReached = activeQuotaBucket?.remaining === 0;
  const canSend =
    !session.busy &&
    !session.preparingImage &&
    (session.input.trim().length >= 1 || Boolean(session.pendingImage)) &&
    !isLimitReached;

  return (
    <div
      className={cn(
        "relative flex min-h-0 overflow-hidden overscroll-contain bg-[#F3F8FF] text-[#041E42]",
        isPage ? "h-[calc(100dvh-4.25rem)] min-h-[540px] w-full" : "h-full w-full flex-1 flex-col",
      )}
    >
      {/* Subtle ALTAVAL Swiss-Alpine Snow Wedge & Cable-Car Motif on Canvas */}
      <svg
        aria-hidden="true"
        viewBox="0 0 600 720"
        preserveAspectRatio="none"
        className="pointer-events-none absolute inset-0 z-0 h-full w-full"
      >
        <path d="M 430 0 L 600 0 L 600 220 Z" fill="#FFFFFF" />
        <path d="M 380 720 C 455 660 520 635 600 622 L 600 720 Z" fill="#E2EFFD" />
      </svg>

      {/* Full-page left history sidebar — ALTAVAL Crisp White & Navy */}
      {isPage && sidebarOpen && (
        <aside className="relative z-20 hidden w-68 shrink-0 flex-col border-r-2 border-[#041E42] bg-white md:flex">
          <div className="flex items-center justify-between gap-2 border-b-2 border-[#041E42]/12 px-3 py-3">
            <button
              type="button"
              onClick={() => {
                session.reset();
              }}
              className="flex flex-1 cursor-pointer items-center gap-2 rounded-xl border-2 border-[#041E42] bg-[#FFF000] px-3 py-2 font-display text-xs font-black tracking-wider text-[#041E42] uppercase shadow-[2px_2px_0_#041E42] transition-all hover:-translate-y-0.5 hover:bg-[#28A0FA] hover:text-white"
            >
              <LuSquarePen className="size-3.5" aria-hidden />
              Cuộc trò chuyện mới
            </button>
            <button
              type="button"
              onClick={() => setSidebarOpen(false)}
              className="inline-flex size-8.5 cursor-pointer items-center justify-center rounded-xl border-[1.5px] border-[#041E42]/25 bg-[#F3F8FF] text-[#041E42] transition-colors hover:border-[#041E42] hover:bg-[#FFF000]"
              aria-label="Thu gọn thanh lịch sử"
              title="Thu gọn"
            >
              <LuPanelLeftClose className="size-4" />
            </button>
          </div>

          <div className="chat-scrollbar min-h-0 flex-1 overflow-y-auto px-2.5 py-3">
            <p className="px-2 pb-2 font-display text-xs font-black tracking-wider text-[#354B6B] uppercase">
              Lịch sử gần đây
            </p>
            {session.historyLoading ? (
              <div className="space-y-2 px-2">
                <div className="h-8 animate-pulse rounded-lg bg-[#E8F4FF]" />
                <div className="h-8 animate-pulse rounded-lg bg-[#E8F4FF]" />
              </div>
            ) : session.history.length > 0 ? (
              <ul className="space-y-1.5">
                {session.history.map((conv) => {
                  const isCurrent = session.conversationId === conv.id;
                  return (
                    <li
                      key={conv.id}
                      className={cn(
                        "group flex items-center gap-1 rounded-xl border transition-colors",
                        isCurrent
                          ? "border-[#041E42] bg-[#E8F4FF] shadow-[2px_2px_0_#041E42]"
                          : "border-transparent hover:border-[#B8D4F5] hover:bg-[#F3F8FF]",
                      )}
                    >
                      <button
                        type="button"
                        onClick={() => session.selectHistory(conv)}
                        className={cn(
                          "flex min-w-0 flex-1 cursor-pointer items-center gap-2 px-2.5 py-2 text-left text-xs transition-colors",
                          isCurrent ? "font-extrabold text-[#041E42]" : "font-medium text-[#354B6B]",
                        )}
                      >
                        <LuMessageSquare
                          className={cn("size-3.5 shrink-0", isCurrent ? "text-[#1582E6]" : "text-slate-400")}
                          aria-hidden
                        />
                        <span className="truncate">{conv.title}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => void session.deleteHistory(conv.id)}
                        className="mr-1 inline-flex size-7 shrink-0 cursor-pointer items-center justify-center rounded-lg text-slate-400 opacity-0 transition-all group-hover:opacity-100 hover:bg-rose-50 hover:text-rose-600"
                        aria-label={`Xóa hội thoại ${conv.title}`}
                      >
                        <LuTrash2 className="size-3.5" />
                      </button>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p className="px-2 text-xs font-medium text-[#354B6B]">Chưa có cuộc trò chuyện nào.</p>
            )}
          </div>
        </aside>
      )}

      {/* Main Chat workspace */}
      <div className="relative z-10 flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
        {/* ALTAVAL Swiss-Alpine Poster Header Bar (#28A0FA Sky Blue + Diagonal #FFFFFF Snow Cutout) */}
        <header className="relative isolate flex shrink-0 items-center justify-between gap-2 overflow-hidden border-b-[2.5px] border-[#041E42] bg-[#28A0FA] px-3.5 py-2.5 text-white">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 right-0 -z-10 w-36 bg-white [clip-path:polygon(34%_0,100%_0,100%_100%,0%_100%)]"
          />

          <div className="flex min-w-0 items-center gap-2.5">
            {isPage && !sidebarOpen && (
              <button
                type="button"
                onClick={() => setSidebarOpen(true)}
                className="hidden size-8 cursor-pointer items-center justify-center rounded-lg border-[1.5px] border-[#041E42] bg-white text-[#041E42] shadow-[2px_2px_0_#041E42] transition-colors hover:bg-[#FFF000] md:inline-flex"
                aria-label="Mở thanh lịch sử"
                title="Mở lịch sử"
              >
                <LuPanelLeftOpen className="size-4" />
              </button>
            )}
            <span className="flex size-8.5 shrink-0 items-center justify-center rounded-xl border-2 border-[#041E42] bg-[#FFF000] text-[#041E42] shadow-[2px_2px_0_#041E42]">
              <LuSparkles className="size-4" aria-hidden />
            </span>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <h2
                  id={titleId}
                  className="truncate font-display text-lg leading-none font-black tracking-wide text-white uppercase"
                >
                  TriOVO GPT
                </h2>
                <span className="rounded-full border-[1.5px] border-[#041E42] bg-[#FFF000] px-2 py-0.5 font-display text-[10.5px] leading-none font-black tracking-wider text-[#041E42] uppercase">
                  AI 24/7
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={toggleHistory}
              aria-pressed={showHistoryPanel}
              className={cn(
                "inline-flex size-8 cursor-pointer items-center justify-center rounded-lg border-[1.5px] border-[#041E42] shadow-[2px_2px_0_#041E42] transition-colors",
                isPage && "md:hidden",
                showHistoryPanel
                  ? "bg-[#041E42] text-[#FFF000]"
                  : "bg-white text-[#041E42] hover:bg-[#FFF000]",
              )}
              aria-label="Lịch sử trò chuyện"
              title="Lịch sử"
            >
              <LuHistory className="size-3.5" />
            </button>

            <button
              type="button"
              onClick={() => {
                session.reset();
                if (!isPage) setDrawerOpen(false);
              }}
              className="inline-flex size-8 cursor-pointer items-center justify-center rounded-lg border-[1.5px] border-[#041E42] bg-white text-[#041E42] shadow-[2px_2px_0_#041E42] transition-colors hover:bg-[#FFF000]"
              aria-label="Cuộc trò chuyện mới"
              title="Chat mới"
            >
              <LuSquarePen className="size-3.5" />
            </button>

            {!isPage && (
              <Link
                href="/tro-ly"
                onClick={onClose}
                className="inline-flex size-8 items-center justify-center rounded-lg border-[1.5px] border-[#041E42] bg-white text-[#041E42] shadow-[2px_2px_0_#041E42] transition-colors hover:bg-[#FFF000]"
                aria-label="Mở trang chat toàn màn hình"
                title="Mở toàn màn hình"
              >
                <LuMaximize2 className="size-3.5" />
              </Link>
            )}

            {!isPage && onClose && (
              <button
                type="button"
                onClick={onClose}
                className="inline-flex size-8 cursor-pointer items-center justify-center rounded-lg border-[1.5px] border-[#041E42] bg-[#FFF000] text-[#041E42] shadow-[2px_2px_0_#041E42] transition-colors hover:bg-[#041E42] hover:text-[#FFF000]"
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
                    <h3 className="font-display text-lg font-black tracking-wide text-[#041E42] uppercase">
                      Lịch sử trò chuyện
                    </h3>
                    <p className="text-[11.5px] font-medium text-[#354B6B]">
                      {session.user ? "Đồng bộ theo tài khoản" : "Lưu trên trình duyệt này"}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      session.reset();
                      setDrawerOpen(false);
                    }}
                    className="cursor-pointer rounded-xl border-2 border-[#041E42] bg-[#FFF000] px-3 py-1 font-display text-xs font-black tracking-wider text-[#041E42] uppercase shadow-[2px_2px_0_#041E42] hover:bg-[#28A0FA] hover:text-white"
                  >
                    + Chat mới
                  </button>
                </div>
                {session.historyLoading ? (
                  <p className="py-8 text-center text-xs font-semibold text-[#354B6B]">Đang tải lịch sử…</p>
                ) : session.history.length ? (
                  <ul className="space-y-2">
                    {session.history.map((conversation) => (
                      <li
                        key={conversation.id}
                        className="flex items-center gap-1.5 rounded-xl border-2 border-[#041E42] bg-white p-1.5 shadow-[3px_3px_0_#041E42]"
                      >
                        <button
                          type="button"
                          onClick={() => {
                            session.selectHistory(conversation);
                            setDrawerOpen(false);
                          }}
                          className="min-w-0 flex-1 cursor-pointer rounded-lg px-2 py-1 text-left hover:bg-[#F3F8FF]"
                        >
                          <span className="block truncate text-xs font-extrabold text-[#041E42]">
                            {conversation.title}
                          </span>
                          <span className="text-[10.5px] font-medium text-[#354B6B]">
                            {new Date(conversation.updatedAt).toLocaleString("vi-VN")} · {Math.ceil(conversation.messages.length / 2)} lượt
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={() => void session.deleteHistory(conversation.id)}
                          className="inline-flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-lg text-rose-600 hover:bg-rose-50"
                          aria-label={`Xóa hội thoại ${conversation.title}`}
                        >
                          <LuTrash2 className="size-3.5" />
                        </button>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <div className="rounded-2xl border-2 border-dashed border-[#041E42]/30 bg-white p-6 text-center">
                    <LuHistory className="mx-auto size-6 text-[#1582E6]" />
                    <p className="mt-2 text-xs font-bold text-[#041E42]">Chưa có lịch sử trò chuyện</p>
                  </div>
                )}
              </div>
            ) : isPage && drawerOpen ? (
              <div className="space-y-2 md:hidden">
                <div className="flex items-center justify-between">
                  <span className="font-display text-sm font-black text-[#041E42] uppercase">Lịch sử</span>
                  <button
                    type="button"
                    onClick={() => setDrawerOpen(false)}
                    className="font-display text-xs font-black text-[#1582E6] uppercase underline"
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
                    className="block w-full truncate rounded-xl border-2 border-[#041E42] bg-white px-3 py-2 text-left text-xs font-bold text-[#041E42] shadow-[2px_2px_0_#041E42]"
                  >
                    {conv.title}
                  </button>
                ))}
              </div>
            ) : (
              <>
                {session.messages.length === 0 ? (
                  <div className="my-auto flex flex-col items-center justify-center py-4 text-center">
                    <div className="relative flex size-13 items-center justify-center rounded-2xl border-2 border-[#041E42] bg-[#FFF000] text-[#041E42] shadow-[4px_4px_0_#041E42]">
                      <LuSparkles className="size-6" aria-hidden />
                    </div>
                    <span className="mt-3 inline-flex items-center rounded-full border-[1.5px] border-[#041E42] bg-white px-3 py-0.5 font-display text-[11px] font-black tracking-[0.12em] text-[#1582E6] uppercase">
                      Cố vấn tuyển sinh AI 24/7
                    </span>
                    <h3
                      className={cn(
                        "mt-2 font-display leading-[1.04] font-black tracking-[-0.02em] text-[#041E42] uppercase",
                        isPage ? "text-3xl sm:text-4xl" : "text-2xl",
                      )}
                    >
                      Tôi có thể giúp gì cho bạn?
                    </h3>
                    <p className="mt-1.5 max-w-md text-xs font-medium leading-relaxed text-[#354B6B] sm:text-[13px]">
                      Hỏi nhanh dữ liệu ngành, trường, điểm chuẩn, học phí trung bình Trovio hoặc mọi kiến thức rộng bên ngoài.
                    </p>
                    <div className={cn("mt-4 grid w-full gap-2.5", isPage ? "max-w-xl sm:grid-cols-2" : "grid-cols-1")}>
                      {CHAT_STARTERS.map((starter) => (
                        <button
                          key={starter}
                          type="button"
                          disabled={session.busy || session.quota?.text.remaining === 0}
                          onClick={() => void session.send(starter)}
                          className="group flex cursor-pointer items-center justify-between gap-2 rounded-xl border-2 border-[#041E42] bg-white px-3.5 py-2.5 text-left text-xs font-bold text-[#041E42] shadow-[3px_3px_0_#041E42] transition-all hover:-translate-y-0.5 hover:bg-[#FFF000] disabled:opacity-50"
                        >
                          <span>{starter}</span>
                          <LuArrowRight className="size-3.5 shrink-0 text-[#1582E6] transition-transform group-hover:translate-x-0.5 group-hover:text-[#041E42]" aria-hidden />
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
              className="pointer-events-auto inline-flex cursor-pointer items-center gap-1.5 rounded-full border-2 border-[#041E42] bg-[#FFF000] px-3.5 py-1 font-display text-xs font-black tracking-wider text-[#041E42] uppercase shadow-[3px_3px_0_#041E42] transition-all hover:bg-[#28A0FA] hover:text-white"
              aria-label="Cuộn xuống tin nhắn mới nhất"
            >
              <LuArrowDown className="size-3.5" aria-hidden />
              <span>Xuống cuối</span>
            </button>
          </div>
        )}

        {/* ALTAVAL Gondola-Framed Rounded Composer */}
        {!drawerOpen && (
          <form
            onSubmit={handleSubmit}
            className="shrink-0 border-t-2 border-[#041E42]/12 bg-white/85 px-3 pt-2.5 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur-xs sm:px-5"
          >
            <div className={cn("mx-auto", isPage ? "max-w-3xl" : "max-w-full")}>
              {session.pendingImage && (
                <div className="mb-2 flex items-center gap-2 rounded-xl border-2 border-[#041E42] bg-[#F3F8FF] px-2.5 py-1.5 shadow-[2px_2px_0_#041E42]">
                  <img
                    src={session.pendingImage.preview}
                    alt="Ảnh chuẩn bị gửi"
                    className="size-10 rounded-lg border border-[#041E42]/30 object-cover"
                  />
                  <span className="min-w-0 flex-1 truncate text-xs font-bold text-[#041E42]">
                    Ảnh đính kèm sẵn sàng gửi
                  </span>
                  <button
                    type="button"
                    onClick={() => session.setPendingImage(null)}
                    className="flex size-7 cursor-pointer items-center justify-center rounded-lg border border-[#041E42]/20 bg-white text-[#041E42] hover:bg-[#FFF000]"
                    aria-label="Bỏ ảnh"
                  >
                    <LuX className="size-3.5" />
                  </button>
                </div>
              )}

              {session.uploadError && (
                <p role="alert" className="mb-1.5 text-xs font-bold text-rose-600">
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

              <div className="flex items-end gap-2 rounded-[20px] border-2 border-[#041E42] bg-white px-2.5 py-2 shadow-[4px_4px_0_#041E42] transition-all focus-within:border-[#28A0FA]">
                <button
                  type="button"
                  onClick={() => session.fileInputRef.current?.click()}
                  disabled={session.busy || session.preparingImage || session.quota?.image.remaining === 0}
                  className="inline-flex size-8.5 shrink-0 cursor-pointer items-center justify-center rounded-xl border-[1.5px] border-[#041E42]/20 bg-[#F3F8FF] text-[#041E42] transition-colors hover:border-[#041E42] hover:bg-[#FFF000] disabled:opacity-40"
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
                  className="max-h-32 min-h-[26px] flex-1 resize-none bg-transparent py-1 text-sm font-semibold leading-6 text-[#041E42] outline-none placeholder:font-medium placeholder:text-slate-400"
                />

                <button
                  type="submit"
                  disabled={!canSend}
                  className="inline-flex size-8.5 shrink-0 cursor-pointer items-center justify-center rounded-xl border-2 border-[#041E42] bg-[#FFF000] text-[#041E42] shadow-[2px_2px_0_#041E42] transition-all hover:bg-[#28A0FA] hover:text-white disabled:cursor-not-allowed disabled:border-slate-200 disabled:bg-slate-100 disabled:text-slate-400 disabled:shadow-none"
                  aria-label="Gửi câu hỏi"
                  title="Gửi"
                >
                  <LuArrowUp className="size-4" strokeWidth={2.6} />
                </button>
              </div>

              <div className="mt-1.5 flex items-center justify-between px-1.5 text-[10.5px] font-semibold text-[#354B6B]" aria-live="polite">
                <span className="truncate">
                  {session.quotaLoading
                    ? "Đang đồng bộ lượt hỏi…"
                    : isLimitReached
                      ? "Đã hết lượt hỏi hôm nay (cấp lại lúc 00:00)"
                      : session.quota?.text && session.quota?.image
                        ? session.quota.text.limit >= 999
                          ? "Chế độ Quản trị · Không giới hạn lượt hỏi"
                          : `Còn ${session.quota.text.remaining}/${session.quota.text.limit} câu hôm nay · ${session.quota.image.remaining}/${session.quota.image.limit} ảnh`
                        : "Trợ lý AI thông minh TriOVO"}
                </span>
                <span className="font-mono text-[#041E42]/70">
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
