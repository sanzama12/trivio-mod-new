
"use client";

import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { LuArrowLeft, LuArrowRight, LuBookmarkCheck, LuCheck, LuClipboardList, LuPencil, LuRotateCcw } from "react-icons/lu";
import { RIASEC_INFO, RIASEC_ORDER } from "@/domain/riasec";
import { RIASEC_ANSWERS, RIASEC_QUESTIONS, RIASEC_SOURCE_URL } from "@/domain/riasec-questions";
import { scoreAnswers, type QuizAnswers } from "@/services/riasec.service";
import {
  countCompletedAnswers,
  firstIncompletePage,
  sanitizeDraftAnswers,
} from "@/services/riasec-draft";
import { useTrovio } from "@/stores/trovio-store";
import { cn } from "@/lib/cn";
import { Button } from "@/components/ui/button";
import type { RiasecStudyGroup } from "@/domain/riasec-guidance";
import type { RiasecResult, RiasecType } from "@/domain/types";
import { RiasecStudyGuidance } from "./riasec-study-guidance";
import { RiasecMajorSuggestions } from "./riasec-major-suggestions";
import { RiasecResultCard } from "./riasec-result-card";

const PAGE_SIZE = 6;
const PAGE_COUNT = RIASEC_QUESTIONS.length / PAGE_SIZE;

const INTEREST_ACTIVITY: Record<RiasecType, string> = {
  R: "thực hành và kỹ thuật",
  I: "tìm hiểu và phân tích",
  A: "sáng tạo và thể hiện ý tưởng",
  S: "hỗ trợ và làm việc với người khác",
  E: "thuyết phục và dẫn dắt",
  C: "sắp xếp thông tin và làm việc theo quy trình",
};

function InterestSummary({ result }: { result: RiasecResult }) {
  if (result.isFlatProfile) {
    return <div className="mt-5 border-l-4 border-amber-500 bg-amber-50 px-4 py-3 text-sm leading-6 text-amber-950">
      <h3 className="font-bold">Chưa có nhóm sở thích nổi trội</h3>
      <p>Điểm sáu nhóm khá gần nhau. Hãy tìm hiểu nhiều nhóm ngành và đối chiếu thêm môn học, trải nghiệm thực tế.</p>
    </div>;
  }

  const [first, second, third] = result.ranking;
  const score = (type: RiasecType) => result.percents[type].toLocaleString("vi-VN");
  const tiedTypes = result.tiedDimensions ?? [];
  const tied = tiedTypes.length > 1;
  const hasSecond = result.percents[second] > 0;
  const hasThird = result.percents[third] > 0;

  return <div className="mt-5 border-l-4 border-primary-600 bg-primary-50/60 px-4 py-3 text-sm leading-6 text-slate-800">
    <h3 className="font-bold text-slate-950">{tied ? `Nghiêng về ${tiedTypes.map((type) => RIASEC_INFO[type].label).join(" và ")}` : hasSecond ? `Nghiêng về ${RIASEC_INFO[first].label}, tiếp đến ${RIASEC_INFO[second].label}` : `Nghiêng về ${RIASEC_INFO[first].label}`}</h3>
    <p className="mt-1">Điểm cao nhất: {RIASEC_INFO[first].label} {score(first)}/100{hasSecond && `; tiếp đến ${RIASEC_INFO[second].label} ${score(second)}/100`}{hasThird && ` và ${RIASEC_INFO[third].label} ${score(third)}/100`}.{tied && " Hai nhóm đứng đầu có điểm gần nhau."}</p>
    <p className="mt-1">Bạn thể hiện hứng thú với hoạt động {INTEREST_ACTIVITY[first]}{hasSecond && ` và ${INTEREST_ACTIVITY[second]}`}. Đây là sở thích tự đánh giá, không đo năng lực hay kết luận ngành nào chắc chắn hợp với bạn.</p>
    <a href="#quiz-major-title" className="mt-2 inline-flex items-center gap-1 font-semibold text-primary-700 hover:underline">Xem ngành học nên tìm hiểu <LuArrowRight className="size-4" aria-hidden /></a>
  </div>;
}

