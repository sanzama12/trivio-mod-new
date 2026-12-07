"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import {
  LuBadgeCheck,
  LuCircleAlert,
  LuDownload,
  LuEye,
  LuEyeOff,
  LuInfo,
  LuKeyRound,
  LuLink2,
  LuLogOut,
  LuMailCheck,
  LuMonitor,
  LuSettings,
  LuShieldAlert,
  LuShieldCheck,
  LuTrash2,
} from "@/components/ui/icons";
import type { PublicUser } from "@/domain/types";
import type { UserPrivacySettings } from "@/domain/profile-hub";
import { GoogleButton, GoogleIcon } from "@/components/auth/google-button";
import { oauthErrorMessage } from "@/components/auth/oauth-errors";
import { PasswordStrength } from "@/components/auth/password-input";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { FieldError } from "@/components/ui/field";
import { IconMedallion } from "@/components/ui/icon-medallion";
import { useToast } from "@/components/ui/toast";
import { cn } from "@/lib/cn";
import {
  ProfileCallout,
  ProfileCard,
  ProfileSectionHead,
  ProfileToggleSwitch,
} from "./profile-ui";

type PwField = "current" | "password" | "confirm";

function PasswordInputBox({
  id,
  label,
  value,
  onChange,
  autoComplete,
  error,
  showStrength = false,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  autoComplete: string;
  error?: string;
  showStrength?: boolean;
}) {
  const [visible, setVisible] = useState(false);
  return (
    <div>
      <label htmlFor={id} className="block text-[11px] font-bold tracking-wider text-[#4C6A6C] uppercase">
        {label}
      </label>
      <div className="relative mt-2">
        <input
          id={id}
          type={visible ? "text" : "password"}
          value={value}
          autoComplete={autoComplete}
          placeholder="••••••••"
          onChange={(e) => onChange(e.target.value)}
          className={cn(
            "h-11 w-full rounded-xl border bg-white px-3.5 pr-11 text-sm font-medium text-slate-800 placeholder:font-normal placeholder:text-slate-400 transition-all focus:outline-none focus:ring-4",
            error
              ? "border-rose-400 focus:border-rose-500 focus:ring-rose-500/15"
              : "border-[#CFDFE2] focus:border-[#41A336] focus:ring-[#57D061]/15",
          )}
        />
        <button
          type="button"
          onClick={() => setVisible((v) => !v)}
          aria-label={visible ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
          className="absolute top-1/2 right-2 inline-flex size-8 -translate-y-1/2 cursor-pointer items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-[#F3F9FA] hover:text-[#073A3B]"
        >
          {visible ? <LuEye className="size-4" aria-hidden /> : <LuEyeOff className="size-4" aria-hidden />}
        </button>
      </div>
      {showStrength && <PasswordStrength value={value} />}
      <FieldError>{error}</FieldError>
    </div>
  );
}

/* ───────────── 2.3 MẬT KHẨU VÀ BẢO MẬT ───────────── */
export function ProfileSecuritySection({
  user,
  onUpdated,
  onLogout,
}: {
  user: PublicUser;
  onUpdated: () => Promise<void> | void;
  onLogout: () => Promise<void>;
}) {
  const toast = useToast();
  const [form, setForm] = useState({ current: "", password: "", confirm: "" });
  const [pwError, setPwError] = useState<{ field?: PwField; message: string } | null>(null);
  const [saving, setSaving] = useState(false);
  const [verifyBusy, setVerifyBusy] = useState(false);
  const [revokeBusy, setRevokeBusy] = useState(false);
  const [confirmRevoke, setConfirmRevoke] = useState(false);

  const setField = (k: PwField, v: string) => {
    setForm((prev) => ({ ...prev, [k]: v }));
    if (pwError?.field === k || !pwError?.field) setPwError(null);
  };

  const handlePasswordSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (user.hasPassword && !form.current) {
      return setPwError({ field: "current", message: "Vui lòng nhập mật khẩu hiện tại." });
    }
    if (user.hasPassword && form.current === form.password) {
      return setPwError({ field: "password", message: "Mật khẩu mới phải khác mật khẩu hiện tại." });
    }
    if (form.password !== form.confirm) {
      return setPwError({ field: "confirm", message: "Mật khẩu xác nhận không khớp." });
    }
    setSaving(true);
    setPwError(null);
    try {
      const res = await fetch("/api/account/password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.ok) {
        setPwError({ field: data?.field, message: data?.message ?? "Không thể cập nhật mật khẩu." });
        return;
      }
      setForm({ current: "", password: "", confirm: "" });
      toast(
        user.hasPassword
          ? "Đã đổi mật khẩu thành công (các phiên thiết bị khác đã được đăng xuất)"
          : "Đã thiết lập mật khẩu cho tài khoản",
        "success",
      );
      await onUpdated();
    } catch {
      setPwError({ message: "Lỗi kết nối mạng. Vui lòng thử lại." });
    } finally {
      setSaving(false);
    }
  };

  const handleResendVerify = async () => {
    setVerifyBusy(true);
    try {
      const res = await fetch("/api/auth/verify-email/resend", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: user.email }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.ok) {
        toast(data?.message ?? "Không gửi lại được mã xác minh.", "warning");
        return;
      }
      toast("Đã gửi lại mã xác minh tới email của bạn", "success");
    } catch {
      toast("Lỗi kết nối mạng.", "error");
    } finally {
      setVerifyBusy(false);
    }
  };

  const handleRevokeAll = async () => {
    setRevokeBusy(true);
    try {
      const res = await fetch("/api/account/sessions", { method: "DELETE" });
      if (!res.ok) {
        toast("Không đăng xuất được các thiết bị khác.", "error");
        return;
      }
      setConfirmRevoke(false);
      toast("Đã đăng xuất khỏi tất cả thiết bị khác", "success");
    } catch {
      toast("Lỗi kết nối mạng.", "error");
    } finally {
      setRevokeBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <ProfileCard>
        <ProfileSectionHead
          icon={LuKeyRound}
          tone="forest"
          title={user.hasPassword ? "Đổi mật khẩu đăng nhập" : "Thiết lập mật khẩu đăng nhập"}
          description="Bảo vệ tài khoản Trovio bằng mật khẩu mạnh. Khi cập nhật mật khẩu, các thiết bị khác sẽ tự động đăng xuất để đảm bảo an toàn."
          actions={
            <Link
              href="/quen-mat-khau"
              className="inline-flex h-9 items-center rounded-xl border border-[#CFDFE2] bg-[#F3F9FA] px-3.5 text-xs font-bold text-[#0F4F50] transition-colors hover:border-[#0F4F50] hover:bg-white hover:text-[#073A3B]"
            >
              Quên mật khẩu?
            </Link>
          }
        />

        <ProfileCallout icon={LuInfo} tone="forest" className="mt-4">
          Mật khẩu mới cần tối thiểu <strong>8 ký tự</strong> (bao gồm chữ in hoa, chữ số) và không trùng với mật khẩu hiện tại.
        </ProfileCallout>

        <form onSubmit={handlePasswordSubmit} className="mt-5 space-y-4" noValidate>
          {user.hasPassword && (
            <PasswordInputBox
              id="sec-pw-cur"
              label="Mật khẩu hiện tại"
              value={form.current}
              onChange={(v) => setField("current", v)}
              autoComplete="current-password"
              error={pwError?.field === "current" ? pwError.message : undefined}
            />
          )}
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <PasswordInputBox
              id="sec-pw-new"
              label="Mật khẩu mới"
              value={form.password}
              onChange={(v) => setField("password", v)}
              autoComplete="new-password"
              showStrength
              error={pwError?.field === "password" ? pwError.message : undefined}
            />
            <PasswordInputBox
              id="sec-pw-cfm"
              label="Xác nhận mật khẩu mới"
              value={form.confirm}
              onChange={(v) => setField("confirm", v)}
              autoComplete="new-password"
              error={pwError?.field === "confirm" ? pwError.message : !pwError?.field ? pwError?.message : undefined}
            />
          </div>
          <div className="pt-2">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex h-11 cursor-pointer items-center gap-2 rounded-xl bg-[#073A3B] px-5 text-sm font-bold text-white shadow-xs transition-colors hover:bg-[#0F4F50] disabled:opacity-50"
            >
              <LuKeyRound className="size-4 text-[#96D962]" aria-hidden />
              <span>{saving ? "Đang cập nhật…" : user.hasPassword ? "Cập nhật mật khẩu" : "Thiết lập mật khẩu"}</span>
            </button>
          </div>
        </form>
      </ProfileCard>

      {/* Xác minh email & Quản lý phiên đăng nhập */}
      <ProfileCard className="space-y-4">
        <ProfileSectionHead
          icon={LuShieldCheck}
          tone="emerald"
          title="Xác minh email & phiên đăng nhập"
          description="Kiểm soát danh tính email chính thức và quản lý các phiên hoạt động trên thiết bị."
        />

        <div className="flex flex-wrap items-center justify-between gap-3.5 rounded-2xl border border-[#DCEAEB] bg-gradient-to-br from-[#F7FBFB] to-white p-4">
          <div className="flex items-center gap-3.5">
            <IconMedallion
              icon={LuMailCheck}
              tone={user.verified ? "emerald" : "amber"}
              size="md"
              interactive={false}
            />
            <div>
              <p className="text-sm font-extrabold text-[#073A3B]">Trạng thái xác minh email</p>
              <p className="mt-0.5 text-xs font-medium text-[#526E70]">{user.email}</p>
            </div>
          </div>
          {user.verified ? (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3.5 py-1 text-xs font-bold text-emerald-700">
              <LuBadgeCheck className="size-4" aria-hidden /> Đã xác minh
            </span>
          ) : (
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={verifyBusy}
                onClick={() => void handleResendVerify()}
                className="inline-flex h-9 cursor-pointer items-center rounded-xl border border-[#CFDFE2] bg-white px-3.5 text-xs font-bold text-[#355658] transition-colors hover:border-[#0F4F50] hover:bg-[#F3F9FA] hover:text-[#073A3B] disabled:opacity-50"
              >
                {verifyBusy ? "Đang gửi…" : "Gửi lại mã"}
              </button>
              <Link
                href={`/xac-thuc-email?email=${encodeURIComponent(user.email)}&next=%2Fho-so`}
                className="inline-flex h-9 items-center rounded-xl bg-[#073A3B] px-3.5 text-xs font-bold text-white transition-colors hover:bg-[#0F4F50]"
              >
                Nhập mã xác minh
              </Link>
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3.5 rounded-2xl border border-[#DCEAEB] bg-gradient-to-br from-[#F7FBFB] to-white p-4">
          <div className="flex items-start gap-3.5">
            <IconMedallion icon={LuMonitor} tone="forest" size="md" interactive={false} className="mt-0.5" />
            <div className="max-w-lg">
              <p className="text-sm font-extrabold text-[#073A3B]">Quản lý phiên đăng nhập từ xa</p>
              <p className="mt-0.5 text-xs leading-relaxed text-[#526E70]">
                Thu hồi ngay lập tức mọi phiên đăng nhập cũ nếu bạn từng sử dụng máy tính công cộng hoặc thiết bị lạ.
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={revokeBusy}
              onClick={() => setConfirmRevoke(true)}
              className="inline-flex h-9 cursor-pointer items-center rounded-xl border border-[#CFDFE2] bg-white px-3.5 text-xs font-bold text-[#355658] transition-colors hover:border-amber-300 hover:bg-amber-50 hover:text-amber-900"
            >
              Đăng xuất thiết bị khác
            </button>
            <button
              type="button"
              onClick={() => void onLogout()}
              className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50/75 px-3.5 text-xs font-bold text-rose-700 transition-colors hover:bg-rose-100"
            >
              <LuLogOut className="size-3.5" aria-hidden /> Đăng xuất
            </button>
          </div>
        </div>
      </ProfileCard>

      <ConfirmDialog
        open={confirmRevoke}
        tone="warning"
        title="Đăng xuất khỏi mọi thiết bị khác?"
        confirmLabel="Đăng xuất tất cả"
        cancelLabel="Huỷ"
        onCancel={() => setConfirmRevoke(false)}
        onConfirm={() => void handleRevokeAll()}
      >
        Tất cả phiên đăng nhập trên điện thoại hoặc máy tính khác sẽ lập tức hết hiệu lực. Thiết bị hiện tại của bạn vẫn tiếp tục đăng nhập.
      </ConfirmDialog>
    </div>
  );
}

/* ───────────── 2.4 LIÊN KẾT TÀI KHOẢN GOOGLE ───────────── */
export function ProfileConnectedSection({
  user,
  googleConfigured,
  oauthErrorCode,
  onUpdated,
  onGoToSecurity,
}: {
  user: PublicUser;
  googleConfigured: boolean;
  oauthErrorCode?: string;
  onUpdated: () => Promise<void> | void;
  onGoToSecurity: () => void;
}) {
  const toast = useToast();
  const [unlinkOpen, setUnlinkOpen] = useState(false);
  const [unlinkPassword, setUnlinkPassword] = useState("");
  const [errMsg, setErrMsg] = useState<string | null>(oauthErrorMessage(oauthErrorCode));
  const [busy, setBusy] = useState(false);

  const handleUnlink = async (e: FormEvent) => {
    e.preventDefault();
    if (!unlinkPassword) {
      setErrMsg("Vui lòng nhập mật khẩu hiện tại để xác thực huỷ liên kết Google.");
      return;
    }
    setBusy(true);
    setErrMsg(null);
    try {
      const res = await fetch("/api/account/google", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ currentPassword: unlinkPassword }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.ok) {
        setErrMsg(data?.message ?? "Không gỡ được liên kết Google.");
        return;
      }
      setUnlinkOpen(false);
      setUnlinkPassword("");
      toast("Đã huỷ liên kết tài khoản Google", "info");
      await onUpdated();
    } catch {
      setErrMsg("Lỗi kết nối mạng. Vui lòng thử lại.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <ProfileCard className="space-y-5">
      <ProfileSectionHead
        icon={LuLink2}
        tone="teal"
        title="Tài khoản liên kết (Google OAuth 2.0)"
        description="Trovio chỉ yêu cầu quyền định danh cơ bản (OpenID / email / tên) — tuyệt đối không truy cập Gmail, Drive hay lưu token ngoài mục đích đăng nhập."
      />

      {errMsg && (
        <ProfileCallout icon={LuCircleAlert} tone="rose">
          <span role="alert">{errMsg}</span>
        </ProfileCallout>
      )}

      <div className="rounded-2xl border border-[#DCEAEB] bg-gradient-to-br from-[#F7FBFB] to-white p-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <span className="flex size-12 shrink-0 items-center justify-center rounded-2xl border border-[#CFDFE2] bg-white shadow-2xs">
              <GoogleIcon className="size-5" />
            </span>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <p className="text-sm font-extrabold text-[#073A3B]">Google Workspace / Gmail</p>
                <span
                  className={cn(
                    "rounded-full px-2.5 py-0.5 text-[11px] font-bold",
                    user.hasGoogle
                      ? "border border-emerald-200 bg-emerald-50 text-emerald-700"
                      : "border border-[#CFDFE2] bg-white text-[#526E70]",
                  )}
                >
                  {user.hasGoogle ? "Đã liên kết" : "Chưa liên kết"}
                </span>
              </div>
              <p className="mt-0.5 text-xs text-[#526E70]">
                {user.hasGoogle
                  ? `Đang liên kết với địa chỉ: ${user.email}`
                  : "Liên kết để đăng nhập 1 chạm an toàn bằng tài khoản Google trùng email."}
              </p>
            </div>
          </div>

          {user.hasGoogle ? (
            user.hasPassword ? (
              <button
                type="button"
                onClick={() => {
                  setUnlinkOpen((v) => !v);
                  setErrMsg(null);
                }}
                className="inline-flex h-10 cursor-pointer items-center rounded-xl border border-rose-200 bg-white px-4 text-xs font-bold text-rose-700 transition-colors hover:bg-rose-50"
              >
                Huỷ liên kết Google
              </button>
            ) : (
              <button
                type="button"
                onClick={onGoToSecurity}
                className="inline-flex h-10 cursor-pointer items-center rounded-xl border border-amber-300 bg-amber-50 px-4 text-xs font-bold text-amber-900 transition-colors hover:bg-amber-100"
              >
                Tạo mật khẩu trước khi gỡ
              </button>
            )
          ) : googleConfigured ? (
            <div className="w-full sm:w-auto">
              <GoogleButton
                next="/ho-so?tab=connected"
                mode="link"
                label="Liên kết tài khoản Google"
                onError={(m) => setErrMsg(m || null)}
              />
            </div>
          ) : (
            <span className="rounded-xl border border-[#CFDFE2] bg-white px-3 py-1.5 text-xs font-semibold text-[#526E70]">
              Chưa cấu hình OAuth trên máy chủ
            </span>
          )}
        </div>

        {user.hasGoogle && !user.hasPassword && (
          <ProfileCallout icon={LuInfo} tone="amber" className="mt-4">
            Google hiện là phương thức đăng nhập duy nhất của bạn. Hãy thiết lập mật khẩu tại mục{" "}
            <strong>Mật khẩu & bảo mật</strong> trước khi huỷ liên kết.
          </ProfileCallout>
        )}

        {unlinkOpen && user.hasGoogle && user.hasPassword && (
          <form onSubmit={handleUnlink} className="mt-4 space-y-3 border-t border-[#E4EFF0] pt-4">
            <p className="text-xs font-bold text-[#073A3B]">
              Xác thực lại bằng mật khẩu hiện tại để huỷ liên kết Google:
            </p>
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="password"
                value={unlinkPassword}
                onChange={(e) => {
                  setUnlinkPassword(e.target.value);
                  setErrMsg(null);
                }}
                placeholder="Nhập mật khẩu hiện tại"
                className="h-10 min-w-[220px] flex-1 rounded-xl border border-[#CFDFE2] bg-white px-3.5 text-sm font-medium text-slate-800 focus:border-[#41A336] focus:outline-none focus:ring-4 focus:ring-[#57D061]/15"
              />
              <button
                type="submit"
                disabled={busy}
                className="inline-flex h-10 cursor-pointer items-center rounded-xl bg-rose-600 px-4 text-xs font-bold text-white transition-colors hover:bg-rose-700 disabled:opacity-50"
              >
                {busy ? "Đang xử lý…" : "Xác nhận huỷ liên kết"}
              </button>
              <button
                type="button"
                onClick={() => setUnlinkOpen(false)}
                className="inline-flex h-10 cursor-pointer items-center rounded-xl border border-[#CFDFE2] bg-white px-3.5 text-xs font-bold text-[#355658] hover:bg-[#F3F9FA]"
              >
                Huỷ
              </button>
            </div>
          </form>
        )}
      </div>
    </ProfileCard>
  );
}

/* ───────────── 2.10 CÀI ĐẶT VÀ QUYỀN RIÊNG TƯ ───────────── */
export function ProfilePrivacySection({
  user,
  privacy,
  onUpdatePrivacy,
  onLogout,
}: {
  user: PublicUser;
  privacy: UserPrivacySettings;
  onUpdatePrivacy: (
    patch: Partial<
      Pick<UserPrivacySettings, "notificationsEnabled" | "admissionAlertsEnabled" | "aiPersonalizationEnabled">
    >,
  ) => Promise<void>;
  onLogout: () => Promise<void>;
}) {
  const router = useRouter();
  const toast = useToast();
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [reauthInput, setReauthInput] = useState("");
  const [deleteErr, setDeleteErr] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);

  const handleConfirmDelete = async () => {
    setDeleteErr(null);
    if (!reauthInput.trim()) {
      setDeleteErr(
        user.hasPassword
          ? "Vui lòng nhập mật khẩu hiện tại để xác thực."
          : "Vui lòng nhập chính xác email của bạn để xác nhận.",
      );
      return;
    }
    setDeleting(true);
    try {
      const res = await fetch("/api/account", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          user.hasPassword ? { currentPassword: reauthInput } : { confirmEmail: reauthInput.trim() },
        ),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.ok) {
        setDeleteErr(data?.message ?? "Không xoá được tài khoản.");
        return;
      }
      setConfirmDeleteOpen(false);
      toast("Đã xoá vĩnh viễn tài khoản và toàn bộ dữ liệu cá nhân", "info");
      router.push("/");
      router.refresh();
    } catch {
      setDeleteErr("Lỗi kết nối mạng. Vui lòng thử lại.");
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      <ProfileCard className="space-y-5">
        <ProfileSectionHead
          icon={LuSettings}
          tone="forest"
          title="Thông báo & quyền riêng tư"
          description="Thông tin học tập, kết quả trắc nghiệm và lịch sử tư vấn AI luôn được bảo mật riêng tư, chỉ hiển thị với chính chủ tài khoản."
        />

        <div className="divide-y divide-[#E8F1F2] overflow-hidden rounded-2xl border border-[#DCEAEB] bg-[#FBFEFE]">
          <ProfileToggleSwitch
            checked={privacy.notificationsEnabled}
            onChange={(next) => void onUpdatePrivacy({ notificationsEnabled: next })}
            label="Bật thông báo trên hệ thống"
            description="Hiển thị cập nhật hoạt động cá nhân và thông báo chung trên chuông thông báo Trovio."
          />

          <ProfileToggleSwitch
            checked={privacy.admissionAlertsEnabled}
            onChange={(next) => void onUpdatePrivacy({ admissionAlertsEnabled: next })}
            label="Nhận cảnh báo mốc tuyển sinh quan trọng"
            description="Thông báo sớm khi có cập nhật đề án tuyển sinh, điểm chuẩn mới hoặc hạn nộp hồ sơ của Bộ GD&ĐT."
          />

          <ProfileToggleSwitch
            checked={privacy.aiPersonalizationEnabled}
            onChange={(next) => void onUpdatePrivacy({ aiPersonalizationEnabled: next })}
            label="Cho phép cá nhân hoá Trợ lý AI Trovio theo hồ sơ"
            description="Chỉ sử dụng ngành yêu thích & môn thế mạnh do bạn chủ động khai báo để gợi ý sát hơn khi bật tuỳ chọn này."
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#DCEAEB] bg-gradient-to-br from-[#F7FBFB] to-white p-4">
          <div className="flex items-start gap-3.5">
            <IconMedallion icon={LuDownload} tone="forest" size="md" interactive={false} className="mt-0.5" />
            <div className="max-w-lg">
              <p className="text-sm font-extrabold text-[#073A3B]">Tải xuống bản sao dữ liệu cá nhân</p>
              <p className="mt-0.5 text-xs leading-relaxed text-[#526E70]">
                Xuất tệp JSON chuẩn hoá chứa toàn bộ hồ sơ học tập, kết quả trắc nghiệm, danh sách yêu thích, bản so sánh, nguyện vọng và lịch sử tư vấn của bạn.
              </p>
            </div>
          </div>
          <a
            href="/api/account/export"
            download="trovio-ho-so-ca-nhan.json"
            className="inline-flex h-10 items-center gap-2 rounded-xl border border-[#CFDFE2] bg-white px-4 text-xs font-bold text-[#073A3B] shadow-2xs transition-colors hover:border-[#0F4F50] hover:bg-[#F3F9FA]"
          >
            <LuDownload className="size-4 text-[#0F4F50]" aria-hidden />
            <span>Tải dữ liệu (JSON)</span>
          </a>
        </div>
      </ProfileCard>

      {/* Xoá tài khoản (yêu cầu xác thực lại) */}
      <section className="rounded-[22px] border border-rose-200/90 bg-gradient-to-br from-rose-50/70 via-white to-rose-50/35 p-5 shadow-[0_12px_32px_-18px_rgba(225,29,72,0.12)] sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex min-w-0 flex-1 items-start gap-3.5">
            <IconMedallion icon={LuShieldAlert} tone="rose" size="md" interactive={false} className="mt-0.5" />
            <div className="min-w-0 flex-1">
              <p className="text-[11px] font-extrabold tracking-wider text-rose-700 uppercase">
                Vùng thao tác không thể hoàn tác
              </p>
              <h3 className="mt-0.5 text-base font-extrabold text-slate-900">Xoá vĩnh viễn tài khoản Trovio</h3>
              <p className="mt-1 text-xs leading-relaxed text-slate-600">
                Toàn bộ tài khoản, kết quả trắc nghiệm hướng nghiệp, trường & ngành yêu thích, bản so sánh đã lưu, nguyện vọng cá nhân và lịch sử trò chuyện AI sẽ bị xoá vĩnh viễn khỏi máy chủ.
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void onLogout()}
              className="inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-xl border border-[#CFDFE2] bg-white px-4 text-xs font-bold text-[#355658] transition-colors hover:border-[#0F4F50] hover:bg-[#F3F9FA] hover:text-[#073A3B]"
            >
              <LuLogOut className="size-4" aria-hidden /> Đăng xuất
            </button>
            <button
              type="button"
              onClick={() => {
                setReauthInput("");
                setDeleteErr(null);
                setConfirmDeleteOpen(true);
              }}
              className="inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-xl bg-rose-600 px-4 text-xs font-bold text-white shadow-xs transition-colors hover:bg-rose-700"
            >
              <LuTrash2 className="size-4" aria-hidden /> Xoá tài khoản
            </button>
          </div>
        </div>
      </section>

      <ConfirmDialog
        open={confirmDeleteOpen}
        tone="danger"
        title="Xác nhận xoá vĩnh viễn tài khoản?"
        confirmLabel={deleting ? "Đang xoá…" : "Xoá vĩnh viễn"}
        cancelLabel="Huỷ"
        onCancel={() => {
          if (!deleting) setConfirmDeleteOpen(false);
        }}
        onConfirm={() => void handleConfirmDelete()}
      >
        <p>
          Tài khoản <strong>{user.email}</strong> cùng toàn bộ kết quả trắc nghiệm, yêu thích, bản so sánh, nguyện vọng và lịch sử tư vấn AI sẽ bị xoá vĩnh viễn và không thể khôi phục.
        </p>
        <div className="mt-4">
          <label htmlFor="del-reauth" className="block text-xs font-bold text-slate-700">
            {user.hasPassword
              ? "Nhập mật khẩu hiện tại để xác thực:"
              : `Nhập chính xác email (${user.email}) để xác nhận:`}
          </label>
          <input
            id="del-reauth"
            type={user.hasPassword ? "password" : "email"}
            value={reauthInput}
            onChange={(e) => {
              setReauthInput(e.target.value);
              setDeleteErr(null);
            }}
            placeholder={user.hasPassword ? "••••••••" : user.email}
            className="mt-1.5 h-10 w-full rounded-xl border border-slate-300 bg-white px-3.5 text-sm font-medium text-slate-900 focus:border-rose-500 focus:outline-none focus:ring-4 focus:ring-rose-500/15"
          />
          <FieldError>{deleteErr}</FieldError>
        </div>
      </ConfirmDialog>
    </div>
  );
}
