import Image from "next/image";
import Link from "next/link";
import { LuArrowRight, LuArrowUpRight, LuBookmark, LuBuilding2, LuChartNoAxesCombined, LuCheck, LuGraduationCap, LuScale, LuScanLine, LuSparkles } from "react-icons/lu";
import { catalogService } from "@/services";
import { HeroSearch } from "@/components/home/hero-search";
import { JourneySteps } from "@/components/home/journey-steps";
import { GroupIcon } from "@/components/ui/group-icon";
import { SchoolMarquee } from "@/components/home/school-marquee";
import { FeaturedBenefits } from "@/components/home/featured-benefits";
import { CommunityTestimonials } from "@/components/home/community-testimonials";
import { PersonalizedSuggestions } from "@/components/search/personalized-suggestions";
import { AdminTestBanner } from "@/components/home/admin-test-banner";
import styles from "./landing.module.css";

const steps = [
  { icon: LuScanLine, title: "Khám phá sở thích", description: "Làm trắc nghiệm RIASEC để nhận biết nhóm nghề bạn quan tâm.", href: "/trac-nghiem", action: "Làm trắc nghiệm" },
  { icon: LuChartNoAxesCombined, title: "Đối chiếu điểm số", description: "Nhập điểm, tổ hợp và thông tin ưu tiên để xem mức tham khảo.", href: "/diem-cua-toi", action: "Nhập điểm" },
  { icon: LuBookmark, title: "Lập danh sách nguyện vọng", description: "So sánh chương trình, lưu lựa chọn và sắp xếp thứ tự.", href: "/da-luu", action: "Xem nguyện vọng" },
];

const quickHubTiles = [
  { href: "/truong", label: "Tìm trường", icon: LuBuilding2 },
  { href: "/nganh", label: "Tìm ngành", icon: LuGraduationCap },
  { href: "/diem-cua-toi", label: "Nhập điểm", icon: LuChartNoAxesCombined },
  { href: "/trac-nghiem", label: "RIASEC", icon: LuScanLine },
  { href: "/so-sanh", label: "So sánh", icon: LuScale },
  { href: "/tro-ly", label: "Trợ lý AI", icon: LuSparkles },
] as const;

