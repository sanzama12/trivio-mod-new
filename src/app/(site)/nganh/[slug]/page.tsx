import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { LuCoins, LuGraduationCap, LuLayers, LuTrendingUp } from "react-icons/lu";
import { UsageBeacon } from "@/components/layout/usage-beacon";
import { catalogService, interestService, programService } from "@/services";
import { formatScore, formatTuition, hasTuitionData } from "@/lib/format";
import { buttonClass } from "@/components/ui/button";
import { Breadcrumb } from "@/components/ui/misc";
import { SaveButton } from "@/components/program/program-actions";
import { MajorCompareBar, MajorCompareDetailButton } from "@/components/catalog/major-compare-actions";
import { SchoolLogo } from "@/components/school/school-logo";
import { GroupIcon } from "@/components/ui/group-icon";

const groupImages: Record<string, string> = {
  "cntt": "https://images.unsplash.com/photo-1518770660439-4636190af475?auto=format&fit=crop&w=2000&q=70",
  "kinh-te": "https://images.unsplash.com/photo-1611974789855-9c2a0a7236a3?auto=format&fit=crop&w=2000&q=70",
  "y-duoc": "https://images.unsplash.com/photo-1576091160399-112ba8d25d1d?auto=format&fit=crop&w=2000&q=70",
  "ky-thuat": "https://images.unsplash.com/photo-1581091226825-a6a2a5aee158?auto=format&fit=crop&w=2000&q=70",
  "xa-hoi": "https://images.unsplash.com/photo-1524995997946-a1c2e315a42f?auto=format&fit=crop&w=2000&q=70",
  "nghe-thuat": "https://images.unsplash.com/photo-1513364776144-60967b0f800f?auto=format&fit=crop&w=2000&q=70",
  "giao-duc": "https://images.unsplash.com/photo-1503676260728-1c00da094a0b?auto=format&fit=crop&w=2000&q=70",
  "nong-lam": "https://images.unsplash.com/photo-1500382017468-9049fed747ef?auto=format&fit=crop&w=2000&q=70",
};
const fallbackImg = "https://images.unsplash.com/photo-1523050854058-8df90110c9f1?auto=format&fit=crop&w=2000&q=70";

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
  const schoolCount = new Set(programs.map(({ school }) => school.id)).size;
  const methods = [...new Set(programs.flatMap(({ program }) => (program.methods ?? []).map((m) => m.name)))];
  const tuitions = programs.map(({ program }) => program).filter((p) => hasTuitionData(p.tuitionMin, p.tuitionMax));
  const tuitionMin = tuitions.length ? Math.min(...tuitions.map((p) => p.tuitionMin)) : 0;
  const tuitionMax = tuitions.length ? Math.max(...tuitions.map((p) => p.tuitionMax)) : 0;

  return (
    <>
      <UsageBeacon kind="major_view" id={major.id} />
      {/* Banner tràn màn hình */}
      <section className="relative isolate overflow-hidden bg-primary-900">
        <Image
          src={groupImages[major.groupId] ?? fallbackImg}
          alt=""
          fill
          priority
          className="object-cover opacity-70"
        />
        <span aria-hidden className="absolute inset-0 bg-gradient-to-r from-primary-900/85 via-primary-900/40 to-transparent" />
        <div className="container-page relative py-14 sm:py-20">
          <div className="max-w-2xl">
            <Breadcrumb inverse items={[{ label: "Trang chủ", href: "/" }, { label: "Khám phá ngành", href: "/nganh" }, { label: group.name, href: `/nganh?group=${group.id}` }, { label: major.name }]} />
            <div className="mt-6 flex items-center gap-2.5">
              <GroupIcon group={group} className="size-10 rounded-lg bg-white/95" />
              <p className="inline-flex bg-accent-500 px-3 py-1 text-sm font-semibold text-slate-900">
                {group.name}{major.code ? ` · Mã ngành ${major.code}` : ""}
              </p>
            </div>
            <h1 className="mt-5 leading-[1.02] text-white text-3xl md:text-4xl font-bold tracking-tight">
              Ngành {major.name}
            </h1>
            <p className="mt-4 max-w-prose text-base leading-relaxed text-slate-200">
              {major.description || "Mô tả ngành đang được biên soạn"}
            </p>
            <div className="mt-4 flex flex-wrap items-center gap-2.5">
              <p className="inline-flex rounded-xl bg-white px-3.5 py-1.5 text-sm font-semibold text-slate-900">
                {programs.length} chương trình đào tạo
              </p>
              <MajorCompareDetailButton majorId={major.id} majorName={major.name} />
            </div>
          </div>
        </div>
      </section>


      <section className="container-page py-8">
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
        {(combos.length > 0 || scores.length > 0 || methods.length > 0 || tuitions.length > 0) && (
          <section
            aria-labelledby="major-admission-heading"
            className="mb-10 overflow-hidden rounded-[24px] border-2 border-[#57D061] bg-white shadow-[0_6px_0_rgba(7,58,59,0.08)]"
          >
            <div className="flex flex-wrap items-center justify-between gap-3 bg-gradient-to-r from-[#073A3B] to-[#0F4F50] px-6 py-4 text-white">
              <div className="flex items-center gap-3">
                <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-[#96D962] text-[#073A3B]">
                  <LuGraduationCap className="size-6" aria-hidden />
                </span>
                <div>
                  <h2 id="major-admission-heading" className="text-xl font-black tracking-tight sm:text-2xl">
                    Thông tin xét tuyển trọng tâm
                  </h2>
                  <p className="text-xs text-[#D3EBE6] sm:text-sm">
                    Tổng hợp từ {programs.length} chương trình tại {schoolCount} trường đào tạo ngành {major.name}
                  </p>
                </div>
              </div>
              <Link
                href={`/chuong-trinh?majors=${encodeURIComponent(major.id)}`}
                className="inline-flex items-center gap-2 rounded-xl bg-[#57D061] px-4 py-2 text-xs font-extrabold text-[#073A3B] shadow-[0_2px_0_#41A336] transition hover:bg-[#96D962] sm:text-sm"
              >
                <LuLayers className="size-4" aria-hidden /> Xem chương trình đào tạo
              </Link>
            </div>

            <div className="grid gap-4 p-5 sm:p-6 md:grid-cols-2 lg:grid-cols-3">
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
                  <LuCoins className="size-4 text-[#FF6531]" aria-hidden /> Học phí &amp; Phương thức
                </div>
                <p className="mt-2.5 text-xl font-black text-[#073A3B] sm:text-2xl">
                  {tuitions.length > 0 ? formatTuition(tuitionMin, tuitionMax) : "Chưa công bố chung"}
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
                  Học phí: <strong className="text-[#073A3B]">{formatTuition(program.tuitionMin, program.tuitionMax)}</strong>
                </span>
              </div>
              <div className="flex w-full flex-col gap-2 sm:flex-row sm:items-center md:w-auto">
                <SaveButton id={program.id} />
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
