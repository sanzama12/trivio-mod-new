import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { LuArrowRight, LuArrowUpRight, LuCheck } from "@/components/ui/icons";
import { catalogService } from "@/services";
import { buildHomeSeo, serializeJsonLd } from "@/lib/site-seo";
import { HeroSearch } from "@/classic/components/home/hero-search";
import { JourneySteps } from "@/components/home/journey-steps";
import { GroupIcon } from "@/components/ui/group-icon";
import { SchoolMarquee } from "@/classic/components/home/school-marquee";
import { FeaturedBenefits } from "@/classic/components/home/featured-benefits";
import { MajorGroupMotif } from "@/components/home/major-group-motif";
import { MethodShowcase } from "@/classic/components/home/method-showcase";
import { CommunityTestimonials } from "@/classic/components/home/community-testimonials";
import { PersonalizedSuggestions } from "@/components/search/personalized-suggestions";
import { SchoolSeoArticle } from "@/classic/components/school/school-seo-article";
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
      <section className="relative isolate z-40 overflow-visible bg-[#073A3B]" aria-labelledby="landing-title">
        <Image src="https://images.unsplash.com/photo-1562774053-701939374585?auto=format&fit=crop&w=2000&q=75" alt="Khuôn viên trường đại học Việt Nam mùa tuyển sinh" fill priority className="object-cover opacity-80" />
        <span aria-hidden className="absolute inset-0 bg-gradient-to-r from-[#073A3B]/82 via-[#073A3B]/50 to-[#0F4F50]/22" />
        <div className="container-page relative flex min-h-[290px] flex-col justify-center py-12 sm:min-h-[340px] sm:py-16 lg:min-h-[370px]">
          <div className="mb-3 inline-flex w-fit items-center gap-2 rounded-lg bg-[#96D962] px-3 py-1 text-xs font-extrabold tracking-wide text-[#073A3B] uppercase">
            Cổng dữ liệu tuyển sinh đại học
          </div>
          <h1 id="landing-title" className="mb-2 max-w-3xl text-2xl font-extrabold tracking-tight text-white drop-shadow-xs sm:text-3xl lg:text-[34px]">
            Tra cứu điểm chuẩn đại học, trường &amp; ngành đào tạo
          </h1>
          <p className="mb-4 max-w-2xl text-xs leading-relaxed text-[#E3F5EC] sm:text-sm">
            Tìm nhanh theo tên trường, mã ngành, tổ hợp môn xét tuyển, học phí và đối chiếu điểm chuẩn nhiều năm trên toàn quốc.
          </p>
          <div className="max-w-2xl rounded-2xl border-2 border-[#CFDFE2] bg-white p-3 shadow-2xl sm:p-4">
            <HeroSearch groups={groups.map(({ group, majorCount }) => ({ ...group, majorCount }))} schools={schools.map(({ id, name, shortName, code, logoUrl, slug, region, city, type, highlight, popularityScore, searchCount }) => ({ id, name, shortName, code, logoUrl, slug, region, city, type, highlight, popularityScore, searchCount }))} majors={majors.map(({ id, name, code, slug, groupId }) => ({ id, name, code, slug, groupId, groupName: groupNames.get(groupId) }))} />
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
        <Image src="/images/home/method-ethereal-bg.jpg" alt="" fill sizes="100vw" className={styles.methodBgImage} aria-hidden="true" />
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
        <Image src="/images/home/moonlight-banner.jpg" alt="" fill sizes="100vw" className={styles.finalBgImage} aria-hidden="true" />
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
