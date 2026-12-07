"use client";

/**
 * Lộ trình 4 bước ở trang chủ: cho người mới biết nên làm gì tiếp theo.
 * Trạng thái lấy trực tiếp từ dữ liệu tài khoản đang đồng bộ.
 */
import Link from "next/link";
import {
  LuArrowRight,
  LuBookOpen,
  LuBot,
  LuCircleCheck,
  LuScale,
  PhCompassRose,
  type PremiumIcon,
} from "@/components/ui/icons";
import { IconMedallion, type MedallionTone } from "@/components/ui/icon-medallion";
import { cn } from "@/lib/cn";
import { useTrovio } from "@/stores/trovio-store";
import { buttonClass } from "@/components/ui/button";

type Step = {
  key: string;
  title: string;
  desc: string;
  href: string;
  cta: string;
  done: boolean;
  icon: PremiumIcon;
  tone: MedallionTone;
};

export function JourneySteps() {
  const {
    riasec,
    favoriteSchools,
    favoriteMajors,
    savedSchoolComparisons,
    savedMajorComparisons,
    hydrated,
    user,
  } = useTrovio();

  const steps: Step[] = [
    {
      key: "quiz",
      title: "Khám phá sở thích",
      desc: "Làm trắc nghiệm Holland RIASEC hoặc Big Five OCEAN.",
      href: "/trac-nghiem",
      cta: "Làm trắc nghiệm",
      done: Boolean(riasec),
      icon: PhCompassRose,
      tone: "emerald",
    },
    {
      key: "explore",
      title: "Lưu trường & ngành",
      desc: "Đánh dấu các trường đại học và ngành đào tạo quan tâm.",
      href: "/nganh",
      cta: "Xem ngành",
      done: favoriteSchools.length + favoriteMajors.length > 0,
      icon: LuBookOpen,
      tone: "forest",
    },
    {
      key: "compare",
      title: "So sánh trực quan",
      desc: "Đối chiếu học phí, chỉ tiêu và điểm chuẩn nhiều năm.",
      href: "/so-sanh",
      cta: "Mở so sánh",
      done: savedSchoolComparisons.length + savedMajorComparisons.length > 0,
      icon: LuScale,
      tone: "amber",
    },
    {
      key: "ai",
      title: "Tư vấn cùng Trợ lý AI",
      desc: "Giải đáp quy chế tuyển sinh và gợi ý ngành sát hồ sơ.",
      href: "/tro-ly",
      cta: "Hỏi Trợ lý AI",
      done: Boolean(user),
      icon: LuBot,
      tone: "teal",
    },
  ];
  const totalSteps = steps.length;
  const doneCount = hydrated ? steps.filter((s) => s.done).length : 0;
  const next = hydrated ? steps.find((s) => !s.done) : steps[0];
  const nextIndex = next ? steps.indexOf(next) : -1;

  return (
    <section aria-labelledby="lo-trinh-title" className="container-page pt-10">
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-card md:p-6">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 id="lo-trinh-title" className="text-lg font-bold text-slate-900 md:text-xl">
              Lộ trình chọn ngành của bạn
            </h2>
            <p className="mt-0.5 text-sm text-slate-600" aria-live="polite">
              {!hydrated
                ? "Đang tải tiến độ…"
                : next
                  ? `Bước ${nextIndex + 1}/${totalSteps}: ${next.title.toLowerCase()}`
                  : `Đã hoàn thành ${totalSteps} bước định hướng cốt lõi trên Trovio.`}
            </p>
          </div>
          {next && (
            <Link href={next.href} className={buttonClass({ size: "sm" })}>
              {next.cta} <LuArrowRight className="size-4" aria-hidden />
            </Link>
          )}
        </div>
        <div
          className="mt-4 h-2 overflow-hidden rounded-full bg-slate-100"
          role="progressbar"
          aria-label="Tiến độ lộ trình"
          aria-valuemin={0}
          aria-valuemax={totalSteps}
          aria-valuenow={doneCount}
        >
          <div
            className="h-full rounded-full bg-primary-600 transition-[width]"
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
                    "group flex h-full gap-3 rounded-xl border p-3.5 transition-all",
                    current
                      ? "border-primary-600 bg-primary-50/70 shadow-xs"
                      : "border-slate-200 hover:border-primary-300 hover:shadow-xs",
                  )}
                >
                  <IconMedallion
                    icon={hydrated && s.done ? LuCircleCheck : s.icon}
                    tone={hydrated && s.done ? "emerald" : current ? "lime" : s.tone}
                    size="sm"
                    className="size-9 rounded-xl"
                  />
                  <span className="min-w-0">
                    <span className="block text-sm font-semibold text-slate-900">
                      {s.title}
                      {hydrated && s.done && <span className="sr-only"> (đã xong)</span>}
                    </span>
                    <span className="mt-0.5 block text-[13px] leading-snug text-slate-600">{s.desc}</span>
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
