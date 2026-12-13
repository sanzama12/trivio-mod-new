import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { LuCoins, LuLayers, LuTrendingUp } from "@/components/ui/icons";
import { UsageBeacon } from "@/components/layout/usage-beacon";
import { catalogService, interestService, programService } from "@/services";
import { computeAverageTuition, formatScore, formatTuition } from "@/lib/format";
import { resolveMajorCoverImage } from "@/lib/major-cover-images";
import { buttonClass } from "@/components/ui/button";
import { Breadcrumb } from "@/components/ui/misc";
import { MajorCompareBar, MajorCompareDetailButton } from "@/classic/components/catalog/major-compare-actions";
import { SchoolLogo } from "@/components/school/school-logo";

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const data = await catalogService.getMajorBySlug((await params).slug);
  return { title: data ? `Ngành ${data.major.name}` : "Không tìm thấy ngành" };
}

export default async function MajorPage({ params }: Props) {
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
  const scores = programs.flatMap(({ program }) => program.cutoffs.map((cutoff) => cutoff.score)).filter(Number.isFinite);
  const methods = [...new Set(programs.flatMap(({ program }) => (program.methods ?? []).map((m) => m.name)))];
  const avgTuition = computeAverageTuition(programs.map(({ program }) => program));
  const cover = resolveMajorCoverImage({ name: major.name, code: major.code, groupId: major.groupId });

  return (
    <>
      <UsageBeacon kind="major_view" id={major.id} />
      {/* Banner thu gọn 2 cột + ảnh nghề nghiệp chuẩn */}
      <section className="relative isolate overflow-hidden border-b border-[#0F4F50] bg-[#073A3B]">
        <Image
          src={cover.url}
          alt=""
          fill
          priority
          sizes="100vw"
          className="object-cover opacity-15 blur-[2px]"
        />
        <span aria-hidden className="absolute inset-0 bg-gradient-to-r from-[#073A3B]/95 via-[#073A3B]/88 to-[#0F4F50]/80" />
        <div className="container-page relative py-5 sm:py-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between sm:gap-6">
            <div className="min-w-0 flex-1">
              <Breadcrumb inverse items={[{ label: "Trang chủ", href: "/" }, { label: "Khám phá ngành", href: "/nganh" }, { label: group.name, href: `/nganh?group=${group.id}` }, { label: major.name }]} />
              <div className="mt-2.5 flex flex-wrap items-center gap-2">
                <span className="inline-flex rounded-md bg-[#96D962] px-2.5 py-0.5 text-xs font-extrabold text-[#073A3B]">
                  {group.name}
                </span>
                {major.code ? (
                  <span className="inline-flex rounded-md border border-white/25 bg-white/10 px-2 py-0.5 font-mono text-xs font-semibold text-white">
                    Mã ngành {major.code}
                  </span>
                ) : null}
              </div>
              <h1 className="mt-2 text-xl leading-snug font-extrabold tracking-tight text-white sm:text-2xl lg:text-[28px]">
                Ngành {major.name}
              </h1>
              <p className="mt-1.5 line-clamp-2 max-w-2xl text-xs leading-relaxed text-[#D8EFE8] sm:text-sm">
                {major.description || "Mô tả ngành đang được biên soạn"}
              </p>
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <span className="inline-flex rounded-lg bg-white px-3 py-1 text-xs font-bold text-[#073A3B] sm:text-sm">
                  {programs.length} chương trình đào tạo
                </span>
                <MajorCompareDetailButton
                  majorId={major.id}
                  majorName={major.name}
                  className="rounded-lg px-3 py-1 text-xs sm:text-sm"
                />
                {programs.length >= 2 && (
                  <Link
                    href={`/so-sanh?tab=chuong-trinh&major=${encodeURIComponent(major.slug)}`}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#57D061] px-3 py-1 text-xs font-bold text-[#073A3B] shadow-xs transition hover:bg-[#96D962] sm:text-sm"
                  >
                    <span>So sánh ngành này giữa các trường</span>
                  </Link>
                )}
              </div>
            </div>

            {/* Khung ảnh chuyên ngành sắc nét, đúng nghề nghiệp */}
            <figure className="relative aspect-[16/10] w-full shrink-0 overflow-hidden rounded-xl border border-white/25 bg-[#0F4F50] shadow-lg sm:w-[240px] md:w-[280px] lg:w-[310px]">
              <Image
                src={cover.url}
                alt={cover.alt}
                fill
                priority
                sizes="(max-width: 640px) 100vw, 310px"
                className="object-cover"
              />
              <figcaption className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-slate-950/80 via-slate-950/35 to-transparent px-3 pt-5 pb-2 text-[11px] font-semibold text-white">
                {cover.caption}
              </figcaption>
            </figure>
          </div>
        </div>
      </section>


      <section className="container-page py-6">
        {(career && (career.knowledge || career.careerOrientation || career.careers.length > 0)) || interests.length > 0 ? (
          <div className="mb-8 grid gap-4 md:grid-cols-2" aria-label="Thông tin đào tạo và nghề nghiệp">
            {career?.knowledge ? (
              <div className="rounded-2xl border border-slate-200 bg-white p-5">
                <h2 className="font-bold">Kiến thức đào tạo</h2>
                <p className="mt-2 text-sm leading-relaxed whitespace-pre-line text-slate-700">{career.knowledge}</p>
              </div>
            ) : null}
            {career && (career.careerOrientation || career.careers.length > 0) ? (
              <div className="rounded-2xl border border-slate-200 bg-white p-5">
                <h2 className="font-bold">Định hướng nghề nghiệp</h2>
                {career.careerOrientation ? <p className="mt-2 text-sm leading-relaxed whitespace-pre-line text-slate-700">{career.careerOrientation}</p> : null}
                {career.careers.length > 0 ? (
                  <ul className="mt-3 flex flex-wrap gap-2" aria-label="Vị trí nghề nghiệp tiêu biểu">
                    {career.careers.map((c) => <li key={c} className="rounded-full bg-primary-50 px-3 py-1 text-sm font-semibold text-primary-700">{c}</li>)}
                  </ul>
                ) : null}
              </div>
            ) : null}
            {interests.length > 0 ? (
              <div className="rounded-2xl border border-slate-200 bg-white p-5 md:col-span-2">
                <h2 className="font-bold">Phù hợp với bạn nếu thích</h2>
                <ul className="mt-3 flex flex-wrap gap-2">
                  {interests.map((i) => <li key={i.id} className="rounded-full bg-accent-50 px-3 py-1 text-sm font-semibold text-accent-800">{i.name}</li>)}
                </ul>
              </div>
            ) : null}
          </div>
        ) : null}
        {(combos.length > 0 || scores.length > 0 || methods.length > 0 || avgTuition != null) && (
          <section
            aria-label="Thông tin xét tuyển trọng tâm"
            className="mb-10 grid gap-4 md:grid-cols-2 lg:grid-cols-3"
          >
            {/* Khối 1: Khoảng điểm chuẩn THPT lớn rõ ràng */}
            <div className="rounded-2xl border-[1.5px] border-[#96D962] bg-[#F7FFF0] p-5">
              <div className="flex items-center gap-2 text-xs font-extrabold tracking-wider text-[#287E29] uppercase">
                <LuTrendingUp className="size-4" aria-hidden /> Khoảng điểm chuẩn THPT
              </div>
              {scores.length > 0 ? (
                <p className="mt-2.5 text-3xl font-black tracking-tight text-[#073A3B] tabular-nums sm:text-4xl">
                  {Math.min(...scores) === Math.max(...scores)
                    ? formatScore(Math.min(...scores))
                    : `${formatScore(Math.min(...scores))} – ${formatScore(Math.max(...scores))}`}
                </p>
              ) : (
                <p className="mt-2.5 text-lg font-bold text-[#4A6B6E]">Đang cập nhật</p>
              )}
              <p className="mt-2 text-sm leading-relaxed text-[#4A6B6E]">
                Khoảng điểm chuẩn các trường đang xét tuyển ngành này (thang 30).
              </p>
            </div>

            {/* Khối 2: Tổ hợp xét tuyển badge lớn dễ nhìn */}
            <div className="rounded-2xl border-[1.5px] border-[#CFDFE2] bg-[#F3F9FA] p-5">
              <div className="flex items-center gap-2 text-xs font-extrabold tracking-wider text-[#0F4F50] uppercase">
                <LuLayers className="size-4 text-[#41A336]" aria-hidden /> Tổ hợp xét tuyển ({combos.length})
              </div>
              {combos.length > 0 ? (
                <div className="mt-3 flex flex-wrap gap-2">
                  {combos.map((c) => (
                    <span
                      key={c}
                      className="inline-flex items-center rounded-xl border-2 border-[#0F4F50]/20 bg-white px-3.5 py-1.5 text-base font-black text-[#073A3B] shadow-2xs"
                    >
                      {c}
                    </span>
                  ))}
                </div>
              ) : (
                <p className="mt-3 text-base font-bold text-[#4A6B6E]">Theo phương thức riêng của trường</p>
              )}
            </div>

            {/* Khối 3: Học phí tham khảo & Phương thức */}
            <div className="rounded-2xl border-[1.5px] border-[#CFDFE2] bg-[#F3F9FA] p-5 md:col-span-2 lg:col-span-1">
              <div className="flex items-center gap-2 text-xs font-extrabold tracking-wider text-[#0F4F50] uppercase">
                <LuCoins className="size-4 text-[#FF6531]" aria-hidden /> Học phí trung bình &amp; Phương thức
              </div>
              <p className="mt-2.5 text-xl font-black text-[#073A3B] sm:text-2xl">
                {avgTuition != null ? formatTuition(avgTuition) : "Chưa công bố chung"}
              </p>
              {methods.length > 0 && (
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {methods.slice(0, 4).map((m) => (
                    <span
                      key={m}
                      className="inline-flex items-center rounded-lg border border-[#CFDFE2] bg-white px-2.5 py-1 text-xs font-bold text-[#0F4F50]"
                    >
                      {m}
                    </span>
                  ))}
                  {methods.length > 4 && (
                    <span className="inline-flex items-center rounded-lg bg-[#E8FFD4] px-2.5 py-1 text-xs font-bold text-[#287E29]">
                      +{methods.length - 4} phương thức
                    </span>
                  )}
                </div>
              )}
            </div>
          </section>
        )}
        <p className="text-xs font-bold tracking-wider text-[#287E29] uppercase">Danh sách đào tạo</p>
        <div className="mt-1 flex flex-wrap items-end justify-between gap-2">
          <h2 className="max-w-xl text-2xl font-extrabold tracking-tight text-[#073A3B]">Các trường đào tạo ngành {major.name}</h2>
          <span className="text-sm text-slate-600 break-words">
            Tìm thấy <strong className="text-slate-900">{programs.length}</strong> chương trình
          </span>
        </div>
        <div className="mt-6 space-y-3">
          {programs.map(({ program, school }) => (
            <article key={program.id} className="flex flex-col gap-4 rounded-2xl border-[1.5px] border-[#CFDFE2] bg-white p-4 shadow-xs transition hover:border-[#57D061] md:flex-row md:items-center">
              <SchoolLogo school={school} size="md" />
              <div className="min-w-0 flex-1">
                <Link href={`/truong/${school.slug}`} className="text-base font-extrabold break-words text-[#073A3B] hover:text-[#287E29] hover:underline">
                  {school.name}
                </Link>
                <p className="text-sm text-[#4A6B6E] break-words">
                  <Link href={`/chuong-trinh/${program.slug}`} className="hover:underline">
                    {program.name}
                  </Link> · {school.city}
                </p>
              </div>
              <div className="flex min-w-0 flex-wrap items-center gap-x-6 gap-y-1 text-sm">
                <span className="break-words">
                  Điểm chuẩn {program.cutoffs[0]?.year ? `${program.cutoffs[0].year}: ` : ""}{" "}
                  <strong className="rounded-lg bg-[#073A3B] px-2.5 py-1 font-extrabold text-[#96D962]">{program.cutoffs.length ? formatScore(program.cutoffs[0].score) : "Chưa có dữ liệu chính thức"}</strong>
                </span>
                <span className="break-words">
                  Học phí TB: <strong className="text-[#073A3B]">{formatTuition(program.tuitionAvg)}</strong>
                </span>
              </div>
              <div className="flex w-full flex-col gap-2 sm:flex-row sm:items-center md:w-auto">
                <Link href={`/truong/${school.slug}`} className={buttonClass({ variant: "outline", size: "sm" })}>
                  Xem chi tiết trường
                </Link>
                <Link href={`/chuong-trinh/${program.slug}`} className={buttonClass({ size: "sm" })}>
                  Xem chương trình
                </Link>
              </div>
            </article>
          ))}
        </div>
      </section>
      <MajorCompareBar majors={allMajors} />
    </>
  );
}
