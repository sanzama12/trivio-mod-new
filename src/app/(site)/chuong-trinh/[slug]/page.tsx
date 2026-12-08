import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { UsageBeacon } from "@/components/layout/usage-beacon";
import {
  LuArrowUpRight,
  LuBadgeCheck,
  LuBookOpen,
  LuCalendarCheck,
  LuCoins,
  LuFileText,
  LuShieldCheck,
  LuTrendingUp,
} from "@/components/ui/icons";
import type { AdmissionMethodKey, Program, VerifyField } from "@/domain/types";
import { cutoffFor, formatMethodScore, programService, programYearService, SCHOOL_TYPE_LABELS } from "@/services";
import { formatMonthVi, formatScore, formatTuition, hasTuitionData } from "@/lib/format";
import { Breadcrumb } from "@/components/ui/misc";
import { CompareButton } from "@/components/program/program-actions";
import { YearDataTable } from "@/components/program/year-data-table";
import { CutoffTrend } from "@/components/program/cutoff-trend";
import { SchoolLogo } from "@/components/school/school-logo";
import { FinanceBlock } from "@/components/program/finance-block";
import { verifiedStatus } from "@/services/verification";
import { dataEvidenceFor, resolvedSourceUrl } from "@/services/data-trust.service";
import { DataStatusBadge } from "@/components/ui/data-status-badge";

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const detail = await programService.getBySlug((await params).slug);
  return { title: detail ? `${detail.program.name} – ${detail.school.shortName}` : "Không tìm thấy chương trình" };
}

const sections = [
  { id: "tong-quan", label: "Tổng quan" },
  { id: "tuyen-sinh", label: "Tuyển sinh & Điểm chuẩn" },
  { id: "hoc-phi", label: "Học phí & Học bổng" },
];

