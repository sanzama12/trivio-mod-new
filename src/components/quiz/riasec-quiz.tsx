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
  LuLayers,
  LuPencil,
  LuRotateCcw,
  LuSparkles,
} from "react-icons/lu";
import { RIASEC_INFO, RIASEC_ORDER } from "@/domain/riasec";
import { RIASEC_ANSWERS, RIASEC_QUESTIONS, RIASEC_SOURCE_URL } from "@/domain/riasec-questions";
import { scoreAnswers, type QuizAnswers } from "@/services/riasec.service";
import {
  countCompletedAnswers,
  firstIncompletePage,
  sanitizeDraftAnswers,
} from "@/services/riasec-draft";
import { useTrovio } from "@/stores/trovio-store";
import { useToast } from "@/components/ui/toast";
import { cn } from "@/lib/cn";
import { Button } from "@/components/ui/button";
import type { RiasecStudyGroup } from "@/domain/riasec-guidance";
import type { RiasecResult, RiasecType } from "@/domain/types";
import { ConfirmRestartDialog } from "./confirm-restart-dialog";
import { RiasecStudyGuidance } from "./riasec-study-guidance";
import { RiasecMajorSuggestions } from "./riasec-major-suggestions";
import { RiasecResultCard } from "./riasec-result-card";

const PAGE_SIZE = 6;
const PAGE_COUNT = RIASEC_QUESTIONS.length / PAGE_SIZE;

const RIASEC_BAR_COLOR: Record<RiasecType, string> = {
  R: "bg-riasec-r",
  I: "bg-riasec-i",
  A: "bg-riasec-a",
  S: "bg-riasec-s",
  E: "bg-riasec-e",
  C: "bg-riasec-c",
};

const RIASEC_BADGE_TONE: Record<RiasecType, string> = {
  R: "border-[#0F4F50]/25 bg-[#0F4F50]/10 text-[#073A3B]",
  I: "border-[#287E29]/25 bg-[#E8FAE8] text-[#1D6320]",
  A: "border-[#E14D2A]/25 bg-[#FFF1ED] text-[#B93819]",
  S: "border-[#41A336]/30 bg-[#F0FDF0] text-[#236B24]",
  E: "border-[#FF6531]/30 bg-[#FFF4EE] text-[#A3340B]",
  C: "border-[#526B70]/25 bg-[#EEF3F4] text-[#334B50]",
};

const INTEREST_ACTIVITY: Record<RiasecType, string> = {
  R: "thực hành kỹ thuật và vận hành thực tế",
  I: "tìm tòi khoa học và phân tích chuyên sâu",
  A: "sáng tạo thẩm mỹ và thể hiện ý tưởng",
  S: "đào tạo, chăm sóc và hỗ trợ con người",
  E: "thuyết phục, kinh doanh và dẫn dắt mục tiêu",
  C: "tổ chức dữ liệu, tài chính và quy trình chuẩn",
};

function InterestSummary({ result }: { result: RiasecResult }) {
  if (result.isFlatProfile) {
    return (
      <div className="rounded-2xl border border-amber-200 bg-amber-50/90 p-4 text-sm leading-relaxed text-amber-950">
        <h3 className="font-bold">Chưa có nhóm sở thích lấn át</h3>
        <p className="mt-1">
          Điểm sáu trục phân bổ khá đồng đều nên hệ thống không gán thứ hạng ưu tiên giả tạo. Bạn nên kết hợp thêm môn học thế mạnh và trải nghiệm thực tế.
        </p>
      </div>
    );
  }

  const [first, second, third] = result.ranking;
  const score = (type: RiasecType) => result.percents[type].toLocaleString("vi-VN");
  const tiedTypes = result.tiedDimensions ?? [];
  const tied = tiedTypes.length > 1;
  const hasSecond = result.percents[second] > 0;
  const hasThird = result.percents[third] > 0;

  return (
    <div className="rounded-2xl border border-[#C9F7CE] bg-[#F4FFF4] p-4 text-sm leading-relaxed text-slate-800">
      <h3 className="text-base font-extrabold text-[#073A3B]">
        {tied
          ? `Nghiêng đều về ${tiedTypes.map((type) => RIASEC_INFO[type].label).join(" và ")}`
          : hasSecond
            ? `Nghiêng về ${RIASEC_INFO[first].label}, kết hợp ${RIASEC_INFO[second].label}`
            : `Nghiêng về ${RIASEC_INFO[first].label}`}
      </h3>
      <p className="mt-1.5 text-slate-700">
        Điểm cao nhất: <strong className="font-bold text-[#073A3B] tabular-nums">{RIASEC_INFO[first].label} {score(first)}/100</strong>
        {hasSecond && `; tiếp đến ${RIASEC_INFO[second].label} ${score(second)}/100`}
        {hasThird && ` và ${RIASEC_INFO[third].label} ${score(third)}/100`}.
        {tied && " Các nhóm đứng đầu có điểm tương đương."}
      </p>
      <p className="mt-1.5 text-xs leading-relaxed text-slate-600 sm:text-sm">
        Bạn hứng thú rõ nét với hoạt động {INTEREST_ACTIVITY[first]}
        {hasSecond && ` và ${INTEREST_ACTIVITY[second]}`}. Kết quả phản ánh sở thích tự đánh giá, không đo năng lực học hay xác suất trúng tuyển.
      </p>
      <a
        href="#quiz-major-title"
        className="mt-3 inline-flex items-center gap-1.5 text-xs font-extrabold text-[#287E29] hover:text-[#073A3B] hover:underline"
      >
        <span>Xem ngành &amp; trường đại học phù hợp</span>
        <LuArrowRight className="size-3.5" aria-hidden />
      </a>
    </div>
  );
}

