"use client";

import { useState, type InputHTMLAttributes } from "react";
import { LuCheck, LuEye, LuEyeOff, LuX } from "@/components/ui/icons";
import { checkPassword, passwordStrength, STRENGTH_LABELS } from "@/services/password.rules";
import { cn } from "@/lib/cn";
import { Input } from "@/components/ui/field";

export function PasswordInput({
  invalid,
  className,
  ...rest
}: InputHTMLAttributes<HTMLInputElement> & { invalid?: boolean }) {
  const [show, setShow] = useState(false);
  return (
    <div className="relative">
      <Input
        type={show ? "text" : "password"}
        invalid={invalid}
        className={cn("pr-11", className)}
        {...rest}
      />
      <button
        type="button"
        onClick={() => setShow((v) => !v)}
        className="absolute top-1/2 right-2 inline-flex size-9 min-h-9 min-w-9 shrink-0 -translate-y-1/2 cursor-pointer items-center justify-center rounded-lg text-[#041E42] transition hover:bg-[#E8F4FF] hover:text-[#6AB7EC]"
        aria-label={show ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
      >
        {show ? <LuEyeOff className="size-4" /> : <LuEye className="size-4" />}
      </button>
    </div>
  );
}

/** Chỉ hiển thị khi người dùng đã bắt đầu gõ. */
export function PasswordStrength({ value }: { value: string }) {
  if (!value) return null;
  const s = passwordStrength(value);
  const color = s <= 1 ? "bg-danger-500" : s === 2 ? "bg-[#FCEB92]" : "bg-[#6AB7EC]";
  return (
    <div className="mt-2" aria-live="polite">
      <div className="flex gap-1.5">
        {[1, 2, 3, 4].map((i) => (
          <span
            key={i}
            className={cn(
              "h-2 flex-1 rounded-full border border-[#041E42]",
              i <= s ? color : "bg-slate-200",
            )}
          />
        ))}
      </div>
      <p className="mt-1 text-xs font-semibold text-[#354B6B]">
        Độ mạnh: <strong className="font-extrabold text-[#041E42]">{STRENGTH_LABELS[s]}</strong>
      </p>
    </div>
  );
}

export function PasswordChecklist({ value }: { value: string }) {
  return (
    <ul
      className="mt-3 space-y-1.5 rounded-xl border-2 border-[#041E42] bg-[#F3F8FF] p-3 text-xs font-semibold shadow-[2px_2px_0_#041E42]"
      aria-label="Yêu cầu mật khẩu"
    >
      {checkPassword(value).map((c) => (
        <li
          key={c.id}
          className={cn(
            "flex items-center gap-2",
            c.passed ? "font-bold text-emerald-700" : "text-[#354B6B]",
          )}
        >
          {c.passed ? (
            <LuCheck className="size-4 shrink-0 text-emerald-600" aria-hidden />
          ) : (
            <LuX className="size-4 shrink-0 text-slate-400" aria-hidden />
          )}
          {c.label}
          <span className="sr-only">{c.passed ? " – đạt" : " – chưa đạt"}</span>
        </li>
      ))}
    </ul>
  );
}