export default async function ProgramDetailPage({ params }: Props) {
  const detail = await programService.getBySlug((await params).slug);
  if (!detail) notFound();
  const yearRows = await programYearService.list(detail.program.id);
  const { program, school, major, similar } = detail;
  const latest = program.cutoffs[0];
  const verified = verifiedStatus(program);
  const tuitionKnown = hasTuitionData(program.tuitionAvg);
  const evidence = Object.fromEntries(
    (["cutoff", "tuition", "quota", "combos"] as VerifyField[]).map((field) => [field, dataEvidenceFor(program, field)]),
  ) as Record<VerifyField, ReturnType<typeof dataEvidenceFor>>;
  const sourceUrl = resolvedSourceUrl(program);

  return (
    <div className="min-h-screen bg-[#F3F8FF] pb-20 text-[#041E42]">
      <UsageBeacon kind="program_view" id={program.id} />
      <UsageBeacon kind="school_view" id={school.id} personalize={false} />
      <UsageBeacon kind="major_view" id={major.id} personalize={false} />

      {/* ALTAVAL FULL-BLEED SWISS-ALPINE POSTER HERO */}
      <section className="relative isolate z-10 -mt-16 overflow-hidden border-b-[2.5px] border-[#041E42] bg-[#28A0FA] pt-16 text-white md:-mt-20 md:pt-20">
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 hidden overflow-hidden md:block">
          <svg
            viewBox="0 0 1440 440"
            preserveAspectRatio="none"
            className="absolute inset-0 h-full w-full"
          >
            <path
              d="M 1265 0 L 1440 0 L 1440 258 C 1310 252 1185 315 1035 440 L 895 440 Z"
              fill="#FFFFFF"
            />
            <line x1="910" y1="84" x2="1440" y2="300" stroke="#041E42" strokeWidth="3.5" />
            <g transform="translate(1215, 208)">
              <rect x="-10" y="-4" width="20" height="7" rx="2.5" fill="#041E42" />
              <line x1="0" y1="3" x2="0" y2="24" stroke="#041E42" strokeWidth="3" />
              <rect x="-24" y="24" width="48" height="32" rx="9" fill="#FFF000" stroke="#041E42" strokeWidth="2.5" />
              <rect x="-17" y="29.5" width="34" height="14" rx="4" fill="#28A0FA" stroke="#041E42" strokeWidth="1.5" />
            </g>
          </svg>
        </div>

        <div className="container-page relative z-10 pt-4 pb-10 sm:pt-6 sm:pb-12">
          <div className="[&_a]:font-semibold [&_a]:text-white/90 [&_a:hover]:text-[#FFF000] [&_span[aria-current='page']]:font-extrabold [&_span[aria-current='page']]:text-[#FFF000] [&_svg]:text-white/70">
            <Breadcrumb
              inverse
              items={[
                { label: "Trang chủ", href: "/" },
                { label: "Tìm chương trình", href: "/chuong-trinh" },
                { label: major.name, href: `/nganh/${major.slug}` },
                { label: school.shortName || school.name, href: `/truong/${school.slug}` },
              ]}
            />
          </div>

          <div className="mt-5 flex flex-col gap-5 sm:flex-row sm:items-center">
            <Link
              href={`/truong/${school.slug}`}
              className="flex size-20 shrink-0 items-center justify-center rounded-[20px] border-[2.5px] border-[#041E42] bg-white p-2 shadow-[4px_4px_0_#041E42] transition-transform hover:-translate-y-0.5 sm:size-24"
            >
              <SchoolLogo school={school} size="lg" className="size-full rounded-xl" />
            </Link>

            <div className="min-w-0 max-w-3xl flex-1">
              <div className="flex flex-wrap items-center gap-2">
                {program.admissionCode ? (
                  <span className="rounded-full border-[1.5px] border-[#041E42] bg-[#FFF000] px-3 py-0.5 font-mono text-xs font-black tracking-wide text-[#041E42] shadow-[2px_2px_0_#041E42]">
                    Mã xét tuyển: {program.admissionCode}
                  </span>
                ) : null}
                <span className="rounded-full border-[1.5px] border-[#041E42] bg-white px-3 py-0.5 font-display text-xs font-black tracking-wider text-[#041E42] uppercase shadow-[2px_2px_0_#041E42]">
                  Trường {SCHOOL_TYPE_LABELS[school.type]}
                </span>
                {verified.active ? (
                  <span
                    title={program.schoolVerifiedNote ?? "Trường đã đối chiếu và xác nhận dữ liệu tuyển sinh"}
                    className="inline-flex items-center gap-1.5 rounded-full border-[1.5px] border-[#041E42] bg-emerald-100 px-3 py-0.5 text-xs font-extrabold whitespace-nowrap text-emerald-900 shadow-[2px_2px_0_#041E42]"
                  >
                    <LuShieldCheck className="size-3.5" aria-hidden /> Trường đã xác nhận · {verified.dateLabel}
                  </span>
                ) : null}
                <span className="rounded-full border-[1.5px] border-[#041E42] bg-[#E8F4FF] px-3 py-0.5 text-xs font-bold text-[#041E42] shadow-[2px_2px_0_#041E42]">
                  Cập nhật: {formatMonthVi(program.updatedAt)}
                </span>
              </div>

              <h1 className="mt-3 font-display text-3xl leading-[1.12] font-black tracking-[-0.02em] text-white uppercase [text-shadow:2.5px_2.5px_0_#041E42] sm:text-4xl lg:text-[46px]">
                {program.name} <span className="text-[#FFF000]">— {school.shortName}</span>
              </h1>

              <p className="mt-1.5 text-sm font-bold text-white/95">
                <Link href={`/truong/${school.slug}`} className="underline decoration-[#FFF000] decoration-2 underline-offset-4 hover:text-[#FFF000]">
                  {school.name}
                </Link>
                {program.campus ? ` · ${program.campus}` : ""}
              </p>
            </div>
          </div>

          {/* 4 Ô THÔNG SỐ POSTER NỔI TRONG HERO */}
          <div className="mt-7 grid grid-cols-2 gap-3 lg:max-w-4xl lg:grid-cols-4">
            <div className="rounded-2xl border-2 border-[#041E42] bg-[#FFF000] p-4 text-[#041E42] shadow-[4px_4px_0_#041E42]">
              <span className="block font-display text-xs font-black tracking-wider text-[#041E42]/80 uppercase">
                {latest ? `Điểm chuẩn ${latest.year}` : "Điểm chuẩn"}
              </span>
              <strong className="mt-1 block font-display text-2xl font-black text-[#041E42] tabular-nums sm:text-3xl">
                {latest ? `${formatScore(latest.score)} điểm` : "Chưa công bố"}
              </strong>
            </div>

            <div className="rounded-2xl border-2 border-[#041E42] bg-white p-4 text-[#041E42] shadow-[4px_4px_0_#041E42]">
              <span className="block font-display text-xs font-black tracking-wider text-[#354B6B] uppercase">
                Học phí TB
              </span>
              <strong className="mt-1 block font-display text-2xl font-black text-[#041E42] tabular-nums sm:text-3xl">
                {tuitionKnown ? formatTuition(program.tuitionAvg) : "Chưa công bố"}
              </strong>
            </div>

            <div className="rounded-2xl border-2 border-[#041E42] bg-white p-4 text-[#041E42] shadow-[4px_4px_0_#041E42]">
              <span className="block font-display text-xs font-black tracking-wider text-[#354B6B] uppercase">
                Thời gian đào tạo
              </span>
              <strong className="mt-1 block font-display text-2xl font-black text-[#041E42] tabular-nums sm:text-3xl">
                {program.durationYears} năm
              </strong>
            </div>

            <div className="rounded-2xl border-2 border-[#041E42] bg-white p-4 text-[#041E42] shadow-[4px_4px_0_#041E42]">
              <span className="block font-display text-xs font-black tracking-wider text-[#354B6B] uppercase">
                Chỉ tiêu
              </span>
              <strong className="mt-1 block font-display text-2xl font-black text-[#041E42] tabular-nums sm:text-3xl">
                {program.quota > 0 ? `${program.quota} SV` : "Theo đề án"}
              </strong>
            </div>
          </div>
        </div>
      </section>

      <div className="container-page pt-8">
        <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
          <div className="order-2 min-w-0 space-y-6 lg:order-1">
            {/* THANH MỤC TRONG TRANG */}
            <nav
              aria-label="Mục trong trang"
              className="sticky top-16 z-20 overflow-x-auto rounded-full border-2 border-[#041E42] bg-white/95 p-1.5 shadow-[3px_3px_0_#041E42] backdrop-blur md:top-20"
            >
              <ul className="flex gap-1.5">
                {sections.map((s) => (
                  <li key={s.id}>
                    <a
                      href={`#${s.id}`}
                      className="block rounded-full px-4 py-2 font-display text-sm font-black tracking-wider whitespace-nowrap text-[#041E42] uppercase transition-colors hover:bg-[#FFF000]"
                    >
                      {s.label}
                    </a>
                  </li>
                ))}
              </ul>
            </nav>

            {/* TỔNG QUAN CHƯƠNG TRÌNH */}
            <section
              id="tong-quan"
              className="scroll-mt-36 rounded-[26px] border-2 border-[#041E42] bg-white p-6 shadow-[5px_5px_0_#041E42] sm:p-7"
            >
              <div className="flex items-center gap-3">
                <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-xl border-2 border-[#041E42] bg-[#28A0FA] text-white shadow-[2px_2px_0_#041E42]">
                  <LuBookOpen className="size-5" aria-hidden />
                </span>
                <h2 className="font-display text-2xl font-black text-[#041E42] uppercase">Tổng quan chương trình</h2>
              </div>

              <div className="mt-5 grid gap-6 md:grid-cols-[1fr_255px]">
                <div className="max-w-prose space-y-3 text-[15px] font-medium leading-relaxed text-[#354B6B]">
                  <p>{program.overview}</p>
                  <p>{major.description}</p>
                </div>

                <dl className="h-fit rounded-2xl border-2 border-[#041E42] bg-[#F3F8FF] p-4 text-sm shadow-[3px_3px_0_#041E42]">
                  <p className="mb-3 inline-flex rounded-full border border-[#041E42] bg-[#FFF000] px-2.5 py-0.5 font-display text-xs font-black tracking-wider text-[#041E42] uppercase">
                    Thông tin nhanh
                  </p>
                  {[
                    ["Mã xét tuyển", program.admissionCode],
                    ["Mã ngành", major.code],
                    ["Hệ đào tạo", program.trainingType],
                    ["Tổ hợp", program.combos.join(", ") || "Chưa có dữ liệu"],
                    ["Khu vực", school.city],
                  ]
                    .filter(([, value]) => value != null && String(value).trim() !== "")
                    .map(([k, v]) => (
                      <div key={k} className="flex justify-between gap-3 border-b border-[#041E42]/12 py-2.5 last:border-0">
                        <dt className="font-semibold text-[#354B6B]">{k}</dt>
                        <dd className="text-right font-extrabold text-[#041E42]">{v}</dd>
                      </div>
                    ))}
                </dl>
              </div>
            </section>

            {/* TUYỂN SINH & XU HƯỚNG ĐIỂM CHUẨN */}
            <section
              id="tuyen-sinh"
              className="scroll-mt-36 rounded-[26px] border-2 border-[#041E42] bg-white p-6 shadow-[5px_5px_0_#041E42] sm:p-7"
            >
              <YearDataTable rows={yearRows} />
              <CutoffTrend cutoffs={program.cutoffs} />

              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-3">
                  <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-xl border-2 border-[#041E42] bg-[#FFF000] text-[#041E42] shadow-[2px_2px_0_#041E42]">
                    <LuCalendarCheck className="size-5" aria-hidden />
                  </span>
                  <h2 className="font-display text-2xl font-black text-[#041E42] uppercase">Phương thức tuyển sinh</h2>
                </div>
                <span className="rounded-full border-[1.5px] border-[#041E42] bg-[#E8F4FF] px-3 py-1 font-display text-xs font-black text-[#041E42] uppercase">
                  {program.methods.length} phương thức
                </span>
              </div>

              <div className="mt-4 space-y-3">
                {program.methods.map((m) => (
                  <div
                    key={m.name}
                    className="rounded-2xl border-2 border-[#041E42] bg-[#F8FBFF] p-4 shadow-[3px_3px_0_#041E42]"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3 className="font-extrabold text-[#041E42]">{m.name}</h3>
                      <span className="rounded-full border-[1.5px] border-[#041E42] bg-[#FFF000] px-3 py-0.5 font-display text-xs font-black tracking-wider text-[#041E42] uppercase">
                        {m.tag}
                      </span>
                    </div>
                    <p className="mt-2 text-sm font-medium text-[#354B6B]">{m.desc}</p>
                    <p className="mt-2 border-t border-[#041E42]/12 pt-2 text-sm font-semibold text-[#354B6B]">
                      {m.key && (m.key === "thpt" || m.key === "hocba") ? (
                        <MethodRequirement program={program} methodKey={m.key} />
                      ) : (
                        <>
                          Yêu cầu: <strong className="font-extrabold text-[#041E42]">{m.requirement}</strong>
                        </>
                      )}
                    </p>
                  </div>
                ))}
              </div>
            </section>

            {/* HỌC PHÍ */}
            <section
              id="hoc-phi"
              className="scroll-mt-36 rounded-[26px] border-2 border-[#041E42] bg-white p-6 shadow-[5px_5px_0_#041E42] sm:p-7"
            >
              <div className="flex items-center gap-3">
                <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-xl border-2 border-[#041E42] bg-[#FFF000] text-[#041E42] shadow-[2px_2px_0_#041E42]">
                  <LuCoins className="size-5" aria-hidden />
                </span>
                <h2 className="font-display text-2xl font-black text-[#041E42] uppercase">Học phí tham khảo</h2>
              </div>

              <div className="mt-5 grid gap-4 sm:grid-cols-2">
                <div className="rounded-2xl border-2 border-[#041E42] bg-[#E8F4FF] p-4 shadow-[3px_3px_0_#041E42]">
                  <span className="font-display text-xs font-black tracking-wider text-[#041E42] uppercase">
                    Học phí trung bình / năm
                  </span>
                  <strong className="mt-1 block font-display text-3xl font-black text-[#041E42] tabular-nums">
                    {formatTuition(program.tuitionAvg)}
                  </strong>
                </div>

                <div className="rounded-2xl border-2 border-[#041E42] bg-[#F8FBFF] p-4 shadow-[3px_3px_0_#041E42]">
                  <span className="font-display text-xs font-black tracking-wider text-[#354B6B] uppercase">
                    Tổng dự kiến toàn khoá · {program.durationYears} năm
                  </span>
                  <strong className="mt-1 block font-display text-3xl font-black text-[#041E42] tabular-nums">
                    {tuitionKnown
                      ? `${Math.round(program.tuitionAvg * program.durationYears * 100) / 100} triệu`
                      : "Chưa công bố"}
                  </strong>
                </div>
              </div>

              {tuitionKnown ? (
                <p className="mt-3 text-xs font-semibold text-[#354B6B]">
                  Đây là phép nhân từ mức học phí đang lưu, chưa bao gồm điều chỉnh theo lộ trình và các khoản sinh hoạt.
                </p>
              ) : (
                <p className="mt-3 rounded-xl border-2 border-[#041E42] bg-[#F3F8FF] p-3.5 text-sm font-semibold text-[#354B6B]">
                  Trovio chưa có dữ liệu học phí cho chương trình này; giá trị trống không được hiểu là miễn học phí.
                </p>
              )}

              <FinanceBlock school={school} />
            </section>
          </div>

          {/* CỘT PHẢI: HÀNH ĐỘNG & NGUỒN MINH BẠCH */}
          <aside className="contents lg:order-2 lg:block lg:space-y-5 lg:sticky lg:top-24 lg:self-start" aria-label="Hành động">
            <div className="order-1 space-y-3 rounded-[24px] border-2 border-[#041E42] bg-white p-5 shadow-[5px_5px_0_#041E42]">
              <p className="font-display text-xl font-black text-[#041E42] uppercase">Hành động của bạn</p>
              <CompareButton id={program.id} full />
              <Link
                href={`/truong/${school.slug}`}
                className="inline-flex min-h-11 w-full items-center justify-center rounded-full border-2 border-[#041E42] bg-white px-4 py-2 font-display text-sm font-black tracking-wider text-[#041E42] uppercase shadow-[3px_3px_0_#041E42] transition-all hover:-translate-y-0.5 hover:bg-[#E8F4FF]"
              >
                Xem hồ sơ trường {school.shortName}
              </Link>
            </div>

            <div className="order-3 rounded-[24px] border-2 border-[#041E42] bg-white p-5 shadow-[5px_5px_0_#041E42]">
              <p className="flex items-center gap-2 font-display text-lg font-black text-[#041E42] uppercase">
                <LuFileText className="size-4.5 text-[#28A0FA]" aria-hidden /> Nguồn dữ liệu &amp; minh bạch
              </p>
              <p className="mt-1 text-xs font-semibold text-[#354B6B]">
                Kiểm tra lần cuối: {formatMonthVi(program.updatedAt)}
              </p>
              {verified.active ? (
                <p className="mt-2.5 flex items-start gap-1.5 rounded-xl border border-emerald-700/30 bg-emerald-50 p-2.5 text-xs font-bold text-emerald-800">
                  <LuBadgeCheck className="mt-0.5 size-4 shrink-0" aria-hidden /> Trường đã xác nhận ngày {verified.dateLabel}
                  {program.schoolVerifiedNote ? ` · ${program.schoolVerifiedNote}` : ""}
                </p>
              ) : (
                <p className="mt-2 text-xs font-semibold text-[#354B6B]">
                  {verified.expired
                    ? `Xác nhận của trường đã quá 12 tháng (${verified.dateLabel}).`
                    : "Dữ liệu đối chiếu từ đề án công bố của trường."}
                </p>
              )}

              <div className="mt-4 grid gap-2.5 border-t border-[#041E42]/12 pt-3">
                {(["cutoff", "tuition", "quota", "combos"] as VerifyField[]).map((field) => (
                  <div key={field} className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-xs font-bold">
                    <span className="text-[#354B6B]">
                      {field === "cutoff" ? "Điểm chuẩn" : field === "tuition" ? "Học phí" : field === "quota" ? "Chỉ tiêu" : "Tổ hợp"}
                    </span>
                    <DataStatusBadge evidence={evidence[field]} compact showSource />
                  </div>
                ))}
              </div>

              <div className="mt-4 flex flex-col gap-2 border-t border-[#041E42]/12 pt-3 text-xs font-extrabold">
                {sourceUrl ? (
                  <a href={sourceUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-[#1582E6] hover:underline">
                    Mở nguồn dữ liệu ({new URL(sourceUrl).hostname}) <LuArrowUpRight className="size-3.5" />
                  </a>
                ) : null}
                {school.website ? (
                  <a href={school.website} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-[#1582E6] hover:underline">
                    Website của trường <LuArrowUpRight className="size-3.5" />
                  </a>
                ) : null}
              </div>
            </div>
          </aside>
        </div>

        {/* CHƯƠNG TRÌNH TƯƠNG TỰ */}
        {similar.length > 0 && (
          <section className="mt-14">
            <div className="flex items-center gap-2.5">
              <span className="inline-flex size-9 items-center justify-center rounded-xl border-2 border-[#041E42] bg-[#FFF000] text-[#041E42] shadow-[2px_2px_0_#041E42]">
                <LuTrendingUp className="size-4.5" aria-hidden />
              </span>
              <h2 className="font-display text-3xl font-black text-[#041E42] uppercase">
                Chương trình tương tự tại các trường khác
              </h2>
            </div>

            <div className="mt-5 grid gap-4 md:grid-cols-3">
              {similar.map((v) => (
                <Link
                  key={v.program.id}
                  href={`/chuong-trinh/${v.program.slug}`}
                  className="group flex flex-col justify-between rounded-[22px] border-2 border-[#041E42] bg-white p-5 shadow-[4px_4px_0_#041E42] transition-all hover:-translate-y-1 hover:shadow-[5px_5px_0_#041E42]"
                >
                  <div className="flex items-start gap-3">
                    <div className="flex size-12 shrink-0 items-center justify-center rounded-xl border-2 border-[#041E42] bg-white p-1 shadow-[2px_2px_0_#041E42]">
                      <SchoolLogo school={v.school} size="md" />
                    </div>
                    <div className="min-w-0">
                      <p className="font-extrabold text-[#041E42] group-hover:text-[#1582E6]">{v.program.name}</p>
                      <p className="mt-0.5 truncate text-xs font-bold text-[#354B6B]">{v.school.name}</p>
                    </div>
                  </div>
                  <div className="mt-4 flex items-end justify-between border-t border-[#041E42]/12 pt-3 text-xs">
                    <span>
                      <span className="block font-semibold text-[#354B6B]">Điểm chuẩn {v.program.cutoffs[0]?.year ?? ""}</span>
                      <strong className="mt-0.5 inline-block rounded-md border border-[#041E42] bg-[#FFF000] px-2 py-0.5 font-display text-sm font-black text-[#041E42]">
                        {v.latestCutoff != null ? formatScore(v.latestCutoff) : "Chưa công bố"}
                      </strong>
                    </span>
                    <span className="text-right">
                      <span className="block font-semibold text-[#354B6B]">Học phí TB</span>
                      <strong className="mt-0.5 block font-extrabold text-[#041E42]">{formatTuition(v.program.tuitionAvg)}</strong>
                    </span>
                  </div>
                </Link>
              ))}
            </div>
          </section>
        )}
      </div>
    </div>
  );
}

/** Điểm chuẩn hiện hành của phương thức THPT / học bạ. */
function MethodRequirement({ program, methodKey }: { program: Pick<Program, "cutoffs" | "altCutoffs">; methodKey: AdmissionMethodKey }) {
  const cut = cutoffFor(program, methodKey);
  if (!cut) return <>Chưa có điểm chuẩn</>;
  return (
    <>
      Điểm chuẩn {cut.year}:{" "}
      <strong className="rounded-md border border-[#041E42] bg-[#FFF000] px-2 py-0.5 font-display text-sm font-black text-[#041E42]">
        {formatMethodScore(cut.score, methodKey)} điểm
      </strong>
    </>
  );
}
