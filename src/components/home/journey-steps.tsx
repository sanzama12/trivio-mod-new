"use client";

/**
 * Lộ trình 4 bước ở trang chủ: cho người mới biết nên làm gì tiếp theo.
 * Trạng thái lấy từ dữ liệu đã lưu — không cần đăng nhập để thấy tiến độ.
 */
import Link from "next/link";
import { useEffect, useState } from "react";
import { LuArrowRight, LuCheck } from "react-icons/lu";
import { cn } from "@/lib/cn";
import { useTrovio } from "@/stores/trovio-store";

type Step = { key: string; title: string; desc: string; href: string; cta: string; done: boolean };

export function JourneySteps() {
  const { saved, wishlist, hydrated, user } = useTrovio();
  const [shared, setShared] = useState(false);

  useEffect(() => {
    if (!user) return setShared(false);
    let alive = true;
    fetch("/api/account/share")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => alive && setShared(!!d?.share))
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [user]);

  const steps: Step[] = [
    { key: "explore", title: "Định vị ngành học", desc: "Tra cứu ngành đào tạo & bản đồ chòm sao nghề nghiệp.", href: "/nganh", cta: "Xem ngành", done: saved.length > 0 },
    { key: "save", title: "Đối chiếu chương trình", desc: "So sánh học phí, chỉ tiêu và lịch sử điểm chuẩn nhiều năm.", href: "/chuong-trinh", cta: "Xem chương trình", done: saved.length > 0 },
    { key: "wishlist", title: "Sắp xếp bệ phóng nguyện vọng", desc: "Phân bổ các chương trình đã lưu theo 3 tầng an toàn.", href: "/da-luu", cta: "Lập nguyện vọng", done: wishlist.length > 0 },
    { key: "share", title: "Đồng hành cùng gia đình", desc: "Chia sẻ liên kết chỉ xem để trao đổi cùng phụ huynh, thầy cô.", href: "/da-luu", cta: "Chia sẻ", done: shared },
  ];
  const totalSteps = steps.length;
  const doneCount = hydrated ? steps.filter((s) => s.done).length : 0;
  const next = hydrated ? steps.find((s) => !s.done) : steps[0];
  const nextIndex = next ? steps.indexOf(next) : -1;

  return (
    <section aria-labelledby="lo-trinh-title" className="pt-4">
      <div className="rounded-2xl border border-white/10 bg-[#061E25]/90 p-5 text-slate-100 shadow-2xl backdrop-blur-xl md:p-6">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 id="lo-trinh-title" className="text-lg font-extrabold text-white md:text-xl">
              Nhật ký 4 chặng phóng tàu nguyện vọng
            </h2>
            <p className="mt-0.5 text-sm text-slate-300" aria-live="polite">
              {!hydrated
                ? "Đang đồng bộ tiến độ…"
                : next
                  ? `Chặng tiếp theo (${nextIndex + 1}/${totalSteps}): ${next.title.toLowerCase()}`
                  : `Đã hoàn tất đủ ${totalSteps} chặng chuẩn bị. Hãy rà soát lần cuối trước kỳ đăng ký!`}
            </p>
          </div>
          {next && (
            <Link
              href={next.href}
              className="inline-flex min-h-[40px] items-center gap-2 rounded-xl bg-gradient-to-r from-[#57D061] to-[#96D962] px-4 py-2 text-xs font-extrabold text-[#042224] transition-transform hover:-translate-y-0.5"
            >
              {next.cta} <LuArrowRight className="size-4" aria-hidden />
            </Link>
          )}
        </div>
        <div
          className="mt-4 h-2 overflow-hidden rounded-full bg-slate-800"
          role="progressbar"
          aria-label="Tiến độ lộ trình"
          aria-valuemin={0}
          aria-valuemax={totalSteps}
          aria-valuenow={doneCount}
        >
          <div
            className="h-full rounded-full bg-gradient-to-r from-[#F5C451] via-[#57D061] to-[#38BDF8] transition-[width]"
            style={{ width: `${(doneCount / totalSteps) * 100}%` }}
          />
        </div>
        <ol className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {steps.map((s, i) => {
            const current = hydrated && i === nextIndex;
            return (
              <li key={s.key}>
                <Link
                  href={s.href}
                  aria-current={current ? "step" : undefined}
                  className={cn(
                    "flex h-full gap-3 rounded-xl border p-3.5 transition-colors",
                    current
                      ? "border-[#96D962]/70 bg-[#57D061]/12"
                      : "border-white/10 bg-[#04141A]/75 hover:border-[#96D962]/40",
                  )}
                >
                  <span
                    aria-hidden
                    className={cn(
                      "flex size-7 shrink-0 items-center justify-center rounded-full text-xs font-extrabold tabular-nums",
                      hydrated && s.done
                        ? "bg-[#57D061] text-[#042224]"
                        : current
                          ? "bg-[#F5C451] text-[#042224]"
                          : "bg-slate-800 text-slate-300",
                    )}
                  >
                    {hydrated && s.done ? <LuCheck className="size-4" /> : i + 1}
                  </span>
                  <span className="min-w-0">
                    <span className="block text-sm font-bold text-white">
                      {s.title}
                      {hydrated && s.done && <span className="sr-only"> (đã xong)</span>}
                    </span>
                    <span className="mt-1 block text-[12.5px] leading-snug text-slate-300">{s.desc}</span>
                  </span>
                </Link>
              </li>
            );
          })}
        </ol>
      </div>
    </section>
  );
}
