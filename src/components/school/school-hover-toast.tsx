"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import {
  LuArrowUpRight,
  LuAward,
  LuBookOpen,
  LuBuilding2,
  LuCalendar,
  LuExternalLink,
  LuGlobe,
  LuMapPin,
  LuUsers,
  LuX,
} from "react-icons/lu";
import type { Program, School } from "@/domain/types";
import type { SchoolSearchSummary } from "@/models/dtos";
import { formatTuition } from "@/lib/format";
import { cutoffFor, formatMethodScore } from "@/services/scoring.service";
import { REGION_LABELS, SCHOOL_TYPE_LABELS } from "@/services/program.filters";
import { SchoolLogo } from "./school-logo";

interface HoverState {
  school: School;
  summary?: SchoolSearchSummary;
}

interface SchoolDetailPayload {
  school: School;
  programs: Program[];
}

const detailCache = new Map<string, SchoolDetailPayload>();
const inflightRequests = new Map<string, Promise<SchoolDetailPayload | null>>();
const listeners = new Set<(state: HoverState | null) => void>();

let currentState: HoverState | null = null;
let openTimer: number | null = null;
let hideTimer: number | null = null;

function fetchSchoolDetailCached(key: string): Promise<SchoolDetailPayload | null> {
  const cached = detailCache.get(key);
  if (cached) return Promise.resolve(cached);

  const running = inflightRequests.get(key);
  if (running) return running;

  const request = fetch(`/api/schools/${encodeURIComponent(key)}`)
    .then((res) => (res.ok ? res.json() : null))
    .then((data: SchoolDetailPayload | null) => {
      if (data?.school) {
        detailCache.set(key, data);
        return data;
      }
      return null;
    })
    .catch(() => null)
    .finally(() => {
      if (inflightRequests.get(key) === request) {
        inflightRequests.delete(key);
      }
    });

  inflightRequests.set(key, request);
  return request;
}

function emit(next: HoverState | null) {
  currentState = next;
  for (const listener of listeners) {
    listener(next);
  }
}

function clearTimers() {
  if (openTimer !== null) {
    window.clearTimeout(openTimer);
    openTimer = null;
  }
  if (hideTimer !== null) {
    window.clearTimeout(hideTimer);
    hideTimer = null;
  }
}

export function showSchoolHoverToast(school: School, summary?: SchoolSearchSummary) {
  if (typeof window === "undefined") return;
  clearTimers();
  const key = school.slug || school.id;
  void fetchSchoolDetailCached(key);
  const payload: HoverState = { school, summary };
  if (currentState) {
    emit(payload);
    return;
  }
  openTimer = window.setTimeout(() => {
    openTimer = null;
    emit(payload);
  }, 80);
}

export function keepSchoolHoverToastOpen() {
  if (typeof window === "undefined") return;
  if (hideTimer !== null) {
    window.clearTimeout(hideTimer);
    hideTimer = null;
  }
}

export function scheduleHideSchoolHoverToast() {
  if (typeof window === "undefined") return;
  if (openTimer !== null) {
    window.clearTimeout(openTimer);
    openTimer = null;
  }
  if (hideTimer !== null) window.clearTimeout(hideTimer);
  hideTimer = window.setTimeout(() => {
    hideTimer = null;
    emit(null);
  }, 240);
}

export function dismissSchoolHoverToast() {
  if (typeof window === "undefined") return;
  clearTimers();
  emit(null);
}

