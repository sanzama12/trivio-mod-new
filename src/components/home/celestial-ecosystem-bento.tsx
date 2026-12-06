"use client";

import type { MouseEvent } from "react";
import Link from "next/link";
import {
  LuArrowRight,
  LuArrowUpRight,
  LuCompass,
  LuGraduationCap,
  LuScale,
  LuSparkles,
  LuTrendingUp,
} from "react-icons/lu";
import { cn } from "@/lib/cn";
import styles from "./celestial-ecosystem-bento.module.css";

interface CelestialEcosystemProps {
  schoolCount: number;
  collegeCount: number;
  majorCount: number;
  programCount: number;
}

function updateSpotlight(e: MouseEvent<HTMLElement>) {
  const rect = e.currentTarget.getBoundingClientRect();
  e.currentTarget.style.setProperty("--mx", `${e.clientX - rect.left}px`);
  e.currentTarget.style.setProperty("--my", `${e.clientY - rect.top}px`);
}

export function CelestialEcosystemBento({
  schoolCount,
  collegeCount,
  majorCount,
  programCount,
}: CelestialEcosystemProps) {
  const universityCount = Math.max(0, schoolCount - collegeCount);

  return (
    <section className={styles.section} aria-labelledby="ecosystem-bento-title">
      <div className={styles.starDustBg} aria-hidden="true" />
      <div className="container-page">
        <header className={styles.header}>
          <div>
            <span className={styles.eyebrow}>
              <LuSparkles className="size-3.5" aria-hidden />
              Hệ sinh thái Định hướng Vũ trụ
            </span>
            <h2 id="ecosystem-bento-title" className={styles.title}>
              Sáu trạm điều hướng đưa tri thức cất cánh.
            </h2>
          </div>
          <p className={styles.lead}>
            Mọi dữ liệu trường đại học, cao đẳng, điểm chuẩn nhiều năm và trắc nghiệm khoa học đều được lưu trữ trực tiếp trên hệ quản trị cơ sở dữ liệu tốc độ cao — minh bạch, nhất quán và tức thì.
          </p>
        </header>

        <div className={styles.bentoGrid}>
          {/* 1. Khối chủ đạo 2x2: La bàn Holland RIASEC 60 câu & 923 nghề O*NET */}
          <article className={cn(styles.card, styles.span2x2)} onMouseMove={updateSpotlight}>
            <span className={styles.cardTag}>
              <LuCompass className="size-3.5" aria-hidden />
              Trắc nghiệm Khoa học · 60 câu O*NET
            </span>
            <h3 className={cn(styles.cardTitle, styles.cardTitleLg)}>
              Bản đồ Tinh tú Holland RIASEC &amp; 923 nghề chuẩn quốc tế
            </h3>
            <p className={styles.cardDesc}>
              Phác họa đa giác 6 miền sở thích (Thực tế, Nghiên cứu, Nghệ thuật, Xã hội, Quản lý, Nghiệp vụ), đối chiếu đường cong tương thích trực tiếp với nghề nghiệp O*NET và ngành đào tạo tại Việt Nam.
            </p>

            <div className={styles.radarWrap} aria-hidden="true">
              <svg viewBox="0 0 260 220" className="h-48 w-full max-w-[280px]">
                <defs>
                  <linearGradient id="riasec-poly-fill" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stopColor="#96D962" stopOpacity="0.46" />
                    <stop offset="100%" stopColor="#38BDF8" stopOpacity="0.28" />
                  </linearGradient>
                </defs>
                {/* Lưới lục giác tâm (130, 110) */}
                <polygon
                  points="130,28 201,69 201,151 130,192 59,151 59,69"
                  fill="none"
                  stroke="rgba(148,163,184,0.25)"
                  strokeWidth="1"
                />
                <polygon
                  points="130,55 177,82 177,138 130,165 83,138 83,82"
                  fill="none"
                  stroke="rgba(148,163,184,0.18)"
                  strokeWidth="1"
                  strokeDasharray="3 3"
                />
                <line x1="130" y1="28" x2="130" y2="192" stroke="rgba(148,163,184,0.15)" />
                <line x1="59" y1="69" x2="201" y2="151" stroke="rgba(148,163,184,0.15)" />
                <line x1="201" y1="69" x2="59" y2="151" stroke="rgba(148,163,184,0.15)" />

                {/* Đa giác năng lực phát sáng */}
                <polygon
                  className={styles.radarPolygon}
                  points="130,38 192,76 168,136 130,174 76,141 72,76"
                  fill="url(#riasec-poly-fill)"
                  stroke="#96D962"
                  strokeWidth="2.2"
                />
                {[
                  [130, 38, "I · Nghiên cứu"],
                  [192, 76, "A"],
                  [168, 136, "S"],
                  [130, 174, "E"],
                  [76, 141, "C"],
                  [72, 76, "R"],
                ].map(([cx, cy], idx) => (
                  <circle key={idx} cx={Number(cx)} cy={Number(cy)} r="4" fill="#FDE68A" />
                ))}
                <text x="130" y="18" textAnchor="middle" fill="#E2E8F0" fontSize="10" fontWeight="700">I · Nghiên cứu</text>
                <text x="214" y="72" textAnchor="start" fill="#94A3B8" fontSize="10" fontWeight="700">A · Nghệ thuật</text>
                <text x="214" y="156" textAnchor="start" fill="#94A3B8" fontSize="10" fontWeight="700">S · Xã hội</text>
                <text x="130" y="210" textAnchor="middle" fill="#94A3B8" fontSize="10" fontWeight="700">E · Quản lý</text>
                <text x="46" y="156" textAnchor="end" fill="#94A3B8" fontSize="10" fontWeight="700">C · Nghiệp vụ</text>
                <text x="46" y="72" textAnchor="end" fill="#E2E8F0" fontSize="10" fontWeight="700">R · Thực tế</text>
              </svg>
            </div>

            <div className={styles.pillRow}>
              <Link href="/trac-nghiem" className={styles.filterChip}>
                Holland RIASEC (60 câu) <LuArrowUpRight className="size-3.5" aria-hidden />
              </Link>
              <Link href="/trac-nghiem/big-five" className={styles.filterChip}>
                Tính cách Big Five <LuArrowUpRight className="size-3.5" aria-hidden />
              </Link>
            </div>

            <Link href="/trac-nghiem" className={styles.cardAction}>
              Khởi động bài trắc nghiệm hướng nghiệp <LuArrowRight className="size-4" aria-hidden />
            </Link>
          </article>

          {/* 2. Khối 2x1: Đài quan sát Đại học, Học viện & Cao đẳng */}
          <article className={cn(styles.card, styles.span2x1)} onMouseMove={updateSpotlight}>
            <span className={styles.cardTag}>
              <LuGraduationCap className="size-3.5" aria-hidden />
              Danh mục Toàn quốc · Đầy đủ Logo &amp; Bậc đào tạo
            </span>
            <h3 className={styles.cardTitle}>
              Đài quan sát {schoolCount.toLocaleString("vi-VN")} trường Đại học, Học viện &amp; Cao đẳng
            </h3>
            <p className={styles.cardDesc}>
              Tra cứu theo vùng miền, công lập – tư thục – quốc tế và tách bạch rõ ràng giữa bậc Đại học và hệ Cao đẳng trên toàn quốc.
            </p>

            <div className={styles.statPills}>
              <div className={styles.statBox}>
                <span className={styles.statNumber}>{universityCount.toLocaleString("vi-VN")}</span>
                <span className={styles.statLabel}>Đại học &amp; Học viện</span>
              </div>
              <div className={styles.statBox}>
                <span className={styles.statNumber}>{collegeCount.toLocaleString("vi-VN")}</span>
                <span className={styles.statLabel}>Trường Cao đẳng</span>
              </div>
              <div className={styles.statBox}>
                <span className={styles.statNumber}>{majorCount.toLocaleString("vi-VN")}</span>
                <span className={styles.statLabel}>Ngành đào tạo</span>
              </div>
            </div>

            <div className={styles.pillRow}>
              <Link href="/truong?level=dai-hoc" className={styles.filterChip}>
                Lọc Đại học &amp; Học viện
              </Link>
              <Link href="/truong?level=cao-dang" className={styles.filterChip}>
                Lọc {collegeCount.toLocaleString("vi-VN")} trường Cao đẳng
              </Link>
            </div>
          </article>

          {/* 3. Khối 1x1: Xu hướng điểm chuẩn nhiều năm */}
          <article className={cn(styles.card, styles.span1x1Gold)} onMouseMove={updateSpotlight}>
            <span className={styles.cardTag}>
              <LuTrendingUp className="size-3.5" aria-hidden />
              Biến động Đa năm
            </span>
            <h3 className={styles.cardTitle}>Quỹ đạo điểm chuẩn</h3>
            <p className={styles.cardDesc}>
              Theo dõi lịch sử điểm chuẩn THPT, học bạ, ĐGNL HSA/V-ACT và ĐGTD TSA qua từng mùa tuyển sinh.
            </p>
            <svg viewBox="0 0 200 56" className="mt-4 h-12 w-full" aria-hidden="true">
              <path
                d="M 8 44 Q 52 38, 86 26 T 152 20 T 192 10"
                fill="none"
                stroke="#F5C451"
                strokeWidth="2.5"
                strokeLinecap="round"
              />
              <circle cx="86" cy="26" r="3.5" fill="#96D962" />
              <circle cx="152" cy="20" r="3.5" fill="#38BDF8" />
              <circle cx="192" cy="10" r="4.5" fill="#FDE68A" />
            </svg>
            <Link href="/xu-huong-diem-chuan" className={styles.cardAction}>
              Xem biểu đồ xu hướng <LuArrowUpRight className="size-4" aria-hidden />
            </Link>
          </article>

          {/* 4. Khối 1x1: Bàn cân so sánh trường & ngành */}
          <article className={styles.card} onMouseMove={updateSpotlight}>
            <span className={styles.cardTag}>
              <LuScale className="size-3.5" aria-hidden />
              Đối chiếu Định lượng
            </span>
            <h3 className={styles.cardTitle}>So sánh đối kháng</h3>
            <p className={styles.cardDesc}>
              Đặt cạnh nhau các trường hoặc lên tới {programCount.toLocaleString("vi-VN")} chương trình theo học phí VNĐ, chỉ tiêu và tổ hợp môn.
            </p>
            <Link href="/so-sanh" className={styles.cardAction}>
              Mở bàn cân so sánh <LuArrowUpRight className="size-4" aria-hidden />
            </Link>
          </article>

          {/* 5. Thanh điều khiển toàn chiều ngang: Trợ lý AI Tư vấn Tuyển sinh 24/7 */}
          <article className={cn(styles.card, styles.spanFull)} onMouseMove={updateSpotlight}>
            <div className={styles.aiRow}>
              <div>
                <span className={styles.cardTag}>
                  <LuSparkles className="size-3.5" aria-hidden />
                  Trợ lý AI Học thuật · Truy xuất Dữ liệu Thực
                </span>
                <h3 className={styles.cardTitle}>
                  Trò chuyện trực tiếp cùng Hoa tiêu AI về điểm số, tổ hợp môn &amp; học phí
                </h3>
                <p className={styles.cardDesc}>
                  Phân tích đa tiêu chí từ cơ sở dữ liệu tuyển sinh thực tế — gợi ý ngay nhóm trường An toàn, Vừa sức và Thử sức sát với điểm của bạn.
                </p>
              </div>

              <div className={styles.pillRow}>
                <Link href="/chuong-trinh" className={styles.filterChip}>
                  Tra cứu {programCount.toLocaleString("vi-VN")} chương trình <LuArrowRight className="size-3.5" aria-hidden />
                </Link>
                <Link
                  href="/tro-ly"
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-gradient-to-r from-[#57D061] to-[#96D962] px-5 py-2.5 text-xs font-extrabold text-[#042224] shadow-[0_8px_24px_rgba(87,208,97,0.32)] transition-transform hover:-translate-y-0.5"
                >
                  Hỏi Trợ lý AI ngay <LuArrowUpRight className="size-4" aria-hidden />
                </Link>
              </div>
            </div>
          </article>
        </div>
      </div>
    </section>
  );
}
