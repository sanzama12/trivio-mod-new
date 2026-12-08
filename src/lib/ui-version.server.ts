import "server-only";
import { cookies } from "next/headers";
import { DEFAULT_UI_VERSION, normalizeUiVersion, UI_VERSION_COOKIE, type UiVersion } from "./ui-version";

export async function getUiVersion(): Promise<UiVersion> {
  try {
    const store = await cookies();
    return normalizeUiVersion(store.get(UI_VERSION_COOKIE)?.value);
  } catch {
    return DEFAULT_UI_VERSION;
  }
}
