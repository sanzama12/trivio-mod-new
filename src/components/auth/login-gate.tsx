"use client";

/**
 * "Cổng đăng nhập mềm": khách vẫn tìm kiếm/xem/so sánh/làm trắc nghiệm tự do.
 * Chỉ khi dùng tính năng gắn với tài khoản (nguyện vọng, xuất PDF, chia sẻ, lưu vào hồ sơ…)
 * mới hiện hộp thoại mời đăng nhập, rồi quay lại đúng trang và tự thực hiện thao tác dang dở.
 */
import Link from "next/link";
import { usePathname } from "next/navigation";
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { LuCloud, LuFileDown, LuListOrdered, LuLock, LuX } from "@/components/ui/icons";
import { useTrovio, type PendingIntent } from "@/stores/trovio-store";
import { buttonClass } from "@/components/ui/button";
import { useUiVersion } from "@/lib/ui-version-context";
import { GoogleButton } from "./google-button";
import { useModal } from "@/components/ui/use-modal";

interface GateOptions {
  title: string;
  reason: string;
  intent?: PendingIntent;
  soft?: boolean;
}

interface Gate {
  requireLogin: (opts: GateOptions, action?: () => void) => boolean;
  nudge: (opts: Omit<GateOptions, "soft">) => void;
}

const GateContext = createContext<Gate | null>(null);
let nudgedInSession = false;
const currentPath = () => `${window.location.pathname}${window.location.search}`;

const BENEFITS = [
  { icon: LuCloud, text: "Làm trắc nghiệm RIASEC & Big Five và lưu kết quả vào hồ sơ" },
  { icon: LuListOrdered, text: "Lập, sắp xếp nguyện vọng dự kiến và đồng bộ mọi thiết bị" },
  { icon: LuFileDown, text: "Xuất PDF, chia sẻ danh sách với gia đình" },
];