export function SchoolHoverToastHost() {
  const pathname = usePathname();
  const [state, setState] = useState<HoverState | null>(null);
  const [detail, setDetail] = useState<SchoolDetailPayload | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    listeners.add(setState);
    return () => {
      listeners.delete(setState);
    };
  }, []);

  useEffect(() => {
    dismissSchoolHoverToast();
  }, [pathname]);

  useEffect(() => {
    if (!state) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") dismissSchoolHoverToast();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [state]);

  useEffect(() => {
    if (!state) {
      setDetail(null);
      setLoading(false);
      return;
    }

    const key = state.school.slug || state.school.id;
    const cached = detailCache.get(key);
    if (cached) {
      setDetail(cached);
      setLoading(false);
      return;
    }

    let cancelled = false;
    setDetail(null);
    setLoading(true);
    fetchSchoolDetailCached(key)
      .then((data) => {
        if (!cancelled && data?.school) {
          setDetail(data);
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [state?.school.id, state?.school.slug]);

  if (!state) return null;

  const school = detail?.school ?? state.school;
  const programs = detail?.programs ?? [];
  const schoolType = SCHOOL_TYPE_LABELS[school.type] || "Công lập";
  const campuses = Array.isArray(school.campuses) ? school.campuses.filter(Boolean) : [];
  const websiteHref = /^https?:\/\//i.test(school.website || "") ? school.website : null;
  const sourceHref =
    programs.map((p) => p.sourceUrl).find((u): u is string => Boolean(u && /^https?:\/\//i.test(u))) ?? null;
  const methodNames = Array.from(
    new Set(programs.flatMap((p) => (p.methods || []).map((m) => m.name).filter(Boolean))),
  );
  const tuitionValues = programs.flatMap((p) => [p.tuitionMin, p.tuitionMax].filter((v) => v > 0));
  const tuitionMinAll = tuitionValues.length ? Math.min(...tuitionValues) : state.summary?.tuitionMin ?? null;
  const tuitionMaxAll = tuitionValues.length ? Math.max(...tuitionValues) : state.summary?.tuitionMax ?? null;
  const thptScores = programs
    .map((p) => cutoffFor(p, "thpt")?.score)
    .filter((v): v is number => typeof v === "number" && v > 0);
  const cutoffMinAll = thptScores.length ? Math.min(...thptScores) : state.summary?.cutoffMin ?? null;
  const cutoffMaxAll = thptScores.length ? Math.max(...thptScores) : state.summary?.cutoffMax ?? null;
  const totalProgramCount = programs.length > 0 ? programs.length : state.summary?.programCount ?? 0;

  return (
    <aside
      aria-label={`Thông tin chi tiết ${school.name}`}
      onMouseEnter={keepSchoolHoverToastOpen}
      onMouseLeave={scheduleHideSchoolHoverToast}
      className="fixed top-20 right-5 z-40 hidden max-h-[calc(100vh-10.5rem)] w-[min(460px,calc(100vw-2.5rem))] flex-col overflow-hidden rounded-2xl border border-sky-200 bg-white/95 shadow-[0_24px_60px_rgba(15,23,42,0.2)] backdrop-blur-md sm:flex"
    >
      <div
        aria-hidden="true"
        className="h-1 w-full shrink-0 bg-gradient-to-r from-sky-400 via-blue-600 to-yellow-400"
      />

      {/* Sticky toast header */}
      <div className="shrink-0 border-b border-slate-100 px-4 pt-4 pb-3 sm:px-5">
        <div className="flex items-start gap-3">
          <SchoolLogo school={school} size="sm" className="size-12 shrink-0 rounded-xl" />
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="rounded-md bg-blue-50 px-2 py-0.5 text-[10px] font-bold tracking-wider text-blue-700 uppercase">
                {schoolType} · {school.code}
              </span>
              <span className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-500">
                <LuMapPin className="size-3 shrink-0" aria-hidden />
                {school.city || REGION_LABELS[school.region]}
              </span>
            </div>
            <h3 className="mt-1 line-clamp-2 text-sm font-extrabold leading-snug text-slate-950">
              {school.name}
            </h3>
          </div>
          <button
            type="button"
            onClick={dismissSchoolHoverToast}
            aria-label="Đóng bảng xem nhanh trường"
            className="flex size-7 shrink-0 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700"
          >
            <LuX className="size-4" />
          </button>
        </div>

        {/* 3 quick stats */}
        <dl className="mt-3 grid grid-cols-3 gap-2">
          <div className="rounded-xl border border-slate-100 bg-sky-50/60 px-2.5 py-2">
            <dt className="flex items-center gap-1 text-[10px] font-semibold text-slate-500">
              <LuCalendar className="size-3 text-blue-600" aria-hidden />
              {school.founded > 0 ? "Thành lập" : "Khu vực"}
            </dt>
            <dd className="mt-0.5 truncate text-xs font-bold text-slate-900">
              {school.founded > 0 ? school.founded : REGION_LABELS[school.region]}
            </dd>
          </div>
          <div className="rounded-xl border border-slate-100 bg-sky-50/60 px-2.5 py-2">
            <dt className="flex items-center gap-1 text-[10px] font-semibold text-slate-500">
              <LuUsers className="size-3 text-blue-600" aria-hidden />
              {school.students > 0 ? "Quy mô" : "Chương trình"}
            </dt>
            <dd className="mt-0.5 truncate text-xs font-bold text-slate-900">
              {school.students > 0
                ? `${school.students.toLocaleString("vi-VN")} SV`
                : `${totalProgramCount} ngành/CT`}
            </dd>
          </div>
          <div className="rounded-xl border border-slate-100 bg-sky-50/60 px-2.5 py-2">
            <dt className="flex items-center gap-1 text-[10px] font-semibold text-slate-500">
              <LuBuilding2 className="size-3 text-blue-600" aria-hidden />
              Cơ sở
            </dt>
            <dd className="mt-0.5 truncate text-xs font-bold text-slate-900">
              {campuses.length ? `${campuses.length} cơ sở` : school.city || "1 cơ sở"}
            </dd>
          </div>
        </dl>
      </div>

      {/* Scrollable full detail body */}
      <div className="min-h-0 flex-1 space-y-3 overflow-y-auto px-4 py-3 sm:px-5">
        {(school.highlight || school.description) && (
          <p className="text-xs leading-relaxed text-slate-600">
            {school.highlight || school.description}
          </p>
        )}

        {(campuses.length > 0 || tuitionMinAll != null || cutoffMinAll != null) && (
          <div className="space-y-1 rounded-xl border border-slate-100 bg-slate-50/70 px-3 py-2 text-[11px] text-slate-600">
            {campuses.length > 0 && (
              <p>
                <strong className="font-semibold text-slate-800">Cơ sở:</strong> {campuses.join(" · ")}
              </p>
            )}
            {cutoffMinAll != null && (
              <p>
                <strong className="font-semibold text-slate-800">Điểm chuẩn tham khảo:</strong>{" "}
                {cutoffMinAll === cutoffMaxAll
                  ? `${formatMethodScore(cutoffMinAll, state.summary?.method ?? "thpt")} điểm`
                  : `${formatMethodScore(cutoffMinAll, state.summary?.method ?? "thpt")} – ${formatMethodScore(cutoffMaxAll ?? cutoffMinAll, state.summary?.method ?? "thpt")} điểm`}
              </p>
            )}
            {tuitionMinAll != null && tuitionMaxAll != null && (tuitionMinAll > 0 || tuitionMaxAll > 0) && (
              <p>
                <strong className="font-semibold text-slate-800">Học phí:</strong>{" "}
                {formatTuition(tuitionMinAll, tuitionMaxAll)}
              </p>
            )}
          </div>
        )}

        {methodNames.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {methodNames.map((method) => (
              <span
                key={method}
                className="rounded-full border border-sky-200 bg-sky-50 px-2.5 py-0.5 text-[10px] font-semibold text-sky-900"
              >
                {method}
              </span>
            ))}
          </div>
        )}

        {school.scholarships && (
          <p className="flex items-start gap-1.5 rounded-lg border border-yellow-200 bg-yellow-50/80 px-2.5 py-1.5 text-[11px] leading-snug text-amber-950">
            <LuAward className="mt-0.5 size-3.5 shrink-0 text-amber-600" aria-hidden />
            <span>{school.scholarships}</span>
          </p>
        )}

        {/* Full loaded programs list from DB */}
        <div className="rounded-xl border border-slate-200/80 bg-slate-50/80 p-3">
          <div className="flex items-center justify-between gap-2 text-xs font-bold text-slate-800">
            <span className="inline-flex items-center gap-1.5">
              <LuBookOpen className="size-3.5 text-blue-600" aria-hidden />
              Toàn bộ ngành &amp; chương trình đào tạo
            </span>
            <span className="font-mono text-[11px] text-blue-700">
              {totalProgramCount > 0 ? `${totalProgramCount} chương trình` : ""}
            </span>
          </div>

          {loading ? (
            <div className="mt-2.5 space-y-2">
              <div className="h-9 w-full animate-pulse rounded-lg bg-slate-200/80" />
              <div className="h-9 w-full animate-pulse rounded-lg bg-slate-200/80" />
              <div className="h-9 w-5/6 animate-pulse rounded-lg bg-slate-200/80" />
            </div>
          ) : programs.length > 0 ? (
            <ul className="mt-2.5 divide-y divide-slate-200/70">
              {programs.map((program) => {
                const thpt = cutoffFor(program, "thpt");
                const alt = program.altCutoffs?.[0];
                const hasTuition = program.tuitionMin > 0 || program.tuitionMax > 0;
                const metaParts = [
                  program.admissionCode ? `Mã ${program.admissionCode}` : null,
                  program.trainingType || null,
                  program.durationYears > 0 ? `${program.durationYears} năm` : null,
                  program.combos.length > 0 ? program.combos.slice(0, 4).join(", ") : null,
                  program.quota > 0 ? `${program.quota} chỉ tiêu` : null,
                ].filter(Boolean);

                const rightBadge = thpt
                  ? `${formatMethodScore(thpt.score, "thpt")}đ (${thpt.year})`
                  : alt
                    ? `${alt.method.toUpperCase()} ${formatMethodScore(alt.score, alt.method)}`
                    : hasTuition
                      ? formatTuition(program.tuitionMin, program.tuitionMax)
                      : program.methods[0]?.name || "Chi tiết";

                return (
                  <li key={program.id} className="py-2 first:pt-0 last:pb-0">
                    <Link
                      href={`/chuong-trinh/${program.slug}`}
                      onClick={dismissSchoolHoverToast}
                      className="group/item flex items-start justify-between gap-2.5 rounded-lg px-1 py-0.5 transition-colors hover:bg-white"
                    >
                      <div className="min-w-0 flex-1">
                        <p className="text-[12px] font-semibold leading-snug text-slate-900 group-hover/item:text-blue-700 group-hover/item:underline">
                          {program.name}
                        </p>
                        {metaParts.length > 0 && (
                          <p className="mt-0.5 text-[10.5px] leading-snug text-slate-500">
                            {metaParts.join(" · ")}
                          </p>
                        )}
                      </div>
                      <span className="mt-0.5 shrink-0 rounded-md bg-white px-2 py-0.5 font-mono text-[10.5px] font-semibold text-blue-700 ring-1 ring-slate-200/80">
                        {rightBadge}
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="mt-1.5 text-[11px] text-slate-500">Chưa có danh sách ngành chi tiết cho trường này.</p>
          )}
        </div>
      </div>

      {/* Sticky footer links */}
      <div className="flex shrink-0 items-center justify-between gap-2 border-t border-slate-100 bg-white px-4 py-3 sm:px-5">
        {websiteHref ? (
          <a
            href={websiteHref}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-xs font-semibold text-slate-600 hover:text-blue-700 hover:underline"
          >
            <LuGlobe className="size-3.5" aria-hidden />
            Website trường
            <LuExternalLink className="size-3" aria-hidden />
          </a>
        ) : sourceHref ? (
          <a
            href={sourceHref}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-xs font-semibold text-slate-600 hover:text-blue-700 hover:underline"
          >
            <LuGlobe className="size-3.5" aria-hidden />
            Nguồn tuyển sinh
            <LuExternalLink className="size-3" aria-hidden />
          </a>
        ) : (
          <span className="text-[11px] text-slate-400">Mã trường: {school.code}</span>
        )}

        <Link
          href={`/truong/${school.slug}`}
          onClick={dismissSchoolHoverToast}
          className="inline-flex items-center gap-1 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-bold text-white transition-colors hover:bg-blue-700"
        >
          Xem chi tiết
          <LuArrowUpRight className="size-3.5" aria-hidden />
        </Link>
      </div>
    </aside>
  );
}
