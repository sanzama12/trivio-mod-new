"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { LuArrowUpRight, LuPause, LuPlay } from "react-icons/lu";
import { SchoolLogo } from "@/components/school/school-logo";
import styles from "./school-marquee.module.css";

type School = { id: string; name: string; code: string; slug: string; logoUrl: string | null; website?: string | null };

const SCROLL_SPEED_PX_PER_SEC = 72;

export function SchoolMarquee({ schools }: { schools: School[] }) {
  const [paused, setPaused] = useState(false);
  const [hovered, setHovered] = useState(false);
  const trackRef = useRef<HTMLDivElement>(null);
  const groupRef = useRef<HTMLDivElement>(null);
  const offsetRef = useRef(0);
  const pausedRef = useRef(false);

  pausedRef.current = paused || hovered;

  useEffect(() => {
    if (!schools.length) return;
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
        offsetRef.current += (dt / 1000) * SCROLL_SPEED_PX_PER_SEC;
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
  }, [schools.length]);

  if (!schools.length) return null;

  return (
    <div className={styles.strip} role="region" aria-label="Khám phá các trường trong danh mục Trovio">
      <p className={styles.heading}>
        KHÁM PHÁ CÁC TRƯỜNG<span>trong danh mục Trovio</span>
      </p>
      <div
        className={styles.viewport}
        data-paused={paused || hovered || undefined}
        onMouseEnter={() => setHovered(true)}
        onMouseLeave={() => setHovered(false)}
        onFocus={() => setHovered(true)}
        onBlur={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget as Node)) setHovered(false);
        }}
      >
        <div ref={trackRef} className={styles.track}>
          {[0, 1].map((copy) => (
            <div
              key={copy}
              ref={copy === 0 ? groupRef : undefined}
              className={styles.group}
              aria-hidden={copy === 1 ? true : undefined}
            >
              {schools.map((school) => (
                <Link
                  className={styles.school}
                  key={school.id}
                  href={`/truong/${school.slug}`}
                  title={school.name}
                  aria-label={school.name}
                  tabIndex={copy === 1 ? -1 : undefined}
                >
                  <SchoolLogo school={school} size="sm" className={styles.logo} />
                  <span>{school.code}</span>
                </Link>
              ))}
            </div>
          ))}
        </div>
      </div>
      <div className={styles.controls}>
        <button
          type="button"
          className={styles.pause}
          aria-label={paused ? "Tiếp tục chạy logo trường" : "Tạm dừng logo trường"}
          aria-pressed={paused}
          onClick={() => setPaused((value) => !value)}
        >
          {paused ? <LuPlay aria-hidden /> : <LuPause aria-hidden />}
        </button>
        <Link href="/truong" className={styles.more} aria-label="Xem tất cả trường">
          <LuArrowUpRight aria-hidden />
        </Link>
      </div>
    </div>
  );
}
