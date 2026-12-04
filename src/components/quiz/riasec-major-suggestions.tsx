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
} from "react-icons/lu";
import {
  type MatchedFitTier,
  type MatchedOccupation,
  type RiasecRecommendationReport,
} from "@/domain/onet-riasec";
import type { RiasecResult } from "@/domain/types";
import { MAX_MAJOR_COMPARE, useTrovio } from "@/stores/trovio-store";
import { useToast } from "@/components/ui/toast";
import { cn } from "@/lib/cn";

const INITIAL_OCCS_VISIBLE = 15;
const INITIAL_MAJORS_VISIBLE = 6;

const JOB_ZONE_TAG_VI: Record<number, string> = {
  1: "Đào tạo ngắn hạn",
  2: "Đào tạo cơ bản / nghề",
  3: "Cao đẳng / Kỹ thuật chuyên môn",
  4: "Trình độ đại học",
  5: "Đào tạo chuyên sâu / Sau đại học",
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

/** Chuyển hệ số tương quan r (0.426..1.0) sang độ rộng thanh trực quan (56%..98%). */
function correlationToBarPercent(r: number): number {
  const clamped = Math.max(0.42, Math.min(1, r));
  return Math.round(54 + ((clamped - 0.42) / 0.58) * 44);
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

  const [report, setReport] = useState<RiasecRecommendationReport | null>(initialReport);
  const [status, setStatus] = useState<"loading" | "ready" | "error">(initialReport ? "ready" : "loading");
  const [filterValue, setFilterValue] = useState<string>("all");
  const [attempt, setAttempt] = useState(0);
  const [visibleOccs, setVisibleOccs] = useState(INITIAL_OCCS_VISIBLE);
  const [visibleMajors, setVisibleMajors] = useState(INITIAL_MAJORS_VISIBLE);
  const [expandedOccCode, setExpandedOccCode] = useState<string | null>(null);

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
      {/* KHỐI 1: DANH SÁCH NGHỀ PHÙ HỢP THEO O*NET (ĐÚNG CHUẨN BỐ CỤC MẪU) */}
      <section
        className="overflow-hidden rounded-2xl border border-[#E2E8E5] border-t-4 border-t-[#0B5D4B] bg-white shadow-[0_10px_30px_rgba(7,58,59,0.05)]"
        aria-labelledby="quiz-occupation-title"
      >
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#EEF2F0] px-5 py-5 sm:px-7 sm:py-6">
          <div>
            <p className="text-[11px] font-extrabold tracking-[0.08em] text-[#0B7A53] uppercase">
              Gợi ý nghề nghiệp
            </p>
            <h2
              id="quiz-occupation-title"
              className="mt-1 text-xl font-extrabold tracking-tight text-[#073A3B] sm:text-2xl"
            >
              Nghề phù hợp theo O*NET
            </h2>
            <p className="mt-1 text-xs text-slate-500 sm:text-[13.5px]">
              Xếp hạng các nghề nghiệp tương thích nhất với bản đồ 6 nhóm sở thích của bạn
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
              className="h-10 cursor-pointer appearance-none rounded-full border border-[#CBD8D5] bg-white pr-9 pl-9 text-xs font-bold text-[#073A3B] transition-colors hover:border-[#0B5D4B] focus:border-[#0B5D4B] focus:outline-none sm:text-[13px]"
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
                  const relatedMajors = majorsByOccCode.get(occ.code) ?? [];
                  const zoneTag =
                    (occ.jobZone ? JOB_ZONE_TAG_VI[occ.jobZone] : null) ?? "Đa dạng lộ trình đào tạo";

                  return (
                    <li
                      key={occ.code}
                      className={cn(
                        "px-5 py-4 transition-colors sm:px-7 sm:py-4.5",
                        isExpanded ? "bg-[#F9FCFA]" : "hover:bg-[#FAFDFB]",
                      )}
                    >
                      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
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
                            <h3 className="text-[15px] font-bold leading-snug text-[#073A3B] sm:text-[15.5px]">
                              {occ.titleVi || occ.titleEn}
                            </h3>
                            <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                              <span className="inline-block rounded-md bg-[#F4F3EE] px-2.5 py-0.5 text-[11.5px] font-medium text-slate-600">
                                {zoneTag}
                              </span>
                              {relatedMajors[0] && (
                                <Link
                                  href={`/nganh/${relatedMajors[0].slug}`}
                                  className="inline-block rounded-md bg-[#ECFDF5] px-2.5 py-0.5 text-[11.5px] font-semibold text-[#0B7A53] hover:underline"
                                >
                                  Ngành: {relatedMajors[0].name}
                                </Link>
                              )}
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

                          <button
                            type="button"
                            aria-expanded={isExpanded}
                            onClick={() =>
                              setExpandedOccCode((prev) => (prev === occ.code ? null : occ.code))
                            }
                            className="inline-flex h-8 shrink-0 cursor-pointer items-center gap-1 rounded-full border border-[#D5E0DD] bg-white px-3 text-xs font-semibold text-[#073A3B] transition-colors hover:border-[#0B5D4B] hover:bg-[#F4FAF7]"
                          >
                            <span>Chi tiết</span>
                            <LuChevronDown
                              className={cn(
                                "size-3.5 text-slate-500 transition-transform duration-200",
                                isExpanded && "rotate-180",
                              )}
                              aria-hidden
                            />
                          </button>
                        </div>
                      </div>

                      {isExpanded && (
                        <div className="mt-3.5 ml-0 rounded-xl border border-[#E2ECE8] bg-white p-4 text-xs leading-relaxed text-slate-600 sm:ml-11 sm:text-[13.5px]">
                          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                            <span className="font-semibold text-[#073A3B]">{occ.titleEn}</span>
                            <span>·</span>
                            <span className="font-mono">Mã O*NET: {occ.code}</span>
                          </div>
                          {(occ.descriptionVi || occ.descriptionEn) && (
                            <p className="mt-2 text-slate-700">
                              {occ.descriptionVi || occ.descriptionEn}
                            </p>
                          )}
                          {relatedMajors.length > 0 && (
                            <div className="mt-3 flex flex-wrap items-center gap-1.5 border-t border-[#EEF3F1] pt-2.5">
                              <span className="text-xs font-bold text-[#073A3B]">
                                Ngành đại học liên quan tại Việt Nam:
                              </span>
                              {relatedMajors.map((m) => (
                                <Link
                                  key={m.id}
                                  href={`/nganh/${m.slug}`}
                                  className="inline-flex items-center gap-1 rounded-full border border-[#B7EBD0] bg-[#F2FCF6] px-2.5 py-0.5 text-xs font-bold text-[#0B5D4B] hover:bg-[#E1F8EB]"
                                >
                                  <span>{m.name}</span>
                                  <LuArrowUpRight className="size-3" aria-hidden />
                                </Link>
                              ))}
                            </div>
                          )}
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
                  className="flex h-11 w-full cursor-pointer items-center justify-center gap-1.5 rounded-full border border-[#CBD8D5] bg-white text-xs font-bold text-[#073A3B] transition-colors hover:border-[#0B5D4B] hover:bg-[#F5FBF8] sm:text-[13.5px]"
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

      {/* HAI NÚT HÀNH ĐỘNG TRUNG TÂM DƯỚI BẢNG NGHỀ (ĐÚNG MẪU SLICE 4) */}
      <div className="flex flex-wrap items-center justify-center gap-3.5">
        {onRetake && (
          <button
            type="button"
            onClick={onRetake}
            className="inline-flex h-12 min-w-[210px] cursor-pointer items-center justify-center gap-2 rounded-full border border-[#0B5D4B] bg-white px-7 text-sm font-bold text-[#073A3B] transition-colors hover:bg-[#F2FAF6]"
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

      {/* KHỐI 2: NGÀNH ĐẠI HỌC VIỆT NAM ĐÀO TẠO (LIÊN KẾT TRƯỜNG THỰC TẾ TRÊN TROVIO) */}
      {status === "ready" && shownMajors.length > 0 && (
        <section
          className="overflow-hidden rounded-2xl border border-[#E2E8E5] border-t-4 border-t-[#0B5D4B] bg-white p-5 shadow-[0_10px_30px_rgba(7,58,59,0.05)] sm:p-7"
          aria-labelledby="quiz-major-title"
        >
          <div className="flex flex-wrap items-end justify-between gap-3 border-b border-[#EEF2F0] pb-4">
            <div>
              <p className="text-[11px] font-extrabold tracking-[0.08em] text-[#0B7A53] uppercase">
                Định hướng chọn ngành đại học
              </p>
              <h2
                id="quiz-major-title"
                className="mt-1 text-xl font-extrabold tracking-tight text-[#073A3B] sm:text-2xl"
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
                className="inline-flex items-center gap-1.5 rounded-full border border-[#CBD8D5] bg-white px-4 py-2 text-xs font-bold text-[#073A3B] transition-colors hover:border-[#0B5D4B] hover:bg-[#F4FAF7]"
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

                    <h3 className="mt-2.5 text-base font-extrabold text-[#073A3B] sm:text-[17px]">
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
                          <span className="inline-flex items-center gap-1.5 font-bold text-[#073A3B] tabular-nums">
                            <LuBuilding2 className="size-3.5 text-[#0B7A53]" aria-hidden />
                            {item.schoolCount > 0
                              ? `${item.schoolCount.toLocaleString("vi-VN")} trường · ${item.programCount.toLocaleString("vi-VN")} chương trình`
                              : `${item.programCount.toLocaleString("vi-VN")} chương trình`}
                          </span>
                          <Link
                            href={`/truong?major=${encodeURIComponent(item.major.id)}`}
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
                      className="inline-flex items-center gap-1 text-xs font-bold text-[#073A3B] hover:text-[#0B7A53] hover:underline"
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
                            : "border-[#DCE6E3] bg-white text-slate-600 hover:border-[#0B5D4B] hover:text-[#073A3B]",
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
                className="flex h-11 w-full cursor-pointer items-center justify-center gap-1.5 rounded-full border border-[#CBD8D5] bg-white text-xs font-bold text-[#073A3B] transition-colors hover:border-[#0B5D4B] hover:bg-[#F5FBF8] sm:text-[13.5px]"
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
