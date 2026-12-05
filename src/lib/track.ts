/**
 * Đo phễu hành vi ẩn danh gửi thẳng lên PostgreSQL (/api/events).
 * Hoàn toàn không lưu JSON hay lịch sử vào localStorage của trình duyệt.
 */
import type { FunnelEvent, UsageKind } from "@/domain/types";
import { readConsent, writeConsent } from "./consent";

export const OPT_OUT_KEY = "trovio_no_stats";

let sessionAnonId: string | null = null;
const sentFunnelEvents = new Set<string>();
const sentUsageEvents = new Set<string>();
let sessionSearchCount = 0;

function getSessionAnonId(): string {
  if (sessionAnonId) return sessionAnonId;
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    sessionAnonId = crypto.randomUUID();
    return sessionAnonId;
  }
  const b = new Uint8Array(16);
  crypto.getRandomValues(b);
  sessionAnonId = Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("");
  return sessionAnonId;
}

/** Trình duyệt yêu cầu không theo dõi, hoặc người dùng chưa bật/đã tắt thống kê. */
export function trackingDisabled(): boolean {
  if (typeof navigator === "undefined") return true;
  const nav = navigator as Navigator & { globalPrivacyControl?: boolean };
  if (nav.doNotTrack === "1" || nav.globalPrivacyControl === true) return true;
  return readConsent() !== true;
}

/** Bật/tắt thống kê ẩn danh. */
export function setTrackingOptOut(off: boolean) {
  writeConsent(!off);
  if (off) {
    sessionAnonId = null;
    sentFunnelEvents.clear();
    sentUsageEvents.clear();
    sessionSearchCount = 0;
  }
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event("trovio:consent-changed"));
  }
}

export function track(event: FunnelEvent): void {
  if (typeof window === "undefined" || trackingDisabled()) return;
  if (sentFunnelEvents.has(event)) return;
  sentFunnelEvents.add(event);
  const anon = getSessionAnonId();
  void fetch("/api/events", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ event, anon }),
    keepalive: true,
  }).catch(() => null);
}

export function trackUsage(kind: UsageKind, id = ""): void {
  if (typeof window === "undefined" || trackingDisabled()) return;
  if (kind === "search") {
    if (sessionSearchCount >= 30) return;
    sessionSearchCount += 1;
  } else {
    const mark = `${kind}:${id}`;
    if (sentUsageEvents.has(mark)) return;
    sentUsageEvents.add(mark);
  }
  const anon = getSessionAnonId();
  void fetch("/api/events", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ usage: kind, id, anon }),
    keepalive: true,
  }).catch(() => null);
}
