"use client";

/**
 * Hệ thống thông báo nổi (Toast / Notification) tiêu chuẩn Boutique Design:
 * - Bo góc mượt mà rounded-2xl, viền hairline tinh tế, đổ bóng đa tầng không thô cứng.
 * - Huy hiệu trạng thái (Success / Info / Warning / Error) trang nhã.
 * - Thanh tiến trình (Progress runner) mượt mà phản hồi thời gian tự biến mất, tự dừng khi rê chuột (pause on hover).
 * - Hoàn toàn tương thích ngược: toast(msg, tone?, { action?, duration?, description? }).
 */
import { buttonClass } from "@/components/ui/button";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  LuCircleCheck,
  LuCircleX,
  LuInfo,
  LuTriangleAlert,
  LuX,
} from "react-icons/lu";
import { cn } from "@/lib/cn";

export type ToastTone = "success" | "info" | "warning" | "error";

export interface ToastOptions {
  action?: { label: string; onClick: () => void };
  duration?: number;
  title?: string;
  description?: string;
}

interface Toast {
  id: number;
  message: string;
  tone: ToastTone;
  action?: ToastOptions["action"];
  duration?: number;
  title?: string;
  description?: string;
}

type Push = (message: string, tone?: ToastTone, opts?: ToastOptions) => void;
const ToastContext = createContext<Push>(() => {});

const STYLE: Record<
  ToastTone,
  {
    Icon: typeof LuCircleCheck;
    badge: string;
    containerBorder: string;
    progress: string;
  }
> = {
  success: {
    Icon: LuCircleCheck,
    badge: "bg-emerald-50 text-emerald-700 border border-emerald-200",
    containerBorder: "border-emerald-300/90 hover:border-emerald-400",
    progress: "bg-emerald-500",
  },
  info: {
    Icon: LuInfo,
    badge: "bg-[#EEF7F8] text-[#0F4F50] border border-[#BFD8DC]",
    containerBorder: "border-[#B8D4D8] hover:border-[#0F4F50]/50",
    progress: "bg-[#0F4F50]",
  },
  warning: {
    Icon: LuTriangleAlert,
    badge: "bg-amber-50 text-amber-700 border border-amber-200",
    containerBorder: "border-amber-300/90 hover:border-amber-400",
    progress: "bg-amber-500",
  },
  error: {
    Icon: LuCircleX,
    badge: "bg-rose-50 text-rose-700 border border-rose-200",
    containerBorder: "border-rose-300/90 hover:border-rose-400",
    progress: "bg-rose-500",
  },
};

function ToastItem({
  toast,
  onClose,
}: {
  toast: Toast;
  onClose: (id: number) => void;
}) {
  const [paused, setPaused] = useState(false);
  const [closing, setClosing] = useState(false);
  const duration =
    toast.duration ??
    (toast.tone === "error" || toast.tone === "warning" || toast.action
      ? 4500
      : 3000);
  const remainingRef = useRef(duration);
  const startedAtRef = useRef(0);

  const triggerClose = useCallback(() => {
    setClosing(true);
    setTimeout(() => onClose(toast.id), 180);
  }, [onClose, toast.id]);

  useEffect(() => {
    if (paused) return;
    startedAtRef.current = Date.now();
    const timer = setTimeout(() => {
      triggerClose();
    }, remainingRef.current);
    return () => {
      clearTimeout(timer);
      const elapsed = Date.now() - startedAtRef.current;
      remainingRef.current = Math.max(0, remainingRef.current - elapsed);
    };
  }, [paused, triggerClose]);

  const s = STYLE[toast.tone];

  return (
    <div
      role={toast.tone === "error" ? "alert" : "status"}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      className={cn(
        "pointer-events-auto group relative flex w-full max-w-[480px] sm:min-w-[380px] flex-col overflow-hidden rounded-2xl border-2 bg-white shadow-[0_18px_42px_rgba(7,58,59,0.16)] transition-all duration-200",
        s.containerBorder,
        closing
          ? "animate-out fade-out slide-out-to-top-2 sm:slide-out-to-right-2 duration-180"
          : "animate-in fade-in slide-in-from-top-4 sm:slide-in-from-right-4 duration-250 ease-out"
      )}
    >
      <div className="flex items-center gap-3.5 px-4 py-4 sm:px-5 sm:py-4">
        {/* Biểu tượng trạng thái trang nhã */}
        <div
          className={cn(
            "flex size-10 shrink-0 items-center justify-center rounded-xl shadow-2xs",
            s.badge
          )}
        >
          <s.Icon className="size-5" aria-hidden />
        </div>

        {/* Nội dung thông báo */}
        <div className="min-w-0 flex-1">
          {toast.title && (
            <p className="mb-0.5 text-xs font-bold tracking-wide text-slate-600">
              {toast.title}
            </p>
          )}
          <p className="text-[15px] font-bold tracking-tight text-slate-900 leading-snug">
            {toast.message}
          </p>
          {toast.description && (
            <p className="mt-1 text-[13.5px] leading-relaxed text-slate-600">
              {toast.description}
            </p>
          )}
        </div>

        {/* Nút hành động bổ trợ (VD: Hoàn tác, Xem ngay) */}
        {toast.action && (
          <button
            type="button"
            className={cn(buttonClass({ variant: "secondary", size: "sm" }), "shrink-0 font-bold")}
            onClick={() => {
              toast.action?.onClick();
              triggerClose();
            }}
          >
            {toast.action.label}
          </button>
        )}

        {/* Nút đóng */}
        <button
          type="button"
          onClick={triggerClose}
          className="inline-flex min-h-10 min-w-10 shrink-0 items-center justify-center size-10 rounded-xl text-slate-500 transition hover:bg-slate-100 hover:text-slate-900 cursor-pointer"
          aria-label="Đóng thông báo"
        >
          <LuX className="size-4.5" aria-hidden />
        </button>
      </div>

      {/* Thanh tiến trình tự động biến mất */}
      <div className="h-1 w-full bg-slate-100 overflow-hidden">
        <div
          className={cn("h-full transition-all", s.progress)}
          style={{
            animation: `toast-progress ${duration}ms linear forwards`,
            animationPlayState: paused ? "paused" : "running",
          }}
        />
      </div>
    </div>
  );
}

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const close = useCallback(
    (id: number) => setToasts((t) => t.filter((x) => x.id !== id)),
    []
  );

  const push = useCallback<Push>(
    (message, tone = "success", opts = {}) => {
      const id = Date.now() + Math.random();
      setToasts((t) => [
        ...t.slice(-2),
        {
          id,
          message,
          tone,
          action: opts.action,
          duration: opts.duration,
          title: opts.title,
          description: opts.description,
        },
      ]);
    },
    []
  );

  return (
    <ToastContext.Provider value={push}>
      {children}
      <div
        aria-live="polite"
        className="pointer-events-none fixed inset-x-0 top-5 z-[9999] flex flex-col items-center gap-2.5 px-4 sm:inset-x-auto sm:right-6 sm:top-6 sm:items-end"
        data-print-hide
      >
        {toasts.map((t) => (
          <ToastItem key={t.id} toast={t} onClose={close} />
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export const useToast = () => useContext(ToastContext);
