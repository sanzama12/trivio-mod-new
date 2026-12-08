export const UI_VERSION_COOKIE = "trovio_ui_ver";

export type UiVersion = "cabin" | "classic";

export const DEFAULT_UI_VERSION: UiVersion = "cabin";

export function normalizeUiVersion(raw: string | undefined | null): UiVersion {
  return raw === "classic" ? "classic" : "cabin";
}
