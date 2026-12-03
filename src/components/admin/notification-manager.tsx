"use client";

import { useMemo, useRef, useState, type FormEvent } from "react";
import {
  LuBellRing,
  LuCheck,
  LuExternalLink,
  LuEye,
  LuHandHeart,
  LuHistory,
  LuInfo,
  LuMail,
  LuMailCheck,
  LuPalette,
  LuPartyPopper,
  LuSearch,
  LuSendHorizontal,
  LuSparkles,
  LuType,
  LuUserCheck,
  LuUsers,
} from "react-icons/lu";
import type { AdminNotificationBatch } from "@/domain/types";
import type { NotificationRecipient } from "@/models";
import {
  buildCongratulationEmail,
  CONGRATULATION_PRESETS,
  EMAIL_FONTS,
  EMAIL_THEMES,
  type CongratulationPresetKey,
  type EmailDesignTheme,
  type EmailFontFamily,
} from "@/services/email-templates";
import type { MailerStatus } from "@/services/mailer";
import type { DonorEmailRecipient } from "@/services/notification.service";
import { buttonClass } from "@/components/ui/button";
import { cn } from "@/lib/cn";
import { ago, inputCls, Panel } from "./ui";

const QUICK_LINKS = [
  { label: "Tìm ngành", href: "/nganh" },
  { label: "Tìm trường", href: "/truong" },
  { label: "Trắc nghiệm RIASEC", href: "/trac-nghiem" },
  { label: "Nhập điểm", href: "/diem-cua-toi" },
  { label: "Ủng hộ", href: "/ung-ho" },
];

const QUICK_TOKENS = [
  { label: "+ Tên ({ten})", snippet: "{ten}", wrap: false },
  { label: "+ Email ({email})", snippet: "{email}", wrap: false },
  { label: "+ Ngày ({ngay})", snippet: "{ngay}", wrap: false },
  { label: "In đậm", snippet: "**", wrap: true, placeholder: "nội dung nổi bật" },
  { label: "In nghiêng", snippet: "*", wrap: true, placeholder: "ghi chú" },
  { label: "Tiêu đề mục", snippet: "\n## ", wrap: false },
  { label: "Gạch đầu dòng", snippet: "\n- ", wrap: false },
];

const QUICK_GLYPHS_AND_PHRASES = [
  { label: "✦", text: "✦ " },
  { label: "★", text: "★ " },
  { label: "✓", text: "✓ " },
  { label: "→", text: "→ " },
  { label: "Kính chúc...", text: "Kính chúc {ten} thật nhiều sức khoẻ, niềm vui và gặt hái thành công rực rỡ!" },
  { label: "Cảm ơn...", text: "Chân thành cảm ơn sự tin tưởng và đồng hành của {ten} cùng Trovio." },
];

const formatVnd = (amount: number) =>
  new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND" }).format(amount);

