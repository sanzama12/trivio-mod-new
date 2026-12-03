"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import {
  LuArrowLeft,
  LuArrowLeftRight,
  LuArrowRight,
  LuArrowUpRight,
  LuBuilding2,
  LuCheck,
  LuCompass,
  LuExternalLink,
  LuGraduationCap,
  LuMapPin,
  LuPencil,
  LuRotateCcw,
  LuSparkles,
} from "react-icons/lu";
import {
  getCuratedAssessment,
  scoreCuratedAssessment,
  type CuratedAssessmentResult,
  type CuratedAssessmentSlug,
} from "@/domain/curated-assessments";
import type { MajorGroup, Region, SchoolType } from "@/domain/types";
import { REGION_LABELS, SCHOOL_TYPE_LABELS } from "@/services/program.filters";
import { useTrovio } from "@/stores/trovio-store";
import { useToast } from "@/components/ui/toast";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/cn";
import { ConfirmRestartDialog } from "./confirm-restart-dialog";

export interface CatalogSchoolBrief {
  id: string;
  slug: string;
  code: string;
  name: string;
  shortName?: string;
  region: Region;
  city: string;
  type: SchoolType;
}

export interface CatalogMajorBrief {
  id: string;
  slug: string;
  code: string;
  name: string;
  groupId: string;
  groupName: string;
  programCount: number;
  schoolCount: number;
}

export interface CuratedAssessmentStudioProps {
  slug: CuratedAssessmentSlug;
  groups: MajorGroup[];
  schools: CatalogSchoolBrief[];
  majors: CatalogMajorBrief[];
  schoolIdsByGroup: Record<string, string[]>;
}

const PAGE_SIZE = 6;

