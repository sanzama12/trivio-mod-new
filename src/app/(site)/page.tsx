import type { Metadata } from "next";
import Link from "next/link";
import { LuArrowRight, LuArrowUpRight, LuCheck } from "@/components/ui/icons";
import { catalogService } from "@/services";
import { buildHomeSeo, serializeJsonLd } from "@/lib/site-seo";
import { HeroSearch } from "@/components/home/hero-search";
import { JourneySteps } from "@/components/home/journey-steps";
import { GroupIcon } from "@/components/ui/group-icon";
import { SchoolMarquee } from "@/components/home/school-marquee";
import { FeaturedBenefits } from "@/components/home/featured-benefits";
import { MajorGroupMotif } from "@/components/home/major-group-motif";
import { MethodShowcase } from "@/components/home/method-showcase";
import { CommunityTestimonials } from "@/components/home/community-testimonials";
import { PersonalizedSuggestions } from "@/components/search/personalized-suggestions";
import { SchoolSeoArticle } from "@/components/school/school-seo-article";
import styles from "./landing.module.css";

export const metadata: Metadata = {
  title: {
    absolute: "Trovio — Tra cứu điểm chuẩn đại học, học phí & chọn ngành",
  },
  description:
    "Tra cứu điểm chuẩn đại học, học phí, mã ngành và tổ hợp xét tuyển toàn quốc. So sánh trường – ngành và làm trắc nghiệm Holland RIASEC miễn phí.",
  alternates: { canonical: "/" },
  openGraph: {
    title: "Trovio — Tra cứu điểm chuẩn đại học, học phí & chọn ngành",
    description:
      "Đối chiếu điểm chuẩn đại học nhiều năm, học phí, tổ hợp môn, so sánh trường – ngành và khám phá sở thích nghề nghiệp Holland RIASEC miễn phí.",
    url: "/",
    type: "website",
  },
};

