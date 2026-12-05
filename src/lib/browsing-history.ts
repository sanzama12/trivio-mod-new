"use client";

import { useEffect, useState } from "react";
import { recordContentView, type ContentView, type ContentViewKind } from "@/domain/browsing";
import { trackingDisabled } from "./track";

const CHANGE_EVENT = "trovio:content-views-changed";

let memoryViews: ContentView[] = [];
let personalizationDisabled = false;

export function browsingPersonalizationEnabled(): boolean {
  return !trackingDisabled() && !personalizationDisabled;
}

export function trackContentView(kind: ContentViewKind, id: string): void {
  if (!browsingPersonalizationEnabled() || typeof window === "undefined") return;
  memoryViews = recordContentView(memoryViews, kind, id);
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

export function useBrowsingHistory() {
  const [views, setViews] = useState<ContentView[]>([]);
  const [enabled, setEnabled] = useState(false);
  const [allowed, setAllowed] = useState(false);

  useEffect(() => {
    const refresh = () => {
      const active = browsingPersonalizationEnabled();
      setAllowed(!trackingDisabled());
      setEnabled(active);
      setViews(active ? memoryViews : []);
    };
    refresh();
    window.addEventListener("trovio:consent-changed", refresh);
    window.addEventListener(CHANGE_EVENT, refresh);
    return () => {
      window.removeEventListener("trovio:consent-changed", refresh);
      window.removeEventListener(CHANGE_EVENT, refresh);
    };
  }, []);

  const setEnabledPreference = (value: boolean) => {
    personalizationDisabled = !value;
    if (!value) memoryViews = [];
    if (typeof window !== "undefined") {
      window.dispatchEvent(new Event(CHANGE_EVENT));
    }
  };

  const clear = () => {
    memoryViews = [];
    setViews([]);
    if (typeof window !== "undefined") {
      window.dispatchEvent(new Event(CHANGE_EVENT));
    }
  };

  return { views, enabled, allowed, setEnabled: setEnabledPreference, clear };
}
