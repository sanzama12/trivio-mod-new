"use client";

/** Chuông thông báo cho hoạt động cộng đồng. */
import Link from "next/link";
import { useCallback, useEffect, useId, useRef, useState } from "react";
import { LuBell, LuBellRing, LuMessageCircleQuestion, LuRoute, LuSchool } from "@/components/ui/icons";
import { IconMedallion, type MedallionTone } from "@/components/ui/icon-medallion";
import type { AppNotification } from "@/domain/types";
import { cn } from "@/lib/cn";

const ICON: Record<AppNotification["kind"], { Icon: typeof LuRoute; tone: MedallionTone }> = {
  supplementary: { Icon: LuRoute, tone: "forest" },
  "qa-answer": { Icon: LuMessageCircleQuestion, tone: "emerald" },
  "school-submission": { Icon: LuSchool, tone: "teal" },
  "admin-announcement": { Icon: LuBellRing, tone: "amber" },
};

const ago = (iso: string) => {
  const m = Math.round((Date.now() - Date.parse(iso)) / 60000);
  if (m < 1) return "vừa xong";
  if (m < 60) return `${m} phút trước`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h} giờ trước`;
  return new Date(iso).toLocaleDateString("vi-VN");
};

export function NotificationBell() {
  const [items, setItems] = useState<AppNotification[]>([]);
  const [unread, setUnread] = useState(0);
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const loading = useRef(false);
  const panelId = useId();

  const load = useCallback(async () => {
    if (loading.current || document.visibilityState !== "visible") return;
    loading.current = true;
    try {
      const res = await fetch("/api/notifications", { cache: "no-store" });
      if (res.status === 401) {
        window.dispatchEvent(new Event("trovio:session-expired"));
        return;
      }
      if (!res.ok) return;
      const d = (await res.json()) as { items: AppNotification[]; unread: number };
      setItems(d.items);
      setUnread(d.unread);
    } catch {
      /* mạng lỗi: thử lại lần sau */
    } finally {
      loading.current = false;
    }
  }, []);

  useEffect(() => {
    void load();
    const refresh = () => { if (document.visibilityState === "visible") void load(); };
    const t = setInterval(refresh, 15_000);
    window.addEventListener("focus", refresh);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      clearInterval(t);
      window.removeEventListener("focus", refresh);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [load]);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: PointerEvent) => ref.current && !ref.current.contains(e.target as Node) && setOpen(false);
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const markAll = async () => {
    setItems((xs) => xs.map((x) => ({ ...x, read: true })));
    setUnread(0);
    await fetch("/api/notifications/read", { method: "POST", headers: { "Content-Type": "application/json" }, body: "{}" }).catch(() => null);
  };

  const openOne = (n: AppNotification) => {
    if (n.read) return;
    setItems((xs) => xs.map((x) => (x.id === n.id ? { ...x, read: true } : x)));
    setUnread((u) => Math.max(0, u - 1));
    void fetch("/api/notifications/read", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ids: [n.id] }) }).catch(() => null);
  };

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-controls={panelId}
        aria-label={unread ? `Thông báo, ${unread} chưa đọc` : "Thông báo"}
        className="relative flex size-10 items-center justify-center rounded-full border border-slate-200/90 bg-gradient-to-b from-white to-slate-50 text-slate-700 shadow-2xs transition-colors hover:border-primary-300 hover:text-primary-800"
      >
        {unread > 0 ? <LuBellRing className="size-[19px] text-primary-700" aria-hidden /> : <LuBell className="size-[19px]" aria-hidden />}
        {unread > 0 && (
          <span aria-hidden className="absolute -top-1 -right-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-danger-700 px-1 text-xs font-semibold text-white">
            {unread > 9 ? "9+" : unread}
          </span>
        )}
      </button>
      {open && (
        <div id={panelId} role="region" aria-label="Thông báo" className="absolute right-0 z-[80] mt-2 w-[min(22rem,calc(100vw-2rem))] overflow-hidden rounded-xl border border-slate-200 bg-white shadow-elevated">
          <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
            <p className="text-sm font-semibold text-slate-900">Thông báo</p>
            {unread > 0 && (
              <button type="button" onClick={markAll} className="text-xs font-semibold text-primary-700 hover:underline">
                Đánh dấu đã đọc tất cả
              </button>
            )}
          </div>
          {items.length === 0 ? (
            <p className="px-4 py-8 text-center text-sm text-slate-600">Chưa có thông báo nào.</p>
          ) : (
            <ul className="max-h-96 divide-y divide-slate-100 overflow-y-auto">
              {items.map((n) => {
                const { Icon, tone } = ICON[n.kind] ?? ICON.supplementary;
                const body = (
                  <>
                    <IconMedallion icon={Icon} tone={tone} size="sm" className="mt-0.5 size-8.5 rounded-xl" />
                    <span className="min-w-0 flex-1 whitespace-normal">
                      <span className="flex flex-wrap items-center gap-1.5">
                        <span className={cn("text-sm", n.read ? "text-slate-700" : "font-semibold text-slate-900")}>{n.title}</span>
                        {n.kind === "admin-announcement" && (
                          <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold text-amber-800">
                            Quản trị
                          </span>
                        )}
                      </span>
                      <span className="mt-0.5 block text-sm text-slate-600">{n.body}</span>
                      <span className="mt-1 block text-xs text-slate-600">
                        {ago(n.createdAt)}
                        {!n.read && <span className="sr-only"> · chưa đọc</span>}
                      </span>
                    </span>
                    {!n.read && <span aria-hidden className="mt-2 size-2 shrink-0 rounded-full bg-primary-600" />}
                  </>
                );
                return (
                  <li key={n.id}>
                    {n.href ? (
                      <Link href={n.href} onClick={() => { openOne(n); setOpen(false); }} className="flex gap-3 px-4 py-3 hover:bg-slate-50">
                        {body}
                      </Link>
                    ) : (
                      <button type="button" onClick={() => openOne(n)} className="flex w-full gap-3 px-4 py-3 text-left hover:bg-slate-50">
                        {body}
                      </button>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
