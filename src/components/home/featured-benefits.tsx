"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  LuArrowUpRight,
  LuBot,
  LuBuilding2,
  LuChartSpline,
  LuGraduationCap,
  LuScale,
  PhCompassRose,
} from "@/components/ui/icons";
import { IconMedallion, type MedallionTone } from "@/components/ui/icon-medallion";
import { cn } from "@/lib/cn";
import styles from "./featured-benefits.module.css";

const BRANCH_BENEFITS = [
  {
    id: "riasec",
    side: "left" as const,
    tag: "NHÁNH 01",
    icon: PhCompassRose,
    tone: "emerald" as MedallionTone,
    title: "Hiểu sở thích nghề nghiệp",
    description: "Làm trắc nghiệm Holland RIASEC 60 câu để xem Bản đồ Holland, chân dung nghề nghiệp và ngành học phù hợp với bạn.",
    href: "/trac-nghiem",
    action: "Làm trắc nghiệm",
  },
  {
    id: "trends",
    side: "left" as const,
    tag: "NHÁNH 02",
    icon: LuChartSpline,
    tone: "amber" as MedallionTone,
    title: "Xu hướng điểm chuẩn",
    description: "Theo dõi biến động điểm chuẩn nhiều năm theo từng trường, ngành và phương thức xét tuyển.",
    href: "/xu-huong-diem-chuan",
    action: "Xem xu hướng",
  },
  {
    id: "schools",
    side: "left" as const,
    tag: "NHÁNH 03",
    icon: LuBuilding2,
    tone: "forest" as MedallionTone,
    title: "Tra cứu trường đại học",
    description: "Xem thông tin tổng quan, cơ sở đào tạo, học phí và ngưỡng điểm chuẩn nhiều năm.",
    href: "/truong",
    action: "Tìm trường",
  },
  {
    id: "majors",
    side: "right" as const,
    tag: "NHÁNH 04",
    icon: LuGraduationCap,
    tone: "teal" as MedallionTone,
    title: "Khám phá & lọc ngành học",
    description: "Lọc nhanh ngành đào tạo theo điểm chuẩn, tổ hợp môn, khu vực và mức học phí.",
    href: "/nganh",
    action: "Tìm ngành",
  },
  {
    id: "compare",
    side: "right" as const,
    tag: "NHÁNH 05",
    icon: LuScale,
    tone: "violet" as MedallionTone,
    title: "So sánh trường & ngành",
    description: "Đặt cạnh nhau tối đa 4 lựa chọn để đối chiếu học phí, chỉ tiêu và xu hướng điểm.",
    href: "/so-sanh",
    action: "So sánh ngay",
  },
  {
    id: "assistant",
    side: "right" as const,
    tag: "NHÁNH 06",
    icon: LuBot,
    tone: "dark" as MedallionTone,
    title: "Trợ lý AI tư vấn 24/7",
    description: "Hỏi đáp nhanh về quy chế tuyển sinh, chọn tổ hợp, gợi ý ngành và giải đáp thắc mắc.",
    href: "/tro-ly",
    action: "Hỏi trợ lý AI",
  },
] as const;

// 6 đường nhánh cong mượt mọc từ bóng đèn trung tâm (600, 285) tỏa ra 6 thẻ trái/phải
const BRANCH_PATHS = [
  "M 555 245 C 468 235, 435 95, 340 95",
  "M 548 282 C 460 282, 430 285, 340 285",
  "M 555 320 C 468 335, 435 475, 340 475",
  "M 645 245 C 732 235, 765 95, 860 95",
  "M 652 282 C 740 282, 770 285, 860 285",
  "M 645 320 C 732 335, 765 475, 860 475",
] as const;

