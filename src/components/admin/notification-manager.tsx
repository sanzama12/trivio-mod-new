"use client";

import { useMemo, useState, type FormEvent } from "react";
import {
  LuBellRing,
  LuCake,
  LuCheck,
  LuChevronDown,
  LuChevronUp,
  LuExternalLink,
  LuEye,
  LuFileText,
  LuHandHeart,
  LuHistory,
  LuInfo,
  LuMail,
  LuMailCheck,
  LuMegaphone,
  LuMonitor,
  LuRotateCcw,
  LuSearch,
  LuSendHorizontal,
  LuSlidersHorizontal,
  LuSmartphone,
  LuSparkles,
  LuUserCheck,
  LuUsers,
} from "@/components/ui/icons";
import type { AdminNotificationBatch } from "@/domain/types";
import type { NotificationRecipient } from "@/models";
import {
  buildCongratulationEmail,
  READY_EMAIL_TEMPLATES,
  type ReadyEmailTemplateKey,
} from "@/services/email-templates";
import type { MailerStatus } from "@/services/mailer";
import type { DonorEmailRecipient } from "@/services/notification.service";
import { buttonClass } from "@/components/ui/button";
import { cn } from "@/lib/cn";
import { ago, inputCls, Panel } from "./ui";

const QUICK_LINKS = [
  { label: "Trang ủng hộ", href: "/ung-ho" },
  { label: "Tìm trường", href: "/truong" },
  { label: "Tìm ngành", href: "/nganh" },
  { label: "Trắc nghiệm", href: "/trac-nghiem" },
];

