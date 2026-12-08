"use client";

import { cn } from "@/lib/cn";
import { buttonClass } from "@/components/ui/button";
import { useState, type MouseEvent } from "react";
import { isFirebaseConfigured, signInWithGoogleFirebase } from "@/lib/firebase";

export function GoogleIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 48" className={cn("size-[18px]", className)} aria-hidden>
      <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3c-1.6 4.7-6.1 8-11.3 8-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 13 4 4 13 4 24s9 20 20 20 20-9 20-20c0-1.3-.1-2.4-.4-3.5z" />
      <path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
      <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z" />
      <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
    </svg>
  );
}

/**
 * Liên kết (không phải nút) vì luồng OAuth cần điều hướng toàn trang tới /api/auth/google.
 * `next`: trang quay lại sau khi đăng nhập.
 */
export function GoogleButton({
  next,
  label = "Tiếp tục với Google",
  mode,
  onClick,
  onError,
  disabled = false,
}: {
  next: string;
  label?: string;
  mode?: "link";
  onClick?: () => void;
  onError?: (message: string) => void;
  disabled?: boolean;
}) {
  const [loading, setLoading] = useState(false);
  const useFirebase = isFirebaseConfigured();
  const qs = new URLSearchParams({ next });
  if (mode) qs.set("mode", mode);

  const runFirebaseSignIn = async () => {
    if (disabled || loading) return;
    onClick?.();
    onError?.("");
    setLoading(true);
    try {
      const idToken = await signInWithGoogleFirebase();
      const response = await fetch("/api/auth/firebase", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ idToken, next, mode: mode ?? "login" }),
      });
      const data = await response.json().catch(() => null);
      if (!response.ok || !data?.ok) throw new Error(data?.message ?? "Đăng nhập Google thất bại.");
      window.location.assign(data.redirect ?? next);
    } catch (error) {
      const code = (error as { code?: string })?.code;
      if (code === "auth/popup-closed-by-user" || code === "auth/cancelled-popup-request") return;
      if (
        code === "auth/unauthorized-domain" &&
        typeof window !== "undefined" &&
        window.location.hostname.endsWith(".vercel.app") &&
        window.location.hostname !== "triovo-main.vercel.app"
      ) {
        window.location.assign(
          `https://triovo-main.vercel.app${window.location.pathname}${window.location.search}`,
        );
        return;
      }
      const message =
        code === "auth/unauthorized-domain"
          ? "Tên miền này chưa được cấp quyền trong Firebase. Vui lòng mở qua tên miền chính https://triovo-main.vercel.app."
          : code === "auth/popup-blocked"
            ? "Trình duyệt đã chặn cửa sổ Google. Hãy cho phép cửa sổ bật lên."
            : error instanceof Error
              ? error.message
              : "Đăng nhập Google thất bại.";
      onError?.(message);
    } finally {
      setLoading(false);
    }
  };

  const sharedClassName = buttonClass({
    variant: "outline",
    full: true,
    className: cn(
      "rounded-full border-2 border-[#041E42] bg-white font-extrabold text-[#041E42] shadow-[3px_3px_0_#041E42] transition-all hover:-translate-x-px hover:-translate-y-px hover:bg-[#FFF000] hover:text-[#041E42] hover:shadow-[4px_4px_0_#041E42]",
      (disabled || loading) && "pointer-events-none opacity-60",
    ),
  });

  // Khi dùng Firebase Google Auth, luôn render <button type="button"> để tuyệt đối không bị điều hướng
  // nhầm sang /api/auth/google nếu người dùng bấm sớm khi trang vừa tải (trước khi JS hydrate xong).
  if (useFirebase) {
    return (
      <button
        type="button"
        onClick={() => void runFirebaseSignIn()}
        disabled={disabled || loading}
        className={sharedClassName}
      >
        <GoogleIcon /> {loading ? "Đang kết nối Google…" : label}
      </button>
    );
  }

  return (
    <a
      href={`/api/auth/google?${qs}`}
      onClick={(event: MouseEvent<HTMLAnchorElement>) => {
        if (disabled || loading) {
          event.preventDefault();
          return;
        }
        onClick?.();
      }}
      aria-disabled={disabled || loading}
      className={sharedClassName}
    >
      <GoogleIcon /> {loading ? "Đang kết nối Google…" : label}
    </a>
  );
}
