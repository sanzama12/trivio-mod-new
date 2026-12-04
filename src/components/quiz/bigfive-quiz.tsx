"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import {
  LuArrowLeft,
  LuArrowRight,
  LuArrowUpRight,
  LuBookmarkCheck,
  LuCheck,
  LuClipboardList,
  LuCompass,
  LuHistory,
  LuInfo,
  LuPencil,
  LuRotateCcw,
  LuSparkles,
  LuTrash2,
} from "react-icons/lu";
import {
  BIGFIVE_ANSWERS,
  BIGFIVE_ASSESSMENT_VERSION,
  BIGFIVE_QUESTIONS,
  BIGFIVE_RAW_MAX,
  BIGFIVE_RAW_MIN,
  BIGFIVE_RIASEC_META_URL,
  IPIP_CITATION_URL,
  IPIP_HOME_URL,
  IPIP_INTERPRET_URL,
  IPIP_KEY_URL,
  IPIP_NORMS_URL,
  IPIP_PERMISSION_URL,
  IPIP_SCALE_50_URL,
  IPIP_SCORING_URL,
  IPIP_VALIDITY_URL,
} from "@/domain/bigfive-questions";
import {
  BIGFIVE_TRAIT_META,
  MANDATORY_BIGFIVE_DISCLAIMER,
  MANDATORY_IPIP_ATTRIBUTION,
  OCEAN_ORDER,
  type BigFiveResult,
  type OceanNormalizedScores,
  type OceanRawScores,
} from "@/domain/bigfive";
import {
  countCompletedBigFiveAnswers,
  firstIncompleteBigFivePage,
  sanitizeBigFiveDraftAnswers,
  type BigFiveAnswers,
} from "@/services/bigfive.service";
import type { HollandIntegrationContext } from "@/services/bigfive-assessment.service";
import { useTrovio } from "@/stores/trovio-store";
import { useToast } from "@/components/ui/toast";
import { cn } from "@/lib/cn";
import { Button } from "@/components/ui/button";
import { ConfirmRestartDialog } from "./confirm-restart-dialog";
import { QuizProgressCard } from "./quiz-progress-card";

const PAGE_SIZE = 5;
const PAGE_COUNT = BIGFIVE_QUESTIONS.length / PAGE_SIZE; // 10 trang × 5 câu = 50 câu

interface BigFiveHistorySummary {
  id: string;
  oceanRaw: OceanRawScores;
  oceanNormalized: OceanNormalizedScores;
  status: "VALID" | "REVIEW_RECOMMENDED";
  completedAt: string;
  assessmentVersion: string;
}

