"use client";

import { useRef, useState, type ChangeEvent, type FormEvent } from "react";
import { LuCamera, LuCheck, LuInfo, LuMail, LuTrash2 } from "@/components/ui/icons";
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

  // Form thông tin cá nhân cốt lõi
  const [name, setName] = useState(user.name);
  const [phone, setPhone] = useState(personal.phone ?? "");
  const [province, setProvince] = useState(user.province ?? "");
  const [gradeLevel, setGradeLevel] = useState<string>(personal.gradeLevel ?? "");
  const [gradYear, setGradYear] = useState<string>(user.gradYear != null ? String(user.gradYear) : "");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [savingInfo, setSavingInfo] = useState(false);

  // Ảnh đại diện
  const [avatarBusy, setAvatarBusy] = useState(false);
  const [avatarError, setAvatarError] = useState<string | null>(null);

  // Đổi email xác minh OTP 2 bước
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
      <section className="rounded-xl border border-slate-200/85 bg-white p-6 shadow-2xs">
        <h2 className="text-base font-bold text-slate-900">Ảnh đại diện</h2>
        <div className="mt-4 flex flex-col gap-4 sm:flex-row sm:items-center">
          <Avatar name={user.name} src={user.avatarUrl} className="size-20 shrink-0 rounded-2xl text-2xl" />
          <div className="min-w-0 flex-1 space-y-2">
            <div className="flex flex-wrap items-center gap-2">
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
                className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-lg bg-[#073A3B] px-4 text-sm font-semibold text-white transition-colors hover:bg-[#0F4F50] disabled:opacity-50"
              >
                <LuCamera className="size-4" aria-hidden />
                <span>{avatarBusy ? "Đang xử lý…" : "Tải ảnh lên"}</span>
              </button>
              {user.avatarUrl && (
                <button
                  type="button"
                  disabled={avatarBusy}
                  onClick={handleRemoveAvatar}
                  className="inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 text-sm font-semibold text-slate-600 transition-colors hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600 disabled:opacity-50"
                >
                  <LuTrash2 className="size-4" aria-hidden />
                  <span>Gỡ ảnh</span>
                </button>
              )}
            </div>
            <p className="text-xs text-slate-500">Hỗ trợ JPG, PNG hoặc WebP · Dung lượng tối đa 2 MB.</p>
            <FieldError>{avatarError}</FieldError>
          </div>
        </div>
      </section>

      {/* Thông tin cá nhân tối giản */}
      <section className="rounded-xl border border-slate-200/85 bg-white p-6 shadow-2xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-slate-900">Thông tin cá nhân</h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Trovio chỉ thu thập thông tin tối thiểu phục vụ học tập — không yêu cầu CCCD, địa chỉ nhà hay thông tin nhạy cảm.
            </p>
          </div>
        </div>

        <form onSubmit={handleSaveInfo} className="mt-5 space-y-5" noValidate>
          <div className="grid grid-cols-1 gap-x-6 gap-y-4 md:grid-cols-2">
            <div>
              <label htmlFor="pf-name" className="block text-[11px] font-bold tracking-wider text-slate-500 uppercase">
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
                  "mt-2 h-11 w-full rounded-lg border bg-white px-3.5 text-sm text-slate-800 focus:outline-none focus:ring-2",
                  fieldErrors.name
                    ? "border-rose-400 focus:border-rose-500 focus:ring-rose-500/15"
                    : "border-slate-200 focus:border-[#0F4F50] focus:ring-[#0F4F50]/15",
                )}
              />
              <FieldError>{fieldErrors.name}</FieldError>
            </div>

            <div>
              <label htmlFor="pf-phone" className="block text-[11px] font-bold tracking-wider text-slate-500 uppercase">
                Số điện thoại <span className="font-normal text-slate-400 normal-case">(không bắt buộc)</span>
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
                  "mt-2 h-11 w-full rounded-lg border bg-white px-3.5 text-sm text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2",
                  fieldErrors.phone
                    ? "border-rose-400 focus:border-rose-500 focus:ring-rose-500/15"
                    : "border-slate-200 focus:border-[#0F4F50] focus:ring-[#0F4F50]/15",
                )}
              />
              <FieldError>{fieldErrors.phone}</FieldError>
            </div>

            <div>
              <label htmlFor="pf-province" className="block text-[11px] font-bold tracking-wider text-slate-500 uppercase">
                Tỉnh / Thành phố <span className="font-normal text-slate-400 normal-case">(không bắt buộc)</span>
              </label>
              <select
                id="pf-province"
                value={province}
                onChange={(e) => setProvince(e.target.value)}
                className="mt-2 h-11 w-full rounded-lg border border-slate-200 bg-white px-3.5 text-sm text-slate-800 focus:border-[#0F4F50] focus:outline-none focus:ring-2 focus:ring-[#0F4F50]/15"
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
              <label htmlFor="pf-grade" className="block text-[11px] font-bold tracking-wider text-slate-500 uppercase">
                Khối lớp hiện tại <span className="font-normal text-slate-400 normal-case">(không bắt buộc)</span>
              </label>
              <select
                id="pf-grade"
                value={gradeLevel}
                onChange={(e) => setGradeLevel(e.target.value)}
                className="mt-2 h-11 w-full rounded-lg border border-slate-200 bg-white px-3.5 text-sm text-slate-800 focus:border-[#0F4F50] focus:outline-none focus:ring-2 focus:ring-[#0F4F50]/15"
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
              <label htmlFor="pf-year" className="block text-[11px] font-bold tracking-wider text-slate-500 uppercase">
                Năm dự kiến tuyển sinh <span className="font-normal text-slate-400 normal-case">(không bắt buộc)</span>
              </label>
              <select
                id="pf-year"
                value={gradYear}
                onChange={(e) => setGradYear(e.target.value)}
                className="mt-2 h-11 w-full rounded-lg border border-slate-200 bg-white px-3.5 text-sm text-slate-800 focus:border-[#0F4F50] focus:outline-none focus:ring-2 focus:ring-[#0F4F50]/15"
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

          <div className="flex justify-end border-t border-slate-100 pt-4">
            <button
              type="submit"
              disabled={savingInfo}
              className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-lg bg-[#073A3B] px-5 text-sm font-bold text-white transition-colors hover:bg-[#0F4F50] disabled:opacity-50"
            >
              <LuCheck className="size-4 text-[#96D962]" aria-hidden />
              <span>{savingInfo ? "Đang lưu…" : "Lưu thông tin"}</span>
            </button>
          </div>
        </form>
      </section>

      {/* Địa chỉ email (xác minh OTP trước khi thay đổi) */}
      <section className="rounded-xl border border-slate-200/85 bg-white p-6 shadow-2xs">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-slate-900">Địa chỉ email</h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Email mới phải được xác minh bằng mã OTP 6 số và không thuộc tài khoản khác trước khi thay đổi.
            </p>
          </div>
          {!emailOpen && (
            <button
              type="button"
              onClick={() => {
                setEmailOpen(true);
                setEmailError(null);
              }}
              className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 text-xs font-semibold text-slate-700 hover:border-[#0F4F50] hover:text-[#073A3B]"
            >
              <LuMail className="size-3.5" aria-hidden /> Đổi email
            </button>
          )}
        </div>

        <div className="mt-4">
          <label className="block text-[11px] font-bold tracking-wider text-slate-500 uppercase">Email hiện tại</label>
          <input
            type="text"
            value={user.email}
            readOnly
            disabled
            className="mt-2 h-11 w-full cursor-not-allowed rounded-lg border border-slate-200/80 bg-[#EAECEF] px-3.5 text-sm text-slate-600 md:max-w-md"
          />
        </div>

        {emailOpen && (
          <div className="mt-5 rounded-xl border border-slate-200 bg-[#F8FAFC] p-5">
            {pendingEmail ? (
              <form onSubmit={handleVerifyEmail} className="space-y-4">
                <div className="flex items-start gap-2.5 rounded-lg border border-[#BFEBF8] bg-[#DCF6FD] px-4 py-3 text-sm text-[#0284C7]">
                  <LuInfo className="mt-0.5 size-4 shrink-0" aria-hidden />
                  <span>
                    Nhập mã xác minh 6 số đã gửi tới <strong>{pendingEmail}</strong> để hoàn tất đổi email.
                    {devCodeHint ? ` (Mã kiểm thử cục bộ: ${devCodeHint})` : ""}
                  </span>
                </div>
                <div className="max-w-xs">
                  <label htmlFor="email-otp" className="block text-[11px] font-bold tracking-wider text-slate-500 uppercase">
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
                    className="mt-2 h-11 w-full rounded-lg border border-slate-200 bg-white px-3.5 font-mono text-base tracking-[0.25em] text-slate-900 focus:border-[#0F4F50] focus:outline-none focus:ring-2 focus:ring-[#0F4F50]/15"
                  />
                  <FieldError>{emailError?.message}</FieldError>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="submit"
                    disabled={emailBusy || otpCode.length !== 6}
                    className="inline-flex h-10 cursor-pointer items-center rounded-lg bg-[#073A3B] px-4 text-sm font-bold text-white hover:bg-[#0F4F50] disabled:opacity-50"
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
                    className="inline-flex h-10 cursor-pointer items-center rounded-lg border border-slate-200 bg-white px-4 text-sm font-semibold text-slate-600 hover:bg-slate-50"
                  >
                    Nhập lại email khác
                  </button>
                </div>
              </form>
            ) : (
              <form onSubmit={handleRequestEmail} className="space-y-4">
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  <div>
                    <label htmlFor="new-email" className="block text-[11px] font-bold tracking-wider text-slate-500 uppercase">
                      Email mới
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
                      className="mt-2 h-11 w-full rounded-lg border border-slate-200 bg-white px-3.5 text-sm text-slate-800 focus:border-[#0F4F50] focus:outline-none focus:ring-2 focus:ring-[#0F4F50]/15"
                    />
                    <FieldError>{emailError?.field === "email" ? emailError.message : undefined}</FieldError>
                  </div>
                  {user.hasPassword && (
                    <div>
                      <label htmlFor="email-pw" className="block text-[11px] font-bold tracking-wider text-slate-500 uppercase">
                        Mật khẩu hiện tại (xác thực lại)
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
                        className="mt-2 h-11 w-full rounded-lg border border-slate-200 bg-white px-3.5 text-sm text-slate-800 focus:border-[#0F4F50] focus:outline-none focus:ring-2 focus:ring-[#0F4F50]/15"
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
                    className="inline-flex h-10 cursor-pointer items-center rounded-lg bg-[#073A3B] px-4 text-sm font-bold text-white hover:bg-[#0F4F50] disabled:opacity-50"
                  >
                    {emailBusy ? "Đang gửi mã…" : "Gửi mã xác minh"}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setEmailOpen(false);
                      setEmailError(null);
                    }}
                    className="inline-flex h-10 cursor-pointer items-center rounded-lg border border-slate-200 bg-white px-4 text-sm font-semibold text-slate-600 hover:bg-slate-50"
                  >
                    Huỷ
                  </button>
                </div>
              </form>
            )}
          </div>
        )}
      </section>
    </div>
  );
}
