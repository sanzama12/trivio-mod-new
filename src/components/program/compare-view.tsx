"use client";

import Link from "next/link";
import { useState, type ReactNode } from "react";
import { LuArrowLeftRight, LuArrowRight, LuPlus, LuSearch, LuSparkles, LuX } from "react-icons/lu";
import { ADMISSION_METHODS, cutoffFor, fitForProfile, formatMethodScore, profileScore } from "@/services/scoring.service";
import { matchMajor } from "@/services/riasec.service";
import { ADMISSION_STATUS_LABELS, type AltMethodKey, type ProgramYearData } from "@/domain/types";
import type { ProgramView } from "@/services/program.service";
import { formatScore, formatTuition } from "@/lib/format";
import { cn } from "@/lib/cn";
import { MAX_COMPARE, useTrovio } from "@/stores/trovio-store";
import { buttonClass } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/misc";
import { WishlistButton } from "./program-actions";
import { useProgramViews } from "./use-program-views";
import { useProgramYears } from "./use-program-years";
import { safeChatHref } from "@/domain/chat";

type Row = { label: string; value: (v: ProgramView) => ReactNode; raw: (v: ProgramView) => string };

export function CompareView() {
  const { compare, toggleCompare, profile, riasec, hydrated } = useTrovio();
  const items = useProgramViews(compare, hydrated);
  const [diffOnly, setDiffOnly] = useState(false);
  const yearData = useProgramYears(compare);

  if (!hydrated || items === null) return <div className="h-96 animate-pulse rounded-2xl bg-slate-100" />;

  if (items.length === 0) {
    return (
      <div className="rounded-[24px] border border-[#CFDFE2] bg-white p-8 text-center shadow-xs sm:p-12">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-[#F3F9FA] px-3 py-1 text-xs font-bold text-[#0F4F50]">
          Chưa có chương trình nào được chọn
        </span>
        <h2 className="mt-3 text-2xl font-extrabold text-[#073A3B] sm:text-3xl">
          Hãy chọn các chương trình ở bên ngoài trước khi so sánh
        </h2>
        <p className="mx-auto mt-2 max-w-xl text-sm text-slate-600 sm:text-base">
          Mục so sánh này giúp bạn đặt cạnh nhau tối đa {MAX_COMPARE} chương trình đào tạo để phân tích điểm chuẩn 3 năm, học phí, tổ hợp môn và màu sắc phân biệt khác biệt.
        </p>

        {/* 3 bước hướng dẫn trực quan */}
        <div className="mx-auto mt-8 grid max-w-2xl gap-4 text-left sm:grid-cols-3">
          <div className="rounded-2xl border border-[#CFDFE2] bg-[#F3F9FA] p-4">
            <span className="flex size-7 items-center justify-center rounded-full bg-[#073A3B] text-xs font-black text-[#96D962]">
              1
            </span>
            <p className="mt-3 text-sm font-bold text-[#073A3B]">Tìm kiếm chương trình</p>
            <p className="mt-1 text-xs text-slate-600">Mở trang Tìm trường để duyệt danh sách ngành và trường bạn quan tâm.</p>
          </div>

          <div className="rounded-2xl border border-[#CFDFE2] bg-[#F3F9FA] p-4">
            <span className="flex size-7 items-center justify-center rounded-full bg-[#073A3B] text-xs font-black text-[#96D962]">
              2
            </span>
            <p className="mt-3 text-sm font-bold text-[#073A3B]">Bấm nút &quot;So sánh&quot;</p>
            <p className="mt-1 text-xs text-slate-600">Ở góc dưới mỗi thẻ chương trình, bấm nút So sánh để thêm vào danh sách (tối đa {MAX_COMPARE}).</p>
          </div>

          <div className="rounded-2xl border border-[#CFDFE2] bg-[#F3F9FA] p-4">
            <span className="flex size-7 items-center justify-center rounded-full bg-[#073A3B] text-xs font-black text-[#96D962]">
              3
            </span>
            <p className="mt-3 text-sm font-bold text-[#073A3B]">Xem bảng đối chiếu</p>
            <p className="mt-1 text-xs text-slate-600">Quay lại đây để xem bảng phân tích điểm chuẩn, học phí và điểm khác biệt.</p>
          </div>
        </div>

        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <Link
            href="/chuong-trinh"
            className="inline-flex items-center gap-2 rounded-xl border border-[#41A336] bg-[#57D061] px-6 py-3.5 text-sm font-extrabold text-[#073A3B] shadow-sm transition hover:bg-[#49BA52]"
          >
            <LuSearch className="size-4" />
            <span>Đi đến trang Tìm chương trình để chọn</span>
            <LuArrowRight className="size-4" />
          </Link>
          <Link
            href="/nganh"
            className="inline-flex items-center gap-2 rounded-xl border border-[#CFDFE2] bg-white px-5 py-3.5 text-sm font-semibold text-[#073A3B] hover:bg-[#F3F9FA]"
          >
            Khám phá danh mục ngành
          </Link>
        </div>
      </div>
    );
  }

  const mine = profile ? profileScore(profile) : null;
  const validRiasec = riasec && !riasec.isFlatProfile && riasec.status !== "INVALID_PROFILE" ? riasec : null;
  const maxRiasecPct = validRiasec ? Math.max(...items.map((v) => matchMajor(validRiasec, v.major))) : 0;
  const altKeys = (["hocba"] as AltMethodKey[]).filter((k) => items.some((v) => cutoffFor(v.program, k)));
  const cutoffYears = [...new Set(items.flatMap((v) => v.program.cutoffs.filter((c) => !c.estimated).map((c) => c.year)))].sort((a, b) => b - a).slice(0, 3);
  const cut = (v: ProgramView, year: number) => v.program.cutoffs.find((c) => c.year === year && !c.estimated);
  const yearOf = (v: ProgramView): ProgramYearData[] => yearData[v.program.id] ?? [];
  const hasYearData = items.some((v) => yearOf(v).length > 0);

  const rows: Row[] = [
    { label: "Trường / Cơ sở", value: (v) => v.program.campus, raw: (v) => v.program.campus },
    ...cutoffYears.map<Row>((year, i) => ({
      label: `Điểm chuẩn ${year}`,
      value: (v) => (cut(v, year) ? <strong className={i === 0 ? "text-primary-700" : ""}>{formatScore(cut(v, year)!.score)}</strong> : <span className="text-slate-400 italic">Chưa có dữ liệu chính thức cùng năm</span>),
      raw: (v) => String(cut(v, year)?.score ?? "-"),
    })),
    ...altKeys.map<Row>((k) => ({
      label: `Điểm chuẩn ${ADMISSION_METHODS[k].short}`,
      value: (v) => {
        const c = cutoffFor(v.program, k);
        return c ? (
          <>
            {formatMethodScore(c.score, k)} ({c.year})
          </>
        ) : (
          <span className="text-slate-500">Không xét</span>
        );
      },
      raw: (v) => String(cutoffFor(v.program, k)?.score ?? "-"),
    })),
    ...(mine && profile
      ? [
        {
          label: `So với điểm của bạn (${formatMethodScore(mine.total, mine.method)} · ${ADMISSION_METHODS[mine.method].short})`,
          value: (v: ProgramView) => {
            const { fit, reason } = fitForProfile(profile, v.program);
            if (reason === "combo") return <span className="text-slate-500">Không xét {profile.combo}</span>;
            if (!fit) return <span className="text-slate-500">Không xét {ADMISSION_METHODS[mine.method].short}</span>;
            return (
              <span className={cn("font-semibold", fit.level === "an-toan" ? "text-success-700" : fit.level === "vua-suc" ? "text-primary-700" : "text-accent-700")}>
                {fit.diff >= 0 ? "+" : ""}
                {formatMethodScore(fit.diff, mine.method)} · {fit.label}
              </span>
            );
          },
          raw: (v: ProgramView) => String(fitForProfile(profile, v.program).fit?.diff ?? "-"),
        },
      ]
      : []),
    ...(validRiasec
      ? [
        {
          label: `So với trắc nghiệm Holland (${validRiasec.code.join("")})`,
          value: (v: ProgramView) => {
            const pct = matchMajor(validRiasec, v.major);
            const isTop = items.length >= 2 && pct === maxRiasecPct && pct >= 60;
            const tierLabel =
              pct >= 84 ? "Rất phù hợp" : pct >= 68 ? "Phù hợp cao" : pct >= 52 ? "Phù hợp" : "Ít tương đồng";
            return (
              <span
                className={cn(
                  "font-semibold",
                  pct >= 68 ? "text-success-700" : pct >= 52 ? "text-primary-700" : "text-slate-600",
                )}
              >
                {tierLabel} ({pct}%)
                {isTop ? " · Hợp nhất" : ""}
              </span>
            );
          },
          raw: (v: ProgramView) => String(matchMajor(validRiasec, v.major)),
        },
      ]
      : []),
    { label: "Học phí / năm", value: (v) => formatTuition(v.program.tuitionMin, v.program.tuitionMax), raw: (v) => `${v.program.tuitionMin}-${v.program.tuitionMax}` },
    { label: "Thời gian đào tạo", value: (v) => `${v.program.durationYears} năm`, raw: (v) => String(v.program.durationYears) },
    { label: "Tổ hợp xét tuyển", value: (v) => v.program.combos.join(", ") || "Học bạ / IELTS", raw: (v) => v.program.combos.join(",") },
    { label: "Phương thức", value: (v) => v.program.methods.map((m) => m.tag).join(", "), raw: (v) => v.program.methods.map((m) => m.tag).join(",") },
    { label: "Chỉ tiêu", value: (v) => `${v.program.quota}`, raw: (v) => String(v.program.quota) },
    ...(hasYearData
      ? [
          {
            label: "Trạng thái tuyển sinh",
            value: (v: ProgramView) => {
              const latest = yearOf(v)[0];
              return latest ? <span>{ADMISSION_STATUS_LABELS[latest.status]} <span className="text-slate-600">({latest.year})</span></span> : <span className="text-slate-500 italic">Chưa có dữ liệu</span>;
            },
            raw: (v: ProgramView) => yearOf(v)[0]?.status ?? "-",
          },
          {
            label: "Chỉ tiêu và học phí theo năm",
            value: (v: ProgramView) =>
              yearOf(v).length === 0 ? (
                <span className="text-slate-500 italic">Chưa có dữ liệu</span>
              ) : (
                <ul className="space-y-0.5 text-left">
                  {yearOf(v).slice(0, 4).map((y) => (
                    <li key={y.year}><strong>{y.year}:</strong> {y.quota != null ? `${y.quota} chỉ tiêu` : "chưa có chỉ tiêu"} · {y.tuitionMin != null ? formatTuition(y.tuitionMin, y.tuitionMax ?? y.tuitionMin) : "chưa có học phí"}</li>
                  ))}
                </ul>
              ),
            raw: (v: ProgramView) => yearOf(v).map((y) => `${y.year}:${y.quota}:${y.tuitionMin}-${y.tuitionMax}`).join("|"),
          },
        ]
      : []),
    {
      label: "Nguồn tham khảo",
      value: ({ program: p }) => {
        const href = p.sourceUrl && safeChatHref(p.sourceUrl);
        return href ? (
          <a href={href} target="_blank" rel="noreferrer" className="text-xs font-semibold text-primary-700 underline">
            {p.source || "Đề án / cổng tuyển sinh"}
          </a>
        ) : (
          <span className="text-xs text-slate-600">{p.source || "Danh mục tổng hợp Trovio"}</span>
        );
      },
      raw: ({ program: p }) => p.sourceUrl || p.source || "catalog",
    },
  ];
  const visibleRows = diffOnly ? rows.filter((r) => new Set(items.map(r.raw)).size > 1) : rows;
  const cols = items.length + (items.length < MAX_COMPARE ? 1 : 0);

  const colToneStyles = [
    {
      cell: "bg-emerald-50/75 text-emerald-950 font-semibold border-l-2 border-l-emerald-500",
      header: "border-t-4 border-t-emerald-500",
      dot: "bg-emerald-500",
      name: "Chương trình 1",
    },
    {
      cell: "bg-amber-50/75 text-amber-950 font-semibold border-l-2 border-l-amber-500",
      header: "border-t-4 border-t-amber-500",
      dot: "bg-amber-500",
      name: "Chương trình 2",
    },
    {
      cell: "bg-sky-50/75 text-sky-950 font-semibold border-l-2 border-l-sky-500",
      header: "border-t-4 border-t-sky-500",
      dot: "bg-sky-500",
      name: "Chương trình 3",
    },
    {
      cell: "bg-purple-50/75 text-purple-950 font-semibold border-l-2 border-l-purple-500",
      header: "border-t-4 border-t-purple-500",
      dot: "bg-purple-500",
      name: "Chương trình 4",
    },
  ];

  return (
    <div>
      <div className="mb-4 flex items-center justify-end">
        <label className="flex cursor-pointer items-center gap-3 text-sm font-medium text-slate-700">
          Chỉ làm nổi bật điểm khác biệt
          <input type="checkbox" role="switch" className="peer sr-only" checked={diffOnly} onChange={(e) => setDiffOnly(e.target.checked)} />
          <span className="relative h-6 w-11 rounded-full bg-slate-300 transition-colors peer-checked:bg-primary-600 peer-focus-visible:ring-4 peer-focus-visible:ring-primary-200 after:absolute after:top-0.5 after:left-0.5 after:size-5 after:rounded-full after:bg-white after:transition-transform peer-checked:after:translate-x-5" />
        </label>
      </div>
      <Card className="overflow-x-auto">
        <table className="w-full min-w-[760px] table-fixed text-sm">
          <colgroup>
            <col className="w-52" />
            {Array.from({ length: cols }).map((_, i) => (
              <col key={i} />
            ))}
          </colgroup>
          <thead>
            <tr className="border-b-2 border-[#B8D0D4] align-top">
              <th scope="col" className="border-r border-[#CFDFE2] bg-[#F3F8F9] p-5 text-left text-xs font-bold tracking-wider text-[#0F4F50] uppercase">
                Tiêu chí so sánh
              </th>
              {items.map((v, i) => {
                const tone = colToneStyles[i % colToneStyles.length];
                return (
                  <th
                    key={v.program.id}
                    scope="col"
                    className={cn(
                      "p-5 text-left font-normal transition-colors",
                      i > 0 ? "border-l-2 border-[#B8D0D4]" : "border-l border-[#CFDFE2]",
                      tone.header,
                    )}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span className="inline-block rounded-md border border-[#CFDFE2] bg-[#F3F9FA] px-2 py-0.5 font-mono text-[11px] font-bold text-[#0F4F50]">{v.school.code}</span>
                      <button
                        type="button"
                        onClick={() => toggleCompare(v.program.id)}
                        className="flex size-8 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
                        aria-label={`Bỏ ${v.program.name} khỏi so sánh`}
                      >
                        <LuX className="size-4" />
                      </button>
                    </div>
                    <Link href={`/chuong-trinh/${v.program.slug}`} className="mt-3 block font-bold text-slate-900 hover:text-primary-700">
                      {v.program.name}
                    </Link>
                    <span className="text-[13px] font-semibold text-primary-600">{v.school.shortName}</span>
                  </th>
                );
              })}
              {items.length < MAX_COMPARE && (
                <th scope="col" className="border-l-2 border-[#B8D0D4] p-5">
                  <Link
                    href="/chuong-trinh"
                    className="flex h-full min-h-28 flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-slate-300 text-sm font-semibold text-slate-500 hover:border-primary-300 hover:text-primary-700"
                  >
                    <LuPlus className="size-5" aria-hidden /> Thêm chương trình
                  </Link>
                </th>
              )}
            </tr>
          </thead>
          <tbody className="divide-y divide-[#D5E4E6]">
            {visibleRows.map((r) => {
              const differs = new Set(items.map(r.raw)).size > 1;
              return (
                <tr key={r.label}>
                  <th scope="row" className="border-r border-[#CFDFE2] bg-[#F3F8F9] p-4 text-left text-[13px] font-semibold text-slate-700">
                    <div className="flex items-center justify-between gap-1.5">
                      <span>{r.label}</span>
                      {differs && (
                        <span className="inline-flex items-center rounded-full bg-slate-200/90 px-2 py-0.5 text-[10px] font-extrabold text-slate-700">
                          Khác biệt
                        </span>
                      )}
                    </div>
                  </th>
                  {items.map((v, colIdx) => {
                    const tone = colToneStyles[colIdx % colToneStyles.length];
                    return (
                      <td
                        key={v.program.id}
                        className={cn(
                          "p-4 transition-colors",
                          differs
                            ? tone.cell
                            : cn("text-slate-800", colIdx > 0 ? "border-l-2 border-[#B8D0D4]" : "border-l border-[#CFDFE2]"),
                        )}
                      >
                        {r.value(v)}
                      </td>
                    );
                  })}
                  {items.length < MAX_COMPARE && <td className="border-l-2 border-[#B8D0D4]" />}
                </tr>
              );
            })}
            <tr>
            <td className="border-r border-[#CFDFE2] bg-[#F3F8F9]" />
            {items.map((v, idx) => (
              <td
                key={v.program.id}
                className={cn(
                  "space-y-2 p-4",
                  idx > 0 ? "border-l-2 border-[#B8D0D4]" : "border-l border-[#CFDFE2]",
                )}
              >
                <WishlistButton id={v.program.id} />
                <Link href={`/chuong-trinh/${v.program.slug}`} className="block text-center text-[13px] font-semibold text-primary-600 hover:underline">
                  Xem chi tiết →
                </Link>
              </td>
            ))}
            {items.length < MAX_COMPARE && <td className="border-l-2 border-[#B8D0D4]" />}
          </tr>
        </tbody>
      </table>
    </Card>
      { visibleRows.length === 0 && <p className="mt-4 text-center text-sm text-slate-500">Các chương trình giống nhau ở mọi tiêu chí.</p> }
    </div >
  );
}
