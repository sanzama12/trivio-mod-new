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
const listeners = new Set<(state: HoverState | null) => void>();

let currentState: HoverState | null = null;
let openTimer: number | null = null;
let hideTimer: number | null = null;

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
  const payload: HoverState = { school, summary };
  if (currentState) {
    emit(payload);
    return;
  }
  openTimer = window.setTimeout(() => {
    openTimer = null;
    emit(payload);
  }, 160);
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

    const controller = new AbortController();
    setDetail(null);
    setLoading(true);
    fetch(`/api/schools/${encodeURIComponent(key)}`, { signal: controller.signal })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: SchoolDetailPayload | null) => {
        if (controller.signal.aborted || !data?.school) return;
        detailCache.set(key, data);
        setDetail(data);
      })
      .catch(() => undefined)
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });

    return () => controller.abort();
  }, [state?.school.id, state?.school.slug]);

  if (!state) return null;

  const school = detail?.school ?? state.school;
  const programs = detail?.programs ?? [];
  const schoolType = SCHOOL_TYPE_LABELS[school.type] || "Công lập";
  const campuses = Array.isArray(school.campuses) ? school.campuses.filter(Boolean) : [];
  const websiteHref = /^https?:\/\//i.test(school.website || "") ? school.website : null;

  return (
    <aside
      aria-label={`Thông tin chi tiết ${school.name}`}
      onMouseEnter={keepSchoolHoverToastOpen}
      onMouseLeave={scheduleHideSchoolHoverToast}
      className="fixed bottom-5 left-5 z-40 hidden w-[min(430px,calc(100vw-2.5rem))] overflow-hidden rounded-2xl border border-sky-200 bg-white/95 shadow-[0_24px_60px_rgba(15,23,42,0.18)] backdrop-blur-md sm:block"
    >
      <div
        aria-hidden="true"
        className="h-1 w-full bg-gradient-to-r from-sky-400 via-blue-600 to-yellow-400"
      />

      <div className="p-4 sm:p-5">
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
        <dl className="mt-3.5 grid grid-cols-3 gap-2">
          <div className="rounded-xl border border-slate-100 bg-sky-50/60 px-2.5 py-2">
            <dt className="flex items-center gap-1 text-[10px] font-semibold text-slate-500">
              <LuCalendar className="size-3 text-blue-600" aria-hidden />
              Thành lập
            </dt>
            <dd className="mt-0.5 text-xs font-bold text-slate-900">
              {school.founded > 0 ? school.founded : "Đang cập nhật"}
            </dd>
          </div>
          <div className="rounded-xl border border-slate-100 bg-sky-50/60 px-2.5 py-2">
            <dt className="flex items-center gap-1 text-[10px] font-semibold text-slate-500">
              <LuUsers className="size-3 text-blue-600" aria-hidden />
              Quy mô
            </dt>
            <dd className="mt-0.5 text-xs font-bold text-slate-900">
              {school.students > 0 ? `${school.students.toLocaleString("vi-VN")} SV` : "Đang cập nhật"}
            </dd>
          </div>
          <div className="rounded-xl border border-slate-100 bg-sky-50/60 px-2.5 py-2">
            <dt className="flex items-center gap-1 text-[10px] font-semibold text-slate-500">
              <LuBuilding2 className="size-3 text-blue-600" aria-hidden />
              Cơ sở
            </dt>
            <dd className="mt-0.5 text-xs font-bold text-slate-900">
              {campuses.length ? `${campuses.length} cơ sở` : school.city || "1 cơ sở"}
            </dd>
          </div>
        </dl>

        {/* Description / Highlight */}
        {(school.highlight || school.description) && (
          <p className="mt-3 line-clamp-3 text-xs leading-relaxed text-slate-600">
            {school.highlight || school.description}
          </p>
        )}

        {/* Campuses & Scholarships */}
        {campuses.length > 0 && (
          <p className="mt-2 truncate text-[11px] text-slate-500">
            <strong className="font-semibold text-slate-700">Cơ sở:</strong> {campuses.slice(0, 3).join(" · ")}
            {campuses.length > 3 ? ` (+${campuses.length - 3})` : ""}
          </p>
        )}
        {school.scholarships && (
          <p className="mt-1.5 flex items-start gap-1.5 rounded-lg border border-yellow-200 bg-yellow-50/80 px-2.5 py-1.5 text-[11px] leading-snug text-amber-950">
            <LuAward className="mt-0.5 size-3.5 shrink-0 text-amber-600" aria-hidden />
            <span className="line-clamp-2">{school.scholarships}</span>
          </p>
        )}

        {/* Live loaded programs from DB */}
        <div className="mt-3 rounded-xl border border-slate-200/80 bg-slate-50/80 p-3">
          <div className="flex items-center justify-between gap-2 text-xs font-bold text-slate-800">
            <span className="inline-flex items-center gap-1.5">
              <LuBookOpen className="size-3.5 text-blue-600" aria-hidden />
              Ngành &amp; chương trình đào tạo
            </span>
            <span className="font-mono text-[11px] text-blue-700">
              {programs.length > 0
                ? `${programs.length} chương trình`
                : state.summary
                  ? `${state.summary.programCount} chương trình`
                  : ""}
            </span>
          </div>

          {loading ? (
            <div className="mt-2 space-y-1.5">
              <div className="h-3.5 w-5/6 animate-pulse rounded bg-slate-200" />
              <div className="h-3.5 w-2/3 animate-pulse rounded bg-slate-200" />
            </div>
          ) : programs.length > 0 ? (
            <ul className="mt-2 space-y-1.5">
              {programs.slice(0, 3).map((program) => {
                const thpt = cutoffFor(program, "thpt");
                const hasTuition = program.tuitionMin > 0 || program.tuitionMax > 0;
                return (
                  <li key={program.id} className="flex items-center justify-between gap-2 text-[11px]">
                    <Link
                      href={`/chuong-trinh/${program.slug}`}
                      className="min-w-0 flex-1 truncate font-medium text-slate-700 hover:text-blue-700 hover:underline"
                    >
                      {program.name}
                    </Link>
                    <span className="shrink-0 font-mono text-[11px] font-semibold text-slate-600">
                      {thpt ? `${formatMethodScore(thpt.score, "thpt")}đ` : hasTuition ? formatTuition(program.tuitionMin, program.tuitionMax) : "Xem thêm"}
                    </span>
                  </li>
                );
              })}
              {programs.length > 3 && (
                <li className="pt-0.5 text-[11px] font-semibold text-blue-700">
                  + {programs.length - 3} chương trình đào tạo khác
                </li>
              )}
            </ul>
          ) : (
            <p className="mt-1.5 text-[11px] text-slate-500">Bấm xem chi tiết trường để tra cứu các ngành đào tạo.</p>
          )}
        </div>

        {/* Footer links */}
        <div className="mt-3.5 flex items-center justify-between gap-2 border-t border-slate-100 pt-3">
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
      </div>
    </aside>
  );
}
