"use client";

import { useEffect, useState } from "react";

/**
 * Thanh loading ngang chuyển sắc xanh dương nhạt → vàng bee khi trang Ủng hộ khởi tạo.
 */
export function DonateLoadingBar() {
  const [progress, setProgress] = useState(18);
  const [done, setDone] = useState(false);

  useEffect(() => {
    const t1 = window.setTimeout(() => setProgress(74), 60);
    const t2 = window.setTimeout(() => setProgress(100), 260);
    const t3 = window.setTimeout(() => setDone(true), 680);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      window.clearTimeout(t3);
    };
  }, []);

  if (done) return null;

  return (
    <div
      aria-hidden="true"
      data-print-hide
      className={`pointer-events-none fixed inset-x-0 top-0 z-[90] h-1 overflow-hidden bg-[#E6F2FF]/80 transition-opacity duration-300 ${
        progress === 100 ? "opacity-0" : "opacity-100"
      }`}
    >
      <div
        className="relative h-full rounded-r-full bg-gradient-to-r from-[#1D9BF0] via-[#FFE600] to-[#FF6531] shadow-[0_0_14px_rgba(29, 155, 240,0.6)] transition-[width] duration-300 ease-out"
        style={{ width: `${progress}%` }}
      >
        <span className="absolute top-0 right-0 h-full w-10 bg-gradient-to-r from-transparent to-[#FFE5D6]" />
      </div>
    </div>
  );
}
