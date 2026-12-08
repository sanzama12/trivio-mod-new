"use client";

import { useRouter } from "next/navigation";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useTransition,
  type ReactNode,
} from "react";
import { DEFAULT_UI_VERSION, normalizeUiVersion, UI_VERSION_COOKIE, type UiVersion } from "./ui-version";

interface UiVersionContextValue {
  uiVersion: UiVersion;
  isCabin: boolean;
  isClassic: boolean;
  isPending: boolean;
  setUiVersion: (next: UiVersion) => void;
  toggleUiVersion: () => void;
}

const UiVersionContext = createContext<UiVersionContextValue | null>(null);
const useIsoLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;

function applyDomAndCookie(version: UiVersion) {
  if (typeof document === "undefined") return;
  document.cookie = `${UI_VERSION_COOKIE}=${version}; path=/; max-age=31536000; SameSite=Lax`;
  document.documentElement.dataset.ui = version;
}

export function UiVersionProvider({
  initialVersion = DEFAULT_UI_VERSION,
  children,
}: {
  initialVersion?: UiVersion;
  children: ReactNode;
}) {
  const router = useRouter();
  const normalizedInitial = normalizeUiVersion(initialVersion);
  const [uiVersion, setUiVersionState] = useState<UiVersion>(normalizedInitial);
  const prevInitialRef = useRef<UiVersion>(normalizedInitial);
  const latestTargetRef = useRef<UiVersion>(normalizedInitial);
  const [isPending, startTransition] = useTransition();

  useEffect(() => {
    if (prevInitialRef.current !== normalizedInitial) {
      prevInitialRef.current = normalizedInitial;
      latestTargetRef.current = normalizedInitial;
      setUiVersionState(normalizedInitial);
    }
  }, [normalizedInitial]);

  useIsoLayoutEffect(() => {
    document.documentElement.dataset.ui = uiVersion;
  }, [uiVersion]);

  // Keep <html data-ui="..."> locked to latestTargetRef even if an older prefetch reconciles html attributes
  useEffect(() => {
    if (typeof document === "undefined") return;
    const html = document.documentElement;
    const observer = new MutationObserver(() => {
      if (html.dataset.ui !== latestTargetRef.current) {
        html.dataset.ui = latestTargetRef.current;
      }
    });
    observer.observe(html, { attributes: true, attributeFilter: ["data-ui"] });
    return () => observer.disconnect();
  }, []);

  const setUiVersion = useCallback(
    (next: UiVersion) => {
      const normalized = normalizeUiVersion(next);
      latestTargetRef.current = normalized;
      applyDomAndCookie(normalized);
      setUiVersionState(normalized);
      startTransition(() => {
        router.refresh();
      });
    },
    [router],
  );

  const toggleUiVersion = useCallback(() => {
    setUiVersion(latestTargetRef.current === "cabin" ? "classic" : "cabin");
  }, [setUiVersion]);

  const value = useMemo<UiVersionContextValue>(
    () => ({
      uiVersion,
      isCabin: uiVersion === "cabin",
      isClassic: uiVersion === "classic",
      isPending,
      setUiVersion,
      toggleUiVersion,
    }),
    [isPending, setUiVersion, toggleUiVersion, uiVersion],
  );

  return <UiVersionContext.Provider value={value}>{children}</UiVersionContext.Provider>;
}

export function useUiVersion(): UiVersionContextValue {
  const ctx = useContext(UiVersionContext);
  if (!ctx) {
    return {
      uiVersion: DEFAULT_UI_VERSION,
      isCabin: true,
      isClassic: false,
      isPending: false,
      setUiVersion: () => undefined,
      toggleUiVersion: () => undefined,
    };
  }
  return ctx;
}
