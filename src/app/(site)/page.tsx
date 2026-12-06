import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { LuArrowRight, LuArrowUpRight, LuCheck, LuSparkles } from "react-icons/lu";
import { catalogService } from "@/services";
import { isCollegeInstitution } from "@/lib/school-compare-utils";
import { buildHomeSeo, serializeJsonLd } from "@/lib/site-seo";
import { HeroSearch } from "@/components/home/hero-search";
import { JourneySteps } from "@/components/home/journey-steps";
import { GroupIcon } from "@/components/ui/group-icon";
import { SchoolMarquee } from "@/components/home/school-marquee";
import { KnowledgeOdysseySection } from "@/components/home/knowledge-odyssey-loader";
import { CelestialEcosystemBento } from "@/components/home/celestial-ecosystem-bento";
import { MajorGroupMotif } from "@/components/home/major-group-motif";
import { MethodShowcase } from "@/components/home/method-showcase";
import { CommunityTestimonials } from "@/components/home/community-testimonials";
import { PersonalizedSuggestions } from "@/components/search/personalized-suggestions";
import { SchoolSeoArticle } from "@/components/school/school-seo-article";
import styles from "./landing.module.css";

export const metadata: Metadata = {
  title: {
    absolute: "Trovio — Tra cứu điểm chuẩn đại học, cao đẳng, học phí & chọn ngành",
  },
  description:
    "Tra cứu điểm chuẩn đại học & cao đẳng, học phí, mã ngành và tổ hợp xét tuyển toàn quốc. So sánh trường – ngành và làm trắc nghiệm Holland RIASEC 60 câu miễn phí.",
  alternates: { canonical: "/" },
  openGraph: {
    title: "Trovio — Tra cứu điểm chuẩn đại học, cao đẳng, học phí & chọn ngành",
    description:
      "Đối chiếu điểm chuẩn nhiều năm, học phí, tổ hợp môn, so sánh trường – ngành và khám phá sở thích nghề nghiệp Holland RIASEC miễn phí.",
    url: "/",
    type: "website",
  },
};

