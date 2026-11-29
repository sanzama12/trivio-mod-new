"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { LuCircleAlert, LuKeyRound } from "react-icons/lu";
import type { PublicUser } from "@/domain/types";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { FieldError, Label } from "@/components/ui/field";
import { useToast } from "@/components/ui/toast";
import { GoogleButton, GoogleIcon } from "@/components/auth/google-button";
import { PasswordInput, PasswordStrength } from "@/components/auth/password-input";
import { oauthErrorMessage } from "@/components/auth/oauth-errors";

type PwField = "current" | "password" | "confirm";

/** Quản lý cách đăng nhập: Google và/hoặc mật khẩu. Luôn giữ ít nhất 1 cách. */
export function LoginMethods({ user, googleConfigured, error }: { user: PublicUser; googleConfigured: boolean; error?: string }) {
  const router = useRouter();
  const toast = useToast();
  const [pwOpen, setPwOpen] = useState(false);
  const [form, setForm] = useState({ current: "", password: "", confirm: "" });
  const [pwError, setPwError] = useState<{ field?: PwField; message: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const oauthError = oauthErrorMessage(error);

  const set = (k: PwField, v: string) => {
    setForm((f) => ({ ...f, [k]: v }));
    if (pwError?.field === k) setPwError(null);
  };
  const err = (f: PwField) => (pwError?.field === f ? pwError.message : undefined);

  const submitPassword = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
    const res = await fetch("/api/account/password", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(form) });
    const data = await res.json();
    if (!res.ok || !data.ok) return setPwError({ field: data.field, message: data.message ?? "Không lưu được mật khẩu." });
    toast(user.hasPassword ? "Đã đổi mật khẩu" : "Đã tạo mật khẩu — bạn có thể đăng nhập bằng email", "success");
    setPwOpen(false);
    setForm({ current: "", password: "", confirm: "" });
    router.refresh();
    } catch { setPwError({ message: "Không thể kết nối, vui lòng thử lại." }); } finally { setBusy(false); }
  };

  const signOutOthers = async () => {
    setBusy(true);
    try {
    const res = await fetch("/api/account/sessions", { method: "DELETE" });
    toast(res.ok ? "Đã đăng xuất khỏi mọi thiết bị khác" : "Không thực hiện được, vui lòng thử lại", res.ok ? "success" : "warning");
    } catch { setPwError({ message: "Không thể kết nối, vui lòng thử lại." }); } finally { setBusy(false); }
  };

  const unlinkGoogle = async () => {
    setBusy(true);
    try {
    const res = await fetch("/api/account/google", { method: "DELETE" });
    const data = await res.json();
    if (!res.ok || !data.ok) return setPwError({ message: data.message ?? "Không gỡ được liên kết." });
    toast("Đã gỡ liên kết Google", "info");
    router.refresh();
    } catch { setPwError({ message: "Không thể kết nối, vui lòng thử lại." }); } finally { setBusy(false); }
  };

  return (
    <Card id="dang-nhap" className="scroll-mt-24 overflow-hidden rounded-[22px] border-[1.5px] border-[#CFDFE2] bg-white p-0 shadow-[0_4px_0_rgba(7,58,59,0.05)]">
      <div className="flex items-center gap-3 border-b border-[#E9F3F4] bg-[#F7FFF0]/70 px-5 py-4 sm:px-6">
        <span className="flex size-10 items-center justify-center rounded-xl bg-[#E8FFD4] text-[#287E29]">
          <LuKeyRound className="size-5" aria-hidden />
        </span>
        <div>
          <h2 className="text-lg font-extrabold tracking-tight text-[#073A3B]">Phương thức đăng nhập</h2>
          <p className="text-xs text-[#4A6B6E]">Luôn giữ ít nhất một cách đăng nhập cho email {user.email}</p>
        </div>
      </div>

      <div className="p-5 sm:p-6">

      {!pwOpen && pwError && <FieldError>{pwError.message}</FieldError>}
      {oauthError && (
        <div role="alert" className="mt-4 flex gap-2 rounded-lg border border-danger-100 bg-danger-50 p-3 text-sm text-danger-700">
          <LuCircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden /> {oauthError}
        </div>
      )}

      <ul className="mt-4 divide-y divide-slate-100 rounded-xl border border-slate-200">
        <li className="flex flex-wrap items-center gap-3 p-4">
          <span className="flex size-10 items-center justify-center rounded-full bg-slate-50">
            <GoogleIcon className="size-5" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="font-semibold text-slate-900">Google</p>
            <p className="text-sm text-slate-600">{user.hasGoogle ? "Đã liên kết" : "Đăng nhập 1 chạm, không cần nhớ mật khẩu"}</p>
          </div>
          {user.hasGoogle ? (
            <Button
              variant="ghost"
              size="sm"
              onClick={unlinkGoogle}
              disabled={busy || !user.hasPassword}
              title={user.hasPassword ? undefined : "Tạo mật khẩu trước khi gỡ Google"}
            >
              Gỡ liên kết
            </Button>
          ) : googleConfigured ? (
            <div className="w-full sm:w-auto">
              <GoogleButton next="/ho-so" mode="link" label="Liên kết Google" onError={(message) => setPwError(message ? { message } : null)} disabled={busy} />
            </div>
          ) : (
            <span className="text-xs text-slate-600">Chưa cấu hình trên máy chủ</span>
          )}
        </li>

        <li className="p-4">
          <div className="flex flex-wrap items-center gap-3">
            <span className="flex size-10 items-center justify-center rounded-full bg-slate-50 text-slate-600">
              <LuKeyRound className="size-5" aria-hidden />
            </span>
            <div className="min-w-0 flex-1">
              <p className="font-semibold text-slate-900">Email & mật khẩu</p>
              <p className="text-sm text-slate-600">{user.hasPassword ? "Đã đặt mật khẩu" : "Chưa có mật khẩu — tạo để đăng nhập khi không dùng Google"}</p>
            </div>
            {!pwOpen && (
              <Button variant="outline" size="sm" onClick={() => setPwOpen(true)}>
                {user.hasPassword ? "Đổi mật khẩu" : "Tạo mật khẩu"}
              </Button>
            )}
          </div>

          {pwOpen && (
            <form onSubmit={submitPassword} className="mt-4 space-y-4 border-t border-slate-100 pt-4" noValidate>
              {user.hasPassword && (
                <div>
                  <Label htmlFor="pw-current">Mật khẩu hiện tại</Label>
                  <PasswordInput id="pw-current" autoComplete="current-password" value={form.current} onChange={(e) => set("current", e.target.value)} invalid={!!err("current")} />
                  <FieldError>{err("current")}</FieldError>
                </div>
              )}
              <div>
                <Label htmlFor="pw-new">Mật khẩu mới</Label>
                <PasswordInput id="pw-new" autoComplete="new-password" value={form.password} onChange={(e) => set("password", e.target.value)} invalid={!!err("password")} />
                <PasswordStrength value={form.password} />
                <FieldError>{err("password")}</FieldError>
              </div>
              <div>
                <Label htmlFor="pw-confirm">Xác nhận mật khẩu</Label>
                <PasswordInput id="pw-confirm" autoComplete="new-password" value={form.confirm} onChange={(e) => set("confirm", e.target.value)} invalid={!!err("confirm")} />
                <FieldError>{err("confirm") ?? (!pwError?.field ? pwError?.message : undefined)}</FieldError>
              </div>
              <div className="flex justify-end gap-2">
                <Button variant="ghost" size="sm" onClick={() => (setPwOpen(false), setPwError(null))}>
                  Huỷ
                </Button>
                <Button type="submit" size="sm" disabled={busy}>
                  {busy ? "Đang lưu…" : user.hasPassword ? "Đổi mật khẩu" : "Tạo mật khẩu"}
                </Button>
              </div>
            </form>
          )}
        </li>
      </ul>
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#DDEBED] bg-[#F3F9FA] p-4">
        <p className="text-sm text-[#4A6B6E]">Quên đăng xuất trên máy tính trường hoặc máy người khác?</p>
        <Button variant="outline" size="sm" onClick={signOutOthers} disabled={busy} className="bg-white">
          Đăng xuất khỏi thiết bị khác
        </Button>
      </div>
      </div>
    </Card>
  );
}