export function RiasecQuiz({ groups }: { groups: RiasecStudyGroup[] }) {
  const store = useTrovio();
  const toast = useToast();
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
  const [confirmRestartOpen, setConfirmRestartOpen] = useState(false);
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
  const progressPct = Math.round((completed / RIASEC_QUESTIONS.length) * 100);
  const currentPageDoneCount = currentQuestions.filter((q) => Number.isInteger(answers[q.id])).length;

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
    if (page < PAGE_COUNT - 1) {
      moveTo(page + 1);
      return;
    }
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
    store.setRiasec(null);
    setTab("quiz");
    toast("Đã đặt lại bài trắc nghiệm từ đầu", "info");
  };

  const requestRestart = () => setConfirmRestartOpen(true);

  // Vòng tròn SVG hiển thị phần trăm hoàn thành ở cột phải
  const ringRadius = 26;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset = ringCircumference - (progressPct / 100) * ringCircumference;

  return (
    <div className="mt-4 space-y-6">
      {/* PANEL 1: LÀM TRẮC NGHIỆM — BỐ CỤC 2 CỘT BẤT ĐỐI XỨNG CHUẨN PROMAX */}
      <section
        id="riasec-panel-quiz"
        hidden={tab !== "quiz"}
      >
        <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
          {/* Cột chính: Tờ câu hỏi tập trung, thoáng mắt */}
          <div className="rounded-[24px] border border-[#CFDFE2] bg-white/95 p-5 shadow-[0_12px_34px_rgba(7,58,59,0.06)] backdrop-blur-md sm:p-7">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E9F3F4] pb-4">
              <div>
                <h1
                  ref={headingRef}
                  tabIndex={-1}
                  className="text-lg font-extrabold tracking-tight text-[#073A3B] focus:outline-none sm:text-xl"
                >
                  {showReview
                    ? "Kiểm tra lại toàn bộ đáp án trước khi nộp"
                    : `Phần ${page + 1} / ${PAGE_COUNT} — Chọn mức độ yêu thích của bạn`}
                </h1>
                <p className="mt-1 text-xs leading-relaxed text-slate-500 sm:text-sm">
                  {showReview
                    ? "Bấm Sửa ở bất kỳ câu nào nếu muốn đổi lựa chọn trước khi xem kết quả."
                    : "Hãy trả lời theo sở thích thật khi có cơ hội thử, không cần xét đã làm giỏi hay chưa."}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {result && !editingSubmitted && (
                  <button
                    type="button"
                    onClick={() => setTab("results")}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-[#CFDFE2] bg-white px-3 py-1.5 text-xs font-bold text-[#073A3B] transition-colors hover:border-[#57D061] hover:bg-[#F4FFF4]"
                  >
                    <LuSparkles className="size-3.5 text-[#287E29]" aria-hidden />
                    <span>Xem kết quả</span>
                  </button>
                )}
                <span className="rounded-xl border border-[#C9F7CE] bg-[#F4FFF4] px-3 py-1.5 font-mono text-xs font-extrabold text-[#287E29] tabular-nums">
                  {currentPageDoneCount}/{PAGE_SIZE} câu trang này
                </span>
              </div>
            </div>

            {restoredCount > 0 && restoredCount < RIASEC_QUESTIONS.length && (
              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#C9F7CE] bg-[#F7FFF0] px-4 py-3 text-sm text-[#073A3B]">
                <div className="flex items-start gap-2.5">
                  <LuBookmarkCheck className="mt-0.5 size-4 shrink-0 text-[#287E29]" aria-hidden />
                  <div>
                    <p className="font-bold">
                      Đã khôi phục tiến độ làm dở ({restoredCount}/60 câu)
                      {migratedFromGuest ? " từ phiên khách trước đó" : ""}.
                    </p>
                    <p className="mt-0.5 text-xs text-[#287E29]">
                      Bạn đang ở trang {page + 1}/{PAGE_COUNT}. Chọn tiếp đáp án để hoàn thành bài đánh giá.
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {incompletePage !== page && (
                    <button
                      type="button"
                      onClick={() => moveTo(incompletePage)}
                      className="cursor-pointer rounded-xl border border-[#C9F7CE] bg-white px-3 py-1.5 text-xs font-bold text-[#287E29] transition hover:bg-[#E8FAE8]"
                    >
                      Đến trang chưa làm ({incompletePage + 1})
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={requestRestart}
                    className="inline-flex cursor-pointer items-center gap-1 rounded-xl border border-[#CFDFE2] bg-white px-3 py-1.5 text-xs font-bold text-[#073A3B] transition hover:bg-[#F3F9FA]"
                  >
                    <LuRotateCcw className="size-3.5" aria-hidden />
                    Làm lại từ đầu
                  </button>
                </div>
              </div>
            )}

            {editingSubmitted && result && (
              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50/85 px-4 py-3 text-sm text-amber-950">
                <div className="flex items-start gap-2.5">
                  <LuPencil className="mt-0.5 size-4 shrink-0 text-amber-700" aria-hidden />
                  <div>
                    <p className="font-bold">Đang chỉnh sửa câu trả lời đã nộp</p>
                    <p className="mt-0.5 text-xs text-amber-900">
                      Sửa câu bất kỳ ở trang này hoặc chọn trang ở cột bên phải, sau đó bấm <strong>Cập nhật kết quả</strong>.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={cancelEditingSubmitted}
                  className="cursor-pointer rounded-xl border border-amber-300 bg-white px-3 py-1.5 text-xs font-bold text-amber-900 transition hover:bg-amber-100"
                >
                  Quay lại kết quả
                </button>
              </div>
            )}

            <form onSubmit={submitPage} className="mt-5">
              {showReview ? (
                <div className="space-y-4">
                  <div className="flex justify-end">
                    <button
                      type="button"
                      onClick={() => setShowReview(false)}
                      className="cursor-pointer rounded-xl border border-[#CFDFE2] bg-[#F3F9FA] px-3.5 py-1.5 text-xs font-bold text-[#073A3B] hover:bg-[#E9F3F4]"
                    >
                      Đóng chế độ xem lại
                    </button>
                  </div>
                  <div className="max-h-[460px] space-y-2 overflow-y-auto pr-1">
                    {RIASEC_QUESTIONS.map((question, index) => {
                      const value = answers[question.id];
                      const optionLabel = RIASEC_ANSWERS.find((item) => item.value === value)?.label ?? "Chưa chọn";
                      const targetPage = Math.floor(index / PAGE_SIZE);
                      return (
                        <div
                          key={question.id}
                          className="flex items-center justify-between gap-3 rounded-xl border border-[#E9F3F4] bg-[#F8FBFC] px-3.5 py-2.5 text-xs sm:text-sm"
                        >
                          <div className="min-w-0 flex-1">
                            <span className="font-bold text-[#073A3B]">
                              <span className="mr-1.5 font-mono text-xs text-slate-400 tabular-nums">
                                {String(index + 1).padStart(2, "0")}.
                              </span>
                              {question.text}
                            </span>
                            <p
                              className={cn(
                                "mt-0.5 text-xs font-semibold",
                                Number.isInteger(value) ? "text-[#287E29]" : "text-danger-700",
                              )}
                            >
                              Đã chọn: {optionLabel}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => moveTo(targetPage, question.id)}
                            className="inline-flex min-h-9 shrink-0 cursor-pointer items-center gap-1 rounded-lg border border-[#CFDFE2] bg-white px-3 py-1 text-xs font-bold text-[#073A3B] hover:border-[#57D061] hover:bg-[#F4FFF4]"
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
                <div className="divide-y divide-[#E9F3F4]">
                  {currentQuestions.map((question, index) => {
                    const qNumber = page * PAGE_SIZE + index + 1;
                    const selectedVal = answers[question.id];
                    const isAnswered = Number.isInteger(selectedVal);

                    return (
                      <fieldset key={question.id} className="py-5 first:pt-1 last:pb-2">
                        <legend className="flex w-full items-start justify-between gap-3 text-sm leading-relaxed font-bold text-[#073A3B] sm:text-[15.5px]">
                          <span className="max-w-[66ch]">
                            <span
                              className={cn(
                                "mr-2.5 inline-flex size-6 items-center justify-center rounded-lg font-mono text-xs font-extrabold tabular-nums transition-colors",
                                isAnswered
                                  ? "bg-[#57D061] text-[#073A3B]"
                                  : "bg-[#E9F3F4] text-[#0F4F50]",
                              )}
                            >
                              {qNumber}
                            </span>
                            {question.text}
                          </span>
                          {isAnswered && (
                            <LuCheck className="mt-1 size-4 shrink-0 text-[#287E29]" aria-hidden />
                          )}
                        </legend>

                        <div className="mt-3.5 grid grid-cols-2 gap-2 sm:grid-cols-5">
                          {RIASEC_ANSWERS.map((option) => (
                            <label
                              key={option.value}
                              className={cn(
                                "min-w-0 cursor-pointer",
                                option.value === 4 && "col-span-2 sm:col-span-1",
                              )}
                            >
                              <input
                                id={`answer-${question.id}-${option.value}`}
                                type="radio"
                                name={question.id}
                                value={option.value}
                                checked={selectedVal === option.value}
                                disabled={!draftLoaded}
                                onChange={() => selectAnswer(question.id, option.value)}
                                className="peer sr-only"
                              />
                              <span className="flex min-h-12 items-center justify-center rounded-xl border border-[#DCE8EA] bg-white px-2.5 py-2.5 text-center text-xs leading-snug font-semibold text-slate-600 transition-all motion-reduce:transition-none hover:border-[#57D061] hover:bg-[#F7FFF0] hover:text-[#073A3B] peer-checked:border-[#287E29] peer-checked:bg-[#E8FAE8] peer-checked:font-extrabold peer-checked:text-[#073A3B] peer-checked:ring-1 peer-checked:ring-[#57D061] peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-primary-600 sm:text-[13px]">
                                {option.label}
                              </span>
                            </label>
                          ))}
                        </div>
                      </fieldset>
                    );
                  })}
                </div>
              )}

              {error && (
                <p
                  role="alert"
                  className="mt-4 rounded-xl border border-danger-100 bg-danger-50 px-4 py-3 text-sm font-semibold text-danger-700"
                >
                  {error}
                </p>
              )}

              <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-[#E9F3F4] pt-5">
                <div className="flex flex-wrap items-center gap-2">
                  <Button variant="secondary" disabled={page === 0} onClick={() => moveTo(page - 1)}>
                    <LuArrowLeft aria-hidden />
                    Quay lại
                  </Button>
                  {completed > 0 && (
                    <Button
                      type="button"
                      variant="secondary"
                      onClick={requestRestart}
                      title="Xóa câu trả lời đang lưu tạm để làm lại"
                    >
                      <LuRotateCcw aria-hidden />
                      Làm lại
                    </Button>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {page === PAGE_COUNT - 1 && (
                    <Button
                      type="button"
                      variant="secondary"
                      disabled={!draftLoaded}
                      onClick={() => setShowReview((open) => !open)}
                    >
                      <LuClipboardList aria-hidden />
                      {showReview ? "Quay về trang 10" : "Xem lại trước khi nộp"}
                    </Button>
                  )}
                  <Button type="submit" disabled={!draftLoaded}>
                    {page === PAGE_COUNT - 1
                      ? editingSubmitted
                        ? "Cập nhật kết quả"
                        : "Nộp bài & xem kết quả"
                      : "Trang tiếp theo"}
                    <LuArrowRight aria-hidden />
                  </Button>
                </div>
              </div>
            </form>
          </div>

          {/* Cột phải ghim cố định: Tiến độ trực quan + Bản đồ 10 trang + Liên kết khảo sát bổ trợ */}
          <aside className="space-y-4 lg:sticky lg:top-24">
            <div className="rounded-[24px] border border-[#CFDFE2] bg-white/95 p-5 shadow-[0_12px_34px_rgba(7,58,59,0.06)] backdrop-blur-md">
              <div className="flex items-center gap-4">
                <div className="relative flex size-16 shrink-0 items-center justify-center">
                  <svg className="size-16 -rotate-90" viewBox="0 0 64 64" aria-hidden="true">
                    <circle cx="32" cy="32" r={ringRadius} fill="none" stroke="#E9F3F4" strokeWidth="6" />
                    <circle
                      cx="32"
                      cy="32"
                      r={ringRadius}
                      fill="none"
                      stroke="#41A336"
                      strokeWidth="6"
                      strokeLinecap="round"
                      strokeDasharray={ringCircumference}
                      strokeDashoffset={ringOffset}
                      className="transition-all duration-300 motion-reduce:transition-none"
                    />
                  </svg>
                  <span className="absolute font-mono text-xs font-extrabold text-[#073A3B] tabular-nums">
                    {progressPct}%
                  </span>
                </div>

                <div className="min-w-0">
                  <p className="text-xs font-semibold text-slate-500">Tiến độ hoàn thành</p>
                  <p className="mt-0.5 text-xl font-extrabold text-[#073A3B] tabular-nums">
                    {completed} <span className="text-sm font-semibold text-slate-400">/ 60 câu</span>
                  </p>
                  {lastSavedAt !== null && completed > 0 ? (
                    <span className="mt-1 inline-flex items-center gap-1 text-xs font-semibold text-[#287E29]">
                      <LuCheck className="size-3.5" aria-hidden />
                      Đã tự động lưu nháp
                    </span>
                  ) : (
                    <span className="mt-1 block text-xs text-slate-500">Tự động lưu khi bạn chọn</span>
                  )}
                </div>
              </div>

              <progress
                value={completed}
                max={60}
                aria-label="Tiến độ trả lời trắc nghiệm"
                className="sr-only"
              />

              <div className="mt-5 border-t border-[#E9F3F4] pt-4">
                <div className="flex items-center justify-between text-xs font-bold text-[#073A3B]">
                  <span>Bản đồ 10 trang câu hỏi</span>
                  <span className="font-mono text-slate-400 tabular-nums">
                    Trang {page + 1}/{PAGE_COUNT}
                  </span>
                </div>

                <div
                  className="mt-2.5 grid grid-cols-5 gap-2"
                  role="group"
                  aria-label="Chọn nhanh trang câu hỏi để kiểm tra hoặc sửa"
                >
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
                          "inline-flex min-h-10 cursor-pointer items-center justify-center gap-0.5 rounded-xl border font-mono text-xs font-bold transition-colors tabular-nums",
                          isCurrent
                            ? "border-[#073A3B] bg-[#073A3B] text-white shadow-2xs"
                            : pageDone
                              ? "border-[#C9F7CE] bg-[#E8FAE8] text-[#1D6320] hover:border-[#57D061]"
                              : "border-[#DCE8EA] bg-white text-slate-600 hover:border-[#57D061] hover:text-[#073A3B]",
                        )}
                      >
                        <span>{pageIndex + 1}</span>
                        {pageDone && !isCurrent && <LuCheck className="size-3" aria-hidden />}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Liên kết bổ trợ đồng bộ cùng hệ sinh thái định hướng của dự án */}
            <Link
              href="/dinh-huong-nghe-nghiep"
              className="group flex items-start gap-3 rounded-[20px] border border-[#CFDFE2] bg-white/90 p-4 shadow-2xs backdrop-blur-md transition-all hover:border-[#57D061] hover:bg-white"
            >
              <span className="flex size-10 shrink-0 items-center justify-center rounded-xl border border-[#C9F7CE] bg-[#F4FFF4] text-[#0F4F50] transition-colors group-hover:bg-[#57D061] group-hover:text-[#073A3B]">
                <LuLayers className="size-5" aria-hidden />
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <strong className="text-sm font-extrabold text-[#073A3B]">Khảo sát môn thế mạnh</strong>
                  <LuArrowUpRight className="size-4 shrink-0 text-[#287E29]" aria-hidden />
                </div>
                <p className="mt-0.5 text-xs leading-relaxed text-slate-600">
                  Kết hợp thêm môn học tự tin và khối ngành để lọc chương trình sát tổ hợp xét tuyển.
                </p>
              </div>
            </Link>
          </aside>
        </div>
      </section>

      {/* PANEL 2: KẾT QUẢ & BENTO ĐỐI CHIẾU NGÀNH - TRƯỜNG THỰC TẾ */}
      <section
        id="riasec-panel-results"
        hidden={tab !== "results"}
      >
        {!store.hydrated ? (
          <div className="h-64 animate-pulse rounded-[24px] border border-[#CFDFE2] bg-white/80" />
        ) : result ? (
          <div className="space-y-6">
            <RiasecResultCard result={result} holderName={store.user?.name} />

            {/* Bento Bất đối xứng: Phổ điểm 6 trục màu chuẩn dự án + Tóm tắt quy tắc 3:2:1 */}
            <div id="quiz-basis-section" className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)]">
              <div className="rounded-[24px] border border-[#CFDFE2] bg-white/95 p-5 shadow-[0_12px_34px_rgba(7,58,59,0.06)] backdrop-blur-md sm:p-7">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E9F3F4] pb-4">
                  <div>
                    <h2 className="text-lg font-extrabold tracking-tight text-[#073A3B] sm:text-xl">
                      Phổ điểm 6 trục sở thích Holland RIASEC
                    </h2>
                    <p className="mt-0.5 text-xs text-slate-500">
                      Mỗi nhóm gồm 10 hoạt động (0–4 điểm), quy đổi tuyến tính sang thang 100.
                    </p>
                  </div>
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#E8FAE8] px-3 py-1 text-xs font-bold text-[#287E29]">
                    <LuCheck className="size-3.5" aria-hidden />
                    {new Date(result.completedAt).toLocaleDateString("vi-VN")}
                  </span>
                </div>

                <div className="mt-5 space-y-4">
                  {RIASEC_ORDER.map((type) => {
                    const isTop = !result.isFlatProfile && result.code.includes(type);
                    return (
                      <div key={type}>
                        <div className="flex items-center justify-between gap-3 text-sm">
                          <div className="flex items-center gap-2">
                            <span
                              className={cn(
                                "inline-flex size-6 items-center justify-center rounded-md border font-mono text-xs font-extrabold",
                                RIASEC_BADGE_TONE[type],
                              )}
                            >
                              {type}
                            </span>
                            <h3 className={cn("font-bold", isTop ? "text-[#073A3B]" : "text-slate-700")}>
                              {RIASEC_INFO[type].label}
                            </h3>
                          </div>
                          <span className="font-mono text-sm font-extrabold text-[#073A3B] tabular-nums">
                            {result.percents[type]}/100
                          </span>
                        </div>
                        <div
                          role="meter"
                          aria-label={RIASEC_INFO[type].label}
                          aria-valuemin={0}
                          aria-valuemax={100}
                          aria-valuenow={result.percents[type]}
                          className="mt-2 h-2.5 overflow-hidden rounded-full bg-[#E9F3F4]"
                        >
                          <div
                            className={cn("h-full rounded-full transition-all", RIASEC_BAR_COLOR[type])}
                            style={{ width: `${result.percents[type]}%` }}
                          />
                        </div>
                        <p className="mt-1 text-xs leading-relaxed text-slate-500">{RIASEC_INFO[type].desc}</p>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="flex flex-col justify-between gap-5 rounded-[24px] border border-[#CFDFE2] bg-white/95 p-5 shadow-[0_12px_34px_rgba(7,58,59,0.06)] backdrop-blur-md sm:p-7">
                <div className="space-y-4">
                  <h2 className="text-lg font-extrabold tracking-tight text-[#073A3B] sm:text-xl">
                    Tổng hợp xu hướng &amp; cơ sở đối chiếu
                  </h2>

                  <InterestSummary result={result} />

                  {!result.isFlatProfile && (
                    <div className="rounded-2xl border border-[#DCE8EA] bg-[#F8FBFC] p-4 text-sm leading-relaxed text-slate-700">
                      <strong className="block font-bold text-[#073A3B]">Quy tắc trọng số 3 : 2 : 1</strong>
                      <p className="mt-1 text-xs leading-relaxed text-slate-600 sm:text-sm">
                        Ba nhóm dẫn đầu trên danh thiếp (
                        <span className="font-semibold text-[#0F4F50]">
                          {result.code.map((type, idx) => `${type}·${RIASEC_INFO[type].label} ×${3 - idx}`).join(", ")}
                        </span>
                        ) được đối chiếu trực tiếp với nhãn RIASEC của các ngành và trường đại học thực tế trong PostgreSQL.
                      </p>
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2.5 border-t border-[#E9F3F4] pt-4">
                  {submittedAnswers && (
                    <Button variant="secondary" onClick={editSubmittedAnswers}>
                      <LuPencil aria-hidden />
                      Sửa lại đáp án
                    </Button>
                  )}
                  <Button variant="secondary" onClick={requestRestart}>
                    <LuRotateCcw aria-hidden />
                    Làm lại
                  </Button>
                  <Link
                    href="/diem-cua-toi"
                    className="inline-flex min-h-11 items-center gap-1.5 rounded-xl bg-[#073A3B] px-4 py-2 text-sm font-bold text-white transition-colors hover:bg-[#0F4F50]"
                  >
                    <span>Nhập điểm xét tuyển</span>
                    <LuArrowRight className="size-4 text-[#96D962]" aria-hidden />
                  </Link>
                </div>
              </div>
            </div>

            <RiasecMajorSuggestions key={result.completedAt} result={result} />
            <RiasecStudyGuidance result={result} groups={groups} />
          </div>
        ) : (
          <div className="rounded-[24px] border border-[#CFDFE2] bg-white/95 p-8 text-center shadow-[0_12px_34px_rgba(7,58,59,0.06)] backdrop-blur-md sm:p-10">
            <span className="mx-auto flex size-12 items-center justify-center rounded-2xl border border-[#C9F7CE] bg-[#F4FFF4] text-[#0F4F50]">
              <LuCompass className="size-6" aria-hidden />
            </span>
            <h2 className="mt-3 text-lg font-extrabold text-[#073A3B]">
              {completed > 0 ? `Bạn đang làm dở (${completed}/60 câu)` : "Bạn chưa hoàn thành bài trắc nghiệm"}
            </h2>
            <p className="mx-auto mt-1.5 max-w-md text-sm leading-relaxed text-slate-600">
              {completed > 0
                ? "Các lựa chọn đã được lưu tự động. Hãy hoàn thành đủ 60 câu để xem danh thiếp 6 trục và các ngành, trường đại học phù hợp."
                : "Hoàn thành 60 hoạt động để nhận danh thiếp sở thích RIASEC cùng danh sách ngành và trường đào tạo thực tế."}
            </p>
            <Button className="mt-5" onClick={() => setTab("quiz")}>
              {completed > 0 ? "Tiếp tục làm bài" : "Bắt đầu làm bài"}
              <LuArrowRight aria-hidden />
            </Button>
          </div>
        )}
      </section>

      <details className="rounded-2xl border border-[#CFDFE2] bg-white/90 px-5 py-4 text-sm text-slate-600 backdrop-blur-md">
        <summary className="cursor-pointer font-bold text-[#073A3B]">
          Cơ sở mô hình và giới hạn sử dụng kết quả
        </summary>
        <p className="mt-3 max-w-[75ch] leading-relaxed">
          Bài gồm 60 câu hoạt động tiếng Việt do TriOVO biên soạn theo 6 nhóm Holland RIASEC (chưa kiểm định chuẩn hóa trên dân số Việt Nam). Kết quả chỉ phục vụ khám phá sở thích và tham khảo các ngành, trường đại học đang mở đào tạo trong hệ thống; cần kết hợp với học lực, điểm chuẩn và học phí thực tế.
        </p>
        <a
          href={RIASEC_SOURCE_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-2.5 inline-block font-bold text-[#287E29] underline underline-offset-4 hover:text-[#073A3B]"
        >
          Tài liệu mô hình và chấm điểm của O*NET® Interest Profiler
        </a>
      </details>

      <ConfirmRestartDialog
        open={confirmRestartOpen}
        description="Toàn bộ các lựa chọn và kết quả trắc nghiệm RIASEC hiện tại sẽ được xoá để bạn làm lại từ câu 1."
        onCancel={() => setConfirmRestartOpen(false)}
        onConfirm={restart}
      />
    </div>
  );
}