export function LoginGateProvider({ children }: { children: ReactNode }) {
  const { user, setPendingIntent } = useTrovio();
  const { isClassic } = useUiVersion();
  const [open, setOpen] = useState<(GateOptions & { next: string }) | null>(null);
  const pathname = usePathname();
  const dialogRef = useRef<HTMLDivElement>(null);

  const close = useCallback(() => {
    setPendingIntent(null);
    setOpen(null);
  }, [setPendingIntent]);

  const requireLogin = useCallback<Gate["requireLogin"]>(
    (opts, action) => {
      if (user) {
        action?.();
        return true;
      }
      setPendingIntent(opts.intent ?? null);
      setOpen({ ...opts, next: currentPath() });
      return false;
    },
    [user, setPendingIntent],
  );

  const nudge = useCallback<Gate["nudge"]>(
    (opts) => {
      if (user || nudgedInSession) return;
      nudgedInSession = true;
      setOpen({ ...opts, soft: true, next: currentPath() });
    },
    [user],
  );

  useEffect(() => setOpen(null), [pathname]);
  useModal(dialogRef, !!open, close);

  const next = open?.next ?? "/";
  const enc = encodeURIComponent(next);

  return (
    <GateContext.Provider value={{ requireLogin, nudge }}>
      {children}
      {open && isClassic && (
        <div className="fixed inset-0 z-[70] flex items-end justify-center bg-slate-900/50 p-0 sm:items-center sm:p-4" onClick={close} data-print-hide>
          <div
            ref={dialogRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby="gate-title"
            onClick={(e) => e.stopPropagation()}
            className="relative w-full max-w-md rounded-t-2xl bg-white p-6 shadow-elevated sm:rounded-2xl"
          >
            <button type="button" onClick={close} className="inline-flex min-h-10 min-w-10 shrink-0 items-center justify-center absolute top-3 right-3 size-10 rounded-lg text-slate-600 hover:bg-slate-100" aria-label="Đóng">
              <LuX className="size-5" />
            </button>
            <span className="flex size-12 items-center justify-center rounded-full bg-primary-50 text-primary-600">
              <LuLock className="size-6" aria-hidden />
            </span>
            <h2 id="gate-title" className="mt-4 text-lg font-semibold text-slate-900">
              {open.title}
            </h2>
            <p className="mt-1.5 text-sm text-slate-600">{open.reason}</p>
            <ul className="mt-4 space-y-2">
              {BENEFITS.map((b) => (
                <li key={b.text} className="flex items-center gap-2.5 text-sm text-slate-700">
                  <b.icon className="size-4 shrink-0 text-primary-600" aria-hidden /> {b.text}
                </li>
              ))}
            </ul>
            <div className="mt-6 space-y-3">
              <GoogleButton next={next} />
              <Link href={`/dang-nhap?next=${enc}`} className={buttonClass({ full: true })}>
                Đăng nhập bằng email
              </Link>
            </div>
            <p className="mt-4 text-center text-sm text-slate-600">
              Chưa có tài khoản?{" "}
              <Link href={`/dang-ky?next=${enc}`} className="font-semibold text-primary-600 hover:underline">
                Đăng ký miễn phí
              </Link>
            </p>
            <p className="mt-3 text-center text-xs text-slate-600">Toàn bộ dữ liệu được lưu trực tiếp trên cơ sở dữ liệu tài khoản của bạn.</p>
            {open.soft && (
              <button type="button" onClick={close} className="mt-3 w-full text-center text-sm text-slate-600 underline-offset-4 hover:underline">
                Để sau
              </button>
            )}
          </div>
        </div>
      )}
      {open && !isClassic && (
        <div
          className="fixed inset-0 z-[70] flex items-end justify-center bg-[#041E42]/55 p-0 backdrop-blur-[2px] sm:items-center sm:p-4"
          onClick={close}
          data-print-hide
        >
          <div
            ref={dialogRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby="gate-title"
            onClick={(e) => e.stopPropagation()}
            className="relative w-full max-w-md overflow-hidden rounded-t-[26px] border-[2.5px] border-[#041E42] bg-white text-[#041E42] shadow-[7px_7px_0_#041E42] sm:rounded-[26px]"
          >
            <div className="relative flex items-center justify-between border-b-2 border-[#041E42] bg-[#6AB7EC] px-5 py-3.5 text-white">
              <div className="flex items-center gap-2.5">
                <span className="rounded-full border-[1.5px] border-[#041E42] bg-[#FCEB92] px-2.5 py-0.5 font-display text-[11px] font-black tracking-wider text-[#041E42] uppercase shadow-[2px_2px_0_#041E42]">
                  TÀI KHOẢN TROVIO
                </span>
              </div>
              <button
                type="button"
                onClick={close}
                className="inline-flex size-8.5 shrink-0 cursor-pointer items-center justify-center rounded-xl border-[1.5px] border-[#041E42] bg-[#FCEB92] text-[#041E42] shadow-[2px_2px_0_#041E42] transition hover:bg-white"
                aria-label="Đóng"
              >
                <LuX className="size-4" />
              </button>
            </div>

            <div className="p-6">
              <h2
                id="gate-title"
                className="font-display text-2xl leading-[1.06] font-black tracking-[-0.02em] text-[#041E42] uppercase"
              >
                {open.title}
              </h2>
              <p className="mt-1.5 text-sm font-medium text-[#354B6B]">{open.reason}</p>
              <ul className="mt-4 space-y-2 rounded-2xl border-2 border-[#041E42] bg-[#F3F8FF] p-3.5 shadow-[2px_2px_0_#041E42]">
                {BENEFITS.map((b) => (
                  <li key={b.text} className="flex items-center gap-2 text-xs font-bold text-[#041E42]">
                    <span aria-hidden className="size-1.5 shrink-0 rounded-full bg-[#041E42]" />
                    {b.text}
                  </li>
                ))}
              </ul>
              <div className="mt-5 space-y-2.5">
                <GoogleButton next={next} />
                <Link
                  href={`/dang-nhap?next=${enc}`}
                  className="inline-flex min-h-[48px] w-full items-center justify-center rounded-full border-2 border-[#041E42] bg-[#FCEB92] px-5 font-display text-base font-black tracking-wider text-[#041E42] uppercase shadow-[4px_4px_0_#041E42] transition hover:-translate-x-px hover:-translate-y-px hover:bg-[#6AB7EC] hover:text-white hover:shadow-[5px_5px_0_#041E42]"
                >
                  Đăng nhập bằng email
                </Link>
              </div>
              <p className="mt-4 text-center text-sm font-semibold text-[#354B6B]">
                Chưa có tài khoản?{" "}
                <Link href={`/dang-ky?next=${enc}`} className="font-extrabold text-[#4898D6] underline underline-offset-3">
                  Đăng ký miễn phí
                </Link>
              </p>
              <p className="mt-2.5 text-center text-xs font-medium text-[#354B6B]">
                Toàn bộ dữ liệu được lưu trực tiếp trên cơ sở dữ liệu tài khoản của bạn.
              </p>
              {open.soft && (
                <button
                  type="button"
                  onClick={close}
                  className="mt-3 w-full cursor-pointer text-center text-xs font-extrabold text-[#041E42] underline-offset-4 hover:underline"
                >
                  Để sau
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </GateContext.Provider>
  );
}

export function useLoginGate(): Gate {
  const ctx = useContext(GateContext);
  if (!ctx) throw new Error("useLoginGate phải nằm trong <LoginGateProvider>");
  return ctx;
}