export default async function HomePage() {
  const [groups, schools, majors] = await Promise.all([
    catalogService.getGroupsWithCounts().catch(() => []),
    catalogService.listSchools().catch(() => []),
    catalogService.getMajors().catch(() => []),
  ]);
  const groupNames = new Map(groups.map(({ group }) => [group.id, group.name]));
  const priorityCodes = ["BKA", "QSB", "KSA", "QST", "TCT", "VGU", "QSC", "QSY", "SPK", "SPS", "IUH", "DCT", "NTT", "DKC", "VLU", "HSU", "UEF", "TDM", "QSA", "SPD", "UMT", "EIU", "DNC", "TTU"];
  const featuredSchools = [
    ...priorityCodes.flatMap(code => schools.filter(school => school.code === code)),
    ...schools.filter(school => !priorityCodes.includes(school.code)),
  ].filter(school => school.logoUrl).slice(0, 24);

  const homeSeo = buildHomeSeo({
    schoolCount: schools.length,
    majorCount: majors.length,
    groupCount: groups.length,
  });

  return (
    <div className={styles.landing}>
      {/* ALTAVAL-STYLE FULL-BLEED SWISS ALPINE POSTER HERO */}
      <section
        className="relative isolate z-40 -mt-16 overflow-visible bg-[#28A0FA] pt-16 md:-mt-20 md:pt-20"
        aria-labelledby="landing-title"
      >
        {/* LAYER 1 (z-0): 100% Solid Pure Snow-White Diagonal Mountain Slope & Blue Ridge Cutout */}
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
          <svg
            viewBox="0 0 1440 600"
            preserveAspectRatio="none"
            className="absolute inset-0 h-full w-full"
          >
            {/* Massive 100% Opaque White Diagonal Alpine Wedge (top-right down-left to center) */}
            <path
              d="M 1275 0 L 1440 0 L 1440 258 C 1290 252 1145 308 965 418 L 540 475 L 925 205 Z"
              fill="#FFFFFF"
            />
            {/* Crisp alpine snow particles */}
            <circle cx="160" cy="515" r="3" fill="#FFFFFF" fillOpacity="0.85" />
            <circle cx="295" cy="465" r="2.2" fill="#FFFFFF" fillOpacity="0.7" />
            <circle cx="380" cy="545" r="3.5" fill="#FFFFFF" fillOpacity="0.9" />
            <circle cx="960" cy="525" r="3" fill="#FFFFFF" fillOpacity="0.85" />
            <circle cx="1065" cy="480" r="2.2" fill="#FFFFFF" fillOpacity="0.75" />
            <circle cx="1130" cy="552" r="2.6" fill="#FFFFFF" fillOpacity="0.8" />
          </svg>
        </div>

        {/* LAYER 2 (z-10) & LAYER 3 (z-20): Monumental Split Poster Type + Foreground Gondola Search Pod */}
        <div className="container-page relative z-10 flex min-h-[420px] flex-col justify-between pt-2 pb-7 sm:min-h-[465px] sm:pt-3 sm:pb-8 lg:min-h-[505px]">
          <h1 id="landing-title" className="sr-only">
            Trovio — Định hướng ngành học, tra cứu điểm chuẩn và trường đại học toàn quốc
          </h1>

          {/* MONUMENTAL WALL-TO-WALL POSTER DISPLAY HEADLINE (Yellow on Blue | Deep Navy on White) */}
          <div
            aria-hidden="true"
            className="relative z-10 grid grid-cols-2 items-baseline select-none pt-1"
          >
            <span className="font-display text-[clamp(3.6rem,11.2vw,9.6rem)] leading-[0.84] font-black tracking-[-0.03em] text-[#FFF000] uppercase">
              ĐỊNH
            </span>
            <span className="text-right font-display text-[clamp(3.6rem,11.2vw,9.6rem)] leading-[0.84] font-black tracking-[-0.03em] text-[#041E42] uppercase">
              HƯỚNG
            </span>
          </div>

          {/* DIAGONAL ARCHITECTURAL CABLE PASSING ACROSS THE POSTER */}
          <svg
            aria-hidden="true"
            viewBox="0 0 1280 345"
            preserveAspectRatio="none"
            className="pointer-events-none absolute inset-x-0 top-0 z-15 hidden h-[355px] w-full lg:block"
          >
            {/* Steel diagonal cable passing from upper-left to lower-right */}
            <line x1="210" y1="0" x2="1280" y2="296" stroke="#041E42" strokeWidth="4" />
            <line x1="210" y1="2" x2="1280" y2="298" stroke="#FFFFFF" strokeOpacity="0.55" strokeWidth="1.3" />
            {/* Center gondola pulley carriage riding directly on the cable at x=640, y=119 */}
            <g transform="translate(640, 119) rotate(15.5)">
              <rect x="-23" y="-10" width="46" height="14" rx="4.5" fill="#041E42" />
              <circle cx="-12" cy="-3" r="3.5" fill="#FFF000" />
              <circle cx="12" cy="-3" r="3.5" fill="#FFF000" />
            </g>
            {/* Steel suspension arm descending from the pulley straight into the top clamp of the Yellow Search Cabin */}
            <path
              d="M 640 122 L 640 340"
              stroke="#041E42"
              strokeWidth="6"
              strokeLinecap="round"
            />
            <path
              d="M 638.7 124 L 638.7 338"
              stroke="#FFFFFF"
              strokeOpacity="0.35"
              strokeWidth="1.3"
            />
            {/* Distant secondary mini gondola pod hanging cleanly below right cable at x=1015, y=223 */}
            <g transform="translate(1015, 223)">
              <rect x="-9" y="-4.5" width="18" height="7" rx="2.5" fill="#041E42" />
              <line x1="0" y1="2.5" x2="0" y2="20" stroke="#041E42" strokeWidth="2.6" />
              <rect x="-19" y="20" width="38" height="26" rx="8.5" fill="#FFF000" stroke="#041E42" strokeWidth="2.3" />
              <rect x="-13.5" y="24.5" width="27" height="12" rx="4" fill="#28A0FA" stroke="#041E42" strokeWidth="1.4" />
            </g>
          </svg>

          {/* FOREGROUND POSTER GRID: Left Telemetry | Center Yellow Gondola Search Pod | Right Telemetry & Circular Stamp */}
          <div className="relative z-20 mt-3 grid grid-cols-1 items-end gap-5 lg:-mt-3 lg:grid-cols-[195px_minmax(0,1fr)_205px] lg:gap-5">
            {/* Left Poster Telemetry (White Condensed Uppercase on Sky Blue) */}
            <div className="hidden flex-col gap-4 pb-2 text-white lg:flex">
              <div>
                <p className="font-display text-[15.5px] leading-[1.18] font-extrabold tracking-wide uppercase">
                  Dữ liệu tuyển sinh
                  <br />
                  toàn quốc 2026
                </p>
              </div>
              <div>
                <p className="font-display text-[15.5px] leading-[1.18] font-extrabold tracking-wide uppercase">
                  Đối chiếu điểm chuẩn
                  <br />
                  &amp; học phí trung bình
                </p>
              </div>
            </div>

            {/* Centerpiece: Yellow Gondola-Framed Panoramic Search Console */}
            <div className="relative mx-auto w-full max-w-[590px] rounded-[26px] border-[2.5px] border-[#041E42] bg-[#FFF000] p-2 shadow-[0_20px_42px_rgba(4,30,66,0.26)] sm:p-2.5">
              {/* Top Gondola Roof Clamp Bracket (Desktop) */}
              <span
                aria-hidden="true"
                className="pointer-events-none absolute -top-3 left-1/2 hidden h-3 w-12 -translate-x-1/2 rounded-t-lg border-x-2 border-t-2 border-[#041E42] bg-[#041E42] lg:block"
              />
              <div className="mb-1.5 flex items-center justify-between px-2">
                <span className="inline-flex items-center gap-1.5 font-display text-[11px] font-black tracking-[0.12em] text-[#041E42] uppercase">
                  <span className="size-1.5 rounded-full bg-[#041E42]" aria-hidden="true" />
                  Cabin tra cứu trường &amp; ngành
                </span>
                <span className="flex items-center gap-1" aria-hidden="true">
                  <span className="h-1.5 w-4 rounded-full bg-[#041E42]/80" />
                  <span className="h-1.5 w-1.5 rounded-full bg-[#041E42]/40" />
                </span>
              </div>
              <div className="rounded-[18px] border-2 border-[#041E42] bg-white p-2.5 sm:p-3">
                <HeroSearch
                  groups={groups.map(({ group, majorCount }) => ({ ...group, majorCount }))}
                  schools={schools.map(({ id, name, shortName, code, logoUrl, slug, region, city, type, highlight }) => ({
                    id,
                    name,
                    shortName,
                    code,
                    logoUrl,
                    slug,
                    region,
                    city,
                    type,
                    highlight,
                  }))}
                  majors={majors.map(({ id, name, code, slug, groupId }) => ({
                    id,
                    name,
                    code,
                    slug,
                    groupId,
                    groupName: groupNames.get(groupId),
                  }))}
                />
              </div>
            </div>

            {/* Right Ridge Telemetry + Iconic Solid Circular #FFF000 Stamp CTA */}
            <div className="flex flex-row items-center justify-between gap-3.5 lg:flex-col lg:items-end lg:justify-end">
              <p className="font-display text-[15px] leading-[1.18] font-extrabold tracking-wide text-white uppercase lg:text-right lg:text-[15.5px]">
                {schools.length} trường đại học
                <br />
                {majors.length} ngành đào tạo
              </p>

              <Link
                href="/trac-nghiem"
                className="group flex size-24 shrink-0 flex-col items-center justify-center rounded-full border-[2.5px] border-[#041E42] bg-[#FFF000] p-2 text-center font-display text-[15px] leading-[0.98] font-black tracking-tight text-[#041E42] uppercase shadow-[0_12px_26px_rgba(4,30,66,0.24)] transition-transform duration-200 hover:scale-105 hover:-rotate-3 sm:size-28 sm:text-[17.5px]"
              >
                <span>Trắc nghiệm</span>
                <span>RIASEC</span>
              </Link>
            </div>
          </div>
        </div>
      </section>
      <section id="kham-pha" className={`container-page ${styles.searchSection}`} aria-label="Khám phá danh mục tuyển sinh">
        <SchoolMarquee schools={featuredSchools.map(({ id, name, code, slug, logoUrl }) => ({ id, name, code, slug, logoUrl }))} />
      </section>

      <FeaturedBenefits />

      <section className={styles.catalog} aria-labelledby="nhom-nganh"><div className={`container-page ${styles.section}`}>
        <div className={styles.sectionHead}><div><span className={styles.kicker}>KHÁM PHÁ NGÀNH HỌC</span><h2 id="nhom-nganh">Bắt đầu từ nhóm ngành<br /><span>bạn quan tâm.</span></h2></div><Link href="/nganh" className={styles.textLink}>Tất cả ngành học <LuArrowUpRight aria-hidden /></Link></div>
        <div className={styles.groupGrid}>{groups.filter(({ group }) => group.featured !== false).map(({ group, majorCount, programCount }, index) => <Link href={`/nganh?group=${encodeURIComponent(group.id)}#danh-sach`} key={group.id} data-motif={group.icon} style={{ "--spin-delay": `${-index * 0.9}s` } as React.CSSProperties} className={styles.groupCard}><MajorGroupMotif icon={group.icon} className={styles.groupMotif} /><div className={styles.groupTop}><GroupIcon group={group} className={styles.groupBadge} /><span>/{String(index + 1).padStart(2, "0")}</span><LuArrowUpRight aria-hidden /></div><h3>{group.name}</h3><p>{majorCount.toLocaleString("vi-VN")} ngành học <span>·</span> {programCount.toLocaleString("vi-VN")} chương trình</p></Link>)}</div>
      </div></section>

      <section className={styles.methodSection} aria-labelledby="method-title">
        <div className={`container-page ${styles.section} ${styles.method}`}>
          <MethodShowcase />
          <div className={styles.methodCopy}>
            <span className={styles.kicker}>XEM TRƯỚC KHI CHỌN</span>
            <h2 id="method-title">Một lựa chọn tốt<br /><span>cần đủ thông tin.</span></h2>
            <p>Đối chiếu điểm chuẩn nhiều năm, học phí và phương thức xét tuyển trước khi sắp xếp nguyện vọng.</p>
            <ul>
              <li><span className={styles.checkBadge}><LuCheck aria-hidden /></span><span>So sánh trực tiếp các chương trình theo học phí, chỉ tiêu &amp; tổ hợp</span></li>
              <li><span className={styles.checkBadge}><LuCheck aria-hidden /></span><span>Xem lịch sử điểm chuẩn nhiều năm kèm nguồn công bố minh bạch</span></li>
              <li><span className={styles.checkBadge}><LuCheck aria-hidden /></span><span>Cân nhắc hài hòa sở thích RIASEC và điều kiện học tập thực tế</span></li>
            </ul>
            <div className={styles.methodActions}>
              <Link href="/chuong-trinh" className={styles.methodCta}>Tra cứu chương trình <LuArrowRight aria-hidden /></Link>
              <Link href="/cach-goi-y" className={styles.textLink}>Cách Trovio gợi ý <LuArrowUpRight aria-hidden /></Link>
            </div>
            <small>Mức gợi ý chỉ để tham khảo; kết quả tuyển sinh phụ thuộc quy định từng năm.</small>
          </div>
        </div>
      </section>
      <CommunityTestimonials />
      <PersonalizedSuggestions />
      <div className={`container-page ${styles.progress}`}><details><summary>Xem quy trình 4 bước chọn ngành &amp; trường đại học <LuArrowRight aria-hidden /></summary><JourneySteps /></details></div>

      <div className="container-page pb-12">
        <SchoolSeoArticle
          description="Giải đáp nhanh về nguồn dữ liệu tuyển sinh, cách tra cứu miễn phí và lộ trình chọn ngành, chọn trường."
          faqs={homeSeo.faqs}
          showQuickLinks
        />
      </div>

      <section className={styles.finalSection} aria-labelledby="start-title">
        <div className={`container-page ${styles.finalInner}`}>
          <span className={styles.eyebrow}>ĐỊNH HƯỚNG NGHỀ NGHIỆP</span>
          <h2 id="start-title">Chưa biết chọn ngành đại học nào?<br /><span>Khám phá sở thích cùng Holland RIASEC.</span></h2>
          <p>Bài trắc nghiệm Holland RIASEC 60 câu phác họa Bản đồ Holland 6 nhóm sở thích của bạn, giải mã chân dung nghề nghiệp và gợi ý nghề O*NET kèm ngành đại học thực tế.</p>
          <Link href="/trac-nghiem" className={styles.primaryButton}>Làm trắc nghiệm hướng nghiệp <LuArrowUpRight aria-hidden /></Link>
          <Link href="/chuong-trinh" className={styles.finalLink}>Tra cứu chương trình đào tạo <LuArrowRight aria-hidden /></Link>
        </div>
      </section>

      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(homeSeo.jsonLd) }}
      />
    </div>
  );
}
