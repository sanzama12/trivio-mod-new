"use client";

/**
 * Giám sát phiên đăng nhập 1 giờ trên trình duyệt:
 * - Cảnh báo trước 5 phút kèm nút "Gia hạn thêm 1 giờ".
 * - Đúng thời điểm hết hạn (hoặc khi mở lại tab / nhận 401 từ API): tự động gọi đăng xuất,
 *   xoá dữ liệu phiên trên trình duyệt và làm mới giao diện về trạng thái khách ổn định.
 */
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import { useToast } from "@/components/ui/toast";
import { useTrovio } from "@/stores/trovio-store";

const WARN_MS = 5 * 60_000;
const HEARTBEAT_MS = 60_000;
const AUTO_LOGOUT_COOKIE = "trovio_auto_logged_out";
const PROTECTED_PREFIXES = ["/ho-so", "/da-luu", "/quan-tri", "/khao-sat", "/trac-nghiem"];

export function SessionWatch() {
  const toast = useToast();
  const { user } = useTrovio();
  const pathname = usePathname();
  const pathnameRef = useRef(pathname);
  pathnameRef.current = pathname;
  const loggingOutRef = useRef(false);

  // Hiển thị thông báo một lần sau khi vừa tự động đăng xuất trên trang công khai.
  useEffect(() => {
    if (typeof document === "undefined") return;
    if (document.cookie.split(";").some((c) => c.trim() === `${AUTO_LOGOUT_COOKIE}=1`)) {
      document.cookie = `${AUTO_LOGOUT_COOKIE}=; Path=/; Max-Age=0; SameSite=Lax`;
      toast("Phiên đăng nhập 1 giờ đã hết hạn — hệ thống đã tự động đăng xuất.", "info");
    }
  }, [toast]);

  useEffect(() => {
    if (!user?.id) {
      loggingOutRef.current = false;
      return;
    }

    let warnTimer: ReturnType<typeof setTimeout> | undefined;
    let expireTimer: ReturnType<typeof setTimeout> | undefined;
    let heartbeatTimer: ReturnType<typeof setInterval> | undefined;
    let cancelled = false;
    let warnedForExp: string | null = null;

    const clearTimers = () => {
      if (warnTimer) clearTimeout(warnTimer);
      if (expireTimer) clearTimeout(expireTimer);
      warnTimer = undefined;
      expireTimer = undefined;
    };

    const performAutoLogout = async () => {
      if (cancelled || loggingOutRef.current) return;
      loggingOutRef.current = true;
      clearTimers();
      if (heartbeatTimer) clearInterval(heartbeatTimer);

      await fetch("/api/auth/logout", {
        method: "POST",
        cache: "no-store",
        keepalive: true,
      }).catch(() => null);

      const currentPath = pathnameRef.current || window.location.pathname || "/";
      const isProtected = PROTECTED_PREFIXES.some(
        (prefix) => currentPath === prefix || currentPath.startsWith(`${prefix}/`),
      );

      if (isProtected) {
        window.location.assign(`/het-phien?next=${encodeURIComponent(currentPath)}`);
      } else {
        document.cookie = `${AUTO_LOGOUT_COOKIE}=1; Path=/; Max-Age=30; SameSite=Lax`;
        window.location.reload();
      }
    };

    const checkAndSchedule = async () => {
      if (cancelled || loggingOutRef.current) return;
      const res = await fetch("/api/auth/me", { cache: "no-store" }).catch(() => null);
      if (!res || cancelled || loggingOutRef.current) return;

      if (res.status === 401) {
        void performAutoLogout();
        return;
      }

      const json = (await res.json().catch(() => null)) as {
        user?: { id?: string } | null;
        sessionExpiresAt?: string | null;
      } | null;

      if (cancelled || loggingOutRef.current || !json) return;

      // Server báo đã hết phiên trong khi client vẫn đang giữ user cũ -> tự đăng xuất ngay.
      if (!json.user || !json.sessionExpiresAt) {
        void performAutoLogout();
        return;
      }

      const expMs = Date.parse(json.sessionExpiresAt);
      if (!Number.isFinite(expMs)) return;

      const remainingMs = expMs - Date.now();
      if (remainingMs <= 0) {
        void performAutoLogout();
        return;
      }

      clearTimers();

      // 1. Hẹn giờ tự động đăng xuất chính xác khi hết 1 giờ.
      expireTimer = setTimeout(() => {
        void performAutoLogout();
      }, Math.min(remainingMs + 250, 2_000_000_000));

      // 2. Cảnh báo trước 5 phút kèm nút gia hạn thêm 1 giờ.
      const warnWaitMs = remainingMs - WARN_MS;
      if (warnWaitMs <= 0) {
        if (warnedForExp !== json.sessionExpiresAt) {
          warnedForExp = json.sessionExpiresAt;
          toast("Phiên đăng nhập sắp hết hạn trong ít phút.", "warning", {
            duration: 45_000,
            action: {
              label: "Gia hạn 1 giờ",
              onClick: async () => {
                const r = await fetch("/api/auth/refresh", { method: "POST", cache: "no-store" }).catch(() => null);
                if (r?.ok) {
                  toast("Đã gia hạn phiên đăng nhập thêm 1 giờ.", "success");
                  void checkAndSchedule();
                } else {
                  void performAutoLogout();
                }
              },
            },
          });
        }
      } else {
        const expTag = json.sessionExpiresAt;
        warnTimer = setTimeout(() => {
          if (cancelled || loggingOutRef.current || warnedForExp === expTag) return;
          warnedForExp = expTag;
          toast("Phiên đăng nhập sẽ hết hạn sau 5 phút.", "warning", {
            duration: 60_000,
            action: {
              label: "Gia hạn 1 giờ",
              onClick: async () => {
                const r = await fetch("/api/auth/refresh", { method: "POST", cache: "no-store" }).catch(() => null);
                if (r?.ok) {
                  toast("Đã gia hạn phiên đăng nhập thêm 1 giờ.", "success");
                  void checkAndSchedule();
                } else {
                  void performAutoLogout();
                }
              },
            },
          });
        }, warnWaitMs);
      }
    };

    const onWakeOrFocus = () => {
      if (document.visibilityState === "visible") {
        void checkAndSchedule();
      }
    };

    const onSessionExpiredEvent = () => {
      void performAutoLogout();
    };

    void checkAndSchedule();
    heartbeatTimer = setInterval(onWakeOrFocus, HEARTBEAT_MS);
    window.addEventListener("focus", onWakeOrFocus);
    document.addEventListener("visibilitychange", onWakeOrFocus);
    window.addEventListener("trovio:session-expired", onSessionExpiredEvent);

    return () => {
      cancelled = true;
      clearTimers();
      if (heartbeatTimer) clearInterval(heartbeatTimer);
      window.removeEventListener("focus", onWakeOrFocus);
      document.removeEventListener("visibilitychange", onWakeOrFocus);
      window.removeEventListener("trovio:session-expired", onSessionExpiredEvent);
    };
  }, [toast, user?.id]);

  return null;
}
