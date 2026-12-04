"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import {
  LuArrowLeft,
  LuArrowRight,
  LuBookmarkCheck,
  LuCheck,
  LuClipboardList,
  LuHistory,
  LuInfo,
  LuPencil,
  LuRotateCcw,
  LuSparkles,
  LuTrash2,
  LuTriangleAlert,
} from "react-icons/lu";
import { RIASEC_INFO, RIASEC_ORDER } from "@/domain/riasec";
import {
  CC_BY_4_URL,
  ONET_DATABASE_URL,
  ONET_DB_LICENSE_URL,
  ONET_TOOLS_LICENSE_URL,
  RIASEC_ANSWERS,
  RIASEC_CAREER_RETURNS_URL,
  RIASEC_MANUAL_URL,
  RIASEC_MINI_IP_MAX_GROUP_SCORE,
  RIASEC_QUESTIONS,
  RIASEC_SOURCE_URL,
} from "@/domain/riasec-questions";
import type { RiasecRecommendationReport } from "@/domain/onet-riasec";
import { extractSixScoreVector, type QuizAnswers } from "@/services/riasec.service";
import {
  countCompletedAnswers,
  firstIncompletePage,
  sanitizeDraftAnswers,
} from "@/services/riasec-draft";
import { useTrovio } from "@/stores/trovio-store";
import { useToast } from "@/components/ui/toast";
import { cn } from "@/lib/cn";
import { Button } from "@/components/ui/button";
import type { RiasecResult, RiasecType } from "@/domain/types";
import { ConfirmRestartDialog } from "./confirm-restart-dialog";
import { QuizProgressCard } from "./quiz-progress-card";
import { RiasecMajorSuggestions } from "./riasec-major-suggestions";

const PAGE_SIZE = 6;
const PAGE_COUNT = RIASEC_QUESTIONS.length / PAGE_SIZE;

const MANDATORY_HOLLAND_DISCLAIMER =
  "Kết quả Holland phản ánh sở thích nghề nghiệp và mang tính hỗ trợ định hướng. Khi lựa chọn ngành học, bạn nên cân nhắc thêm năng lực học tập, điều kiện tài chính, mục tiêu cá nhân và yêu cầu của ngành.";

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
  R: "kỹ thuật, công cụ, máy móc và thực hành trực tiếp",
  I: "nghiên cứu, đặt câu hỏi khoa học và phân tích chuyên sâu",
  A: "sáng tạo nghệ thuật, thiết kế và thể hiện ý tưởng",
  S: "hướng dẫn, chăm sóc, kết nối và hỗ trợ con người",
  E: "kinh doanh, thuyết phục, khởi xướng và dẫn dắt nhóm",
  C: "tổ chức công việc, xử lý dữ liệu và nghiệp vụ có hệ thống",
};

interface HistorySummaryItem {
  id: string;
  scores: Record<RiasecType, number>;
  maxScore: number;
  answered: number;
  status: "VALID" | "INVALID_PROFILE";
  invalidReason: "ALL_SAME_ANSWERS" | "FLAT_PROFILE" | null;
  code: [RiasecType, RiasecType, RiasecType] | null;
  completedAt: string;
  assessmentVersion: string;
}

function formatScore(val: number): string {
  return Number.isInteger(val) ? String(val) : val.toLocaleString("vi-VN", { maximumFractionDigits: 1 });
}

