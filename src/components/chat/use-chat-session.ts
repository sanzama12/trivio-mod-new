"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { MAX_QUESTION, type ChatAnswer, type ChatConversationView, type ChatHistoryMessage } from "@/domain/chat";
import { isChatImageMime, MAX_CHAT_IMAGE_BYTES, MAX_CHAT_SOURCE_IMAGE_BYTES } from "@/domain/chat-image";
import type { ChatQuotaView } from "@/domain/chat-quota";
import { useTrovio } from "@/stores/trovio-store";
import { track } from "@/lib/track";

export type ChatMsg =
  | { id: string; role: "user"; text: string; imagePreview?: string }
  | { id: string; role: "bot"; answer: ChatAnswer; logId: string | null; feedback?: boolean }
  | { id: string; role: "error"; text: string };

export type PreparedChatImage = { file: File; preview: string };

export const CHAT_STARTERS = [
  "Điểm chuẩn ngành Công nghệ thông tin",
  "Học phí ngành Kế toán",
  "Giới thiệu ngành Marketing",
  "Phân biệt Khoa học máy tính và Kỹ thuật phần mềm",
];

const MAX_MESSAGES = 40;
const GUEST_HISTORY_KEY = "trovio:chat-history:v1";

let msgSeq = 0;
const nextMsgId = () => `m${++msgSeq}`;

async function prepareImage(file: File): Promise<PreparedChatImage> {
  if (!isChatImageMime(file.type)) throw new Error("Chỉ nhận ảnh JPG, PNG hoặc WebP.");
  if (file.size === 0) throw new Error("Ảnh trống. Hãy chọn ảnh khác.");
  if (file.size > MAX_CHAT_SOURCE_IMAGE_BYTES) throw new Error("Ảnh gốc phải dưới 12 MB.");
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    throw new Error("Không đọc được ảnh này. Hãy chọn ảnh khác.");
  }
  try {
    if (bitmap.width * bitmap.height > 40_000_000) throw new Error("Ảnh có độ phân giải quá lớn.");
    const ratio = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(bitmap.width * ratio));
    canvas.height = Math.max(1, Math.round(bitmap.height * ratio));
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Trình duyệt không xử lý được ảnh này.");
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/webp", 0.82));
    if (!blob || !isChatImageMime(blob.type) || blob.size > MAX_CHAT_IMAGE_BYTES) {
      throw new Error("Chưa nén được ảnh dưới 3 MB. Hãy chọn ảnh khác.");
    }
    const preview = document.createElement("canvas");
    const previewRatio = Math.min(1, 240 / Math.max(canvas.width, canvas.height));
    preview.width = Math.max(1, Math.round(canvas.width * previewRatio));
    preview.height = Math.max(1, Math.round(canvas.height * previewRatio));
    preview.getContext("2d")?.drawImage(canvas, 0, 0, preview.width, preview.height);
    return {
      file: new File([blob], "chat-image.webp", { type: blob.type }),
      preview: preview.toDataURL("image/webp", 0.7),
    };
  } finally {
    bitmap.close();
  }
}

function readGuestHistory(): ChatConversationView[] {
  try {
    const value = JSON.parse(localStorage.getItem(GUEST_HISTORY_KEY) ?? "[]") as unknown;
    return Array.isArray(value)
      ? value
          .filter((item): item is ChatConversationView => !!item && typeof item === "object" && typeof (item as ChatConversationView).id === "string")
          .slice(0, 20)
      : [];
  } catch {
    return [];
  }
}

function writeGuestHistory(items: ChatConversationView[]) {
  try {
    localStorage.setItem(GUEST_HISTORY_KEY, JSON.stringify(items.slice(0, 20)));
  } catch {
    /* storage unavailable */
  }
}

function historyToMessages(conversation: ChatConversationView): ChatMsg[] {
  return conversation.messages.flatMap((message): ChatMsg[] => {
    if (message.role === "user" && typeof message.text === "string") {
      return [{ id: message.id, role: "user", text: message.text }];
    }
    if (message.role === "assistant" && message.answer) {
      return [{ id: message.id, role: "bot", answer: message.answer, logId: message.logId ?? null }];
    }
    return [];
  });
}

