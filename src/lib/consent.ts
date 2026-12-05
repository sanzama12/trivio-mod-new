/** Đồng ý thống kê ẩn danh (lưu bằng cookie 1 ký tự, không lưu JSON vào localStorage). */
export const CONSENT_COOKIE = "trovio_consent";
export const CONSENT_KEY = CONSENT_COOKIE;

function getCookieValue(name: string): string | null {
  if (typeof document === "undefined") return null;
  const prefix = `${name}=`;
  for (const part of document.cookie.split(";")) {
    const trimmed = part.trim();
    if (trimmed.startsWith(prefix)) {
      return decodeURIComponent(trimmed.slice(prefix.length));
    }
  }
  return null;
}

export function readConsent(): boolean | null {
  const raw = getCookieValue(CONSENT_COOKIE);
  if (raw === "1") return true;
  if (raw === "0") return false;
  return null;
}

export function writeConsent(analytics: boolean) {
  if (typeof document === "undefined") return;
  const val = analytics ? "1" : "0";
  document.cookie = `${CONSENT_COOKIE}=${val}; Path=/; Max-Age=31536000; SameSite=Lax`;
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event("trovio:consent-changed"));
  }
}

export const hasAnalyticsConsent = () => readConsent() === true;