export function BigFiveQuiz({ initialResultId }: { initialResultId?: string | null }) {
  const store = useTrovio();
  const toast = useToast();

  const [answers, setAnswers] = useState<BigFiveAnswers>({});
  const [page, setPage] = useState(0);
  const [tab, setTab] = useState<"quiz" | "results">("quiz");
  const [error, setError] = useState("");
  const [missingQuestionId, setMissingQuestionId] = useState<string | null>(null);
  const [loadedKey, setLoadedKey] = useState<string | null>(null);
  const [restoredCount, setRestoredCount] = useState(0);
  const [migratedFromGuest, setMigratedFromGuest] = useState(false);
  const [lastSavedAt, setLastSavedAt] = useState<number | null>(null);
  const [showReview, setShowReview] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [confirmRestartOpen, setConfirmRestartOpen] = useState(false);

  const [activeResult, setActiveResult] = useState<BigFiveResult | null>(null);
  const [hollandContext, setHollandContext] = useState<HollandIntegrationContext | null>(null);
  const [historyItems, setHistoryItems] = useState<BigFiveHistorySummary[]>([]);
  const [loadingResultId, setLoadingResultId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const headingRef = useRef<HTMLHeadingElement>(null);
  const latestDraftRef = useRef<{ answers: BigFiveAnswers; page: number }>({ answers: {}, page: 0 });
  const skipFlushRef = useRef(false);
  const saveTimerRef = useRef<number | null>(null);

  const userId = store.user?.id ?? null;
  const draftKey = userId ?? "guest";
  const draftLoaded = store.hydrated && loadedKey === draftKey;
  const completed = countCompletedBigFiveAnswers(answers);
  const allCompleted = completed === BIGFIVE_QUESTIONS.length;
  const currentQuestions = BIGFIVE_QUESTIONS.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE);
  const incompletePage = firstIncompleteBigFivePage(answers, PAGE_SIZE);
  const currentPageDoneCount = currentQuestions.filter((q) => Number.isInteger(answers[q.id])).length;

  const refreshHistory = useCallback(async () => {
    try {
      const res = await fetch("/api/v1/bigfive/results", { cache: "no-store" });
      if (!res.ok) return [];
      const json = (await res.json()) as { data?: { items?: BigFiveHistorySummary[] } };
      const items = json.data?.items ?? [];
      setHistoryItems(items);
      return items;
    } catch {
      return [];
    }
  }, []);

  const openSavedResult = useCallback(
    async (resultId: string) => {
      setLoadingResultId(resultId);
      try {
        const res = await fetch(`/api/v1/bigfive/results/${encodeURIComponent(resultId)}`, { cache: "no-store" });
        if (!res.ok) {
          toast("Không mở được báo cáo Big Five này.", "error");
          return false;
        }
        const json = (await res.json()) as {
          data?: { result?: BigFiveResult; hollandContext?: HollandIntegrationContext };
        };
        if (!json.data?.result) return false;
        setActiveResult(json.data.result);
        setHollandContext(json.data.hollandContext ?? null);
        setTab("results");
        return true;
      } catch {
        toast("Lỗi mạng khi tải báo cáo Big Five.", "error");
        return false;
      } finally {
        setLoadingResultId(null);
      }
    },
    [toast],
  );

  useEffect(() => {
    if (!store.hydrated) return;
    let cancelled = false;

    const loadInitial = async () => {
      try {
        const [draftRes, historyList] = await Promise.all([
          fetch("/api/v1/bigfive/draft", { cache: "no-store" }).then((r) => r.json().catch(() => null)),
          refreshHistory(),
        ]);
        if (cancelled) return;

        const data = draftRes as {
          ok?: boolean;
          draft?: { answers?: unknown; page?: number; updatedAt?: number } | null;
          migratedFromGuest?: boolean;
        } | null;

        const nextAnswers = data?.ok && data.draft ? sanitizeBigFiveDraftAnswers(data.draft.answers) : {};
        const nextPage =
          data?.ok && data.draft && Number.isInteger(data.draft.page)
            ? Math.max(0, Math.min(PAGE_COUNT - 1, data.draft.page ?? 0))
            : 0;
        const restored = countCompletedBigFiveAnswers(nextAnswers);

        skipFlushRef.current = false;
        latestDraftRef.current = { answers: nextAnswers, page: nextPage };
        setAnswers(nextAnswers);
        setPage(nextPage);
        setShowReview(false);
        setRestoredCount(restored);
        setMigratedFromGuest(Boolean(data?.migratedFromGuest));
        setLastSavedAt(restored > 0 || nextPage > 0 ? data?.draft?.updatedAt || Date.now() : null);
        setLoadedKey(draftKey);

        if (initialResultId) {
          const opened = await openSavedResult(initialResultId);
          if (opened || cancelled) return;
        }

        if (restored > 0) {
          setTab("quiz");
          if (historyList[0]) {
            const latest = await fetch(`/api/v1/bigfive/results/${encodeURIComponent(historyList[0].id)}`, {
              cache: "no-store",
            })
              .then((r) => (r.ok ? r.json() : null))
              .catch(() => null);
            if (!cancelled && latest?.data?.result) {
              setActiveResult(latest.data.result);
              setHollandContext(latest.data.hollandContext ?? null);
            }
          }
          return;
        }

        if (historyList[0]) {
          await openSavedResult(historyList[0].id);
        }
      } catch {
        if (!cancelled) setLoadedKey(draftKey);
      }
    };

    void loadInitial();
    return () => {
      cancelled = true;
    };
  }, [store.hydrated, draftKey, initialResultId, openSavedResult, refreshHistory]);

  const sendDraftSave = useCallback(
    (nextAnswers: BigFiveAnswers, nextPage: number, keepalive = false) => {
      if (!draftLoaded) return;
      const now = Date.now();
      skipFlushRef.current = false;
      void fetch("/api/v1/bigfive/draft", {
        method: keepalive ? "POST" : "PUT",
        headers: { "content-type": "application/json" },
        keepalive,
        body: JSON.stringify({
          draft: { answers: nextAnswers, page: nextPage, updatedAt: now },
        }),
      })
        .then((res) => {
          if (res.ok && !keepalive) setLastSavedAt(now);
        })
        .catch(() => undefined);
    },
    [draftLoaded],
  );

  const persistDraft = useCallback(
    (nextAnswers: BigFiveAnswers, nextPage: number, immediate = false) => {
      latestDraftRef.current = { answers: nextAnswers, page: nextPage };
      if (!draftLoaded) return;
      if (saveTimerRef.current !== null) {
        window.clearTimeout(saveTimerRef.current);
        saveTimerRef.current = null;
      }
      if (immediate) {
        sendDraftSave(nextAnswers, nextPage, false);
        return;
      }
      saveTimerRef.current = window.setTimeout(() => {
        saveTimerRef.current = null;
        sendDraftSave(nextAnswers, nextPage, false);
      }, 220);
    },
    [draftLoaded, sendDraftSave],
  );

  useEffect(() => {
    if (!draftLoaded) return;
    const flush = () => {
      if (skipFlushRef.current) return;
      if (saveTimerRef.current !== null) {
        window.clearTimeout(saveTimerRef.current);
        saveTimerRef.current = null;
      }
      const { answers: curAns, page: curPage } = latestDraftRef.current;
      if (countCompletedBigFiveAnswers(curAns) === 0 && curPage <= 0) return;
      sendDraftSave(curAns, curPage, true);
    };
    window.addEventListener("pagehide", flush);
    return () => {
      window.removeEventListener("pagehide", flush);
      if (saveTimerRef.current !== null) {
        window.clearTimeout(saveTimerRef.current);
        saveTimerRef.current = null;
      }
    };
  }, [draftLoaded, sendDraftSave]);

  const moveTo = (nextPage: number, focusQuestionId?: string) => {
    setPage(nextPage);
    setShowReview(false);
    setError("");
    setMissingQuestionId(null);
    persistDraft(latestDraftRef.current.answers, nextPage, true);
    if (focusQuestionId) {
      requestAnimationFrame(() => {
        const inputEl = document.getElementById(`bfm-${focusQuestionId}-1`);
        inputEl?.closest("fieldset")?.scrollIntoView({ behavior: "smooth", block: "center" });
        inputEl?.focus({ preventScroll: true });
      });
    } else {
      requestAnimationFrame(() => {
        headingRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
        headingRef.current?.focus({ preventScroll: true });
      });
    }
  };

  const selectAnswer = (questionId: string, value: number) => {
    const nextAnswers: BigFiveAnswers = { ...latestDraftRef.current.answers, [questionId]: value };
    setAnswers(nextAnswers);
    setError("");
    if (missingQuestionId === questionId) setMissingQuestionId(null);
    persistDraft(nextAnswers, page, false);
  };

  const finalizeSubmission = async () => {
    const cleanSubmitted = sanitizeBigFiveDraftAnswers(answers);
    const missingQuestions = BIGFIVE_QUESTIONS.map((q, idx) => ({ q, num: idx + 1 })).filter(
      ({ q }) => !Number.isInteger(cleanSubmitted[q.id]),
    );

    if (missingQuestions.length > 0) {
      const firstMissing = missingQuestions[0];
      const list = missingQuestions
        .slice(0, 6)
        .map((m) => `Câu ${m.num}`)
        .join(", ");
      const extra = missingQuestions.length > 6 ? ` và ${missingQuestions.length - 6} câu khác` : "";
      moveTo(Math.floor((firstMissing.num - 1) / PAGE_SIZE), firstMissing.q.id);
      setMissingQuestionId(firstMissing.q.id);
      setError(`Bạn cần hoàn thành đủ 50 câu trước khi nộp bài. Còn thiếu: ${list}${extra}.`);
      return;
    }

    setSubmitting(true);
    setError("");
    if (saveTimerRef.current !== null) {
      window.clearTimeout(saveTimerRef.current);
      saveTimerRef.current = null;
    }

    try {
      const res = await fetch("/api/v1/bigfive/submit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          answers: cleanSubmitted,
          assessmentVersion: BIGFIVE_ASSESSMENT_VERSION,
        }),
        cache: "no-store",
      });
      const json = (await res.json().catch(() => null)) as {
        data?: { resultId?: string; result?: BigFiveResult; hollandContext?: HollandIntegrationContext };
        error?: { message?: string };
      } | null;

      if (!res.ok || !json?.data?.result) {
        setError(
          json?.error?.message ??
            "Máy chủ chưa thể xử lý bài làm lúc này. Toàn bộ 50 câu trả lời của bạn vẫn được giữ nguyên — vui lòng bấm Nộp bài lại.",
        );
        return;
      }

      skipFlushRef.current = true;
      latestDraftRef.current = { answers: {}, page: 0 };
      setAnswers({});
      setPage(0);
      setMissingQuestionId(null);
      setRestoredCount(0);
      setMigratedFromGuest(false);
      setShowReview(false);
      setLastSavedAt(null);

      setActiveResult(json.data.result);
      setHollandContext(json.data.hollandContext ?? null);
      setTab("results");
      void refreshHistory();
      toast("Đã chấm điểm Big Five và lưu kết quả mới vào lịch sử", "success");
      requestAnimationFrame(() => window.scrollTo({ top: 0, behavior: "smooth" }));
    } catch {
      setError(
        "Mất kết nối mạng khi gửi bài. Toàn bộ 50 câu trả lời của bạn vẫn được giữ nguyên — hãy bấm Nộp bài lại.",
      );
    } finally {
      setSubmitting(false);
    }
  };

  const submitPage = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (submitting) return;
    const missing = currentQuestions.find((q) => !Number.isInteger(answers[q.id]));
    if (missing) {
      setShowReview(false);
      setMissingQuestionId(missing.id);
      setError("Bạn hãy chọn mức độ phù hợp với bản thân cho tất cả câu hỏi trên trang này.");
      const inputEl = document.getElementById(`bfm-${missing.id}-1`);
      inputEl?.closest("fieldset")?.scrollIntoView({ behavior: "smooth", block: "center" });
      inputEl?.focus({ preventScroll: true });
      return;
    }
    if (page < PAGE_COUNT - 1) {
      moveTo(page + 1);
      return;
    }
    void finalizeSubmission();
  };

  /** Bắt đầu lượt làm bài mới — KHÔNG ghi đè hay xóa các kết quả cũ trong lịch sử. */
  const startNewAttempt = () => {
    skipFlushRef.current = true;
    if (saveTimerRef.current !== null) {
      window.clearTimeout(saveTimerRef.current);
      saveTimerRef.current = null;
    }
    void fetch("/api/v1/bigfive/draft", { method: "DELETE" }).catch(() => undefined);
    latestDraftRef.current = { answers: {}, page: 0 };
    setAnswers({});
    setPage(0);
    setError("");
    setMissingQuestionId(null);
    setRestoredCount(0);
    setMigratedFromGuest(false);
    setShowReview(false);
    setLastSavedAt(null);
    setTab("quiz");
    toast("Đã mở lượt làm bài Big Five mới (kết quả cũ vẫn được giữ nguyên trong lịch sử)", "info");
    requestAnimationFrame(() => headingRef.current?.focus());
  };

  const handleDeleteHistoryItem = async (id: string) => {
    setDeletingId(id);
    try {
      const res = await fetch(`/api/v1/bigfive/results/${encodeURIComponent(id)}`, { method: "DELETE" });
      if (!res.ok) {
        toast("Không xóa được kết quả Big Five này.", "error");
        return;
      }
      const nextHistory = await refreshHistory();
      toast("Đã xóa kết quả Big Five khỏi lịch sử", "info");
      if (activeResult?.resultId === id) {
        if (nextHistory[0]) {
          await openSavedResult(nextHistory[0].id);
        } else {
          setActiveResult(null);
          setHollandContext(null);
        }
      }
    } catch {
      toast("Lỗi mạng khi xóa kết quả.", "error");
    } finally {
      setDeletingId(null);
    }
  };

  const requestRestart = () => {
    if (completed === 0) {
      startNewAttempt();
      return;
    }
    setConfirmRestartOpen(true);
  };

  return (
    <div className="mt-4 space-y-6">
      {/* PANEL 1: LÀM BÀI BIG FIVE OCEAN (50 CÂU IPIP-BFM-50, 10 TRANG × 5 CÂU) */}
      <section id="bigfive-panel-quiz" hidden={tab !== "quiz"}>
        <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_300px]">
          <div className="rounded-[24px] border border-[#C7D8DC] bg-white p-5 shadow-[0_12px_34px_rgba(7,58,59,0.06)] sm:p-8">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E4EFF1] pb-4">
              <div>
                <h1
                  ref={headingRef}
                  tabIndex={-1}
                  className="text-xl font-extrabold tracking-tight text-[#073A3B] focus:outline-none sm:text-2xl"
                >
                  {showReview
                    ? "Kiểm tra lại toàn bộ 50 câu trả lời trước khi nộp"
                    : `Trắc nghiệm Big Five OCEAN (IPIP-BFM-50) — Trang ${page + 1} / ${PAGE_COUNT}`}
                </h1>
                <p className="mt-1.5 text-sm leading-relaxed text-slate-600 sm:text-[15.5px]">
                  {showReview
                    ? "Bấm Sửa ở bất kỳ câu nào nếu muốn thay đổi lựa chọn trước khi nộp bài."
                    : "Đọc từng phát biểu dưới đây và chọn mức độ mô tả đúng nhất với bản thân bạn hiện tại."}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {activeResult && (
                  <button
                    type="button"
                    onClick={() => setTab("results")}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-[#CFDFE2] bg-white px-3.5 py-2 text-sm font-bold text-[#073A3B] transition-colors hover:border-[#57D061] hover:bg-[#F4FFF4]"
                  >
                    <LuSparkles className="size-4 text-[#287E29]" aria-hidden />
                    <span>Xem kết quả đã lưu</span>
                  </button>
                )}
                <span className="rounded-xl border border-[#C9F7CE] bg-[#F4FFF4] px-3.5 py-2 font-mono text-sm font-extrabold text-[#287E29] tabular-nums">
                  {currentPageDoneCount}/{PAGE_SIZE} câu trang này
                </span>
              </div>
            </div>

            {/* Hướng dẫn làm bài — KHÔNG tiết lộ nhóm tính cách hay hướng chấm thuận/nghịch */}
            {!showReview && (
              <div className="mt-4 flex items-start gap-2.5 rounded-2xl border border-[#DCE8EA] bg-[#F8FBFC] px-4 py-3 text-xs leading-relaxed text-slate-700 sm:text-sm">
                <LuInfo className="mt-0.5 size-4 shrink-0 text-[#0F4F50]" aria-hidden />
                <p>
                  <strong>Hướng dẫn (50 câu):</strong> Đây là bài tự đánh giá 5 chiều tính cách Big Five theo bộ IPIP-BFM-50, <strong>không có đáp án đúng hay sai</strong> và không chấm điểm tốt/xấu. Hãy chọn mức độ phản ánh <strong>đặc điểm thực tế hiện tại của bạn</strong>, thay vì hình mẫu mà bạn mong muốn trở thành.
                </p>
              </div>
            )}

            {restoredCount > 0 && restoredCount < BIGFIVE_QUESTIONS.length && (
              <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#C9F7CE] bg-[#F7FFF0] px-4 py-3.5 text-sm text-[#073A3B] sm:text-[15px]">
                <div className="flex items-start gap-2.5">
                  <LuBookmarkCheck className="mt-0.5 size-5 shrink-0 text-[#287E29]" aria-hidden />
                  <div>
                    <p className="font-bold">
                      Đã khôi phục tiến độ làm dở ({restoredCount}/{BIGFIVE_QUESTIONS.length} câu)
                      {migratedFromGuest ? " từ phiên trước đó" : ""}.
                    </p>
                    <p className="mt-0.5 text-xs text-[#287E29] sm:text-sm">
                      Bạn đang ở trang {page + 1}/{PAGE_COUNT}. Tiếp tục chọn để hoàn thành bài trắc nghiệm.
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {incompletePage !== page && (
                    <button
                      type="button"
                      onClick={() => moveTo(incompletePage)}
                      className="cursor-pointer rounded-xl border border-[#C9F7CE] bg-white px-3.5 py-2 text-xs font-bold text-[#287E29] transition hover:bg-[#E8FAE8] sm:text-sm"
                    >
                      Đến trang chưa làm ({incompletePage + 1})
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={requestRestart}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-[#CFDFE2] bg-white px-3.5 py-2 text-xs font-bold text-[#073A3B] transition hover:bg-[#F3F9FA] sm:text-sm"
                  >
                    <LuRotateCcw className="size-3.5" aria-hidden />
                    Làm lại từ câu 1
                  </button>
                </div>
              </div>
            )}

            <form onSubmit={submitPage} className="mt-6">
              {showReview ? (
                <div className="space-y-4">
                  <div className="flex justify-end">
                    <button
                      type="button"
                      onClick={() => setShowReview(false)}
                      className="cursor-pointer rounded-xl border border-[#CFDFE2] bg-[#F3F9FA] px-4 py-2 text-sm font-bold text-[#073A3B] hover:bg-[#E9F3F4]"
                    >
                      Đóng chế độ xem lại
                    </button>
                  </div>
                  <div className="max-h-[540px] space-y-2.5 overflow-y-auto pr-1">
                    {BIGFIVE_QUESTIONS.map((question, index) => {
                      const value = answers[question.id];
                      const optionLabel = BIGFIVE_ANSWERS.find((item) => item.value === value)?.label ?? "Chưa chọn";
                      const targetPage = Math.floor(index / PAGE_SIZE);
                      return (
                        <div
                          key={question.id}
                          className="flex items-center justify-between gap-3 rounded-xl border border-[#DCE8EA] bg-[#F8FBFC] px-4 py-3 text-sm sm:text-[15px]"
                        >
                          <div className="min-w-0 flex-1">
                            <span className="font-bold text-[#073A3B]">
                              <span className="mr-2 font-extrabold text-[#287E29] tabular-nums">
                                Câu hỏi {index + 1}:
                              </span>
                              {question.text}
                            </span>
                            <p
                              className={cn(
                                "mt-1 text-sm font-semibold",
                                Number.isInteger(value) ? "text-[#287E29]" : "text-danger-700",
                              )}
                            >
                              Đã chọn: {optionLabel}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => moveTo(targetPage, question.id)}
                            className="inline-flex min-h-10 shrink-0 cursor-pointer items-center gap-1.5 rounded-lg border border-[#CFDFE2] bg-white px-3.5 py-1.5 text-sm font-bold text-[#073A3B] hover:border-[#57D061] hover:bg-[#F4FFF4]"
                          >
                            <LuPencil className="size-3.5" aria-hidden />
                            Sửa
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ) : (
                <div className="space-y-6 sm:space-y-7">
                  {currentQuestions.map((question, index) => {
                    const qNumber = page * PAGE_SIZE + index + 1;
                    const selectedVal = answers[question.id];
                    const isAnswered = Number.isInteger(selectedVal);
                    const isMissing = missingQuestionId === question.id;

                    return (
                      <fieldset
                        key={question.id}
                        aria-describedby={`bfm-text-${question.id}`}
                        className={cn(
                          "rounded-xl border-[1.5px] bg-white px-5 pb-5 pt-3.5 transition-colors sm:px-7 sm:pb-6 sm:pt-4",
                          isMissing
                            ? "border-danger-500 bg-danger-50/20"
                            : isAnswered
                              ? "border-[#8BD791]"
                              : "border-[#C4D6DA]",
                        )}
                      >
                        <legend className="px-2.5 text-[16px] font-extrabold tracking-tight text-[#287E29] sm:text-[17.5px]">
                          <span className="inline-flex items-center gap-1.5">
                            <span>Câu hỏi {qNumber}</span>
                            {isAnswered && <LuCheck className="size-4 text-[#287E29]" aria-hidden />}
                          </span>
                        </legend>

                        <p
                          id={`bfm-text-${question.id}`}
                          className="mt-1 text-[18px] leading-snug font-bold text-[#073A3B] sm:text-[20px]"
                        >
                          {question.text}
                        </p>

                        <div className="mt-4 space-y-2">
                          {BIGFIVE_ANSWERS.map((option) => {
                            const isChecked = selectedVal === option.value;
                            return (
                              <label
                                key={option.value}
                                className={cn(
                                  "group flex cursor-pointer items-center gap-3.5 rounded-xl border px-3.5 py-2.5 transition-colors sm:px-4 sm:py-3",
                                  (!draftLoaded || submitting) && "cursor-not-allowed opacity-60",
                                  isChecked
                                    ? "border-[#8BD791] bg-[#EFFCF0] text-[#073A3B]"
                                    : "border-transparent bg-transparent text-slate-800 hover:border-[#DCE9EC] hover:bg-[#F5FAFA]",
                                )}
                              >
                                <input
                                  id={`bfm-${question.id}-${option.value}`}
                                  type="radio"
                                  name={question.id}
                                  value={option.value}
                                  checked={isChecked}
                                  disabled={!draftLoaded || submitting}
                                  onChange={() => selectAnswer(question.id, option.value)}
                                  className="peer sr-only"
                                />
                                <span
                                  aria-hidden="true"
                                  className={cn(
                                    "flex size-[22px] shrink-0 items-center justify-center rounded-full border-2 bg-white transition-colors peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-[#287E29] sm:size-6",
                                    isChecked
                                      ? "border-[#073A3B]"
                                      : "border-[#7F9DA3] group-hover:border-[#073A3B]",
                                  )}
                                >
                                  <span
                                    className={cn(
                                      "size-2.5 rounded-full bg-[#073A3B] transition-transform duration-150 motion-reduce:transition-none sm:size-3",
                                      isChecked ? "scale-100" : "scale-0",
                                    )}
                                  />
                                </span>
                                <span
                                  className={cn(
                                    "text-[16px] leading-snug sm:text-[17.5px]",
                                    isChecked ? "font-bold text-[#073A3B]" : "font-medium text-slate-800",
                                  )}
                                >
                                  {option.label}
                                </span>
                              </label>
                            );
                          })}
                        </div>
                      </fieldset>
                    );
                  })}
                </div>
              )}

              {error && (
                <p
                  role="alert"
                  className="mt-5 rounded-xl border border-danger-100 bg-danger-50 px-4 py-3.5 text-sm font-semibold text-danger-700 sm:text-[15px]"
                >
                  {error}
                </p>
              )}

              <div className="mt-8 border-t border-[#E4EFF1] pt-6">
                <div className="flex flex-col items-center justify-center gap-3">
                  {page === PAGE_COUNT - 1 ? (
                    <button
                      type="submit"
                      disabled={!draftLoaded || submitting}
                      className="inline-flex min-h-[52px] min-w-[220px] cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#073A3B] px-10 py-3 text-base font-extrabold tracking-wide text-white uppercase shadow-[0_8px_20px_rgba(7,58,59,0.2)] transition-all hover:bg-[#0F4F50] active:translate-y-px disabled:cursor-not-allowed disabled:opacity-50 sm:text-[17px]"
                    >
                      <span>{submitting ? "Đang chấm điểm..." : "Hoàn thành & nộp bài"}</span>
                      <LuArrowRight className="size-5 text-[#96D962]" aria-hidden />
                    </button>
                  ) : (
                    <div className="flex flex-wrap items-center justify-center gap-3">
                      <button
                        type="submit"
                        disabled={!draftLoaded || submitting}
                        className="inline-flex min-h-[52px] min-w-[230px] cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#073A3B] px-8 py-3 text-base font-extrabold tracking-wide text-white uppercase shadow-[0_8px_20px_rgba(7,58,59,0.2)] transition-all hover:bg-[#0F4F50] active:translate-y-px disabled:cursor-not-allowed disabled:opacity-50 sm:text-[17px]"
                      >
                        <span>Tiếp tục · Trang {page + 2}/{PAGE_COUNT}</span>
                        <LuArrowRight className="size-5 text-[#96D962]" aria-hidden />
                      </button>
                      {allCompleted && (
                        <button
                          type="button"
                          disabled={!draftLoaded || submitting}
                          onClick={() => void finalizeSubmission()}
                          className="inline-flex min-h-[52px] cursor-pointer items-center justify-center gap-2 rounded-xl border-2 border-[#073A3B] bg-[#E8FAE8] px-7 py-3 text-base font-extrabold tracking-wide text-[#073A3B] uppercase transition-colors hover:bg-[#D7F5D9] disabled:cursor-not-allowed disabled:opacity-50 sm:text-[17px]"
                        >
                          <span>{submitting ? "Đang chấm điểm..." : "Nộp bài"}</span>
                        </button>
                      )}
                    </div>
                  )}
                </div>

                <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <Button variant="secondary" disabled={page === 0 || submitting} onClick={() => moveTo(page - 1)}>
                      <LuArrowLeft aria-hidden />
                      Trang trước
                    </Button>
                    {completed > 0 && (
                      <Button
                        type="button"
                        variant="secondary"
                        disabled={submitting}
                        onClick={requestRestart}
                        title="Xóa bản nháp đang chọn để làm lại từ câu 1"
                      >
                        <LuRotateCcw aria-hidden />
                        Làm lại
                      </Button>
                    )}
                  </div>

                  {(page === PAGE_COUNT - 1 || allCompleted) && (
                    <Button
                      type="button"
                      variant="secondary"
                      disabled={!draftLoaded || submitting}
                      onClick={() => setShowReview((open) => !open)}
                    >
                      <LuClipboardList aria-hidden />
                      {showReview ? "Quay về trang câu hỏi" : "Xem lại 50 câu trước khi nộp"}
                    </Button>
                  )}
                </div>
              </div>
            </form>
          </div>

          {/* Cột phải ghim cố định: Tiến độ trực quan + Bản đồ 10 trang */}
          <aside className="space-y-4 lg:sticky lg:top-24">
            <QuizProgressCard
              completedCount={completed}
              totalQuestions={BIGFIVE_QUESTIONS.length}
              page={page}
              pageCount={PAGE_COUNT}
              gridColsClass="grid-cols-5"
              mapLabel="Bản đồ 10 trang câu hỏi"
              disabled={!draftLoaded || submitting}
              statusNode={
                lastSavedAt !== null && completed > 0 ? (
                  <span className="mt-1 inline-flex items-center gap-1 text-xs font-semibold text-[#287E29] sm:text-sm">
                    <LuCheck className="size-4" aria-hidden />
                    Đã tự động lưu nháp
                  </span>
                ) : (
                  <span className="mt-1 block text-xs text-slate-500 sm:text-sm">Tự động lưu khi bạn chọn</span>
                )
              }
              isPageCompleted={(pageIndex) =>
                BIGFIVE_QUESTIONS.slice(pageIndex * PAGE_SIZE, (pageIndex + 1) * PAGE_SIZE).every((q) =>
                  Number.isInteger(answers[q.id]),
                )
              }
              isPageCurrent={(pageIndex) => pageIndex === page && !showReview}
              onSelectPage={(pageIndex) => moveTo(pageIndex)}
            />
          </aside>
        </div>
      </section>

      {/* PANEL 2: KẾT QUẢ BIG FIVE OCEAN (5 CHIỀU LIÊN TỤC + TÍCH HỢP HOLLAND ĐỘC LẬP) */}
      <section id="bigfive-panel-results" hidden={tab !== "results"}>
        {!store.hydrated ? (
          <div className="h-64 animate-pulse rounded-[24px] border border-[#CFDFE2] bg-white/80" />
        ) : activeResult ? (
          <div className="space-y-6">
            {/* Thanh lịch sử các lần làm bài (không ghi đè cũ) */}
            {historyItems.length > 0 && (
              <div className="rounded-2xl border border-[#CFDFE2] bg-white/95 px-4 py-3 shadow-2xs sm:px-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs font-extrabold text-[#073A3B] sm:text-sm">
                    <LuHistory className="size-4 text-[#287E29]" aria-hidden />
                    <span>Lịch sử làm bài Big Five của bạn ({historyItems.length} lần)</span>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {!store.user && (
                      <Link
                        href="/dang-nhap?next=/trac-nghiem/big-five"
                        className="text-xs font-bold text-[#287E29] hover:underline"
                      >
                        Đăng nhập để đồng bộ dài hạn vào hồ sơ
                      </Link>
                    )}
                    <button
                      type="button"
                      onClick={startNewAttempt}
                      className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#073A3B] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#0F4F50]"
                    >
                      <LuRotateCcw className="size-3.5 text-[#96D962]" aria-hidden />
                      <span>Làm lại bài mới</span>
                    </button>
                  </div>
                </div>

                <div className="mt-2.5 flex flex-wrap gap-2">
                  {historyItems.slice(0, 6).map((item, idx) => {
                    const selected = activeResult.resultId === item.id;
                    return (
                      <div
                        key={item.id}
                        className={cn(
                          "inline-flex items-center gap-1 rounded-xl border px-2.5 py-1 text-xs transition-colors",
                          selected
                            ? "border-[#41A336] bg-[#E8FAE8] font-bold text-[#073A3B]"
                            : "border-[#DCE8EA] bg-[#F8FBFC] text-slate-600 hover:border-[#8BD791]",
                        )}
                      >
                        <button
                          type="button"
                          disabled={loadingResultId === item.id}
                          onClick={() => void openSavedResult(item.id)}
                          className="cursor-pointer text-left"
                        >
                          <span className="font-mono font-extrabold text-[#073A3B]">
                            O{item.oceanRaw.O}·C{item.oceanRaw.C}·E{item.oceanRaw.E}·A{item.oceanRaw.A}·N{item.oceanRaw.N}
                          </span>
                          <span className="ml-1.5 text-[11px] text-slate-500">
                            {new Date(item.completedAt).toLocaleDateString("vi-VN")}
                            {idx === 0 ? " (Mới nhất)" : ""}
                          </span>
                        </button>
                        <button
                          type="button"
                          disabled={deletingId === item.id}
                          onClick={() => void handleDeleteHistoryItem(item.id)}
                          title="Xóa kết quả Big Five này"
                          aria-label={`Xóa kết quả ngày ${new Date(item.completedAt).toLocaleDateString("vi-VN")}`}
                          className="ml-1 cursor-pointer rounded p-0.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                        >
                          <LuTrash2 className="size-3" aria-hidden />
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Lưu ý nếu phát hiện cách trả lời lặp lại (IPIP Validity — không kết luận gian lận) */}
            {activeResult.validity.note && (
              <div className="flex items-start gap-3 rounded-2xl border border-amber-300 bg-amber-50/95 px-5 py-4 text-xs leading-relaxed text-amber-950 sm:text-sm">
                <LuInfo className="mt-0.5 size-5 shrink-0 text-amber-700" aria-hidden />
                <div>
                  <p className="font-bold">Lưu ý về độ lặp lại câu trả lời</p>
                  <p className="mt-1">{activeResult.validity.note}</p>
                </div>
              </div>
            )}

            {/* Tổng quan hồ sơ & Biểu đồ 5 chiều OCEAN (màu trung tính, không gán tốt/xấu) */}
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,0.8fr)]">
              <div className="rounded-[24px] border border-[#CFDFE2] bg-white/95 p-5 shadow-[0_12px_34px_rgba(7,58,59,0.06)] backdrop-blur-md sm:p-7">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E9F3F4] pb-4">
                  <div>
                    <h2 className="text-lg font-extrabold tracking-tight text-[#073A3B] sm:text-xl">
                      Biểu đồ 5 chiều tính cách Big Five (OCEAN)
                    </h2>
                    <p className="mt-0.5 text-xs text-slate-500">
                      Điểm chuẩn hóa 0–100 từ điểm thô 10–50 — đây là thang hiển thị tự đánh giá, <strong>không phải phân vị dân số</strong>.
                    </p>
                  </div>
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#EEF4F6] px-3 py-1 text-xs font-bold text-[#073A3B]">
                    <LuCheck className="size-3.5 text-[#287E29]" aria-hidden />
                    {new Date(activeResult.completedAt).toLocaleDateString("vi-VN")}
                  </span>
                </div>

                <div className="mt-5 space-y-5">
                  {OCEAN_ORDER.map((trait) => {
                    const meta = BIGFIVE_TRAIT_META[trait];
                    const rawVal = activeResult.oceanRaw[trait];
                    const normVal = activeResult.oceanNormalized[trait];
                    return (
                      <div key={trait}>
                        <div className="flex flex-wrap items-baseline justify-between gap-2 text-sm">
                          <div className="flex items-center gap-2">
                            <span className="inline-flex size-6 items-center justify-center rounded-md border border-[#0F4F50]/25 bg-[#F3F9FA] font-mono text-xs font-extrabold text-[#073A3B]">
                              {trait}
                            </span>
                            <div>
                              <h3 className="font-bold text-[#073A3B]">{meta.label}</h3>
                              <p className="text-[11px] text-slate-500">{meta.ipipOriginalScale}</p>
                            </div>
                          </div>
                          <div className="text-right tabular-nums">
                            <span className="text-sm font-extrabold text-[#073A3B]">{normVal}/100</span>
                            <span className="ml-2 text-xs text-slate-500">
                              (Thô: {rawVal}/{BIGFIVE_RAW_MAX})
                            </span>
                          </div>
                        </div>

                        {/* Thanh trung tính đồng màu + vạch trung điểm lý thuyết 50/100 (30/50) */}
                        <div className="relative mt-2">
                          <div
                            role="meter"
                            aria-label={`${meta.label} (${normVal} trên 100, điểm thô ${rawVal} trên 50)`}
                            aria-valuemin={0}
                            aria-valuemax={100}
                            aria-valuenow={normVal}
                            className="h-3 overflow-hidden rounded-full bg-[#E9F1F3]"
                          >
                            <div
                              className="h-full rounded-full bg-[#336570] transition-all"
                              style={{ width: `${Math.max(2, Math.min(100, normVal))}%` }}
                            />
                          </div>
                          <span
                            aria-hidden="true"
                            title="Trung điểm lý thuyết thang tự đánh giá (30/50 · 50/100)"
                            className="pointer-events-none absolute top-0 left-1/2 h-3 w-0.5 -translate-x-1/2 bg-[#073A3B]/35"
                          />
                        </div>
                        <div className="mt-1 flex items-center justify-between text-[11px] text-slate-400">
                          <span>10 (0/100)</span>
                          <span>Trung điểm thang: 30 (50/100)</span>
                          <span>50 (100/100)</span>
                        </div>
                      </div>
                    );
                  })}
                </div>

                <p className="mt-4 rounded-r-xl border-l-[3px] border-[#0F4F50] bg-[#F5F9FA] px-4 py-3 text-[13px] leading-relaxed text-slate-600 tabular-nums">
                  <strong className="text-[#073A3B]">Chi tiết quy đổi Emotional Stability → Neuroticism:</strong> Thang gốc IPIP-BFM-50 chấm Emotional Stability (ES) ={" "}
                  <strong className="font-bold text-[#073A3B]">{activeResult.rawScores.ES}/50</strong> (chuẩn hóa{" "}
                  <strong className="font-bold text-[#073A3B]">{activeResult.esNormalized}/100</strong>), quy đổi sang Neuroticism (N) = 60 −{" "}
                  {activeResult.rawScores.ES} ={" "}
                  <strong className="font-bold text-[#073A3B]">{activeResult.oceanRaw.N}/50</strong> (chuẩn hóa{" "}
                  <strong className="font-bold text-[#073A3B]">{activeResult.oceanNormalized.N}/100</strong>). Điểm cao hay thấp đều chỉ phản ánh vị trí trên chiều liên tục, không mang nghĩa tốt hay xấu.
                </p>
              </div>

              {/* Cột phải: Tóm tắt tổng quan + Lưu ý bắt buộc + Thao tác */}
              <div className="flex flex-col justify-between gap-6 rounded-[24px] border border-[#CFDFE2] bg-white/95 p-5 shadow-[0_12px_34px_rgba(7,58,59,0.06)] backdrop-blur-md sm:p-7">
                <div className="space-y-4">
                  <div className="border-b border-[#E9F3F4] pb-4">
                    <h2 className="text-lg font-extrabold tracking-tight text-[#073A3B] sm:text-xl">
                      Tổng quan hồ sơ tính cách
                    </h2>
                    <p className="mt-0.5 text-xs text-slate-500 tabular-nums">
                      Bộ câu hỏi IPIP-BFM-50 ({activeResult.answered} câu · thang thô {BIGFIVE_RAW_MIN}–{BIGFIVE_RAW_MAX})
                    </p>
                  </div>

                  <p className="text-[14.5px] leading-[1.65] text-slate-700">
                    Mô hình Big Five mô tả tính cách theo <strong className="font-bold text-[#073A3B]">5 chiều liên tục độc lập</strong> — không gom bạn vào một “nhóm tính cách cố định” hay chấm một tổng điểm chung. Mỗi cực của từng chiều đều có thế mạnh và bối cảnh phù hợp riêng trong học tập và cuộc sống.
                  </p>

                  <div className="rounded-r-xl border-l-[3px] border-[#0F4F50] bg-[#F5F9FA] px-4 py-3.5 text-[13.5px] leading-relaxed text-slate-700">
                    <strong className="block font-bold text-[#073A3B]">Lưu ý bắt buộc</strong>
                    <p className="mt-1">{MANDATORY_BIGFIVE_DISCLAIMER}</p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2.5 border-t border-[#E9F3F4] pt-4">
                  <Button variant="secondary" onClick={startNewAttempt}>
                    <LuRotateCcw aria-hidden />
                    Làm lại bài mới
                  </Button>
                  {store.user && (
                    <Link
                      href="/ho-so?tab=assessments"
                      className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-[#CFDFE2] bg-white px-4 py-2 text-sm font-bold text-[#073A3B] transition-colors hover:border-[#57D061] hover:bg-[#F4FFF4]"
                    >
                      <LuHistory className="size-4 text-[#287E29]" aria-hidden />
                      <span>Hồ sơ cá nhân</span>
                    </Link>
                  )}
                </div>
              </div>
            </div>

            {/* PHÂN TÍCH CÂN BẰNG 5 CHIỀU TÍNH CÁCH */}
            <section
              aria-labelledby="bigfive-traits-title"
              className="rounded-[24px] border border-[#CFDFE2] bg-white/95 p-5 shadow-[0_12px_34px_rgba(7,58,59,0.06)] sm:p-7"
            >
              <div className="border-b border-[#E9F3F4] pb-4">
                <h2 id="bigfive-traits-title" className="text-lg font-extrabold tracking-tight text-[#073A3B] sm:text-xl">
                  Phân tích tham khảo từng chiều tính cách
                </h2>
                <p className="mt-1 text-xs leading-relaxed text-slate-600 sm:text-sm">
                  Trình bày cân bằng hai phía của từng chiều tính cách cùng các gợi ý về phong cách học tập, môi trường và kỹ năng có thể rèn luyện (chưa có chuẩn dân số học sinh Việt Nam nên không xếp loại phần trăm dân số).
                </p>
              </div>

              <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2">
                {activeResult.interpretations.map((interp) => {
                  const meta = BIGFIVE_TRAIT_META[interp.trait];
                  return (
                    <article
                      key={interp.trait}
                      className="flex flex-col justify-between rounded-2xl border border-[#DCE8EA] bg-[#FBFDFE] p-4 sm:p-5"
                    >
                      <div className="space-y-2.5">
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div>
                            <h3 className="text-base font-extrabold text-[#073A3B]">
                              {interp.trait} — {meta.label}
                            </h3>
                            <p className="text-xs text-slate-500">{meta.ipipOriginalScale}</p>
                          </div>
                          <span className="shrink-0 rounded-lg border border-[#CFDFE2] bg-white px-2.5 py-1 font-mono text-xs font-extrabold text-[#073A3B] tabular-nums">
                            {interp.rawScore}/50 · {interp.normalizedScore}/100
                          </span>
                        </div>

                        <p className="text-xs font-semibold text-[#0F4F50]">{interp.scalePositionLabel}</p>
                        <p className="text-xs leading-relaxed text-slate-600 sm:text-sm">
                          <strong className="text-[#073A3B]">Ý nghĩa:</strong> {meta.meaning}
                        </p>
                        <p className="text-xs leading-relaxed text-slate-700 sm:text-sm">
                          <strong className="text-[#073A3B]">Xu hướng tham khảo:</strong> {interp.tendencyText}
                        </p>

                        <div className="rounded-xl border border-[#E4EFF1] bg-white p-3 text-xs leading-relaxed text-slate-600">
                          <p>
                            <strong className="text-[#073A3B]">Cân nhắc về học tập &amp; môi trường:</strong>{" "}
                            {interp.studyConsideration}
                          </p>
                          <p className="mt-1.5">
                            <strong className="text-[#073A3B]">Kỹ năng có thể rèn luyện:</strong>{" "}
                            {interp.skillSuggestion}
                          </p>
                        </div>
                      </div>

                      <p className="mt-3 border-t border-[#E9F3F4] pt-2.5 text-[11.5px] leading-relaxed text-slate-500">
                        {meta.cautionNote}
                      </p>
                    </article>
                  );
                })}
              </div>
            </section>

            {/* TÍCH HỢP VỚI HOLLAND RIASEC (PHÂN TÁCH VAI TRÒ RÕ RÀNG — KHÔNG TẠO % PHÙ HỢP TỪ BIG FIVE) */}
            <section
              aria-labelledby="bigfive-holland-integration-title"
              className="rounded-[24px] border border-[#CFDFE2] bg-white/95 p-5 shadow-[0_12px_34px_rgba(7,58,59,0.06)] sm:p-7"
            >
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#E9F3F4] pb-4">
                <div>
                  <h2
                    id="bigfive-holland-integration-title"
                    className="text-lg font-extrabold tracking-tight text-[#073A3B] sm:text-xl"
                  >
                    Kết hợp góc nhìn tính cách (Big Five) &amp; sở thích nghề nghiệp (Holland)
                  </h2>
                  <p className="mt-1 max-w-[78ch] text-xs leading-relaxed text-slate-600 sm:text-sm">
                    <strong>Holland RIASEC</strong> chịu trách nhiệm đối chiếu sở thích với nghề nghiệp O*NET và gợi ý ngành đào tạo có căn cứ; <strong>Big Five</strong> bổ sung góc nhìn về phong cách học tập và môi trường làm việc. Hệ thống không trộn điểm hay thay đổi thứ tự ngành từ Holland.
                  </p>
                </div>
                <Link
                  href="/trac-nghiem"
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-[#073A3B] px-4 py-2 text-xs font-bold text-white hover:bg-[#0F4F50]"
                >
                  <LuCompass className="size-4 text-[#96D962]" aria-hidden />
                  <span>{hollandContext?.hasHollandResult ? "Mở báo cáo Holland" : "Làm bài Holland (30 câu)"}</span>
                </Link>
              </div>

              {hollandContext?.hasHollandResult && hollandContext.latestHollandResult ? (
                <div className="mt-5 space-y-4">
                  <div className="rounded-2xl border border-[#C9F7CE] bg-[#F4FFF4] p-4 text-xs leading-relaxed text-slate-800 sm:text-sm">
                    <p className="font-bold text-[#073A3B]">
                      Bạn đã hoàn thành cả hai bài trắc nghiệm (Holland ngày{" "}
                      {new Date(hollandContext.latestHollandResult.completedAt).toLocaleDateString("vi-VN")}):
                    </p>
                    <p className="mt-1 text-slate-700">
                      {hollandContext.latestHollandResult.status === "INVALID_PROFILE"
                        ? "Lần làm bài Holland gần nhất của bạn chưa đủ phân hóa (6 nhóm điểm bằng nhau). Bạn có thể làm lại Holland để nhận danh sách ngành gợi ý."
                        : `Mã Holland tham khảo: ${hollandContext.latestHollandResult.code.join("")}. Danh sách ngành bên dưới được lấy nguyên bản từ thuật toán đối chiếu Pearson O*NET của Holland (không bị thay đổi bởi điểm Big Five).`}
                    </p>
                  </div>

                  {hollandContext.hollandVerifiedMajors.length > 0 && (
                    <div>
                      <p className="text-xs font-bold text-slate-600 uppercase">
                        Các ngành nổi bật từ kết quả Holland đã lưu (nguyên bản)
                      </p>
                      <div className="mt-2.5 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                        {hollandContext.hollandVerifiedMajors.map((item) => (
                          <Link
                            key={item.major.id}
                            href={`/nganh/${item.major.slug}`}
                            className="group rounded-xl border border-[#DCE8EA] bg-[#FBFDFE] p-3.5 transition-colors hover:border-[#57D061] hover:bg-[#F4FFF4]"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-mono text-[11px] font-bold text-slate-500">
                                Mã {item.major.code}
                              </span>
                              <span className="rounded-full bg-[#E8FAE8] px-2 py-0.5 text-[10.5px] font-bold text-[#1D6320]">
                                {item.similarityLabelVi}
                              </span>
                            </div>
                            <p className="mt-1.5 text-sm font-extrabold text-[#073A3B] group-hover:text-[#287E29]">
                              {item.major.name}
                            </p>
                            <p className="mt-1 line-clamp-2 text-[11.5px] text-slate-500">
                              Nguồn đề xuất: Holland O*NET ({item.basisOccupations[0]?.titleVi || item.basisOccupations[0]?.titleEn})
                            </p>
                          </Link>
                        ))}
                      </div>
                      <p className="mt-3 text-xs text-slate-600">
                        Khi tìm hiểu các ngành trên, hãy kết hợp đối chiếu thêm phong cách học tập từ hồ sơ Big Five, chương trình đào tạo thực tế, điểm chuẩn và học phí của từng trường.
                      </p>
                    </div>
                  )}
                </div>
              ) : (
                <div className="mt-5 rounded-2xl border border-[#DCE8EA] bg-[#F8FBFC] p-5 text-sm leading-relaxed text-slate-700">
                  <p className="font-bold text-[#073A3B]">
                    Bạn mới hoàn thành bài Big Five (tính cách) — chưa làm bài Holland RIASEC (sở thích nghề nghiệp).
                  </p>
                  <p className="mt-1.5 text-xs text-slate-600 sm:text-sm">
                    Big Five giúp bạn hiểu phong cách học tập, tương tác và quản lý công việc, nhưng <strong>không tự tạo danh sách hay phần trăm phù hợp ngành học</strong>. Nếu bạn muốn khám phá nghề nghiệp O*NET và danh mục ngành đại học có căn cứ đối chiếu sở thích, hãy làm thêm bài Holland Mini-IP 30 câu.
                  </p>
                  <div className="mt-4 flex flex-wrap items-center gap-2.5">
                    <Link
                      href="/trac-nghiem"
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[#073A3B] px-4 py-2.5 text-xs font-extrabold text-white hover:bg-[#0F4F50] sm:text-sm"
                    >
                      <LuCompass className="size-4 text-[#96D962]" aria-hidden />
                      <span>Khám phá sở thích nghề nghiệp (Holland 30 câu)</span>
                    </Link>
                    <Link
                      href="/nganh"
                      className="inline-flex items-center gap-1 rounded-xl border border-[#CFDFE2] bg-white px-4 py-2.5 text-xs font-bold text-[#073A3B] hover:border-[#57D061] hover:bg-[#F4FFF4] sm:text-sm"
                    >
                      <span>Chủ động xem danh mục ngành học</span>
                      <LuArrowUpRight className="size-3.5" aria-hidden />
                    </Link>
                  </div>
                </div>
              )}
            </section>
          </div>
        ) : (
          <div className="rounded-[24px] border border-[#CFDFE2] bg-white/95 p-8 text-center shadow-[0_12px_34px_rgba(7,58,59,0.06)] backdrop-blur-md sm:p-10">
            <h2 className="text-lg font-extrabold text-[#073A3B]">
              {completed > 0
                ? `Bạn đang làm dở (${completed}/${BIGFIVE_QUESTIONS.length} câu)`
                : "Bạn chưa hoàn thành bài trắc nghiệm Big Five"}
            </h2>
            <p className="mx-auto mt-1.5 max-w-md text-sm leading-relaxed text-slate-600">
              Hoàn thành 50 câu hỏi IPIP-BFM-50 để xem hồ sơ 5 chiều tính cách OCEAN (thang 10–50 và chuẩn hóa 0–100) cùng gợi ý phong cách học tập.
            </p>
            <Button className="mt-5" onClick={() => setTab("quiz")}>
              {completed > 0 ? "Tiếp tục làm bài" : "Bắt đầu làm bài"}
              <LuArrowRight aria-hidden />
            </Button>
          </div>
        )}
      </section>

      {/* NGUỒN TÀI LIỆU, GIẢI THÍCH QUY TẮC & GIẤY PHÉP SỬ DỤNG IPIP — BỐ CỤC ĐẶC TẢ SẠCH, KHÔNG ICON */}
      <footer
        aria-labelledby="bigfive-methodology-license-title"
        className="overflow-hidden rounded-[24px] border border-[#CFDFE2] bg-white/95 shadow-[0_12px_34px_rgba(7,58,59,0.05)] backdrop-blur-md"
      >
        <div className="flex flex-col gap-2 border-b border-[#E6EFF1] px-6 py-5 sm:flex-row sm:items-end sm:justify-between sm:px-8 sm:py-6">
          <div>
            <h2
              id="bigfive-methodology-license-title"
              className="text-lg font-extrabold tracking-tight text-[#073A3B] sm:text-xl"
            >
              Nguồn tài liệu, quy tắc chấm điểm &amp; giấy phép sử dụng (IPIP-BFM-50)
            </h2>
            <p className="mt-1 text-sm leading-relaxed text-slate-600">
              Vận hành hoàn toàn nội bộ theo khóa chấm điểm công bố của IPIP, không cần API Key và không dùng AI để chấm điểm.
            </p>
          </div>
          <p className="shrink-0 text-xs font-semibold text-slate-500 tabular-nums">
            IPIP-BFM-50 (50 câu) · Goldberg (1992) · Public Domain
          </p>
        </div>

        <div className="divide-y divide-[#E6EFF1]">
          {/* Mục 1: Nguồn tài liệu chính thức */}
          <section className="px-6 py-6 sm:px-8">
            <h3 className="text-[15px] font-bold tracking-tight text-[#073A3B] sm:text-base">
              1. Nguồn tài liệu chính thức
            </h3>
            <dl className="mt-4 divide-y divide-[#EFF5F6] border-t border-[#EFF5F6]">
              <div className="grid grid-cols-1 gap-1.5 py-3.5 sm:grid-cols-[210px_minmax(0,1fr)] sm:gap-8">
                <dt className="text-[13px] font-semibold text-[#073A3B]">Bộ thang đo IPIP gốc</dt>
                <dd className="max-w-[72ch] text-sm leading-relaxed text-slate-600">
                  <p>
                    International Personality Item Pool (IPIP) — bộ 50 câu đại diện Big-Five Factor Markers (Goldberg, 1992), dùng phiên bản khóa 10 câu cho mỗi nhóm.
                  </p>
                  <div className="mt-1.5 flex flex-wrap gap-x-5 gap-y-1 text-[13px]">
                    <a
                      href={IPIP_HOME_URL}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-semibold text-[#287E29] underline decoration-[#287E29]/40 underline-offset-4 transition-colors hover:text-[#073A3B] hover:decoration-[#073A3B]"
                    >
                      Trang chủ IPIP
                    </a>
                    <a
                      href={IPIP_SCALE_50_URL}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-semibold text-[#287E29] underline decoration-[#287E29]/40 underline-offset-4 transition-colors hover:text-[#073A3B] hover:decoration-[#073A3B]"
                    >
                      Bộ mẫu 50 câu (IPIP-BFM-50)
                    </a>
                    <a
                      href={IPIP_KEY_URL}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-semibold text-[#287E29] underline decoration-[#287E29]/40 underline-offset-4 transition-colors hover:text-[#073A3B] hover:decoration-[#073A3B]"
                    >
                      Khóa chấm 10 câu mỗi nhóm
                    </a>
                  </div>
                </dd>
              </div>

              <div className="grid grid-cols-1 gap-1.5 py-3.5 sm:grid-cols-[210px_minmax(0,1fr)] sm:gap-8">
                <dt className="text-[13px] font-semibold text-[#073A3B]">Tài liệu hướng dẫn IPIP</dt>
                <dd className="max-w-[72ch] text-sm leading-relaxed text-slate-600">
                  <div className="flex flex-wrap gap-x-5 gap-y-1.5 text-[13px]">
                    <a
                      href={IPIP_SCORING_URL}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-semibold text-[#287E29] underline decoration-[#287E29]/40 underline-offset-4 transition-colors hover:text-[#073A3B] hover:decoration-[#073A3B]"
                    >
                      Hướng dẫn chấm điểm (Scoring)
                    </a>
                    <a
                      href={IPIP_INTERPRET_URL}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-semibold text-[#287E29] underline decoration-[#287E29]/40 underline-offset-4 transition-colors hover:text-[#073A3B] hover:decoration-[#073A3B]"
                    >
                      Nguyên tắc diễn giải
                    </a>
                    <a
                      href={IPIP_NORMS_URL}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-semibold text-[#287E29] underline decoration-[#287E29]/40 underline-offset-4 transition-colors hover:text-[#073A3B] hover:decoration-[#073A3B]"
                    >
                      Chuẩn tham chiếu (Norms)
                    </a>
                    <a
                      href={IPIP_VALIDITY_URL}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-semibold text-[#287E29] underline decoration-[#287E29]/40 underline-offset-4 transition-colors hover:text-[#073A3B] hover:decoration-[#073A3B]"
                    >
                      Kiểm tra lặp đáp án (Validity)
                    </a>
                    <a
                      href={IPIP_CITATION_URL}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-semibold text-[#287E29] underline decoration-[#287E29]/40 underline-offset-4 transition-colors hover:text-[#073A3B] hover:decoration-[#073A3B]"
                    >
                      Quy cách trích dẫn
                    </a>
                  </div>
                </dd>
              </div>

              <div className="grid grid-cols-1 gap-1.5 py-3.5 sm:grid-cols-[210px_minmax(0,1fr)] sm:gap-8">
                <dt className="text-[13px] font-semibold text-[#073A3B]">Nghiên cứu tham chiếu</dt>
                <dd className="max-w-[72ch] text-sm leading-relaxed text-slate-600">
                  Goldberg (1992, Psychological Assessment); Goldberg et al. (2006, Journal of Research in Personality); Hurtado Rúa, Stead &amp; Poklar (2019,{" "}
                  <a
                    href={BIGFIVE_RIASEC_META_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-semibold text-[#287E29] underline decoration-[#287E29]/40 underline-offset-4 transition-colors hover:text-[#073A3B] hover:decoration-[#073A3B]"
                  >
                    Meta-Analysis Big Five–RIASEC
                  </a>
                  ).
                </dd>
              </div>
            </dl>
          </section>

          {/* Mục 2: Giải thích quy tắc chấm điểm & diễn giải */}
          <section className="px-6 py-6 sm:px-8">
            <h3 className="text-[15px] font-bold tracking-tight text-[#073A3B] sm:text-base">
              2. Quy tắc chấm điểm &amp; diễn giải
            </h3>
            <dl className="mt-4 divide-y divide-[#EFF5F6] border-t border-[#EFF5F6]">
              <div className="grid grid-cols-1 gap-1.5 py-3.5 sm:grid-cols-[210px_minmax(0,1fr)] sm:gap-8">
                <dt className="text-[13px] font-semibold text-[#073A3B]">Thang Likert &amp; đảo điểm</dt>
                <dd className="max-w-[72ch] text-sm leading-relaxed text-slate-600 tabular-nums">
                  Bộ 50 câu chia đều 10 câu cho mỗi nhóm, gồm 26 câu thuận (+) giữ nguyên điểm 1 đến 5 và 24 câu nghịch (−) đảo điểm theo công thức (6 − điểm chọn). Tổng điểm thô mỗi nhóm từ 10 đến 50, trung điểm lý thuyết là 30.
                </dd>
              </div>

              <div className="grid grid-cols-1 gap-1.5 py-3.5 sm:grid-cols-[210px_minmax(0,1fr)] sm:gap-8">
                <dt className="text-[13px] font-semibold text-[#073A3B]">Quy đổi ES sang Neuroticism</dt>
                <dd className="max-w-[72ch] text-sm leading-relaxed text-slate-600 tabular-nums">
                  Bộ gốc IPIP chấm thang Emotional Stability (ES). Để hiển thị thống nhất theo 5 chữ cái OCEAN, hệ thống tính N = 60 − ES (không đảo hai lần và không tách thành hai thang độc lập).
                </dd>
              </div>

              <div className="grid grid-cols-1 gap-1.5 py-3.5 sm:grid-cols-[210px_minmax(0,1fr)] sm:gap-8">
                <dt className="text-[13px] font-semibold text-[#073A3B]">Chuẩn hóa hiển thị 0–100</dt>
                <dd className="max-w-[72ch] text-sm leading-relaxed text-slate-600 tabular-nums">
                  Tính theo công thức Min-Max: (Điểm thô − 10) / 40 × 100 (tức 10 thành 0, 30 thành 50 và 50 thành 100). Chỉ phục vụ trực quan hóa biểu đồ, không phải phân vị dân số hay phần trăm phù hợp ngành.
                </dd>
              </div>

              <div className="grid grid-cols-1 gap-1.5 py-3.5 sm:grid-cols-[210px_minmax(0,1fr)] sm:gap-8">
                <dt className="text-[13px] font-semibold text-[#073A3B]">Độc lập với hướng nghiệp</dt>
                <dd className="max-w-[72ch] text-sm leading-relaxed text-slate-600">
                  Đánh giá tính cách theo 5 chiều liên tục, không phân loại con người cứng nhắc, không gán vector OCEAN cho ngành đại học và không làm thay đổi kết quả đối chiếu ngành của Holland RIASEC.
                </dd>
              </div>
            </dl>
          </section>

          {/* Mục 3: Giấy phép sử dụng & tính khoa học */}
          <section className="px-6 py-6 sm:px-8">
            <h3 className="text-[15px] font-bold tracking-tight text-[#073A3B] sm:text-base">
              3. Giấy phép sử dụng &amp; tính khoa học
            </h3>
            <dl className="mt-4 divide-y divide-[#EFF5F6] border-t border-[#EFF5F6]">
              <div className="grid grid-cols-1 gap-1.5 py-3.5 sm:grid-cols-[210px_minmax(0,1fr)] sm:gap-8">
                <dt className="text-[13px] font-semibold text-[#073A3B]">Phạm vi công cộng (Public Domain)</dt>
                <dd className="max-w-[72ch] text-sm leading-relaxed text-slate-600">
                  Các câu hỏi và khóa chấm điểm IPIP thuộc phạm vi công cộng theo{" "}
                  <a
                    href={IPIP_PERMISSION_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-semibold text-[#287E29] underline decoration-[#287E29]/40 underline-offset-4 transition-colors hover:text-[#073A3B] hover:decoration-[#073A3B]"
                  >
                    IPIP Permission Policy
                  </a>
                  , được phép sử dụng, sao chép, dịch thuật và tích hợp miễn phí cho cả mục đích phi thương mại lẫn thương mại mà không cần API Key.
                </dd>
              </div>

              <div className="grid grid-cols-1 gap-1.5 py-3.5 sm:grid-cols-[210px_minmax(0,1fr)] sm:gap-8">
                <dt className="text-[13px] font-semibold text-[#073A3B]">Trích dẫn nguồn chuẩn</dt>
                <dd className="max-w-[72ch] text-sm leading-relaxed text-slate-600">
                  “{MANDATORY_IPIP_ATTRIBUTION}”
                </dd>
              </div>

              <div className="grid grid-cols-1 gap-1.5 py-3.5 sm:grid-cols-[210px_minmax(0,1fr)] sm:gap-8">
                <dt className="text-[13px] font-semibold text-[#073A3B]">Phân biệt &amp; giới hạn kiểm định</dt>
                <dd className="max-w-[72ch] text-sm leading-relaxed text-slate-600">
                  IPIP-BFM-50 là phiên bản phạm vi công cộng cho Big-Five Factor Markers (Goldberg, 1992), tách biệt với các bộ trắc nghiệm thương mại như NEO PI-R hay NEO-PI-3 và không được IPIP chứng nhận. Bản dịch tiếng Việt hiện <strong>chưa trải qua kiểm định chuẩn hóa tâm lý học trên mẫu học sinh Việt Nam</strong>.
                </dd>
              </div>
            </dl>
          </section>
        </div>

        <div className="border-t border-[#E6EFF1] bg-[#F7FBF8] px-6 py-4 sm:px-8">
          <p className="max-w-[78ch] border-l-2 border-[#287E29] pl-3.5 text-[13px] leading-relaxed font-medium text-[#073A3B] sm:text-sm">
            <strong className="font-bold">Lưu ý bắt buộc:</strong> “{MANDATORY_BIGFIVE_DISCLAIMER}”
          </p>
        </div>
      </footer>

      <ConfirmRestartDialog
        open={confirmRestartOpen}
        description="Các lựa chọn đang làm dở ở lượt hiện tại sẽ được xóa để bạn bắt đầu lại từ câu 1. Các kết quả Big Five đã nộp trước đó vẫn được giữ nguyên trong lịch sử."
        onCancel={() => setConfirmRestartOpen(false)}
        onConfirm={startNewAttempt}
      />
    </div>
  );
}
