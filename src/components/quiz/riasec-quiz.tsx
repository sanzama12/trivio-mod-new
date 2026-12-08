"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import {
  LuArrowLeft,
  LuArrowRight,
  LuBookmarkCheck,
  LuChartSpline,
  LuCheck,
  LuChevronDown,
  LuClipboardList,
  LuCompass,
  LuHexagon,
  LuHistory,
  LuInfo,
  LuPencil,
  LuRotateCcw,
  LuSparkles,
  LuTrash2,
  LuTriangleAlert,
} from "@/components/ui/icons";
import { RIASEC_ORDER } from "@/domain/riasec";
import {
  HOLLAND_FAQ_ITEMS,
  HOLLAND_GROUP_ACCORDIONS,
  HOLLAND_MAP_META,
  buildHollandArchetypeNarrative,
} from "@/domain/riasec-archetypes";
import {
  RIASEC_ANSWERS,
  RIASEC_QUESTIONS,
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

/** Tính phần trăm nguyên (0–100%) cho một nhóm sở thích. */
function computeGroupPercent(score: number, maxScore: number): number {
  if (!Number.isFinite(score) || maxScore <= 0) return 0;
  return Math.max(0, Math.min(100, Math.round((score / maxScore) * 100)));
}

/** Tạo đường cong Bezier mượt đi qua danh sách tọa độ (x, y). */
function buildSmoothSplinePath(points: ReadonlyArray<{ x: number; y: number }>): string {
  if (points.length === 0) return "";
  if (points.length === 1) return `M ${points[0].x} ${points[0].y}`;
  let d = `M ${points[0].x.toFixed(1)} ${points[0].y.toFixed(1)}`;
  for (let i = 0; i < points.length - 1; i += 1) {
    const p0 = points[i - 1] ?? points[i];
    const p1 = points[i];
    const p2 = points[i + 1];
    const p3 = points[i + 2] ?? p2;
    const tension = 0.22;
    const cp1x = p1.x + (p2.x - p0.x) * tension;
    const cp1y = p1.y + (p2.y - p0.y) * tension;
    const cp2x = p2.x - (p3.x - p1.x) * tension;
    const cp2y = p2.y - (p3.y - p1.y) * tension;
    d += ` C ${cp1x.toFixed(1)} ${cp1y.toFixed(1)}, ${cp2x.toFixed(1)} ${cp2y.toFixed(1)}, ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`;
  }
  return d;
}

/**
 * Biểu đồ "Bản đồ Holland" — 6 dải cột pastel R–I–A–S–E–C kết hợp đường cong mượt & nút chuyển đổi lục giác.
 */
function HollandMapChart({
  percents,
}: {
  percents: Record<RiasecType, number>;
}) {
  const [mode, setMode] = useState<"wave" | "hexagon">("wave");
  const [hovered, setHovered] = useState<RiasecType | null>(null);

  // Tọa độ biểu đồ 6 cột pastel (mode = "wave")
  const colWidth = 54;
  const colGap = 8;
  const startX = 20;
  const bandTop = 14;
  const bandHeight = 166;
  const plotTop = 44;
  const plotBottom = 164;

  const wavePoints = RIASEC_ORDER.map((type, idx) => {
    const xCenter = startX + idx * (colWidth + colGap) + colWidth / 2;
    const pct = percents[type];
    const y = plotBottom - (pct / 100) * (plotBottom - plotTop);
    return { type, pct, x: xCenter, y, colX: startX + idx * (colWidth + colGap) };
  });

  const splinePath = buildSmoothSplinePath(wavePoints);

  // Tọa độ biểu đồ lục giác Holland (mode = "hexagon")
  const cx = 203;
  const cy = 112;
  const maxR = 78;
  const hexAngles = RIASEC_ORDER.map((_, idx) => -Math.PI / 2 + (idx * Math.PI) / 3);
  const hexPolygon = RIASEC_ORDER.map((type, idx) => {
    const r = Math.max(8, (percents[type] / 100) * maxR);
    const x = cx + Math.cos(hexAngles[idx]) * r;
    const y = cy + Math.sin(hexAngles[idx]) * r;
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  }).join(" ");

  return (
    <div className="rounded-2xl border border-[#EAE8E1] bg-[#F7F6F1] p-4 sm:p-5">
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="text-[11px] font-extrabold tracking-[0.08em] text-[#0B7A53] uppercase">
            Phân bố điểm sở thích
          </p>
          <h2 className="mt-0.5 text-lg font-extrabold tracking-tight text-[#061B42] sm:text-xl">
            Bản đồ Holland
          </h2>
        </div>
        <button
          type="button"
          onClick={() => setMode((m) => (m === "wave" ? "hexagon" : "wave"))}
          title={mode === "wave" ? "Chuyển sang biểu đồ lục giác" : "Chuyển sang biểu đồ cột sóng"}
          aria-label={mode === "wave" ? "Chuyển sang biểu đồ lục giác" : "Chuyển sang biểu đồ cột sóng"}
          className="inline-flex size-9 cursor-pointer items-center justify-center rounded-xl border border-[#D4E4DC] bg-[#E8F6EE] text-[#0B5D4B] transition-colors hover:bg-[#D7EFE2]"
        >
          {mode === "wave" ? <LuHexagon className="size-4" aria-hidden /> : <LuChartSpline className="size-4" aria-hidden />}
        </button>
      </div>

      <div className="mt-3.5 rounded-xl bg-white p-3 shadow-[0_2px_10px_rgba(6, 27, 66,0.04)] sm:p-4">
        {mode === "wave" ? (
          <svg
            viewBox="0 0 406 210"
            role="img"
            aria-label="Biểu đồ Bản đồ Holland 6 nhóm R I A S E C"
            className="h-auto w-full select-none"
          >
            {wavePoints.map((pt) => {
              const meta = HOLLAND_MAP_META[pt.type];
              const isHover = hovered === pt.type;
              return (
                <g
                  key={pt.type}
                  onMouseEnter={() => setHovered(pt.type)}
                  onMouseLeave={() => setHovered(null)}
                >
                  <rect
                    x={pt.colX}
                    y={bandTop}
                    width={colWidth}
                    height={bandHeight}
                    rx={6}
                    fill={meta.columnTint}
                    opacity={isHover ? 1 : 0.88}
                  />
                  <text
                    x={pt.x}
                    y={bandTop + 19}
                    textAnchor="middle"
                    className="fill-[#061B42] text-[12px] font-extrabold"
                  >
                    {pt.type}
                  </text>
                  <text
                    x={pt.x}
                    y={bandTop + bandHeight + 19}
                    textAnchor="middle"
                    className="fill-slate-600 text-[10.5px] font-semibold"
                  >
                    {meta.shortName}
                  </text>
                </g>
              );
            })}

            <path
              d={splinePath}
              fill="none"
              stroke="#0B5D4B"
              strokeWidth={2.5}
              strokeLinecap="round"
            />

            {wavePoints.map((pt) => {
              const isHover = hovered === pt.type;
              return (
                <g
                  key={`node-${pt.type}`}
                  onMouseEnter={() => setHovered(pt.type)}
                  onMouseLeave={() => setHovered(null)}
                  className="cursor-pointer"
                >
                  <circle
                    cx={pt.x}
                    cy={pt.y}
                    r={isHover ? 6 : 4.5}
                    fill="#FFFFFF"
                    stroke="#0B5D4B"
                    strokeWidth={2.4}
                  />
                  <text
                    x={pt.x}
                    y={Math.max(plotTop - 5, pt.y - 9)}
                    textAnchor="middle"
                    className={cn(
                      "fill-[#061B42] text-[10px] font-extrabold transition-opacity",
                      isHover ? "opacity-100" : "opacity-75",
                    )}
                  >
                    {pt.pct}%
                  </text>
                </g>
              );
            })}
          </svg>
        ) : (
          <svg
            viewBox="0 0 406 224"
            role="img"
            aria-label="Biểu đồ lục giác Holland RIASEC"
            className="h-auto w-full select-none"
          >
            {[0.33, 0.66, 1].map((scale) => {
              const ring = RIASEC_ORDER.map((_, idx) => {
                const x = cx + Math.cos(hexAngles[idx]) * maxR * scale;
                const y = cy + Math.sin(hexAngles[idx]) * maxR * scale;
                return `${x.toFixed(1)},${y.toFixed(1)}`;
              }).join(" ");
              return (
                <polygon
                  key={scale}
                  points={ring}
                  fill="none"
                  stroke="#E2EAE7"
                  strokeWidth={1}
                />
              );
            })}
            {RIASEC_ORDER.map((type, idx) => {
              const xEnd = cx + Math.cos(hexAngles[idx]) * maxR;
              const yEnd = cy + Math.sin(hexAngles[idx]) * maxR;
              const xLabel = cx + Math.cos(hexAngles[idx]) * (maxR + 24);
              const yLabel = cy + Math.sin(hexAngles[idx]) * (maxR + 20);
              return (
                <g key={type}>
                  <line x1={cx} y1={cy} x2={xEnd} y2={yEnd} stroke="#E2EAE7" strokeWidth={1} />
                  <text
                    x={xLabel}
                    y={yLabel + 4}
                    textAnchor="middle"
                    className="fill-[#061B42] text-[11px] font-bold"
                  >
                    {type} · {percents[type]}%
                  </text>
                </g>
              );
            })}
            <polygon
              points={hexPolygon}
              fill="rgba(0, 200, 83, 0.18)"
              stroke="#0B5D4B"
              strokeWidth={2.4}
            />
          </svg>
        )}
      </div>
    </div>
  );
}

/** Khối thông tin giới thiệu & câu hỏi thường gặp cuối trang (đúng mẫu Slice 4 & Slice 5). */
function HollandEducationAndFaqSection() {
  return (
    <div className="space-y-6 pt-2">
      {/* Thẻ 1: Trắc nghiệm tính cách Holland (RIASEC) miễn phí */}
      <section className="rounded-2xl border border-[#E2E8E5] border-t-4 border-t-[#0B5D4B] bg-white p-6 shadow-[0_8px_24px_rgba(6, 27, 66,0.04)] sm:p-8">
        <h2 className="text-xl font-extrabold tracking-tight text-[#061B42] sm:text-2xl">
          Trắc nghiệm tính cách Holland (RIASEC) miễn phí
        </h2>
        <p className="mt-2.5 text-sm leading-relaxed text-slate-600 sm:text-[14.5px]">
          Bài trắc nghiệm gồm 60 câu hỏi ngắn mô tả các hoạt động công việc thực tế theo chuẩn{" "}
          <strong className="font-semibold text-[#061B42]">O*NET Interest Profiler Short Form</strong>. Mỗi nhóm sở
          thích có 10 câu (thang điểm 0–4, quy đổi trực quan 0–100%), giúp xác định chính xác{" "}
          <strong className="font-semibold text-[#061B42]">Mã Holland 3 chữ cái</strong> nổi trội và gợi ý danh sách
          nghề nghiệp phù hợp nhất với cá tính của bạn.
        </p>
        <p className="mt-2.5 text-sm leading-relaxed text-slate-600 sm:text-[14.5px]">
          Sau khi khám phá bản đồ sở thích, bạn có thể tiếp tục{" "}
          <Link href="/nganh" className="font-bold text-[#0B7A53] underline underline-offset-4 hover:text-[#061B42]">
            tra cứu điểm chuẩn &amp; ngành học đại học trên cả nước
          </Link>{" "}
          hoặc{" "}
          <Link
            href="/so-sanh?tab=nganh"
            className="font-bold text-[#0B7A53] underline underline-offset-4 hover:text-[#061B42]"
          >
            đặt các ngành lên bàn cân so sánh trực tiếp
          </Link>
          .
        </p>
      </section>

      {/* Thẻ 2: 6 nhóm Holland bao gồm gì? (Lưới 2 cột 6 accordion) */}
      <section className="rounded-2xl border border-[#E2E8E5] bg-white p-6 shadow-[0_8px_24px_rgba(6, 27, 66,0.04)] sm:p-8">
        <h2 className="text-base font-extrabold tracking-tight text-[#0B5D4B] sm:text-lg">
          6 nhóm Holland bao gồm gì?
        </h2>
        <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2">
          {HOLLAND_GROUP_ACCORDIONS.map((item) => (
            <details
              key={item.code}
              className="group rounded-xl border border-[#ECEBE6] bg-[#FAF9F6] px-4 py-3 transition-colors open:border-[#BFE8D1] open:bg-white"
            >
              <summary className="flex cursor-pointer list-none items-center justify-between gap-3 text-sm font-bold text-[#061B42]">
                <span>{item.question}</span>
                <LuChevronDown
                  className="size-4 shrink-0 text-[#0B7A53] transition-transform duration-200 group-open:rotate-180"
                  aria-hidden
                />
              </summary>
              <div className="mt-2.5 space-y-1.5 border-t border-[#EEF2F0] pt-2.5 text-xs leading-relaxed text-slate-600 sm:text-[13.5px]">
                <p>{item.answer}</p>
                <p>
                  <strong className="font-bold text-[#061B42]">Ngành tiêu biểu:</strong> {item.sampleMajors}
                </p>
              </div>
            </details>
          ))}
        </div>
      </section>

      {/* Thẻ 3: Câu hỏi thường gặp về trắc nghiệm Holland */}
      <section className="rounded-2xl border border-[#E2E8E5] bg-white p-6 shadow-[0_8px_24px_rgba(6, 27, 66,0.04)] sm:p-8">
        <h2 className="text-base font-extrabold tracking-tight text-[#0B5D4B] sm:text-lg">
          Câu hỏi thường gặp về trắc nghiệm Holland
        </h2>
        <div className="mt-4 space-y-3">
          {HOLLAND_FAQ_ITEMS.map((faq) => (
            <details
              key={faq.question}
              className="group rounded-xl border border-[#E6ECE9] bg-white px-4 py-3.5 transition-colors open:border-[#0B7A53]/40 open:bg-[#FCFDFC]"
            >
              <summary className="flex cursor-pointer list-none items-center justify-between gap-3 text-sm font-bold text-[#061B42] sm:text-[15px]">
                <span>{faq.question}</span>
                <LuChevronDown
                  className="size-4 shrink-0 text-[#0B7A53] transition-transform duration-200 group-open:rotate-180"
                  aria-hidden
                />
              </summary>
              <p className="mt-2.5 border-t border-[#EEF2F0] pt-2.5 text-xs leading-relaxed text-slate-600 sm:text-[14px]">
                {faq.answer}
              </p>
            </details>
          ))}
        </div>
      </section>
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

        if (initialResultId) {
          const opened = await openSavedResult(initialResultId);
          if (opened || cancelled) return;
        }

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
      setError(`Bạn cần hoàn thành đủ ${RIASEC_QUESTIONS.length} câu trước khi nộp bài. Còn thiếu: ${missingNumbers}${extra}.`);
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
      toast("Đã chấm điểm và lưu kết quả vào hồ sơ của bạn", "success");
      requestAnimationFrame(() => window.scrollTo({ top: 0, behavior: "smooth" }));
    } catch {
      setError(
        `Mất kết nối mạng khi gửi bài. Toàn bộ ${RIASEC_QUESTIONS.length} câu trả lời của bạn vẫn được giữ nguyên — vui lòng bấm Nộp bài lại.`,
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
    toast("Đã bắt đầu lượt làm bài 60 câu mới", "info");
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
          setTab("quiz");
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

  const activePercents: Record<RiasecType, number> | null = activeScores
    ? (Object.fromEntries(
        RIASEC_ORDER.map((type) => [type, computeGroupPercent(activeScores.scores[type], activeScores.maxScore)]),
      ) as Record<RiasecType, number>)
    : null;

  const archetypeNarrative = activeResult ? buildHollandArchetypeNarrative(activeResult.ranking) : null;

  return (
    <div className="mt-4 space-y-8">
      {/* PANEL 1: LÀM BÀI TRẮC NGHIỆM HOLLAND 60 CÂU (10 TRANG × 6 CÂU) */}
      <section id="riasec-panel-quiz" hidden={tab !== "quiz"}>
        <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_300px]">
          <div className="rounded-[24px] border border-[#C7D8DC] bg-white p-5 shadow-[0_12px_34px_rgba(6, 27, 66,0.06)] sm:p-8">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E4EFF1] pb-4">
              <div>
                <h1
                  ref={headingRef}
                  tabIndex={-1}
                  className="text-xl font-extrabold tracking-tight text-[#061B42] focus:outline-none sm:text-2xl"
                >
                  {showReview
                    ? `Kiểm tra lại toàn bộ ${RIASEC_QUESTIONS.length} câu trả lời`
                    : `Trắc nghiệm Holland RIASEC (60 câu) — Trang ${page + 1} / ${PAGE_COUNT}`}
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
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-[#CFE0F5] bg-white px-3.5 py-2 text-sm font-bold text-[#061B42] transition-colors hover:border-[#58AAE4] hover:bg-[#EBF5FF]"
                  >
                    <LuSparkles className="size-4 text-[#3576BC]" aria-hidden />
                    <span>Xem kết quả đã lưu</span>
                  </button>
                )}
                <span className="rounded-xl border border-[#B6D8FE] bg-[#EBF5FF] px-3.5 py-2 font-mono text-sm font-extrabold text-[#3576BC] tabular-nums">
                  {currentPageDoneCount}/{PAGE_SIZE} câu trang này
                </span>
              </div>
            </div>

            {!showReview && (
              <div className="mt-4 flex items-start gap-2.5 rounded-2xl border border-[#DCE8EA] bg-[#F6FAFF] px-4 py-3 text-xs leading-relaxed text-slate-700 sm:text-sm">
                <LuInfo className="mt-0.5 size-4 shrink-0 text-[#0A3D82]" aria-hidden />
                <p>
                  <strong>Hướng dẫn (60 câu):</strong> Không có câu trả lời đúng hay sai. Hãy chọn theo mức độ{" "}
                  <strong>bạn thích hay không thích làm hoạt động đó</strong>, không cần lo mình đã có kỹ năng đó hay
                  chưa.
                </p>
              </div>
            )}

            {restoredCount > 0 && restoredCount < RIASEC_QUESTIONS.length && (
              <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#B6D8FE] bg-[#F2F8FF] px-4 py-3.5 text-sm text-[#061B42] sm:text-[15px]">
                <div className="flex items-start gap-2.5">
                  <LuBookmarkCheck className="mt-0.5 size-5 shrink-0 text-[#3576BC]" aria-hidden />
                  <div>
                    <p className="font-bold">
                      Đã khôi phục tiến độ làm dở ({restoredCount}/{RIASEC_QUESTIONS.length} câu)
                      {migratedFromGuest ? " từ phiên trước đó" : ""}.
                    </p>
                    <p className="mt-0.5 text-xs text-[#3576BC] sm:text-sm">
                      Bạn đang ở trang {page + 1}/{PAGE_COUNT}. Tiếp tục chọn để hoàn thành bài trắc nghiệm.
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {incompletePage !== page && (
                    <button
                      type="button"
                      onClick={() => moveTo(incompletePage)}
                      className="cursor-pointer rounded-xl border border-[#B6D8FE] bg-white px-3.5 py-2 text-xs font-bold text-[#3576BC] transition hover:bg-[#E6F2FF] sm:text-sm"
                    >
                      Đến trang chưa làm ({incompletePage + 1})
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={requestRestart}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-[#CFE0F5] bg-white px-3.5 py-2 text-xs font-bold text-[#061B42] transition hover:bg-[#F3F8FF] sm:text-sm"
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
                      className="cursor-pointer rounded-xl border border-[#CFE0F5] bg-[#F3F8FF] px-4 py-2 text-sm font-bold text-[#061B42] hover:bg-[#E9F3F4]"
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
                          className="flex items-center justify-between gap-3 rounded-xl border border-[#DCE8EA] bg-[#F6FAFF] px-4 py-3 text-sm sm:text-[15px]"
                        >
                          <div className="min-w-0 flex-1">
                            <span className="font-bold text-[#061B42]">
                              <span className="mr-2 font-extrabold text-[#3576BC] tabular-nums">
                                Câu {index + 1}:
                              </span>
                              {question.text}
                            </span>
                            <p
                              className={cn(
                                "mt-1 text-sm font-semibold",
                                Number.isInteger(value) ? "text-[#3576BC]" : "text-danger-700",
                              )}
                            >
                              Đã chọn: {optionLabel}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => moveTo(targetPage, question.id)}
                            className="inline-flex min-h-10 shrink-0 cursor-pointer items-center gap-1.5 rounded-lg border border-[#CFE0F5] bg-white px-3.5 py-1.5 text-sm font-bold text-[#061B42] hover:border-[#58AAE4] hover:bg-[#EBF5FF]"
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
                        <legend className="px-2.5 text-[15px] font-extrabold tracking-tight text-[#0B7A53] sm:text-[16.5px]">
                          <span className="inline-flex items-center gap-1.5">
                            <span>Câu {qNumber} / {RIASEC_QUESTIONS.length}</span>
                            {isAnswered && <LuCheck className="size-4 text-[#00C853]" aria-hidden />}
                          </span>
                        </legend>

                        <p
                          id={`question-text-${question.id}`}
                          className="mt-1 text-[17.5px] leading-snug font-bold text-[#061B42] sm:text-[19.5px]"
                        >
                          {question.text}
                        </p>

                        <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-5">
                          {RIASEC_ANSWERS.map((option) => {
                            const isChecked = selectedVal === option.value;
                            return (
                              <label
                                key={option.value}
                                className={cn(
                                  "group flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-xl border px-3 py-2.5 text-center transition-all",
                                  (!draftLoaded || submitting) && "cursor-not-allowed opacity-60",
                                  isChecked
                                    ? "border-[#0B5D4B] bg-[#064E3B] font-bold text-white shadow-2xs"
                                    : "border-[#DCE8EA] bg-[#F9FBFC] font-medium text-slate-700 hover:border-[#00C853] hover:bg-[#F2FCF6]",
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
                                  className="sr-only"
                                />
                                <span className="text-[13.5px] leading-tight sm:text-sm">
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
                      className="inline-flex min-h-[50px] min-w-[230px] cursor-pointer items-center justify-center gap-2 rounded-full bg-[#064E3B] px-10 py-3 text-base font-extrabold text-white shadow-[0_8px_20px_rgba(6,78,59,0.22)] transition-all hover:bg-[#0B5D4B] active:translate-y-px disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      <span>{submitting ? "Đang phân tích kết quả..." : "Xem kết quả ngay"}</span>
                      <LuArrowRight className="size-5 text-[#6EE7B7]" aria-hidden />
                    </button>
                  ) : (
                    <div className="flex flex-wrap items-center justify-center gap-3">
                      <button
                        type="submit"
                        disabled={!draftLoaded || submitting}
                        className="inline-flex min-h-[50px] min-w-[230px] cursor-pointer items-center justify-center gap-2 rounded-full bg-[#064E3B] px-8 py-3 text-base font-extrabold text-white shadow-[0_8px_20px_rgba(6,78,59,0.22)] transition-all hover:bg-[#0B5D4B] active:translate-y-px disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        <span>Tiếp tục · Trang {page + 2}/{PAGE_COUNT}</span>
                        <LuArrowRight className="size-5 text-[#6EE7B7]" aria-hidden />
                      </button>
                      {allCompleted && (
                        <button
                          type="button"
                          disabled={!draftLoaded || submitting}
                          onClick={() => void finalizeSubmission()}
                          className="inline-flex min-h-[50px] cursor-pointer items-center justify-center gap-2 rounded-full border-2 border-[#064E3B] bg-[#ECFDF5] px-7 py-3 text-base font-extrabold text-[#064E3B] transition-colors hover:bg-[#D1FAE5] disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          <span>{submitting ? "Đang chấm điểm..." : "Nộp bài ngay"}</span>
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
                      {showReview ? "Quay về trang câu hỏi" : `Xem lại ${RIASEC_QUESTIONS.length} câu`}
                    </Button>
                  )}
                </div>
              </div>
            </form>
          </div>

          <aside className="space-y-4 lg:sticky lg:top-24">
            <QuizProgressCard
              completedCount={completed}
              totalQuestions={RIASEC_QUESTIONS.length}
              page={page}
              pageCount={PAGE_COUNT}
              gridColsClass="grid-cols-5"
              mapLabel={`Bản đồ ${PAGE_COUNT} trang (60 câu)`}
              disabled={!draftLoaded || submitting}
              statusNode={
                lastSavedAt !== null && completed > 0 ? (
                  <span className="mt-1 inline-flex items-center gap-1 text-xs font-semibold text-[#0B7A53] sm:text-sm">
                    <LuCheck className="size-4" aria-hidden />
                    Đã tự động lưu tiến độ
                  </span>
                ) : (
                  <span className="mt-1 block text-xs text-slate-500 sm:text-sm">Tự động lưu vào tài khoản</span>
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

      {/* PANEL 2: BÁO CÁO KẾT QUẢ CHUẨN MẪU (HERO + BẢN ĐỒ HOLLAND + XẾP HẠNG + CHÂN DUNG + NGHỀ O*NET) */}
      <section id="riasec-panel-results" hidden={tab !== "results"}>
        {!store.hydrated ? (
          <div className="h-72 animate-pulse rounded-2xl border border-[#E2E8E5] bg-white/80" />
        ) : activeResult && activeScores && activePercents && archetypeNarrative ? (
          <div className="space-y-8">
            {/* Thanh chuyển đổi lịch sử nếu người dùng có nhiều lần làm bài */}
            {historyItems.length > 1 && (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E2E8E5] bg-white px-4 py-3 shadow-2xs sm:px-6">
                <div className="flex items-center gap-2 text-xs font-bold text-[#061B42] sm:text-sm">
                  <LuHistory className="size-4 text-[#0B7A53]" aria-hidden />
                  <span>Các lần làm bài đã lưu ({historyItems.length}):</span>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {historyItems.slice(0, 5).map((item, idx) => {
                    const selected = activeResult.resultId === item.id;
                    const label = item.status === "INVALID_PROFILE" ? "Đồng đều" : item.code?.join("") ?? "RIASEC";
                    return (
                      <div
                        key={item.id}
                        className={cn(
                          "inline-flex items-center gap-1 rounded-full border px-3 py-1 text-xs transition-colors",
                          selected
                            ? "border-[#00C853] bg-[#ECFDF5] font-bold text-[#065F46]"
                            : "border-[#DCE6E3] bg-[#F8FAF9] text-slate-600 hover:border-[#00C853]",
                        )}
                      >
                        <button
                          type="button"
                          disabled={loadingResultId === item.id}
                          onClick={() => void openSavedResult(item.id)}
                          className="cursor-pointer"
                        >
                          <span className="font-mono font-extrabold">{label}</span>
                          <span className="ml-1.5 text-[11px] opacity-80">
                            {new Date(item.completedAt).toLocaleDateString("vi-VN")}
                            {idx === 0 ? " · Mới nhất" : ""}
                          </span>
                        </button>
                        <button
                          type="button"
                          disabled={deletingId === item.id}
                          onClick={() => void handleDeleteHistoryItem(item.id)}
                          title="Xóa kết quả này"
                          aria-label="Xóa kết quả này"
                          className="ml-1 cursor-pointer rounded-full p-0.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                        >
                          <LuTrash2 className="size-3" aria-hidden />
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* KHỐI A: HERO KẾT QUẢ SỞ THÍCH NGHỀ NGHIỆP + BẢN ĐỒ HOLLAND (SLICE 0) */}
            <div className="rounded-[24px] border border-[#E2E8E5] bg-white p-6 shadow-[0_12px_34px_rgba(6, 27, 66,0.05)] sm:p-8 lg:p-9">
              <div className="grid grid-cols-1 items-center gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.06fr)]">
                <div>
                  <div className="flex flex-wrap items-center gap-2.5">
                    <span className="inline-flex items-center rounded-md bg-[#00C853] px-2.5 py-1 font-mono text-xs font-extrabold tracking-widest text-white shadow-[0_2px_8px_rgba(0,200,83,0.28)]">
                      {activeIsInvalid ? "---" : activeResult.code.join("")}
                    </span>
                    <span className="text-xs font-extrabold tracking-[0.08em] text-[#0B7A53] uppercase">
                      Mã Holland của bạn
                    </span>
                  </div>

                  <h2 className="mt-3 text-3xl leading-[1.15] font-extrabold tracking-tight text-[#061B42] sm:text-[36px]">
                    Kết quả sở thích nghề nghiệp
                  </h2>

                  <p className="mt-3 max-w-[54ch] text-sm leading-relaxed text-slate-600 sm:text-[15px]">
                    Dựa trên {activeResult.answered || 60} câu trả lời của bạn, đây là 3 nhóm sở thích nổi trội nhất
                    định hình phong cách làm việc và môi trường nghề nghiệp phù hợp với bạn.
                  </p>

                  {activeIsInvalid ? (
                    <div className="mt-6 rounded-2xl border border-amber-300 bg-amber-50/90 p-4 text-sm leading-relaxed text-amber-950">
                      <div className="flex items-start gap-2.5">
                        <LuTriangleAlert className="mt-0.5 size-5 shrink-0 text-amber-700" aria-hidden />
                        <div>
                          <p className="font-bold">Điểm cả 6 nhóm đang bằng nhau hoàn toàn</p>
                          <p className="mt-1 text-xs sm:text-[13.5px]">
                            Bạn đã chọn mức độ giống nhau cho các câu hỏi nên chưa thể phân biệt nhóm sở thích nổi trội.
                            Hãy bấm làm lại và chọn sát cảm nhận thật với từng hoạt động nhé!
                          </p>
                          <button
                            type="button"
                            onClick={startNewAttempt}
                            className="mt-3 inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-[#064E3B] px-4 py-2 text-xs font-bold text-white hover:bg-[#0B5D4B]"
                          >
                            <LuRotateCcw className="size-3.5" aria-hidden />
                            <span>Làm lại bài trắc nghiệm</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="mt-6 grid grid-cols-3 gap-2.5 sm:gap-3.5">
                      {activeResult.ranking.slice(0, 3).map((group, idx) => (
                        <div
                          key={group}
                          className="rounded-xl border border-[#ECEAE3] bg-[#F7F6F1] px-3.5 py-3.5 sm:px-4 sm:py-4"
                        >
                          <p className="text-[11px] font-bold text-slate-400 tabular-nums">#{idx + 1}</p>
                          <p className="mt-0.5 truncate text-xs font-bold text-[#061B42] sm:text-sm">
                            {HOLLAND_MAP_META[group].shortName}
                          </p>
                          <p className="mt-1 text-2xl font-extrabold tracking-tight text-[#064E3B] tabular-nums sm:text-[28px]">
                            {activePercents[group]}%
                          </p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <HollandMapChart percents={activePercents} />
              </div>
            </div>

            {/* KHỐI B: BẢNG XẾP HẠNG NHÓM SỞ THÍCH + CHÂN DUNG "NGƯỜI XÂY DỰNG..." (SLICE 1) */}
            <div className="grid grid-cols-1 items-stretch gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.06fr)]">
              {/* Cột trái: Xếp hạng nhóm sở thích */}
              <div className="overflow-hidden rounded-2xl border border-[#E2E8E5] bg-white shadow-[0_8px_26px_rgba(6, 27, 66,0.04)]">
                <div className="flex items-center justify-between gap-3 border-b border-[#EEF2F0] px-5 py-5 sm:px-6">
                  <div>
                    <p className="text-[11px] font-extrabold tracking-[0.08em] text-[#0B7A53] uppercase">
                      Tổng quan 6 nhóm
                    </p>
                    <h2 className="mt-0.5 text-lg font-extrabold tracking-tight text-[#061B42] sm:text-xl">
                      Xếp hạng nhóm sở thích
                    </h2>
                  </div>
                  <span className="inline-flex size-8 items-center justify-center rounded-full bg-[#ECFDF5] text-[#0B7A53]">
                    <LuCompass className="size-4" aria-hidden />
                  </span>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full border-collapse text-left">
                    <thead>
                      <tr className="border-b border-[#EEF2F0] bg-[#FAFBF9] text-[11px] font-bold tracking-wider text-slate-400 uppercase">
                        <th className="py-2.5 pr-2 pl-5 sm:pl-6">Hạng</th>
                        <th className="px-2 py-2.5">Nhóm sở thích</th>
                        <th className="px-2 py-2.5">Điểm số</th>
                        <th className="py-2.5 pr-5 pl-2 sm:pr-6">Đặc điểm nổi bật</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#F0F3F1] text-xs sm:text-[13px]">
                      {activeResult.ranking.map((type, idx) => {
                        const meta = HOLLAND_MAP_META[type];
                        const isTied = !activeIsInvalid && activeTiedSet.has(type);
                        return (
                          <tr key={type} className="align-top transition-colors hover:bg-[#FAFDFB]">
                            <td className="py-3.5 pr-2 pl-5 font-extrabold text-[#0B7A53] tabular-nums sm:pl-6">
                              {idx + 1}
                            </td>
                            <td className="px-2 py-3.5 whitespace-nowrap">
                              <span className="font-extrabold text-[#061B42]">
                                {type} · {meta.shortName}
                              </span>
                              {isTied && (
                                <span className="mt-1 block w-fit rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold text-amber-900">
                                  Đồng điểm
                                </span>
                              )}
                            </td>
                            <td className="px-2 py-3.5 font-extrabold text-[#0B7A53] whitespace-nowrap tabular-nums">
                              {activePercents[type]}%
                            </td>
                            <td className="py-3.5 pr-5 pl-2 leading-relaxed text-slate-600 sm:pr-6">
                              {meta.tableTrait}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Cột phải: Chân dung tính cách nghề nghiệp (viền đậm trên cùng như mẫu) */}
              <div className="flex flex-col justify-between rounded-2xl border border-[#E2E8E5] border-t-4 border-t-[#0B5D4B] bg-white p-6 shadow-[0_8px_26px_rgba(6, 27, 66,0.04)] sm:p-8">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[11px] font-extrabold tracking-[0.08em] text-[#0B7A53] uppercase">
                      Nhóm tính cách nổi trội
                    </span>
                    {!activeIsInvalid && (
                      <span className="inline-flex items-center rounded bg-[#00C853] px-2 py-0.5 font-mono text-[11px] font-extrabold tracking-wider text-white">
                        {archetypeNarrative.codeText}
                      </span>
                    )}
                  </div>

                  <h2 className="mt-2.5 text-2xl font-extrabold tracking-tight text-[#061B42] sm:text-[30px]">
                    {activeIsInvalid ? "Chưa phân hóa nhóm nổi trội" : archetypeNarrative.archetypeTitle}
                  </h2>

                  {activeIsInvalid ? (
                    <p className="mt-4 text-sm leading-[1.8] text-slate-600 sm:text-[15px]">
                      Khi bạn chọn cùng một mức độ cho tất cả các câu hỏi, điểm số của 6 nhóm sở thích đều ngang bằng
                      nhau nên hệ thống chưa thể phác họa chính xác chân dung nghề nghiệp riêng của bạn. Hãy thử làm lại
                      bài trắc nghiệm 60 câu và ưu tiên đánh dấu cao hơn ở những hoạt động khiến bạn thực sự tò mò hoặc
                      hứng thú.
                    </p>
                  ) : (
                    <div className="mt-4 space-y-4 text-sm leading-[1.8] text-slate-700 sm:text-[15px]">
                      <p>{archetypeNarrative.paragraphs[0]}</p>
                      <p>{archetypeNarrative.paragraphs[1]}</p>
                    </div>
                  )}
                </div>

                {!activeIsInvalid && (
                  <div className="mt-6 rounded-xl border border-[#E4EEE9] bg-[#F6FBF8] px-4 py-3.5 text-xs leading-relaxed text-slate-600 sm:text-[13.5px]">
                    <strong className="font-bold text-[#061B42]">Lời khuyên chọn ngành:</strong> Sở thích nghề nghiệp là
                    kim chỉ nam giúp bạn học tập hứng thú lâu dài. Hãy kết hợp kết quả{" "}
                    <strong className="font-bold text-[#0B7A53]">{archetypeNarrative.codeText}</strong> cùng điểm thi dự
                    kiến và mức học phí phù hợp với gia đình.
                  </div>
                )}
              </div>
            </div>

            {/* KHỐI C: NGHỀ PHÙ HỢP THEO O*NET + NÚT HÀNH ĐỘNG + NGÀNH ĐẠI HỌC VIỆT NAM */}
            <RiasecMajorSuggestions
              key={activeResult.resultId ?? activeResult.completedAt}
              result={activeResult}
              initialReport={activeReport}
              onRetake={startNewAttempt}
            />
          </div>
        ) : (
          <div className="rounded-2xl border border-[#E2E8E5] bg-white p-8 text-center shadow-[0_10px_30px_rgba(6, 27, 66,0.05)] sm:p-10">
            <h2 className="text-xl font-extrabold text-[#061B42]">
              {completed > 0
                ? `Bạn đang làm dở (${completed}/${RIASEC_QUESTIONS.length} câu)`
                : "Bạn chưa hoàn thành bài trắc nghiệm 60 câu"}
            </h2>
            <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-slate-600">
              Hoàn thành 60 câu hỏi Holland RIASEC để xem Bản đồ Holland, chân dung sở thích nghề nghiệp và danh sách
              nghề O*NET phù hợp nhất.
            </p>
            <Button className="mt-5" onClick={() => setTab("quiz")}>
              {completed > 0 ? "Tiếp tục làm bài" : "Bắt đầu làm bài 60 câu"}
              <LuArrowRight aria-hidden />
            </Button>
          </div>
        )}
      </section>

      {/* KHỐI D: GIỚI THIỆU HOLLAND & CÂU HỎI THƯỜNG GẶP CUỐI TRANG (SLICE 4 & 5) */}
      <HollandEducationAndFaqSection />

      <ConfirmRestartDialog
        open={confirmRestartOpen}
        description="Các lựa chọn đang làm dở ở lượt hiện tại sẽ được xóa để bạn bắt đầu lại từ câu 1. Các kết quả trước đó đã nộp vẫn được giữ nguyên trong hồ sơ."
        onCancel={() => setConfirmRestartOpen(false)}
        onConfirm={startNewAttempt}
      />
    </div>
  );
}