export function NotificationManager({
  initialBatches,
  recipients,
  donors = [],
  mailerStatus = { configured: false, provider: "log", host: null, from: null },
}: {
  initialBatches: AdminNotificationBatch[];
  recipients: NotificationRecipient[];
  donors?: DonorEmailRecipient[];
  mailerStatus?: MailerStatus;
}) {
  const [batches, setBatches] = useState<AdminNotificationBatch[]>(initialBatches);
  const [mode, setMode] = useState<"congratulate" | "bell">("congratulate");
  const [rightTab, setRightTab] = useState<"preview" | "history">("preview");
  const congratsBodyRef = useRef<HTMLTextAreaElement>(null);

  // Bell notification form states
  const [target, setTarget] = useState<"all" | "user">("all");
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [search, setSearch] = useState("");
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [href, setHref] = useState("");
  const [sendEmail, setSendEmail] = useState(false);

  // Congratulation email & template designer states (Nodemailer)
  const [preset, setPreset] = useState<CongratulationPresetKey>("donation");
  const [theme, setTheme] = useState<EmailDesignTheme>(CONGRATULATION_PRESETS.donation.theme);
  const [fontFamily, setFontFamily] = useState<EmailFontFamily>(CONGRATULATION_PRESETS.donation.fontFamily);
  const [badgeText, setBadgeText] = useState(CONGRATULATION_PRESETS.donation.badge);
  const [greetingText, setGreetingText] = useState(CONGRATULATION_PRESETS.donation.defaultGreeting);
  const [ctaLabel, setCtaLabel] = useState(CONGRATULATION_PRESETS.donation.defaultCtaLabel);
  const [footerSignature, setFooterSignature] = useState("Đội ngũ Trovio – Định hướng đại học Việt Nam");

  const [recipientMode, setRecipientMode] = useState<"donors" | "users" | "manual">(
    donors.length > 0 ? "donors" : "users",
  );
  const [sendToAll, setSendToAll] = useState(false);
  const [selectedUserIds, setSelectedUserIds] = useState<string[]>([]);
  const [selectedDonorEmails, setSelectedDonorEmails] = useState<string[]>([]);
  const [manualEmails, setManualEmails] = useState("");
  const [congratsSearch, setCongratsSearch] = useState("");
  const [congratsTitle, setCongratsTitle] = useState(CONGRATULATION_PRESETS.donation.defaultTitle);
  const [congratsBody, setCongratsBody] = useState(CONGRATULATION_PRESETS.donation.defaultBody);
  const [congratsHref, setCongratsHref] = useState(CONGRATULATION_PRESETS.donation.defaultHref);
  const [highlightLabel, setHighlightLabel] = useState("");
  const [highlightValue, setHighlightValue] = useState("");
  const [sendBellAlso, setSendBellAlso] = useState(true);

  const [submitting, setSubmitting] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{ kind: "ok" | "err"; text: string } | null>(null);

  const activeRecipients = useMemo(() => recipients.filter((r) => !r.disabled), [recipients]);
  const filteredRecipients = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return activeRecipients;
    return activeRecipients.filter(
      (u) => u.name.toLowerCase().includes(q) || u.email.toLowerCase().includes(q),
    );
  }, [activeRecipients, search]);

  const filteredCongratsUsers = useMemo(() => {
    const q = congratsSearch.trim().toLowerCase();
    if (!q) return activeRecipients;
    return activeRecipients.filter(
      (u) => u.name.toLowerCase().includes(q) || u.email.toLowerCase().includes(q),
    );
  }, [activeRecipients, congratsSearch]);

  const filteredDonors = useMemo(() => {
    const q = congratsSearch.trim().toLowerCase();
    if (!q) return donors;
    return donors.filter(
      (d) => d.name.toLowerCase().includes(q) || d.email.toLowerCase().includes(q) || d.txnRef.toLowerCase().includes(q),
    );
  }, [donors, congratsSearch]);

  // Chọn mẫu tên thật đầu tiên để hiển thị trên Preview trực tiếp
  const sampleRecipient = useMemo(() => {
    if (recipientMode === "donors") {
      const picked = donors.find((d) => selectedDonorEmails.includes(d.email)) ?? donors[0];
      if (picked) {
        return {
          name: picked.name,
          email: picked.email,
          hLabel: highlightLabel.trim() || "Khoản đóng góp đã xác nhận",
          hValue: highlightValue.trim() || formatVnd(picked.amount),
        };
      }
    }
    if (recipientMode === "users") {
      const picked = activeRecipients.find((u) => selectedUserIds.includes(u.id)) ?? activeRecipients[0];
      if (picked) {
        return {
          name: picked.name || "Nguyễn Minh Anh",
          email: picked.email,
          hLabel: highlightLabel.trim() || null,
          hValue: highlightValue.trim() || null,
        };
      }
    }
    return {
      name: "Nguyễn Minh Anh",
      email: "minhanh@gmail.com",
      hLabel: highlightLabel.trim() || (preset === "donation" ? "Khoản đóng góp đã xác nhận" : null),
      hValue: highlightValue.trim() || (preset === "donation" ? "100.000 ₫" : null),
    };
  }, [recipientMode, donors, selectedDonorEmails, activeRecipients, selectedUserIds, highlightLabel, highlightValue, preset]);

  const previewEmail = useMemo(() => {
    const hrefPath = congratsHref.trim();
    return buildCongratulationEmail({
      recipientName: sampleRecipient.name,
      recipientEmail: sampleRecipient.email,
      title: congratsTitle || "Tiêu đề email chúc mừng sẽ hiển thị tại đây",
      body: congratsBody || "Nội dung lời chúc mừng của bạn sẽ hiển thị trực quan tại đây.",
      ctaUrl: hrefPath.startsWith("/") ? `https://triovo.vn${hrefPath}` : null,
      ctaLabel,
      badgeText,
      greetingText,
      footerSignature,
      theme,
      fontFamily,
      highlightLabel: sampleRecipient.hLabel,
      highlightValue: sampleRecipient.hValue,
    });
  }, [
    sampleRecipient,
    congratsTitle,
    congratsBody,
    congratsHref,
    ctaLabel,
    badgeText,
    greetingText,
    footerSignature,
    theme,
    fontFamily,
  ]);

  const insertIntoBody = (snippet: string, wrap = false, placeholder = "") => {
    const el = congratsBodyRef.current;
    if (!el) {
      setCongratsBody((prev) => `${prev}${wrap ? `${snippet}${placeholder}${snippet}` : snippet}`);
      return;
    }
    const start = el.selectionStart ?? congratsBody.length;
    const end = el.selectionEnd ?? congratsBody.length;
    const selected = congratsBody.slice(start, end);
    const inserted = wrap ? `${snippet}${selected || placeholder}${snippet}` : snippet;
    const next = congratsBody.slice(0, start) + inserted + congratsBody.slice(end);
    setCongratsBody(next.slice(0, 1000));
    requestAnimationFrame(() => {
      el.focus();
      const cursorPos = Math.min(start + inserted.length, 1000);
      el.setSelectionRange(cursorPos, cursorPos);
    });
  };

  const toggleUser = (id: string) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]));
    setStatusMsg(null);
  };

  const toggleCongratsUser = (id: string) => {
    setSelectedUserIds((prev) => (prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]));
    setStatusMsg(null);
  };

  const toggleDonorEmail = (email: string) => {
    setSelectedDonorEmails((prev) => (prev.includes(email) ? prev.filter((item) => item !== email) : [...prev, email]));
    setStatusMsg(null);
  };

  const handleSelectPreset = (key: CongratulationPresetKey) => {
    setPreset(key);
    const tpl = CONGRATULATION_PRESETS[key];
    setTheme(tpl.theme);
    setFontFamily(tpl.fontFamily);
    setBadgeText(tpl.badge);
    setGreetingText(tpl.defaultGreeting);
    setCtaLabel(tpl.defaultCtaLabel);
    if (key !== "custom") {
      setCongratsTitle(tpl.defaultTitle);
      setCongratsBody(tpl.defaultBody);
      setCongratsHref(tpl.defaultHref);
    }
    setStatusMsg(null);
  };

  const handleSubmitBell = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (submitting) return;
    setStatusMsg(null);
    setSubmitting(true);

    try {
      const response = await fetch("/api/admin/notifications", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          target,
          userIds: target === "user" ? selectedIds : undefined,
          title,
          body,
          href: href.trim() || null,
          sendEmail,
        }),
      });
      const data = (await response.json().catch(() => null)) as
        | { ok: true; batch: AdminNotificationBatch }
        | { ok: false; message?: string }
        | null;

      if (!response.ok || !data?.ok) {
        setStatusMsg({
          kind: "err",
          text: (data && !data.ok && data.message) || "Không thể gửi thông báo lúc này.",
        });
        return;
      }

      setBatches((prev) => [data.batch, ...prev]);
      setTitle("");
      setBody("");
      setHref("");
      if (target === "user") setSelectedIds([]);
      const mailSuffix =
        data.batch.sendEmail && typeof data.batch.emailSentCount === "number"
          ? ` và gửi ${data.batch.emailSentCount} email`
          : "";
      setStatusMsg({
        kind: "ok",
        text: `Đã gửi thông báo lên chuông cho ${data.batch.recipientCount} người dùng${mailSuffix}.`,
      });
    } catch {
      setStatusMsg({ kind: "err", text: "Lỗi kết nối máy chủ khi gửi thông báo." });
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmitCongratulation = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (submitting) return;
    setStatusMsg(null);
    setSubmitting(true);

    try {
      const response = await fetch("/api/admin/notifications/congratulate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          recipientMode,
          sendToAll,
          userIds: recipientMode === "users" ? selectedUserIds : undefined,
          donorEmails: recipientMode === "donors" ? selectedDonorEmails : undefined,
          manualEmails: recipientMode === "manual" ? manualEmails : undefined,
          title: congratsTitle,
          body: congratsBody,
          href: congratsHref.trim() || null,
          preset,
          sendBell: sendBellAlso,
          highlightLabel: highlightLabel.trim() || null,
          highlightValue: highlightValue.trim() || null,
          design: {
            theme,
            fontFamily,
            badgeText: badgeText.trim() || null,
            greetingText: greetingText.trim() || null,
            footerSignature: footerSignature.trim() || null,
            ctaLabel: ctaLabel.trim() || null,
          },
        }),
      });

      const data = (await response.json().catch(() => null)) as
        | {
            ok: true;
            batch: AdminNotificationBatch;
            emailSentCount: number;
            emailFailedCount: number;
            provider: "nodemailer" | "resend" | "log";
            bellCount: number;
            firstError: string | null;
          }
        | { ok: false; message?: string }
        | null;

      if (!response.ok || !data?.ok) {
        setStatusMsg({
          kind: "err",
          text: (data && !data.ok && data.message) || "Không thể gửi email chúc mừng lúc này.",
        });
        return;
      }

      setBatches((prev) => [data.batch, ...prev]);
      const providerLabel =
        data.provider === "nodemailer"
          ? "Node.js Mail (Nodemailer SMTP)"
          : data.provider === "resend"
            ? "Resend API"
            : "chế độ Dev Log (in ra terminal vì chưa cấu hình SMTP)";

      if (data.emailSentCount === 0 && data.emailFailedCount > 0) {
        setStatusMsg({
          kind: "err",
          text: `Gửi email thất bại (${data.emailFailedCount} lỗi): ${data.firstError || "Vui lòng kiểm tra cấu hình SMTP."}`,
        });
        return;
      }

      const failNote = data.emailFailedCount > 0 ? ` (${data.emailFailedCount} thất bại)` : "";
      const bellNote = data.bellCount > 0 ? ` + ${data.bellCount} chuông trong web` : "";
      setStatusMsg({
        kind: "ok",
        text: `Đã gửi ${data.emailSentCount} email chúc mừng qua ${providerLabel}${failNote}${bellNote}.`,
      });
    } catch {
      setStatusMsg({ kind: "err", text: "Lỗi kết nối máy chủ khi gửi email chúc mừng." });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Banner trạng thái cấu hình Node.js Mail (Nodemailer) */}
      <div
        className={cn(
          "flex flex-col gap-2 rounded-2xl border px-4 py-3.5 text-sm sm:flex-row sm:items-center sm:justify-between",
          mailerStatus.configured
            ? "border-emerald-200 bg-emerald-50/70 text-emerald-900"
            : "border-amber-200 bg-amber-50/80 text-amber-950",
        )}
      >
        <div className="flex items-start gap-3">
          {mailerStatus.configured ? (
            <LuMailCheck className="mt-0.5 size-5 shrink-0 text-emerald-600" aria-hidden />
          ) : (
            <LuInfo className="mt-0.5 size-5 shrink-0 text-amber-600" aria-hidden />
          )}
          <div>
            <p className="font-bold">
              {mailerStatus.provider === "nodemailer"
                ? `Node.js Mail (Nodemailer SMTP) đã kết nối: ${mailerStatus.host}`
                : mailerStatus.provider === "resend"
                  ? `Email đang gửi qua Resend API (${mailerStatus.host})`
                  : "Chưa cấu hình tài khoản SMTP — email hiện ghi log ở terminal phát triển"}
            </p>
            <p className="mt-0.5 text-xs opacity-85">
              {mailerStatus.configured
                ? `Địa chỉ gửi: ${mailerStatus.from}. Khách hàng nhận thư sẽ nhận đúng giao diện thiệp HTML bạn vừa thiết kế.`
                : "Để gửi email thật qua Node.js Nodemailer (Gmail/SMTP), thêm SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS và MAIL_FROM vào .env.local hoặc Vercel Environment Variables."}
            </p>
          </div>
        </div>
      </div>

      {/* Bộ chuyển chế độ Admin */}
      <div className="inline-flex flex-wrap rounded-2xl border border-slate-200 bg-white p-1.5 shadow-2xs">
        <button
          type="button"
          onClick={() => {
            setMode("congratulate");
            setRightTab("preview");
            setStatusMsg(null);
          }}
          className={cn(
            "inline-flex cursor-pointer items-center gap-2 rounded-xl px-4 py-2 text-sm font-bold transition-colors",
            mode === "congratulate"
              ? "bg-[#073A3B] text-white shadow-xs"
              : "text-slate-600 hover:bg-slate-50 hover:text-slate-900",
          )}
        >
          <LuPartyPopper className="size-4" aria-hidden />
          <span>Thiết kế &amp; Gửi Email Chúc Mừng (Node.js Mail)</span>
        </button>
        <button
          type="button"
          onClick={() => {
            setMode("bell");
            setRightTab("history");
            setStatusMsg(null);
          }}
          className={cn(
            "inline-flex cursor-pointer items-center gap-2 rounded-xl px-4 py-2 text-sm font-bold transition-colors",
            mode === "bell"
              ? "bg-primary-600 text-white shadow-xs"
              : "text-slate-600 hover:bg-slate-50 hover:text-slate-900",
          )}
        >
          <LuBellRing className="size-4" aria-hidden />
          <span>Thông báo chuông hệ thống</span>
        </button>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1.08fr)_minmax(0,0.92fr)]">
        {mode === "congratulate" ? (
          <Panel className="p-5 sm:p-6">
            <div className="flex items-start gap-3 border-b border-slate-100 pb-4">
              <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
                <LuPartyPopper className="size-5" aria-hidden />
              </span>
              <div>
                <h2 className="text-base font-bold text-slate-900 sm:text-lg">
                  Studio Thiết Kế &amp; Gửi Email Chúc Mừng
                </h2>
                <p className="mt-0.5 text-xs text-slate-500 sm:text-sm">
                  Tự chọn màu thiệp, bộ chữ cái, nội dung cá nhân hoá và xem trước trực tiếp bên phải trước khi gửi.
                </p>
              </div>
            </div>

            <form onSubmit={handleSubmitCongratulation} className="mt-5 space-y-5">
              {/* 1. Chọn mẫu nhanh */}
              <div>
                <span className="block text-sm font-semibold text-slate-800">1. Chọn mẫu chúc mừng</span>
                <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {(Object.keys(CONGRATULATION_PRESETS) as CongratulationPresetKey[]).map((key) => {
                    const item = CONGRATULATION_PRESETS[key];
                    return (
                      <button
                        key={key}
                        type="button"
                        onClick={() => handleSelectPreset(key)}
                        className={cn(
                          "flex cursor-pointer items-center gap-2 rounded-xl border px-3 py-2.5 text-left text-xs font-semibold transition-colors",
                          preset === key
                            ? "border-emerald-600 bg-emerald-50 text-emerald-950"
                            : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50",
                        )}
                      >
                        <LuSparkles className="size-4 shrink-0 text-emerald-600" aria-hidden />
                        <span>{item.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 2. Thiết kế giao diện & Bộ chữ cái */}
              <div className="rounded-2xl border border-[#CFDFE2] bg-[#F8FBFC] p-4 space-y-4">
                <div className="flex items-center gap-2 text-xs font-extrabold tracking-wider text-[#073A3B] uppercase">
                  <LuPalette className="size-4 text-emerald-600" aria-hidden />
                  <span>2. Thiết kế Template &amp; Bộ chữ cái Email</span>
                </div>

                {/* Bảng màu */}
                <div>
                  <span className="block text-xs font-semibold text-slate-700">Bảng màu chủ đạo</span>
                  <div className="mt-1.5 grid grid-cols-2 gap-2 sm:grid-cols-4">
                    {(Object.keys(EMAIL_THEMES) as EmailDesignTheme[]).map((themeKey) => {
                      const t = EMAIL_THEMES[themeKey];
                      return (
                        <button
                          key={themeKey}
                          type="button"
                          onClick={() => setTheme(themeKey)}
                          className={cn(
                            "flex cursor-pointer items-center gap-2 rounded-xl border bg-white px-2.5 py-2 text-left text-xs font-semibold transition-all",
                            theme === themeKey
                              ? "border-[#073A3B] ring-2 ring-[#57D061]/40 text-[#073A3B]"
                              : "border-slate-200 text-slate-600 hover:border-slate-300",
                          )}
                        >
                          <span
                            className="size-4 shrink-0 rounded-full border border-black/10"
                            style={{ backgroundColor: t.swatch }}
                          />
                          <span className="truncate">{t.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Bộ chữ cái / Typography */}
                <div>
                  <span className="flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                    <LuType className="size-3.5 text-slate-500" aria-hidden />
                    Bộ chữ cái hiển thị trong thư
                  </span>
                  <div className="mt-1.5 grid grid-cols-2 gap-2 sm:grid-cols-4">
                    {(Object.keys(EMAIL_FONTS) as EmailFontFamily[]).map((fontKey) => {
                      const f = EMAIL_FONTS[fontKey];
                      return (
                        <button
                          key={fontKey}
                          type="button"
                          onClick={() => setFontFamily(fontKey)}
                          className={cn(
                            "flex cursor-pointer flex-col rounded-xl border bg-white px-2.5 py-2 text-left transition-all",
                            fontFamily === fontKey
                              ? "border-[#073A3B] ring-2 ring-[#57D061]/40 text-[#073A3B]"
                              : "border-slate-200 text-slate-600 hover:border-slate-300",
                          )}
                        >
                          <span className="text-xs font-bold" style={{ fontFamily: f.stack }}>
                            {f.sample}
                          </span>
                          <span className="mt-0.5 truncate text-[10.5px] text-slate-500">{f.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label htmlFor="design-badge" className="block text-xs font-semibold text-slate-700">
                      Huy hiệu đầu thư
                    </label>
                    <input
                      id="design-badge"
                      type="text"
                      maxLength={80}
                      value={badgeText}
                      onChange={(e) => setBadgeText(e.target.value)}
                      placeholder="CHÚC MỪNG TỪ TRIOVO"
                      className={cn(inputCls, "mt-1")}
                    />
                  </div>
                  <div>
                    <label htmlFor="design-greeting" className="block text-xs font-semibold text-slate-700">
                      Lời chào mở đầu
                    </label>
                    <input
                      id="design-greeting"
                      type="text"
                      maxLength={80}
                      value={greetingText}
                      onChange={(e) => setGreetingText(e.target.value)}
                      placeholder="Xin chào {ten},"
                      className={cn(inputCls, "mt-1")}
                    />
                  </div>
                  <div>
                    <label htmlFor="design-cta" className="block text-xs font-semibold text-slate-700">
                      Chữ trên nút hành động
                    </label>
                    <input
                      id="design-cta"
                      type="text"
                      maxLength={60}
                      value={ctaLabel}
                      onChange={(e) => setCtaLabel(e.target.value)}
                      placeholder="Khám phá ngay trên Trovio"
                      className={cn(inputCls, "mt-1")}
                    />
                  </div>
                  <div>
                    <label htmlFor="design-signature" className="block text-xs font-semibold text-slate-700">
                      Chữ ký cuối thư
                    </label>
                    <input
                      id="design-signature"
                      type="text"
                      maxLength={120}
                      value={footerSignature}
                      onChange={(e) => setFooterSignature(e.target.value)}
                      placeholder="Đội ngũ Trovio"
                      className={cn(inputCls, "mt-1")}
                    />
                  </div>
                </div>
              </div>

              {/* 3. Chọn nhóm khách hàng */}
              <div>
                <span className="block text-sm font-semibold text-slate-800">3. Khách hàng nhận email</span>
                <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-3">
                  <button
                    type="button"
                    onClick={() => {
                      setRecipientMode("donors");
                      setSendToAll(false);
                      setStatusMsg(null);
                    }}
                    className={cn(
                      "flex cursor-pointer flex-col rounded-xl border px-3 py-2.5 text-left transition-colors",
                      recipientMode === "donors"
                        ? "border-emerald-600 bg-emerald-50 text-emerald-950"
                        : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50",
                    )}
                  >
                    <span className="flex items-center gap-1.5 text-xs font-bold">
                      <LuHandHeart className="size-3.5 text-emerald-600" aria-hidden />
                      Khách đã ủng hộ
                    </span>
                    <span className="mt-0.5 text-[11px] text-slate-500">{donors.length} email</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setRecipientMode("users");
                      setSendToAll(false);
                      setStatusMsg(null);
                    }}
                    className={cn(
                      "flex cursor-pointer flex-col rounded-xl border px-3 py-2.5 text-left transition-colors",
                      recipientMode === "users"
                        ? "border-emerald-600 bg-emerald-50 text-emerald-950"
                        : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50",
                    )}
                  >
                    <span className="flex items-center gap-1.5 text-xs font-bold">
                      <LuUsers className="size-3.5 text-emerald-600" aria-hidden />
                      Tài khoản hệ thống
                    </span>
                    <span className="mt-0.5 text-[11px] text-slate-500">{activeRecipients.length} người</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setRecipientMode("manual");
                      setSendToAll(false);
                      setStatusMsg(null);
                    }}
                    className={cn(
                      "flex cursor-pointer flex-col rounded-xl border px-3 py-2.5 text-left transition-colors",
                      recipientMode === "manual"
                        ? "border-emerald-600 bg-emerald-50 text-emerald-950"
                        : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50",
                    )}
                  >
                    <span className="flex items-center gap-1.5 text-xs font-bold">
                      <LuMail className="size-3.5 text-emerald-600" aria-hidden />
                      Nhập email trực tiếp
                    </span>
                    <span className="mt-0.5 text-[11px] text-slate-500">1 hoặc nhiều email</span>
                  </button>
                </div>
              </div>

              {recipientMode === "manual" ? (
                <div>
                  <label htmlFor="manual-emails" className="block text-xs font-semibold text-slate-700">
                    Danh sách email khách hàng (phân tách bằng dấu phẩy hoặc xuống dòng)
                  </label>
                  <textarea
                    id="manual-emails"
                    rows={3}
                    value={manualEmails}
                    onChange={(e) => setManualEmails(e.target.value)}
                    placeholder={"nguyenan@gmail.com\nTrần Bình <tranbinh@gmail.com>"}
                    className="mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 placeholder:text-slate-400 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100 focus:outline-none"
                  />
                </div>
              ) : (
                <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label className="flex cursor-pointer items-center gap-2 text-xs font-bold text-slate-800">
                      <input
                        type="checkbox"
                        checked={sendToAll}
                        onChange={(e) => setSendToAll(e.target.checked)}
                        className="size-4 rounded border-slate-300 accent-emerald-600"
                      />
                      <span>
                        {recipientMode === "donors"
                          ? `Gửi cho toàn bộ ${donors.length} khách hàng đã ủng hộ có email`
                          : `Gửi cho toàn bộ ${activeRecipients.length} tài khoản đang hoạt động`}
                      </span>
                    </label>

                    {!sendToAll && (recipientMode === "donors" ? selectedDonorEmails.length > 0 : selectedUserIds.length > 0) && (
                      <button
                        type="button"
                        onClick={() => (recipientMode === "donors" ? setSelectedDonorEmails([]) : setSelectedUserIds([]))}
                        className="text-xs font-semibold text-primary-700 hover:underline"
                      >
                        Bỏ chọn ({recipientMode === "donors" ? selectedDonorEmails.length : selectedUserIds.length})
                      </button>
                    )}
                  </div>

                  {!sendToAll && (
                    <>
                      <div className="relative mt-2.5">
                        <LuSearch className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-slate-400" aria-hidden />
                        <input
                          type="text"
                          value={congratsSearch}
                          onChange={(e) => setCongratsSearch(e.target.value)}
                          placeholder="Tìm theo tên hoặc email..."
                          className={cn(inputCls, "pl-9")}
                        />
                      </div>

                      <ul className="mt-2.5 max-h-44 divide-y divide-slate-200/70 overflow-y-auto rounded-lg border border-slate-200 bg-white">
                        {recipientMode === "donors" ? (
                          filteredDonors.length === 0 ? (
                            <li className="px-3 py-4 text-center text-xs text-slate-500">
                              Chưa có giao dịch thành công nào kèm email. Bạn có thể chuyển sang tab &quot;Nhập email trực tiếp&quot;.
                            </li>
                          ) : (
                            filteredDonors.map((donor) => (
                              <li key={donor.email}>
                                <label className="flex cursor-pointer items-center gap-2.5 px-3 py-2 hover:bg-slate-50">
                                  <input
                                    type="checkbox"
                                    checked={selectedDonorEmails.includes(donor.email)}
                                    onChange={() => toggleDonorEmail(donor.email)}
                                    className="size-4 rounded border-slate-300 accent-emerald-600"
                                  />
                                  <span className="min-w-0 flex-1">
                                    <span className="block truncate text-sm font-medium text-slate-900">
                                      {donor.name} · <span className="text-emerald-700">{formatVnd(donor.amount)}</span>
                                    </span>
                                    <span className="block truncate text-xs text-slate-500">
                                      {donor.email} · {donor.txnRef}
                                    </span>
                                  </span>
                                </label>
                              </li>
                            ))
                          )
                        ) : filteredCongratsUsers.length === 0 ? (
                          <li className="px-3 py-4 text-center text-xs text-slate-500">Không tìm thấy tài khoản phù hợp.</li>
                        ) : (
                          filteredCongratsUsers.map((u) => (
                            <li key={u.id}>
                              <label className="flex cursor-pointer items-center gap-2.5 px-3 py-2 hover:bg-slate-50">
                                <input
                                  type="checkbox"
                                  checked={selectedUserIds.includes(u.id)}
                                  onChange={() => toggleCongratsUser(u.id)}
                                  className="size-4 rounded border-slate-300 accent-emerald-600"
                                />
                                <span className="min-w-0 flex-1">
                                  <span className="block truncate text-sm font-medium text-slate-900">
                                    {u.name || "Người dùng"}
                                  </span>
                                  <span className="block truncate text-xs text-slate-500">{u.email}</span>
                                </span>
                              </label>
                            </li>
                          ))
                        )}
                      </ul>
                    </>
                  )}
                </div>
              )}

              {/* 4. Nội dung & Bộ công cụ soạn chữ */}
              <div>
                <div className="flex items-center justify-between gap-2">
                  <label htmlFor="congrats-title" className="text-sm font-semibold text-slate-800">
                    4. Tiêu đề email chúc mừng
                  </label>
                  <span className="text-xs text-slate-400">{congratsTitle.length}/140</span>
                </div>
                <input
                  id="congrats-title"
                  type="text"
                  required
                  maxLength={140}
                  value={congratsTitle}
                  onChange={(e) => setCongratsTitle(e.target.value)}
                  placeholder="VD: Chúc mừng bạn đã hoàn thành / ủng hộ thành công!"
                  className={cn(inputCls, "mt-1.5")}
                />
              </div>

              <div>
                <div className="flex items-center justify-between gap-2">
                  <label htmlFor="congrats-body" className="text-sm font-semibold text-slate-800">
                    Nội dung lời chúc mừng (có bộ chữ cái &amp; biến điền nhanh)
                  </label>
                  <span className="text-xs text-slate-400">{congratsBody.length}/1000</span>
                </div>

                {/* Bộ công cụ soạn chữ nhanh */}
                <div className="mt-1.5 rounded-t-xl border border-b-0 border-slate-200 bg-slate-50 px-2.5 py-2 space-y-1.5">
                  <div className="flex flex-wrap gap-1">
                    {QUICK_TOKENS.map((tok) => (
                      <button
                        key={tok.label}
                        type="button"
                        onClick={() => insertIntoBody(tok.snippet, tok.wrap, tok.placeholder)}
                        className="cursor-pointer rounded-md border border-slate-200 bg-white px-2 py-0.5 text-[11px] font-semibold text-slate-700 hover:border-emerald-400 hover:bg-emerald-50 hover:text-emerald-900"
                      >
                        {tok.label}
                      </button>
                    ))}
                  </div>
                  <div className="flex flex-wrap items-center gap-1 border-t border-slate-200/70 pt-1.5">
                    <span className="mr-1 text-[10px] font-bold tracking-wide text-slate-400 uppercase">
                      Chữ &amp; câu chúc nhanh:
                    </span>
                    {QUICK_GLYPHS_AND_PHRASES.map((item) => (
                      <button
                        key={item.label}
                        type="button"
                        onClick={() => insertIntoBody(item.text)}
                        className="cursor-pointer rounded-md border border-slate-200 bg-white px-2 py-0.5 text-[11px] font-medium text-slate-700 hover:border-emerald-400 hover:bg-emerald-50 hover:text-emerald-900"
                      >
                        {item.label}
                      </button>
                    ))}
                  </div>
                </div>

                <textarea
                  ref={congratsBodyRef}
                  id="congrats-body"
                  rows={6}
                  required
                  maxLength={1000}
                  value={congratsBody}
                  onChange={(e) => setCongratsBody(e.target.value)}
                  placeholder="Nhập nội dung chúc mừng gửi tới khách hàng..."
                  className="w-full rounded-b-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-800 placeholder:text-slate-400 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label htmlFor="highlight-label" className="block text-xs font-semibold text-slate-700">
                    Nhãn thẻ nổi bật <span className="font-normal text-slate-400">(tuỳ chọn)</span>
                  </label>
                  <input
                    id="highlight-label"
                    type="text"
                    maxLength={80}
                    value={highlightLabel}
                    onChange={(e) => setHighlightLabel(e.target.value)}
                    placeholder="VD: Quà tặng / Thành tích"
                    className={cn(inputCls, "mt-1")}
                  />
                </div>
                <div>
                  <label htmlFor="highlight-value" className="block text-xs font-semibold text-slate-700">
                    Giá trị thẻ nổi bật <span className="font-normal text-slate-400">(tuỳ chọn)</span>
                  </label>
                  <input
                    id="highlight-value"
                    type="text"
                    maxLength={80}
                    value={highlightValue}
                    onChange={(e) => setHighlightValue(e.target.value)}
                    placeholder="VD: Học bổng 100% / Top 5%"
                    className={cn(inputCls, "mt-1")}
                  />
                </div>
              </div>

              <div>
                <label htmlFor="congrats-href" className="block text-sm font-semibold text-slate-800">
                  Nút dẫn trang đích trong email <span className="font-normal text-slate-400">(tuỳ chọn)</span>
                </label>
                <input
                  id="congrats-href"
                  type="text"
                  maxLength={200}
                  value={congratsHref}
                  onChange={(e) => setCongratsHref(e.target.value)}
                  placeholder="/nganh hoặc /ung-ho"
                  className={cn(inputCls, "mt-1.5")}
                />
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {QUICK_LINKS.map((item) => (
                    <button
                      key={item.href}
                      type="button"
                      onClick={() => setCongratsHref(item.href)}
                      className="rounded-md border border-slate-200 bg-slate-50 px-2 py-1 text-xs font-medium text-slate-600 hover:border-emerald-300 hover:bg-emerald-50 hover:text-emerald-800"
                    >
                      {item.label} ({item.href})
                    </button>
                  ))}
                </div>
              </div>

              <label className="flex cursor-pointer items-center gap-2.5 rounded-lg border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-sm text-slate-700">
                <input
                  type="checkbox"
                  checked={sendBellAlso}
                  onChange={(e) => setSendBellAlso(e.target.checked)}
                  className="size-4 rounded border-slate-300 accent-emerald-600"
                />
                <LuBellRing className="size-4 shrink-0 text-slate-500" aria-hidden />
                <span>Gửi kèm thông báo chuông trong web nếu khách hàng có tài khoản</span>
              </label>

              {statusMsg && (
                <p
                  role={statusMsg.kind === "err" ? "alert" : "status"}
                  className={cn(
                    "flex items-center gap-2 rounded-xl border px-3.5 py-2.5 text-sm font-medium",
                    statusMsg.kind === "ok"
                      ? "border-success-200 bg-success-50 text-success-800"
                      : "border-danger-200 bg-danger-50 text-danger-800",
                  )}
                >
                  {statusMsg.kind === "ok" && <LuCheck className="size-4 shrink-0" aria-hidden />}
                  <span>{statusMsg.text}</span>
                </p>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#073A3B] px-5 py-3 text-sm font-extrabold text-white shadow-sm transition-colors hover:bg-[#0B4647] disabled:cursor-not-allowed disabled:opacity-60"
              >
                <LuSendHorizontal className="size-4" aria-hidden />
                <span>{submitting ? "Đang gửi email qua Node.js Mail..." : "Gửi Email Chúc Mừng Khách Hàng"}</span>
              </button>
            </form>
          </Panel>
        ) : (
          <Panel className="p-5 sm:p-6">
            <div className="flex items-start gap-3 border-b border-slate-100 pb-4">
              <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary-50 text-primary-700">
                <LuBellRing className="size-5" aria-hidden />
              </span>
              <div>
                <h2 className="text-base font-bold text-slate-900 sm:text-lg">Soạn thông báo gửi tới người dùng</h2>
                <p className="mt-0.5 text-xs text-slate-500 sm:text-sm">
                  Thông báo sẽ lưu vào cơ sở dữ liệu và hiển thị ngay trên biểu tượng chuông khi người dùng đăng nhập.
                </p>
              </div>
            </div>

            <form onSubmit={handleSubmitBell} className="mt-5 space-y-5">
              <div>
                <span className="block text-sm font-semibold text-slate-800">Đối tượng nhận thông báo</span>
                <div className="mt-2 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  <button
                    type="button"
                    onClick={() => {
                      setTarget("all");
                      setStatusMsg(null);
                    }}
                    className={cn(
                      "flex items-center gap-3 rounded-xl border px-4 py-3 text-left transition-colors",
                      target === "all"
                        ? "border-primary-600 bg-primary-50 text-primary-900"
                        : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50",
                    )}
                  >
                    <LuUsers className="size-5 shrink-0 text-primary-600" aria-hidden />
                    <div className="min-w-0">
                      <p className="text-sm font-bold">Tất cả người dùng</p>
                      <p className="text-xs text-slate-500">{activeRecipients.length} tài khoản hoạt động</p>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setTarget("user");
                      setStatusMsg(null);
                    }}
                    className={cn(
                      "flex items-center gap-3 rounded-xl border px-4 py-3 text-left transition-colors",
                      target === "user"
                        ? "border-primary-600 bg-primary-50 text-primary-900"
                        : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50",
                    )}
                  >
                    <LuUserCheck className="size-5 shrink-0 text-primary-600" aria-hidden />
                    <div className="min-w-0">
                      <p className="text-sm font-bold">Chọn người dùng cụ thể</p>
                      <p className="text-xs text-slate-500">
                        {selectedIds.length > 0 ? `Đã chọn ${selectedIds.length} người` : "Tìm theo tên hoặc email"}
                      </p>
                    </div>
                  </button>
                </div>
              </div>

              {target === "user" && (
                <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-slate-700">
                      Danh sách người nhận ({selectedIds.length}/{activeRecipients.length})
                    </span>
                    {selectedIds.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setSelectedIds([])}
                        className="text-xs font-semibold text-primary-700 hover:underline"
                      >
                        Bỏ chọn tất cả
                      </button>
                    )}
                  </div>
                  <div className="relative mt-2">
                    <LuSearch className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-slate-400" aria-hidden />
                    <input
                      type="text"
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                      placeholder="Tìm nhanh theo tên hoặc email..."
                      className={cn(inputCls, "pl-9")}
                    />
                  </div>
                  <ul className="mt-2.5 max-h-48 divide-y divide-slate-200/70 overflow-y-auto rounded-lg border border-slate-200 bg-white">
                    {filteredRecipients.length === 0 ? (
                      <li className="px-3 py-4 text-center text-xs text-slate-500">Không tìm thấy người dùng phù hợp.</li>
                    ) : (
                      filteredRecipients.map((recipient) => {
                        const checked = selectedIds.includes(recipient.id);
                        return (
                          <li key={recipient.id}>
                            <label className="flex cursor-pointer items-center gap-2.5 px-3 py-2 hover:bg-slate-50">
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={() => toggleUser(recipient.id)}
                                className="size-4 rounded border-slate-300 accent-primary-600"
                              />
                              <span className="min-w-0 flex-1">
                                <span className="block truncate text-sm font-medium text-slate-900">
                                  {recipient.name || "Người dùng"}
                                </span>
                                <span className="block truncate text-xs text-slate-500">{recipient.email}</span>
                              </span>
                            </label>
                          </li>
                        );
                      })
                    )}
                  </ul>
                </div>
              )}

              <div>
                <div className="flex items-center justify-between gap-2">
                  <label htmlFor="notif-title" className="text-sm font-semibold text-slate-800">
                    Tiêu đề thông báo
                  </label>
                  <span className="text-xs text-slate-400">{title.length}/140</span>
                </div>
                <input
                  id="notif-title"
                  type="text"
                  required
                  maxLength={140}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Ví dụ: Cập nhật điểm chuẩn & chỉ tiêu xét tuyển 2026"
                  className={cn(inputCls, "mt-1.5")}
                />
              </div>

              <div>
                <div className="flex items-center justify-between gap-2">
                  <label htmlFor="notif-body" className="text-sm font-semibold text-slate-800">
                    Nội dung thông báo
                  </label>
                  <span className="text-xs text-slate-400">{body.length}/600</span>
                </div>
                <textarea
                  id="notif-body"
                  rows={4}
                  required
                  maxLength={600}
                  value={body}
                  onChange={(e) => setBody(e.target.value)}
                  placeholder="Nhập nội dung ngắn gọn để hiển thị trong chuông thông báo của người dùng..."
                  className="mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-800 placeholder:text-slate-400 focus:border-primary-500 focus:ring-2 focus:ring-primary-100 focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="notif-href" className="block text-sm font-semibold text-slate-800">
                  Liên kết đính kèm <span className="font-normal text-slate-400">(không bắt buộc)</span>
                </label>
                <input
                  id="notif-href"
                  type="text"
                  maxLength={200}
                  value={href}
                  onChange={(e) => setHref(e.target.value)}
                  placeholder="/nganh hoặc /trac-nghiem"
                  className={cn(inputCls, "mt-1.5")}
                />
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {QUICK_LINKS.map((item) => (
                    <button
                      key={item.href}
                      type="button"
                      onClick={() => setHref(item.href)}
                      className="rounded-md border border-slate-200 bg-slate-50 px-2 py-1 text-xs font-medium text-slate-600 hover:border-primary-300 hover:bg-primary-50 hover:text-primary-700"
                    >
                      {item.label} ({item.href})
                    </button>
                  ))}
                </div>
              </div>

              <label className="flex cursor-pointer items-center gap-2.5 rounded-lg border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-sm text-slate-700">
                <input
                  type="checkbox"
                  checked={sendEmail}
                  onChange={(e) => setSendEmail(e.target.checked)}
                  className="size-4 rounded border-slate-300 accent-primary-600"
                />
                <LuMail className="size-4 shrink-0 text-slate-500" aria-hidden />
                <span>Gửi kèm email HTML tới các tài khoản đã xác thực</span>
              </label>

              {statusMsg && (
                <p
                  role={statusMsg.kind === "err" ? "alert" : "status"}
                  className={cn(
                    "flex items-center gap-2 rounded-xl border px-3.5 py-2.5 text-sm font-medium",
                    statusMsg.kind === "ok"
                      ? "border-success-200 bg-success-50 text-success-800"
                      : "border-danger-200 bg-danger-50 text-danger-800",
                  )}
                >
                  {statusMsg.kind === "ok" && <LuCheck className="size-4 shrink-0" aria-hidden />}
                  <span>{statusMsg.text}</span>
                </p>
              )}

              <button type="submit" disabled={submitting} className={buttonClass({ full: true })}>
                <LuSendHorizontal className="size-4" aria-hidden />
                <span>{submitting ? "Đang gửi thông báo..." : "Gửi thông báo lên chuông người dùng"}</span>
              </button>
            </form>
          </Panel>
        )}

        {/* Cột phải: Xem trước trực tiếp & Lịch sử đã gửi */}
        <Panel className="p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-4">
            <div className="inline-flex rounded-xl bg-slate-100 p-1">
              {mode === "congratulate" && (
                <button
                  type="button"
                  onClick={() => setRightTab("preview")}
                  className={cn(
                    "inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition-colors",
                    rightTab === "preview" ? "bg-white text-[#073A3B] shadow-2xs" : "text-slate-600 hover:text-slate-900",
                  )}
                >
                  <LuEye className="size-3.5" aria-hidden />
                  <span>Xem trước Email</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => setRightTab("history")}
                className={cn(
                  "inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition-colors",
                  rightTab === "history" || mode === "bell"
                    ? "bg-white text-[#073A3B] shadow-2xs"
                    : "text-slate-600 hover:text-slate-900",
                )}
              >
                <LuHistory className="size-3.5" aria-hidden />
                <span>Lịch sử đã gửi ({batches.length})</span>
              </button>
            </div>
            <span className="text-[11px] font-medium text-slate-400">
              {mode === "congratulate" && rightTab === "preview"
                ? `Mẫu ${EMAIL_THEMES[theme].label}`
                : "Lưu trong PostgreSQL"}
            </span>
          </div>

          {mode === "congratulate" && rightTab === "preview" ? (
            <div className="mt-4 space-y-3">
              <div className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs">
                <div className="flex items-center justify-between gap-2 text-slate-500">
                  <span>
                    Từ: <strong className="text-slate-800">{mailerStatus.from || "Trovio <no-reply@trovio.vn>"}</strong>
                  </span>
                  <span className="rounded bg-white px-2 py-0.5 text-[10.5px] font-semibold text-slate-600 border border-slate-200">
                    {EMAIL_FONTS[fontFamily].label}
                  </span>
                </div>
                <div className="mt-1 truncate text-slate-500">
                  Đến: <strong className="text-slate-800">{sampleRecipient.name} &lt;{sampleRecipient.email}&gt;</strong>
                </div>
                <div className="mt-1 truncate text-slate-500">
                  Tiêu đề: <strong className="text-[#073A3B]">{previewEmail.subject}</strong>
                </div>
              </div>

              <div className="overflow-hidden rounded-2xl border border-[#CFDFE2] bg-[#f4f8f9] shadow-inner">
                <iframe
                  title="Xem trước mẫu email chúc mừng"
                  srcDoc={previewEmail.html}
                  sandbox=""
                  className="h-[540px] w-full border-0 bg-[#f4f8f9]"
                />
              </div>
            </div>
          ) : batches.length === 0 ? (
            <div className="py-12 text-center">
              <LuBellRing className="mx-auto size-8 text-slate-300" aria-hidden />
              <p className="mt-2 text-sm font-medium text-slate-600">Chưa có thông báo hay email nào được gửi từ quản trị.</p>
            </div>
          ) : (
            <ul className="mt-4 max-h-[680px] divide-y divide-slate-100 overflow-y-auto pr-1">
              {batches.map((batch) => (
                <li key={batch.id} className="py-3.5 first:pt-0 last:pb-0">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        className={cn(
                          "inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold",
                          batch.kind === "congratulation"
                            ? "bg-emerald-50 text-emerald-800"
                            : "bg-primary-50 text-primary-800",
                        )}
                      >
                        {batch.kind === "congratulation" ? (
                          <LuPartyPopper className="size-3.5" aria-hidden />
                        ) : batch.target === "all" ? (
                          <LuUsers className="size-3.5" aria-hidden />
                        ) : (
                          <LuUserCheck className="size-3.5" aria-hidden />
                        )}
                        {batch.target === "all"
                          ? `Tất cả (${batch.recipientCount})`
                          : batch.target === "donors"
                            ? `Nhà hảo tâm (${batch.recipientCount})`
                            : batch.target === "manual"
                              ? `Email trực tiếp (${batch.recipientCount})`
                              : `${batch.recipientCount} người nhận`}
                      </span>
                      {batch.kind === "congratulation" && (
                        <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-bold text-amber-800">
                          Email chúc mừng
                        </span>
                      )}
                    </div>
                    <span className="text-xs text-slate-400">{ago(batch.createdAt)}</span>
                  </div>
                  <h3 className="mt-2 text-sm font-bold text-slate-900">{batch.title}</h3>
                  <p className="mt-1 text-xs leading-relaxed text-slate-600 sm:text-sm">{batch.body}</p>
                  <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-slate-500">
                    <span>Gửi bởi {batch.createdByName}</span>
                    {batch.href && (
                      <span className="inline-flex items-center gap-1 rounded bg-slate-100 px-1.5 py-0.5 font-medium text-primary-700">
                        <LuExternalLink className="size-3" aria-hidden />
                        {batch.href}
                      </span>
                    )}
                    {batch.sendEmail && (
                      <span className="inline-flex items-center gap-1 rounded bg-amber-50 px-1.5 py-0.5 font-medium text-amber-800">
                        <LuMail className="size-3" aria-hidden />
                        {typeof batch.emailSentCount === "number"
                          ? `Đã gửi ${batch.emailSentCount} email (${batch.emailProvider ?? "mail"})`
                          : "Kèm email"}
                      </span>
                    )}
                  </div>
                  {batch.target !== "all" && batch.recipientLabels.length > 0 && (
                    <p className="mt-1.5 text-xs text-slate-500">
                      Người nhận: {batch.recipientLabels.join(", ")}
                      {batch.recipientCount > batch.recipientLabels.length
                        ? ` và ${batch.recipientCount - batch.recipientLabels.length} người khác`
                        : ""}
                    </p>
                  )}
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>
    </div>
  );
}
