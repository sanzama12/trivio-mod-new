"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { LuArrowRight, LuCircleCheck, LuMailCheck } from "@/components/ui/icons";
import { cn } from "@/lib/cn";
import { useToast } from "@/components/ui/toast";

const LEN = 6;

export function VerifyEmail({ email, next = "/" }: { email: string; next?: string }) {
  const router = useRouter();
  const toast = useToast();
  const [digits, setDigits] = useState<string[]>(Array(LEN).fill(""));
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [loading, setLoading] = useState(false);
  const [cooldown, setCooldown] = useState(60);
  const refs = useRef<(HTMLInputElement | null)[]>([]);

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  const setAt = (i: number, v: string) => {
    const clean = v.replace(/\D/g, "");
    if (clean.length > 1) {
      const nextDigits = clean.slice(0, LEN).split("");
      setDigits(Array.from({ length: LEN }, (_, k) => nextDigits[k] ?? ""));
      refs.current[Math.min(nextDigits.length, LEN - 1)]?.focus();
      return;
    }
    setDigits((d) => d.map((x, k) => (k === i ? clean : x)));
    setError(null);
    if (clean && i < LEN - 1) refs.current[i + 1]?.focus();
  };

  const code = digits.join("");
  const verify = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/auth/verify-email", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, code }),
      });
      const data = await res.json();
      if (res.ok && data.ok) {
        setDone(true);
        router.refresh();
      } else {
        setError(data.message ?? "Không xác thực được, vui lòng thử lại.");
      }
    } catch {
      setError("Không thể kết nối, vui lòng thử lại.");
    } finally {
      setLoading(false);
    }
  };

  if (done) {
    return (
      <div className="text-center text-[#041E42]">
        <span className="mx-auto flex size-15 items-center justify-center rounded-2xl border-2 border-[#041E42] bg-[#FFF000] text-[#041E42] shadow-[4px_4px_0_#041E42]">
          <LuCircleCheck className="size-8" aria-hidden />
        </span>
        <span className="mt-4 inline-flex rounded-full border-[1.5px] border-[#041E42] bg-[#E8F4FF] px-3 py-0.5 font-display text-xs font-black tracking-wider text-[#041E42] uppercase shadow-[2px_2px_0_#041E42]">
          KÍCH HOẠT THÀNH CÔNG
        </span>
        <h1 className="mt-3 font-display text-4xl leading-[1.05] font-black tracking-[-0.02em] text-[#041E42] uppercase">
          Email đã được xác thực!
        </h1>
        <p className="mt-2.5 text-sm font-medium text-[#354B6B]">
          Tài khoản của bạn đã được kích hoạt. Giờ bạn có thể lưu chương trình và lập danh sách nguyện vọng.
        </p>
        <Link
          href={next}
          className="mt-6 inline-flex min-h-[50px] w-full items-center justify-center gap-2 rounded-full border-2 border-[#041E42] bg-[#FFF000] px-6 font-display text-base font-black tracking-wider text-[#041E42] uppercase shadow-[4px_4px_0_#041E42] transition hover:-translate-x-px hover:-translate-y-px hover:bg-[#28A0FA] hover:text-white hover:shadow-[5px_5px_0_#041E42]"
        >
          Tiếp tục <LuArrowRight className="size-4" aria-hidden />
        </Link>
      </div>
    );
  }

  return (
    <div className="text-[#041E42]">
      <div className="flex items-center gap-3">
        <span className="flex size-12 shrink-0 items-center justify-center rounded-2xl border-2 border-[#041E42] bg-[#FFF000] text-[#041E42] shadow-[3px_3px_0_#041E42]">
          <LuMailCheck className="size-6" aria-hidden />
        </span>
        <span className="inline-flex rounded-full border-[1.5px] border-[#041E42] bg-[#E8F4FF] px-3 py-1 font-display text-xs font-black tracking-wider text-[#041E42] uppercase shadow-[2px_2px_0_#041E42]">
          MÃ OTP 6 CHỮ SỐ
        </span>
      </div>

      <h1 className="mt-4 font-display text-4xl leading-[1.05] font-black tracking-[-0.02em] text-[#041E42] uppercase">
        Xác thực email của bạn
      </h1>
      <p className="mt-2 text-sm font-medium leading-relaxed text-[#354B6B]">
        Chúng tôi đã gửi mã 6 chữ số đến{" "}
        <strong className="font-extrabold text-[#041E42]">{email || "email của bạn"}</strong>. Vui lòng nhập mã bên dưới.
      </p>

      <fieldset className="mt-5">
        <legend className="sr-only">Mã xác thực 6 chữ số</legend>
        <div className="flex justify-between gap-2 sm:justify-start sm:gap-2.5">
          {digits.map((d, i) => (
            <input
              key={i}
              ref={(el) => {
                refs.current[i] = el;
              }}
              value={d}
              inputMode="numeric"
              autoComplete={i === 0 ? "one-time-code" : "off"}
              maxLength={LEN}
              aria-label={`Chữ số ${i + 1}`}
              onChange={(e) => setAt(i, e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Backspace" && !d && i > 0) refs.current[i - 1]?.focus();
              }}
              className={cn(
                "size-11.5 rounded-xl border-2 text-center font-display text-2xl font-black text-[#041E42] transition focus:outline-none sm:size-13",
                error
                  ? "border-danger-500 bg-rose-50 shadow-[2px_2px_0_#ef4444]"
                  : d
                    ? "border-[#041E42] bg-[#FFF000] shadow-[3px_3px_0_#041E42]"
                    : "border-[#041E42] bg-[#F8FBFF] shadow-[2px_2px_0_rgb(4_30_66/0.16)] focus:bg-white focus:shadow-[3px_3px_0_#28A0FA]",
              )}
            />
          ))}
        </div>
      </fieldset>

      {error && (
        <p role="alert" className="mt-3 rounded-xl border-2 border-[#041E42] bg-rose-50 px-3 py-2 text-xs font-bold text-rose-800 shadow-[2px_2px_0_#041E42]">
          {error}
        </p>
      )}
      {code.length < LEN && (
        <p className="mt-3 text-xs font-semibold text-[#354B6B]">Nhập đủ 6 chữ số để kích hoạt tài khoản.</p>
      )}

      <button
        type="button"
        disabled={code.length < LEN || loading}
        onClick={verify}
        className="mt-5 inline-flex min-h-[50px] w-full cursor-pointer items-center justify-center gap-2 rounded-full border-2 border-[#041E42] bg-[#FFF000] px-6 font-display text-base font-black tracking-wider text-[#041E42] uppercase shadow-[4px_4px_0_#041E42] transition hover:-translate-x-px hover:-translate-y-px hover:bg-[#28A0FA] hover:text-white hover:shadow-[5px_5px_0_#041E42] disabled:cursor-not-allowed disabled:opacity-55"
      >
        {loading ? "Đang xác thực…" : "Xác thực tài khoản"} <LuArrowRight className="size-4" aria-hidden />
      </button>

      <div className="mt-5 flex flex-wrap items-center justify-between gap-2 text-xs font-semibold text-[#354B6B]">
        <span>
          Chưa nhận được mã?{" "}
          {cooldown > 0 ? (
            <strong className="font-bold text-[#041E42]">Gửi lại sau {cooldown}s</strong>
          ) : (
            <button
              type="button"
              className="cursor-pointer font-extrabold text-[#1582E6] underline underline-offset-3"
              onClick={async () => {
                try {
                  const res = await fetch("/api/auth/verify-email/resend", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ email }),
                  });
                  const data = await res.json().catch(() => ({}));
                  if (!res.ok || data.ok !== true) {
                    setError(data.message ?? "Không gửi lại được mã, vui lòng thử lại.");
                    return;
                  }
                  setCooldown(60);
                  setError(null);
                  toast("Đã gửi lại mã xác thực", "success");
                } catch {
                  setError("Không thể kết nối, vui lòng thử lại.");
                }
              }}
            >
              Gửi lại mã
            </button>
          )}
        </span>

        <Link href={next} className="font-extrabold text-[#041E42] hover:text-[#1582E6] hover:underline">
          Để sau →
        </Link>
      </div>

      <p className="mt-2.5 text-xs font-semibold text-[#354B6B]">
        Nhập sai địa chỉ?{" "}
        <Link
          href={`/dang-ky?next=${encodeURIComponent(next)}`}
          className="font-extrabold text-[#1582E6] underline underline-offset-3"
        >
          Đổi email khác
        </Link>
      </p>
    </div>
  );
}
