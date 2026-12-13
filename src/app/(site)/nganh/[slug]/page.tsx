import { getUiVersion } from "@/lib/ui-version.server";
import ClassicPageView from "@/classic/app/(site)/nganh/[slug]/page";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  LuArrowRight,
  LuBookOpen,
  LuBriefcase,
  LuCoins,
  LuGraduationCap,
  LuLayers,
  LuSparkles,
  LuTrendingUp,
} from "@/components/ui/icons";
import { UsageBeacon } from "@/components/layout/usage-beacon";
import { catalogService, interestService, programService } from "@/services";
import { computeAverageTuition, formatScore, formatTuition } from "@/lib/format";
import { resolveMajorCoverImage } from "@/lib/major-cover-images";
import { Breadcrumb } from "@/components/ui/misc";
import { MajorCompareBar, MajorCompareDetailButton } from "@/components/catalog/major-compare-actions";
import { SchoolLogo } from "@/components/school/school-logo";

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const data = await catalogService.getMajorBySlug((await params).slug);
  return { title: data ? `Ngành ${data.major.name}` : "Không tìm thấy ngành" };
}

export default async function MajorPage(props: Props) {
  if ((await getUiVersion()) === "classic") return <ClassicPageView {...props} />;
  const { params } = props;
  const data = await catalogService.getMajorBySlug((await params).slug);
  if (!data) notFound();
  const { major, group } = data;
  const [programs, extra, allMajors] = await Promise.all([
    programService.listByMajor(major.id),
    interestService.forMajor(major.id),
    catalogService.getMajors(),
  ]);
  const { career, interests } = extra;
  const combos = [...new Set(programs.flatMap(({ program }) => program.combos))].sort();
  const scores = programs
    .flatMap(({ program }) => program.cutoffs.filter((c) => !c.estimated && c.score > 0).map((cutoff) => cutoff.score))
    .filter(Number.isFinite);
  const methods = [...new Set(programs.flatMap(({ program }) => (program.methods ?? []).map((m) => m.name)))];
  const avgTuition = computeAverageTuition(programs.map(({ program }) => program));
  const cover = resolveMajorCoverImage({ name: major.name, code: major.code, groupId: major.groupId });

  return (
    <div className="min-h-screen bg-[#F3F8FF] pb-20 text-[#041E42]">
      <UsageBeacon kind="major_view" id={major.id} />

      {/* BANNER THU GỌN CABIN + KHUNG ẢNH ĐÚNG NGHÀNH NGHỀ */}
      <section className="relative isolate z-10 -mt-16 overflow-hidden border-b-[2.5px] border-[#041E42] bg-[#6AB7EC] pt-16 text-white md:-mt-20 md:pt-20">
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 hidden overflow-hidden md:block">
          <svg
            viewBox="0 0 1440 300"
            preserveAspectRatio="none"
            className="absolute inset-0 h-full w-full"
          >
            <path
              d="M 1220 0 L 1440 0 L 1440 220 C 1300 215 1170 250 1020 300 L 890 300 Z"
              fill="#FFFFFF"
            />
          </svg>
        </div>

        <div className="container-page relative z-10 pt-3 pb-6 sm:pt-4 sm:pb-7">
          <div className="[&_a]:font-semibold [&_a]:text-white/90 [&_a:hover]:text-[#FCEB92] [&_span[aria-current='page']]:font-extrabold [&_span[aria-current='page']]:text-[#FCEB92] [&_svg]:text-white/70">
            <Breadcrumb
              inverse
              items={[
                { label: "Trang chủ", href: "/" },
                { label: "Khám phá ngành", href: "/nganh" },
                { label: group.name, href: `/nganh?group=${group.id}` },
                { label: major.name },
              ]}
            />
          </div>

          <div className="mt-3 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between sm:gap-6">
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full border-[1.5px] border-[#041E42] bg-[#FCEB92] px-3 py-0.5 font-display text-[11px] font-black tracking-[0.1em] text-[#041E42] uppercase shadow-[2px_2px_0_#041E42]">
                  <LuBookOpen className="size-3" aria-hidden />
                  {group.name}
                </span>
                {major.code ? (
                  <span className="inline-flex items-center rounded-full border-[1.5px] border-[#041E42] bg-white px-2.5 py-0.5 font-mono text-[11px] font-black tracking-wide text-[#041E42] shadow-[2px_2px_0_#041E42]">
                    Mã ngành: {major.code}
                  </span>
                ) : null}
              </div>

              <h1 className="mt-2.5 font-display text-2xl leading-[1.16] font-black tracking-[-0.02em] text-white uppercase [text-shadow:2px_2px_0_#041E42] sm:text-3xl lg:text-[34px]">
                <span className="text-[#FCEB92]">Ngành</span> {major.name}
              </h1>

              <p className="mt-2 line-clamp-2 max-w-2xl text-xs font-medium leading-relaxed text-white/95 sm:text-sm">
                {major.description || "Tổng hợp điểm chuẩn, học phí trung bình, tổ hợp môn xét tuyển và các trường đại học đào tạo ngành này trên toàn quốc."}
              </p>

              <div className="mt-4 flex flex-wrap items-center gap-2.5">
                <span className="inline-flex min-h-9 items-center gap-1.5 rounded-full border-2 border-[#041E42] bg-white px-3.5 py-1 font-display text-xs font-black tracking-wider text-[#041E42] uppercase shadow-[2px_2px_0_#041E42]">
                  <LuGraduationCap className="size-3.5 text-[#6AB7EC]" aria-hidden />
                  {programs.length} chương trình đào tạo
                </span>
                <MajorCompareDetailButton
                  majorId={major.id}
                  majorName={major.name}
                  className="min-h-9 px-3.5 py-1 text-xs shadow-[2px_2px_0_#041E42] sm:text-xs"
                />
                {programs.length >= 2 && (
                  <Link
                    href={`/so-sanh?tab=chuong-trinh&major=${encodeURIComponent(major.slug)}`}
                    className="inline-flex min-h-9 items-center gap-1.5 rounded-full border-2 border-[#041E42] bg-[#FCEB92] px-3.5 py-1 font-display text-xs font-black tracking-wider text-[#041E42] uppercase shadow-[2px_2px_0_#041E42] transition hover:-translate-y-0.5 hover:bg-[#FEF3AD]"
                  >
                    <span>So sánh ngành này giữa các trường</span>
                    <LuArrowRight className="size-3.5" aria-hidden />
                  </Link>
                )}
              </div>
            </div>

            {/* Khung ảnh chuyên ngành sắc nét phong cách Cabin */}
            <figure className="relative aspect-[16/10] w-full shrink-0 overflow-hidden rounded-2xl border-2 border-[#041E42] bg-white p-1 shadow-[4px_4px_0_#041E42] sm:w-[240px] md:w-[280px] lg:w-[310px]">
              <div className="relative h-full w-full overflow-hidden rounded-[10px]">
                <Image
                  src={cover.url}
                  alt={cover.alt}
                  fill
                  priority
                  sizes="(max-width: 640px) 100vw, 310px"
                  className="object-cover"
                />
                <figcaption className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#041E42]/85 via-[#041E42]/40 to-transparent px-2.5 pt-5 pb-1.5 text-[11px] font-bold text-white">
                  {cover.caption}
                </figcaption>
              </div>
            </figure>
          </div>
        </div>
      </section>

      <section className="container-page pt-6 sm:pt-7">
        {/* 3 THẺ THỐNG KÊ TRỌNG TÂM CHUẨN POSTER ALTAVAL */}
        {(combos.length > 0 || scores.length > 0 || methods.length > 0 || avgTuition != null) && (
          <section
            aria-label="Thông tin xét tuyển trọng tâm"
            className="mb-10 grid gap-5 md:grid-cols-2 lg:grid-cols-3"
          >
            {/* Khối 1: Khoảng điểm chuẩn THPT */}
            <div className="relative overflow-hidden rounded-[24px] border-2 border-[#041E42] bg-white p-6 shadow-[4px_4px_0_#041E42]">
              <span aria-hidden className="absolute inset-x-0 top-0 h-2 border-b border-[#041E42]/20 bg-[#6AB7EC]" />
              <div className="flex items-center gap-2.5 pt-1">
                <span className="font-display text-xs font-black tracking-wider text-[#041E42] uppercase">
                  Khoảng điểm chuẩn THPT
                </span>
              </div>
              {scores.length > 0 ? (
                <p className="mt-3.5 font-display text-4xl font-black tracking-tight text-[#041E42] tabular-nums sm:text-[42px]">
                  {Math.min(...scores) === Math.max(...scores)
                    ? formatScore(Math.min(...scores))
                    : `${formatScore(Math.min(...scores))} – ${formatScore(Math.max(...scores))}`}
                </p>
              ) : (
                <p className="mt-3.5 font-display text-2xl font-black text-[#354B6B] uppercase">Đang cập nhật</p>
              )}
              <p className="mt-2 text-xs font-semibold leading-relaxed text-[#354B6B]">
                Khoảng điểm chuẩn chính thức các trường đang xét tuyển ngành này (thang 30).
              </p>
            </div>

            {/* Khối 2: Tổ hợp xét tuyển */}
            <div className="relative overflow-hidden rounded-[24px] border-2 border-[#041E42] bg-white p-6 shadow-[4px_4px_0_#041E42]">
              <span aria-hidden className="absolute inset-x-0 top-0 h-2 border-b border-[#041E42]/20 bg-[#FCEB92]" />
              <div className="flex items-center gap-2.5 pt-1">
                <span className="font-display text-xs font-black tracking-wider text-[#041E42] uppercase">
                  Tổ hợp xét tuyển ({combos.length})
                </span>
              </div>
              {combos.length > 0 ? (
                <div className="mt-3.5 flex flex-wrap gap-2">
                  {combos.map((c) => (
                    <span
                      key={c}
                      className="inline-flex items-center rounded-xl border-2 border-[#041E42] bg-[#F3F8FF] px-3 py-1 font-mono text-sm font-black text-[#041E42] shadow-[2px_2px_0_#041E42]"
                    >
                      {c}
                    </span>
                  ))}
                </div>
              ) : (
                <p className="mt-3.5 text-sm font-bold text-[#354B6B]">Theo phương thức riêng của trường</p>
              )}
            </div>

            {/* Khối 3: Học phí trung bình & Phương thức */}
            <div className="relative overflow-hidden rounded-[24px] border-2 border-[#041E42] bg-white p-6 shadow-[4px_4px_0_#041E42] md:col-span-2 lg:col-span-1">
              <span aria-hidden className="absolute inset-x-0 top-0 h-2 border-b border-[#041E42]/20 bg-[#041E42]" />
              <div className="flex items-center gap-2.5 pt-1">
                <span className="font-display text-xs font-black tracking-wider text-[#041E42] uppercase">
                  Học phí TB &amp; Phương thức
                </span>
              </div>
              <p className="mt-3.5 font-display text-3xl font-black text-[#041E42] sm:text-4xl">
                {avgTuition != null ? formatTuition(avgTuition) : "Chưa công bố chung"}
              </p>
              {methods.length > 0 && (
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {methods.slice(0, 4).map((m) => (
                    <span
                      key={m}
                      className="inline-flex items-center rounded-lg border-[1.5px] border-[#041E42] bg-[#E8F4FF] px-2.5 py-0.5 text-xs font-extrabold text-[#041E42]"
                    >
                      {m}
                    </span>
                  ))}
                  {methods.length > 4 && (
                    <span className="inline-flex items-center rounded-lg border-[1.5px] border-[#041E42] bg-[#FCEB92] px-2.5 py-0.5 text-xs font-black text-[#041E42]">
                      +{methods.length - 4} phương thức
                    </span>
                  )}
                </div>
              )}
            </div>
          </section>
        )}

        {/* KIẾN THỨC ĐÀO TẠO · ĐỊNH HƯỚNG NGHỀ NGHIỆP · SỞ THÍCH PHÙ HỢP */}
        {(career && (career.knowledge || career.careerOrientation || career.careers.length > 0)) || interests.length > 0 ? (
          <div className="mb-10 grid gap-5 md:grid-cols-2" aria-label="Thông tin đào tạo và nghề nghiệp">
            {career?.knowledge ? (
              <div className="rounded-[24px] border-2 border-[#041E42] bg-white p-6 shadow-[4px_4px_0_#041E42]">
                <div className="flex items-center gap-2.5">
                  <h2 className="font-display text-xl font-black text-[#041E42] uppercase">Kiến thức đào tạo</h2>
                </div>
                <p className="mt-3.5 text-sm font-medium leading-relaxed whitespace-pre-line text-[#354B6B]">
                  {career.knowledge}
                </p>
              </div>
            ) : null}

            {career && (career.careerOrientation || career.careers.length > 0) ? (
              <div className="rounded-[24px] border-2 border-[#041E42] bg-white p-6 shadow-[4px_4px_0_#041E42]">
                <div className="flex items-center gap-2.5">
                  <h2 className="font-display text-xl font-black text-[#041E42] uppercase">Định hướng nghề nghiệp</h2>
                </div>
                {career.careerOrientation ? (
                  <p className="mt-3.5 text-sm font-medium leading-relaxed whitespace-pre-line text-[#354B6B]">
                    {career.careerOrientation}
                  </p>
                ) : null}
                {career.careers.length > 0 ? (
                  <ul className="mt-4 flex flex-wrap gap-2" aria-label="Vị trí nghề nghiệp tiêu biểu">
                    {career.careers.map((c) => (
                      <li
                        key={c}
                        className="rounded-full border-[1.5px] border-[#041E42] bg-[#E8F4FF] px-3 py-1 text-xs font-extrabold text-[#041E42] shadow-[2px_2px_0_#041E42]"
                      >
                        {c}
                      </li>
                    ))}
                  </ul>
                ) : null}
              </div>
            ) : null}

            {interests.length > 0 ? (
              <div className="rounded-[24px] border-2 border-[#041E42] bg-white p-6 shadow-[4px_4px_0_#041E42] md:col-span-2">
                <div className="flex items-center gap-2.5">
                  <h2 className="font-display text-xl font-black text-[#041E42] uppercase">Phù hợp với bạn nếu thích</h2>
                </div>
                <ul className="mt-3.5 flex flex-wrap gap-2">
                  {interests.map((i) => (
                    <li
                      key={i.id}
                      className="rounded-full border-[1.5px] border-[#041E42] bg-[#FCEB92] px-3.5 py-1 text-xs font-black text-[#041E42] shadow-[2px_2px_0_#041E42]"
                    >
                      {i.name}
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
          </div>
        ) : null}

        {/* DANH SÁCH CÁC TRƯỜNG ĐÀO TẠO NGÀNH NÀY */}
        <div className="flex flex-wrap items-end justify-between gap-3 border-b-2 border-[#041E42]/15 pb-4">
          <div>
            <span className="inline-flex rounded-full border-[1.5px] border-[#041E42] bg-[#FCEB92] px-3 py-0.5 font-display text-xs font-black tracking-wider text-[#041E42] uppercase shadow-[2px_2px_0_#041E42]">
              Danh sách đào tạo
            </span>
            <h2 className="mt-2.5 font-display text-3xl leading-[1.1] font-black tracking-tight text-[#041E42] uppercase sm:text-4xl">
              Các trường đào tạo ngành {major.name}
            </h2>
          </div>
          <span className="rounded-full border-2 border-[#041E42] bg-white px-4 py-1.5 text-xs font-extrabold text-[#041E42] shadow-[2px_2px_0_#041E42] sm:text-sm">
            Tìm thấy <strong className="font-black text-[#4898D6]">{programs.length}</strong> chương trình
          </span>
        </div>

        <div className="mt-6 space-y-3.5">
          {programs.map(({ program, school }) => {
            const latestOfficial = [...(program.cutoffs || [])]
              .filter((c) => !c.estimated && c.score > 0)
              .sort((a, b) => b.year - a.year)[0];

            return (
              <article
                key={program.id}
                className="flex flex-col gap-4 rounded-[22px] border-2 border-[#041E42] bg-white p-4 shadow-[4px_4px_0_#041E42] transition-all hover:-translate-y-0.5 hover:shadow-[5px_5px_0_#041E42] sm:p-5 md:flex-row md:items-center"
              >
                <div className="flex items-center gap-3.5 md:min-w-0 md:flex-1">
                  <div className="flex size-13 shrink-0 items-center justify-center rounded-2xl border-2 border-[#041E42] bg-white p-1 shadow-[2px_2px_0_#041E42]">
                    <SchoolLogo school={school} size="md" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <Link
                      href={`/truong/${school.slug}`}
                      className="text-base font-extrabold break-words text-[#041E42] hover:text-[#4898D6] hover:underline"
                    >
                      {school.name}
                    </Link>
                    <p className="mt-0.5 text-sm font-semibold break-words text-[#354B6B]">
                      <Link href={`/chuong-trinh/${program.slug}`} className="font-bold text-[#041E42] hover:text-[#4898D6] hover:underline">
                        {program.name}
                      </Link>
                      {school.city ? ` · ${school.city}` : ""}
                    </p>
                  </div>
                </div>

                <div className="flex min-w-0 flex-wrap items-center gap-3 text-xs sm:text-sm">
                  <span className="inline-flex items-center gap-1.5 rounded-xl border-[1.5px] border-[#041E42] bg-[#F3F8FF] px-3 py-1.5 font-bold text-[#041E42]">
                    <span>Điểm chuẩn {latestOfficial?.year ? `${latestOfficial.year}:` : ":"}</span>
                    <strong className="rounded-md border border-[#041E42] bg-[#FCEB92] px-2 py-0.5 font-display text-sm font-black text-[#041E42] tabular-nums">
                      {latestOfficial ? formatScore(latestOfficial.score) : "Chưa công bố"}
                    </strong>
                  </span>
                  <span className="inline-flex items-center gap-1.5 rounded-xl border-[1.5px] border-[#041E42] bg-white px-3 py-1.5 font-semibold text-[#354B6B]">
                    <span>Học phí TB:</span>
                    <strong className="font-extrabold text-[#041E42] tabular-nums">
                      {formatTuition(program.tuitionAvg)}
                    </strong>
                  </span>
                </div>

                <div className="flex w-full flex-col gap-2 sm:flex-row sm:items-center md:w-auto">
                  <Link
                    href={`/truong/${school.slug}`}
                    className="inline-flex min-h-10 items-center justify-center rounded-full border-2 border-[#041E42] bg-white px-4 py-2 font-display text-xs font-black tracking-wider whitespace-nowrap text-[#041E42] uppercase shadow-[2.5px_2.5px_0_#041E42] transition-all hover:-translate-y-0.5 hover:bg-[#E8F4FF]"
                  >
                    Chi tiết trường
                  </Link>
                  <Link
                    href={`/chuong-trinh/${program.slug}`}
                    className="inline-flex min-h-10 items-center justify-center gap-1.5 rounded-full border-2 border-[#041E42] bg-[#FCEB92] px-4 py-2 font-display text-xs font-black tracking-wider whitespace-nowrap text-[#041E42] uppercase shadow-[2.5px_2.5px_0_#041E42] transition-all hover:-translate-y-0.5 hover:bg-[#6AB7EC] hover:text-white"
                  >
                    <span>Xem chương trình</span>
                    <LuArrowRight className="size-3.5" aria-hidden />
                  </Link>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      <MajorCompareBar majors={allMajors} />
    </div>
  );
}
