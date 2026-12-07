"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  LuArrowLeftRight,
  LuArrowRight,
  LuArrowUpRight,
  LuBuilding2,
  LuCheck,
  LuChevronDown,
  LuFilter,
  LuHeart,
  LuRotateCcw,
} from "@/components/ui/icons";
import {
  getOnetSectorVi,
  type MatchedFitTier,
  type MatchedOccupation,
  type RiasecRecommendationReport,
} from "@/domain/onet-riasec";
import { RIASEC_INFO, RIASEC_ORDER } from "@/domain/riasec";
import type { RiasecResult, RiasecType } from "@/domain/types";
import { extractSixScoreVector } from "@/services/riasec.service";
import { MAX_MAJOR_COMPARE, useTrovio } from "@/stores/trovio-store";
import { useToast } from "@/components/ui/toast";
import { cn } from "@/lib/cn";

const INITIAL_OCCS_VISIBLE = 15;
const INITIAL_MAJORS_VISIBLE = 6;

const PILLAR_COLORS: Record<RiasecType, string> = {
  R: "#7CE8B9",
  I: "#BEEFE1",
  A: "#DAE4FF",
  S: "#FAD7EC",
  E: "#FBD2B5",
  C: "#E6EEFA",
};

const FIT_DISPLAY_VI: Record<MatchedFitTier, { label: string; badgeClass: string }> = {
  BEST: {
    label: "Rất phù hợp",
    badgeClass: "border-[#86EFAC] bg-[#ECFDF5] text-[#065F46]",
  },
  GOOD: {
    label: "Phù hợp cao",
    badgeClass: "border-[#BAE6FD] bg-[#F0F9FF] text-[#075985]",
  },
  OKAY: {
    label: "Phù hợp",
    badgeClass: "border-[#DCE8EA] bg-[#F8FAFC] text-slate-700",
  },
};

const FILTER_OPTIONS: ReadonlyArray<{ value: string; label: string; zones: number[] }> = [
  { value: "all", label: "Lọc theo trình độ đào tạo (Tất cả)", zones: [] },
  { value: "4", label: "Trình độ đại học", zones: [4] },
  { value: "5", label: "Chuyên sâu / Sau đại học", zones: [5] },
  { value: "3", label: "Cao đẳng / Kỹ thuật chuyên môn", zones: [3] },
  { value: "2", label: "Đào tạo nghề cơ bản", zones: [1, 2] },
];

interface OccupationVietnameseDetailPayload {
  code: string;
  titleVi: string;
  sectorVi: string;
  descriptionVi: string;
  tasksVi: string[];
}

/** Chuyển hệ số tương quan r (0.426..1.0) sang độ rộng thanh trực quan (56%..98%). */
function correlationToBarPercent(r: number): number {
  const clamped = Math.max(0.42, Math.min(1, r));
  return Math.round(54 + ((clamped - 0.42) / 0.58) * 44);
}

/**
 * Chuẩn hóa tuyến tính vector 6 chiều về [0, 1] để đối chiếu trực quan hình dạng Pearson.
 * Khi biên độ điểm quá hẹp so với thang đo (gần phẳng), làm mượt tỷ lệ để không phóng đại nhiễu nhỏ.
 */
function normalizeVectorMinMax(
  scores: Record<RiasecType, number>,
  scaleMax = 40,
): Record<RiasecType, number> {
  const vals = RIASEC_ORDER.map((t) => scores[t] ?? 0);
  const min = Math.min(...vals);
  const max = Math.max(...vals);
  const span = max - min;
  if (span <= 1e-9) {
    return { R: 0.5, I: 0.5, A: 0.5, S: 0.5, E: 0.5, C: 0.5 };
  }
  const safeMax = Math.max(scaleMax, max, 1);
  const spreadWeight = Math.min(1, span / (safeMax * 0.18));
  return Object.fromEntries(
    RIASEC_ORDER.map((t) => {
      const v = scores[t] ?? 0;
      const minMaxVal = (v - min) / span;
      const absVal = Math.max(0, Math.min(1, v / safeMax));
      return [t, minMaxVal * spreadWeight + absVal * (1 - spreadWeight)];
    }),
  ) as Record<RiasecType, number>;
}

/** Tạo đường cong spline mượt đi qua 6 điểm R–I–A–S–E–C (kẹp biên ngang không vượt đỉnh/đáy). */
function buildMonotoneSplinePath(points: ReadonlyArray<{ x: number; y: number }>, yMin: number, yMax: number): string {
  if (points.length === 0) return "";
  if (points.length === 1) return `M ${points[0].x} ${points[0].y}`;
  let d = `M ${points[0].x.toFixed(1)} ${points[0].y.toFixed(1)}`;
  for (let i = 0; i < points.length - 1; i += 1) {
    const p0 = points[i - 1] ?? points[i];
    const p1 = points[i];
    const p2 = points[i + 1];
    const p3 = points[i + 2] ?? p2;
    const dx = p2.x - p1.x;
    const cp1x = p1.x + dx * 0.36;
    const cp2x = p2.x - dx * 0.36;
    const cp1y = Math.max(yMin, Math.min(yMax, p1.y + (p2.y - p0.y) * 0.18));
    const cp2y = Math.max(yMin, Math.min(yMax, p2.y - (p3.y - p1.y) * 0.18));
    d += ` C ${cp1x.toFixed(1)} ${cp1y.toFixed(1)}, ${cp2x.toFixed(1)} ${cp2y.toFixed(1)}, ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`;
  }
  return d;
}

