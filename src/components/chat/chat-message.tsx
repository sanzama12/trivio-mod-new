"use client";

import Link from "next/link";
import { useEffect, useState, type ReactNode } from "react";
import {
  LuArrowLeftRight,
  LuCheck,
  LuChevronRight,
  LuCopy,
  LuExternalLink,
  LuInfo,
  LuSparkles,
  LuThumbsDown,
  LuThumbsUp,
  LuTriangleAlert,
} from "@/components/ui/icons";
import { safeChatHref, type ChatAnswer } from "@/domain/chat";
import { cn } from "@/lib/cn";
import { SaveButton } from "@/components/program/program-actions";
import { MAX_COMPARE, useTrovio } from "@/stores/trovio-store";
import { useToast } from "@/components/ui/toast";
import type { ChatMsg } from "./use-chat-session";

const THINKING_PHRASES = [
  "Đang tìm kiếm dữ liệu…",
  "Đang đối chiếu nguồn…",
  "Đang tổng hợp câu trả lời…",
];

function renderFormattedLine(line: string) {
  const regex = /(\[([^\]]+)\]\(([^)]+)\)|\*\*([^*]+)\*\*|`([^`]+)`)/g;
  const parts: ReactNode[] = [];
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = regex.exec(line)) !== null) {
    if (match.index > lastIndex) {
      parts.push(line.slice(lastIndex, match.index));
    }
    if (match[2] && match[3]) {
      const label = match[2];
      const href = safeChatHref(match[3]);
      if (href) {
        const isExt = href.startsWith("http");
        parts.push(
          <Link
            key={match.index}
            href={href}
            target={isExt ? "_blank" : undefined}
            rel={isExt ? "noopener noreferrer" : undefined}
            className="inline-flex items-center gap-0.5 font-semibold text-[#96D962] underline decoration-[#57D061]/60 underline-offset-2 hover:text-[#C9F7CE]"
          >
            {label}
            {isExt && <LuExternalLink className="inline size-3" aria-hidden />}
          </Link>,
        );
      } else {
        parts.push(label);
      }
    } else if (match[4]) {
      parts.push(
        <strong key={match.index} className="font-semibold text-white">
          {match[4]}
        </strong>,
      );
    } else if (match[5]) {
      parts.push(
        <code key={match.index} className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-[12px] text-[#C9F7CE]">
          {match[5]}
        </code>,
      );
    }
    lastIndex = regex.lastIndex;
  }
  if (lastIndex < line.length) {
    parts.push(line.slice(lastIndex));
  }
  return parts.length ? parts : line;
}

function isTableSeparatorLine(line: string): boolean {
  const trimmed = line.trim();
  if (!trimmed.includes("|")) return false;
  const cells = trimmed
    .replace(/^\|/, "")
    .replace(/\|$/, "")
    .split("|")
    .map((c) => c.trim());
  return cells.length >= 2 && cells.every((c) => /^:?-{2,}:?$/.test(c));
}

function splitTableRow(line: string): string[] {
  return line
    .trim()
    .replace(/^\|/, "")
    .replace(/\|$/, "")
    .split("|")
    .map((c) => c.trim());
}

function FormattedChatText({ text }: { text: string }) {
  const blocks: ReactNode[] = [];
  const lines = text.split("\n");
  let i = 0;
  let keySeq = 0;

  while (i < lines.length) {
    const rawLine = lines[i];
    const trimmed = rawLine.trim();

    if (!trimmed) {
      blocks.push(<div key={`sp-${keySeq++}`} className="h-1" />);
      i++;
      continue;
    }

    // 1. Khối code Markdown ```lang ... ```
    if (trimmed.startsWith("```")) {
      const lang = trimmed.slice(3).trim();
      const codeLines: string[] = [];
      i++;
      while (i < lines.length && !lines[i].trim().startsWith("```")) {
        codeLines.push(lines[i]);
        i++;
      }
      if (i < lines.length) i++;
      blocks.push(
        <div
          key={`code-${keySeq++}`}
          className="my-2 overflow-hidden rounded-xl border border-white/15 bg-slate-950/90 text-[12.5px]"
        >
          {lang && (
            <div className="border-b border-white/10 bg-white/[0.04] px-3 py-1 font-mono text-[11px] tracking-wide text-[#96D962] uppercase">
              {lang}
            </div>
          )}
          <pre className="overflow-x-auto p-3 font-mono leading-relaxed text-slate-100">
            <code>{codeLines.join("\n")}</code>
          </pre>
        </div>,
      );
      continue;
    }

    // 2. Bảng so sánh Markdown | Cột A | Cột B |
    if (trimmed.includes("|") && i + 1 < lines.length && isTableSeparatorLine(lines[i + 1])) {
      const headers = splitTableRow(rawLine);
      i += 2;
      const rows: string[][] = [];
      while (i < lines.length && lines[i].trim().includes("|") && !lines[i].trim().startsWith("```")) {
        if (!isTableSeparatorLine(lines[i])) {
          rows.push(splitTableRow(lines[i]));
        }
        i++;
      }
      blocks.push(
        <div
          key={`tbl-${keySeq++}`}
          className="my-2 overflow-x-auto rounded-xl border border-white/12 bg-slate-950/70"
        >
          <table className="w-full min-w-[260px] border-collapse text-left text-[12.5px]">
            <thead>
              <tr className="border-b border-white/12 bg-white/[0.06] text-white">
                {headers.map((h, hIdx) => (
                  <th key={hIdx} className="px-2.5 py-2 font-semibold">
                    {renderFormattedLine(h)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-white/10 text-slate-200">
              {rows.map((r, rIdx) => (
                <tr key={rIdx} className="hover:bg-white/[0.03]">
                  {headers.map((_, cIdx) => (
                    <td key={cIdx} className="px-2.5 py-1.5 align-top leading-snug">
                      {renderFormattedLine(r[cIdx] ?? "")}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>,
      );
      continue;
    }

    // 3. Tiêu đề Markdown (##, ###, ####)
    const headingMatch = /^(#{1,4})\s+(.+)$/.exec(trimmed);
    if (headingMatch) {
      blocks.push(
        <h4
          key={`hd-${keySeq++}`}
          className="pt-1.5 text-[14px] font-bold tracking-tight text-[#C9F7CE]"
        >
          {renderFormattedLine(headingMatch[2])}
        </h4>,
      );
      i++;
      continue;
    }

    // 4. Danh sách gạch đầu dòng (- , * , • )
    if (/^(?:[-*•])\s+/.test(trimmed)) {
      const items: string[] = [];
      while (i < lines.length && /^(?:[-*•])\s+/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^(?:[-*•])\s+/, ""));
        i++;
      }
      blocks.push(
        <ul key={`ul-${keySeq++}`} className="space-y-1 pl-1">
          {items.map((it, idx) => (
            <li key={idx} className="flex items-start gap-2">
              <span className="mt-2 size-1.5 shrink-0 rounded-full bg-[#96D962]" aria-hidden />
              <span className="min-w-0 flex-1">{renderFormattedLine(it)}</span>
            </li>
          ))}
        </ul>,
      );
      continue;
    }

    // 5. Danh sách đánh số theo trình tự (1. , 2. )
    if (/^\d+[.)]\s+/.test(trimmed)) {
      const items: Array<{ num: string; content: string }> = [];
      while (i < lines.length && /^\d+[.)]\s+/.test(lines[i].trim())) {
        const m = /^(\d+[.)])\s+(.+)$/.exec(lines[i].trim());
        if (m) items.push({ num: m[1], content: m[2] });
        i++;
      }
      blocks.push(
        <ol key={`ol-${keySeq++}`} className="space-y-1.5 pl-0.5">
          {items.map((it, idx) => (
            <li key={idx} className="flex items-start gap-2">
              <span className="min-w-[1.25rem] shrink-0 font-semibold text-[#96D962]">{it.num}</span>
              <span className="min-w-0 flex-1">{renderFormattedLine(it.content)}</span>
            </li>
          ))}
        </ol>,
      );
      continue;
    }

    blocks.push(<p key={`p-${keySeq++}`}>{renderFormattedLine(rawLine)}</p>);
    i++;
  }

  return (
    <div className="space-y-1.5 text-[14px] leading-relaxed break-words text-slate-100">
      {blocks}
    </div>
  );
}

export function ChatThinkingIndicator() {
  const [step, setStep] = useState(0);

  useEffect(() => {
    const id = window.setInterval(() => {
      setStep((prev) => (prev + 1) % THINKING_PHRASES.length);
    }, 1700);
    return () => window.clearInterval(id);
  }, []);

  return (
    <div role="status" aria-live="polite" className="flex items-start gap-3 py-1">
      <span className="chat-thinking-orb mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-full border border-[#57D061]/50 bg-[#073A3B]/90 text-[#96D962]">
        <LuSparkles className="size-3.5" aria-hidden />
      </span>
      <div className="min-w-0 flex-1 space-y-2 pt-0.5">
        <div className="flex items-center gap-2">
          <span className="chat-shimmer-text text-[13.5px] font-semibold tracking-tight">
            {THINKING_PHRASES[step]}
          </span>
          <span className="inline-flex items-center gap-0.5" aria-hidden="true">
            <span className="chat-dot-1 size-1 rounded-full bg-[#96D962]" />
            <span className="chat-dot-2 size-1 rounded-full bg-[#57D061]" />
            <span className="chat-dot-3 size-1 rounded-full bg-[#96D962]" />
          </span>
        </div>
        <div className="space-y-1.5 pr-6" aria-hidden="true">
          <div className="h-2 w-3/4 animate-pulse rounded-full bg-white/10" />
          <div className="h-2 w-1/2 animate-pulse rounded-full bg-white/[0.07]" />
        </div>
      </div>
    </div>
  );
}

export function ChatMessageItem({
  message,
  onFeedback,
  onPick,
  busy,
  showSuggestions,
}: {
  message: ChatMsg;
  onFeedback: (id: string, logId: string | null, helpful: boolean) => void;
  onPick: (q: string) => void;
  busy: boolean;
  showSuggestions: boolean;
}) {
  if (message.role === "user") {
    return (
      <div className="flex justify-end">
        <div className="max-w-[82%] break-words rounded-2xl rounded-br-sm border border-[#96D962]/35 bg-[#57D061]/20 px-3.5 py-2 text-[14px] leading-relaxed whitespace-pre-wrap text-white shadow-sm backdrop-blur-md">
          {message.imagePreview && (
            <img
              src={message.imagePreview}
              alt="Ảnh đã gửi"
              className="mb-2 max-h-40 max-w-full rounded-lg border border-white/15 object-contain"
            />
          )}
          <p>{message.text}</p>
        </div>
      </div>
    );
  }

  if (message.role === "error") {
    return (
      <p
        role="alert"
        className="flex gap-2 rounded-xl border border-rose-400/30 bg-rose-950/65 px-3 py-2 text-[13.5px] leading-5 text-rose-100 backdrop-blur-md"
      >
        <LuTriangleAlert className="mt-0.5 size-4 shrink-0 text-rose-300" aria-hidden />
        {message.text}
      </p>
    );
  }

  return (
    <BotMessage
      answer={message.answer}
      feedback={message.feedback}
      onFeedback={(helpful) => onFeedback(message.id, message.logId, helpful)}
      onPick={onPick}
      busy={busy}
      showSuggestions={showSuggestions}
    />
  );
}

function BotMessage({
  answer,
  feedback,
  onFeedback,
  onPick,
  busy,
  showSuggestions,
}: {
  answer: ChatAnswer;
  feedback?: boolean;
  onFeedback: (helpful: boolean) => void;
  onPick: (q: string) => void;
  busy: boolean;
  showSuggestions: boolean;
}) {
  const [copied, setCopied] = useState(false);
  const sources = answer.sources.map((s) => ({ ...s, href: safeChatHref(s.href) })).filter((s) => s.href);
  const sourceBadge =
    answer.intent === "external-evidence" || answer.intent === "wusrouter-general"
      ? "Tri thức mở rộng"
      : "TriOVO";

  const copyText = () => {
    if (typeof navigator === "undefined" || !navigator.clipboard) return;
    navigator.clipboard.writeText(answer.text).then(() => {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    }).catch(() => undefined);
  };

  return (
    <div className="group/msg flex items-start gap-2.5">
      <span
        className="mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-full border border-[#57D061]/35 bg-[#073A3B]/90 text-[#96D962] shadow-sm"
        aria-hidden="true"
      >
        <LuSparkles className="size-3.5" />
      </span>

      <div className="min-w-0 flex-1">
        <div className="mb-1 flex items-center gap-2 text-[11px] font-medium text-slate-400">
          <span className="font-semibold text-slate-200">{sourceBadge}</span>
          {answer.kind === "refusal" && (
            <span className="rounded-full border border-amber-400/30 bg-amber-500/15 px-2 py-0.5 text-[10px] font-semibold text-amber-200">
              Ngoài phạm vi hỗ trợ
            </span>
          )}
        </div>

        <FormattedChatText text={answer.text} />

        {answer.items.length > 0 && (
          <ul className="mt-2.5 divide-y divide-white/10 overflow-hidden rounded-xl border border-white/10 bg-slate-900/75 backdrop-blur-md">
            {answer.items.map((it, i) => {
              const href = safeChatHref(it.href);
              const pid = typeof it.programId === "string" && /^[a-z0-9-]{1,100}$/.test(it.programId) ? it.programId : null;
              const inner = (
                <>
                  <span className="min-w-0 flex-1">
                    <span className="block text-[13px] font-semibold text-slate-100">{it.title}</span>
                    {it.meta && <span className="mt-0.5 block text-[12px] leading-4 text-slate-400">{it.meta}</span>}
                  </span>
                  {href && <LuChevronRight className="size-3.5 shrink-0 text-slate-400" aria-hidden />}
                </>
              );

              return (
                <li key={i} className="flex items-center gap-1 px-3 py-2 transition-colors hover:bg-white/[0.04]">
                  {href ? (
                    <Link href={href} className="flex min-w-0 flex-1 items-center gap-2 hover:text-[#96D962]">
                      {inner}
                    </Link>
                  ) : (
                    <div className="flex min-w-0 flex-1 items-center gap-2">{inner}</div>
                  )}
                  {pid && (
                    <span className="flex shrink-0 items-center gap-1" aria-label={`Thao tác với ${it.title}`} role="group">
                      <SaveButton id={pid} />
                      <ChatCompareButton id={pid} name={it.title} />
                    </span>
                  )}
                </li>
              );
            })}
          </ul>
        )}

        {answer.note && (
          <p className="mt-2 flex items-start gap-1.5 border-l-2 border-[#57D061]/60 pl-2.5 text-[12px] leading-4.5 text-slate-300">
            <LuInfo className="mt-0.5 size-3 shrink-0 text-[#96D962]" aria-hidden />
            <span>{answer.note}</span>
          </p>
        )}

        {sources.length > 0 && (
          <div className="mt-2 flex flex-wrap gap-1.5">
            {sources.map((s, i) =>
              s.external ? (
                <a
                  key={i}
                  href={s.href!}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex max-w-full items-center gap-1 rounded-full border border-white/15 bg-white/[0.07] px-2.5 py-1 text-[11px] font-medium text-[#C9F7CE] transition-colors hover:bg-white/15"
                >
                  <span className="truncate">{s.label}</span>
                  <LuExternalLink className="size-3 shrink-0" aria-hidden />
                </a>
              ) : (
                <Link
                  key={i}
                  href={s.href!}
                  className="inline-flex max-w-full items-center gap-1 rounded-full border border-white/15 bg-white/[0.07] px-2.5 py-1 text-[11px] font-medium text-[#C9F7CE] transition-colors hover:bg-white/15"
                >
                  <span className="truncate">{s.label}</span>
                </Link>
              ),
            )}
          </div>
        )}

        {/* ChatGPT-style compact message action bar */}
        <div className="mt-1.5 flex items-center gap-1 text-[11px] text-slate-400">
          <button
            type="button"
            onClick={copyText}
            className="inline-flex size-7 items-center justify-center rounded-md text-slate-400 transition-colors hover:bg-white/10 hover:text-slate-100"
            aria-label="Sao chép câu trả lời"
            title="Sao chép"
          >
            {copied ? <LuCheck className="size-3.5 text-emerald-400" /> : <LuCopy className="size-3.5" />}
          </button>
          {feedback === undefined ? (
            <>
              <button
                type="button"
                onClick={() => onFeedback(true)}
                className="inline-flex size-7 items-center justify-center rounded-md text-slate-400 transition-colors hover:bg-white/10 hover:text-slate-100"
                aria-label="Có ích"
                title="Hữu ích"
              >
                <LuThumbsUp className="size-3.5" />
              </button>
              <button
                type="button"
                onClick={() => onFeedback(false)}
                className="inline-flex size-7 items-center justify-center rounded-md text-slate-400 transition-colors hover:bg-white/10 hover:text-slate-100"
                aria-label="Chưa đúng hoặc chưa có ích"
                title="Chưa đúng"
              >
                <LuThumbsDown className="size-3.5" />
              </button>
            </>
          ) : (
            <span role="status" className="px-1.5 text-[11px] text-slate-300">
              {feedback ? "Đã ghi nhận hữu ích" : "Đã ghi nhận góp ý"}
            </span>
          )}
        </div>

        {showSuggestions && answer.suggestions.length > 0 && (
          <div className="mt-2 flex flex-wrap gap-1.5">
            {answer.suggestions.slice(0, 3).map((s) => (
              <button
                key={s}
                type="button"
                disabled={busy}
                onClick={() => onPick(s)}
                className="rounded-full border border-white/15 bg-slate-900/75 px-3 py-1 text-[11.5px] font-medium text-slate-200 transition-colors hover:border-[#57D061]/60 hover:bg-[#073A3B]/80 disabled:opacity-50"
              >
                {s}
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function ChatCompareButton({ id, name }: { id: string; name: string }) {
  const { inCompare, toggleCompare, hydrated } = useTrovio();
  const toast = useToast();
  const active = hydrated && inCompare(id);

  return (
    <button
      type="button"
      aria-pressed={active}
      aria-label={active ? `Bỏ ${name} khỏi so sánh` : `Thêm ${name} vào so sánh`}
      title={active ? "Bỏ khỏi so sánh" : "Thêm vào so sánh"}
      onClick={() => {
        const result = toggleCompare(id);
        if (result === "full") toast(`Chỉ so sánh tối đa ${MAX_COMPARE} chương trình.`, "warning");
        else toast(result === "added" ? "Đã thêm vào so sánh" : "Đã bỏ khỏi so sánh", "info");
      }}
      className={cn(
        "inline-flex size-7 shrink-0 items-center justify-center rounded-lg border transition-colors",
        active
          ? "border-[#57D061]/60 bg-[#57D061]/20 text-[#96D962]"
          : "border-white/15 bg-white/5 text-slate-300 hover:border-[#57D061]/50 hover:text-white",
      )}
    >
      {active ? <LuCheck className="size-3.5" aria-hidden /> : <LuArrowLeftRight className="size-3.5" aria-hidden />}
    </button>
  );
}
