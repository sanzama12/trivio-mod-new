
"use client";

import { useEffect, useId, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { LuBot, PhSparkleFill } from "@/components/ui/icons";
import { MAX_QUESTION } from "@/domain/chat";
import { useCompareBarVisible } from "@/classic/components/program/program-actions";
import { cn } from "@/lib/cn";
import { ChatWorkspace } from "./chat-workspace";

const HIDDEN_ON: string[] = ["/trac-nghiem/lam-bai", "/tro-ly"];
/** Sự kiện để nơi khác mở khung chat, VD: window.dispatchEvent(new CustomEvent("trovio:open-chat", { detail: "Câu hỏi" })). */
export const OPEN_CHAT_EVENT = "trovio:open-chat";

export function ChatWidget() {
  const pathname = usePathname();
  const compareVisible = useCompareBarVisible();
  const [open, setOpen] = useState(false);
  const [initialPrompt, setInitialPrompt] = useState<string | null>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const returnFocus = useRef(false);
  const panelId = useId();

  useEffect(() => {
    if (!open && returnFocus.current) {
      returnFocus.current = false;
      buttonRef.current?.focus();
    }
  }, [open]);

  useEffect(() => {
    const onOpen = (e: Event) => {
      setOpen(true);
      const q = (e as CustomEvent<unknown>).detail;
      if (typeof q === "string" && q.trim()) {
        setInitialPrompt(q.slice(0, MAX_QUESTION));
      }
    };
    window.addEventListener(OPEN_CHAT_EVENT, onOpen);
    return () => window.removeEventListener(OPEN_CHAT_EVENT, onOpen);
  }, []);

  if (HIDDEN_ON.some((p) => pathname.startsWith(p))) return null;

  const close = () => {
    returnFocus.current = true;
    setOpen(false);
  };

  return (
    <div data-print-hide>
      {!open && (
        <button
          ref={buttonRef}
          type="button"
          data-tour="chat"
          onClick={() => setOpen(true)}
          aria-expanded={false}
          aria-controls={panelId}
          className={cn(
            "group fixed right-4 z-30 inline-flex h-12 cursor-pointer items-center gap-2.5 rounded-full border-2 border-[#96D962] bg-gradient-to-r from-[#073A3B] via-[#0B4A4B] to-[#0F4F50] pr-4.5 pl-1.5 text-sm font-bold text-white shadow-[0_12px_30px_rgba(7,58,59,0.42)] backdrop-blur-md transition-all duration-200 hover:-translate-y-0.5 hover:border-[#57D061] hover:shadow-[0_16px_36px_rgba(7,58,59,0.5)] md:right-6",
            compareVisible ? "bottom-24" : "bottom-4 md:bottom-6",
          )}
          title="Mở trợ lý AI"
        >
          <span
            aria-hidden="true"
            className="relative flex size-8.5 items-center justify-center rounded-full border border-[#B8F291]/80 bg-gradient-to-br from-[#96D962] via-[#57D061] to-[#2B8A3E] text-[#05292A] shadow-[inset_0_1px_0_rgba(255,255,255,0.85),0_0_14px_rgba(87,208,97,0.45)] transition-transform duration-200 group-hover:scale-105"
          >
            <LuBot className="size-4.5" aria-hidden />
            <PhSparkleFill className="absolute -top-0.5 -right-0.5 size-3 text-[#FFF4B8] drop-shadow-[0_1px_2px_rgba(7,58,59,0.7)]" aria-hidden />
          </span>
          <span>Hỏi trợ lý AI</span>
        </button>
      )}

      {open && (
        <section
          id={panelId}
          role="dialog"
          aria-modal="false"
          aria-label="Trợ lý TriOVO GPT"
          onKeyDown={(e) => e.key === "Escape" && close()}
          className={cn(
            "fixed inset-x-0 z-[95] flex flex-col overflow-hidden overscroll-contain rounded-t-2xl border border-white/15 bg-slate-950 shadow-[0_24px_70px_rgba(2,6,23,0.65)] sm:inset-x-auto sm:right-4 sm:w-[min(440px,calc(100vw-2rem))] sm:rounded-2xl md:right-6",
            compareVisible
              ? "bottom-24 h-[min(640px,calc(100dvh-7rem))]"
              : "bottom-0 h-[min(640px,calc(100dvh-1rem))] sm:bottom-4 sm:h-[min(640px,calc(100dvh-2rem))] md:bottom-6",
          )}
        >
          <ChatWorkspace
            variant="widget"
            active={open}
            initialPrompt={initialPrompt}
            onConsumeInitialPrompt={() => setInitialPrompt(null)}
            onClose={close}
          />
        </section>
      )}
    </div>
  );
}