export function CuratedAssessmentStudio({
  slug,
  groups,
  schools,
  majors,
  schoolIdsByGroup,
}: CuratedAssessmentStudioProps) {
  const assessment = getCuratedAssessment(slug)!;
  const storageKey = `trovio:curated-quiz:${slug}:v1`;
  const { inCompare, toggleCompare, inMajorCompare, toggleMajorCompare, hydrated } = useTrovio();
  const toast = useToast();

  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [page, setPage] = useState(0);
  const [tab, setTab] = useState<"quiz" | "results">("quiz");
  const [result, setResult] = useState<CuratedAssessmentResult | null>(null);
  const [submittedAnswers, setSubmittedAnswers] = useState<Record<string, number> | null>(null);
  const [error, setError] = useState("");
  const [loaded, setLoaded] = useState(false);
  const [confirmRestartOpen, setConfirmRestartOpen] = useState(false);

  // Bộ lọc chọn trường thật ngay trên bảng kết quả
  const [regionFilter, setRegionFilter] = useState<Region | "all">("all");
  const [typeFilter, setTypeFilter] = useState<SchoolType | "all">("all");

  const headingRef = useRef<HTMLHeadingElement>(null);

  const pageCount = Math.ceil(assessment.questions.length / PAGE_SIZE);
  const currentQuestions = assessment.questions.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE);
  const completed = assessment.questions.filter((q) => Number.isInteger(answers[q.id])).length;
  const progressPct = Math.round((completed / assessment.questions.length) * 100);
  const currentPageDoneCount = currentQuestions.filter((q) => Number.isInteger(answers[q.id])).length;

  const groupMap = useMemo(() => new Map(groups.map((g) => [g.id, g.name])), [groups]);

  // Tải lại tiến độ đang làm dở hoặc kết quả đã lưu trên trình duyệt
  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(storageKey);
      if (raw) {
        const parsed = JSON.parse(raw) as {
          draft?: Record<string, number>;
          page?: number;
          submitted?: Record<string, number>;
        };
        if (parsed.submitted) {
          const scored = scoreCuratedAssessment(assessment, parsed.submitted);
          if (scored) {
            setSubmittedAnswers(parsed.submitted);
            setResult(scored);
            if (!parsed.draft || Object.keys(parsed.draft).length === 0) {
              setTab("results");
            }
          }
        }
        if (parsed.draft && typeof parsed.draft === "object") {
          const cleanDraft: Record<string, number> = {};
          for (const q of assessment.questions) {
            const v = parsed.draft[q.id];
            if (Number.isInteger(v) && v >= 0 && v <= 4) cleanDraft[q.id] = v;
          }
          setAnswers(cleanDraft);
          if (Number.isInteger(parsed.page)) {
            setPage(Math.max(0, Math.min(pageCount - 1, parsed.page!)));
          }
        }
      }
    } catch {
      /* bỏ qua nếu localStorage bị tắt */
    }
    setLoaded(true);
  }, [assessment, pageCount, storageKey]);

  const persistState = (
    nextDraft: Record<string, number>,
    nextPage: number,
    nextSubmitted: Record<string, number> | null,
  ) => {
    try {
      window.localStorage.setItem(
        storageKey,
        JSON.stringify({ draft: nextDraft, page: nextPage, submitted: nextSubmitted }),
      );
    } catch {
      /* bỏ qua */
    }
  };

  const selectAnswer = (questionId: string, value: number) => {
    const next = { ...answers, [questionId]: value };
    setAnswers(next);
    setError("");
    persistState(next, page, submittedAnswers);
  };

  const moveTo = (nextPage: number) => {
    setPage(nextPage);
    setError("");
    persistState(answers, nextPage, submittedAnswers);
    requestAnimationFrame(() => headingRef.current?.focus());
  };

  const handleSubmitPage = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const missing = currentQuestions.find((q) => !Number.isInteger(answers[q.id]));
    if (missing) {
      setError("Bạn hãy chọn mức độ cho tất cả các câu trên trang này để tiếp tục.");
      document.getElementById(`curated-ans-${missing.id}-0`)?.focus();
      return;
    }

    if (page < pageCount - 1) {
      moveTo(page + 1);
      return;
    }

    const firstMissingIdx = assessment.questions.findIndex((q) => !Number.isInteger(answers[q.id]));
    if (firstMissingIdx !== -1) {
      moveTo(Math.floor(firstMissingIdx / PAGE_SIZE));
      setError(`Bạn cần trả lời đủ ${assessment.questions.length} câu trước khi xem kết quả.`);
      return;
    }

    const scored = scoreCuratedAssessment(assessment, answers);
    if (!scored) {
      setError("Vui lòng hoàn thành đầy đủ các câu hỏi.");
      return;
    }

    setResult(scored);
    setSubmittedAnswers(answers);
    setAnswers({});
    setPage(0);
    persistState({}, 0, answers);

    // Gợi ý sẵn bộ lọc loại hình trường nếu bài Năng lực & Chọn trường có trục Chuẩn mực / Bền vững tài chính rất cao
    if (slug === "nang-luc-chon-truong") {
      setTypeFilter("all");
    }
    setTab("results");
    requestAnimationFrame(() => headingRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }));
  };

  const handleEditSubmitted = () => {
    if (!submittedAnswers) return;
    setAnswers(submittedAnswers);
    setPage(pageCount - 1);
    persistState(submittedAnswers, pageCount - 1, submittedAnswers);
    setTab("quiz");
  };

  const handleRestart = () => {
    setAnswers({});
    setPage(0);
    setResult(null);
    setSubmittedAnswers(null);
    setError("");
    try {
      window.localStorage.removeItem(storageKey);
    } catch {
      /* bỏ qua */
    }
    setTab("quiz");
    toast("Đã đặt lại bài đánh giá từ đầu", "info");
  };

  const requestRestart = () => setConfirmRestartOpen(true);

  // Lọc danh sách Trường đại học THẬT & Ngành đào tạo THẬT trong DB dựa trên các nhóm ngành khớp cao nhất
  const matchedCatalog = useMemo(() => {
    if (!result || result.isFlatProfile) {
      return { topGroups: [] as Array<{ groupId: string; groupName: string; score: number }>, schools: [] as Array<CatalogSchoolBrief & { groupNames: string[]; groupHitCount: number }>, majors: [] as CatalogMajorBrief[] };
    }

    const topGroups = result.recommendedGroupScores.slice(0, 3).map((g) => ({
      groupId: g.groupId,
      groupName: groupMap.get(g.groupId) ?? g.groupId,
      score: g.score,
    }));
    const topGroupIdSet = new Set(topGroups.map((g) => g.groupId));

    // Tính số nhóm ngành phù hợp mà mỗi trường thực tế đang đào tạo
    const schoolGroupsMap = new Map<string, string[]>();
    for (const grp of topGroups) {
      const sIds = schoolIdsByGroup[grp.groupId] ?? [];
      for (const sId of sIds) {
        const list = schoolGroupsMap.get(sId) ?? [];
        if (!list.includes(grp.groupName)) list.push(grp.groupName);
        schoolGroupsMap.set(sId, list);
      }
    }

    const matchedSchools = schools
      .filter((s) => schoolGroupsMap.has(s.id))
      .filter((s) => regionFilter === "all" || s.region === regionFilter)
      .filter((s) => typeFilter === "all" || s.type === typeFilter)
      .map((s) => {
        const groupNames = schoolGroupsMap.get(s.id) ?? [];
        return { ...s, groupNames, groupHitCount: groupNames.length };
      })
      .sort(
        (a, b) =>
          b.groupHitCount - a.groupHitCount ||
          a.code.localeCompare(b.code, "vi") ||
          a.name.localeCompare(b.name, "vi"),
      )
      .slice(0, 8);

    const matchedMajors = majors
      .filter((m) => topGroupIdSet.has(m.groupId) && m.programCount > 0)
      .sort((a, b) => b.schoolCount - a.schoolCount || b.programCount - a.programCount)
      .slice(0, 6);

    return { topGroups, schools: matchedSchools, majors: matchedMajors };
  }, [result, groupMap, schoolIdsByGroup, schools, regionFilter, typeFilter, majors]);

  const handleCompareSchool = (schoolId: string, schoolName: string) => {
    const res = toggleCompare(schoolId);
    if (res === "added") toast(`Đã thêm "${schoolName}" vào so sánh trường`, "success");
    else if (res === "removed") toast(`Đã bỏ "${schoolName}" khỏi so sánh trường`, "info");
    else toast("Danh sách so sánh tối đa 4 trường cùng lúc", "warning");
  };

  const handleCompareMajor = (majorId: string, majorName: string) => {
    const res = toggleMajorCompare(majorId);
    if (res === "added") toast(`Đã thêm "${majorName}" vào so sánh ngành`, "success");
    else if (res === "removed") toast(`Đã bỏ "${majorName}" khỏi so sánh ngành`, "info");
    else toast("Danh sách so sánh tối đa 4 ngành cùng lúc", "warning");
  };

  const ringRadius = 26;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset = ringCircumference - (progressPct / 100) * ringCircumference;

  return (
    <div className="mt-4 space-y-6">
      {/* PANEL 1: BỐ CỤC LÀM BÀI 2 CỘT */}
      <section
        id="curated-panel-quiz"
        hidden={tab !== "quiz"}
      >
        <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
          <div className="rounded-[24px] border border-[#CFDFE2] bg-white/95 p-5 shadow-[0_12px_34px_rgba(7,58,59,0.06)] backdrop-blur-md sm:p-7">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E9F3F4] pb-4">
              <div>
                <h1
                  ref={headingRef}
                  tabIndex={-1}
                  className="text-lg font-extrabold tracking-tight text-[#073A3B] focus:outline-none sm:text-xl"
                >
                  Phần {page + 1} / {pageCount} — {assessment.shortTitle}
                </h1>
                <p className="mt-1 text-xs leading-relaxed text-slate-500 sm:text-sm">
                  {assessment.instruction}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {result && (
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
                  {currentPageDoneCount}/{currentQuestions.length} câu trang này
                </span>
              </div>
            </div>

            <form onSubmit={handleSubmitPage} className="mt-5">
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
                        {assessment.options.map((option) => (
                          <label
                            key={option.value}
                            className={cn(
                              "min-w-0 cursor-pointer",
                              option.value === 4 && "col-span-2 sm:col-span-1",
                            )}
                          >
                            <input
                              id={`curated-ans-${question.id}-${option.value}`}
                              type="radio"
                              name={`${slug}-${question.id}`}
                              value={option.value}
                              checked={selectedVal === option.value}
                              disabled={!loaded}
                              onChange={() => selectAnswer(question.id, option.value)}
                              className="peer sr-only"
                            />
                            <span className="flex min-h-12 items-center justify-center rounded-xl border border-[#DCE8EA] bg-white px-2.5 py-2.5 text-center text-xs leading-snug font-semibold text-slate-600 transition-all hover:border-[#57D061] hover:bg-[#F7FFF0] hover:text-[#073A3B] peer-checked:border-[#287E29] peer-checked:bg-[#E8FAE8] peer-checked:font-extrabold peer-checked:text-[#073A3B] peer-checked:ring-1 peer-checked:ring-[#57D061] peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-primary-600 sm:text-[13px]">
                              {option.label}
                            </span>
                          </label>
                        ))}
                      </div>
                    </fieldset>
                  );
                })}
              </div>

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
                    <Button type="button" variant="secondary" onClick={requestRestart}>
                      <LuRotateCcw aria-hidden />
                      Làm lại
                    </Button>
                  )}
                </div>

                <Button type="submit" disabled={!loaded}>
                  {page === pageCount - 1 ? "Hoàn tất & xem trường phù hợp" : "Trang tiếp theo"}
                  <LuArrowRight aria-hidden />
                </Button>
              </div>
            </form>
          </div>

          {/* Cột phải ghim cố định */}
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
                      className="transition-all duration-300"
                    />
                  </svg>
                  <span className="absolute font-mono text-xs font-extrabold text-[#073A3B] tabular-nums">
                    {progressPct}%
                  </span>
                </div>

                <div className="min-w-0">
                  <p className="text-xs font-semibold text-slate-500">Tiến độ bài đánh giá</p>
                  <p className="mt-0.5 text-xl font-extrabold text-[#073A3B] tabular-nums">
                    {completed}{" "}
                    <span className="text-sm font-semibold text-slate-400">
                      / {assessment.questions.length} câu
                    </span>
                  </p>
                  <span className="mt-1 inline-flex items-center gap-1 text-xs font-semibold text-[#287E29]">
                    <LuCheck className="size-3.5" aria-hidden />
                    Thời lượng {assessment.minutes}
                  </span>
                </div>
              </div>

              <div className="mt-5 border-t border-[#E9F3F4] pt-4">
                <div className="flex items-center justify-between text-xs font-bold text-[#073A3B]">
                  <span>Chuyển nhanh các phần</span>
                  <span className="font-mono text-slate-400 tabular-nums">
                    {page + 1}/{pageCount}
                  </span>
                </div>

                <div className="mt-2.5 grid grid-cols-4 gap-2">
                  {Array.from({ length: pageCount }, (_, pIdx) => {
                    const pQuestions = assessment.questions.slice(pIdx * PAGE_SIZE, (pIdx + 1) * PAGE_SIZE);
                    const pDone = pQuestions.every((q) => Number.isInteger(answers[q.id]));
                    const isCur = pIdx === page;
                    return (
                      <button
                        key={pIdx}
                        type="button"
                        onClick={() => moveTo(pIdx)}
                        aria-current={isCur ? "page" : undefined}
                        className={cn(
                          "inline-flex min-h-10 cursor-pointer items-center justify-center gap-1 rounded-xl border font-mono text-xs font-bold transition-colors tabular-nums",
                          isCur
                            ? "border-[#073A3B] bg-[#073A3B] text-white"
                            : pDone
                              ? "border-[#C9F7CE] bg-[#E8FAE8] text-[#1D6320]"
                              : "border-[#DCE8EA] bg-white text-slate-600 hover:border-[#57D061]",
                        )}
                      >
                        <span>{pIdx + 1}</span>
                        {pDone && !isCur && <LuCheck className="size-3" aria-hidden />}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="rounded-[20px] border border-[#CFDFE2] bg-white/90 p-4 text-xs leading-relaxed text-slate-600 backdrop-blur-md">
              <strong className="block font-bold text-[#073A3B]">Khung tham chiếu chuẩn mở</strong>
              <p className="mt-1">{assessment.sourceName}</p>
              <a
                href={assessment.sourceUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-2 inline-flex items-center gap-1 font-bold text-[#287E29] hover:underline"
              >
                <span>Xem tài liệu gốc</span>
                <LuExternalLink className="size-3" aria-hidden />
              </a>
            </div>
          </aside>
        </div>
      </section>

      {/* PANEL 2: KẾT QUẢ & ĐỐI CHIẾU TRƯỜNG ĐẠI HỌC / NGÀNH THỰC TẾ */}
      <section
        id="curated-panel-results"
        hidden={tab !== "results"}
      >
        {result ? (
          <div className="space-y-6">
            {/* Bento Phổ điểm & Định hướng môi trường trường đại học */}
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)]">
              <div className="rounded-[24px] border border-[#CFDFE2] bg-white/95 p-5 shadow-[0_12px_34px_rgba(7,58,59,0.06)] backdrop-blur-md sm:p-7">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E9F3F4] pb-4">
                  <div>
                    <h2 className="text-lg font-extrabold tracking-tight text-[#073A3B] sm:text-xl">
                      Phổ điểm {assessment.shortTitle}
                    </h2>
                    <p className="mt-0.5 text-xs text-slate-500">
                      Điểm trung bình thang 1.00–5.00 (đã đảo điểm các câu ngược chiều) và quy đổi sang thang 100.
                    </p>
                  </div>
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#E8FAE8] px-3 py-1 text-xs font-bold text-[#287E29]">
                    <LuCheck className="size-3.5" aria-hidden />
                    {new Date(result.completedAt).toLocaleDateString("vi-VN")}
                  </span>
                </div>

                <div className="mt-5 space-y-5">
                  {result.scores.map((item) => (
                    <div key={item.dimension.id}>
                      <div className="flex items-center justify-between gap-3 text-sm">
                        <div className="flex items-center gap-2">
                          <span
                            className={cn(
                              "inline-flex size-6 items-center justify-center rounded-md border font-mono text-xs font-extrabold",
                              item.dimension.badgeClass,
                            )}
                          >
                            {item.dimension.code}
                          </span>
                          <h3 className="font-bold text-[#073A3B]">{item.dimension.label}</h3>
                        </div>
                        <span className="font-mono text-sm font-extrabold text-[#073A3B] tabular-nums">
                          {item.mean.toFixed(2)}/5 · {item.percent}/100
                        </span>
                      </div>

                      <div
                        role="meter"
                        aria-label={item.dimension.label}
                        aria-valuemin={0}
                        aria-valuemax={100}
                        aria-valuenow={item.percent}
                        className="mt-2 h-2.5 overflow-hidden rounded-full bg-[#E9F3F4]"
                      >
                        <div
                          className={cn("h-full rounded-full transition-all", item.dimension.colorClass)}
                          style={{ width: `${item.percent}%` }}
                        />
                      </div>

                      <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                        {item.percent >= 55 ? item.dimension.highSummary : item.dimension.lowSummary}
                      </p>
                    </div>
                  ))}
                </div>
              </div>

              <div className="flex flex-col justify-between gap-5 rounded-[24px] border border-[#CFDFE2] bg-white/95 p-5 shadow-[0_12px_34px_rgba(7,58,59,0.06)] backdrop-blur-md sm:p-7">
                <div className="space-y-4">
                  <h2 className="text-lg font-extrabold tracking-tight text-[#073A3B] sm:text-xl">
                    Gợi ý môi trường đại học phù hợp
                  </h2>

                  {result.isFlatProfile ? (
                    <div className="rounded-2xl border border-amber-200 bg-amber-50/90 p-4 text-sm leading-relaxed text-amber-950">
                      <h3 className="font-bold">Hồ sơ cân bằng ở tất cả các trục</h3>
                      <p className="mt-1">
                        Các lựa chọn của bạn đồng đều nhau nên hệ thống giữ nguyên tắc không gán nhãn thiên lệch. Bạn hãy kết hợp thêm{" "}
                        <Link href="/trac-nghiem" className="font-bold underline">
                          Trắc nghiệm RIASEC 60 câu
                        </Link>{" "}
                        và tra cứu trực tiếp danh sách trường theo điểm chuẩn.
                      </p>
                    </div>
                  ) : (
                    <>
                      <div className="rounded-2xl border border-[#C9F7CE] bg-[#F4FFF4] p-4 text-sm leading-relaxed text-slate-800">
                        <h3 className="font-extrabold text-[#073A3B]">
                          Nét nổi bật: {result.topDimensions.slice(0, 2).map((d) => d.dimension.label).join(" & ")}
                        </h3>
                        <p className="mt-1.5 text-xs leading-relaxed text-slate-600 sm:text-sm">
                          {result.topDimensions[0]?.dimension.universityFitHint}
                        </p>
                      </div>

                      {matchedCatalog.topGroups.length > 0 && (
                        <div className="rounded-2xl border border-[#DCE8EA] bg-[#F8FBFC] p-4">
                          <strong className="block text-xs font-extrabold text-[#073A3B] sm:text-sm">
                            Khối ngành đào tạo thực tế nên tham khảo:
                          </strong>
                          <div className="mt-2.5 flex flex-wrap gap-2">
                            {matchedCatalog.topGroups.map((grp) => (
                              <Link
                                key={grp.groupId}
                                href={`/nganh?group=${encodeURIComponent(grp.groupId)}`}
                                className="inline-flex items-center gap-1.5 rounded-xl border border-[#CFDFE2] bg-white px-3 py-1.5 text-xs font-bold text-[#073A3B] transition-colors hover:border-[#57D061] hover:bg-[#F4FFF4]"
                              >
                                <span>{grp.groupName}</span>
                                <LuArrowUpRight className="size-3.5 text-[#287E29]" aria-hidden />
                              </Link>
                            ))}
                          </div>
                        </div>
                      )}
                    </>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2.5 border-t border-[#E9F3F4] pt-4">
                  {submittedAnswers && (
                    <Button variant="secondary" onClick={handleEditSubmitted}>
                      <LuPencil aria-hidden />
                      Sửa đáp án
                    </Button>
                  )}
                  <Button variant="secondary" onClick={requestRestart}>
                    <LuRotateCcw aria-hidden />
                    Làm lại
                  </Button>
                  <Link
                    href={slug === "big-five" ? "/trac-nghiem/nang-luc-chon-truong" : "/trac-nghiem"}
                    className="inline-flex min-h-11 items-center gap-1.5 rounded-xl bg-[#073A3B] px-4 py-2 text-sm font-bold text-white transition-colors hover:bg-[#0F4F50]"
                  >
                    <span>
                      {slug === "big-five" ? "Làm tiếp bài Năng lực chọn trường" : "Kết hợp bài RIASEC 60 câu"}
                    </span>
                    <LuArrowRight className="size-4 text-[#96D962]" aria-hidden />
                  </Link>
                </div>
              </div>
            </div>

            {/* Danh sách TRƯỜNG ĐẠI HỌC THẬT trong PostgreSQL có bộ lọc Vùng & Loại hình */}
            {!result.isFlatProfile && (
              <section
                aria-labelledby="matched-schools-heading"
                className="rounded-[24px] border border-[#CFDFE2] bg-white/95 p-5 shadow-[0_12px_34px_rgba(7,58,59,0.06)] backdrop-blur-md sm:p-7"
              >
                <div className="flex flex-col gap-4 border-b border-[#E9F3F4] pb-4 lg:flex-row lg:items-end lg:justify-between">
                  <div>
                    <h2 id="matched-schools-heading" className="text-lg font-extrabold tracking-tight text-[#073A3B] sm:text-xl">
                      Trường đại học thực tế trong hệ thống phù hợp để tìm hiểu
                    </h2>
                    <p className="mt-1 text-sm text-slate-600">
                      Truy xuất trực tiếp từ {schools.length.toLocaleString("vi-VN")} trường đại học đang mở đào tạo các khối ngành tương ứng trên TriOVO.
                    </p>
                  </div>

                  {/* Bộ lọc chọn trường theo Khu vực & Loại hình đào tạo */}
                  <div className="flex flex-wrap items-center gap-2">
                    <div className="inline-flex rounded-xl border border-[#DCE8EA] bg-[#F8FBFC] p-1 text-xs font-semibold">
                      {(
                        [
                          { id: "all", label: "Mọi miền" },
                          { id: "bac", label: REGION_LABELS.bac },
                          { id: "trung", label: REGION_LABELS.trung },
                          { id: "nam", label: REGION_LABELS.nam },
                        ] as const
                      ).map((r) => (
                        <button
                          key={r.id}
                          type="button"
                          onClick={() => setRegionFilter(r.id)}
                          className={cn(
                            "cursor-pointer rounded-lg px-2.5 py-1 transition-colors",
                            regionFilter === r.id
                              ? "bg-[#073A3B] font-bold text-white"
                              : "text-slate-600 hover:text-[#073A3B]",
                          )}
                        >
                          {r.label}
                        </button>
                      ))}
                    </div>

                    <div className="inline-flex rounded-xl border border-[#DCE8EA] bg-[#F8FBFC] p-1 text-xs font-semibold">
                      {(
                        [
                          { id: "all", label: "Mọi loại trường" },
                          { id: "cong-lap", label: SCHOOL_TYPE_LABELS["cong-lap"] },
                          { id: "tu-thuc", label: SCHOOL_TYPE_LABELS["tu-thuc"] },
                          { id: "quoc-te", label: SCHOOL_TYPE_LABELS["quoc-te"] },
                        ] as const
                      ).map((t) => (
                        <button
                          key={t.id}
                          type="button"
                          onClick={() => setTypeFilter(t.id)}
                          className={cn(
                            "cursor-pointer rounded-lg px-2.5 py-1 transition-colors",
                            typeFilter === t.id
                              ? "bg-[#57D061] font-bold text-[#073A3B]"
                              : "text-slate-600 hover:text-[#073A3B]",
                          )}
                        >
                          {t.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {matchedCatalog.schools.length > 0 ? (
                  <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2">
                    {matchedCatalog.schools.map((school) => {
                      const compared = hydrated && inCompare(school.id);
                      return (
                        <div
                          key={school.id}
                          className="flex flex-col justify-between rounded-2xl border border-[#DCE8EA] bg-white p-4 transition-all hover:border-[#57D061] hover:shadow-sm sm:p-5"
                        >
                          <div>
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div className="flex items-center gap-2">
                                <span className="rounded-lg bg-[#073A3B] px-2.5 py-0.5 font-mono text-xs font-extrabold text-[#96D962]">
                                  {school.code}
                                </span>
                                <span className="rounded-lg border border-[#DCE8EA] bg-[#F8FBFC] px-2 py-0.5 text-xs font-semibold text-slate-600">
                                  {SCHOOL_TYPE_LABELS[school.type]}
                                </span>
                              </div>
                              <span className="inline-flex items-center gap-1 text-xs text-slate-500">
                                <LuMapPin className="size-3.5 text-[#287E29]" aria-hidden />
                                {school.city || REGION_LABELS[school.region]}
                              </span>
                            </div>

                            <h3 className="mt-2.5 text-base font-extrabold text-[#073A3B]">
                              <Link href={`/truong/${school.slug}`} className="hover:text-[#287E29] hover:underline">
                                {school.name}
                              </Link>
                            </h3>

                            <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                              Đang đào tạo khối ngành phù hợp:{" "}
                              <strong className="font-semibold text-[#0F4F50]">
                                {school.groupNames.join(", ")}
                              </strong>
                            </p>
                          </div>

                          <div className="mt-3.5 flex items-center justify-between gap-2 border-t border-[#E9F3F4] pt-3">
                            <Link
                              href={`/truong/${school.slug}`}
                              className="inline-flex items-center gap-1 text-xs font-bold text-[#073A3B] hover:text-[#287E29] hover:underline"
                            >
                              <LuBuilding2 className="size-3.5" aria-hidden />
                              <span>Xem điểm chuẩn &amp; học phí trường</span>
                            </Link>

                            <button
                              type="button"
                              onClick={() => handleCompareSchool(school.id, school.shortName || school.name)}
                              className={cn(
                                "inline-flex min-h-8 cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-bold transition-colors",
                                compared
                                  ? "border-[#41A336] bg-[#E8FAE8] text-[#073A3B]"
                                  : "border-[#DCE8EA] bg-white text-slate-600 hover:border-[#57D061] hover:text-[#073A3B]",
                              )}
                            >
                              {compared ? <LuCheck className="size-3.5 text-[#287E29]" aria-hidden /> : <LuArrowLeftRight className="size-3.5" aria-hidden />}
                              <span>{compared ? "Đã chọn" : "So sánh trường"}</span>
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <p className="mt-5 rounded-2xl border border-[#E9F3F4] bg-[#F8FBFC] p-5 text-sm text-slate-600">
                    Không có trường nào khớp đồng thời khu vực và loại hình đang lọc. Hãy chuyển bộ lọc về &quot;Mọi miền&quot; hoặc &quot;Mọi loại trường&quot;.
                  </p>
                )}

                <div className="mt-4 flex flex-wrap items-center justify-between gap-2 pt-2 text-xs">
                  <Link href="/so-sanh?tab=truong" className="font-bold text-[#287E29] hover:underline">
                    Mở bàn cân so sánh trường đại học →
                  </Link>
                  <Link href="/truong" className="font-bold text-[#073A3B] hover:underline">
                    Tra cứu toàn bộ {schools.length.toLocaleString("vi-VN")} trường →
                  </Link>
                </div>
              </section>
            )}

            {/* Danh sách NGÀNH ĐÀO TẠO THẬT tương ứng trong DB */}
            {!result.isFlatProfile && matchedCatalog.majors.length > 0 && (
              <section
                aria-labelledby="matched-majors-heading"
                className="rounded-[24px] border border-[#CFDFE2] bg-white/95 p-5 shadow-[0_12px_34px_rgba(7,58,59,0.06)] backdrop-blur-md sm:p-7"
              >
                <div className="flex flex-wrap items-end justify-between gap-3 border-b border-[#E9F3F4] pb-4">
                  <div>
                    <h2 id="matched-majors-heading" className="text-lg font-extrabold tracking-tight text-[#073A3B] sm:text-xl">
                      Ngành đào tạo tiêu biểu thuộc khối phù hợp
                    </h2>
                    <p className="mt-1 text-sm text-slate-600">
                      Các ngành chuẩn mã 7 số Bộ GD&amp;ĐT có nhiều trường đại học đang tuyển sinh trên hệ thống.
                    </p>
                  </div>
                  <Link href="/nganh" className="inline-flex items-center gap-1 text-xs font-extrabold text-[#287E29] hover:underline sm:text-sm">
                    <span>Xem tất cả ngành</span>
                    <LuArrowUpRight className="size-4" aria-hidden />
                  </Link>
                </div>

                <div className="mt-5 grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
                  {matchedCatalog.majors.map((m) => {
                    const compared = hydrated && inMajorCompare(m.id);
                    return (
                      <div
                        key={m.id}
                        className="flex flex-col justify-between rounded-2xl border border-[#DCE8EA] bg-[#F8FBFC] p-4 transition-colors hover:border-[#57D061] hover:bg-white"
                      >
                        <div>
                          <div className="flex items-center justify-between gap-2">
                            <span className="rounded-md bg-white px-2 py-0.5 font-mono text-xs font-bold text-[#073A3B] border border-[#CFDFE2] tabular-nums">
                              Mã {m.code}
                            </span>
                            <span className="text-xs font-semibold text-slate-500 tabular-nums">
                              {m.schoolCount} trường
                            </span>
                          </div>
                          <h3 className="mt-2 text-sm font-extrabold text-[#073A3B]">
                            <Link href={`/nganh/${m.slug}`} className="hover:text-[#287E29] hover:underline">
                              {m.name}
                            </Link>
                          </h3>
                          <p className="mt-0.5 text-xs text-slate-500">{m.groupName}</p>
                        </div>

                        <div className="mt-3 flex items-center justify-between gap-2 border-t border-[#E9F3F4] pt-2.5">
                          <Link href={`/nganh/${m.slug}`} className="inline-flex items-center gap-1 text-xs font-bold text-[#073A3B] hover:underline">
                            <LuGraduationCap className="size-3.5 text-[#287E29]" aria-hidden />
                            <span>Chi tiết</span>
                          </Link>
                          <button
                            type="button"
                            onClick={() => handleCompareMajor(m.id, m.name)}
                            className={cn(
                              "cursor-pointer rounded-lg border px-2 py-1 text-[11px] font-bold transition-colors",
                              compared
                                ? "border-[#41A336] bg-[#E8FAE8] text-[#073A3B]"
                                : "border-[#DCE8EA] bg-white text-slate-600 hover:border-[#57D061]",
                            )}
                          >
                            {compared ? "Đã chọn" : "+ So sánh"}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>
            )}
          </div>
        ) : (
          <div className="rounded-[24px] border border-[#CFDFE2] bg-white/95 p-8 text-center shadow-[0_12px_34px_rgba(7,58,59,0.06)] backdrop-blur-md sm:p-10">
            <span className="mx-auto flex size-12 items-center justify-center rounded-2xl border border-[#C9F7CE] bg-[#F4FFF4] text-[#0F4F50]">
              <LuCompass className="size-6" aria-hidden />
            </span>
            <h2 className="mt-3 text-lg font-extrabold text-[#073A3B]">
              {completed > 0
                ? `Bạn đã làm ${completed}/${assessment.questions.length} câu`
                : "Chưa có kết quả đánh giá"}
            </h2>
            <p className="mx-auto mt-1.5 max-w-md text-sm leading-relaxed text-slate-600">
              Hoàn thành đủ {assessment.questions.length} câu để mở phổ phân tích và danh sách các trường đại học, ngành đào tạo thực tế phù hợp.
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
          Nguồn học thuật, cách chấm điểm và nguyên tắc dữ liệu thật
        </summary>
        <p className="mt-3 max-w-[75ch] leading-relaxed">{assessment.methodologyNote}</p>
        <p className="mt-2 max-w-[75ch] leading-relaxed">
          Toàn bộ trường đại học và ngành đào tạo hiển thị ở phần gợi ý đều được lấy trực tiếp từ cơ sở dữ liệu PostgreSQL của TriOVO; hệ thống không tự sinh tên trường hay phán đoán xác suất đỗ.
        </p>
        <a
          href={assessment.sourceUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-2.5 inline-flex items-center gap-1 font-bold text-[#287E29] underline underline-offset-4 hover:text-[#073A3B]"
        >
          <span>{assessment.sourceName}</span>
          <LuExternalLink className="size-3.5" aria-hidden />
        </a>
      </details>

      <ConfirmRestartDialog
        open={confirmRestartOpen}
        description={`Các câu trả lời và kết quả của bài "${assessment.shortTitle}" sẽ được xoá để bạn làm lại từ đầu.`}
        onCancel={() => setConfirmRestartOpen(false)}
        onConfirm={handleRestart}
      />
    </div>
  );
}
