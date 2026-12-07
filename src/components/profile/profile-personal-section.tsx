"use client";

import { useRef, useState, type ChangeEvent, type FormEvent } from "react";
import {
  LuBadgeCheck,
  LuCamera,
  LuCheck,
  LuInfo,
  LuMail,
  LuTrash2,
  LuUserRound,
} from "@/components/ui/icons";
import type { PublicUser } from "@/domain/types";
import {
  GRADE_LEVEL_LABELS,
  GRADE_LEVELS,
  MAX_AVATAR_BYTES,
  normalizeVnPhone,
  type GradeLevel,
} from "@/domain/profile-hub";
import { PROVINCES } from "@/domain/provinces";
import { Avatar } from "@/components/ui/avatar";
import { FieldError } from "@/components/ui/field";
import { useToast } from "@/components/ui/toast";
import { cn } from "@/lib/cn";
import { ProfileCallout, ProfileCard, ProfileSectionHead, profileInputCls } from "./profile-ui";

const ADMISSION_YEARS = Array.from({ length: 12 }, (_, idx) => 2024 + idx);

export function ProfilePersonalSection({
  user,
  personal,
  onUpdated,
}: {
  user: PublicUser;
  personal: { phone: string | null; gradeLevel: GradeLevel | null; pendingEmail: string | null };
  onUpdated: () => Promise<void> | void;
}) {
  const toast = useToast();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [name, setName] = useState(user.name);
  const [phone, setPhone] = useState(personal.phone ?? "");
  const [province, setProvince] = useState(user.province ?? "");
  const [gradeLevel, setGradeLevel] = useState<string>(personal.gradeLevel ?? "");
  const [gradYear, setGradYear] = useState<string>(user.gradYear != null ? String(user.gradYear) : "");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [savingInfo, setSavingInfo] = useState(false);

  const [avatarBusy, setAvatarBusy] = useState(false);
  const [avatarError, setAvatarError] = useState<string | null>(null);

  const [emailOpen, setEmailOpen] = useState(Boolean(personal.pendingEmail));
  const [pendingEmail, setPendingEmail] = useState<string | null>(personal.pendingEmail);
  const [newEmail, setNewEmail] = useState("");
  const [emailPassword, setEmailPassword] = useState("");
  const [otpCode, setOtpCode] = useState("");
  const [devCodeHint, setDevCodeHint] = useState<string | null>(null);
  const [emailError, setEmailError] = useState<{ field?: string; message: string } | null>(null);
  const [emailBusy, setEmailBusy] = useState(false);

  const handleAvatarChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setAvatarError(null);
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      setAvatarError("Chỉ chấp nhận ảnh JPG, PNG hoặc WebP.");
      return;
    }
    if (file.size > MAX_AVATAR_BYTES) {
      setAvatarError("Dung lượng ảnh đại diện tối đa 2 MB.");
      return;
    }
    setAvatarBusy(true);
    try {
      const form = new FormData();
      form.append("avatar", file);
      const res = await fetch("/api/account/avatar", { method: "POST", body: form });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.ok) {
        setAvatarError(data?.message ?? "Không thể tải ảnh đại diện.");
        return;
      }
      toast("Đã cập nhật ảnh đại diện", "success");
      await onUpdated();
    } catch {
      setAvatarError("Lỗi kết nối khi tải ảnh. Vui lòng thử lại.");
    } finally {
      setAvatarBusy(false);
    }
  };

  const handleRemoveAvatar = async () => {
    setAvatarBusy(true);
    setAvatarError(null);
    try {
      const res = await fetch("/api/account/avatar", { method: "DELETE" });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.ok) {
        setAvatarError(data?.message ?? "Không thể xoá ảnh đại diện.");
        return;
      }
      toast("Đã gỡ ảnh đại diện", "info");
      await onUpdated();
    } catch {
      setAvatarError("Lỗi kết nối. Vui lòng thử lại.");
    } finally {
      setAvatarBusy(false);
    }
  };

  const handleSaveInfo = async (e: FormEvent) => {
    e.preventDefault();
    const errs: Record<string, string> = {};
    const cleanName = name.trim();
    if (cleanName.length < 2 || cleanName.length > 80) {
      errs.name = "Họ và tên cần từ 2 đến 80 ký tự.";
    }
    const phoneCheck = normalizeVnPhone(phone);
    if (!phoneCheck.ok) errs.phone = phoneCheck.message;
    if (gradYear && (!/^\d{4}$/.test(gradYear) || Number(gradYear) < 2024 || Number(gradYear) > 2035)) {
      errs.gradYear = "Năm dự kiến tuyển sinh phải từ 2024 đến 2035.";
    }
    if (Object.keys(errs).length > 0) {
      setFieldErrors(errs);
      return;
    }

    setSavingInfo(true);
    setFieldErrors({});
    try {
      const res = await fetch("/api/account/profile-hub", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "update-personal",
          name: cleanName,
          phone: phone.trim() || null,
          province: province || null,
          gradeLevel: gradeLevel || null,
          gradYear: gradYear ? Number(gradYear) : null,
        }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.ok) {
        if (data?.field) setFieldErrors({ [data.field]: data.message });
        else toast(data?.message ?? "Không thể lưu thông tin cá nhân.", "error");
        return;
      }
      toast("Đã lưu thông tin cá nhân", "success");
      await onUpdated();
    } catch {
      toast("Lỗi kết nối máy chủ. Vui lòng thử lại.", "error");
    } finally {
      setSavingInfo(false);
    }
  };

  const handleRequestEmail = async (e: FormEvent) => {
    e.preventDefault();
    setEmailError(null);
    setDevCodeHint(null);
    setEmailBusy(true);
    try {
      const res = await fetch("/api/account/email", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "request",
          newEmail: newEmail.trim(),
          currentPassword: user.hasPassword ? emailPassword : undefined,
        }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.ok) {
        setEmailError({ field: data?.field, message: data?.message ?? "Không gửi được mã xác minh." });
        return;
      }
      setPendingEmail(data.pendingEmail);
      if (typeof data.devCode === "string") setDevCodeHint(data.devCode);
      toast(
        data.mailed
          ? `Đã gửi mã xác minh 6 số tới ${data.pendingEmail}`
          : "Đã tạo mã xác minh đổi email (kiểm tra hộp thư hoặc mã thử nghiệm).",
        "success",
      );
      setEmailPassword("");
    } catch {
      setEmailError({ message: "Lỗi kết nối mạng. Vui lòng thử lại." });
    } finally {
      setEmailBusy(false);
    }
  };

  const handleVerifyEmail = async (e: FormEvent) => {
    e.preventDefault();
    setEmailError(null);
    setEmailBusy(true);
    try {
      const res = await fetch("/api/account/email", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "verify", code: otpCode.trim() }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.ok) {
        setEmailError({ field: data?.field, message: data?.message ?? "Mã xác minh không hợp lệ." });
        return;
      }
      toast("Đã xác minh và cập nhật địa chỉ email mới", "success");
      setPendingEmail(null);
      setNewEmail("");
      setOtpCode("");
      setDevCodeHint(null);
      setEmailOpen(false);
      await onUpdated();
    } catch {
      setEmailError({ message: "Lỗi kết nối mạng. Vui lòng thử lại." });
    } finally {
      setEmailBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Ảnh đại diện */}
      <ProfileCard>
        <ProfileSectionHead
          icon={LuCamera}
          tone="forest"
          title="Ảnh đại diện tài khoản"
          description="Hiển thị trên thanh điều hướng Trovio, bình luận thảo luận và bảng chia sẻ nguyện vọng."
        />
        <div className="mt-5 flex flex-col gap-5 sm:flex-row sm:items-center">
          <Avatar
            name={user.name}
            src={user.avatarUrl}
            className="size-20 shrink-0 rounded-2xl text-2xl ring-2 ring-[#CFDFE2] shadow-sm"
          />
          <div className="min-w-0 flex-1 space-y-2">
            <div className="flex flex-wrap items-center gap-2.5">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={handleAvatarChange}
                className="sr-only"
              />
              <button
                type="button"
                disabled={avatarBusy}
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-xl bg-[#073A3B] px-4 text-xs font-bold text-white transition-colors hover:bg-[#0F4F50] disabled:opacity-50 sm:text-sm"
              >
                <LuCamera className="size-4 text-[#96D962]" aria-hidden />
                <span>{avatarBusy ? "Đang xử lý…" : "Tải ảnh mới lên"}</span>
              </button>
              {user.avatarUrl && (
                <button
                  type="button"
                  disabled={avatarBusy}
                  onClick={handleRemoveAvatar}
                  className="inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-xl border border-[#CFDFE2] bg-white px-3.5 text-xs font-bold text-slate-600 transition-colors hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600 disabled:opacity-50 sm:text-sm"
                >
                  <LuTrash2 className="size-4" aria-hidden />
                  <span>Gỡ ảnh</span>
                </button>
              )}
            </div>
            <p className="text-xs text-[#547274]">Hỗ trợ định dạng JPG, PNG hoặc WebP · Dung lượng tối đa 2 MB.</p>
            <FieldError>{avatarError}</FieldError>
          </div>
        </div>
      </ProfileCard>

      {/* Thông tin cá nhân & học tập */}
      <ProfileCard>
        <ProfileSectionHead
          icon={LuUserRound}
          tone="emerald"
          title="Hồ sơ học tập & liên hệ"
          description="Trovio chỉ lưu thông tin tối thiểu để cá nhân hóa khu vực xét tuyển và năm dự thi — không thu thập CCCD hay địa chỉ nhà."
        />

        <form onSubmit={handleSaveInfo} className="mt-5 space-y-5" noValidate>
          <div className="grid grid-cols-1 gap-x-6 gap-y-4 md:grid-cols-2">
            <div>
              <label htmlFor="pf-name" className="block text-[11px] font-extrabold tracking-wider text-[#335658] uppercase">
                Họ và tên <span className="text-rose-500">*</span>
              </label>
              <input
                id="pf-name"
                type="text"
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  setFieldErrors((p) => ({ ...p, name: "" }));
                }}
                autoComplete="name"
                className={cn(
                  profileInputCls,
                  fieldErrors.name && "border-rose-400 focus:border-rose-500 focus:ring-rose-500/15",
                )}
              />
              <FieldError>{fieldErrors.name}</FieldError>
            </div>

            <div>
              <label htmlFor="pf-phone" className="block text-[11px] font-extrabold tracking-wider text-[#335658] uppercase">
                Số điện thoại <span className="font-normal text-slate-400 normal-case">(tùy chọn)</span>
              </label>
              <input
                id="pf-phone"
                type="tel"
                value={phone}
                placeholder="VD: 0912345678"
                onChange={(e) => {
                  setPhone(e.target.value);
                  setFieldErrors((p) => ({ ...p, phone: "" }));
                }}
                autoComplete="tel"
                className={cn(
                  profileInputCls,
                  fieldErrors.phone && "border-rose-400 focus:border-rose-500 focus:ring-rose-500/15",
                )}
              />
              <FieldError>{fieldErrors.phone}</FieldError>
            </div>

            <div>
              <label htmlFor="pf-province" className="block text-[11px] font-extrabold tracking-wider text-[#335658] uppercase">
                Tỉnh / Thành phố <span className="font-normal text-slate-400 normal-case">(tùy chọn)</span>
              </label>
              <select
                id="pf-province"
                value={province}
                onChange={(e) => setProvince(e.target.value)}
                className={profileInputCls}
              >
                <option value="">— Chọn tỉnh / thành phố —</option>
                {PROVINCES.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
              <FieldError>{fieldErrors.province}</FieldError>
            </div>

            <div>
              <label htmlFor="pf-grade" className="block text-[11px] font-extrabold tracking-wider text-[#335658] uppercase">
                Khối lớp hiện tại <span className="font-normal text-slate-400 normal-case">(tùy chọn)</span>
              </label>
              <select
                id="pf-grade"
                value={gradeLevel}
                onChange={(e) => setGradeLevel(e.target.value)}
                className={profileInputCls}
              >
                <option value="">— Chọn khối lớp —</option>
                {GRADE_LEVELS.map((g) => (
                  <option key={g} value={g}>
                    {GRADE_LEVEL_LABELS[g]}
                  </option>
                ))}
              </select>
              <FieldError>{fieldErrors.gradeLevel}</FieldError>
            </div>

            <div>
              <label htmlFor="pf-year" className="block text-[11px] font-extrabold tracking-wider text-[#335658] uppercase">
                Năm dự kiến tuyển sinh <span className="font-normal text-slate-400 normal-case">(tùy chọn)</span>
              </label>
              <select
                id="pf-year"
                value={gradYear}
                onChange={(e) => setGradYear(e.target.value)}
                className={profileInputCls}
              >
                <option value="">— Chọn năm tuyển sinh —</option>
                {ADMISSION_YEARS.map((y) => (
                  <option key={y} value={String(y)}>
                    Năm {y}
                  </option>
                ))}
              </select>
              <FieldError>{fieldErrors.gradYear}</FieldError>
            </div>
          </div>

          <div className="flex justify-end border-t border-[#EBF2F3] pt-4">
            <button
              type="submit"
              disabled={savingInfo}
              className="inline-flex h-11 cursor-pointer items-center gap-2 rounded-xl bg-[#073A3B] px-6 text-sm font-extrabold text-white shadow-xs transition-colors hover:bg-[#0F4F50] disabled:opacity-50"
            >
              <LuCheck className="size-4 text-[#96D962]" aria-hidden />
              <span>{savingInfo ? "Đang lưu thay đổi…" : "Lưu thông tin hồ sơ"}</span>
            </button>
          </div>
        </form>
      </ProfileCard>

      {/* Địa chỉ email (xác minh OTP trước khi thay đổi) */}
      <ProfileCard>
        <ProfileSectionHead
          icon={LuMail}
          tone="teal"
          title="Địa chỉ Email đăng nhập"
          description="Email mới bắt buộc xác thực bằng mã OTP 6 số gửi trực tiếp qua hộp thư trước khi chuyển đổi."
          actions={
            !emailOpen ? (
              <button
                type="button"
                onClick={() => {
                  setEmailOpen(true);
                  setEmailError(null);
                }}
                className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-xl border border-[#CFDFE2] bg-[#F3F9FA] px-3.5 text-xs font-bold text-[#073A3B] transition-colors hover:border-[#57D061] hover:bg-[#EEF9EE]"
              >
                <LuMail className="size-3.5 text-[#0F4F50]" aria-hidden />
                <span>Đổi địa chỉ email</span>
              </button>
            ) : null
          }
        />

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#DCEAEB] bg-[#F7FBFB] p-4">
          <div className="min-w-0">
            <p className="text-[11px] font-extrabold tracking-wider text-[#547274] uppercase">Email hiện tại</p>
            <p className="mt-0.5 truncate text-sm font-bold text-[#073A3B]">{user.email}</p>
          </div>
          {user.verified && (
            <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-bold text-emerald-700">
              <LuBadgeCheck className="size-3.5" aria-hidden /> Đã xác minh
            </span>
          )}
        </div>

        {emailOpen && (
          <div className="mt-4 rounded-2xl border border-[#CFDFE2] bg-[#F7FBFB] p-5">
            {pendingEmail ? (
              <form onSubmit={handleVerifyEmail} className="space-y-4">
                <ProfileCallout icon={LuInfo} tone="forest">
                  Nhập mã xác minh 6 số đã gửi tới <strong>{pendingEmail}</strong> để hoàn tất đổi email.
                  {devCodeHint ? ` (Mã kiểm thử cục bộ: ${devCodeHint})` : ""}
                </ProfileCallout>
                <div className="max-w-xs">
                  <label htmlFor="email-otp" className="block text-[11px] font-extrabold tracking-wider text-[#335658] uppercase">
                    Mã xác minh 6 số
                  </label>
                  <input
                    id="email-otp"
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    value={otpCode}
                    onChange={(e) => {
                      setOtpCode(e.target.value.replace(/\D/g, "").slice(0, 6));
                      setEmailError(null);
                    }}
                    placeholder="000000"
                    className={cn(profileInputCls, "font-mono text-base tracking-[0.25em]")}
                  />
                  <FieldError>{emailError?.message}</FieldError>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="submit"
                    disabled={emailBusy || otpCode.length !== 6}
                    className="inline-flex h-10 cursor-pointer items-center rounded-xl bg-[#073A3B] px-4 text-xs font-bold text-white hover:bg-[#0F4F50] disabled:opacity-50 sm:text-sm"
                  >
                    {emailBusy ? "Đang xác minh…" : "Xác minh & đổi email"}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setPendingEmail(null);
                      setOtpCode("");
                      setEmailError(null);
                    }}
                    className="inline-flex h-10 cursor-pointer items-center rounded-xl border border-[#CFDFE2] bg-white px-4 text-xs font-bold text-slate-600 hover:bg-slate-50 sm:text-sm"
                  >
                    Nhập lại email khác
                  </button>
                </div>
              </form>
            ) : (
              <form onSubmit={handleRequestEmail} className="space-y-4">
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  <div>
                    <label htmlFor="new-email" className="block text-[11px] font-extrabold tracking-wider text-[#335658] uppercase">
                      Địa chỉ Email mới
                    </label>
                    <input
                      id="new-email"
                      type="email"
                      value={newEmail}
                      onChange={(e) => {
                        setNewEmail(e.target.value);
                        setEmailError(null);
                      }}
                      placeholder="ban@example.com"
                      className={profileInputCls}
                    />
                    <FieldError>{emailError?.field === "email" ? emailError.message : undefined}</FieldError>
                  </div>
                  {user.hasPassword && (
                    <div>
                      <label htmlFor="email-pw" className="block text-[11px] font-extrabold tracking-wider text-[#335658] uppercase">
                        Mật khẩu hiện tại (xác thực chủ tài khoản)
                      </label>
                      <input
                        id="email-pw"
                        type="password"
                        value={emailPassword}
                        onChange={(e) => {
                          setEmailPassword(e.target.value);
                          setEmailError(null);
                        }}
                        placeholder="••••••"
                        className={profileInputCls}
                      />
                      <FieldError>{emailError?.field === "current" ? emailError.message : undefined}</FieldError>
                    </div>
                  )}
                </div>
                {emailError && !emailError.field && <FieldError>{emailError.message}</FieldError>}
                <div className="flex flex-wrap gap-2">
                  <button
                    type="submit"
                    disabled={emailBusy}
                    className="inline-flex h-10 cursor-pointer items-center rounded-xl bg-[#073A3B] px-4 text-xs font-bold text-white hover:bg-[#0F4F50] disabled:opacity-50 sm:text-sm"
                  >
                    {emailBusy ? "Đang gửi mã…" : "Gửi mã OTP 6 số"}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setEmailOpen(false);
                      setEmailError(null);
                    }}
                    className="inline-flex h-10 cursor-pointer items-center rounded-xl border border-[#CFDFE2] bg-white px-4 text-xs font-bold text-slate-600 hover:bg-slate-50 sm:text-sm"
                  >
                    Huỷ
                  </button>
                </div>
              </form>
            )}
          </div>
        )}
      </ProfileCard>
    </div>
  );
}
