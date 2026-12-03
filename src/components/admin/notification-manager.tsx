"use client";

import { useMemo, useState, type FormEvent } from "react";
import {
  LuBellRing,
  LuCake,
  LuCheck,
  LuExternalLink,
  LuEye,
  LuHandHeart,
  LuHistory,
  LuInfo,
  LuMail,
  LuMailCheck,
  LuMonitor,
  LuSearch,
  LuSendHorizontal,
  LuSmartphone,
  LuSparkles,
  LuUserCheck,
  LuUsers,
} from "react-icons/lu";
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
  { label: "Ủng hộ", href: "/ung-ho" },
  { label: "Tìm ngành", href: "/nganh" },
  { label: "Tìm trường", href: "/truong" },
  { label: "Trắc nghiệm", href: "/trac-nghiem" },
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
  const [previewViewport, setPreviewViewport] = useState<"desktop" | "mobile">("desktop");

  // Bell notification states
  const [target, setTarget] = useState<"all" | "user">("all");
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [search, setSearch] = useState("");
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [href, setHref] = useState("");
  const [sendEmail, setSendEmail] = useState(false);

  // Ready-made congratulation email states (2 fixed templates: donation & birthday)
  const [templateKey, setTemplateKey] = useState<ReadyEmailTemplateKey>("donation");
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
      (d) => d.name.toLowerCase().includes(q) || d.email.toLowerCase().includes(q) || d.txnRef.toLowerCase().includes(q),
    );
  }, [donors, congratsSearch]);

  const sampleRecipient = useMemo(() => {
    if (recipientMode === "donors") {
      const picked = donors.find((d) => selectedDonorEmails.includes(d.email)) ?? donors[0];
      if (picked) {
        return {
          name: picked.name,
          email: picked.email,
          hLabel: templateKey === "donation" ? `Mã xác nhận ${picked.txnRef}` : null,
          hValue: templateKey === "donation" ? formatVnd(picked.amount) : null,
        };
      }
    }
    if (recipientMode === "users") {
      const picked = activeRecipients.find((u) => selectedUserIds.includes(u.id)) ?? activeRecipients[0];
      if (picked) {
        return {
          name: picked.name || "bạn",
          email: picked.email,
          hLabel: null,
          hValue: null,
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
        hLabel: null,
        hValue: null,
      };
    }
    return {
      name: "bạn",
      email: "khachhang@gmail.com",
      hLabel: null,
      hValue: null,
    };
  }, [
    templateKey,
    recipientMode,
    donors,
    selectedDonorEmails,
    activeRecipients,
    selectedUserIds,
    manualEmails,
  ]);

  const activeTemplate = READY_EMAIL_TEMPLATES[templateKey];

  const previewEmail = useMemo(
    () =>
      buildCongratulationEmail({
        template: templateKey,
        recipientName: sampleRecipient.name,
        recipientEmail: sampleRecipient.email,
        ctaUrl: `https://triovo.vn${activeTemplate.defaultHref}`,
        highlightLabel: sampleRecipient.hLabel,
        highlightValue: sampleRecipient.hValue,
      }),
    [templateKey, activeTemplate.defaultHref, sampleRecipient],
  );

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
          template: templateKey,
          recipientMode,
          sendToAll,
          userIds: recipientMode === "users" ? selectedUserIds : undefined,
          donorEmails: recipientMode === "donors" ? selectedDonorEmails : undefined,
          manualEmails: recipientMode === "manual" ? manualEmails : undefined,
          title: activeTemplate.title,
          body: activeTemplate.body,
          href: activeTemplate.defaultHref,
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
        text: `Đã gửi thành công ${data.emailSentCount} email theo mẫu làm sẵn qua ${providerLabel}${failNote}${bellNote}.`,
      });
    } catch {
      setStatusMsg({ kind: "err", text: "Lỗi kết nối máy chủ khi gửi email." });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Trạng thái cấu hình máy chủ gửi mail */}
      <div className="flex flex-col gap-2 rounded-2xl border border-slate-200 bg-white px-4 py-3.5 shadow-2xs sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <span
            className={cn(
              "flex size-9 shrink-0 items-center justify-center rounded-xl",
              mailerStatus.configured ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-700",
            )}
          >
            {mailerStatus.configured ? <LuMailCheck className="size-4.5" aria-hidden /> : <LuInfo className="size-4.5" aria-hidden />}
          </span>
          <div>
            <p className="text-sm font-bold text-slate-900">
              {mailerStatus.provider === "nodemailer"
                ? `Máy chủ SMTP sẵn sàng: ${mailerStatus.host}`
                : mailerStatus.provider === "resend"
                  ? `Resend API sẵn sàng (${mailerStatus.host})`
                  : "Chế độ Dev Log — Chưa cấu hình SMTP gửi mail thật"}
            </p>
            <p className="text-xs text-slate-500">
              {mailerStatus.configured
                ? `Địa chỉ gửi đi: ${mailerStatus.from}`
                : "Thêm SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS và MAIL_FROM vào .env.local hoặc Vercel để gửi thật."}
            </p>
          </div>
        </div>
      </div>

      {/* Chuyển giữa Gửi Mail Mẫu Làm Sẵn và Thông báo chuông */}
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
              ? "bg-[#132557] text-[#FFF1CC] shadow-xs"
              : "text-slate-600 hover:bg-slate-50 hover:text-slate-900",
          )}
        >
          <LuMail className="size-4 text-[#E6C17A]" aria-hidden />
          <span>Gửi Thư Chúc Mừng (Mẫu Làm Sẵn)</span>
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

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
        {mode === "congratulate" ? (
          <Panel className="p-5 sm:p-6 lg:self-start">
            <div className="flex items-start gap-3 border-b border-slate-100 pb-4">
              <span
                className={cn(
                  "flex size-10 shrink-0 items-center justify-center rounded-xl text-[#FFF1CC]",
                  templateKey === "birthday" ? "bg-[#4E1E6E]" : "bg-[#132557]",
                )}
              >
                {templateKey === "birthday" ? <LuCake className="size-5" aria-hidden /> : <LuSparkles className="size-5" aria-hidden />}
              </span>
              <div>
                <h2 className="text-base font-extrabold text-slate-900 sm:text-lg">
                  Chọn Mẫu Thư Làm Sẵn &amp; Gửi Ngay
                </h2>
                <p className="mt-0.5 text-xs text-slate-500 sm:text-sm">
                  Chọn 1 trong 2 mẫu thiệp cố định (Cảm ơn ủng hộ hoặc Sinh nhật), chọn người nhận và bấm gửi.
                </p>
              </div>
            </div>

            <form onSubmit={handleSubmitCongratulation} className="mt-5 space-y-5">
              <div>
                <span className="block text-sm font-semibold text-slate-800">1. Chọn mẫu thư làm sẵn</span>
                <div className="mt-2 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  {(["donation", "birthday"] as const).map((key) => {
                    const tpl = READY_EMAIL_TEMPLATES[key];
                    const active = templateKey === key;
                    const isBirthday = key === "birthday";
                    return (
                      <button
                        key={key}
                        type="button"
                        onClick={() => {
                          setTemplateKey(key);
                          if (key === "birthday" && recipientMode === "donors" && activeRecipients.length > 0) {
                            setRecipientMode("users");
                          }
                          setStatusMsg(null);
                        }}
                        className={cn(
                          "flex cursor-pointer flex-col rounded-xl border p-3 text-left transition-all",
                          active
                            ? isBirthday
                              ? "border-[#6B288F] bg-[#FAF5FF] text-[#3B1754] ring-1 ring-[#EC4899]/35"
                              : "border-[#162A60] bg-[#F4F7FF] text-[#10204A] ring-1 ring-[#E6C17A]/65"
                            : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50",
                        )}
                      >
                        <span className="flex items-center gap-2 text-xs font-extrabold">
                          {isBirthday ? (
                            <LuCake className="size-4 shrink-0 text-[#BE185D]" aria-hidden />
                          ) : (
                            <LuHandHeart className="size-4 shrink-0 text-[#1D3B8B]" aria-hidden />
                          )}
                          <span>{tpl.name}</span>
                        </span>
                        <span className="mt-1 text-[11px] leading-relaxed text-slate-500">{tpl.shortDesc}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <span className="block text-sm font-semibold text-slate-800">2. Chọn người nhận thư</span>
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
                        ? "border-[#162A60] bg-[#F4F7FF] text-[#10204A]"
                        : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50",
                    )}
                  >
                    <span className="flex items-center gap-1.5 text-xs font-bold">
                      <LuHandHeart className="size-3.5 text-[#1D3B8B]" aria-hidden />
                      Người đã ủng hộ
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
                        ? "border-[#162A60] bg-[#F4F7FF] text-[#10204A]"
                        : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50",
                    )}
                  >
                    <span className="flex items-center gap-1.5 text-xs font-bold">
                      <LuUsers className="size-3.5 text-[#1D3B8B]" aria-hidden />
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
                        ? "border-[#162A60] bg-[#F4F7FF] text-[#10204A]"
                        : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50",
                    )}
                  >
                    <span className="flex items-center gap-1.5 text-xs font-bold">
                      <LuMail className="size-3.5 text-[#1D3B8B]" aria-hidden />
                      Nhập email trực tiếp
                    </span>
                    <span className="mt-0.5 text-[11px] text-slate-500">1 hoặc nhiều email</span>
                  </button>
                </div>
              </div>

              {recipientMode === "manual" ? (
                <div>
                  <label htmlFor="manual-emails" className="block text-xs font-semibold text-slate-700">
                    Danh sách email nhận thư (cách nhau bằng dấu phẩy hoặc xuống dòng)
                  </label>
                  <textarea
                    id="manual-emails"
                    rows={4}
                    value={manualEmails}
                    onChange={(e) => setManualEmails(e.target.value)}
                    placeholder={"nguyenan@gmail.com\nTrần Bình <tranbinh@gmail.com>"}
                    className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-800 placeholder:text-slate-400 focus:border-[#162A60] focus:ring-2 focus:ring-[#162A60]/15 focus:outline-none"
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
                        className="size-4 rounded border-slate-300 accent-[#162A60]"
                      />
                      <span>
                        {recipientMode === "donors"
                          ? `Gửi cho toàn bộ ${donors.length} người đã ủng hộ có email`
                          : `Gửi cho toàn bộ ${activeRecipients.length} tài khoản đang hoạt động`}
                      </span>
                    </label>

                    {!sendToAll && (recipientMode === "donors" ? selectedDonorEmails.length > 0 : selectedUserIds.length > 0) && (
                      <button
                        type="button"
                        onClick={() => (recipientMode === "donors" ? setSelectedDonorEmails([]) : setSelectedUserIds([]))}
                        className="text-xs font-semibold text-[#1D3B8B] hover:underline"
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

                      <ul className="mt-2.5 max-h-56 divide-y divide-slate-200/70 overflow-y-auto rounded-lg border border-slate-200 bg-white">
                        {recipientMode === "donors" ? (
                          filteredDonors.length === 0 ? (
                            <li className="px-3 py-4 text-center text-xs text-slate-500">
                              Chưa có giao dịch thành công nào kèm email. Bạn có thể chọn &quot;Nhập email trực tiếp&quot;.
                            </li>
                          ) : (
                            filteredDonors.map((donor) => (
                              <li key={donor.email}>
                                <label className="flex cursor-pointer items-center gap-2.5 px-3 py-2 hover:bg-slate-50">
                                  <input
                                    type="checkbox"
                                    checked={selectedDonorEmails.includes(donor.email)}
                                    onChange={() => toggleDonorEmail(donor.email)}
                                    className="size-4 rounded border-slate-300 accent-[#162A60]"
                                  />
                                  <span className="min-w-0 flex-1">
                                    <span className="block truncate text-sm font-medium text-slate-900">
                                      {donor.name} · <span className="font-semibold text-[#1D3B8B]">{formatVnd(donor.amount)}</span>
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
                                  className="size-4 rounded border-slate-300 accent-[#162A60]"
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

              <label className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-sm text-slate-700">
                <input
                  type="checkbox"
                  checked={sendBellAlso}
                  onChange={(e) => setSendBellAlso(e.target.checked)}
                  className="size-4 rounded border-slate-300 accent-[#162A60]"
                />
                <LuBellRing className="size-4 shrink-0 text-slate-500" aria-hidden />
                <span>Đồng thời gửi thông báo chuông nếu người nhận có tài khoản</span>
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
                className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#132557] px-5 py-3.5 text-sm font-extrabold text-[#FFF1CC] shadow-sm ring-1 ring-[#E6C17A]/50 transition-all hover:bg-[#1B3373] disabled:cursor-not-allowed disabled:opacity-60"
              >
                <LuSendHorizontal className="size-4" aria-hidden />
                <span>{submitting ? "Đang gửi email..." : "Gửi Email Theo Mẫu Làm Sẵn"}</span>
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

        {/* Cột phải: Bản xem trước Mẫu Thư Làm Sẵn & Nhật ký gửi */}
        <Panel className="p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-4">
            <div className="inline-flex rounded-xl bg-slate-100 p-1">
              {mode === "congratulate" && (
                <button
                  type="button"
                  onClick={() => setRightTab("preview")}
                  className={cn(
                    "inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition-colors",
                    rightTab === "preview" ? "bg-[#132557] text-[#FFF1CC] shadow-2xs" : "text-slate-600 hover:text-slate-900",
                  )}
                >
                  <LuEye className="size-3.5" aria-hidden />
                  <span>Mẫu thư làm sẵn</span>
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
                <span>Nhật ký gửi ({batches.length})</span>
              </button>
            </div>

            {mode === "congratulate" && rightTab === "preview" && (
              <div className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-[11px] font-bold">
                <button
                  type="button"
                  onClick={() => setPreviewViewport("desktop")}
                  className={cn(
                    "inline-flex cursor-pointer items-center gap-1 rounded-md px-2 py-1 transition-colors",
                    previewViewport === "desktop" ? "bg-white text-[#132557] shadow-2xs" : "text-slate-500",
                  )}
                >
                  <LuMonitor className="size-3.5" aria-hidden />
                  <span>Desktop</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewViewport("mobile")}
                  className={cn(
                    "inline-flex cursor-pointer items-center gap-1 rounded-md px-2 py-1 transition-colors",
                    previewViewport === "mobile" ? "bg-white text-[#132557] shadow-2xs" : "text-slate-500",
                  )}
                >
                  <LuSmartphone className="size-3.5" aria-hidden />
                  <span>Mobile</span>
                </button>
              </div>
            )}
          </div>

          {mode === "congratulate" && rightTab === "preview" ? (
            <div
              className={cn(
                "mt-4 flex justify-center overflow-hidden rounded-2xl border p-2 shadow-inner transition-colors",
                templateKey === "birthday"
                  ? "border-[#59237A] bg-[#190B28]"
                  : "border-[#1E316B] bg-[#081026]",
              )}
            >
              <iframe
                title={`Mẫu email ${activeTemplate.name}`}
                srcDoc={previewEmail.html}
                sandbox=""
                className={cn(
                  "h-[780px] rounded-xl border-0 transition-all duration-300",
                  templateKey === "birthday" ? "bg-[#190B28]" : "bg-[#081026]",
                  previewViewport === "mobile" ? "w-[375px] shadow-xl" : "w-full",
                )}
              />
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
                            ? "bg-[#F4F7FF] text-[#132557]"
                            : "bg-primary-50 text-primary-800",
                        )}
                      >
                        {batch.kind === "congratulation" ? (
                          <LuMail className="size-3.5 text-[#1D3B8B]" aria-hidden />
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
