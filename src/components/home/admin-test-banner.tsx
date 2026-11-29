"use client";

import Link from "next/link";
import { useState } from "react";
import { LuCheck, LuCopy, LuKeyRound, LuLogIn, LuShieldCheck } from "react-icons/lu";

const TEST_ADMIN = {
  email: "admin.test@trovio.vn",
  password: "Trovio@2026Admin",
} as const;

export function AdminTestBanner() {
  const [copiedField, setCopiedField] = useState<"email" | "password" | null>(null);

  const copyValue = async (field: "email" | "password") => {
    try {
      await navigator.clipboard.writeText(TEST_ADMIN[field]);
      setCopiedField(field);
      window.setTimeout(() => setCopiedField(null), 1600);
    } catch {
      /* bỏ qua nếu trình duyệt chặn clipboard */
    }
  };

  return (
    <section className="container-page pt-5" aria-label="Tài khoản quản trị dùng thử">
      <div className="flex flex-col gap-4 rounded-2xl border-2 border-[#57D061] bg-[#F7FFF0] p-4 shadow-sm sm:flex-row sm:items-center sm:justify-between sm:p-5">
        <div className="min-w-0 space-y-2">
          <div className="inline-flex items-center gap-2 rounded-full bg-[#073A3B] px-3 py-1 text-[11px] font-extrabold tracking-wide text-[#96D962] uppercase">
            <LuShieldCheck className="size-3.5" aria-hidden /> Tài khoản Admin test mới
          </div>
          <div className="flex flex-wrap items-center gap-2.5 text-sm">
            <div className="inline-flex items-center gap-2 rounded-xl border border-[#CFDFE2] bg-white px-3 py-1.5 font-semibold text-[#073A3B]">
              <span className="text-xs font-bold text-[#4A6B6E]">Tài khoản:</span>
              <code className="font-mono text-[13px] font-bold text-[#0F4F50]">{TEST_ADMIN.email}</code>
              <button
                type="button"
                onClick={() => void copyValue("email")}
                className="inline-flex items-center gap-1 rounded-lg bg-[#E8FFD4] px-2 py-0.5 text-[11px] font-bold text-[#287E29] transition hover:bg-[#96D962] hover:text-[#073A3B]"
                aria-label="Sao chép email admin"
              >
                {copiedField === "email" ? <LuCheck className="size-3.5" /> : <LuCopy className="size-3.5" />}
                {copiedField === "email" ? "Đã chép" : "Chép"}
              </button>
            </div>
            <div className="inline-flex items-center gap-2 rounded-xl border border-[#CFDFE2] bg-white px-3 py-1.5 font-semibold text-[#073A3B]">
              <LuKeyRound className="size-3.5 text-[#41A336]" aria-hidden />
              <span className="text-xs font-bold text-[#4A6B6E]">Mật khẩu:</span>
              <code className="font-mono text-[13px] font-bold text-[#0F4F50]">{TEST_ADMIN.password}</code>
              <button
                type="button"
                onClick={() => void copyValue("password")}
                className="inline-flex items-center gap-1 rounded-lg bg-[#E8FFD4] px-2 py-0.5 text-[11px] font-bold text-[#287E29] transition hover:bg-[#96D962] hover:text-[#073A3B]"
                aria-label="Sao chép mật khẩu admin"
              >
                {copiedField === "password" ? <LuCheck className="size-3.5" /> : <LuCopy className="size-3.5" />}
                {copiedField === "password" ? "Đã chép" : "Chép"}
              </button>
            </div>
          </div>
        </div>

        <Link
          href="/dang-nhap?next=%2Fquan-tri"
          className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-[#57D061] px-4 py-2.5 text-sm font-extrabold text-[#073A3B] shadow-[0_3px_0_rgba(7,58,59,0.16)] transition hover:bg-[#96D962]"
        >
          <LuLogIn className="size-4" aria-hidden /> Đăng nhập test Admin
        </Link>
      </div>
    </section>
  );
}