/**
 * Biểu đồ đối chiếu 2 đường sóng chuẩn mẫu:
 * - Đường xanh đậm liền nét: "Hồ sơ của bạn"
 * - Đường xanh dương nét đứt: "Hồ sơ của nghề"
 * Trên nền 6 cột dọc pastel R – I – A – S – E – C.
 */
function OccupationProfileComparisonChart({
  userScores,
  occupationScores,
}: {
  userScores: Record<RiasecType, number>;
  occupationScores?: Record<RiasecType, number>;
}) {
  const normUser = normalizeVectorMinMax(userScores, 40);
  const normOcc = occupationScores ? normalizeVectorMinMax(occupationScores, 7) : normUser;

  const startX = 76;
  const stepX = 98;
  const topY = 18;
  const bottomY = 148;
  const pillarW = 15;

  const userPts = RIASEC_ORDER.map((type, idx) => ({
    type,
    x: startX + idx * stepX,
    y: bottomY - normUser[type] * (bottomY - topY),
  }));

  const occPts = RIASEC_ORDER.map((type, idx) => ({
    type,
    x: startX + idx * stepX,
    y: bottomY - normOcc[type] * (bottomY - topY),
  }));

  const userPath = buildMonotoneSplinePath(userPts, topY, bottomY);
  const occPath = buildMonotoneSplinePath(occPts, topY, bottomY);

  return (
    <div className="mx-auto max-w-[780px] rounded-xl bg-white px-4 py-5 shadow-[0_2px_12px_rgba(6, 27, 66,0.04)] sm:px-8 sm:py-6">
      <svg
        viewBox="0 0 642 182"
        role="img"
        aria-label="Biểu đồ so sánh Hồ sơ của bạn và Hồ sơ của nghề trên 6 trục R I A S E C"
        className="h-auto w-full select-none"
      >
        {/* 6 cột trụ màu pastel R - I - A - S - E - C */}
        {RIASEC_ORDER.map((type, idx) => {
          const x = startX + idx * stepX;
          return (
            <g key={type}>
              <rect
                x={x - pillarW / 2}
                y={topY}
                width={pillarW}
                height={bottomY - topY}
                rx={5}
                fill={PILLAR_COLORS[type]}
              />
              <text
                x={x}
                y={bottomY + 25}
                textAnchor="middle"
                className="fill-[#061B42] text-[14px] font-extrabold"
              >
                {type}
              </text>
            </g>
          );
        })}

        {/* Đường chân ngang */}
        <line x1={22} y1={bottomY} x2={620} y2={bottomY} stroke="#E5E7EB" strokeWidth={1.3} />

        {/* Đường nét đứt xanh dương: Hồ sơ của nghề */}
        <path
          d={occPath}
          fill="none"
          stroke="#3B66B0"
          strokeWidth={2.7}
          strokeDasharray="9 6"
          strokeLinecap="round"
        />

        {/* Đường liền nét xanh lục đậm: Hồ sơ của bạn */}
        <path
          d={userPath}
          fill="none"
          stroke="#065F46"
          strokeWidth={3.6}
          strokeLinecap="round"
        />
      </svg>

      {/* Chú giải 2 đường ngay bên dưới R I A S E C */}
      <div className="mt-2 flex flex-wrap items-center justify-center gap-7 text-xs font-extrabold text-[#061B42] sm:gap-12 sm:text-[13px]">
        <div className="inline-flex items-center gap-3">
          <span className="inline-block h-[3.5px] w-12 rounded-full bg-[#065F46]" aria-hidden />
          <span>Hồ sơ của bạn</span>
        </div>
        <div className="inline-flex items-center gap-3">
          <span className="inline-block w-12 border-t-[2.8px] border-dashed border-[#3B66B0]" aria-hidden />
          <span>Hồ sơ của nghề</span>
        </div>
      </div>
    </div>
  );
}

