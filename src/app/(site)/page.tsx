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
      <section
        className="relative isolate z-40 overflow-visible bg-[linear-gradient(122deg,#072763_0%,#0E63D1_44%,#1D9BF0_82%,#39B2FF_100%)]"
        aria-labelledby="landing-title"
      >
        {/* ALTAVAL-inspired Diagonal Alpine Snow Slope & Solar Geometric Accent */}
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
          <svg
            viewBox="0 0 1440 440"
            preserveAspectRatio="none"
            className="absolute inset-0 h-full w-full"
          >
            <defs>
              <linearGradient id="alpine-snow-cut" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.16" />
                <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0.03" />
              </linearGradient>
            </defs>
            {/* Diagonal crisp white/ice architectural plane */}
            <path d="M880 0L1440 0L1440 440L670 440Z" fill="url(#alpine-snow-cut)" />
            <path
              d="M960 440C1080 315 1215 245 1440 210L1440 440Z"
              fill="#FFFFFF"
              fillOpacity="0.12"
            />
            {/* Modern cable/trajectory vector line & solar beacon node */}
            <line
              x1="760"
              y1="0"
              x2="1410"
              y2="345"
              stroke="#FFFFFF"
              strokeOpacity="0.32"
              strokeWidth="2"
            />
            <circle cx="1145" cy="204" r="46" fill="#FFE600" fillOpacity="0.92" />
            <circle cx="1145" cy="204" r="68" stroke="#FFE600" strokeOpacity="0.32" strokeWidth="1.5" fill="none" />
            <circle cx="968" cy="110" r="10" fill="#FFFFFF" fillOpacity="0.85" />
          </svg>
          <div className="absolute -top-24 right-[8%] h-72 w-72 rounded-full bg-[#FFE600]/18 blur-3xl" />
        </div>

        <div className="container-page relative z-10 flex min-h-[300px] flex-col justify-center py-12 sm:min-h-[350px] sm:py-16 lg:min-h-[390px]">
          <div className="mb-3.5 inline-flex w-fit items-center gap-2 rounded-full bg-[#FFE600] px-3.5 py-1 text-[11px] font-black tracking-[0.12em] text-[#061B42] uppercase shadow-[0_8px_20px_-4px_rgba(255,230,0,0.45)]">
            <span className="size-1.5 rounded-full bg-[#061B42]" aria-hidden="true" />
            Cổng dữ liệu tuyển sinh đại học
          </div>
          <h1
            id="landing-title"
            className="mb-2.5 max-w-3xl text-2xl font-black tracking-[-0.03em] text-white sm:text-4xl lg:text-[42px] lg:leading-[1.14]"
          >
            Tra cứu điểm chuẩn đại học,{" "}
            <span className="text-[#FFE600]">trường &amp; ngành đào tạo</span>
          </h1>
          <p className="mb-5 max-w-2xl text-xs font-medium leading-relaxed text-[#E6F3FF] sm:text-[15px]">
            Tìm nhanh theo tên trường, mã ngành, tổ hợp môn xét tuyển, học phí trung bình và đối chiếu điểm chuẩn nhiều năm trên toàn quốc.
          </p>
          <div className="max-w-2xl rounded-[24px] border border-white/90 bg-white/96 p-3 shadow-[0_24px_54px_-12px_rgba(6,27,66,0.32)] backdrop-blur-xl sm:p-4">
            <HeroSearch groups={groups.map(({ group, majorCount }) => ({ ...group, majorCount }))} schools={schools.map(({ id, name, shortName, code, logoUrl, slug, region, city, type, highlight }) => ({ id, name, shortName, code, logoUrl, slug, region, city, type, highlight }))} majors={majors.map(({ id, name, code, slug, groupId }) => ({ id, name, code, slug, groupId, groupName: groupNames.get(groupId) }))} />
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
