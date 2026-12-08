"use client";

/** Hộp thoại xác nhận (UI Patterns · Section 2): "Xác nhận xoá" (đỏ) và "Chưa lưu thay đổi" (cam, 3 nút). */
import { buttonClass } from "@/components/ui/button";
import { useRef, type ReactNode } from "react";
import { LuX } from "@/components/ui/icons";
import { useModal } from "./use-modal";
import { cn } from "@/lib/cn";

export function ConfirmDialog({
  open,
  tone = "danger",
  title,
  children,
  confirmLabel,
  cancelLabel = "Huỷ",
  onConfirm,
  onCancel,
  secondary,
}: {
  open: boolean;
  tone?: "danger" | "warning";
  title: string;
  children: ReactNode;
  confirmLabel: string;
  cancelLabel?: string;
  onConfirm: () => void;
  onCancel: () => void;
  /** Nút phụ bên trái (VD "Không lưu"). */
  secondary?: { label: string; onClick: () => void };
}) {
  const ref = useRef<HTMLDivElement>(null);
  useModal(ref, open, onCancel);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center p-4 sm:p-6">
      <button type="button" tabIndex={-1} aria-label="Đóng" className="absolute inset-0 bg-slate-950/55 backdrop-blur-xs" onClick={onCancel} />
      <div
        ref={ref}
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="cf-title"
        aria-describedby="cf-body"
        className="relative w-full max-w-[520px] rounded-3xl border border-slate-200 bg-white p-6 shadow-[0_24px_64px_rgba(6,27,66,0.22)] [[data-ui=classic]_&]:shadow-[0_24px_64px_rgba(7,58,59,0.22)] sm:p-7"
      >
        <button
          type="button"
          onClick={onCancel}
          aria-label="Đóng hộp thoại"
          className="absolute top-4 right-4 inline-flex size-9 cursor-pointer items-center justify-center rounded-xl text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700"
        >
          <LuX className="size-5" aria-hidden />
        </button>

        <div className="pr-8">
          <h2 id="cf-title" className="text-xl font-extrabold tracking-tight text-slate-900">
            {title}
          </h2>
          <div id="cf-body" className="mt-2 text-[15px] leading-relaxed text-slate-600">
            {children}
          </div>
        </div>

        <div className="mt-7 flex flex-wrap justify-end gap-3 border-t border-slate-100 pt-5">
          {secondary && (
            <button type="button" onClick={secondary.onClick} className={cn(buttonClass({ variant: "secondary" }), "min-h-11 px-5 font-bold")}>
              {secondary.label}
            </button>
          )}
          <button type="button" onClick={onCancel} className={cn(buttonClass({ variant: "secondary" }), "min-h-11 px-5 font-bold")}>
            {cancelLabel}
          </button>
          <button type="button" data-autofocus onClick={onConfirm} className={cn(buttonClass({ variant: tone === "danger" ? "danger" : "primary" }), "min-h-11 px-5 font-bold")}>
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