export function RiasecMajorSuggestions({
  result,
  initialReport = null,
  onRetake,
}: {
  result: RiasecResult;
  initialReport?: RiasecRecommendationReport | null;
  onRetake?: () => void;
}) {
  const {
    inMajorCompare,
    toggleMajorCompare,
    isInterestedMajor,
    toggleInterestedMajor,
    hydrated,
  } = useTrovio();
  const toast = useToast();

  const isInvalid = result.status === "INVALID_PROFILE" || result.isFlatProfile;
  const userScoreVector = extractSixScoreVector(result).scores;

  const [report, setReport] = useState<RiasecRecommendationReport | null>(initialReport);
  const [status, setStatus] = useState<"loading" | "ready" | "error">(initialReport ? "ready" : "loading");
  const [filterValue, setFilterValue] = useState<string>("all");
  const [attempt, setAttempt] = useState(0);
  const [visibleOccs, setVisibleOccs] = useState(INITIAL_OCCS_VISIBLE);
  const [visibleMajors, setVisibleMajors] = useState(INITIAL_MAJORS_VISIBLE);
  const [expandedOccCode, setExpandedOccCode] = useState<string | null>(null);
  const [detailByCode, setDetailByCode] = useState<Record<string, OccupationVietnameseDetailPayload>>({});
  const [loadingDetailCode, setLoadingDetailCode] = useState<string | null>(null);

  const selectedFilter = FILTER_OPTIONS.find((f) => f.value === filterValue) ?? FILTER_OPTIONS[0];
  const jobZones = selectedFilter.zones;

  const hasInitialMatchingDefault =
    Boolean(initialReport) &&
    jobZones.length === (initialReport?.appliedFilters.jobZones.length ?? 0) &&
    attempt === 0;

  useEffect(() => {
    if (isInvalid) return;
    if (hasInitialMatchingDefault && initialReport) {
      setReport(initialReport);
      setStatus("ready");
      return;
    }

    const controller = new AbortController();
    setStatus("loading");

    const payload = result.resultId
      ? { resultId: result.resultId, jobZones, override200Cap: false }
      : { result, jobZones, override200Cap: false };

    fetch("/api/v1/quiz/recommendations", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
      cache: "no-store",
      signal: controller.signal,
    })
      .then(async (response) => {
        if (!response.ok) throw new Error("recommendations unavailable");
        const json = (await response.json()) as { data?: { report?: RiasecRecommendationReport } };
        if (!json.data?.report) throw new Error("invalid report");
        setReport(json.data.report);
        setStatus("ready");
      })
      .catch(() => {
        if (!controller.signal.aborted) setStatus("error");
      });

    return () => controller.abort();
  }, [result, isInvalid, jobZones, attempt, hasInitialMatchingDefault, initialReport]);

  // Khi bấm mở rộng 1 nghề, chỉ gọi API bổ sung nếu trong báo cáo chưa có sẵn mô tả & công việc tiếng Việt
  useEffect(() => {
    if (!expandedOccCode || detailByCode[expandedOccCode]) return;
    const inlineOcc = report?.occupations.find((o) => o.code === expandedOccCode);
    if (
      inlineOcc?.descriptionVi &&
      inlineOcc.descriptionVi.trim().length >= 20 &&
      inlineOcc.tasksVi &&
      inlineOcc.tasksVi.length >= 3
    ) {
      return;
    }
    const code = expandedOccCode;
    const controller = new AbortController();
    setLoadingDetailCode(code);

    fetch(`/api/v1/quiz/occupation-detail?code=${encodeURIComponent(code)}`, {
      signal: controller.signal,
    })
      .then(async (res) => {
        if (!res.ok) return;
        const json = (await res.json()) as { data?: OccupationVietnameseDetailPayload };
        if (json.data) {
          setDetailByCode((prev) => ({ ...prev, [code]: json.data! }));
        }
      })
      .catch(() => undefined)
      .finally(() => {
        if (!controller.signal.aborted) {
          setLoadingDetailCode((cur) => (cur === code ? null : cur));
        }
      });

    return () => controller.abort();
  }, [expandedOccCode, detailByCode]);

  if (isInvalid) return null;

  const handleToggleFavorite = (majorId: string, majorName: string) => {
    const added = toggleInterestedMajor(majorId);
    toast(
      added ? `Đã lưu ngành "${majorName}" vào yêu thích` : `Đã bỏ lưu ngành "${majorName}"`,
      added ? "success" : "info",
    );
  };

  const handleToggleCompare = (majorId: string, majorName: string) => {
    const outcome = toggleMajorCompare(majorId);
    if (outcome === "added") toast(`Đã thêm "${majorName}" vào so sánh ngành`, "success");
    else if (outcome === "removed") toast(`Đã bỏ "${majorName}" khỏi so sánh ngành`, "info");
    else toast(`Chỉ so sánh tối đa ${MAX_MAJOR_COMPARE} ngành cùng lúc`, "warning");
  };

  const occupations = report?.occupations ?? [];
  const majors = report?.majors ?? [];
  const shownOccs = occupations.slice(0, visibleOccs);
  const shownMajors = majors.slice(0, visibleMajors);
  const userStrongTop3 = result.ranking.slice(0, 3);

  // Tra cứu nhanh các ngành đại học Việt Nam liên kết với từng mã nghề O*NET
  const majorsByOccCode = new Map<string, Array<{ id: string; slug: string; name: string }>>();
  for (const m of majors) {
    for (const basis of m.basisOccupations) {
      const list = majorsByOccCode.get(basis.code) ?? [];
      if (!list.some((x) => x.id === m.major.id)) {
        list.push({ id: m.major.id, slug: m.major.slug, name: m.major.name });
        majorsByOccCode.set(basis.code, list);
      }
    }
  }

  return (
    <div className="space-y-8">
      {/* KHỐI 1: DANH SÁCH NGHỀ PHÙ HỢP THEO O*NET + KHUNG MỞ RỘNG CHI TIẾT SO SÁNH 2 ĐƯỜNG */}
      <section
        className="overflow-hidden rounded-2xl border border-[#E2E8E5] border-t-4 border-t-[#0B5D4B] bg-white shadow-[0_10px_30px_rgba(6, 27, 66,0.05)]"
        aria-labelledby="quiz-occupation-title"
      >
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#EEF2F0] px-5 py-5 sm:px-7 sm:py-6">
          <div>
            <p className="text-[11px] font-extrabold tracking-[0.08em] text-[#0B7A53] uppercase">
              Gợi ý nghề nghiệp
            </p>
            <h2
              id="quiz-occupation-title"
              className="mt-1 text-xl font-extrabold tracking-tight text-[#061B42] sm:text-2xl"
            >
              Nghề phù hợp theo O*NET
            </h2>
            <p className="mt-1 text-xs text-slate-500 sm:text-[13.5px]">
              Bấm vào bất kỳ nghề nào để xem biểu đồ đối chiếu sở thích, mô tả nghề và công việc thường làm
            </p>
          </div>

          <div className="relative inline-flex items-center">
            <LuFilter
              className="pointer-events-none absolute left-3.5 size-3.5 text-[#0B5D4B]"
              aria-hidden
            />
            <select
              aria-label="Lọc nghề nghiệp theo trình độ đào tạo"
              value={filterValue}
              onChange={(e) => {
                setFilterValue(e.target.value);
                setVisibleOccs(INITIAL_OCCS_VISIBLE);
                setVisibleMajors(INITIAL_MAJORS_VISIBLE);
                setExpandedOccCode(null);
              }}
              className="h-10 cursor-pointer appearance-none rounded-full border border-[#CBD8D5] bg-white pr-9 pl-9 text-xs font-bold text-[#061B42] transition-colors hover:border-[#0B5D4B] focus:border-[#0B5D4B] focus:outline-none sm:text-[13px]"
            >
              {FILTER_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
            <LuChevronDown
              className="pointer-events-none absolute right-3.5 size-3.5 text-slate-500"
              aria-hidden
            />
          </div>
        </div>

        {status === "loading" && (
          <div role="status" className="divide-y divide-[#F1F4F2] px-5 py-2 sm:px-7">
            {[0, 1, 2, 3, 4, 5].map((idx) => (
              <div key={idx} className="flex items-center justify-between gap-4 py-4">
                <div className="h-10 w-64 animate-pulse rounded-lg bg-slate-100" />
                <div className="h-6 w-40 animate-pulse rounded-lg bg-slate-100" />
              </div>
            ))}
          </div>
        )}

        {status === "error" && (
          <div className="m-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3.5 text-sm text-amber-950 sm:m-7">
            <span>Chưa tải được danh sách nghề nghiệp phù hợp lúc này.</span>
            <button
              type="button"
              onClick={() => {
                setStatus("loading");
                setAttempt((v) => v + 1);
              }}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-amber-300 bg-white px-3 py-1.5 text-xs font-bold text-amber-900 hover:bg-amber-100"
            >
              <LuRotateCcw className="size-3.5" aria-hidden />
              Thử lại
            </button>
          </div>
        )}

        {status === "ready" && (
          <>
            {shownOccs.length > 0 ? (
              <ol className="divide-y divide-[#EEF2F0]">
                {shownOccs.map((occ: MatchedOccupation, index: number) => {
                  const rank = index + 1;
                  const isTopThree = rank <= 3;
                  const isExpanded = expandedOccCode === occ.code;
                  const barWidth = correlationToBarPercent(occ.correlation);
                  const fitMeta = FIT_DISPLAY_VI[occ.tier];
                  const sectorVi = getOnetSectorVi(occ.code);
                  const relatedMajors = majorsByOccCode.get(occ.code) ?? [];
                  const loadedDetail = detailByCode[occ.code];
                  const hasInlineDetail = Boolean(
                    occ.descriptionVi &&
                      occ.descriptionVi.trim().length >= 20 &&
                      occ.tasksVi &&
                      occ.tasksVi.length >= 3,
                  );
                  const isDetailLoading = loadingDetailCode === occ.code && !loadedDetail && !hasInlineDetail;
                  const displayTitle = loadedDetail?.titleVi || occ.titleVi || occ.titleEn;

                  const occRankedDims = occ.scores
                    ? [...RIASEC_ORDER].sort((a, b) => (occ.scores?.[b] ?? 0) - (occ.scores?.[a] ?? 0))
                    : [];
                  const occTopDims =
                    occ.highPointCodes && occ.highPointCodes.length > 0
                      ? occ.highPointCodes
                      : occRankedDims.slice(0, 3);
                  const sharedStrongDims = userStrongTop3.filter((d) => occTopDims.includes(d));
                  const highlightDims = (sharedStrongDims.length > 0 ? sharedStrongDims : occTopDims.slice(0, 2)).map(
                    (d) => `${d} (${RIASEC_INFO[d].label})`,
                  );

                  return (
                    <li key={occ.code} className="overflow-hidden">
                      {/* Thanh tiêu đề nghề (bấm toàn hàng để mở rộng / thu gọn) */}
                      <div
                        role="button"
                        tabIndex={0}
                        aria-expanded={isExpanded}
                        onClick={() => setExpandedOccCode((prev) => (prev === occ.code ? null : occ.code))}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" || e.key === " ") {
                            e.preventDefault();
                            setExpandedOccCode((prev) => (prev === occ.code ? null : occ.code));
                          }
                        }}
                        className={cn(
                          "flex cursor-pointer flex-col gap-3 px-5 py-4 transition-colors focus-visible:outline-none sm:flex-row sm:items-center sm:justify-between sm:gap-4 sm:px-7 sm:py-4.5",
                          isExpanded
                            ? "border-[1.5px] border-[#0B5D4B] bg-white"
                            : "hover:bg-[#FAFDFB]",
                        )}
                      >
                        <div className="flex min-w-0 items-start gap-3.5">
                          <span
                            className={cn(
                              "mt-0.5 inline-flex size-8 shrink-0 items-center justify-center rounded-lg text-xs font-extrabold tabular-nums",
                              isTopThree
                                ? "bg-[#00C853] text-white shadow-[0_2px_8px_rgba(0,200,83,0.28)]"
                                : "bg-[#F2F4F3] text-slate-700",
                            )}
                          >
                            {rank}
                          </span>
                          <div className="min-w-0">
                            <h3 className="text-[15px] font-bold leading-snug text-[#061B42] sm:text-[15.5px]">
                              {displayTitle}
                            </h3>
                            <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                              <span className="inline-block rounded-md bg-[#F4F3EE] px-2.5 py-0.5 text-[11.5px] font-medium text-slate-600">
                                {sectorVi}
                              </span>
                            </div>
                          </div>
                        </div>

                        <div className="flex shrink-0 items-center justify-between gap-4 pl-11 sm:justify-end sm:pl-0">
                          <div className="w-36 sm:w-44">
                            <div className="flex items-center justify-between text-[11.5px] font-bold text-[#0B7A53]">
                              <span>{fitMeta.label}</span>
                            </div>
                            <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-[#E6F4EC]">
                              <div
                                className="h-full rounded-full bg-[#00C853] transition-all duration-300"
                                style={{ width: `${barWidth}%` }}
                              />
                            </div>
                          </div>

                          <span
                            className="inline-flex h-8 shrink-0 items-center gap-1 rounded-full border border-[#D5E0DD] bg-white px-3.5 text-xs font-semibold text-[#061B42] transition-colors hover:border-[#0B5D4B]"
                          >
                            <span>{isExpanded ? "Thu gọn" : "Chi tiết"}</span>
                            <LuChevronDown
                              className={cn(
                                "size-3.5 text-slate-500 transition-transform duration-200",
                                isExpanded && "rotate-180",
                              )}
                              aria-hidden
                            />
                          </span>
                        </div>
                      </div>

                      {/* KHUNG CHI TIẾT KHI MỞ RỘNG (ĐÚNG MẪU: BIỂU ĐỒ 2 ĐƯỜNG + MÔ TẢ NGHỀ + VÌ SAO PHÙ HỢP + CÔNG VIỆC THƯỜNG LÀM) */}
                      {isExpanded && (
                        <div className="border-b border-[#E6E4DC] bg-[#FAF9F5] px-5 py-6 sm:px-8 sm:py-7">
                          <OccupationProfileComparisonChart
                            userScores={userScoreVector}
                            occupationScores={occ.scores}
                          />

                          <div className="mt-6 grid grid-cols-1 gap-7 border-t border-[#E6E4DC] pt-6 md:grid-cols-2 md:gap-10">
                            {/* Cột trái: Mô tả nghề & Vì sao phù hợp */}
                            <div>
                              <h4 className="text-[13.5px] font-extrabold text-[#0B7A53]">Mô tả nghề</h4>
                              {isDetailLoading ? (
                                <div className="mt-2.5 space-y-2">
                                  <div className="h-4 w-full animate-pulse rounded bg-[#ECEAE2]" />
                                  <div className="h-4 w-11/12 animate-pulse rounded bg-[#ECEAE2]" />
                                  <div className="h-4 w-4/5 animate-pulse rounded bg-[#ECEAE2]" />
                                </div>
                              ) : (
                                <p className="mt-2 text-[14px] leading-[1.75] text-slate-700">
                                  {loadedDetail?.descriptionVi ||
                                    occ.descriptionVi ||
                                    `${displayTitle} là vị trí chuyên môn thuộc lĩnh vực ${sectorVi.toLowerCase()}, thực hiện các nghiệp vụ đặc thù theo quy chuẩn kỹ thuật và quy trình vận hành nhằm đảm bảo chất lượng, hiệu quả và độ an toàn của công việc.`}
                                </p>
                              )}

                              <h4 className="mt-5 text-[13.5px] font-extrabold text-[#0B7A53]">Vì sao phù hợp</h4>
                              <p className="mt-2 text-[14px] leading-[1.75] text-slate-700">
                                <strong className="font-extrabold text-[#061B42]">O*NET</strong> xếp nghề này ở mức{" "}
                                <span className="lowercase">{fitMeta.label}</span> (tương quan hình dạng{" "}
                                <strong className="font-mono font-bold text-[#061B42]">
                                  r = {occ.correlation.toFixed(2)}
                                </strong>
                                ) vì hồ sơ sở thích của nghề đồng điệu rõ ở các chiều nổi trội:{" "}
                                <strong className="font-extrabold text-[#0B7A53]">
                                  {highlightDims.join(", ")}
                                </strong>
                                .
                              </p>

                              {relatedMajors.length > 0 && (
                                <div className="mt-4 flex flex-wrap items-center gap-1.5 pt-1">
                                  <span className="text-xs font-bold text-[#061B42]">
                                    {filterValue === "3" || filterValue === "2"
                                      ? "Ngành đào tạo liên quan:"
                                      : "Ngành đại học liên quan:"}
                                  </span>
                                  {relatedMajors.map((m) => (
                                    <Link
                                      key={m.id}
                                      href={`/nganh/${m.slug}`}
                                      className="inline-flex items-center gap-1 rounded-full border border-[#B7EBD0] bg-white px-2.5 py-0.5 text-xs font-bold text-[#0B5D4B] hover:bg-[#ECFDF5]"
                                    >
                                      <span>{m.name}</span>
                                      <LuArrowUpRight className="size-3" aria-hidden />
                                    </Link>
                                  ))}
                                </div>
                              )}
                            </div>

                            {/* Cột phải: Công việc thường làm */}
                            <div>
                              <h4 className="text-[13.5px] font-extrabold text-[#0B7A53]">Công việc thường làm</h4>
                              {isDetailLoading ? (
                                <div className="mt-2.5 space-y-2.5">
                                  <div className="h-4 w-full animate-pulse rounded bg-[#ECEAE2]" />
                                  <div className="h-4 w-11/12 animate-pulse rounded bg-[#ECEAE2]" />
                                  <div className="h-4 w-10/12 animate-pulse rounded bg-[#ECEAE2]" />
                                  <div className="h-4 w-9/12 animate-pulse rounded bg-[#ECEAE2]" />
                                </div>
                              ) : (
                                <ul className="mt-2 space-y-2.5 text-[14px] leading-[1.7] text-slate-700">
                                  {(
                                    loadedDetail?.tasksVi ??
                                    (occ.tasksVi && occ.tasksVi.length >= 3 ? occ.tasksVi : null) ?? [
                                      `Thực hiện các nghiệp vụ chuyên môn cốt lõi của vị trí ${displayTitle.toLowerCase()} theo quy chuẩn kỹ thuật.`,
                                      `Theo dõi, kiểm tra thông số vận hành và xử lý kịp thời các tình huống phát sinh trong phạm vi phụ trách.`,
                                      `Phối hợp thông tin chặt chẽ với các bộ phận liên quan trong lĩnh vực ${sectorVi.toLowerCase()}.`,
                                      "Ghi nhận hồ sơ, lập báo cáo định kỳ và tuân thủ quy định an toàn – chất lượng của tổ chức.",
                                    ]
                                  ).map((task, tIdx) => (
                                    <li key={tIdx} className="flex items-start gap-2">
                                      <span className="mt-0.5 shrink-0 font-bold text-slate-500" aria-hidden>
                                        •
                                      </span>
                                      <span>{task}</span>
                                    </li>
                                  ))}
                                </ul>
                              )}
                            </div>
                          </div>
                        </div>
                      )}
                    </li>
                  );
                })}
              </ol>
            ) : (
              <div className="p-6 text-center text-sm text-slate-600 sm:p-8">
                Chưa có nghề nghiệp nào khớp với bộ lọc trình độ đào tạo đang chọn. Hãy chuyển bộ lọc về{" "}
                <button
                  type="button"
                  onClick={() => setFilterValue("all")}
                  className="cursor-pointer font-bold text-[#0B7A53] underline"
                >
                  Tất cả trình độ
                </button>
                .
              </div>
            )}

            {occupations.length > visibleOccs && (
              <div className="border-t border-[#EEF2F0] px-5 py-4 sm:px-7">
                <button
                  type="button"
                  onClick={() => setVisibleOccs((count) => count + 15)}
                  className="flex h-11 w-full cursor-pointer items-center justify-center gap-1.5 rounded-full border border-[#CBD8D5] bg-white text-xs font-bold text-[#061B42] transition-colors hover:border-[#0B5D4B] hover:bg-[#F5FBF8] sm:text-[13.5px]"
                >
                  <span>
                    Xem thêm {Math.min(15, occupations.length - visibleOccs)} nghề (còn{" "}
                    {occupations.length - visibleOccs} nghề phù hợp)
                  </span>
                  <LuChevronDown className="size-4" aria-hidden />
                </button>
              </div>
            )}
          </>
        )}
      </section>

      {/* HAI NÚT HÀNH ĐỘNG TRUNG TÂM DƯỚI BẢNG NGHỀ */}
      <div className="flex flex-wrap items-center justify-center gap-3.5">
        {onRetake && (
          <button
            type="button"
            onClick={onRetake}
            className="inline-flex h-12 min-w-[210px] cursor-pointer items-center justify-center gap-2 rounded-full border border-[#0B5D4B] bg-white px-7 text-sm font-bold text-[#061B42] transition-colors hover:bg-[#F2FAF6]"
          >
            <LuRotateCcw className="size-4 text-[#0B5D4B]" aria-hidden />
            <span>Làm lại bài trắc nghiệm</span>
          </button>
        )}
        <a
          href={majors.length > 0 ? "#quiz-major-title" : "/nganh"}
          className="inline-flex h-12 min-w-[235px] items-center justify-center gap-2 rounded-full bg-[#064E3B] px-8 text-sm font-bold text-white shadow-[0_6px_18px_rgba(6,78,59,0.22)] transition-colors hover:bg-[#0B5D4B]"
        >
          <span>Xem ngành đại học phù hợp</span>
          <LuArrowRight className="size-4" aria-hidden />
        </a>
      </div>

      {/* KHỐI 2: NGÀNH ĐẠI HỌC VIỆT NAM ĐÀO TẠO */}
      {status === "ready" && shownMajors.length > 0 && (
        <section
          className="overflow-hidden rounded-2xl border border-[#E2E8E5] border-t-4 border-t-[#0B5D4B] bg-white p-5 shadow-[0_10px_30px_rgba(6, 27, 66,0.05)] sm:p-7"
          aria-labelledby="quiz-major-title"
        >
          <div className="flex flex-wrap items-end justify-between gap-3 border-b border-[#EEF2F0] pb-4">
            <div>
              <p className="text-[11px] font-extrabold tracking-[0.08em] text-[#0B7A53] uppercase">
                Định hướng chọn ngành đại học
              </p>
              <h2
                id="quiz-major-title"
                className="mt-1 text-xl font-extrabold tracking-tight text-[#061B42] sm:text-2xl"
              >
                Ngành học tại Việt Nam phù hợp với bạn
              </h2>
              <p className="mt-1 text-xs text-slate-500 sm:text-[13.5px]">
                Các ngành đại học liên kết trực tiếp với nhóm nghề O*NET tương thích ở trên kèm trường đang tuyển sinh
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Link
                href="/so-sanh?tab=nganh"
                className="inline-flex items-center gap-1.5 rounded-full border border-[#CBD8D5] bg-white px-4 py-2 text-xs font-bold text-[#061B42] transition-colors hover:border-[#0B5D4B] hover:bg-[#F4FAF7]"
              >
                <LuArrowLeftRight className="size-3.5 text-[#0B7A53]" aria-hidden />
                <span>So sánh ngành</span>
              </Link>
              <Link
                href="/nganh"
                className="inline-flex items-center gap-1 rounded-full bg-[#064E3B] px-4 py-2 text-xs font-bold text-white transition-colors hover:bg-[#0B5D4B]"
              >
                <span>Tất cả ngành</span>
                <LuArrowUpRight className="size-3.5" aria-hidden />
              </Link>
            </div>
          </div>

          <ol className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2">
            {shownMajors.map((item, index) => {
              const inCompare = hydrated && inMajorCompare(item.major.id);
              const isFav = hydrated && isInterestedMajor(item.major.id);
              const fitMeta = FIT_DISPLAY_VI[item.similarityTier];

              return (
                <li
                  key={item.major.id}
                  className="flex flex-col justify-between rounded-2xl border border-[#E4ECE9] bg-[#FCFDFC] p-4 transition-all hover:border-[#00C853] hover:bg-white hover:shadow-xs sm:p-5"
                >
                  <div>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span
                          className={cn(
                            "inline-flex size-6 items-center justify-center rounded-md text-xs font-extrabold tabular-nums",
                            index < 3 ? "bg-[#00C853] text-white" : "bg-[#EEF2F0] text-slate-700",
                          )}
                        >
                          {index + 1}
                        </span>
                        {item.major.code && (
                          <span className="rounded-md border border-[#DCE6E3] bg-white px-2 py-0.5 font-mono text-xs font-semibold text-slate-600 tabular-nums">
                            Mã {item.major.code}
                          </span>
                        )}
                        <span className="rounded-md bg-[#F2F6F4] px-2 py-0.5 text-xs font-semibold text-[#0B5D4B]">
                          {item.groupName}
                        </span>
                      </div>
                      <span
                        className={cn(
                          "rounded-full border px-2.5 py-0.5 text-[11px] font-bold",
                          fitMeta.badgeClass,
                        )}
                      >
                        {fitMeta.label}
                      </span>
                    </div>

                    <h3 className="mt-2.5 text-base font-extrabold text-[#061B42] sm:text-[17px]">
                      <Link href={`/nganh/${item.major.slug}`} className="hover:text-[#0B7A53] hover:underline">
                        {item.major.name}
                      </Link>
                    </h3>

                    <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                      Nghề tiêu biểu:{" "}
                      <strong className="font-semibold text-slate-800">
                        {item.basisOccupations
                          .slice(0, 2)
                          .map((o) => o.titleVi || o.titleEn)
                          .join(", ")}
                      </strong>
                    </p>

                    {item.programCount > 0 && (
                      <div className="mt-3 rounded-xl border border-[#EAEFEC] bg-white p-3">
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <span className="inline-flex items-center gap-1.5 font-bold text-[#061B42] tabular-nums">
                            <LuBuilding2 className="size-3.5 text-[#0B7A53]" aria-hidden />
                            {item.schoolCount > 0
                              ? `${item.schoolCount.toLocaleString("vi-VN")} trường · ${item.programCount.toLocaleString("vi-VN")} chương trình`
                              : `${item.programCount.toLocaleString("vi-VN")} chương trình`}
                          </span>
                          <Link
                            href={`/nganh/${item.major.slug}`}
                            className="font-bold text-[#0B7A53] hover:underline"
                          >
                            Xem trường đào tạo
                          </Link>
                        </div>
                        {item.schools.length > 0 && (
                          <div className="mt-2 flex flex-wrap gap-1.5">
                            {item.schools.slice(0, 4).map((school) => (
                              <Link
                                key={school.id}
                                href={`/truong/${school.slug}`}
                                title={school.name}
                                className="inline-flex items-center gap-1 rounded-md border border-[#E2EAE6] bg-[#F8FAF9] px-2 py-0.5 text-[11px] font-semibold text-slate-700 hover:border-[#00C853] hover:bg-[#ECFDF5]"
                              >
                                <span className="font-mono font-bold text-[#0B5D4B]">{school.code}</span>
                                <span className="max-w-[140px] truncate">{school.shortName || school.name}</span>
                              </Link>
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                  </div>

                  <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2 border-t border-[#EEF2F0] pt-3">
                    <Link
                      href={`/nganh/${item.major.slug}`}
                      className="inline-flex items-center gap-1 text-xs font-bold text-[#061B42] hover:text-[#0B7A53] hover:underline"
                    >
                      <span>Chi tiết ngành &amp; điểm chuẩn</span>
                      <LuArrowUpRight className="size-3.5" aria-hidden />
                    </Link>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleToggleFavorite(item.major.id, item.major.name)}
                        className={cn(
                          "inline-flex min-h-8 cursor-pointer items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-bold transition-colors",
                          isFav
                            ? "border-rose-300 bg-rose-50 text-rose-700"
                            : "border-[#DCE6E3] bg-white text-slate-600 hover:border-rose-300 hover:text-rose-700",
                        )}
                      >
                        <LuHeart className={cn("size-3.5", isFav && "fill-current")} aria-hidden />
                        <span>{isFav ? "Đã lưu" : "Lưu"}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleToggleCompare(item.major.id, item.major.name)}
                        className={cn(
                          "inline-flex min-h-8 cursor-pointer items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-bold transition-colors",
                          inCompare
                            ? "border-[#00C853] bg-[#ECFDF5] text-[#065F46]"
                            : "border-[#DCE6E3] bg-white text-slate-600 hover:border-[#0B5D4B] hover:text-[#061B42]",
                        )}
                      >
                        {inCompare ? <LuCheck className="size-3.5" aria-hidden /> : <LuArrowLeftRight className="size-3.5" aria-hidden />}
                        <span>{inCompare ? "Đã chọn" : "So sánh"}</span>
                      </button>
                    </div>
                  </div>
                </li>
              );
            })}
          </ol>

          {majors.length > visibleMajors && (
            <div className="mt-5">
              <button
                type="button"
                onClick={() => setVisibleMajors((count) => count + 6)}
                className="flex h-11 w-full cursor-pointer items-center justify-center gap-1.5 rounded-full border border-[#CBD8D5] bg-white text-xs font-bold text-[#061B42] transition-colors hover:border-[#0B5D4B] hover:bg-[#F5FBF8] sm:text-[13.5px]"
              >
                <span>Xem thêm ngành học phù hợp (còn {majors.length - visibleMajors} ngành)</span>
                <LuChevronDown className="size-4" aria-hidden />
              </button>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
