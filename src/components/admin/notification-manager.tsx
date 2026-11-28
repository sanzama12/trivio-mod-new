"use client";

import { useMemo, useState, type FormEvent } from "react";
import {
  LuBellRing,
  LuCheck,
  LuExternalLink,
  LuMail,
  LuSearch,
  LuSendHorizontal,
  LuUserCheck,
  LuUsers,
} from "react-icons/lu";
import type { AdminNotificationBatch } from "@/domain/types";
import type { NotificationRecipient } from "@database/repositories/types";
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

export function NotificationManager({
  initialBatches,
  recipients,
}: {
  initialBatches: AdminNotificationBatch[];
  recipients: NotificationRecipient[];
}) {
  const [batches, setBatches] = useState<AdminNotificationBatch[]>(initialBatches);
  const [target, setTarget] = useState<"all" | "user">("all");
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [search, setSearch] = useState("");
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [href, setHref] = useState("");
  const [sendEmail, setSendEmail] = useState(false);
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

  const toggleUser = (id: string) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]));
    setStatusMsg(null);
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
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
      setStatusMsg({
        kind: "ok",
        text: `Đã gửi thông báo lên chuông cho ${data.batch.recipientCount} người dùng.`,
      });
    } catch {
      setStatusMsg({ kind: "err", text: "Lỗi kết nối máy chủ khi gửi thông báo." });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1.08fr)_minmax(0,0.92fr)]">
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

        <form onSubmit={handleSubmit} className="mt-5 space-y-5">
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
            <span>Gửi kèm email tới các tài khoản đã xác thực</span>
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

      <Panel className="p-5 sm:p-6">
        <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-4">
          <div>
            <h2 className="text-base font-bold text-slate-900 sm:text-lg">Lịch sử đã gửi</h2>
            <p className="mt-0.5 text-xs text-slate-500">Các đợt thông báo quản trị đã lưu trong PostgreSQL</p>
          </div>
          <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700">
            {batches.length} đợt
          </span>
        </div>

        {batches.length === 0 ? (
          <div className="py-12 text-center">
            <LuBellRing className="mx-auto size-8 text-slate-300" aria-hidden />
            <p className="mt-2 text-sm font-medium text-slate-600">Chưa có thông báo nào được gửi từ quản trị.</p>
          </div>
        ) : (
          <ul className="mt-4 max-h-[600px] divide-y divide-slate-100 overflow-y-auto pr-1">
            {batches.map((batch) => (
              <li key={batch.id} className="py-3.5 first:pt-0 last:pb-0">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-primary-50 px-2.5 py-0.5 text-xs font-semibold text-primary-800">
                    {batch.target === "all" ? <LuUsers className="size-3.5" aria-hidden /> : <LuUserCheck className="size-3.5" aria-hidden />}
                    {batch.target === "all"
                      ? `Tất cả (${batch.recipientCount})`
                      : `${batch.recipientCount} người nhận`}
                  </span>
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
                      Kèm email
                    </span>
                  )}
                </div>
                {batch.target === "user" && batch.recipientLabels.length > 0 && (
                  <p className="mt-1.5 text-xs text-slate-500">
                    Người nhận: {batch.recipientLabels.join(", ")}
                    {batch.recipientCount > batch.recipientLabels.length ? ` và ${batch.recipientCount - batch.recipientLabels.length} người khác` : ""}
                  </p>
                )}
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </div>
  );
}