export function useChatSession(active: boolean) {
  const { user } = useTrovio();
  const pathname = usePathname();
  const [messages, setMessages] = useState<ChatMsg[]>([]);
  const [input, setInput] = useState("");
  const [pendingImage, setPendingImage] = useState<PreparedChatImage | null>(null);
  const [uploadError, setUploadError] = useState("");
  const [preparingImage, setPreparingImage] = useState(false);
  const [busy, setBusy] = useState(false);
  const [ctx, setCtx] = useState<ChatAnswer["context"]>({});
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [history, setHistory] = useState<ChatConversationView[]>([]);
  const [quota, setQuota] = useState<ChatQuotaView | null>(null);
  const [quotaLoading, setQuotaLoading] = useState(true);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (/^\/(nganh|truong|chuong-trinh)\/[^/]+/.test(pathname)) setCtx({});
  }, [pathname]);

  const push = useCallback((...m: ChatMsg[]) => {
    setMessages((prev) => [...prev, ...m].slice(-MAX_MESSAGES));
  }, []);

  useEffect(() => {
    if (!active) return;
    let mounted = true;
    setQuotaLoading(true);
    setQuota(null);
    fetch("/api/chat/quota", { cache: "no-store" })
      .then((response) => response.json())
      .then((data) => {
        if (mounted && data?.ok && data.quota) setQuota(data.quota);
      })
      .catch(() => undefined)
      .finally(() => {
        if (mounted) setQuotaLoading(false);
      });
    return () => {
      mounted = false;
    };
  }, [active, user?.id]);

  useEffect(() => {
    if (!active || !quota) return;
    const resets = [quota.text, quota.image]
      .filter((entry) => entry.remaining === 0 && entry.resetsAt)
      .map((entry) => Date.parse(entry.resetsAt!));
    if (!resets.length) return;
    const timer = window.setTimeout(() => {
      fetch("/api/chat/quota", { cache: "no-store" })
        .then((response) => response.json())
        .then((data) => {
          if (data?.ok && data.quota) setQuota(data.quota);
        })
        .catch(() => undefined);
    }, Math.max(1000, Math.min(...resets) - Date.now() + 250));
    return () => window.clearTimeout(timer);
  }, [active, quota]);

  const chooseImage = async (file?: File) => {
    if (!file) return;
    setUploadError("");
    setPreparingImage(true);
    try {
      setPendingImage(await prepareImage(file));
    } catch (error) {
      setPendingImage(null);
      setUploadError(error instanceof Error ? error.message : "Không đọc được ảnh này.");
    } finally {
      setPreparingImage(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const loadHistory = useCallback(async () => {
    setHistoryLoading(true);
    if (!user) {
      setHistory(readGuestHistory());
      setHistoryLoading(false);
      return;
    }
    const response = await fetch("/api/chat", { cache: "no-store" }).catch(() => null);
    const data = await response?.json().catch(() => null);
    setHistory(response?.ok && Array.isArray(data?.items) ? data.items : []);
    setHistoryLoading(false);
  }, [user]);

  const send = useCallback(
    async (raw: string) => {
      const selectedImage = pendingImage;
      const question = raw.replace(/\s+/g, " ").trim() || (selectedImage ? "Giải thích nội dung trong ảnh này" : "");
      if (question.length < 1 || busy || preparingImage) return;
      if (quota && quota[selectedImage ? "image" : "text"].remaining === 0) {
        push({
          id: nextMsgId(),
          role: "error",
          text: selectedImage
            ? "Bạn đã dùng hết lượt hỏi bằng ảnh trong tuần này."
            : "Bạn đã dùng hết lượt hỏi hôm nay. Hạn mức sẽ tự động cấp lại vào 00:00.",
        });
        return;
      }
      if (question.length > MAX_QUESTION) {
        push({ id: nextMsgId(), role: "error", text: `Câu hỏi tối đa ${MAX_QUESTION} ký tự.` });
        return;
      }

      const displayedQuestion = selectedImage ? `[Ảnh đính kèm] ${question}` : question;
      const userMessage: ChatMsg = {
        id: nextMsgId(),
        role: "user",
        text: displayedQuestion,
        imagePreview: selectedImage?.preview,
      };
      const requestedConversationId = conversationId ?? (user ? null : crypto.randomUUID());
      if (requestedConversationId) setConversationId(requestedConversationId);
      push(userMessage);
      setInput("");
      setPendingImage(null);
      setUploadError("");
      setBusy(true);

      try {
        const context = { ...ctx, page: pathname };
        const recentTurns = messages
          .slice(-6)
          .flatMap((m): Array<{ role: "user" | "assistant"; text: string }> =>
            m.role === "user"
              ? [{ role: "user", text: m.text.slice(0, 450) }]
              : m.role === "bot"
                ? [{ role: "assistant", text: m.answer.text.slice(0, 450) }]
                : [],
          );
        const body = selectedImage
          ? new FormData()
          : JSON.stringify({ message: question, context, conversationId: requestedConversationId, recentTurns });
        if (body instanceof FormData) {
          body.set("message", question);
          body.set("context", JSON.stringify(context));
          body.set("recentTurns", JSON.stringify(recentTurns));
          if (requestedConversationId) body.set("conversationId", requestedConversationId);
          body.set("image", selectedImage!.file);
        }
        const res = await fetch("/api/chat", {
          method: "POST",
          headers: selectedImage ? undefined : { "content-type": "application/json" },
          body,
        });
        const data = (await res.json().catch(() => null)) as {
          ok?: boolean;
          answer?: ChatAnswer;
          logId?: string;
          conversationId?: string | null;
          message?: string;
          quota?: ChatQuotaView;
        } | null;

        if (data?.quota) setQuota(data.quota);
        if (res.ok && data?.ok && data.answer) {
          const botMessage: ChatMsg = { id: nextMsgId(), role: "bot", answer: data.answer, logId: data.logId ?? null };
          push(botMessage);
          const resolvedId = data.conversationId ?? requestedConversationId;
          if (resolvedId) setConversationId(resolvedId);
          if (!user && resolvedId) {
            const now = new Date().toISOString();
            const historyMessages: ChatHistoryMessage[] = [...messages, userMessage, botMessage]
              .flatMap((message): ChatHistoryMessage[] =>
                message.role === "user"
                  ? [{ id: message.id, role: "user", at: now, text: message.text }]
                  : message.role === "bot"
                    ? [{ id: message.id, role: "assistant", at: now, answer: message.answer, logId: message.logId }]
                    : [],
              )
              .slice(-MAX_MESSAGES);
            const existing = readGuestHistory();
            const previous = existing.find((item) => item.id === resolvedId);
            writeGuestHistory([
              {
                id: resolvedId,
                title: previous?.title ?? displayedQuestion.slice(0, 80),
                createdAt: previous?.createdAt ?? now,
                updatedAt: now,
                messages: historyMessages,
              },
              ...existing.filter((item) => item.id !== resolvedId),
            ]);
          }
          track("chat_asked");
          setCtx(data.answer.context ?? {});
        } else {
          push({ id: nextMsgId(), role: "error", text: data?.message ?? "Trợ lý đang bận, bạn thử lại sau ít phút nhé." });
        }
      } catch {
        push({ id: nextMsgId(), role: "error", text: "Không kết nối được. Kiểm tra mạng và thử lại." });
      } finally {
        setBusy(false);
      }
    },
    [busy, conversationId, ctx, messages, pathname, pendingImage, preparingImage, push, quota, user],
  );

  const reset = useCallback(() => {
    setMessages([]);
    setCtx({});
    setInput("");
    setPendingImage(null);
    setUploadError("");
    setConversationId(null);
    inputRef.current?.focus();
  }, []);

  const selectHistory = useCallback((conversation: ChatConversationView) => {
    const restored = historyToMessages(conversation);
    setConversationId(conversation.id);
    setMessages(restored);
    const lastAnswer = [...restored].reverse().find((message) => message.role === "bot");
    setCtx(lastAnswer?.role === "bot" ? lastAnswer.answer.context : {});
  }, []);

  const deleteHistory = useCallback(
    async (id: string) => {
      if (user) {
        const response = await fetch(`/api/chat?id=${encodeURIComponent(id)}`, { method: "DELETE" }).catch(() => null);
        if (!response?.ok && response?.status !== 404) {
          push({ id: nextMsgId(), role: "error", text: "Chưa xóa được hội thoại. Kiểm tra kết nối và thử lại." });
          return;
        }
      } else {
        writeGuestHistory(readGuestHistory().filter((item) => item.id !== id));
      }
      if (conversationId === id) reset();
      await loadHistory();
    },
    [conversationId, loadHistory, push, reset, user],
  );

  const feedback = useCallback(
    async (id: string, logId: string | null, helpful: boolean) => {
      setMessages((prev) => prev.map((m) => (m.id === id && m.role === "bot" ? { ...m, feedback: helpful } : m)));
      if (!logId) return;
      const response = await fetch("/api/chat/feedback", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ logId, helpful }),
      }).catch(() => null);
      if (!response?.ok) {
        setMessages((prev) => prev.map((m) => (m.id === id && m.role === "bot" ? { ...m, feedback: undefined } : m)));
        push({ id: nextMsgId(), role: "error", text: "Chưa lưu được đánh giá. Bạn thử lại nhé." });
      }
    },
    [push],
  );

  return {
    user,
    messages,
    input,
    setInput,
    pendingImage,
    setPendingImage,
    uploadError,
    preparingImage,
    busy,
    conversationId,
    history,
    historyLoading,
    quota,
    quotaLoading,
    inputRef,
    fileInputRef,
    chooseImage,
    loadHistory,
    send,
    reset,
    selectHistory,
    deleteHistory,
    feedback,
  };
}
