"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { LuChevronLeft, LuChevronRight, LuPause, LuPlay } from "react-icons/lu";
import styles from "./about-animations.module.css";
import { cn } from "@/lib/cn";

const COLLAGE_SPEED_PX_PER_SEC = 52;

function CollageTile({
  src,
  alt,
  sizes,
  priority = false,
  className,
}: {
  src: string;
  alt: string;
  sizes: string;
  priority?: boolean;
  className?: string;
}) {
  return (
    <div className={cn(styles.collageTile, className)}>
      <Image
        src={src}
        alt={alt}
        fill
        priority={priority}
        loading={priority ? undefined : "eager"}
        sizes={sizes}
        className={styles.collagePhoto}
      />
    </div>
  );
}

export function AboutBannerCenter() {
  const [paused, setPaused] = useState(false);
  const [hovered, setHovered] = useState(false);
  const trackRef = useRef<HTMLDivElement>(null);
  const groupRef = useRef<HTMLDivElement>(null);
  const offsetRef = useRef(0);
  const pausedRef = useRef(false);

  pausedRef.current = paused || hovered;

  useEffect(() => {
    const track = trackRef.current;
    const firstGroup = groupRef.current;
    if (!track || !firstGroup) return;

    let groupWidth = firstGroup.offsetWidth;
    const ro = new ResizeObserver(() => {
      groupWidth = firstGroup.offsetWidth;
      if (groupWidth > 0) offsetRef.current %= groupWidth;
    });
    ro.observe(firstGroup);

    let rafId = 0;
    let lastTime = performance.now();

    const step = (now: number) => {
      const dt = Math.min(now - lastTime, 64);
      lastTime = now;

      if (!pausedRef.current && groupWidth > 0) {
        offsetRef.current += (dt / 1000) * COLLAGE_SPEED_PX_PER_SEC;
        if (offsetRef.current >= groupWidth) offsetRef.current %= groupWidth;
        track.style.transform = `translate3d(${-offsetRef.current}px, 0, 0)`;
      }
      rafId = window.requestAnimationFrame(step);
    };

    rafId = window.requestAnimationFrame(step);
    return () => {
      window.cancelAnimationFrame(rafId);
      ro.disconnect();
    };
  }, []);

  return (
    <section className={styles.collageSection} aria-labelledby="about-key-title">
      <div
        className={styles.collageBleed}
        onMouseEnter={() => setHovered(true)}
        onMouseLeave={() => setHovered(false)}
        onFocusCapture={() => setHovered(true)}
        onBlurCapture={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget as Node)) setHovered(false);
        }}
      >
        <div ref={trackRef} className={styles.collageMarqueeTrack}>
          {[0, 1].map((copy) => {
            const isClone = copy === 1;
            return (
              <div
                key={copy}
                ref={copy === 0 ? groupRef : undefined}
                className={styles.collageGroup}
                aria-hidden={isClone || undefined}
              >
                {/* Cột 1: 2 ảnh xếp chồng */}
                <div className={cn(styles.collageColStack, styles.collageColStackWidth)}>
                  <CollageTile
                    src="/images/about/students-volunteer.jpg"
                    alt={isClone ? "" : "Nhóm sinh viên tình nguyện và học sinh cùng chụp ảnh tại khuôn viên trường"}
                    sizes="(max-width: 768px) 220px, 360px"
                    priority={!isClone}
                  />
                  <CollageTile
                    src="/images/about/students-guidance.webp"
                    alt={isClone ? "" : "Học sinh trao đổi lựa chọn ngành học cùng cố vấn"}
                    sizes="(max-width: 768px) 220px, 360px"
                    priority={!isClone}
                  />
                </div>

                {/* Cột 2: Ảnh dọc toàn chiều cao */}
                <CollageTile
                  src="/images/about/students-campus.webp"
                  alt={isClone ? "" : "Nhóm học sinh khám phá khuôn viên đại học trong nắng"}
                  sizes="(max-width: 768px) 260px, 430px"
                  priority={!isClone}
                  className={styles.collageColTallWidth}
                />

                {/* Cột 3: Ảnh lớn rộng toàn chiều cao */}
                <CollageTile
                  src="/images/about/students-workshop.jpg"
                  alt={isClone ? "" : "Buổi chia sẻ định hướng ngành học và phương thức tuyển sinh"}
                  sizes="(max-width: 768px) 300px, 500px"
                  priority={!isClone}
                  className={styles.collageColWideWidth}
                />

                {/* Cột 4: 2 ảnh xếp chồng */}
                <div className={cn(styles.collageColStack, styles.collageColStackWidth)}>
                  <CollageTile
                    src="/images/about/students-planning.webp"
                    alt={isClone ? "" : "Hai học sinh cùng lập kế hoạch tuyển sinh trên máy tính bảng"}
                    sizes="(max-width: 768px) 220px, 360px"
                  />
                  <CollageTile
                    src="/images/about/students-library.jpg"
                    alt={isClone ? "" : "Học sinh cùng ôn tập và tìm hiểu thông tin tại thư viện"}
                    sizes="(max-width: 768px) 220px, 360px"
                  />
                </div>
              </div>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => setPaused((v) => !v)}
          aria-label={paused ? "Tiếp tục chạy banner ảnh" : "Tạm dừng banner ảnh"}
          aria-pressed={paused}
          className={styles.collageToggle}
        >
          {paused ? <LuPlay className="size-3.5" aria-hidden /> : <LuPause className="size-3.5" aria-hidden />}
          <span>{paused ? "Tiếp tục" : "Tạm dừng"}</span>
        </button>
      </div>

      <h2 id="about-key-title" className="sr-only">
        Không gian hoạt động học tập và hướng nghiệp cùng Trovio
      </h2>
    </section>
  );
}

/* Port từ cặp slider slider-nav + slider-x của dungmori:
 * nav = các năm dạng TEXT + chevron hai bên (slick pull-left/pull-right, top:25%),
 * bấm năm → nhảy slide nội dung; autoplay 3.5s. */

export function AboutTimelineNav({
  milestones,
  active,
  onSelect,
}: {
  milestones: ReadonlyArray<{ year: string }>;
  active: number;
  onSelect: (index: number) => void;
}) {
  const stripRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const strip = stripRef.current;
    const chip = strip?.querySelector<HTMLElement>(`[data-index="${active}"]`);
    if (!strip || !chip) return;
    const target = chip.offsetLeft - strip.clientWidth / 2 + chip.clientWidth / 2;
    strip.scrollTo({ left: Math.max(0, target), behavior: "smooth" });
  }, [active]);

  return (
    <div className="relative">
      <div ref={stripRef} className={cn("flex items-center gap-8 overflow-x-auto py-3 lg:justify-center", styles.navStrip)} role="tablist" aria-label="Chọn mốc thời gian">
        {milestones.map((item, index) => (
          <button
            key={item.year}
            data-index={index}
            type="button"
            role="tab"
            aria-selected={index === active}
            onClick={() => onSelect(index)}
            className={cn(
              "shrink-0 cursor-pointer text-base font-extrabold tracking-wide whitespace-nowrap transition-colors sm:text-lg",
              index === active ? "text-[#073A3B]" : "text-slate-400 hover:text-[#287E29]",
            )}
          >
            {item.year}
            <span className={cn("mx-auto mt-2 block h-1 w-full origin-center rounded-full transition-transform", index === active ? "scale-x-100 bg-gradient-to-r from-[#073A3B] via-[#57D061] to-[#96D962]" : "scale-x-0 bg-[#CFDFE2]")} aria-hidden />
          </button>
        ))}
      </div>

      {/* chevron pull-left / pull-right — top 25% như CSS gốc */}
      <span className="pointer-events-none absolute top-1/2 left-0 hidden size-8 -translate-y-1/2 items-center justify-center bg-gradient-to-r from-white to-transparent text-slate-400 sm:flex" aria-hidden>
        <LuChevronLeft className="size-5" />
      </span>
      <span className="pointer-events-none absolute top-1/2 right-0 hidden size-8 -translate-y-1/2 items-center justify-center bg-gradient-to-l from-white to-transparent text-slate-400 sm:flex" aria-hidden>
        <LuChevronRight className="size-5" />
      </span>
    </div>
  );
}

/* Wrapper reveal-on-scroll cho từng section (IntersectionObserver). */
export function Reveal({ children, className }: { children: React.ReactNode; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (
      typeof IntersectionObserver === "undefined" ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches ||
      el.getBoundingClientRect().top < window.innerHeight + 120
    ) {
      setVisible(true);
      return;
    }
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setVisible(true);
          observer.disconnect();
        }
      },
      { rootMargin: "120px 0px", threshold: 0 },
    );
    observer.observe(el);
    const fallbackTimer = window.setTimeout(() => setVisible(true), 800);
    return () => {
      window.clearTimeout(fallbackTimer);
      observer.disconnect();
    };
  }, []);

  return (
    <div ref={ref} className={cn(className, styles.reveal, visible && styles.revealVisible)}>
      {children}
    </div>
  );
}