export function RiasecQuiz({ groups }: { groups: RiasecStudyGroup[] }) {
  const store = useTrovio();
  const [answers, setAnswers] = useState<QuizAnswers>({});
  const [page, setPage] = useState(0);
  const [tab, setTab] = useState<"quiz" | "results">("quiz");
  const [error, setError] = useState("");
  const [loadedKey, setLoadedKey] = useState<string | null>(null);
  const [restoredCount, setRestoredCount] = useState(0);
  const [migratedFromGuest, setMigratedFromGuest] = useState(false);
  const [lastSavedAt, setLastSavedAt] = useState<number | null>(null);
  const [submittedAnswers, setSubmittedAnswers] = useState<QuizAnswers | null>(null);
  const [editingSubmitted, setEditingSubmitted] = useState(false);
  const [showReview, setShowReview] = useState(false);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const latestDraftRef = useRef<{ answers: QuizAnswers; page: number }>({ answers: {}, page: 0 });
  const skipFlushRef = useRef(false);
  const saveTimerRef = useRef<number | null>(null);
  const storeRef = useRef(store);
  storeRef.current = store;

  const userId = store.user?.id ?? null;
  const draftKey = userId ?? "guest";
  const draftLoaded = store.hydrated && loadedKey === draftKey;
  const result = store.riasec;
  const completed = countCompletedAnswers(answers);
  const currentQuestions = RIASEC_QUESTIONS.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE);
  const incompletePage = firstIncompletePage(answers, PAGE_SIZE);

  useEffect(() => {
    if (!store.hydrated) return;
    let cancelled = false;

    const loadFromDatabase = async () => {
      try {
        const res = await fetch("/api/quiz/draft", { cache: "no-store" });
        const data = (await res.json().catch(() => null)) as {
          ok?: boolean;
          draft?: { answers?: unknown; page?: number; updatedAt?: number } | null;
          submittedAnswers?: unknown;
          result?: RiasecResult | null;
          migratedFromGuest?: boolean;
        } | null;
        if (cancelled) return;

        const nextAnswers = data?.ok && data.draft ? sanitizeDraftAnswers(data.draft.answers) : {};
        const nextPage =
          data?.ok && data.draft && Number.isInteger(data.draft.page)
            ? Math.max(0, Math.min(PAGE_COUNT - 1, data.draft.page ?? 0))
            : 0;
        const cleanSub = data?.ok && data.submittedAnswers ? sanitizeDraftAnswers(data.submittedAnswers) : null;
        const lastSubmitted = cleanSub && countCompletedAnswers(cleanSub) === RIASEC_QUESTIONS.length ? cleanSub : null;
        const dbResult = data?.ok ? (data.result ?? null) : null;
        const effectiveResult = storeRef.current.riasec ?? dbResult;

        if (!storeRef.current.riasec && dbResult) {
          storeRef.current.setRiasec(dbResult);
        }

        const restored = countCompletedAnswers(nextAnswers);
        const isResumingEdit = restored > 0 && lastSubmitted !== null && effectiveResult !== null;

        skipFlushRef.current = false;
        latestDraftRef.current = { answers: nextAnswers, page: nextPage };
        setAnswers(nextAnswers);
        setPage(nextPage);
        setSubmittedAnswers(lastSubmitted);
        setEditingSubmitted(isResumingEdit);
        setShowReview(false);
        setRestoredCount(isResumingEdit ? 0 : restored);
        setMigratedFromGuest(Boolean(data?.migratedFromGuest));
        setLastSavedAt(restored > 0 || nextPage > 0 ? (data?.draft?.updatedAt || Date.now()) : null);
        setLoadedKey(draftKey);

        if (restored > 0) {
          setTab("quiz");
        } else if (effectiveResult) {
          setTab("results");
        }
      } catch {
        if (cancelled) return;
        setLoadedKey(draftKey);
        if (storeRef.current.riasec) setTab("results");
      }
    };

    void loadFromDatabase();
    return () => {
      cancelled = true;
    };
  }, [store.hydrated, draftKey]);

  const sendDraftSave = useCallback(
    (nextAnswers: QuizAnswers, nextPage: number, keepalive = false) => {
      if (!draftLoaded) return;
      const now = Date.now();
      skipFlushRef.current = false;
      void fetch("/api/quiz/draft", {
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
    (nextAnswers: QuizAnswers, nextPage: number, immediate = false) => {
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
      const { answers: currentAnswers, page: currentPage } = latestDraftRef.current;
      if (countCompletedAnswers(currentAnswers) === 0 && currentPage <= 0) return;
      sendDraftSave(currentAnswers, currentPage, true);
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
    persistDraft(latestDraftRef.current.answers, nextPage, true);
    if (focusQuestionId) {
      requestAnimationFrame(() => document.getElementById(`answer-${focusQuestionId}-0`)?.focus());
    } else {
      headingRef.current?.focus();
    }
  };

  const selectAnswer = (questionId: string, value: number) => {
    const nextAnswers: QuizAnswers = { ...latestDraftRef.current.answers, [questionId]: value };
    setAnswers(nextAnswers);
    setError("");
    persistDraft(nextAnswers, page, false);
  };

  const submitPage = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const missing = currentQuestions.find((question) => !Number.isInteger(answers[question.id]));
    if (missing) {
      setShowReview(false);
      setError("Bạn hãy chọn mức độ hứng thú cho mỗi hoạt động trên trang này.");
      document.getElementById(`answer-${missing.id}-0`)?.focus();
      return;
    }
    if (page < PAGE_COUNT - 1) { moveTo(page + 1); return; }
    const scored = scoreAnswers(answers);
    if (!scored) {
      const index = RIASEC_QUESTIONS.findIndex((question) => !Number.isInteger(answers[question.id]));
      moveTo(Math.max(0, Math.floor(index / PAGE_SIZE)));
      setError("Bạn cần hoàn thành đủ 60 câu để xem kết quả.");
      return;
    }
    const cleanSubmitted = sanitizeDraftAnswers(answers);
    skipFlushRef.current = true;
    if (saveTimerRef.current !== null) {
      window.clearTimeout(saveTimerRef.current);
      saveTimerRef.current = null;
    }
    void fetch("/api/quiz/draft", {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ draft: null, submittedAnswers: cleanSubmitted }),
    }).catch(() => undefined);
    latestDraftRef.current = { answers: {}, page: 0 };
    setSubmittedAnswers(cleanSubmitted);
    setAnswers({});
    setPage(0);
    setRestoredCount(0);
    setMigratedFromGuest(false);
    setEditingSubmitted(false);
    setShowReview(false);
    setLastSavedAt(null);
    store.setRiasec(scored);
    setTab("results");
  };

  const editSubmittedAnswers = () => {
    if (!submittedAnswers) return;
    const lastPage = PAGE_COUNT - 1;
    skipFlushRef.current = false;
    latestDraftRef.current = { answers: submittedAnswers, page: lastPage };
    persistDraft(submittedAnswers, lastPage, true);
    setAnswers(submittedAnswers);
    setPage(lastPage);
    setError("");
    setRestoredCount(0);
    setEditingSubmitted(true);
    setShowReview(false);
    setTab("quiz");
    requestAnimationFrame(() => headingRef.current?.focus());
  };

  const cancelEditingSubmitted = () => {
    skipFlushRef.current = true;
    if (saveTimerRef.current !== null) {
      window.clearTimeout(saveTimerRef.current);
      saveTimerRef.current = null;
    }
    void fetch("/api/quiz/draft", { method: "DELETE" }).catch(() => undefined);
    latestDraftRef.current = { answers: {}, page: 0 };
    setAnswers({});
    setPage(0);
    setError("");
    setEditingSubmitted(false);
    setShowReview(false);
    setLastSavedAt(null);
    setTab("results");
  };

  const restart = () => {
    skipFlushRef.current = true;
    if (saveTimerRef.current !== null) {
      window.clearTimeout(saveTimerRef.current);
      saveTimerRef.current = null;
    }
    void fetch("/api/quiz/draft?scope=all", { method: "DELETE" }).catch(() => undefined);
    latestDraftRef.current = { answers: {}, page: 0 };
    setSubmittedAnswers(null);
    setAnswers({});
    setPage(0);
    setError("");
    setRestoredCount(0);
    setMigratedFromGuest(false);
    setEditingSubmitted(false);
    setShowReview(false);
    setLastSavedAt(null);
    setTab("quiz");
  };

  return (
    <div className="mt-7">
      <div role="tablist" aria-label="Trắc nghiệm và kết quả" className="flex gap-1 rounded-xl border border-slate-200 bg-white p-1 sm:w-fit">
        {([
          { id: "quiz", label: "Làm trắc nghiệm" },
          { id: "results", label: "Kết quả & gợi ý" },
        ] as const).map((item) => (
          <button key={item.id} id={`riasec-tab-${item.id}`} type="button" role="tab" aria-selected={tab === item.id}
            aria-controls={`riasec-panel-${item.id}`} tabIndex={tab === item.id ? 0 : -1}
            onClick={() => setTab(item.id)}
            onKeyDown={(event) => {
              if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
              event.preventDefault();
              const next = event.key === "Home" ? "quiz" : event.key === "End" ? "results" : tab === "quiz" ? "results" : "quiz";
              setTab(next);
              document.getElementById(`riasec-tab-${next}`)?.focus();
            }}
            className={cn("min-h-11 flex-1 rounded-lg px-3 py-2 text-sm font-semibold transition-colors sm:px-5", tab === item.id ? "bg-primary-600 text-white" : "text-slate-600 hover:bg-slate-50")}>
            {item.label}
          </button>
        ))}
      </div>

      <section id="riasec-panel-quiz" role="tabpanel" aria-labelledby="riasec-tab-quiz" hidden={tab !== "quiz"} className="mt-5 max-w-4xl">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-7">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 ref={headingRef} tabIndex={-1} className="text-xl font-bold text-slate-900 focus:outline-none">Bạn muốn thực hiện những hoạt động này ở mức nào?</h2>
            <div className="flex flex-wrap items-center gap-2">
              {lastSavedAt !== null && completed > 0 && (
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-700">
                  <LuCheck className="size-3.5" aria-hidden />
                  Đã tự động lưu
                </span>
              )}
              <span className="text-sm font-semibold text-primary-700">{completed}/60 câu</span>
            </div>
          </div>
          <p className="mt-2 text-sm leading-relaxed text-slate-600">Chọn theo mức độ yêu thích của bạn khi có cơ hội trải nghiệm. Kết quả đang làm dở được tự động lưu trực tiếp vào cơ sở dữ liệu qua API để lần sau vào lại bạn làm tiếp không cần làm từ đầu.</p>
          {restoredCount > 0 && restoredCount < RIASEC_QUESTIONS.length && (
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#C9F7CE] bg-[#F7FFF0] px-4 py-3 text-sm text-[#073A3B]">
              <div className="flex items-start gap-2.5">
                <LuBookmarkCheck className="mt-0.5 size-4 shrink-0 text-[#287E29]" aria-hidden />
                <div>
                  <p className="font-semibold">
                    Đã khôi phục tiến độ làm dở ({restoredCount}/60 câu)
                    {migratedFromGuest ? " từ phiên khách trước đó" : ""}.
                  </p>
                  <p className="mt-0.5 text-xs text-[#287E29]">
                    Bạn đang ở Trang {page + 1}/{PAGE_COUNT}. Tiếp tục chọn đáp án để hoàn thành bài trắc nghiệm.
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {incompletePage !== page && (
                  <button
                    type="button"
                    onClick={() => moveTo(incompletePage)}
                    className="rounded-lg border border-[#C9F7CE] bg-white px-3 py-1.5 text-xs font-semibold text-[#287E29] transition hover:bg-[#E8FAE8]"
                  >
                    Đến trang chưa làm ({incompletePage + 1})
                  </button>
                )}
                <button
                  type="button"
                  onClick={restart}
                  className="inline-flex items-center gap-1 rounded-lg border border-[#CFDFE2] bg-white px-3 py-1.5 text-xs font-semibold text-[#073A3B] transition hover:bg-[#F3F9FA]"
                >
                  <LuRotateCcw className="size-3.5" aria-hidden />
                  Làm lại từ đầu
                </button>
              </div>
            </div>
          )}
          {editingSubmitted && result && (
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50/80 px-4 py-3 text-sm text-amber-950">
              <div className="flex items-start gap-2.5">
                <LuPencil className="mt-0.5 size-4 shrink-0 text-amber-700" aria-hidden />
                <div>
                  <p className="font-semibold">Đang chỉnh sửa câu trả lời đã nộp</p>
                  <p className="mt-0.5 text-xs text-amber-900">
                    Bạn đang ở Trang {page + 1}/{PAGE_COUNT}. Hãy sửa câu chọn nhầm ở trang này hoặc chọn trang bất kỳ bên dưới, rồi bấm <strong>Cập nhật kết quả</strong>.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={cancelEditingSubmitted}
                className="rounded-lg border border-amber-300 bg-white px-3 py-1.5 text-xs font-semibold text-amber-900 transition hover:bg-amber-100"
              >
                Quay lại kết quả
              </button>
            </div>
          )}
          <progress value={completed} max={60} aria-label="Tiến độ trả lời trắc nghiệm" className="mt-4 h-2 w-full accent-primary-600" />
          <div className="mt-3 flex flex-wrap items-center gap-1.5" role="group" aria-label="Chọn nhanh trang câu hỏi để kiểm tra hoặc sửa">
            <span className="mr-1 text-xs font-medium text-slate-500">Trang:</span>
            {Array.from({ length: PAGE_COUNT }, (_, pageIndex) => {
              const pageQuestions = RIASEC_QUESTIONS.slice(pageIndex * PAGE_SIZE, (pageIndex + 1) * PAGE_SIZE);
              const pageDone = pageQuestions.every((question) => Number.isInteger(answers[question.id]));
              const isCurrent = pageIndex === page && !showReview;
              return (
                <button
                  key={pageIndex}
                  type="button"
                  disabled={!draftLoaded}
                  onClick={() => moveTo(pageIndex)}
                  aria-current={isCurrent ? "page" : undefined}
                  title={`Chuyển tới trang ${pageIndex + 1}${pageDone ? " (đã trả lời đủ)" : ""}`}
                  className={cn(
                    "inline-flex h-8 min-w-8 items-center justify-center gap-1 rounded-lg border px-2 text-xs font-semibold transition-colors",
                    isCurrent
                      ? "border-primary-600 bg-primary-600 text-white"
                      : pageDone
                        ? "border-emerald-200 bg-emerald-50 text-emerald-800 hover:border-emerald-300 hover:bg-emerald-100"
                        : "border-slate-200 bg-white text-slate-600 hover:border-primary-300 hover:bg-slate-50",
                  )}
                >
                  {pageIndex + 1}
                  {pageDone && !isCurrent && <LuCheck className="size-3" aria-hidden />}
                </button>
              );
            })}
          </div>
          <form onSubmit={submitPage} className="mt-5">
            {showReview ? (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#CFDFE2] bg-[#F3F9FA] px-4 py-3">
                  <div>
                    <h3 className="text-sm font-bold text-[#073A3B]">Kiểm tra lại đáp án trước khi nộp ({completed}/60 câu)</h3>
                    <p className="text-xs text-slate-600">Bấm nút Sửa ở bất kỳ câu nào nếu muốn đổi lại lựa chọn trước khi nộp bài.</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowReview(false)}
                    className="rounded-lg border border-[#CFDFE2] bg-white px-3 py-1.5 text-xs font-semibold text-[#073A3B] hover:bg-[#E8F1F2]"
                  >
                    Đóng xem lại
                  </button>
                </div>
                <div className="max-h-[420px] space-y-2 overflow-y-auto pr-1">
                  {RIASEC_QUESTIONS.map((question, index) => {
                    const value = answers[question.id];
                    const optionLabel = RIASEC_ANSWERS.find((item) => item.value === value)?.label ?? "Chưa chọn";
                    const targetPage = Math.floor(index / PAGE_SIZE);
                    return (
                      <div key={question.id} className="flex items-center justify-between gap-3 rounded-lg border border-slate-200 bg-slate-50/60 px-3 py-2 text-xs sm:text-sm">
                        <div className="min-w-0 flex-1">
                          <span className="font-semibold text-slate-800">{index + 1}. {question.text}</span>
                          <p className={cn("mt-0.5 text-xs font-medium", Number.isInteger(value) ? "text-primary-700" : "text-danger-700")}>
                            Đã chọn: {optionLabel}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => moveTo(targetPage, question.id)}
                          className="inline-flex shrink-0 items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 hover:border-primary-300 hover:text-primary-700"
                        >
                          <LuPencil className="size-3" aria-hidden />
                          Sửa
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            ) : (
              <div className="space-y-6">
                {currentQuestions.map((question, index) => (
                  <fieldset key={question.id}>
                    <legend className="mb-3 text-sm font-semibold leading-relaxed text-slate-800">{page * PAGE_SIZE + index + 1}. {question.text}</legend>
                    <div className="grid grid-cols-5 gap-1.5 sm:gap-2">
                      {RIASEC_ANSWERS.map((option) => (
                        <label key={option.value} className="min-w-0 cursor-pointer">
                          <input id={`answer-${question.id}-${option.value}`} type="radio" name={question.id} value={option.value}
                            checked={answers[question.id] === option.value} disabled={!draftLoaded}
                            onChange={() => selectAnswer(question.id, option.value)}
                            className="peer sr-only" />
                          <span className="flex min-h-12 items-center justify-center rounded-lg border border-slate-200 px-1 py-2 text-center text-[11px] leading-snug text-slate-600 transition-colors hover:border-primary-300 peer-checked:border-primary-600 peer-checked:bg-primary-50 peer-checked:font-bold peer-checked:text-primary-800 peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-primary-600 sm:text-sm">{option.label}</span>
                        </label>
                      ))}
                    </div>
                  </fieldset>
                ))}
              </div>
            )}
            {error && <p role="alert" className="mt-4 text-sm font-medium text-danger-700">{error}</p>}
            <div className="mt-7 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-5">
              <div className="flex flex-wrap items-center gap-2">
                <Button variant="secondary" disabled={page === 0} onClick={() => moveTo(page - 1)}><LuArrowLeft aria-hidden />Quay lại</Button>
                {completed > 0 && (
                  <Button type="button" variant="secondary" onClick={restart} title="Xóa câu trả lời đang lưu tạm để làm lại">
                    <LuRotateCcw aria-hidden />
                    Làm lại
                  </Button>
                )}
              </div>
              <span className="text-sm text-slate-500">Trang {page + 1}/{PAGE_COUNT}</span>
              <div className="flex flex-wrap items-center gap-2">
                {page === PAGE_COUNT - 1 && (
                  <Button type="button" variant="secondary" disabled={!draftLoaded} onClick={() => setShowReview((open) => !open)}>
                    <LuClipboardList aria-hidden />
                    {showReview ? "Quay về trang 10" : "Xem lại trước khi nộp"}
                  </Button>
                )}
                <Button type="submit" disabled={!draftLoaded}>
                  {page === PAGE_COUNT - 1
                    ? (editingSubmitted ? "Cập nhật kết quả" : "Nộp bài & xem kết quả")
                    : "Tiếp tục"}
                  <LuArrowRight aria-hidden />
                </Button>
              </div>
            </div>
          </form>
        </div>
      </section>

      <section id="riasec-panel-results" role="tabpanel" aria-labelledby="riasec-tab-results" hidden={tab !== "results"} className="mt-5">
        {!store.hydrated ? <p className="text-sm text-slate-600">Đang tải kết quả…</p> : result ? (
          <>
            <RiasecResultCard result={result} holderName={store.user?.name} />

            <div id="quiz-basis-section" className="rounded-[20px] border border-[#CFDFE2] bg-white p-5 sm:p-7">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <span className="inline-block rounded-full bg-[#E8FAE8] px-3 py-1 text-xs font-extrabold text-[#287E29]">
                    Cơ sở đối chiếu kết quả
                  </span>
                  <h2 className="mt-2 text-xl font-extrabold text-[#073A3B]">Phân tích chi tiết &amp; cơ sở quy chiếu ngành học</h2>
                  <p className="mt-1 flex items-center gap-1.5 text-sm text-[#287E29]"><LuCheck aria-hidden />Đã lưu kết quả {new Date(result.completedAt).toLocaleDateString("vi-VN")}</p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {submittedAnswers && (
                    <Button variant="secondary" onClick={editSubmittedAnswers}>
                      <LuArrowLeft aria-hidden />
                      Quay lại sửa đáp án
                    </Button>
                  )}
                  <Button variant="secondary" onClick={restart}><LuRotateCcw aria-hidden />Làm lại</Button>
                </div>
              </div>
              {!result.isFlatProfile && (
                <div className="mt-4 rounded-xl border border-[#CFDFE2] bg-[#F3F9FA] px-4 py-3 text-sm leading-relaxed text-slate-700">
                  <strong className="text-[#073A3B]">Quy tắc đối chiếu 3 : 2 : 1:</strong> Hệ thống lấy 3 nhóm sở thích cao nhất trên danh thiếp (
                  <span className="font-semibold text-[#0F4F50]">
                    {result.code.map((type, idx) => `${type}·${RIASEC_INFO[type].label} × ${3 - idx}`).join(", ")}
                  </span>
                  ) để tính chỉ số tương đồng với nhãn RIASEC của từng ngành và nhóm ngành đào tạo trong cơ sở dữ liệu.
                </div>
              )}
              <InterestSummary result={result} />
              {!result.isFlatProfile && (
                <div className="mt-5 flex flex-wrap gap-2">{result.code.map((type) => <span key={type} className="rounded-lg bg-primary-50 px-4 py-2 text-sm font-bold text-primary-800">{type} · {RIASEC_INFO[type].label}</span>)}</div>
              )}
              <div className="mt-6 grid gap-x-8 gap-y-5 md:grid-cols-2">
                {RIASEC_ORDER.map((type) => (
                  <div key={type}>
                    <div className="flex justify-between gap-3 text-sm"><h3 className="font-bold text-slate-800">{type} · {RIASEC_INFO[type].label}</h3><span className="font-semibold text-primary-700">{result.percents[type]}/100</span></div>
                    <div role="meter" aria-label={RIASEC_INFO[type].label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={result.percents[type]} className="mt-2 h-2.5 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full bg-primary-500" style={{ width: `${result.percents[type]}%` }} /></div>
                    <p className="mt-1.5 text-xs leading-relaxed text-slate-500">{RIASEC_INFO[type].desc}</p>
                  </div>
                ))}
              </div>
              <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
                <p className="text-sm leading-relaxed text-slate-600">Mỗi nhóm có 10 câu, mỗi câu 0–4 điểm. Tổng điểm nhóm được đổi sang thang 100. Các chỉ số phản ánh mức độ hứng thú với hoạt động nghề nghiệp.</p>
                {submittedAnswers && (
                  <Button variant="secondary" onClick={editSubmittedAnswers}>
                    <LuArrowLeft aria-hidden />
                    Sửa lại câu cuối / đáp án
                  </Button>
                )}
              </div>
            </div>
            <RiasecMajorSuggestions key={result.completedAt} result={result} />
            <RiasecStudyGuidance result={result} groups={groups} />
          </>
        ) : (
          <div className="rounded-2xl border border-slate-200 bg-white p-6">
            <h2 className="text-lg font-bold text-slate-900">
              {completed > 0 ? `Bạn đang làm dở (${completed}/60 câu)` : "Bạn chưa hoàn thành trắc nghiệm"}
            </h2>
            <p className="mt-2 text-sm text-slate-600">
              {completed > 0
                ? "Các câu trả lời đã được lưu tự động vào cơ sở dữ liệu. Quay lại làm tiếp để xem sáu nhóm sở thích và ngành học được gợi ý."
                : "Hoàn thành đủ 60 câu để xem sáu nhóm sở thích và ngành học được gợi ý."}
            </p>
            <Button className="mt-4" onClick={() => setTab("quiz")}>Tiếp tục làm bài<LuArrowRight aria-hidden /></Button>
          </div>
        )}
      </section>

      <details className="mt-6 max-w-4xl rounded-xl border border-slate-200 bg-white px-5 py-4 text-sm text-slate-600">
        <summary className="cursor-pointer font-semibold text-slate-800">Cơ sở mô hình và cách sử dụng kết quả</summary>
        <p className="mt-3 leading-relaxed">Bài gồm sáu nhóm Holland RIASEC. Trovio biên soạn 60 câu hoạt động bằng tiếng Việt và cộng điểm theo từng nhóm. Bộ câu hỏi này hiện chưa được kiểm định chuẩn hóa trên học sinh Việt Nam. Kết quả dùng để khám phá sở thích và tham khảo ngành học, cần kết hợp với năng lực học tập, điều kiện và trải nghiệm của bạn.</p>
        <p className="mt-3 leading-relaxed">Các nhóm ngành được TriOVO đối chiếu với ba nhãn RIASEC theo trọng số 3:2:1. Thứ tự gợi ý trên trang này chỉ dùng kết quả trắc nghiệm, không dùng lịch sử xem hay mục đã lưu. Danh mục ngành là dữ liệu đào tạo; việc quy chiếu ngành với sở thích do TriOVO biên soạn.</p>
        <a href={RIASEC_SOURCE_URL} target="_blank" rel="noopener noreferrer" className="mt-3 inline-block font-semibold text-primary-700 underline underline-offset-4">Tài liệu mô hình và chấm điểm của O*NET® Interest Profiler</a>
        <p className="mt-3">Bạn có thể bổ sung sở thích và môn thế mạnh trong <Link href="/dinh-huong-nghe-nghiep" className="font-semibold text-primary-700 underline">khảo sát định hướng nghề nghiệp</Link>.</p>
      </details>
    </div>
  );
}