function InterestSummary({
  result,
  onRetake,
}: {
  result: RiasecResult;
  onRetake: () => void;
}) {
  const { scores, maxScore } = extractSixScoreVector(result);
  const isInvalid = result.status === "INVALID_PROFILE" || result.isFlatProfile;

  if (isInvalid) {
    const isAllSame = result.invalidReason === "ALL_SAME_ANSWERS";
    return (
      <div className="rounded-2xl border border-amber-300 bg-amber-50/95 p-5 text-sm leading-relaxed text-amber-950">
        <div className="flex items-start gap-3">
          <LuTriangleAlert className="mt-0.5 size-5 shrink-0 text-amber-700" aria-hidden />
          <div>
            <h3 className="text-base font-extrabold text-amber-950">
              Hồ sơ sở thích chưa đủ khả năng phân biệt
            </h3>
            <p className="mt-1.5">
              {isAllSame
                ? "Bạn đã chọn cùng một mức độ cho toàn bộ 30 câu hỏi nên không thể phân biệt hoạt động yêu thích và không yêu thích."
                : "Tổng điểm cả 6 nhóm RIASEC của bạn đều bằng nhau (hồ sơ sở thích phẳng, phương sai bằng 0) nên hệ số tương quan Pearson không xác định."}
            </p>
            <p className="mt-1.5 text-xs text-amber-900 sm:text-sm">
              Hệ thống không tự động ép hạng hay đề xuất ngành học ngẫu nhiên. Bạn hãy làm lại bài trắc nghiệm và trả lời theo mức độ yêu thích thực sự của bản thân với từng hoạt động.
            </p>
            <button
              type="button"
              onClick={onRetake}
              className="mt-3.5 inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#073A3B] px-4 py-2 text-xs font-extrabold text-white transition-colors hover:bg-[#0F4F50] sm:text-sm"
            >
              <LuRotateCcw className="size-4 text-[#96D962]" aria-hidden />
              <span>Làm lại bài trắc nghiệm</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  const [first, second, third] = result.ranking;
  const tiedGroups = result.tiedGroups ?? [];
  const hasTies = tiedGroups.length > 0;
  const tiedSet = new Set(tiedGroups.flat());

  return (
    <div className="space-y-4">
      {/* Mã 3 ký tự tham khảo + 3 nhóm nổi trội tách hàng rõ ràng */}
      <div className="rounded-2xl border border-[#DCE8EA] bg-[#F8FCFA] p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E4EFF1] pb-3">
          <div>
            <p className="text-xs font-semibold text-slate-500">Mã Holland tham khảo (3 nhóm cao nhất)</p>
            <p className="mt-0.5 text-2xl font-extrabold tracking-[0.16em] text-[#073A3B] tabular-nums">
              {result.code.join("")}
            </p>
          </div>
          <a
            href="#quiz-major-title"
            className="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-[#073A3B] px-3.5 py-2 text-xs font-bold text-white transition-colors hover:bg-[#0F4F50] sm:text-[13px]"
          >
            <span>Xem ngành gợi ý</span>
            <LuArrowRight className="size-4 text-[#96D962]" aria-hidden />
          </a>
        </div>

        <ol className="mt-3 divide-y divide-[#E9F1F3]">
          {[first, second, third].map((group, idx) => {
            const isTied = tiedSet.has(group);
            return (
              <li key={group} className="flex items-center justify-between gap-3 py-2.5 first:pt-1 last:pb-0">
                <div className="flex min-w-0 items-center gap-2.5">
                  <span className="inline-flex size-6 shrink-0 items-center justify-center rounded-md bg-white text-xs font-bold text-slate-500 ring-1 ring-[#DCE8EA] tabular-nums">
                    {idx + 1}
                  </span>
                  <span className="truncate text-[14.5px] font-bold text-[#073A3B]">
                    {RIASEC_INFO[group].label} ({group})
                  </span>
                  {isTied && (
                    <span className="shrink-0 rounded-md bg-amber-100 px-2 py-0.5 text-[11px] font-bold text-amber-900">
                      Đồng điểm
                    </span>
                  )}
                </div>
                <span className="shrink-0 text-[15px] font-extrabold text-[#287E29] tabular-nums">
                  {formatScore(scores[group])} / {maxScore}
                </span>
              </li>
            );
          })}
        </ol>
      </div>

      {/* Giải thích mạch lạc, cỡ chữ lớn dễ đọc */}
      <p className="text-[14.5px] leading-[1.65] text-slate-700">
        Bạn có xu hướng hứng thú rõ với các hoạt động {INTEREST_ACTIVITY[first]}, kết hợp cùng {INTEREST_ACTIVITY[second]}. Khi đối chiếu nghề nghiệp O*NET, hệ thống tính tương quan đầy đủ trên <strong className="font-bold text-[#073A3B]">cả 6 nhóm điểm</strong> chứ không chỉ dựa vào 3 chữ cái.
      </p>

      {hasTies && (
        <div className="rounded-r-xl border-l-[3px] border-amber-500 bg-amber-50/75 px-4 py-3 text-[13.5px] leading-relaxed text-amber-950">
          <p className="font-bold">Lưu ý khi có nhóm đồng điểm</p>
          <p className="mt-1 tabular-nums">
            {tiedGroups
              .map(
                (group) =>
                  `${group.map((t) => `${RIASEC_INFO[t].label} (${t})`).join(" = ")}: ${formatScore(scores[group[0]])}/${maxScore}`,
              )
              .join("; ")}
            . Các nhóm đồng điểm có vai trò ngang nhau; thứ tự hiển thị chỉ cố định theo R–I–A–S–E–C để ổn định giao diện.
          </p>
        </div>
      )}

      {result.lowDifferentiationNote && (
        <div className="rounded-r-xl border-l-[3px] border-[#0369A1] bg-[#EFFBFE] px-4 py-3 text-[13.5px] leading-relaxed text-[#07475E]">
          <p className="font-bold">Ghi chú mức phân hóa sở thích</p>
          <p className="mt-1">
            Điểm giữa 6 nhóm của bạn khá gần nhau nên hồ sơ chưa phân hóa thật sắc nét. Hệ thống vẫn đối chiếu Pearson đầy đủ theo chuẩn O*NET (không tự loại bỏ); bạn nên tìm hiểu đa dạng ngành nghề trước khi quyết định.
          </p>
        </div>
      )}
    </div>
  );
}

export function RiasecQuiz({ initialResultId }: { initialResultId?: string | null }) {
  const store = useTrovio();
  const toast = useToast();

  const [answers, setAnswers] = useState<QuizAnswers>({});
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

  // Kết quả đang xem (từ backend) & lịch sử nhiều lần làm bài (không ghi đè cũ)
  const [activeResult, setActiveResult] = useState<RiasecResult | null>(null);
  const [activeReport, setActiveReport] = useState<RiasecRecommendationReport | null>(null);
  const [historyItems, setHistoryItems] = useState<HistorySummaryItem[]>([]);
  const [loadingResultId, setLoadingResultId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const headingRef = useRef<HTMLHeadingElement>(null);
  const latestDraftRef = useRef<{ answers: QuizAnswers; page: number }>({ answers: {}, page: 0 });
  const skipFlushRef = useRef(false);
  const saveTimerRef = useRef<number | null>(null);
  const storeRef = useRef(store);
  storeRef.current = store;

  const userId = store.user?.id ?? null;
  const draftKey = userId ?? "guest";
  const draftLoaded = store.hydrated && loadedKey === draftKey;
  const completed = countCompletedAnswers(answers);
  const allCompleted = completed === RIASEC_QUESTIONS.length;
  const currentQuestions = RIASEC_QUESTIONS.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE);
  const incompletePage = firstIncompletePage(answers, PAGE_SIZE);
  const currentPageDoneCount = currentQuestions.filter((q) => Number.isInteger(answers[q.id])).length;

  const refreshHistory = useCallback(async () => {
    try {
      const res = await fetch("/api/v1/quiz/results", { cache: "no-store" });
      if (!res.ok) return [];
      const json = (await res.json()) as { data?: { items?: HistorySummaryItem[] } };
      const items = json.data?.items ?? [];
      setHistoryItems(items);
      return items;
    } catch {
      return [];
    }
  }, []);

  const openSavedResult = useCallback(async (resultId: string) => {
    setLoadingResultId(resultId);
    try {
      const res = await fetch(`/api/v1/quiz/results/${encodeURIComponent(resultId)}`, { cache: "no-store" });
      if (!res.ok) {
        toast("Không mở được báo cáo trắc nghiệm này.", "error");
        return false;
      }
      const json = (await res.json()) as {
        data?: { result?: RiasecResult; report?: RiasecRecommendationReport };
      };
      if (!json.data?.result) return false;
      setActiveResult(json.data.result);
      setActiveReport(json.data.report ?? null);
      setTab("results");
      return true;
    } catch {
      toast("Lỗi mạng khi tải báo cáo. Vui lòng thử lại.", "error");
      return false;
    } finally {
      setLoadingResultId(null);
    }
  }, [toast]);

  useEffect(() => {
    if (!store.hydrated) return;
    let cancelled = false;

    const loadInitial = async () => {
      try {
        const [draftRes, historyList] = await Promise.all([
          fetch("/api/quiz/draft", { cache: "no-store" }).then((r) => r.json().catch(() => null)),
          refreshHistory(),
        ]);
        if (cancelled) return;

        const data = draftRes as {
          ok?: boolean;
          draft?: { answers?: unknown; page?: number; updatedAt?: number } | null;
          result?: RiasecResult | null;
          migratedFromGuest?: boolean;
        } | null;

        const nextAnswers = data?.ok && data.draft ? sanitizeDraftAnswers(data.draft.answers) : {};
        const nextPage =
          data?.ok && data.draft && Number.isInteger(data.draft.page)
            ? Math.max(0, Math.min(PAGE_COUNT - 1, data.draft.page ?? 0))
            : 0;
        const restored = countCompletedAnswers(nextAnswers);

        skipFlushRef.current = false;
        latestDraftRef.current = { answers: nextAnswers, page: nextPage };
        setAnswers(nextAnswers);
        setPage(nextPage);
        setShowReview(false);
        setRestoredCount(restored);
        setMigratedFromGuest(Boolean(data?.migratedFromGuest));
        setLastSavedAt(restored > 0 || nextPage > 0 ? (data?.draft?.updatedAt || Date.now()) : null);
        setLoadedKey(draftKey);

        // Nếu mở trực tiếp từ hồ sơ (?resultId=...), tải đúng bản ghi đó từ backend
        if (initialResultId) {
          const opened = await openSavedResult(initialResultId);
          if (opened || cancelled) return;
        }

        // Nếu đang làm dở -> quay về bài làm; ngược lại ưu tiên mở kết quả mới nhất đã lưu
        if (restored > 0) {
          setTab("quiz");
          if (historyList[0]) {
            const latestRes = await fetch(`/api/v1/quiz/results/${encodeURIComponent(historyList[0].id)}`, { cache: "no-store" })
              .then((r) => (r.ok ? r.json() : null))
              .catch(() => null);
            if (!cancelled && latestRes?.data?.result) {
              setActiveResult(latestRes.data.result);
              setActiveReport(latestRes.data.report ?? null);
            }
          } else if (storeRef.current.riasec) {
            setActiveResult(storeRef.current.riasec);
          }
          return;
        }

        if (historyList[0]) {
          await openSavedResult(historyList[0].id);
          return;
        }

        const fallback = storeRef.current.riasec ?? (data?.ok ? (data.result ?? null) : null);
        if (fallback) {
          setActiveResult(fallback);
          setActiveReport(null);
          setTab("results");
        }
      } catch {
        if (cancelled) return;
        setLoadedKey(draftKey);
        if (storeRef.current.riasec) {
          setActiveResult(storeRef.current.riasec);
          setTab("results");
        }
      }
    };

    void loadInitial();
    return () => {
      cancelled = true;
    };
  }, [store.hydrated, draftKey, initialResultId, openSavedResult, refreshHistory]);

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
    setMissingQuestionId(null);
    persistDraft(latestDraftRef.current.answers, nextPage, true);
    if (focusQuestionId) {
      requestAnimationFrame(() => {
        const inputEl = document.getElementById(`answer-${focusQuestionId}-0`);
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
    const nextAnswers: QuizAnswers = { ...latestDraftRef.current.answers, [questionId]: value };
    setAnswers(nextAnswers);
    setError("");
    if (missingQuestionId === questionId) setMissingQuestionId(null);
    persistDraft(nextAnswers, page, false);
  };

  /**
   * Nộp bài chuẩn backend-authoritative:
   * - Frontend CHỈ gửi `{ answers }` (`questionId -> 0..4`).
   * - Backend tự kiểm tra 30 câu, tự tính điểm 0–20, chạy Pearson trên O*NET 31.0, lưu bản ghi mới.
   * - Nếu lỗi mạng/máy chủ: giữ nguyên toàn bộ câu trả lời để người dùng bấm thử lại.
   */
  const finalizeSubmission = async () => {
    const cleanSubmitted = sanitizeDraftAnswers(answers);
    const missingQuestions = RIASEC_QUESTIONS.map((q, idx) => ({ q, num: idx + 1 })).filter(
      ({ q }) => !Number.isInteger(cleanSubmitted[q.id]),
    );

    if (missingQuestions.length > 0) {
      const firstMissing = missingQuestions[0];
      const missingNumbers = missingQuestions
        .slice(0, 6)
        .map((m) => `Câu ${m.num}`)
        .join(", ");
      const extra = missingQuestions.length > 6 ? ` và ${missingQuestions.length - 6} câu khác` : "";
      moveTo(Math.floor((firstMissing.num - 1) / PAGE_SIZE), firstMissing.q.id);
      setMissingQuestionId(firstMissing.q.id);
      setError(`Bạn cần hoàn thành đủ 30 câu trước khi nộp bài. Còn thiếu: ${missingNumbers}${extra}.`);
      return;
    }

    setSubmitting(true);
    setError("");
    if (saveTimerRef.current !== null) {
      window.clearTimeout(saveTimerRef.current);
      saveTimerRef.current = null;
    }

    try {
      const res = await fetch("/api/v1/quiz/submit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ answers: cleanSubmitted }),
        cache: "no-store",
      });
      const json = (await res.json().catch(() => null)) as {
        data?: { resultId?: string; result?: RiasecResult; report?: RiasecRecommendationReport };
        error?: { message?: string };
      } | null;

      if (!res.ok || !json?.data?.result) {
        setError(
          json?.error?.message ??
            "Máy chủ chưa thể xử lý bài làm lúc này. Toàn bộ câu trả lời của bạn vẫn được giữ nguyên — hãy bấm Nộp bài lại.",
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
      setActiveReport(json.data.report ?? null);
      store.setRiasec(json.data.result);
      setTab("results");
      void refreshHistory();
      toast("Đã chấm điểm và lưu kết quả mới vào hồ sơ", "success");
      requestAnimationFrame(() => window.scrollTo({ top: 0, behavior: "smooth" }));
    } catch {
      setError(
        "Mất kết nối mạng khi gửi bài. Toàn bộ 30 câu trả lời của bạn vẫn được giữ nguyên — vui lòng bấm Nộp bài lại.",
      );
    } finally {
      setSubmitting(false);
    }
  };

  const submitPage = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (submitting) return;
    const missing = currentQuestions.find((question) => !Number.isInteger(answers[question.id]));
    if (missing) {
      setShowReview(false);
      setMissingQuestionId(missing.id);
      setError("Bạn hãy chọn mức độ yêu thích cho tất cả các câu hỏi trên trang này.");
      const inputEl = document.getElementById(`answer-${missing.id}-0`);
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

  /** Bắt đầu một lượt làm bài mới hoàn toàn — KHÔNG ghi đè hay xóa các kết quả đã lưu trong lịch sử. */
  const startNewAttempt = () => {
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
    setMissingQuestionId(null);
    setRestoredCount(0);
    setMigratedFromGuest(false);
    setShowReview(false);
    setLastSavedAt(null);
    setTab("quiz");
    toast("Đã mở lượt làm bài mới (các kết quả cũ vẫn được giữ nguyên trong lịch sử)", "info");
    requestAnimationFrame(() => headingRef.current?.focus());
  };

  const handleDeleteHistoryItem = async (id: string) => {
    setDeletingId(id);
    try {
      const res = await fetch(`/api/v1/quiz/results/${encodeURIComponent(id)}`, { method: "DELETE" });
      if (!res.ok) {
        toast("Không xóa được kết quả này.", "error");
        return;
      }
      const nextHistory = await refreshHistory();
      toast("Đã xóa kết quả khỏi lịch sử", "info");
      if (activeResult?.resultId === id) {
        if (nextHistory[0]) {
          await openSavedResult(nextHistory[0].id);
        } else {
          setActiveResult(null);
          setActiveReport(null);
          store.setRiasec(null);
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

  const activeScores = activeResult ? extractSixScoreVector(activeResult) : null;
  const activeIsInvalid = Boolean(activeResult && (activeResult.status === "INVALID_PROFILE" || activeResult.isFlatProfile));
  const activeTiedSet = new Set((activeResult?.tiedGroups ?? []).flat());

  return (
    <div className="mt-4 space-y-6">
      {/* PANEL 1: LÀM TRẮC NGHIỆM — PHONG CÁCH PHIẾU THI TRỰC TUYẾN RÕ RÀNG, CỠ CHỮ LỚN (30 CÂU MINI-IP) */}
      <section id="riasec-panel-quiz" hidden={tab !== "quiz"}>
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
                    ? "Kiểm tra lại toàn bộ 30 câu trả lời trước khi nộp"
                    : `Trắc nghiệm Holland RIASEC (Mini-IP) — Trang ${page + 1} / ${PAGE_COUNT}`}
                </h1>
                <p className="mt-1.5 text-sm leading-relaxed text-slate-600 sm:text-[15.5px]">
                  {showReview
                    ? "Bấm Sửa ở bất kỳ câu nào nếu muốn thay đổi lựa chọn trước khi nộp bài."
                    : "Đọc từng hoạt động nghề nghiệp dưới đây và chọn mức độ yêu thích thật sự của bạn."}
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

            {/* Giới thiệu ngắn gọn & hướng dẫn cách trả lời (không tiết lộ nhóm RIASEC của câu hỏi) */}
            {!showReview && (
              <div className="mt-4 flex items-start gap-2.5 rounded-2xl border border-[#DCE8EA] bg-[#F8FBFC] px-4 py-3 text-xs leading-relaxed text-slate-700 sm:text-sm">
                <LuInfo className="mt-0.5 size-4 shrink-0 text-[#0F4F50]" aria-hidden />
                <p>
                  <strong>Hướng dẫn (30 câu):</strong> Đây là bài đánh giá <em>sở thích nghề nghiệp</em> theo mô hình Holland (O*NET Mini-IP), <strong>không có câu trả lời đúng hay sai</strong> và không đánh giá học lực hay IQ. Hãy chọn theo việc <strong>bạn thích hay không thích làm hoạt động đó</strong>, không cần băn khoăn bạn đã giỏi hay chưa hoặc mức thu nhập dự kiến.
                </p>
              </div>
            )}

            {restoredCount > 0 && restoredCount < RIASEC_QUESTIONS.length && (
              <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#C9F7CE] bg-[#F7FFF0] px-4 py-3.5 text-sm text-[#073A3B] sm:text-[15px]">
                <div className="flex items-start gap-2.5">
                  <LuBookmarkCheck className="mt-0.5 size-5 shrink-0 text-[#287E29]" aria-hidden />
                  <div>
                    <p className="font-bold">
                      Đã khôi phục tiến độ làm dở ({restoredCount}/{RIASEC_QUESTIONS.length} câu)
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
                    {RIASEC_QUESTIONS.map((question, index) => {
                      const value = answers[question.id];
                      const optionLabel = RIASEC_ANSWERS.find((item) => item.value === value)?.label ?? "Chưa chọn";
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
                        aria-describedby={`question-text-${question.id}`}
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
                          id={`question-text-${question.id}`}
                          className="mt-1 text-[18px] leading-snug font-bold text-[#073A3B] sm:text-[20px]"
                        >
                          {question.text}
                        </p>

                        <div className="mt-4 space-y-2">
                          {RIASEC_ANSWERS.map((option) => {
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
                                  id={`answer-${question.id}-${option.value}`}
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
                      <span>{submitting ? "Đang chấm điểm..." : "Nộp bài"}</span>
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
                      {showReview ? "Quay về trang câu hỏi" : "Xem lại 30 câu trước khi nộp"}
                    </Button>
                  )}
                </div>
              </div>
            </form>
          </div>

          {/* Cột phải ghim cố định: Tiến độ trực quan + Bản đồ 5 trang */}
          <aside className="space-y-4 lg:sticky lg:top-24">
            <QuizProgressCard
              completedCount={completed}
              totalQuestions={RIASEC_QUESTIONS.length}
              page={page}
              pageCount={PAGE_COUNT}
              gridColsClass="grid-cols-5"
              mapLabel="Bản đồ 5 trang câu hỏi"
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
                RIASEC_QUESTIONS.slice(pageIndex * PAGE_SIZE, (pageIndex + 1) * PAGE_SIZE).every((question) =>
                  Number.isInteger(answers[question.id]),
                )
              }
              isPageCurrent={(pageIndex) => pageIndex === page && !showReview}
              onSelectPage={(pageIndex) => moveTo(pageIndex)}
            />
          </aside>
        </div>
      </section>

      {/* PANEL 2: KẾT QUẢ CHÍNH THỨC (THANG 0–20 + PEARSON O*NET 31.0 + NGÀNH VIỆT NAM XÁC MINH) */}
      <section id="riasec-panel-results" hidden={tab !== "results"}>
        {!store.hydrated ? (
          <div className="h-64 animate-pulse rounded-[24px] border border-[#CFDFE2] bg-white/80" />
        ) : activeResult && activeScores ? (
          <div className="space-y-6">
            {/* Thanh lịch sử các lần làm bài (không ghi đè kết quả cũ) */}
            {historyItems.length > 0 && (
              <div className="rounded-2xl border border-[#CFDFE2] bg-white/95 px-4 py-3 shadow-2xs sm:px-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs font-extrabold text-[#073A3B] sm:text-sm">
                    <LuHistory className="size-4 text-[#287E29]" aria-hidden />
                    <span>Lịch sử làm bài của bạn ({historyItems.length} lần)</span>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {!store.user && (
                      <Link
                        href="/dang-nhap?next=/trac-nghiem"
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
                    const label = item.status === "INVALID_PROFILE" ? "Chưa phân hóa" : item.code?.join("") ?? "RIASEC";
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
                          <span className="font-mono font-extrabold text-[#073A3B]">{label}</span>
                          <span className="ml-1.5 text-[11px] text-slate-500">
                            {new Date(item.completedAt).toLocaleDateString("vi-VN")}
                            {idx === 0 ? " (Mới nhất)" : ""}
                          </span>
                        </button>
                        <button
                          type="button"
                          disabled={deletingId === item.id}
                          onClick={() => void handleDeleteHistoryItem(item.id)}
                          title="Xóa kết quả này khỏi lịch sử"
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

            {/* Biểu đồ 6 trục RIASEC thang 0–20 & Tổng hợp hồ sơ */}
            <div id="quiz-basis-section" className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)]">
              <div className="rounded-[24px] border border-[#CFDFE2] bg-white/95 p-5 shadow-[0_12px_34px_rgba(7,58,59,0.06)] backdrop-blur-md sm:p-7">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E9F3F4] pb-4">
                  <div>
                    <h2 className="text-lg font-extrabold tracking-tight text-[#073A3B] sm:text-xl">
                      Biểu đồ điểm 6 nhóm Holland RIASEC
                    </h2>
                    <p className="mt-0.5 text-xs text-slate-500">
                      {activeScores.maxScore === RIASEC_MINI_IP_MAX_GROUP_SCORE
                        ? "Mỗi nhóm gồm 5 hoạt động (0–4 điểm), tổng điểm mỗi nhóm từ 0 đến 20."
                        : `Bản ghi lưu trữ (${activeResult.answered} câu), thang điểm mỗi nhóm từ 0 đến ${activeScores.maxScore}.`}
                    </p>
                  </div>
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#E8FAE8] px-3 py-1 text-xs font-bold text-[#287E29]">
                    <LuCheck className="size-3.5" aria-hidden />
                    {new Date(activeResult.completedAt).toLocaleDateString("vi-VN")}
                  </span>
                </div>

                <div className="mt-5 space-y-4">
                  {RIASEC_ORDER.map((type) => {
                    const scoreVal = activeScores.scores[type];
                    const widthPct = activeScores.maxScore > 0 ? Math.min(100, (scoreVal / activeScores.maxScore) * 100) : 0;
                    const isTop = !activeIsInvalid && activeResult.code.includes(type);
                    const isTied = !activeIsInvalid && activeTiedSet.has(type);

                    return (
                      <div key={type}>
                        <div className="flex items-center justify-between gap-3 text-sm">
                          <div className="flex flex-wrap items-center gap-2">
                            <span
                              className={cn(
                                "inline-flex size-6 items-center justify-center rounded-md border text-xs font-extrabold",
                                RIASEC_BADGE_TONE[type],
                              )}
                            >
                              {type}
                            </span>
                            <h3 className={cn("font-bold", isTop ? "text-[#073A3B]" : "text-slate-700")}>
                              {RIASEC_INFO[type].label}
                            </h3>
                            {isTied && (
                              <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold text-amber-900">
                                Đồng điểm
                              </span>
                            )}
                          </div>
                          <span className="text-sm font-extrabold text-[#073A3B] tabular-nums">
                            {formatScore(scoreVal)} / {activeScores.maxScore}
                          </span>
                        </div>
                        <div
                          role="meter"
                          aria-label={RIASEC_INFO[type].label}
                          aria-valuemin={0}
                          aria-valuemax={activeScores.maxScore}
                          aria-valuenow={scoreVal}
                          className="mt-2 h-2.5 overflow-hidden rounded-full bg-[#E9F3F4]"
                        >
                          <div
                            className={cn("h-full rounded-full transition-all", RIASEC_BAR_COLOR[type])}
                            style={{ width: `${widthPct}%` }}
                          />
                        </div>
                        <p className="mt-1 text-xs leading-relaxed text-slate-500">{RIASEC_INFO[type].desc}</p>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="flex flex-col justify-between gap-6 rounded-[24px] border border-[#CFDFE2] bg-white/95 p-5 shadow-[0_12px_34px_rgba(7,58,59,0.06)] backdrop-blur-md sm:p-7">
                <div className="space-y-4">
                  <div className="border-b border-[#E9F3F4] pb-4">
                    <h2 className="text-lg font-extrabold tracking-tight text-[#073A3B] sm:text-xl">
                      Tổng hợp hồ sơ sở thích
                    </h2>
                    <p className="mt-0.5 text-xs text-slate-500">
                      Tóm tắt các nhóm sở thích nổi trội để làm cơ sở tra cứu ngành học phù hợp.
                    </p>
                  </div>

                  <InterestSummary result={activeResult} onRetake={startNewAttempt} />

                  {/* Lưu ý bắt buộc (Mục 15) */}
                  <div className="rounded-r-xl border-l-[3px] border-[#0F4F50] bg-[#F5F9FA] px-4 py-3.5 text-[13.5px] leading-relaxed text-slate-700">
                    <strong className="block font-bold text-[#073A3B]">Lưu ý quan trọng</strong>
                    <p className="mt-1">{MANDATORY_HOLLAND_DISCLAIMER}</p>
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
                  <Link
                    href="/nganh"
                    className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-[#073A3B] bg-white px-4 py-2 text-sm font-bold text-[#073A3B] transition-colors hover:bg-[#F3F9FA]"
                  >
                    <span>Tra cứu ngành học</span>
                    <LuArrowRight className="size-4 text-[#287E29]" aria-hidden />
                  </Link>
                </div>
              </div>
            </div>

            <RiasecMajorSuggestions
              key={activeResult.resultId ?? activeResult.completedAt}
              result={activeResult}
              initialReport={activeReport}
            />
          </div>
        ) : (
          <div className="rounded-[24px] border border-[#CFDFE2] bg-white/95 p-8 text-center shadow-[0_12px_34px_rgba(7,58,59,0.06)] backdrop-blur-md sm:p-10">
            <h2 className="text-lg font-extrabold text-[#073A3B]">
              {completed > 0
                ? `Bạn đang làm dở (${completed}/${RIASEC_QUESTIONS.length} câu)`
                : "Bạn chưa hoàn thành bài trắc nghiệm"}
            </h2>
            <p className="mx-auto mt-1.5 max-w-md text-sm leading-relaxed text-slate-600">
              Hoàn thành 30 câu hỏi Holland Mini-IP để nhận biểu đồ 6 nhóm sở thích (thang 0–20) cùng danh sách nghề nghiệp O*NET và ngành đại học tương đồng.
            </p>
            <Button className="mt-5" onClick={() => setTab("quiz")}>
              {completed > 0 ? "Tiếp tục làm bài" : "Bắt đầu làm bài"}
              <LuArrowRight aria-hidden />
            </Button>
          </div>
        )}
      </section>

      {/* NGUỒN DỮ LIỆU, GIẢI THÍCH QUY TẮC & GIẤY PHÉP SỬ DỤNG — BỐ CỤC TÀI LIỆU ĐẶC TẢ SẠCH, KHÔNG ICON */}
      <footer
        aria-labelledby="quiz-methodology-license-title"
        className="overflow-hidden rounded-[24px] border border-[#CFDFE2] bg-white/95 shadow-[0_12px_34px_rgba(7,58,59,0.05)] backdrop-blur-md"
      >
        <div className="flex flex-col gap-2 border-b border-[#E6EFF1] px-6 py-5 sm:flex-row sm:items-end sm:justify-between sm:px-8 sm:py-6">
          <div>
            <h2
              id="quiz-methodology-license-title"
              className="text-lg font-extrabold tracking-tight text-[#073A3B] sm:text-xl"
            >
              Nguồn dữ liệu, quy tắc chấm điểm &amp; giấy phép sử dụng
            </h2>
            <p className="mt-1 text-sm leading-relaxed text-slate-600">
              Vận hành hoàn toàn bằng dữ liệu nội bộ, không phụ thuộc O*NET API Key và không dùng AI để chấm điểm.
            </p>
          </div>
          <p className="shrink-0 text-xs font-semibold text-slate-500 tabular-nums">
            O*NET Mini-IP (30 câu) · O*NET 31.0 · Career Returns 05/10/2025
          </p>
        </div>

        <div className="divide-y divide-[#E6EFF1]">
          {/* Mục 1: Nguồn dữ liệu & tài liệu chính thức */}
          <section className="px-6 py-6 sm:px-8">
            <h3 className="text-[15px] font-bold tracking-tight text-[#073A3B] sm:text-base">
              1. Nguồn dữ liệu &amp; tài liệu chính thức
            </h3>
            <dl className="mt-4 divide-y divide-[#EFF5F6] border-t border-[#EFF5F6]">
              <div className="grid grid-cols-1 gap-1.5 py-3.5 sm:grid-cols-[210px_minmax(0,1fr)] sm:gap-8">
                <dt className="text-[13px] font-semibold text-[#073A3B]">Bộ câu hỏi gốc (30 câu)</dt>
                <dd className="max-w-[72ch] text-sm leading-relaxed text-slate-600">
                  <p>
                    O*NET Mini Interest Profiler (Rounds et al., 2016), phát triển bởi National Center for O*NET Development (USDOL/ETA).
                  </p>
                  <div className="mt-1.5 flex flex-wrap gap-x-5 gap-y-1 text-[13px]">
                    <a
                      href={RIASEC_SOURCE_URL}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-semibold text-[#287E29] underline decoration-[#287E29]/40 underline-offset-4 transition-colors hover:text-[#073A3B] hover:decoration-[#073A3B]"
                    >
                      Báo cáo phát triển Mini-IP
                    </a>
                    <a
                      href={RIASEC_MANUAL_URL}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-semibold text-[#287E29] underline decoration-[#287E29]/40 underline-offset-4 transition-colors hover:text-[#073A3B] hover:decoration-[#073A3B]"
                    >
                      Tài liệu hướng dẫn IP Manual
                    </a>
                  </div>
                </dd>
              </div>

              <div className="grid grid-cols-1 gap-1.5 py-3.5 sm:grid-cols-[210px_minmax(0,1fr)] sm:gap-8">
                <dt className="text-[13px] font-semibold text-[#073A3B]">Thuật toán &amp; ngưỡng phân loại</dt>
                <dd className="max-w-[72ch] text-sm leading-relaxed text-slate-600">
                  <a
                    href={RIASEC_CAREER_RETURNS_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-semibold text-[#287E29] underline decoration-[#287E29]/40 underline-offset-4 transition-colors hover:text-[#073A3B] hover:decoration-[#073A3B]"
                  >
                    Career Returns within the O*NET Interest Profiler Tools (công bố 05/10/2025)
                  </a>
                </dd>
              </div>

              <div className="grid grid-cols-1 gap-1.5 py-3.5 sm:grid-cols-[210px_minmax(0,1fr)] sm:gap-8">
                <dt className="text-[13px] font-semibold text-[#073A3B]">Cơ sở dữ liệu nghề nghiệp</dt>
                <dd className="max-w-[72ch] text-sm leading-relaxed text-slate-600">
                  <a
                    href={ONET_DATABASE_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-semibold text-[#287E29] underline decoration-[#287E29]/40 underline-offset-4 transition-colors hover:text-[#073A3B] hover:decoration-[#073A3B]"
                  >
                    O*NET 31.0 Database
                  </a>
                  <span className="mt-1 block text-slate-600">
                    Gồm 923 nghề nghiệp chuẩn. Hệ thống chỉ dùng thang điểm sở thích nghề nghiệp (Scale ID = OI) cho tương quan Pearson 6 chiều và lưu tách riêng giá trị nhóm cao nhất (Scale ID = IH) cho tra cứu đơn nhóm.
                  </span>
                </dd>
              </div>

              <div className="grid grid-cols-1 gap-1.5 py-3.5 sm:grid-cols-[210px_minmax(0,1fr)] sm:gap-8">
                <dt className="text-[13px] font-semibold text-[#073A3B]">Tham chiếu liên kết ngành – nghề</dt>
                <dd className="max-w-[72ch] text-sm leading-relaxed text-slate-600">
                  <a
                    href="https://www.onetcenter.org/crosswalks.html"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-semibold text-[#287E29] underline decoration-[#287E29]/40 underline-offset-4 transition-colors hover:text-[#073A3B] hover:decoration-[#073A3B]"
                  >
                    2020 CIP Crosswalk (Hoa Kỳ — chỉ dùng tham khảo)
                  </a>
                  <span className="mt-1 block text-slate-600">
                    Được đối chiếu cùng Danh mục ngành đào tạo đại học Việt Nam (Thông tư 09/2022/TT-BGDĐT) và chuẩn đầu ra của các cơ sở đào tạo.
                  </span>
                </dd>
              </div>
            </dl>
          </section>

          {/* Mục 2: Giải thích quy tắc chấm điểm & đối chiếu */}
          <section className="px-6 py-6 sm:px-8">
            <h3 className="text-[15px] font-bold tracking-tight text-[#073A3B] sm:text-base">
              2. Quy tắc chấm điểm &amp; đối chiếu
            </h3>
            <dl className="mt-4 divide-y divide-[#EFF5F6] border-t border-[#EFF5F6]">
              <div className="grid grid-cols-1 gap-1.5 py-3.5 sm:grid-cols-[210px_minmax(0,1fr)] sm:gap-8">
                <dt className="text-[13px] font-semibold text-[#073A3B]">Chấm điểm tại máy chủ</dt>
                <dd className="max-w-[72ch] text-sm leading-relaxed text-slate-600 tabular-nums">
                  Mỗi câu trả lời nhận điểm từ 0 (Rất không thích) đến 4 (Rất thích). Sáu nhóm R, I, A, S, E, C có đúng 5 câu mỗi nhóm nên tổng điểm từng nhóm nằm trong khoảng 0 đến 20. Kết quả chỉ được chấm khi hoàn thành đủ 30 câu hợp lệ.
                </dd>
              </div>

              <div className="grid grid-cols-1 gap-1.5 py-3.5 sm:grid-cols-[210px_minmax(0,1fr)] sm:gap-8">
                <dt className="text-[13px] font-semibold text-[#073A3B]">Hồ sơ không hợp lệ / phẳng</dt>
                <dd className="max-w-[72ch] text-sm leading-relaxed text-slate-600">
                  Khi người làm chọn cùng một đáp án cho cả 30 câu hoặc 6 nhóm đạt điểm bằng nhau (phương sai bằng 0), hệ thống không thực hiện phép chia cho 0 và không đề xuất ngành ngẫu nhiên. Các nhóm đồng điểm được trình bày bình đẳng.
                </dd>
              </div>

              <div className="grid grid-cols-1 gap-1.5 py-3.5 sm:grid-cols-[210px_minmax(0,1fr)] sm:gap-8">
                <dt className="text-[13px] font-semibold text-[#073A3B]">Đối chiếu Pearson 6 chiều</dt>
                <dd className="max-w-[72ch] space-y-3 text-sm leading-relaxed text-slate-600">
                  <p>
                    Tính hệ số tương quan Pearson (r) giữa hồ sơ 6 điểm R, I, A, S, E, C và từng nghề O*NET 31.0 theo chuẩn Mini-IP (2025); dưới r = 0,426 không đưa vào danh sách đề xuất. Khi số nghề khớp vượt 200, hệ thống tự rút gọn theo chuẩn và cho phép mở rộng.
                  </p>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-3 tabular-nums">
                    <div className="rounded-lg border border-[#DCE8EA] bg-[#F7FAFB] px-3 py-2">
                      <p className="text-xs font-semibold text-[#073A3B]">Rất cao (Best)</p>
                      <p className="mt-0.5 text-sm font-bold text-[#287E29]">r ≥ 0,729</p>
                    </div>
                    <div className="rounded-lg border border-[#DCE8EA] bg-[#F7FAFB] px-3 py-2">
                      <p className="text-xs font-semibold text-[#073A3B]">Cao (Good)</p>
                      <p className="mt-0.5 text-sm font-bold text-[#0F4F50]">0,608 ≤ r &lt; 0,729</p>
                    </div>
                    <div className="rounded-lg border border-[#DCE8EA] bg-[#F7FAFB] px-3 py-2">
                      <p className="text-xs font-semibold text-[#073A3B]">Vừa phải (Okay)</p>
                      <p className="mt-0.5 text-sm font-bold text-slate-700">0,426 ≤ r &lt; 0,608</p>
                    </div>
                  </div>
                </dd>
              </div>

              <div className="grid grid-cols-1 gap-1.5 py-3.5 sm:grid-cols-[210px_minmax(0,1fr)] sm:gap-8">
                <dt className="text-[13px] font-semibold text-[#073A3B]">Xếp hạng ngành Việt Nam</dt>
                <dd className="max-w-[72ch] text-sm leading-relaxed text-slate-600">
                  Quy tắc riêng của TriOVO: chỉ dùng các liên kết ngành – nghề đã xác minh, ưu tiên liên kết trực tiếp trước mở rộng theo thứ tự mức Best, Good, Okay rồi tới giá trị r cao hơn; tuyệt đối không quy đổi r thành phần trăm phù hợp hay khả năng thành công.
                </dd>
              </div>
            </dl>
          </section>

          {/* Mục 3: Giấy phép sử dụng & phạm vi khoa học */}
          <section className="px-6 py-6 sm:px-8">
            <h3 className="text-[15px] font-bold tracking-tight text-[#073A3B] sm:text-base">
              3. Giấy phép sử dụng &amp; giới hạn khoa học
            </h3>
            <dl className="mt-4 divide-y divide-[#EFF5F6] border-t border-[#EFF5F6]">
              <div className="grid grid-cols-1 gap-1.5 py-3.5 sm:grid-cols-[210px_minmax(0,1fr)] sm:gap-8">
                <dt className="text-[13px] font-semibold text-[#073A3B]">Bộ công cụ nguyên bản</dt>
                <dd className="max-w-[72ch] text-sm leading-relaxed text-slate-600">
                  Bản nguyên gốc O*NET Mini Interest Profiler áp dụng giấy phép Creative Commons Ghi công – Không phái sinh (CC BY-ND 4.0).
                </dd>
              </div>

              <div className="grid grid-cols-1 gap-1.5 py-3.5 sm:grid-cols-[210px_minmax(0,1fr)] sm:gap-8">
                <dt className="text-[13px] font-semibold text-[#073A3B]">Bản dịch &amp; tích hợp phần mềm</dt>
                <dd className="max-w-[72ch] text-sm leading-relaxed text-slate-600">
                  Phát hành theo{" "}
                  <a
                    href={ONET_TOOLS_LICENSE_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-semibold text-[#287E29] underline decoration-[#287E29]/40 underline-offset-4 transition-colors hover:text-[#073A3B] hover:decoration-[#073A3B]"
                  >
                    O*NET Tools Developer License
                  </a>
                  . TriOVO đã Việt hóa 30 câu cho học sinh THPT và xây dựng bảng liên kết sang ngành đào tạo tại Việt Nam. Bộ Lao động Hoa Kỳ (USDOL/ETA) không phê duyệt, xác nhận hay bảo trợ cho phiên bản điều chỉnh này.
                </dd>
              </div>

              <div className="grid grid-cols-1 gap-1.5 py-3.5 sm:grid-cols-[210px_minmax(0,1fr)] sm:gap-8">
                <dt className="text-[13px] font-semibold text-[#073A3B]">Cơ sở dữ liệu O*NET 31.0</dt>
                <dd className="max-w-[72ch] text-sm leading-relaxed text-slate-600">
                  Sử dụng theo{" "}
                  <a
                    href={CC_BY_4_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-semibold text-[#287E29] underline decoration-[#287E29]/40 underline-offset-4 transition-colors hover:text-[#073A3B] hover:decoration-[#073A3B]"
                  >
                    CC BY 4.0
                  </a>{" "}
                  và{" "}
                  <a
                    href={ONET_DB_LICENSE_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-semibold text-[#287E29] underline decoration-[#287E29]/40 underline-offset-4 transition-colors hover:text-[#073A3B] hover:decoration-[#073A3B]"
                  >
                    O*NET Database License
                  </a>
                  .
                </dd>
              </div>

              <div className="grid grid-cols-1 gap-1.5 py-3.5 sm:grid-cols-[210px_minmax(0,1fr)] sm:gap-8">
                <dt className="text-[13px] font-semibold text-[#073A3B]">Giới hạn kiểm định</dt>
                <dd className="max-w-[72ch] text-sm leading-relaxed text-slate-600">
                  Bản dịch tiếng Việt 30 câu và lớp gợi ý ngành hiện <strong>chưa trải qua kiểm định chuẩn hóa tâm lý học tại Việt Nam</strong>.
                </dd>
              </div>
            </dl>
          </section>
        </div>

        <div className="border-t border-[#E6EFF1] bg-[#F7FBF8] px-6 py-4 sm:px-8">
          <p className="max-w-[78ch] border-l-2 border-[#287E29] pl-3.5 text-[13px] leading-relaxed font-medium text-[#073A3B] sm:text-sm">
            <strong className="font-bold">Lưu ý định hướng:</strong> “{MANDATORY_HOLLAND_DISCLAIMER}”
          </p>
        </div>
      </footer>

      <ConfirmRestartDialog
        open={confirmRestartOpen}
        description="Các lựa chọn đang làm dở ở lượt hiện tại sẽ được xóa để bạn bắt đầu lại từ câu 1. Các kết quả trước đó đã nộp vẫn được giữ nguyên trong lịch sử."
        onCancel={() => setConfirmRestartOpen(false)}
        onConfirm={startNewAttempt}
      />
    </div>
  );
}
