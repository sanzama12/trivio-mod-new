"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  LuArrowLeftRight,
  LuArrowUpRight,
  LuBriefcase,
  LuBuilding2,
  LuCheck,
  LuChevronDown,
  LuHeart,
  LuInfo,
  LuRotateCcw,
} from "react-icons/lu";
import {
  JOB_ZONE_LABELS_VI,
  MINI_IP_FIT_THRESHOLDS,
  type MatchedFitTier,
  type RiasecRecommendationReport,
} from "@/domain/onet-riasec";
import { RIASEC_INFO, RIASEC_ORDER } from "@/domain/riasec";
import type { RiasecResult, RiasecType } from "@/domain/types";
import { MAX_MAJOR_COMPARE, useTrovio } from "@/stores/trovio-store";
import { useToast } from "@/components/ui/toast";
import { cn } from "@/lib/cn";

const INITIAL_MAJORS_VISIBLE = 6;
const INITIAL_OCCS_VISIBLE = 6;

const TIER_BADGE_STYLE: Record<MatchedFitTier, string> = {
  BEST: "border-[#57D061] bg-[#E8FAE8] text-[#1D6320]",
  GOOD: "border-[#0F4F50]/30 bg-[#EDF7F7] text-[#073A3B]",
  OKAY: "border-[#CFDFE2] bg-[#F5F9FA] text-slate-700",
};

const JOB_ZONE_FILTER_OPTIONS = [
  { zone: 4, label: "Mức 4 · Trình độ đại học" },
  { zone: 5, label: "Mức 5 · Chuyên sâu / sau ĐH" },
  { zone: 3, label: "Mức 3 · Cao đẳng / Trung cấp" },
  { zone: 2, label: "Mức 1–2 · Đào tạo cơ bản" },
] as const;

interface SingleInterestOccupation {
  code: string;
  titleEn: string;
  titleVi: string | null;
  descriptionEn: string;
  jobZone: number | null;
  highPointCodes: RiasecType[];
  interestScoreOi: number;
}