export default async function HomePage() {
  const [groups, schools, majors] = await Promise.all([
    catalogService.getGroupsWithCounts(),
    catalogService.listSchools(),
    catalogService.getMajors(),
  ]);
  const groupNames = new Map(groups.map(({ group }) => [group.id, group.name]));
  const priorityCodes = [
    "BKA", "QSB", "KSA", "QST", "TCT", "VGU", "QSC", "QSY", "SPK", "SPS", "IUH", "DCT",
    "NTT", "DKC", "VLU", "HSU", "UEF", "TDM", "QSA", "SPD", "UMT", "EIU", "DNC", "TTU",
  ];
  const featuredSchools = [
    ...priorityCodes.flatMap((code) => schools.filter((school) => school.code === code)),
    ...schools.filter((school) => !priorityCodes.includes(school.code)),
  ]
    .filter((school) => school.logoUrl || school.website)
    .slice(0, 24);

  const collegeCount = schools.filter((s) => isCollegeInstitution(s)).length;
  const totalProgramCount = groups.reduce((acc, item) => acc + item.programCount, 0);

  const homeSeo = buildHomeSeo({
    schoolCount: schools.length,
    majorCount: majors.length,
    groupCount: groups.length,
  });

  return (
    <div className={styles.landing}>
      {/* PHẦN TRÊN GIỮ NGUYÊN BẢN GỐC: HERO TRA CỨU + DẢI TRƯỜNG NỔI BẬT */}
      <section className="relative isolate z-40 overflow-visible bg-[#073A3B]" aria-labelledby="landing-title">
        <Image
          src="https://images.unsplash.com/photo-1562774053-701939374585?auto=format&fit=crop&w=2000&q=75"
          alt="Khuôn viên trường đại học Việt Nam mùa tuyển sinh"
          fill
          priority
          className="object-cover opacity-80"
        />
        <span aria-hidden className="absolute inset-0 bg-gradient-to-r from-[#073A3B]/82 via-[#073A3B]/50 to-[#0F4F50]/22" />
        <div className="container-page relative flex min-h-[290px] flex-col justify-center py-12 sm:min-h-[340px] sm:py-16 lg:min-h-[370px]">
          <div className="mb-3 inline-flex w-fit items-center gap-2 rounded-lg bg-[#96D962] px-3 py-1 text-xs font-extrabold tracking-wide text-[#073A3B] uppercase">
            Cổng dữ liệu tuyển sinh đại học
          </div>
          <h1
            id="landing-title"
            className="mb-2 max-w-3xl text-2xl font-extrabold tracking-tight text-white drop-shadow-xs sm:text-3xl lg:text-[34px]"
          >
            Tra cứu điểm chuẩn đại học, trường &amp; ngành đào tạo
          </h1>
          <p className="mb-4 max-w-2xl text-xs leading-relaxed text-[#E3F5EC] sm:text-sm">
            Tìm nhanh theo tên trường, mã ngành, tổ hợp môn xét tuyển, học phí và đối chiếu điểm chuẩn nhiều năm trên toàn quốc.
          </p>
          <div className="max-w-2xl rounded-2xl border-2 border-[#CFDFE2] bg-white p-3 shadow-2xl sm:p-4">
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
      </section>

      <div className={styles.topMarqueeBand}>
        <section id="kham-pha" className={`container-page ${styles.searchSection}`} aria-label="Khám phá danh mục tuyển sinh">
          <SchoolMarquee
            schools={featuredSchools.map(({ id, name, code, slug, logoUrl, website }) => ({
              id,
              name,
              code,
              slug,
              logoUrl,
              website,
            }))}
          />
        </section>
      </div>

      {/* PHẦN DƯỚI THIẾT KẾ LẠI ẢO DIỆU TOÀN BỘ: HẢI TRÌNH 3D THUYỀN TRI THỨC -> TÀU VŨ TRỤ */}
      <KnowledgeOdysseySection
        schoolCount={schools.length}
        majorCount={majors.length}
        programCount={totalProgramCount}
      />

      {/* HỆ SINH THÁI BENTO 6 TRẠM ĐIỀU HƯỚNG */}
      <CelestialEcosystemBento
        schoolCount={schools.length}
        collegeCount={collegeCount}
        majorCount={majors.length}
        programCount={totalProgramCount}
      />

      {/* BẢN ĐỒ CHÒM SAO NGÀNH HỌC */}
      <section className={styles.catalog} aria-labelledby="nhom-nganh">
        <div className={`container-page ${styles.section}`}>
          <div className={styles.sectionHead}>
            <div>
              <span className={styles.kicker}>
                <LuSparkles className="size-3.5" aria-hidden />
                BẢN ĐỒ CHÒM SAO NGÀNH HỌC
              </span>
              <h2 id="nhom-nganh">
                Định vị quỹ đạo từ nhóm ngành
                <br />
                <span>bạn khao khát chinh phục.</span>
              </h2>
            </div>
            <Link href="/nganh" className={styles.textLink}>
              Khám phá toàn bộ ngành học <LuArrowUpRight aria-hidden />
            </Link>
          </div>
          <div className={styles.groupGrid}>
            {groups
              .filter(({ group }) => group.featured !== false)
              .map(({ group, majorCount, programCount }, index) => (
                <Link
                  href={`/nganh?group=${encodeURIComponent(group.id)}#danh-sach`}
                  key={group.id}
                  data-motif={group.icon}
                  style={{ "--spin-delay": `${-index * 0.9}s` } as React.CSSProperties}
                  className={styles.groupCard}
                >
                  <MajorGroupMotif icon={group.icon} className={styles.groupMotif} />
                  <div className={styles.groupTop}>
                    <GroupIcon group={group} className={styles.groupBadge} />
                    <span>/{String(index + 1).padStart(2, "0")}</span>
                    <LuArrowUpRight aria-hidden />
                  </div>
                  <h3>{group.name}</h3>
                  <p>
                    {majorCount.toLocaleString("vi-VN")} ngành học <span>✦</span>{" "}
                    {programCount.toLocaleString("vi-VN")} chương trình
                  </p>
                </Link>
              ))}
          </div>
        </div>
      </section>

      {/* BUỒNG LÁI QUYẾT ĐỊNH 3 TẦNG NGUYỆN VỌNG */}
      <section className={styles.methodSection} aria-labelledby="method-title">
        <Image
          src="/images/home/method-ethereal-bg.jpg"
          alt=""
          fill
          sizes="100vw"
          className={styles.methodBgImage}
          aria-hidden="true"
        />
        <span className={styles.methodBackdropShade} aria-hidden="true" />
        <div className={`container-page ${styles.section} ${styles.method}`}>
          <MethodShowcase />
          <div className={styles.methodCopy}>
            <span className={styles.kicker}>
              <LuSparkles className="size-3.5" aria-hidden />
              THUẬT TOÁN ĐỊNH TUYẾN NGUYỆN VỌNG
            </span>
            <h2 id="method-title">
              Mỗi hải trình lớn
              <br />
              <span>cần tọa độ dữ liệu chính xác.</span>
            </h2>
            <p>
              Đối chiếu đồng thời điểm chuẩn nhiều năm, khung học phí và phương thức xét tuyển để sắp xếp nguyện vọng vừa táo bạo ở đầu bảng, vừa vững vàng ở bến đỗ an toàn.
            </p>
            <ul>
              <li>
                <span className={styles.checkBadge}>
                  <LuCheck aria-hidden />
                </span>
                <span>So sánh trực tiếp các trường đại học, học viện &amp; cao đẳng theo học phí, chỉ tiêu và tổ hợp</span>
              </li>
              <li>
                <span className={styles.checkBadge}>
                  <LuCheck aria-hidden />
                </span>
                <span>Theo dõi lịch sử điểm chuẩn nhiều năm (THPT, học bạ, ĐGNL HSA/V-ACT, ĐGTD TSA)</span>
              </li>
              <li>
                <span className={styles.checkBadge}>
                  <LuCheck aria-hidden />
                </span>
                <span>Kết hợp hài hòa đa giác sở thích Holland RIASEC 60 câu với điều kiện thực tế gia đình</span>
              </li>
            </ul>
            <div className={styles.methodActions}>
              <Link href="/chuong-trinh" className={styles.methodCta}>
                Tra cứu chương trình đào tạo <LuArrowRight aria-hidden />
              </Link>
              <Link href="/cach-goi-y" className={styles.textLink}>
                Nguyên lý gợi ý của Trovio <LuArrowUpRight aria-hidden />
              </Link>
            </div>
            <small>Mức phân tầng mang tính tham khảo học thuật; kết quả trúng tuyển phụ thuộc quy chế công bố từng năm.</small>
          </div>
        </div>
      </section>

      <CommunityTestimonials />
      <PersonalizedSuggestions />

      <div className={styles.lowerDeckWrap}>
        <div className={`container-page ${styles.progress}`}>
          <details>
            <summary>
              <span>Mở nhật ký 4 chặng chuẩn bị &amp; phóng tàu nguyện vọng của bạn</span>
              <LuArrowRight aria-hidden />
            </summary>
            <JourneySteps />
          </details>
        </div>

        <div className="container-page">
          <SchoolSeoArticle
            variant="cosmic"
            description="Giải đáp nhanh về cơ sở dữ liệu tuyển sinh đại học & cao đẳng, cách tra cứu miễn phí và lộ trình chọn ngành, chọn trường."
            faqs={homeSeo.faqs}
            showQuickLinks
          />
        </div>
      </div>

      {/* BỆ PHÓNG ÁNH TRĂNG CUỐI TRANG */}
      <section className={styles.finalSection} aria-labelledby="start-title">
        <Image
          src="/images/home/moonlight-banner.jpg"
          alt=""
          fill
          sizes="100vw"
          className={styles.finalBgImage}
          aria-hidden="true"
        />
        <div className={styles.finalOrbitGlow} aria-hidden="true" />
        <div className={`container-page ${styles.finalInner}`}>
          <span className={styles.eyebrow}>
            <LuSparkles className="size-3.5" aria-hidden />
            BỆ PHÓNG ĐỊNH HƯỚNG NGHỀ NGHIỆP
          </span>
          <h2 id="start-title">
            Sẵn sàng đưa con thuyền tri thức cất cánh?
            <br />
            <span>Giải mã bản đồ sao Holland RIASEC của riêng bạn.</span>
          </h2>
          <p>
            Bài trắc nghiệm Holland RIASEC 60 câu chuẩn quốc tế phác họa 6 miền sở thích, đối chiếu trực tiếp 923 nghề O*NET và gợi ý ngành đại học – cao đẳng phù hợp nhất.
          </p>
          <div>
            <Link href="/trac-nghiem" className={styles.primaryButton}>
              Làm trắc nghiệm hướng nghiệp 60 câu <LuArrowUpRight aria-hidden />
            </Link>
          </div>
          <div>
            <Link href="/chuong-trinh" className={styles.finalLink}>
              Hoặc tra cứu ngay {totalProgramCount.toLocaleString("vi-VN")} chương trình đào tạo <LuArrowRight aria-hidden />
            </Link>
          </div>
        </div>
      </section>

      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(homeSeo.jsonLd) }}
      />
    </div>
  );
}
