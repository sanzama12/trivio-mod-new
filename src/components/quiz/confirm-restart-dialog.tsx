"use client";

import { useId, useRef } from "react";
import { LuRotateCcw, LuX } from "@/components/ui/icons";
import { useModal } from "@/components/ui/use-modal";

export interface ConfirmRestartDialogProps {
  open: boolean;
  title?: string;
  description?: string;
  onCancel: () => void;
  onConfirm: () => void;
}

export function ConfirmRestartDialog({
  open,
  title = "Bạn chắc chắn muốn làm lại từ đầu?",
  description = "Toàn bộ các câu trả lời đã chọn trong bài này sẽ được xoá để bạn bắt đầu lại từ câu đầu tiên.",
  onCancel,
  onConfirm,
}: ConfirmRestartDialogProps) {
  const titleId = useId();
  const descId = useId();
  const dialogRef = useRef<HTMLDivElement>(null);

  useModal(dialogRef, open, onCancel);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#04122C]/55 p-4 backdrop-blur-xs"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onCancel();
      }}
    >
      <div
        ref={dialogRef}
        role="alertdialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={descId}
        className="w-full max-w-[520px] rounded-3xl border border-[#CFE0F5] bg-white p-6 shadow-[0_24px_64px_rgba(6, 27, 66,0.24)] sm:p-7"
      >
        <div className="flex items-start justify-between gap-3">
          <span className="flex size-12 shrink-0 items-center justify-center rounded-2xl border border-amber-200 bg-amber-50 text-amber-700">
            <LuRotateCcw className="size-6" aria-hidden />
          </span>
          <button
            type="button"
            onClick={onCancel}
            aria-label="Đóng thông báo xác nhận"
            className="cursor-pointer rounded-xl p-2 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700"
          >
            <LuX className="size-5" aria-hidden />
          </button>
        </div>

        <h3 id={titleId} className="mt-4 text-xl font-extrabold tracking-tight text-[#061B42]">
          {title}
        </h3>
        <p id={descId} className="mt-2 text-[15px] leading-relaxed text-slate-600">
          {description}
        </p>

        <div className="mt-7 flex flex-col-reverse gap-3 border-t border-slate-100 pt-5 sm:flex-row sm:justify-end">
          <button
            type="button"
            data-autofocus
            onClick={onCancel}
            className="inline-flex min-h-11 cursor-pointer items-center justify-center rounded-xl border border-[#CFE0F5] bg-white px-5 py-2.5 text-sm font-bold text-[#061B42] transition-colors hover:bg-[#F3F8FF]"
          >
            Giữ lại bài đang làm
          </button>
          <button
            type="button"
            onClick={() => {
              onConfirm();
              onCancel();
            }}
            className="inline-flex min-h-11 cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-danger-600 px-5 py-2.5 text-sm font-bold text-white shadow-xs transition-colors hover:bg-danger-700"
          >
            <LuRotateCcw className="size-4" aria-hidden />
            <span>Chắc chắn làm lại</span>
          </button>
        </div>
      </div>
    </div>
  );
}