export function RiasecMajorSuggestions({
  result,
  initialReport = null,
}: {
  result: RiasecResult;
  initialReport?: RiasecRecommendationReport | null;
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

  const [report, setReport] = useState<RiasecRecommendationReport | null>(initialReport);
  const [status, setStatus] = useState<"loading" | "ready" | "error">(initialReport ? "ready" : "loading");
  const [jobZones, setJobZones] = useState<number[]>(initialReport?.appliedFilters.jobZones ?? []);
  const [override200Cap, setOverride200Cap] = useState<boolean>(initialReport?.appliedFilters.override200Cap ?? false);
  const [attempt, setAttempt] = useState(0);
  const [visibleMajors, setVisibleMajors] = useState(INITIAL_MAJORS_VISIBLE);
  const [visibleOccs, setVisibleOccs] = useState(INITIAL_OCCS_VISIBLE);

  // Chức năng khám phá tách biệt theo 1 nhóm sở thích (O*NET High-Point Code IH)
  const [exploreOpen, setExploreOpen] = useState(false);
  const [exploreType, setExploreType] = useState<RiasecType>(result.ranking[0] ?? "R");
  const [exploreItems, setExploreItems] = useState<SingleInterestOccupation[]>([]);
  const [exploreLoading, setExploreLoading] = useState(false);

  const hasInitialMatchingDefault =
    Boolean(initialReport) &&
    jobZones.length === (initialReport?.appliedFilters.jobZones.length ?? 0) &&
    jobZones.every((z) => initialReport?.appliedFilters.jobZones.includes(z)) &&
    override200Cap === Boolean(initialReport?.appliedFilters.override200Cap) &&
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
      ? { resultId: result.resultId, jobZones, override200Cap }
      : { result, jobZones, override200Cap };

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
  }, [result, isInvalid, jobZones, override200Cap, attempt, hasInitialMatchingDefault, initialReport]);

  useEffect(() => {
    if (!exploreOpen) return;
    const controller = new AbortController();
    setExploreLoading(true);
    fetch("/api/v1/quiz/recommendations", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ exploreByInterest: exploreType, jobZones, limit: 12 }),
      cache: "no-store",
      signal: controller.signal,
    })
      .then(async (res) => {
        if (!res.ok) throw new Error("explore failed");
        const json = (await res.json()) as { data?: { occupations?: SingleInterestOccupation[] } };
        setExploreItems(json.data?.occupations ?? []);
      })
      .catch(() => {
        if (!controller.signal.aborted) setExploreItems([]);
      })
      .finally(() => {
        if (!controller.signal.aborted) setExploreLoading(false);
      });
    return () => controller.abort();
  }, [exploreOpen, exploreType, jobZones]);

  if (isInvalid) return null;

  const toggleZone = (zone: number) => {
    setVisibleMajors(INITIAL_MAJORS_VISIBLE);
    setVisibleOccs(INITIAL_OCCS_VISIBLE);
    setJobZones((prev) => (prev.includes(zone) ? prev.filter((z) => z !== zone) : [...prev, zone].sort((a, b) => a - b)));
  };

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

  const majors = report?.majors ?? [];
  const occupations = report?.occupations ?? [];
  const shownMajors = majors.slice(0, visibleMajors);
  const shownOccs = occupations.slice(0, visibleOccs);

  return (
    <div className="space-y-6">
      {/* PHẦN 1: NGÀNH HỌC ĐÀO TẠO VIỆT NAM GỢI Ý TỪ MAPPING ĐÃ XÁC MINH */}
      <section
        className="rounded-[24px] border border-[#CFDFE2] bg-white/95 p-5 shadow-[0_12px_34px_rgba(7,58,59,0.06)] backdrop-blur-md sm:p-7"
        aria-labelledby="quiz-major-title"
      >
        <div className="flex flex-wrap items-end justify-between gap-3 border-b border-[#E9F3F4] pb-4">
          <div>
            <h2 id="quiz-major-title" className="text-lg font-extrabold tracking-tight text-[#073A3B] sm:text-xl">
              Ngành học gợi ý nên tìm hiểu
            </h2>
            <p className="mt-1 max-w-[76ch] text-sm leading-relaxed text-slate-600">
              Liên kết từ các nghề nghiệp O*NET đạt ngưỡng tương đồng Pearson (≥ {MINI_IP_FIT_THRESHOLDS.OKAY}) sang danh mục ngành đào tạo Việt Nam đã được xác minh liên kết.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Link
              href="/so-sanh?tab=nganh"
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#CFDFE2] bg-[#F3F9FA] px-3.5 py-2 text-xs font-bold text-[#073A3B] transition-colors hover:border-[#57D061] hover:bg-[#F4FFF4]"
            >
              <LuArrowLeftRight className="size-3.5 text-[#287E29]" aria-hidden />
              <span>So sánh ngành</span>
            </Link>
            <Link
              href="/nganh"
              className="inline-flex items-center gap-1 rounded-xl bg-[#073A3B] px-3.5 py-2 text-xs font-bold text-white transition-colors hover:bg-[#0F4F50]"
            >
              <span>Tất cả ngành</span>
              <LuArrowUpRight className="size-3.5 text-[#96D962]" aria-hidden />
            </Link>
          </div>
        </div>

        {/* Bộ lọc tùy chọn theo O*NET Job Zone (không làm thay đổi hệ số tương quan r) */}
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <span className="text-xs font-bold text-slate-500">Lọc mức độ chuẩn bị nghề (Job Zone):</span>
          <button
            type="button"
            onClick={() => {
              setJobZones([]);
              setVisibleMajors(INITIAL_MAJORS_VISIBLE);
            }}
            className={cn(
              "cursor-pointer rounded-full border px-3 py-1 text-xs font-bold transition-colors",
              jobZones.length === 0
                ? "border-[#073A3B] bg-[#073A3B] text-white"
                : "border-[#CFDFE2] bg-white text-slate-600 hover:border-[#57D061]",
            )}
          >
            Tất cả
          </button>
          {JOB_ZONE_FILTER_OPTIONS.map((opt) => {
            const active = jobZones.includes(opt.zone);
            return (
              <button
                key={opt.zone}
                type="button"
                onClick={() => toggleZone(opt.zone)}
                className={cn(
                  "cursor-pointer rounded-full border px-3 py-1 text-xs font-semibold transition-colors",
                  active
                    ? "border-[#41A336] bg-[#E8FAE8] font-bold text-[#073A3B]"
                    : "border-[#CFDFE2] bg-white text-slate-600 hover:border-[#57D061]",
                )}
              >
                {opt.label}
              </button>
            );
          })}
        </div>

        {/* Thông báo quy tắc rút gọn >200 nghề của Mini-IP */}
        {status === "ready" && report && report.autoHiddenTiers.length > 0 && (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#BFEBF8] bg-[#EFFBFE] px-4 py-3 text-xs leading-relaxed text-[#07475E] sm:text-sm">
            <span>
              Hồ sơ của bạn khớp <strong>{report.totalMatchedOccupations}</strong> nghề trên O*NET (vượt 200 nghề). Theo quy tắc rút gọn Mini-IP, hệ thống đang ưu tiên hiển thị nhóm tương đồng cao nhất (tạm ẩn mức{" "}
              {report.autoHiddenTiers.map((t) => (t === "OKAY" ? "Vừa phải" : "Cao")).join(" và ")}).
            </span>
            <button
              type="button"
              onClick={() => setOverride200Cap(true)}
              className="shrink-0 cursor-pointer rounded-xl border border-[#0F4F50]/30 bg-white px-3 py-1.5 text-xs font-bold text-[#073A3B] hover:bg-[#F4FFF4]"
            >
              Mở rộng xem tất cả
            </button>
          </div>
        )}
        {status === "ready" && report && override200Cap && report.totalMatchedOccupations > 200 && (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#DCE8EA] bg-[#F8FBFC] px-4 py-2.5 text-xs text-slate-600">
            <span>Đang hiển thị đầy đủ tất cả {report.totalMatchedOccupations} nghề đạt ngưỡng tương đồng (≥ {MINI_IP_FIT_THRESHOLDS.OKAY}).</span>
            <button
              type="button"
              onClick={() => setOverride200Cap(false)}
              className="cursor-pointer font-bold text-[#287E29] hover:underline"
            >
              Thu gọn theo chuẩn Mini-IP
            </button>
          </div>
        )}

        {status === "loading" && (
          <div role="status" className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2">
            {[0, 1, 2, 3].map((idx) => (
              <div key={idx} className="h-48 animate-pulse rounded-2xl border border-[#E9F3F4] bg-[#F8FBFC]" />
            ))}
          </div>
        )}

        {status === "error" && (
          <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3.5 text-sm text-amber-950">
            <span>Chưa tải được dữ liệu đối chiếu nghề nghiệp và ngành học.</span>
            <button
              type="button"
              onClick={() => {
                setStatus("loading");
                setAttempt((value) => value + 1);
              }}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-amber-300 bg-white px-3 py-1.5 text-xs font-bold text-amber-900 hover:bg-amber-100"
            >
              <LuRotateCcw className="size-3.5" aria-hidden />
              Thử lại
            </button>
          </div>
        )}

        {status === "ready" &&
          (shownMajors.length > 0 ? (
            <>
              <ol className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2">
                {shownMajors.map((item, index) => {
                  const inCompare = hydrated && inMajorCompare(item.major.id);
                  const isFav = hydrated && isInterestedMajor(item.major.id);

                  return (
                    <li
                      key={item.major.id}
                      className="flex flex-col justify-between rounded-2xl border border-[#DCE8EA] bg-white p-4 transition-all hover:border-[#57D061] hover:shadow-sm sm:p-5"
                    >
                      <div>
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="inline-flex size-6 items-center justify-center rounded-lg bg-[#073A3B] font-mono text-xs font-extrabold text-[#96D962] tabular-nums">
                              {index + 1}
                            </span>
                            {item.major.code && (
                              <span className="rounded-lg border border-[#CFDFE2] bg-white px-2 py-0.5 font-mono text-xs font-bold text-[#073A3B] tabular-nums">
                                Mã {item.major.code}
                              </span>
                            )}
                            <span className="rounded-lg bg-[#F3F9FA] px-2 py-0.5 text-xs font-semibold text-[#0F4F50]">
                              {item.groupName}
                            </span>
                          </div>
                        </div>

                        <h3 className="mt-2.5 text-base font-extrabold text-[#073A3B]">
                          <Link href={`/nganh/${item.major.slug}`} className="hover:text-[#287E29] hover:underline">
                            {item.major.name}
                          </Link>
                        </h3>

                        <div className="mt-2 flex flex-wrap items-center gap-1.5">
                          <span
                            className={cn(
                              "inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-bold",
                              TIER_BADGE_STYLE[item.similarityTier],
                            )}
                          >
                            {item.similarityLabelVi}
                          </span>
                          {!item.hasDirectMatch && (
                            <span className="rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-900">
                              Liên kết mở rộng
                            </span>
                          )}
                        </div>

                        {/* Các nghề O*NET làm căn cứ đưa ngành vào danh sách */}
                        <div className="mt-3 rounded-xl border border-[#E9F3F4] bg-[#F8FBFC] p-3">
                          <p className="text-[11px] font-bold tracking-wide text-slate-500 uppercase">
                            Nghề nghiệp liên quan đạt ngưỡng
                          </p>
                          <ul className="mt-1.5 space-y-1.5">
                            {item.basisOccupations.slice(0, 3).map((occ) => (
                              <li key={occ.code} className="flex flex-wrap items-center justify-between gap-1.5 text-xs">
                                <span className="font-semibold text-[#073A3B]">
                                  {occ.titleVi || occ.titleEn}
                                  {occ.titleVi && (
                                    <span className="ml-1 font-normal text-slate-500">({occ.titleEn})</span>
                                  )}
                                </span>
                                <span className="inline-flex items-center gap-1">
                                  <span
                                    className={cn(
                                      "rounded px-1.5 py-0.5 text-[10px] font-bold",
                                      occ.relationType === "direct"
                                        ? "bg-[#E8FAE8] text-[#1D6320]"
                                        : "bg-slate-100 text-slate-600",
                                    )}
                                  >
                                    {occ.relationType === "direct" ? "Trực tiếp" : "Mở rộng"}
                                  </span>
                                  <span className="rounded bg-white px-1.5 py-0.5 text-[10px] font-semibold text-slate-600 ring-1 ring-slate-200">
                                    {occ.tierLabelVi}
                                  </span>
                                </span>
                              </li>
                            ))}
                          </ul>
                          <p className="mt-2 border-t border-[#E4EFF1] pt-2 text-[11.5px] leading-relaxed text-slate-600">
                            {item.reasonSummary}
                          </p>
                        </div>

                        {/* Trường đại học thực tế đang đào tạo ngành này */}
                        {item.programCount > 0 && (
                          <div className="mt-3 rounded-xl border border-[#E9F3F4] bg-white p-3">
                            <div className="flex items-center justify-between gap-2 text-xs">
                              <span className="inline-flex items-center gap-1.5 font-bold text-[#073A3B] tabular-nums">
                                <LuBuilding2 className="size-3.5 text-[#287E29]" aria-hidden />
                                {item.schoolCount > 0
                                  ? `${item.schoolCount.toLocaleString("vi-VN")} trường · ${item.programCount.toLocaleString("vi-VN")} CTĐT`
                                  : `${item.programCount.toLocaleString("vi-VN")} chương trình`}
                              </span>
                              <Link
                                href={`/truong?major=${encodeURIComponent(item.major.id)}`}
                                className="font-bold text-[#287E29] hover:text-[#073A3B] hover:underline"
                              >
                                Xem trường mở ngành
                              </Link>
                            </div>
                            {item.schools.length > 0 && (
                              <div className="mt-2 flex flex-wrap gap-1.5">
                                {item.schools.map((school) => (
                                  <Link
                                    key={school.id}
                                    href={`/truong/${school.slug}`}
                                    title={school.name}
                                    className="inline-flex items-center gap-1 rounded-lg border border-[#DCE8EA] bg-[#F8FBFC] px-2 py-1 text-[11px] font-semibold text-slate-700 transition-colors hover:border-[#57D061] hover:bg-[#F4FFF4] hover:text-[#073A3B]"
                                  >
                                    <span className="font-mono font-bold text-[#0F4F50]">{school.code}</span>
                                    <span className="max-w-[155px] truncate">{school.shortName || school.name}</span>
                                  </Link>
                                ))}
                              </div>
                            )}
                          </div>
                        )}
                      </div>

                      <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2 border-t border-[#E9F3F4] pt-3">
                        <Link
                          href={`/nganh/${item.major.slug}`}
                          className="inline-flex items-center gap-1 text-xs font-bold text-[#073A3B] hover:text-[#287E29] hover:underline"
                        >
                          <span>Xem chi tiết ngành</span>
                          <LuArrowUpRight className="size-3.5" aria-hidden />
                        </Link>

                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleToggleFavorite(item.major.id, item.major.name)}
                            className={cn(
                              "inline-flex min-h-8 cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-bold transition-colors",
                              isFav
                                ? "border-rose-300 bg-rose-50 text-rose-700"
                                : "border-[#DCE8EA] bg-white text-slate-600 hover:border-rose-300 hover:text-rose-700",
                            )}
                          >
                            <LuHeart className={cn("size-3.5", isFav && "fill-current")} aria-hidden />
                            <span>{isFav ? "Đã lưu" : "Yêu thích"}</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => handleToggleCompare(item.major.id, item.major.name)}
                            className={cn(
                              "inline-flex min-h-8 cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-bold transition-colors",
                              inCompare
                                ? "border-[#41A336] bg-[#E8FAE8] text-[#073A3B]"
                                : "border-[#DCE8EA] bg-white text-slate-600 hover:border-[#57D061] hover:text-[#073A3B]",
                            )}
                          >
                            {inCompare ? <LuCheck className="size-3.5 text-[#287E29]" aria-hidden /> : <LuArrowLeftRight className="size-3.5" aria-hidden />}
                            <span>{inCompare ? "Đã chọn" : "So sánh"}</span>
                          </button>
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ol>

              {majors.length > visibleMajors && (
                <div className="mt-5 flex justify-center">
                  <button
                    type="button"
                    onClick={() => setVisibleMajors((count) => count + 6)}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-[#CFDFE2] bg-[#F3F9FA] px-5 py-2.5 text-sm font-bold text-[#073A3B] transition-colors hover:border-[#57D061] hover:bg-[#F4FFF4]"
                  >
                    <span>Xem thêm ngành gợi ý (còn {majors.length - visibleMajors} ngành)</span>
                    <LuChevronDown className="size-4" aria-hidden />
                  </button>
                </div>
              )}
            </>
          ) : (
            <div className="mt-5 rounded-2xl border border-[#E9F3F4] bg-[#F8FBFC] p-5 text-sm leading-relaxed text-slate-700">
              <p className="font-bold text-[#073A3B]">
                {occupations.length === 0
                  ? "Không tìm thấy nghề nghiệp nào đạt ngưỡng tương đồng trong phạm vi bộ lọc hiện tại."
                  : "Các nghề nghiệp tương đồng trong bộ lọc hiện chưa có liên kết ngành Việt Nam được xác minh."}
              </p>
              <p className="mt-1 text-xs text-slate-600 sm:text-sm">
                Hệ thống không tự hạ ngưỡng hoặc tạo đề xuất thiếu căn cứ. Bạn có thể bỏ bớt bộ lọc mức chuẩn bị (Job Zone) hoặc mở danh mục toàn bộ ngành học để tìm hiểu thêm; việc một ngành chưa nằm trong danh sách gợi ý không đồng nghĩa ngành đó không phù hợp với bạn.
              </p>
            </div>
          ))}
      </section>

      {/* PHẦN 2: NGHỀ NGHIỆP O*NET TƯƠNG ĐỒNG */}
      {status === "ready" && report && (
        <section
          className="rounded-[24px] border border-[#CFDFE2] bg-white/95 p-5 shadow-[0_12px_34px_rgba(7,58,59,0.06)] backdrop-blur-md sm:p-7"
          aria-labelledby="quiz-occupation-title"
        >
          <div className="flex flex-wrap items-end justify-between gap-3 border-b border-[#E9F3F4] pb-4">
            <div>
              <h2 id="quiz-occupation-title" className="text-lg font-extrabold tracking-tight text-[#073A3B] sm:text-xl">
                Nghề nghiệp O*NET tương đồng nổi bật
              </h2>
              <p className="mt-1 max-w-[74ch] text-sm leading-relaxed text-slate-600">
                Đối chiếu 6 điểm sở thích của bạn với {report.coverage.totalOnetOccupations} hồ sơ nghề nghiệp chính thức từ O*NET 31.0 (Scale ID = OI).
              </p>
            </div>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#DCE8EA] bg-[#F8FBFC] px-3 py-1 text-xs font-bold text-[#073A3B] tabular-nums">
              <LuBriefcase className="size-3.5 text-[#287E29]" aria-hidden />
              {occupations.length} nghề hiển thị
            </span>
          </div>

          {shownOccs.length > 0 ? (
            <>
              <ol className="mt-5 grid grid-cols-1 gap-3.5 md:grid-cols-2">
                {shownOccs.map((occ) => (
                  <li
                    key={occ.code}
                    className="rounded-2xl border border-[#DCE8EA] bg-[#FBFDFE] p-4 transition-colors hover:border-[#8BD791]"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        <h3 className="text-sm font-extrabold text-[#073A3B] sm:text-[15px]">
                          {occ.titleVi || occ.titleEn}
                        </h3>
                        {occ.titleVi && (
                          <p className="text-xs text-slate-500">{occ.titleEn}</p>
                        )}
                      </div>
                      <span
                        className={cn(
                          "shrink-0 rounded-full border px-2.5 py-0.5 text-[11px] font-bold",
                          TIER_BADGE_STYLE[occ.tier],
                        )}
                      >
                        {occ.tierLabelVi}
                      </span>
                    </div>

                    {occ.descriptionEn && (
                      <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-slate-600">
                        {occ.descriptionVi || occ.descriptionEn}
                      </p>
                    )}

                    <div className="mt-2.5 flex flex-wrap items-center gap-2 text-[11px]">
                      <span className="rounded bg-white px-2 py-0.5 font-mono font-semibold text-slate-600 ring-1 ring-slate-200">
                        O*NET {occ.code}
                      </span>
                      {occ.jobZone && JOB_ZONE_LABELS_VI[occ.jobZone] && (
                        <span className="rounded bg-[#F3F9FA] px-2 py-0.5 font-semibold text-[#0F4F50]">
                          {JOB_ZONE_LABELS_VI[occ.jobZone].short}
                        </span>
                      )}
                      {occ.hasVerifiedMajorMapping === false && (
                        <span className="rounded bg-amber-50 px-2 py-0.5 font-medium text-amber-800 ring-1 ring-amber-200/80">
                          Chưa có liên kết ngành VN đã xác minh
                        </span>
                      )}
                    </div>
                  </li>
                ))}
              </ol>

              {occupations.length > visibleOccs && (
                <div className="mt-4 flex justify-center">
                  <button
                    type="button"
                    onClick={() => setVisibleOccs((count) => count + 8)}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-[#CFDFE2] bg-white px-4 py-2 text-xs font-bold text-[#073A3B] hover:border-[#57D061] hover:bg-[#F4FFF4]"
                  >
                    <span>Xem thêm nghề nghiệp (còn {occupations.length - visibleOccs} nghề)</span>
                    <LuChevronDown className="size-3.5" aria-hidden />
                  </button>
                </div>
              )}
            </>
          ) : (
            <p className="mt-4 rounded-xl border border-[#E9F3F4] bg-[#F8FBFC] p-4 text-sm text-slate-600">
              Chưa có nghề nghiệp nào đạt ngưỡng tương đồng tối thiểu (r ≥ {MINI_IP_FIT_THRESHOLDS.OKAY}) với bộ lọc hiện chọn.
            </p>
          )}

          {/* Giải thích phương pháp & hệ số Pearson (tùy chọn mở rộng) */}
          <details className="mt-5 rounded-xl border border-[#DCE8EA] bg-[#F8FBFC] px-4 py-3 text-xs leading-relaxed text-slate-600">
            <summary className="flex cursor-pointer items-center gap-1.5 font-bold text-[#073A3B]">
              <LuInfo className="size-4 text-[#287E29]" aria-hidden />
              <span>Xem giải thích phương pháp Pearson Correlation &amp; độ phủ dữ liệu</span>
            </summary>
            <div className="mt-3 space-y-2">
              <p>
                <strong>Ý nghĩa hệ số tương quan Pearson (r ∈ [-1, 1]):</strong> Đo mức độ giống nhau về <em>hình dạng</em> hồ sơ 6 nhóm sở thích [R, I, A, S, E, C] của bạn so với hồ sơ nghề nghiệp O*NET. Đây <strong>không phải</strong> phần trăm xác suất phù hợp hay khả năng thành công. Theo báo cáo O*NET Mini-IP Career Returns (05/10/2025): Tương đồng rất cao (r ≥ 0,729), Tương đồng cao (0,608 ≤ r &lt; 0,729), Tương đồng vừa phải (0,426 ≤ r &lt; 0,608).
              </p>
              {shownOccs.length > 0 && (
                <p className="font-mono text-[11px] text-slate-700">
                  Minh họa hệ số r của 3 nghề đầu bảng:{" "}
                  {shownOccs
                    .slice(0, 3)
                    .map((o) => `${o.titleVi || o.titleEn} (r = ${o.correlation.toFixed(3)})`)
                    .join(" · ")}
                </p>
              )}
              <p>
                <strong>Độ phủ liên kết hiện tại ({report.coverage.mappingVersion}):</strong> Hệ thống hiện có{" "}
                <strong>{report.coverage.verifiedMajorCount}/{report.coverage.totalVisibleMajorCount}</strong> ngành đào tạo Việt Nam đã được xác minh liên kết với nghề O*NET ({report.coverage.unmappedMajorCount} ngành chưa có đủ căn cứ liên kết). Các ngành chưa có dữ liệu liên kết không bị đánh đồng là ngành không phù hợp.
              </p>
            </div>
          </details>
        </section>
      )}

      {/* PHẦN 3: KHÁM PHÁ RIÊNG THEO TỪNG NHÓM SỞ THÍCH ĐƠN LẺ (O*NET High-Point Code IH) */}
      <section className="rounded-[24px] border border-[#CFDFE2] bg-white/95 p-5 shadow-[0_12px_34px_rgba(7,58,59,0.04)] sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-extrabold text-[#073A3B] sm:text-base">
              Khám phá riêng nghề theo từng nhóm sở thích nổi trội
            </h3>
            <p className="mt-0.5 text-xs text-slate-600">
              Chức năng khám phá tách biệt hoàn toàn khỏi đối chiếu Pearson 6 chiều (dựa trên O*NET High-Point Code IH).
            </p>
          </div>
          <button
            type="button"
            onClick={() => setExploreOpen((open) => !open)}
            className="cursor-pointer rounded-xl border border-[#CFDFE2] bg-[#F3F9FA] px-3.5 py-2 text-xs font-bold text-[#073A3B] hover:border-[#57D061] hover:bg-[#F4FFF4]"
          >
            {exploreOpen ? "Thu gọn" : "Mở khám phá theo 1 nhóm"}
          </button>
        </div>

        {exploreOpen && (
          <div className="mt-4 border-t border-[#E9F3F4] pt-4">
            <div className="flex flex-wrap gap-2">
              {RIASEC_ORDER.map((type) => (
                <button
                  key={type}
                  type="button"
                  onClick={() => setExploreType(type)}
                  className={cn(
                    "cursor-pointer rounded-xl border px-3 py-1.5 text-xs font-bold transition-colors",
                    exploreType === type
                      ? "border-[#073A3B] bg-[#073A3B] text-white"
                      : "border-[#CFDFE2] bg-white text-slate-700 hover:border-[#57D061]",
                  )}
                >
                  {type} · {RIASEC_INFO[type].label}
                </button>
              ))}
            </div>

            {exploreLoading ? (
              <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
                {[0, 1, 2, 3].map((i) => (
                  <div key={i} className="h-20 animate-pulse rounded-xl bg-[#F3F9FA]" />
                ))}
              </div>
            ) : exploreItems.length > 0 ? (
              <ul className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
                {exploreItems.map((occ) => (
                  <li key={occ.code} className="rounded-xl border border-[#DCE8EA] bg-[#FBFDFE] p-3">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-xs font-extrabold text-[#073A3B] sm:text-sm">
                          {occ.titleVi || occ.titleEn}
                        </p>
                        {occ.titleVi && <p className="text-[11px] text-slate-500">{occ.titleEn}</p>}
                      </div>
                      <span className="shrink-0 rounded bg-[#E8FAE8] px-2 py-0.5 font-mono text-[11px] font-bold text-[#1D6320]">
                        {occ.highPointCodes.join("") || exploreType}
                      </span>
                    </div>
                    <p className="mt-1.5 font-mono text-[11px] text-slate-500">
                      O*NET {occ.code}
                      {occ.jobZone && JOB_ZONE_LABELS_VI[occ.jobZone] ? ` · ${JOB_ZONE_LABELS_VI[occ.jobZone].short}` : ""}
                    </p>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-4 text-xs text-slate-500">
                Không có nghề nghiệp nào trong bộ lọc Job Zone hiện chọn lấy nhóm {exploreType} làm nhóm chính.
              </p>
            )}
          </div>
        )}
      </section>
    </div>
  );
}
