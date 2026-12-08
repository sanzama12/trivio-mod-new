"use client";

import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState, useTransition } from "react";
import { LuListFilter, LuX } from "@/components/ui/icons";
import type { AdmissionMethodKey, Combo, MajorGroup, Region, SchoolType, Subject } from "@/domain/types";
import { ADMISSION_METHODS, METHOD_KEYS } from "@/services/scoring.service";
import {
  EDUCATION_LEVEL_LABELS,
  REGION_LABELS,
  SCHOOL_TYPE_LABELS,
  serializeProgramFilters,
  TUITION_RANGES,
  type EducationLevel,
  type ProgramFilters,
  type TuitionRange,
} from "@/services/program.filters";
import { cn } from "@/lib/cn";
import { Checkbox, Input, Label, Radio } from "@/components/ui/field";
import { MobileFilterSheet } from "@/components/search/mobile-filter-sheet";

/** Bộ lọc áp dụng NGAY khi thay đổi (không cần nút "Áp dụng"), trạng thái nằm trên URL. */
export function FilterPanel({
  filters,
  combos,
  subjects,
  groups,
  resultKind = "programs",
}: {
  filters: ProgramFilters;
  combos: Combo[];
  subjects: Subject[];
  groups: MajorGroup[];
  resultKind?: "programs" | "schools" | "majors";
}) {
  const isMajors = resultKind === "majors";
  const isSchools = resultKind === "schools";
  const short = (id: string) => subjects.find((s) => s.id === id)?.short ?? id;
  const router = useRouter();
  const pathname = usePathname();
  const [pending, startTransition] = useTransition();
  const [draft, setDraft] = useState(filters);
  const draftRef = useRef(filters);
  const [score, setScore] = useState(filters.score?.toString() ?? "");
  const [showAllCombos, setShowAllCombos] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    draftRef.current = filters;
    setDraft(filters);
  }, [filters]);

  useEffect(() => setScore(draft.score?.toString() ?? ""), [draft.score]);

  const apply = useCallback((patch: Partial<ProgramFilters>) => {
    const next = { ...draftRef.current, ...patch, page: undefined };
    draftRef.current = next;
    setDraft(next);
    const query = serializeProgramFilters(next);
    startTransition(() => router.push(`${pathname}${query}`, { scroll: false }));
  }, [pathname, router]);

  const toggle = <T extends string>(list: T[] | undefined, v: T) => (list?.includes(v) ? list.filter((x) => x !== v) : [...(list ?? []), v]);

  const groupName = (id: string) => groups.find((g) => g.id === id)?.name ?? id;

  const method: AdmissionMethodKey = draft.method ?? "thpt";
  const cfg = ADMISSION_METHODS[method];
  const commitScore = useCallback(() => {
    const n = Number(score.replace(",", "."));
    if (!score.trim()) {
      if (draftRef.current.score != null) apply({ score: undefined });
      return;
    }
    const rounded = Math.round(n * 100) / 100;
    if (Number.isFinite(n) && n > 0 && n <= cfg.max && rounded !== draftRef.current.score) apply({ score: rounded });
  }, [score, cfg.max, apply]);
  useEffect(() => {
    const timer = setTimeout(commitScore, 350);
    return () => clearTimeout(timer);
  }, [commitScore]);
  const scoreInvalid = score !== "" && !(Number(score.replace(",", ".")) > 0 && Number(score.replace(",", ".")) <= cfg.max);

  const chips: { label: string; clear: (current: ProgramFilters) => Partial<ProgramFilters> }[] = [
    ...(draft.q ? [{ label: `“${draft.q}”`, clear: () => ({ q: undefined }) }] : []),
    ...(!isMajors && draft.method && draft.method !== "thpt" ? [{ label: ADMISSION_METHODS[draft.method].short, clear: () => ({ method: undefined, score: undefined }) }] : []),
    ...(!isMajors && draft.score != null ? [{ label: `Điểm ${draft.score}`, clear: () => ({ score: undefined }) }] : []),
    ...(draft.combos ?? []).map((c) => ({ label: c, clear: (current: ProgramFilters) => ({ combos: (current.combos ?? []).filter((x) => x !== c) }) })),
    ...(!isMajors && draft.tuition ? [{ label: TUITION_RANGES[draft.tuition].label, clear: () => ({ tuition: undefined }) }] : []),
    ...(!isMajors && draft.level ? [{ label: EDUCATION_LEVEL_LABELS[draft.level], clear: () => ({ level: undefined }) }] : []),
    ...(!isMajors ? (draft.regions ?? []).map((r) => ({ label: REGION_LABELS[r], clear: (current: ProgramFilters) => ({ regions: (current.regions ?? []).filter((x) => x !== r) }) })) : []),
    ...(!isMajors && !isSchools ? (draft.types ?? []).map((t) => ({ label: SCHOOL_TYPE_LABELS[t], clear: (current: ProgramFilters) => ({ types: (current.types ?? []).filter((x) => x !== t) }) })) : []),
    ...(draft.majors?.length ? [{ label: `${draft.majors.length} ngành gợi ý`, clear: () => ({ majors: [] }) }] : []),
    ...(draft.groups ?? []).map((g) => ({ label: groupName(g), clear: (current: ProgramFilters) => ({ groups: (current.groups ?? []).filter((x) => x !== g) }) })),
  ];

  const visibleCombos = showAllCombos ? combos : combos.slice(0, 5);
  const title = isMajors ? "Bộ lọc ngành học" : isSchools ? "Bộ lọc trường học" : "Bộ lọc chương trình";

  return (
    <aside aria-label={title} className={cn("min-w-0 rounded-[20px] border-[1.5px] border-[#CFDFE2] bg-white p-3.5 shadow-[0_4px_0_rgba(7,58,59,0.05)] transition-opacity md:p-4", pending && "opacity-70")}>
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-base font-extrabold text-[#073A3B]">{title}</h2>
        <div className="flex items-center gap-3">
          {chips.length > 0 && (
            <button
              type="button"
              onClick={() => {
                draftRef.current = {};
                setDraft({});
                setScore("");
                startTransition(() => router.push(pathname, { scroll: false }));
              }}
              className="text-[13px] font-semibold text-primary-600 hover:underline"
            >
              Xoá bộ lọc
            </button>
          )}
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            aria-haspopup="dialog"
            className="flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-[13px] font-semibold text-slate-700 lg:hidden"
          >
            <LuListFilter className="size-4" aria-hidden /> Bộ lọc{chips.length ? ` (${chips.length})` : ""}
          </button>
        </div>
      </div>

      <MobileFilterSheet
        open={mobileOpen}
        onClose={() => setMobileOpen(false)}
        filters={draft}
        combos={combos}
        subjects={subjects}
        groups={groups}
        resultKind={resultKind}
        onChange={apply}
      />
      {chips.length > 0 && (
        <ul className="mt-3 flex flex-wrap gap-1.5 lg:hidden" aria-label="Bộ lọc đang áp dụng">
          {chips.map((c) => (
            <li key={c.label}>
              <button type="button" onClick={() => apply(c.clear(draftRef.current))} className="flex items-center gap-1 rounded-full bg-primary-50 px-2.5 py-1 text-xs font-semibold text-primary-700" aria-label={`Bỏ lọc ${c.label}`}>
                {c.label} <LuX className="size-3" aria-hidden />
              </button>
            </li>
          ))}
        </ul>
      )}

      <div id="filter-body" className="mt-3 hidden min-w-0 flex-col gap-3 lg:flex">
        {chips.length > 0 && (
          <div className="min-w-0 basis-full">
            <p className="mb-2 text-xs font-bold tracking-wider text-slate-500 uppercase">Bộ lọc đang áp dụng</p>
            <div className="flex flex-wrap gap-2">
              {chips.map((c) => (
                <button
                  key={c.label}
                  type="button"
                  onClick={() => apply(c.clear(draftRef.current))}
                  className="flex min-w-0 items-center gap-1 rounded-full border border-slate-900 bg-white px-2.5 py-1 text-xs font-bold text-slate-900 hover:bg-slate-100"
                  aria-label={`Bỏ lọc ${c.label}`}
                >
                  <span className="truncate">{c.label}</span>
                  <LuX className="size-3 shrink-0" aria-hidden />
                </button>
              ))}
            </div>
          </div>
        )}

        {/* 1. Điểm & Phương thức xét tuyển (Chỉ dùng khi lọc chương trình/trường, không áp dụng khi lọc danh mục ngành) */}
        {!isMajors && (
          <div className="min-w-0 flex-1 basis-[220px] rounded-2xl border border-[#DDEBED] bg-[#F3F9FA]/75 p-3.5">
            <Label htmlFor="f-method">Phương thức xét tuyển</Label>
            <select
              id="f-method"
              value={method}
              onChange={(e) => {
                const m = e.target.value as AdmissionMethodKey;
                // Đổi thang điểm → bỏ điểm cũ để không so sai thang.
                setScore("");
                apply({ method: m === "thpt" ? undefined : m, score: undefined });
              }}
              className="mb-4 h-11 w-full rounded-xl border border-[#CFDFE2] bg-white px-3 text-sm focus:border-primary-600 focus:ring-4 focus:ring-primary-100 focus:outline-none"
            >
              {METHOD_KEYS.map((k) => (
                <option key={k} value={k}>
                  {ADMISSION_METHODS[k].label}
                </option>
              ))}
            </select>
            <Label htmlFor="f-score">Điểm xét tuyển của bạn</Label>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                commitScore();
              }}
              className="flex gap-2"
            >
              <Input
                id="f-score"
                inputMode="decimal"
                placeholder={method === "thpt" || method === "hocba" ? "VD: 26.5" : `0 – ${cfg.max}`}
                value={score}
                invalid={scoreInvalid}
                onChange={(e) => setScore(e.target.value)}
                onBlur={commitScore}
                aria-describedby="f-score-hint"
              />
            </form>
            <p id="f-score-hint" className={cn("mt-1.5 text-xs", scoreInvalid ? "text-danger-700" : "text-slate-500")}>
              {scoreInvalid
                ? `Nhập điểm từ 0 đến ${cfg.max}.`
                : cfg.needsCombo
                  ? `Tổng 3 môn + điểm ưu tiên (thang ${cfg.max}).`
                  : `Điểm bài thi + ưu tiên quy đổi (thang ${cfg.max}). Chỉ hiện trường xét phương thức này.`}
            </p>
            <p className="mt-1.5 text-xs text-slate-500">
              {isSchools
                ? "Chỉ hiện trường có chương trình với điểm chuẩn không vượt điểm bạn nhập."
                : "Chỉ hiện chương trình có điểm chuẩn không vượt điểm bạn nhập."}
            </p>
          </div>
        )}

        {/* 2. Danh mục / Nhóm ngành (Ưu tiên lên trên khi đang ở trang Tìm ngành) */}
        {isMajors && groups.length > 0 && (
          <div className="min-w-0 flex-1 basis-[220px] rounded-2xl border border-[#DDEBED] bg-[#F3F9FA]/75 p-3.5">
            <fieldset>
              <legend className="mb-3 text-sm font-bold text-[#073A3B]">Nhóm ngành / Lĩnh vực</legend>
              <div className="space-y-2.5">
                {groups.map((g) => (
                  <Checkbox
                    key={g.id}
                    label={<span className="break-words">{g.name}</span>}
                    className="min-h-10 items-center"
                    checked={draft.groups?.includes(g.id) ?? false}
                    onChange={() => apply({ groups: toggle(draftRef.current.groups, g.id) })}
                  />
                ))}
              </div>
            </fieldset>
          </div>
        )}

        {/* 3. Khối / Tổ hợp xét tuyển */}
        <div className="min-w-0 flex-1 basis-[220px] rounded-2xl border border-[#DDEBED] bg-[#F3F9FA]/75 p-3.5">
          <fieldset>
            <legend className="mb-3 text-sm font-bold text-[#073A3B]">Khối / Tổ hợp xét tuyển</legend>
            <div className="space-y-2.5">
              {visibleCombos.map((c) => (
                <Checkbox
                  key={c.code}
                  label={`${c.code} (${c.subjects.map(short).join(", ")})`}
                  checked={draft.combos?.includes(c.code) ?? false}
                  onChange={() => apply({ combos: toggle(draftRef.current.combos, c.code) })}
                />
              ))}
            </div>
            {combos.length > 5 && (
              <button type="button" onClick={() => setShowAllCombos((v) => !v)} className="mt-3 text-[13px] font-bold text-[#287E29] hover:underline">
                {showAllCombos ? "Thu gọn" : `Xem thêm ${combos.length - 5} tổ hợp`}
              </button>
            )}
          </fieldset>
        </div>

        {/* 4. Danh mục / Nhóm ngành (Hiển thị sau Tổ hợp khi ở trang chương trình/trường) */}
        {!isMajors && groups.length > 0 && (
          <div className="min-w-0 flex-1 basis-[220px] rounded-2xl border border-[#DDEBED] bg-[#F3F9FA]/75 p-3.5">
            <fieldset>
              <legend className="mb-3 text-sm font-bold text-[#073A3B]">Danh mục / Nhóm ngành</legend>
              <div className="space-y-2.5">
                {groups.map((g) => (
                  <Checkbox
                    key={g.id}
                    label={<span className="break-words">{g.name}</span>}
                    className="min-h-10 items-center"
                    checked={draft.groups?.includes(g.id) ?? false}
                    onChange={() => apply({ groups: toggle(draftRef.current.groups, g.id) })}
                  />
                ))}
              </div>
            </fieldset>
          </div>
        )}

        {/* 5. Khu vực địa lý (chỉ dành cho Trường & Chương trình) */}
        {!isMajors && (
          <div className="min-w-0 flex-1 basis-[180px] rounded-2xl border border-[#DDEBED] bg-[#F3F9FA]/75 p-3.5">
            <fieldset>
              <legend className="mb-3 text-sm font-bold text-[#073A3B]">Khu vực địa lý</legend>
              <div className="space-y-2.5">
                {(Object.keys(REGION_LABELS) as Region[]).map((r) => (
                  <Checkbox key={r} label={REGION_LABELS[r]} checked={draft.regions?.includes(r) ?? false} onChange={() => apply({ regions: toggle(draftRef.current.regions, r) })} />
                ))}
              </div>
            </fieldset>
          </div>
        )}

        {/* 6. Học phí tối đa / năm (chỉ dành cho Trường & Chương trình) */}
        {!isMajors && (
          <div className="min-w-0 flex-1 basis-[200px] rounded-2xl border border-[#DDEBED] bg-[#F3F9FA]/75 p-3.5">
            <fieldset>
              <legend className="mb-3 text-sm font-bold text-[#073A3B]">Học phí tối đa / năm</legend>
              <div className="space-y-2.5">
                <Radio name="tuition" label="Không giới hạn" checked={!draft.tuition} onChange={() => apply({ tuition: undefined })} />
                {(Object.keys(TUITION_RANGES) as TuitionRange[]).map((k) => (
                  <Radio key={k} name="tuition" label={TUITION_RANGES[k].label} checked={draft.tuition === k} onChange={() => apply({ tuition: k })} />
                ))}
              </div>
            </fieldset>
          </div>
        )}

        {/* 7. Bậc đào tạo & Loại hình trường */}
        {!isMajors && (
          <div className="min-w-0 flex-1 basis-[180px] rounded-2xl border border-[#DDEBED] bg-[#F3F9FA]/75 p-3.5">
            <fieldset>
              <legend className="mb-3 text-sm font-bold text-[#073A3B]">Bậc đào tạo</legend>
              <div className="space-y-2.5">
                <Radio name="level" label="Tất cả bậc" checked={!draft.level} onChange={() => apply({ level: undefined })} />
                {(Object.keys(EDUCATION_LEVEL_LABELS) as EducationLevel[]).map((lvl) => (
                  <Radio key={lvl} name="level" label={EDUCATION_LEVEL_LABELS[lvl]} checked={draft.level === lvl} onChange={() => apply({ level: lvl })} />
                ))}
              </div>
            </fieldset>
          </div>
        )}

        {resultKind === "programs" && (
          <div className="min-w-0 flex-1 basis-[180px] rounded-2xl border border-[#DDEBED] bg-[#F3F9FA]/75 p-3.5">
            <fieldset>
              <legend className="mb-3 text-sm font-bold text-[#073A3B]">Loại hình trường</legend>
              <div className="space-y-2.5">
                {(Object.keys(SCHOOL_TYPE_LABELS) as SchoolType[]).map((t) => (
                  <Checkbox key={t} label={SCHOOL_TYPE_LABELS[t]} checked={draft.types?.includes(t) ?? false} onChange={() => apply({ types: toggle(draftRef.current.types, t) })} />
                ))}
              </div>
            </fieldset>
          </div>
        )}
      </div>
    </aside>
  );
}