export function FeaturedBenefits() {
  const sectionRef = useRef<HTMLElement>(null);
  const pathRefs = useRef<(SVGPathElement | null)[]>([]);
  const pulseRefs = useRef<(SVGCircleElement | null)[]>([]);
  const filamentRef = useRef<SVGPathElement>(null);
  const haloRef = useRef<HTMLDivElement>(null);

  const [lit, setLit] = useState(true);
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const [replaySeed, setReplaySeed] = useState(0);

  const litRef = useRef(lit);
  litRef.current = lit;

  useEffect(() => {
    const paths = pathRefs.current;
    const lengths = paths.map((p) => (p ? p.getTotalLength() : 0));

    paths.forEach((p, idx) => {
      if (!p) return;
      const len = lengths[idx];
      p.style.strokeDasharray = `${len}`;
      p.style.strokeDashoffset = litRef.current ? `${len}` : `${len}`;
    });

    let rafId = 0;
    const startTime = performance.now();

    const animate = (now: number) => {
      const elapsedSec = (now - startTime) / 1000;
      const isLit = litRef.current;

      // 1. Nhịp thở phát sáng cho bóng đèn đen & dây tóc
      const breathe = 0.78 + 0.22 * Math.sin(elapsedSec * 2.4);
      if (haloRef.current) {
        haloRef.current.style.opacity = isLit ? String(0.72 + 0.28 * Math.sin(elapsedSec * 2.1)) : "0.08";
        haloRef.current.style.transform = isLit
          ? `scale(${0.96 + 0.08 * Math.sin(elapsedSec * 2.1)})`
          : "scale(0.84)";
      }
      if (filamentRef.current) {
        filamentRef.current.style.opacity = isLit ? String(breathe) : "0.22";
      }

      // 2. Mọc nhánh từ bóng đèn (stagger 0.09s mỗi nhánh) + hạt sáng chạy dọc nhánh
      paths.forEach((p, idx) => {
        const len = lengths[idx];
        const orb = pulseRefs.current[idx];
        if (!p || len <= 0) return;

        if (!isLit) {
          p.style.strokeDashoffset = `${len}`;
          if (orb) orb.style.opacity = "0";
          return;
        }

        const delay = idx * 0.08;
        const growProgress = Math.min(1, Math.max(0, (elapsedSec - delay) / 0.85));
        const eased = 1 - Math.pow(1 - growProgress, 3);
        p.style.strokeDashoffset = `${len * (1 - eased)}`;

        if (orb) {
          if (growProgress >= 1) {
            const travel = ((elapsedSec * 0.42 + idx * 0.17) % 1);
            const pt = p.getPointAtLength(len * travel);
            orb.setAttribute("cx", String(pt.x));
            orb.setAttribute("cy", String(pt.y));
            orb.style.opacity = String(Math.sin(travel * Math.PI));
          } else {
            orb.style.opacity = "0";
          }
        }
      });

      rafId = window.requestAnimationFrame(animate);
    };

    rafId = window.requestAnimationFrame(animate);
    return () => window.cancelAnimationFrame(rafId);
  }, [replaySeed]);

  const leftBenefits = BRANCH_BENEFITS.slice(0, 3);
  const rightBenefits = BRANCH_BENEFITS.slice(3, 6);

  const toggleBulb = () => {
    setLit((prev) => {
      const next = !prev;
      if (next) setReplaySeed((s) => s + 1);
      return next;
    });
  };

  return (
    <section
      ref={sectionRef}
      className={styles.section}
      aria-labelledby="featured-benefits-title"
    >
      <div className="container-page">
        <header className={styles.header}>
          <span>HỆ SINH THÁI TROVIO</span>
          <h2 id="featured-benefits-title">Một điểm chạm, mở nhiều hướng đi</h2>
        </header>

        <div className={styles.mindmapStage}>
          {/* Mạng lưới nhánh SVG mọc từ bóng đèn đen (Desktop >= 1024px) */}
          <svg
            viewBox="0 0 1200 570"
            preserveAspectRatio="none"
            className={styles.branchesSvg}
            aria-hidden="true"
          >
            <defs>
              <linearGradient id="branch-glow-grad" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="#1D9BF0" />
                <stop offset="52%" stopColor="#EAB308" />
                <stop offset="100%" stopColor="#061B42" />
              </linearGradient>
              <filter id="orb-soft-glow" x="-50%" y="-50%" width="200%" height="200%">
                <feGaussianBlur stdDeviation="3.5" result="blur" />
                <feMerge>
                  <feMergeNode in="blur" />
                  <feMergeNode in="SourceGraphic" />
                </feMerge>
              </filter>
            </defs>

            {/* Nền mờ tĩnh giữ định hướng cho từng nhánh */}
            {BRANCH_PATHS.map((d, idx) => (
              <path
                key={`guide-${BRANCH_BENEFITS[idx].id}`}
                d={d}
                fill="none"
                stroke="#cbd5e1"
                strokeWidth="1.5"
                strokeDasharray="4 6"
                opacity="0.65"
              />
            ))}

            {/* Các nhánh chính mọc sống động từ bóng đèn */}
            {BRANCH_PATHS.map((d, idx) => {
              const active = hoveredIdx === idx;
              return (
                <g key={BRANCH_BENEFITS[idx].id}>
                  <path
                    ref={(el) => {
                      pathRefs.current[idx] = el;
                    }}
                    d={d}
                    fill="none"
                    stroke={active ? "#f59e0b" : "url(#branch-glow-grad)"}
                    strokeWidth={active ? "3.2" : "2.2"}
                    strokeLinecap="round"
                    opacity={active ? "1" : "0.86"}
                  />
                  <circle
                    ref={(el) => {
                      pulseRefs.current[idx] = el;
                    }}
                    r={active ? "6.5" : "4.8"}
                    fill={active ? "#ff6531" : "#1D9BF0"}
                    filter="url(#orb-soft-glow)"
                    opacity="0"
                  />
                </g>
              );
            })}
          </svg>

          <div className={styles.layout}>
            {/* 3 nhánh giới thiệu bên trái */}
            <div className={styles.cards}>
              {leftBenefits.map((benefit, idx) => (
                <BenefitCard
                  key={benefit.id}
                  benefit={benefit}
                  active={hoveredIdx === idx}
                  onHoverChange={(hover) => setHoveredIdx(hover ? idx : null)}
                />
              ))}
            </div>

            {/* Trung tâm: Bóng đèn màu đen phát sáng + nút bật/tắt */}
            <div className={styles.bulbColumn}>
              <button
                type="button"
                onClick={toggleBulb}
                aria-pressed={lit}
                aria-label={lit ? "Bóng đèn đang phát sáng — nhấn để tắt hoặc thắp lại" : "Bật sáng bóng đèn ý tưởng"}
                className={styles.bulbButton}
              >
                <div ref={haloRef} className={styles.bulbHalo} aria-hidden="true" />

                <svg viewBox="0 0 240 280" fill="none" className={styles.bulbSvg} aria-hidden="true">
                  <defs>
                    {/* Thân bóng đèn màu đen obsidian */}
                    <radialGradient id="obsidian-bulb-grad" cx="42%" cy="34%" r="64%">
                      <stop offset="0%" stopColor="#334155" />
                      <stop offset="48%" stopColor="#0f172a" />
                      <stop offset="100%" stopColor="#020617" />
                    </radialGradient>
                    {/* Ánh sáng tỏa bên trong bóng đèn đen */}
                    <radialGradient id="inner-core-glow" cx="50%" cy="46%" r="48%">
                      <stop offset="0%" stopColor="#fde68a" stopOpacity="0.95" />
                      <stop offset="42%" stopColor="#f59e0b" stopOpacity="0.45" />
                      <stop offset="100%" stopColor="#0f172a" stopOpacity="0" />
                    </radialGradient>
                    <linearGradient id="metal-base-grad" x1="88" y1="192" x2="152" y2="245" gradientUnits="userSpaceOnUse">
                      <stop stopColor="#475569" />
                      <stop offset="0.5" stopColor="#1e293b" />
                      <stop offset="1" stopColor="#0f172a" />
                    </linearGradient>
                  </defs>

                  {/* Tia sáng tỏa quanh bóng đèn đen */}
                  <g
                    stroke={lit ? "#f59e0b" : "#94a3b8"}
                    strokeWidth="3"
                    strokeLinecap="round"
                    opacity={lit ? "0.9" : "0.25"}
                  >
                    <line x1="120" y1="10" x2="120" y2="26" />
                    <line x1="42" y1="42" x2="54" y2="54" />
                    <line x1="198" y1="42" x2="186" y2="54" />
                    <line x1="16" y1="112" x2="32" y2="112" />
                    <line x1="208" y1="112" x2="224" y2="112" />
                    <line x1="40" y1="176" x2="52" y2="165" />
                    <line x1="200" y1="176" x2="188" y2="165" />
                  </g>

                  {/* Bầu bóng đèn màu đen mờ sang trọng */}
                  <path
                    d="M77 156C55 139 46 117 48 93C52 54 83 32 120 32C159 32 190 58 192 97C193 121 182 141 163 156C151 166 147 175 147 189H93C93 175 88 165 77 156Z"
                    fill="url(#obsidian-bulb-grad)"
                    stroke={lit ? "#fbbf24" : "#334155"}
                    strokeWidth="2.5"
                  />

                  {/* Hào quang phát sáng rực bên trong vỏ đen */}
                  {lit && (
                    <ellipse
                      cx="120"
                      cy="108"
                      rx="56"
                      ry="58"
                      fill="url(#inner-core-glow)"
                    />
                  )}

                  {/* Viền phản chiếu thủy tinh đen */}
                  <path
                    d="M68 95C70 67 90 50 113 46"
                    stroke="#94a3b8"
                    strokeOpacity="0.32"
                    strokeWidth="4"
                    strokeLinecap="round"
                  />

                  {/* Dây tóc phát sáng & mọc mầm kết nối */}
                  <path
                    ref={filamentRef}
                    d="M106 188V132C106 118 92 114 96 102C100 90 112 96 114 108C116 92 124 92 126 108C128 96 140 90 144 102C148 114 134 118 134 132V188"
                    stroke={lit ? "#fde68a" : "#64748b"}
                    strokeWidth="4"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />

                  {/* Đuôi đui đèn kim loại tối */}
                  <rect x="91" y="191" width="58" height="11" rx="5.5" fill="url(#metal-base-grad)" />
                  <rect x="95" y="206" width="50" height="10" rx="5" fill="url(#metal-base-grad)" />
                  <rect x="100" y="220" width="40" height="9" rx="4.5" fill="#1e293b" />
                  <path d="M108 232H132L126 243H114L108 232Z" fill="#020617" />
                </svg>

                <span className={styles.bulbStatus}>
                  <span className={cn(styles.statusDot, lit ? styles.statusDotOn : styles.statusDotOff)} />
                  {lit ? "Đang thắp sáng 6 nhánh thông tin" : "Nhấn để thắp sáng bóng đèn"}
                </span>
              </button>

              <div className={styles.artCaption}>
                <span>TROVIO HUB</span>
                <strong>Khởi nguồn lựa chọn đúng.</strong>
              </div>
            </div>

            {/* 3 nhánh giới thiệu bên phải */}
            <div className={styles.cards}>
              {rightBenefits.map((benefit, idx) => {
                const branchIdx = idx + 3;
                return (
                  <BenefitCard
                    key={benefit.id}
                    benefit={benefit}
                    active={hoveredIdx === branchIdx}
                    onHoverChange={(hover) => setHoveredIdx(hover ? branchIdx : null)}
                  />
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

function BenefitCard({
  benefit,
  active,
  onHoverChange,
}: {
  benefit: (typeof BRANCH_BENEFITS)[number];
  active: boolean;
  onHoverChange: (hover: boolean) => void;
}) {
  return (
    <article
      className={cn("group", styles.card, active && styles.cardActive)}
      onMouseEnter={() => onHoverChange(true)}
      onMouseLeave={() => onHoverChange(false)}
      onFocus={() => onHoverChange(true)}
      onBlur={() => onHoverChange(false)}
    >
      <div className={cn(styles.cardTop, "justify-between gap-3")}>
        <IconMedallion icon={benefit.icon} tone={benefit.tone} size="md" />
        <span className={styles.tag}>{benefit.tag}</span>
      </div>
      <h3>{benefit.title}</h3>
      <p>{benefit.description}</p>
      <Link href={benefit.href}>
        {benefit.action}
        <LuArrowUpRight aria-hidden />
      </Link>
    </article>
  );
}