export default async function HomePage() {
  const [groups, schools, majors] = await Promise.all([
    catalogService.getGroupsWithCounts(), catalogService.listSchools(), catalogService.getMajors(),
  ]);
  const groupNames = new Map(groups.map(({ group }) => [group.id, group.name]));
  const priorityCodes = ["BKA", "QSB", "KSA", "QST", "TCT", "VGU", "QSC", "QSY", "SPK", "SPS", "IUH", "DCT", "NTT", "DKC", "VLU", "HSU", "UEF", "TDM", "QSA", "SPD", "UMT", "EIU", "DNC", "TTU"];
  const featuredSchools = [
    ...priorityCodes.flatMap(code => schools.filter(school => school.code === code)),
    ...schools.filter(school => !priorityCodes.includes(school.code)),
  ].filter(school => school.logoUrl).slice(0, 24);

  return (
    <div className={styles.landing}>
      <section className="relative isolate z-40 overflow-visible bg-[#073A3B]" aria-labelledby="landing-title">
        <Image src="https://images.unsplash.com/photo-1562774053-701939374585?auto=format&fit=crop&w=2000&q=75" alt="Sân trường đại học mùa tuyển sinh" fill priority className="object-cover opacity-80" />
        <span aria-hidden className="absolute inset-0 bg-gradient-to-r from-[#073A3B]/80 via-[#073A3B]/45 to-[#0F4F50]/20" />
        <div className="container-page relative flex min-h-[290px] flex-col justify-center py-12 sm:min-h-[340px] sm:py-16 lg:min-h-[370px]">
          <div className="mb-3 inline-flex w-fit items-center gap-2 rounded-lg bg-[#96D962] px-3 py-1 text-xs font-extrabold tracking-wide text-[#073A3B] uppercase">
            Trovio Hub
          </div>
          <h1 id="landing-title" className="mb-4 text-2xl font-extrabold tracking-tight text-white drop-shadow-xs sm:text-3xl">
            Tra cứu trường &amp; ngành
          </h1>
          <div className="max-w-2xl rounded-2xl border-2 border-[#CFDFE2] bg-white p-3 shadow-2xl sm:p-4">
            <HeroSearch groups={groups.map(({ group, majorCount }) => ({ ...group, majorCount }))} schools={schools.map(({ id, name, shortName, code, logoUrl, slug, region, city, type, highlight }) => ({ id, name, shortName, code, logoUrl, slug, region, city, type, highlight }))} majors={majors.map(({ id, name, code, slug, groupId }) => ({ id, name, code, slug, groupId, groupName: groupNames.get(groupId) }))} />
          </div>
        </div>
      </section>
      <AdminTestBanner />
      <section id="kham-pha" className={`container-page ${styles.searchSection}`} aria-label="Khám phá danh mục tuyển sinh">
        <nav aria-label="Lối tắt nhanh" className={styles.examMenu}>
          {quickHubTiles.map(({ href, label, icon: Icon }) => (
            <Link key={href} href={href} className={styles.examTile}>
              <span className={styles.examTileIcon}>
                <Icon aria-hidden />
              </span>
              <span>{label}</span>
            </Link>
          ))}
        </nav>
        <SchoolMarquee schools={featuredSchools.map(({ id, name, code, slug, logoUrl }) => ({ id, name, code, slug, logoUrl }))} />
      </section>

      <section className={`container-page ${styles.journeySection}`} aria-label="Các bước khám phá và lựa chọn">
        <div className={styles.steps}>{steps.map(({ icon: Icon, title, description, href, action }, index) => <Link href={href} className={styles.step} key={href}><div className={styles.stepTop}><Icon aria-hidden /><span>0{index + 1}</span></div><h3>{title}</h3><p>{description}</p><span className={styles.stepLink}>{action}<LuArrowUpRight aria-hidden /></span></Link>)}</div>
      </section>

      <FeaturedBenefits />

      <section className={styles.catalog} aria-labelledby="nhom-nganh"><div className={`container-page ${styles.section}`}>
        <div className={styles.sectionHead}><div><span className={styles.kicker}>KHÁM PHÁ NGÀNH HỌC</span><h2 id="nhom-nganh">Bắt đầu từ nhóm ngành<br /><span>bạn quan tâm.</span></h2></div><Link href="/nganh" className={styles.textLink}>Tất cả ngành học <LuArrowUpRight aria-hidden /></Link></div>
        <div className={styles.groupGrid}>{groups.filter(({ group }) => group.featured !== false).map(({ group, majorCount, programCount }, index) => <Link href={`/nganh?group=${encodeURIComponent(group.id)}#danh-sach`} key={group.id} className={styles.groupCard}><div className={styles.groupTop}><GroupIcon group={group} /><span>/{String(index + 1).padStart(2, "0")}</span><LuArrowUpRight aria-hidden /></div><h3>{group.name}</h3><p>{majorCount.toLocaleString("vi-VN")} ngành học <span>·</span> {programCount.toLocaleString("vi-VN")} chương trình</p></Link>)}</div>
      </div></section>

      <section className={`container-page ${styles.section} ${styles.method}`} aria-labelledby="method-title">
        <div className={styles.methodVisual} aria-hidden="true"><span className={styles.kicker}>ĐỐI CHIẾU ĐIỂM</span><h3>Ba mức tham khảo<br />cho nguyện vọng.</h3><div className={styles.fitRow}><span /><strong>An toàn</strong><i /></div><div className={styles.fitRow}><span /><strong>Vừa sức</strong><i /></div><div className={styles.fitRow}><span /><strong>Thử sức</strong><i /></div><p>Dựa trên hồ sơ và điểm chuẩn đã công bố</p></div>
        <div className={styles.methodCopy}><span className={styles.kicker}>XEM TRƯỚC KHI CHỌN</span><h2 id="method-title">Một lựa chọn tốt<br />cần đủ thông tin.</h2><p>Đối chiếu điểm của bạn với điểm chuẩn, học phí và phương thức xét tuyển trước khi sắp xếp nguyện vọng.</p><ul><li><LuCheck aria-hidden /> So sánh các chương trình</li><li><LuCheck aria-hidden /> Xem điểm chuẩn và nguồn dữ liệu</li><li><LuCheck aria-hidden /> Cân nhắc sở thích và điều kiện học tập</li></ul><Link href="/cach-goi-y" className={styles.textLink}>Cách Trovio gợi ý <LuArrowUpRight aria-hidden /></Link><small>Mức gợi ý chỉ để tham khảo; kết quả tuyển sinh phụ thuộc quy định từng năm.</small></div>
      </section>
      <CommunityTestimonials />
      <PersonalizedSuggestions />
      <div className={`container-page ${styles.progress}`}><details><summary>Xem các bước lập nguyện vọng <LuArrowRight aria-hidden /></summary><JourneySteps /></details></div>
      <section className={`container-page ${styles.finalSection}`} aria-labelledby="start-title"><div className={styles.finalCard}><div className={styles.finalRings} aria-hidden="true" /><span className={styles.eyebrow}>BẮT ĐẦU TỪ BẠN</span><h2 id="start-title">Chưa biết chọn ngành?<br /><span>Khám phá điều bạn thích.</span></h2><p>Trắc nghiệm sở thích giúp bạn có thêm nhóm ngành để tìm hiểu.</p><Link href="/trac-nghiem" className={styles.primaryButton}>Làm trắc nghiệm <LuArrowUpRight aria-hidden /></Link><Link href="/chuong-trinh" className={styles.finalLink}>Xem chương trình <LuArrowRight aria-hidden /></Link></div></section>
    </div>
  );
}