const TEMPLATE_ORDER: ReadyEmailTemplateKey[] = ["donation", "birthday", "announcement"];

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
  const [previewViewport, setPreviewViewport] = useState<"desktop" | "mobile" | "text">("desktop");

  // Bell notification states
  const [target, setTarget] = useState<"all" | "user">("all");
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [search, setSearch] = useState("");
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [href, setHref] = useState("");
  const [sendEmail, setSendEmail] = useState(false);

  // Email composer states (3 minimalist sparkling templates + clear editable copy)
  const initialTpl = READY_EMAIL_TEMPLATES.donation;
  const [templateKey, setTemplateKey] = useState<ReadyEmailTemplateKey>("donation");
  const [emailTitle, setEmailTitle] = useState(initialTpl.title);
  const [emailBody, setEmailBody] = useState(initialTpl.body);
  const [emailCtaLabel, setEmailCtaLabel] = useState(initialTpl.ctaLabel);
  const [emailHref, setEmailHref] = useState(initialTpl.defaultHref);
  const [customHighlightLabel, setCustomHighlightLabel] = useState("");
  const [customHighlightValue, setCustomHighlightValue] = useState("");
  const [showExtraFields, setShowExtraFields] = useState(false);

  const [recipientMode, setRecipientMode] = useState<"donors" | "users" | "manual">(
    donors.length > 0 ? "donors" : "manual",
  );
  const [sendToAll, setSendToAll] = useState(false);
  const [selectedUserIds, setSelectedUserIds] = useState<string[]>([]);
  const [selectedDonorEmails, setSelectedDonorEmails] = useState<string[]>([]);
  const [manualEmails, setManualEmails] = useState("");
  const [congratsSearch, setCongratsSearch] = useState("");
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
      (d) =>
        d.name.toLowerCase().includes(q) ||
        d.email.toLowerCase().includes(q) ||
        d.txnRef.toLowerCase().includes(q),
    );
  }, [donors, congratsSearch]);

  const manualRecipientCount = useMemo(
    () =>
      manualEmails
        .split(/[\n,;]+/)
        .map((s) => s.trim())
        .filter(Boolean).length,
    [manualEmails],
  );

  const selectedEmailRecipientCount = useMemo(() => {
    if (recipientMode === "donors") {
      return sendToAll ? donors.length : selectedDonorEmails.length;
    }
    if (recipientMode === "users") {
      return sendToAll ? activeRecipients.length : selectedUserIds.length;
    }
    return manualRecipientCount;
  }, [
    recipientMode,
    sendToAll,
    donors.length,
    selectedDonorEmails.length,
    activeRecipients.length,
    selectedUserIds.length,
    manualRecipientCount,
  ]);

  const activeTemplate = READY_EMAIL_TEMPLATES[templateKey];

  const isCustomized =
    emailTitle.trim() !== activeTemplate.title ||
    emailBody.trim() !== activeTemplate.body ||
    emailCtaLabel.trim() !== activeTemplate.ctaLabel ||
    emailHref.trim() !== activeTemplate.defaultHref ||
    customHighlightLabel.trim() !== "" ||
    customHighlightValue.trim() !== "";

  const applyTemplateDefaults = (nextKey: ReadyEmailTemplateKey) => {
    const tpl = READY_EMAIL_TEMPLATES[nextKey];
    setTemplateKey(nextKey);
    setEmailTitle(tpl.title);
    setEmailBody(tpl.body);
    setEmailCtaLabel(tpl.ctaLabel);
    setEmailHref(tpl.defaultHref);
    setCustomHighlightLabel("");
    setCustomHighlightValue("");
  };

  const sampleRecipient = useMemo(() => {
    if (recipientMode === "donors") {
      const picked = donors.find((d) => selectedDonorEmails.includes(d.email)) ?? donors[0];
      if (picked) {
        return {
          name: picked.name,
          email: picked.email,
          hLabel:
            customHighlightLabel.trim() ||
            (templateKey === "donation" ? `Mã giao dịch ${picked.txnRef}` : null),
          hValue:
            customHighlightValue.trim() ||
            (templateKey === "donation" ? formatVnd(picked.amount) : null),
        };
      }
    }
    if (recipientMode === "users") {
      const picked =
        activeRecipients.find((u) => selectedUserIds.includes(u.id)) ?? activeRecipients[0];
      if (picked) {
        return {
          name: picked.name || "bạn",
          email: picked.email,
          hLabel: customHighlightLabel.trim() || null,
          hValue: customHighlightValue.trim() || null,
        };
      }
    }
    const firstManual = manualEmails
      .split(/[\n,;]+/)
      .map((s) => s.trim())
      .find(Boolean);
    if (firstManual) {
      const m = firstManual.match(/^([^<]+)<\s*([^>]+)\s*>$/);
      return {
        name: m ? m[1].trim() : "bạn",
        email: m ? m[2].trim() : firstManual,
        hLabel: customHighlightLabel.trim() || null,
        hValue: customHighlightValue.trim() || null,
      };
    }
    return {
      name: "Minh Anh",
      email: "minhanh@gmail.com",
      hLabel:
        customHighlightLabel.trim() ||
        (templateKey === "donation" ? "Mã giao dịch TQ202688" : null),
      hValue:
        customHighlightValue.trim() ||
        (templateKey === "donation" ? "100.000 ₫" : null),
    };
  }, [
    templateKey,
    recipientMode,
    donors,
    selectedDonorEmails,
    activeRecipients,
    selectedUserIds,
    manualEmails,
    customHighlightLabel,
    customHighlightValue,
  ]);

  const previewEmail = useMemo(() => {
    const normalizedHref = emailHref.trim();
    const previewCtaUrl = normalizedHref.startsWith("/")
      ? `https://triovo-main.vercel.app${normalizedHref}`
      : null;

    return buildCongratulationEmail({
      template: templateKey,
      recipientName: sampleRecipient.name,
      recipientEmail: sampleRecipient.email,
      title: emailTitle,
      body: emailBody,
      ctaLabel: emailCtaLabel,
      ctaUrl: previewCtaUrl,
      highlightLabel: sampleRecipient.hLabel,
      highlightValue: sampleRecipient.hValue,
    });
  }, [templateKey, sampleRecipient, emailTitle, emailBody, emailCtaLabel, emailHref]);

  const appendBodySnippet = (snippet: string) => {
    setEmailBody((prev) => {
      const sep = prev.endsWith("\n") || prev.length === 0 ? "" : " ";
      return `${prev}${sep}${snippet}`;
    });
    setStatusMsg(null);
  };

  const toggleUser = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
    setStatusMsg(null);
  };

  const toggleCongratsUser = (id: string) => {
    setSelectedUserIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
    setStatusMsg(null);
  };

  const toggleDonorEmail = (email: string) => {
    setSelectedDonorEmails((prev) =>
      prev.includes(email) ? prev.filter((item) => item !== email) : [...prev, email],
    );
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
        text: `Đã gửi thông báo chuông cho ${data.batch.recipientCount} người dùng${mailSuffix}.`,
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
          template: templateKey,
          recipientMode,
          sendToAll,
          userIds: recipientMode === "users" ? selectedUserIds : undefined,
          donorEmails: recipientMode === "donors" ? selectedDonorEmails : undefined,
          manualEmails: recipientMode === "manual" ? manualEmails : undefined,
          title: emailTitle.trim() || activeTemplate.title,
          body: emailBody.trim() || activeTemplate.body,
          ctaLabel: emailCtaLabel.trim() || activeTemplate.ctaLabel,
          href: emailHref.trim() || null,
          highlightLabel: customHighlightLabel.trim() || null,
          highlightValue: customHighlightValue.trim() || null,
          sendBell: sendBellAlso,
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
          text: (data && !data.ok && data.message) || "Không thể gửi email lúc này.",
        });
        return;
      }

      setBatches((prev) => [data.batch, ...prev]);
      const providerLabel =
        data.provider === "nodemailer"
          ? "SMTP"
          : data.provider === "resend"
            ? "Resend API"
            : "chế độ xem thử (Dev Log)";

      if (data.emailSentCount === 0 && data.emailFailedCount > 0) {
        setStatusMsg({
          kind: "err",
          text: `Gửi email thất bại (${data.emailFailedCount} lỗi): ${data.firstError || "Vui lòng kiểm tra cấu hình SMTP."}`,
        });
        return;
      }

      const failNote = data.emailFailedCount > 0 ? ` (${data.emailFailedCount} lỗi)` : "";
      const bellNote = data.bellCount > 0 ? ` · Kèm ${data.bellCount} thông báo chuông` : "";
      setStatusMsg({
        kind: "ok",
        text: `Đã gửi thành công ${data.emailSentCount} email qua ${providerLabel}${failNote}${bellNote}.`,
      });
    } catch {
      setStatusMsg({ kind: "err", text: "Lỗi kết nối máy chủ khi gửi email." });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Thanh trạng thái cấu hình cổng gửi Email chuẩn Poster ALTAVAL */}
      <div className="relative overflow-hidden rounded-2xl border-2 border-[#041E42] bg-white px-4 py-3.5 shadow-[4px_4px_0_#041E42] sm:px-5">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-x-0 top-0 h-[5px] bg-[linear-gradient(90deg,#28A0FA_0%,#28A0FA_42%,#FFF000_42%,#FFF000_76%,#041E42_76%,#041E42_100%)]"
        />
        <div className="flex flex-col gap-2 pt-0.5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <span
              className={cn(
                "flex size-9 shrink-0 items-center justify-center rounded-xl border-2 border-[#041E42] shadow-[2px_2px_0_#041E42]",
                mailerStatus.configured
                  ? "bg-[#28A0FA] text-white"
                  : "bg-[#FFF000] text-[#041E42]",
              )}
            >
              {mailerStatus.configured ? (
                <LuMailCheck className="size-4.5" aria-hidden />
              ) : (
                <LuInfo className="size-4.5" aria-hidden />
              )}
            </span>
            <div>
              <p className="text-sm font-extrabold text-[#041E42]">
                {mailerStatus.provider === "nodemailer"
                  ? `Máy chủ gửi mail sẵn sàng (${mailerStatus.host})`
                  : mailerStatus.provider === "resend"
                    ? `Resend API sẵn sàng (${mailerStatus.host})`
                    : "Chưa cấu hình SMTP — Đang ở chế độ ghi nhật ký thử nghiệm"}
              </p>
              <p className="text-xs text-[#354B6B]">
                {mailerStatus.configured
                  ? `Người gửi hiển thị: ${mailerStatus.from}`
                  : "Cấu hình SMTP_USER, SMTP_PASS (hoặc RESEND_API_KEY) và MAIL_FROM trên môi trường máy chủ để gửi thư thật."}
              </p>
            </div>
          </div>

          <span className="inline-flex w-fit items-center gap-1.5 rounded-full border-[1.5px] border-[#041E42] bg-[#FFF000] px-3 py-1 font-display text-xs font-black tracking-wider text-[#041E42] uppercase shadow-[2px_2px_0_#041E42]">
            <LuSparkles className="size-3.5 text-[#041E42]" aria-hidden />
            <span>Mẫu thư Poster ALTAVAL</span>
          </span>
        </div>
      </div>

      {/* Bộ chuyển chế độ: Soạn & Gửi Email theo mẫu | Thông báo chuông */}
      <div className="inline-flex flex-wrap gap-1.5 rounded-2xl border-2 border-[#041E42] bg-white p-1.5 shadow-[3px_3px_0_#041E42]">
        <button
          type="button"
          onClick={() => {
            setMode("congratulate");
            setRightTab("preview");
            setStatusMsg(null);
          }}
          className={cn(
            "inline-flex cursor-pointer items-center gap-2 rounded-xl px-4 py-2 font-display text-sm font-black tracking-wider uppercase transition-all",
            mode === "congratulate"
              ? "bg-[#041E42] text-[#FFF000]"
              : "text-[#041E42] hover:bg-[#F3F8FF]",
          )}
        >
          <LuSparkles
            className={cn("size-4", mode === "congratulate" ? "text-[#FFF000]" : "text-[#1582E6]")}
            aria-hidden
          />
          <span>Gửi Email theo mẫu</span>
        </button>

        <button
          type="button"
          onClick={() => {
            setMode("bell");
            setRightTab("history");
            setStatusMsg(null);
          }}
          className={cn(
            "inline-flex cursor-pointer items-center gap-2 rounded-xl px-4 py-2 font-display text-sm font-black tracking-wider uppercase transition-all",
            mode === "bell"
              ? "bg-[#041E42] text-[#FFF000]"
              : "text-[#041E42] hover:bg-[#F3F8FF]",
          )}
        >
          <LuBellRing
            className={cn("size-4", mode === "bell" ? "text-[#FFF000]" : "text-[#1582E6]")}
            aria-hidden
          />
          <span>Thông báo chuông trên web</span>
        </button>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,0.96fr)_minmax(0,1.04fr)]">
        {mode === "congratulate" ? (
          <Panel className="overflow-hidden border-2 border-[#041E42] p-5 shadow-[5px_5px_0_#041E42] sm:p-6 lg:self-start">
            <div className="flex items-start justify-between gap-3 border-b-2 border-[#041E42]/12 pb-4">
              <div className="flex items-start gap-3">
                <span className="flex size-11 shrink-0 items-center justify-center rounded-xl border-2 border-[#041E42] bg-[#FFF000] text-[#041E42] shadow-[2px_2px_0_#041E42]">
                  <LuMail className="size-5" aria-hidden />
                </span>
                <div>
                  <h2 className="font-display text-xl font-black tracking-tight text-[#041E42] uppercase sm:text-2xl">
                    Soạn &amp; Gửi Email Khách Hàng
                  </h2>
                  <p className="mt-0.5 text-xs leading-relaxed text-[#354B6B] sm:text-sm">
                    Chọn mẫu thư Poster ALTAVAL, đối tượng nhận và kiểm tra bản xem trước trực tiếp.
                  </p>
                </div>
              </div>
            </div>

            <form onSubmit={handleSubmitCongratulation} className="mt-5 space-y-5">
              {/* BƯỚC 1: CHỌN MẪU EMAIL */}
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-extrabold text-[#041E42]">1. Chọn mẫu thiết kế &amp; tông màu chủ đạo</span>
                  <span className="text-xs font-medium text-[#354B6B]">Tự động điền nội dung chuẩn</span>
                </div>

                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                  {TEMPLATE_ORDER.map((key) => {
                    const tpl = READY_EMAIL_TEMPLATES[key];
                    const active = templateKey === key;
                    const Icon =
                      key === "birthday"
                        ? LuCake
                        : key === "announcement"
                          ? LuMegaphone
                          : LuHandHeart;
                    const accentBarCls =
                      key === "birthday"
                        ? "bg-[#FF3B6B]"
                        : key === "announcement"
                          ? "bg-[#041E42]"
                          : "bg-[#28A0FA]";
                    const iconBadgeCls =
                      key === "birthday"
                        ? "bg-[#FFF000] text-[#041E42]"
                        : key === "announcement"
                          ? "bg-[#041E42] text-[#FFF000]"
                          : "bg-[#28A0FA] text-white";

                    return (
                      <button
                        key={key}
                        type="button"
                        onClick={() => {
                          applyTemplateDefaults(key);
                          if (key === "donation" && donors.length > 0) {
                            setRecipientMode("donors");
                          } else if (key !== "donation" && recipientMode === "donors" && activeRecipients.length > 0) {
                            setRecipientMode("users");
                          }
                          setStatusMsg(null);
                        }}
                        className={cn(
                          "group relative flex cursor-pointer flex-col overflow-hidden rounded-xl p-3 pt-4 text-left transition-all",
                          active
                            ? "border-2 border-[#041E42] bg-[#F3F8FF] shadow-[3px_3px_0_#041E42]"
                            : "border-[1.5px] border-[#B8D4F5] bg-white hover:border-[#041E42]",
                        )}
                      >
                        <span aria-hidden className={cn("absolute inset-x-0 top-0 h-1.5", accentBarCls)} />
                        <div className="flex items-center justify-between gap-1.5">
                          <span
                            className={cn(
                              "flex size-7 items-center justify-center rounded-lg border-[1.5px] border-[#041E42] text-xs",
                              iconBadgeCls,
                            )}
                          >
                            <Icon className="size-3.5" aria-hidden />
                          </span>
                          {active && (
                            <span className="inline-flex items-center gap-0.5 rounded-full border border-[#041E42] bg-[#FFF000] px-2 py-0.5 font-display text-[10.5px] font-black tracking-wider text-[#041E42] uppercase">
                              Đang chọn
                            </span>
                          )}
                        </div>
                        <span className="mt-2 text-xs font-extrabold text-[#041E42]">{tpl.name}</span>
                        <span className="mt-0.5 line-clamp-2 text-[11px] leading-relaxed text-[#354B6B]">
                          {tpl.shortDesc}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* BƯỚC 2: CHỌN NGƯỜI NHẬN */}
              <div className="space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-sm font-bold text-slate-800">2. Chọn người nhận</span>
                  <span
                    className={cn(
                      "inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold",
                      selectedEmailRecipientCount > 0
                        ? "bg-emerald-50 text-emerald-800"
                        : "bg-slate-100 text-slate-500",
                    )}
                  >
                    {selectedEmailRecipientCount > 0
                      ? `Sẵn sàng gửi: ${selectedEmailRecipientCount} email`
                      : "Chưa chọn người nhận"}
                  </span>
                </div>

                <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                  <button
                    type="button"
                    onClick={() => {
                      setRecipientMode("donors");
                      setSendToAll(false);
                      setStatusMsg(null);
                    }}
                    className={cn(
                      "flex cursor-pointer flex-col rounded-xl px-3 py-2.5 text-left transition-all",
                      recipientMode === "donors"
                        ? "border-2 border-[#041E42] bg-[#F3F8FF] text-[#041E42] shadow-[2px_2px_0_#041E42]"
                        : "border-[1.5px] border-[#B8D4F5] bg-white text-[#041E42] hover:border-[#041E42]",
                    )}
                  >
                    <span className="flex items-center gap-1.5 text-xs font-extrabold">
                      <LuHandHeart className="size-3.5 text-[#1582E6]" aria-hidden />
                      Người đã ủng hộ
                    </span>
                    <span className="mt-0.5 text-[11px] text-[#354B6B]">{donors.length} địa chỉ email</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setRecipientMode("users");
                      setSendToAll(false);
                      setStatusMsg(null);
                    }}
                    className={cn(
                      "flex cursor-pointer flex-col rounded-xl px-3 py-2.5 text-left transition-all",
                      recipientMode === "users"
                        ? "border-2 border-[#041E42] bg-[#F3F8FF] text-[#041E42] shadow-[2px_2px_0_#041E42]"
                        : "border-[1.5px] border-[#B8D4F5] bg-white text-[#041E42] hover:border-[#041E42]",
                    )}
                  >
                    <span className="flex items-center gap-1.5 text-xs font-extrabold">
                      <LuUsers className="size-3.5 text-[#1582E6]" aria-hidden />
                      Tài khoản thành viên
                    </span>
                    <span className="mt-0.5 text-[11px] text-[#354B6B]">
                      {activeRecipients.length} tài khoản hoạt động
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setRecipientMode("manual");
                      setSendToAll(false);
                      setStatusMsg(null);
                    }}
                    className={cn(
                      "flex cursor-pointer flex-col rounded-xl px-3 py-2.5 text-left transition-all",
                      recipientMode === "manual"
                        ? "border-2 border-[#041E42] bg-[#F3F8FF] text-[#041E42] shadow-[2px_2px_0_#041E42]"
                        : "border-[1.5px] border-[#B8D4F5] bg-white text-[#041E42] hover:border-[#041E42]",
                    )}
                  >
                    <span className="flex items-center gap-1.5 text-xs font-extrabold">
                      <LuMail className="size-3.5 text-[#1582E6]" aria-hidden />
                      Nhập email trực tiếp
                    </span>
                    <span className="mt-0.5 text-[11px] text-[#354B6B]">Dán 1 hoặc nhiều email</span>
                  </button>
                </div>

                {recipientMode === "manual" ? (
                  <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-3.5">
                    <label htmlFor="manual-emails" className="block text-xs font-semibold text-slate-700">
                      Nhập danh sách email (mỗi dòng 1 email hoặc ngăn cách bằng dấu phẩy)
                    </label>
                    <textarea
                      id="manual-emails"
                      rows={3}
                      value={manualEmails}
                      onChange={(e) => {
                        setManualEmails(e.target.value);
                        setStatusMsg(null);
                      }}
                      placeholder={"nguyenan@gmail.com\nTrần Bình <tranbinh@gmail.com>"}
                      className="mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 placeholder:text-slate-400 focus:border-[#0A3D82] focus:ring-2 focus:ring-[#0A3D82]/15 focus:outline-none"
                    />
                    <p className="mt-1.5 text-[11px] text-slate-500">
                      Mẹo: Ghi dạng <code className="rounded bg-white px-1 py-0.5 text-slate-700">Tên &lt;email@domain.com&gt;</code> để thư tự động chào đúng tên người nhận.
                    </p>
                  </div>
                ) : (
                  <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-3.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <label className="flex cursor-pointer items-center gap-2 text-xs font-bold text-slate-800">
                        <input
                          type="checkbox"
                          checked={sendToAll}
                          onChange={(e) => {
                            setSendToAll(e.target.checked);
                            setStatusMsg(null);
                          }}
                          className="size-4 rounded border-slate-300 accent-[#061B42]"
                        />
                        <span>
                          {recipientMode === "donors"
                            ? `Gửi tất cả ${donors.length} người đã ủng hộ có email`
                            : `Gửi tất cả ${activeRecipients.length} tài khoản đang hoạt động`}
                        </span>
                      </label>

                      {!sendToAll &&
                        (recipientMode === "donors"
                          ? selectedDonorEmails.length > 0
                          : selectedUserIds.length > 0) && (
                          <button
                            type="button"
                            onClick={() =>
                              recipientMode === "donors"
                                ? setSelectedDonorEmails([])
                                : setSelectedUserIds([])
                            }
                            className="text-xs font-semibold text-[#0A3D82] hover:underline"
                          >
                            Bỏ chọn (
                            {recipientMode === "donors"
                              ? selectedDonorEmails.length
                              : selectedUserIds.length}
                            )
                          </button>
                        )}
                    </div>

                    {!sendToAll && (
                      <>
                        <div className="relative mt-2.5">
                          <LuSearch
                            className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-slate-400"
                            aria-hidden
                          />
                          <input
                            type="text"
                            value={congratsSearch}
                            onChange={(e) => setCongratsSearch(e.target.value)}
                            placeholder={
                              recipientMode === "donors"
                                ? "Tìm theo tên, email hoặc mã giao dịch..."
                                : "Tìm theo tên hoặc địa chỉ email..."
                            }
                            className={cn(inputCls, "pl-9")}
                          />
                        </div>

                        <ul className="mt-2.5 max-h-48 divide-y divide-slate-100 overflow-y-auto rounded-lg border border-slate-200 bg-white">
                          {recipientMode === "donors" ? (
                            filteredDonors.length === 0 ? (
                              <li className="px-3 py-4 text-center text-xs text-slate-500">
                                Chưa có giao dịch ủng hộ nào lưu email. Hãy chuyển sang mục &quot;Nhập email trực tiếp&quot;.
                              </li>
                            ) : (
                              filteredDonors.map((donor) => (
                                <li key={donor.email}>
                                  <label className="flex cursor-pointer items-center gap-2.5 px-3 py-2 hover:bg-slate-50">
                                    <input
                                      type="checkbox"
                                      checked={selectedDonorEmails.includes(donor.email)}
                                      onChange={() => toggleDonorEmail(donor.email)}
                                      className="size-4 rounded border-slate-300 accent-[#061B42]"
                                    />
                                    <span className="min-w-0 flex-1">
                                      <span className="flex items-center justify-between gap-2 text-sm font-medium text-slate-900">
                                        <span className="truncate">{donor.name}</span>
                                        <span className="shrink-0 text-xs font-bold text-[#0A3D82]">
                                          {formatVnd(donor.amount)}
                                        </span>
                                      </span>
                                      <span className="block truncate text-xs text-slate-500">
                                        {donor.email} · Mã GD: {donor.txnRef}
                                      </span>
                                    </span>
                                  </label>
                                </li>
                              ))
                            )
                          ) : filteredCongratsUsers.length === 0 ? (
                            <li className="px-3 py-4 text-center text-xs text-slate-500">
                              Không tìm thấy tài khoản nào khớp từ khóa.
                            </li>
                          ) : (
                            filteredCongratsUsers.map((u) => (
                              <li key={u.id}>
                                <label className="flex cursor-pointer items-center gap-2.5 px-3 py-2 hover:bg-slate-50">
                                  <input
                                    type="checkbox"
                                    checked={selectedUserIds.includes(u.id)}
                                    onChange={() => toggleCongratsUser(u.id)}
                                    className="size-4 rounded border-slate-300 accent-[#061B42]"
                                  />
                                  <span className="min-w-0 flex-1">
                                    <span className="block truncate text-sm font-medium text-slate-900">
                                      {u.name || "Thành viên Trovio"}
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
              </div>

              {/* BƯỚC 3: KIỂM TRA & CHỈNH SỬA NỘI DUNG RÕ RÀNG */}
              <div className="space-y-3 rounded-2xl border-2 border-[#041E42]/20 bg-[#F3F8FF] p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-sm font-bold text-slate-800">
                    3. Nội dung thư gửi đi
                  </span>
                  {isCustomized && (
                    <button
                      type="button"
                      onClick={() => applyTemplateDefaults(templateKey)}
                      className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-600 transition-colors hover:border-slate-300 hover:text-slate-900"
                    >
                      <LuRotateCcw className="size-3" aria-hidden />
                      <span>Khôi phục văn bản mẫu</span>
                    </button>
                  )}
                </div>

                <div>
                  <div className="flex items-center justify-between gap-2">
                    <label htmlFor="email-title" className="text-xs font-semibold text-slate-700">
                      Tiêu đề chính của thư
                    </label>
                    <span className="text-[11px] text-slate-400">{emailTitle.length}/140</span>
                  </div>
                  <input
                    id="email-title"
                    type="text"
                    required
                    maxLength={140}
                    value={emailTitle}
                    onChange={(e) => {
                      setEmailTitle(e.target.value);
                      setStatusMsg(null);
                    }}
                    placeholder="Nhập tiêu đề ngắn gọn, rõ ý..."
                    className={cn(inputCls, "mt-1 bg-white")}
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between gap-2">
                    <label htmlFor="email-body" className="text-xs font-semibold text-slate-700">
                      Nội dung chi tiết
                    </label>
                    <span className="text-[11px] text-slate-400">{emailBody.length}/2000</span>
                  </div>
                  <textarea
                    id="email-body"
                    rows={6}
                    required
                    maxLength={2000}
                    value={emailBody}
                    onChange={(e) => {
                      setEmailBody(e.target.value);
                      setStatusMsg(null);
                    }}
                    placeholder="Viết lời nhắn rõ ràng, tách đoạn hoặc gạch đầu dòng bằng dấu - ..."
                    className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm leading-relaxed text-slate-800 placeholder:text-slate-400 focus:border-[#0A3D82] focus:ring-2 focus:ring-[#0A3D82]/15 focus:outline-none"
                  />

                  {/* Thanh gợi ý cú pháp rõ ràng, dễ hiểu */}
                  <div className="mt-2 flex flex-wrap items-center gap-1.5">
                    <span className="text-[11px] text-slate-500">Chèn nhanh:</span>
                    {[
                      { label: "Tên người nhận {ten}", snippet: "{ten}" },
                      { label: "Ngày gửi {ngay}", snippet: "{ngay}" },
                      { label: "Nhấn mạnh [[...]]", snippet: "[[nội dung nổi bật]]" },
                      { label: "Gạch đầu dòng", snippet: "\n- Ý chính tiếp theo" },
                    ].map((chip) => (
                      <button
                        key={chip.label}
                        type="button"
                        onClick={() => appendBodySnippet(chip.snippet)}
                        className="cursor-pointer rounded-md border border-[#041E42]/25 bg-white px-2 py-0.5 text-[11px] font-bold text-[#041E42] transition-colors hover:border-[#041E42] hover:bg-[#FFF000]"
                      >
                        + {chip.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Tuỳ chỉnh mở rộng gọn gàng */}
                <div className="border-t border-slate-200/80 pt-2.5">
                  <button
                    type="button"
                    onClick={() => setShowExtraFields((v) => !v)}
                    className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-semibold text-[#0A3D82] hover:underline"
                  >
                    <LuSlidersHorizontal className="size-3.5" aria-hidden />
                    <span>Tùy chỉnh hộp thông tin nổi bật &amp; nút bấm</span>
                    {showExtraFields ? (
                      <LuChevronUp className="size-3.5" aria-hidden />
                    ) : (
                      <LuChevronDown className="size-3.5" aria-hidden />
                    )}
                  </button>

                  {showExtraFields && (
                    <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <div>
                        <label htmlFor="hl-label" className="block text-xs font-medium text-slate-600">
                          Nhãn hộp nổi bật (tuỳ chọn)
                        </label>
                        <input
                          id="hl-label"
                          type="text"
                          maxLength={80}
                          value={customHighlightLabel}
                          onChange={(e) => setCustomHighlightLabel(e.target.value)}
                          placeholder={
                            templateKey === "donation"
                              ? "Tự động lấy Mã giao dịch"
                              : activeTemplate.defaultHighlightLabel || "Ví dụ: Thông tin ghi nhận"
                          }
                          className={cn(inputCls, "mt-1 bg-white")}
                        />
                      </div>
                      <div>
                        <label htmlFor="hl-value" className="block text-xs font-medium text-slate-600">
                          Giá trị nổi bật (tuỳ chọn)
                        </label>
                        <input
                          id="hl-value"
                          type="text"
                          maxLength={120}
                          value={customHighlightValue}
                          onChange={(e) => setCustomHighlightValue(e.target.value)}
                          placeholder={
                            templateKey === "donation"
                              ? "Tự động lấy Số tiền ủng hộ"
                              : activeTemplate.defaultHighlightValue || "Ví dụ: 100.000 ₫"
                          }
                          className={cn(inputCls, "mt-1 bg-white")}
                        />
                      </div>
                      <div>
                        <label htmlFor="cta-label" className="block text-xs font-medium text-slate-600">
                          Chữ trên nút bấm
                        </label>
                        <input
                          id="cta-label"
                          type="text"
                          maxLength={80}
                          value={emailCtaLabel}
                          onChange={(e) => setEmailCtaLabel(e.target.value)}
                          placeholder={activeTemplate.ctaLabel}
                          className={cn(inputCls, "mt-1 bg-white")}
                        />
                      </div>
                      <div>
                        <label htmlFor="cta-href" className="block text-xs font-medium text-slate-600">
                          Đường dẫn khi bấm nút
                        </label>
                        <input
                          id="cta-href"
                          type="text"
                          maxLength={200}
                          value={emailHref}
                          onChange={(e) => setEmailHref(e.target.value)}
                          placeholder="/ung-ho hoặc /truong"
                          className={cn(inputCls, "mt-1 bg-white")}
                        />
                      </div>
                    </div>
                  )}
                </div>
              </div>

              <label className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-700">
                <input
                  type="checkbox"
                  checked={sendBellAlso}
                  onChange={(e) => setSendBellAlso(e.target.checked)}
                  className="size-4 rounded border-slate-300 accent-[#061B42]"
                />
                <LuBellRing className="size-4 shrink-0 text-slate-500" aria-hidden />
                <span>Gửi kèm thông báo chuông trên web nếu email thuộc tài khoản thành viên</span>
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
                className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl border-2 border-[#041E42] bg-[#FFF000] px-5 py-3.5 font-display text-base font-black tracking-wider text-[#041E42] uppercase shadow-[4px_4px_0_#041E42] transition-all hover:-translate-y-0.5 hover:bg-[#041E42] hover:text-[#FFF000] disabled:cursor-not-allowed disabled:opacity-60"
              >
                <LuSendHorizontal className="size-4" aria-hidden />
                <span>
                  {submitting
                    ? "Đang gửi email..."
                    : selectedEmailRecipientCount > 0
                      ? `Gửi Email cho ${selectedEmailRecipientCount} người nhận`
                      : "Gửi Email ngay"}
                </span>
              </button>
            </form>
          </Panel>
        ) : (
          <Panel className="p-5 sm:p-6 lg:self-start">
            <div className="flex items-start gap-3 border-b border-slate-100 pb-4">
              <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary-50 text-primary-700">
                <LuBellRing className="size-5" aria-hidden />
              </span>
              <div>
                <h2 className="text-base font-bold text-slate-900 sm:text-lg">
                  Soạn thông báo chuông trên web
                </h2>
                <p className="mt-0.5 text-xs text-slate-500 sm:text-sm">
                  Hiển thị trực tiếp tại biểu tượng chuông trên thanh điều hướng khi người dùng đăng nhập.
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
                      "flex cursor-pointer items-center gap-3 rounded-xl border px-4 py-3 text-left transition-colors",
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
                      "flex cursor-pointer items-center gap-3 rounded-xl border px-4 py-3 text-left transition-colors",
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
                      Đã chọn {selectedIds.length}/{activeRecipients.length} tài khoản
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
                    <LuSearch
                      className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-slate-400"
                      aria-hidden
                    />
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
                      <li className="px-3 py-4 text-center text-xs text-slate-500">
                        Không tìm thấy người dùng phù hợp.
                      </li>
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
                  placeholder="Ví dụ: Đã cập nhật điểm chuẩn các trường Đại học & Cao đẳng"
                  className={cn(inputCls, "mt-1.5")}
                />
              </div>

              <div>
                <div className="flex items-center justify-between gap-2">
                  <label htmlFor="notif-body" className="text-sm font-semibold text-slate-800">
                    Nội dung ngắn gọn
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
                  placeholder="Nhập nội dung hiển thị ngắn gọn, dễ hiểu trong chuông thông báo..."
                  className="mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-800 placeholder:text-slate-400 focus:border-primary-500 focus:ring-2 focus:ring-primary-100 focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="notif-href" className="block text-sm font-semibold text-slate-800">
                  Đường dẫn đính kèm <span className="font-normal text-slate-400">(không bắt buộc)</span>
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
                      className="cursor-pointer rounded-md border border-slate-200 bg-slate-50 px-2 py-1 text-xs font-medium text-slate-600 hover:border-primary-300 hover:bg-primary-50 hover:text-primary-700"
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
                <span>Đồng thời gửi email tới các tài khoản đã xác thực địa chỉ mail</span>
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
                <span>{submitting ? "Đang gửi thông báo..." : "Gửi thông báo chuông"}</span>
              </button>
            </form>
          </Panel>
        )}

        {/* CỘT PHẢI: XEM TRƯỚC HỘP THƯ ĐẾN & NHẬT KÝ GỬI */}
        <Panel className="border-2 border-[#041E42] p-5 shadow-[5px_5px_0_#041E42] sm:p-6 lg:self-start">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-4">
            <div className="inline-flex rounded-xl bg-slate-100 p-1">
              {mode === "congratulate" && (
                <button
                  type="button"
                  onClick={() => setRightTab("preview")}
                  className={cn(
                    "inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition-colors",
                    rightTab === "preview"
                      ? "bg-white text-[#061B42] shadow-2xs"
                      : "text-slate-600 hover:text-slate-900",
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
                    ? "bg-white text-[#061B42] shadow-2xs"
                    : "text-slate-600 hover:text-slate-900",
                )}
              >
                <LuHistory className="size-3.5" aria-hidden />
                <span>Lịch sử đã gửi ({batches.length})</span>
              </button>
            </div>

            {mode === "congratulate" && rightTab === "preview" && (
              <div className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-[11px] font-semibold">
                <button
                  type="button"
                  onClick={() => setPreviewViewport("desktop")}
                  className={cn(
                    "inline-flex cursor-pointer items-center gap-1 rounded-md px-2 py-1 transition-colors",
                    previewViewport === "desktop"
                      ? "bg-white text-[#061B42] shadow-2xs"
                      : "text-slate-500 hover:text-slate-800",
                  )}
                >
                  <LuMonitor className="size-3.5" aria-hidden />
                  <span>Máy tính</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewViewport("mobile")}
                  className={cn(
                    "inline-flex cursor-pointer items-center gap-1 rounded-md px-2 py-1 transition-colors",
                    previewViewport === "mobile"
                      ? "bg-white text-[#061B42] shadow-2xs"
                      : "text-slate-500 hover:text-slate-800",
                  )}
                >
                  <LuSmartphone className="size-3.5" aria-hidden />
                  <span>Điện thoại</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewViewport("text")}
                  className={cn(
                    "inline-flex cursor-pointer items-center gap-1 rounded-md px-2 py-1 transition-colors",
                    previewViewport === "text"
                      ? "bg-white text-[#061B42] shadow-2xs"
                      : "text-slate-500 hover:text-slate-800",
                  )}
                >
                  <LuFileText className="size-3.5" aria-hidden />
                  <span>Văn bản thuần</span>
                </button>
              </div>
            )}
          </div>

          {mode === "congratulate" && rightTab === "preview" ? (
            <div className="mt-4 overflow-hidden rounded-2xl border-2 border-[#041E42] bg-white">
              {/* Khung thông tin hộp thư đến (From / To / Subject) rõ ràng */}
              <div className="space-y-1.5 border-b-2 border-[#041E42]/15 bg-[#F3F8FF] px-4 py-3 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[#354B6B]">
                    Từ:{" "}
                    <strong className="font-bold text-[#041E42]">
                      {mailerStatus.from || "Trovio <no-reply@trovio.vn>"}
                    </strong>
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-full border border-[#041E42] bg-[#FFF000] px-2.5 py-0.5 font-display text-[11px] font-black tracking-wider text-[#041E42] uppercase">
                    <LuSparkles className="size-3 text-[#041E42]" aria-hidden />
                    Xem trước trực tiếp
                  </span>
                </div>
                <div className="text-[#354B6B]">
                  Tới:{" "}
                  <strong className="font-bold text-[#041E42]">
                    {sampleRecipient.name}
                  </strong>{" "}
                  &lt;{sampleRecipient.email}&gt;
                </div>
                <div className="text-[#354B6B]">
                  Tiêu đề:{" "}
                  <strong className="font-extrabold text-[#1582E6]">{previewEmail.subject}</strong>
                </div>
              </div>

              {previewViewport === "text" ? (
                <div className="bg-[#F3F8FF] p-5">
                  <pre className="max-h-[680px] overflow-y-auto whitespace-pre-wrap rounded-xl border-2 border-[#041E42]/20 bg-white p-4 font-sans text-sm leading-relaxed text-[#041E42]">
                    {previewEmail.text}
                  </pre>
                </div>
              ) : (
                <div
                  className={cn(
                    "flex justify-center p-2 sm:p-3 transition-colors",
                    templateKey === "birthday"
                      ? "bg-[#FFF9E6]"
                      : templateKey === "announcement"
                        ? "bg-[#EAF3FF]"
                        : "bg-[#EAF4FF]",
                  )}
                >
                  <iframe
                    title={`Xem trước ${activeTemplate.name}`}
                    srcDoc={previewEmail.html}
                    sandbox=""
                    className={cn(
                      "h-[760px] rounded-xl border-0 transition-all duration-200",
                      previewViewport === "mobile"
                        ? "w-[375px] shadow-md ring-2 ring-[#041E42]"
                        : "w-full",
                    )}
                  />
                </div>
              )}
            </div>
          ) : batches.length === 0 ? (
            <div className="py-12 text-center">
              <LuBellRing className="mx-auto size-8 text-slate-300" aria-hidden />
              <p className="mt-2 text-sm font-medium text-slate-600">
                Chưa có đợt gửi email hoặc thông báo nào được lưu.
              </p>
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
                            ? "border border-[#EDE0B8] bg-[#FFFDF6] text-[#8A5A12]"
                            : "bg-primary-50 text-primary-800",
                        )}
                      >
                        {batch.kind === "congratulation" ? (
                          <LuSparkles className="size-3.5 text-[#CFA045]" aria-hidden />
                        ) : batch.target === "all" ? (
                          <LuUsers className="size-3.5" aria-hidden />
                        ) : (
                          <LuUserCheck className="size-3.5" aria-hidden />
                        )}
                        {batch.target === "all"
                          ? `Tất cả (${batch.recipientCount})`
                          : batch.target === "donors"
                            ? `Người ủng hộ (${batch.recipientCount})`
                            : batch.target === "manual"
                              ? `Email trực tiếp (${batch.recipientCount})`
                              : `${batch.recipientCount} người nhận`}
                      </span>
                    </div>
                    <span className="text-xs text-slate-400">{ago(batch.createdAt)}</span>
                  </div>
                  <h3 className="mt-2 text-sm font-bold text-slate-900">{batch.title}</h3>
                  <p className="mt-1 line-clamp-3 text-xs leading-relaxed text-slate-600 sm:text-sm">
                    {batch.body}
                  </p>
                  <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-slate-500">
                    <span>Người gửi: {batch.createdByName}</span>
                    {batch.href && (
                      <span className="inline-flex items-center gap-1 rounded bg-slate-100 px-1.5 py-0.5 font-medium text-primary-700">
                        <LuExternalLink className="size-3" aria-hidden />
                        {batch.href}
                      </span>
                    )}
                    {batch.sendEmail && (
                      <span className="inline-flex items-center gap-1 rounded bg-emerald-50 px-1.5 py-0.5 font-medium text-emerald-800">
                        <LuMail className="size-3" aria-hidden />
                        {typeof batch.emailSentCount === "number"
                          ? `Đã gửi ${batch.emailSentCount} email (${batch.emailProvider ?? "mail"})`
                          : "Kèm email"}
                      </span>
                    )}
                  </div>
                  {batch.target !== "all" && batch.recipientLabels.length > 0 && (
                    <p className="mt-1.5 text-xs text-slate-500">
                      Nhận thư: {batch.recipientLabels.join(", ")}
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
