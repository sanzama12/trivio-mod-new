"use client";

/**
 * Trạng thái phía client đồng bộ trực tiếp với PostgreSQL (/api/account/data & /api/account/profile-hub).
 *
 * - Tuyệt đối KHÔNG lưu dữ liệu JSON vào localStorage hay sessionStorage của trình duyệt.
 * - Các mục đang chọn tạm để so sánh nhanh (compare, schoolCompare, majorCompare) chỉ giữ trong RAM của phiên mở trang.
 * - Mọi dữ liệu cá nhân (trường/ngành yêu thích, so sánh đã lưu, hồ sơ điểm, kết quả trắc nghiệm)
 *   đều đọc/ghi trực tiếp trên PostgreSQL.
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type { RecommendationPreferences, RiasecResult, UserData } from "@/domain/types";
import type { FavoriteEntityRecord, SavedComparisonRecord } from "@/domain/profile-hub";
import { sanitizeRiasecResult } from "@/services/riasec.service";
import { track, trackUsage } from "@/lib/track";
import { useToast } from "@/components/ui/toast";

export const MAX_COMPARE = 4;
export const MAX_SCHOOL_COMPARE = 3;
export const MAX_MAJOR_COMPARE = 3;
const INTENT_COOKIE = "trovio_intent";

const LEGACY_LOCAL_KEYS = [
  "trovio:v1",
  "trovio:chat-history:v1",
  "trovio:content-views:v1",
  "trovio:no-personalization",
  "trovio:consent",
  "trovio_anon",
  "trovio_ev",
  "trovio_usage",
  "trovio_no_stats",
  "trovio:tour-done",
];

/** Người dùng đang đăng nhập (tối thiểu cho client). */
export interface SessionUser {
  id: string;
  name: string;
  email: string;
  avatarUrl: string | null;
}

/** Thao tác khách định làm trước khi được mời đăng nhập — tự thực hiện lại sau khi đăng nhập xong. */
export type PendingIntent =
  | { kind: "favorite-school"; id: string }
  | { kind: "favorite-major"; id: string };

export type SyncStatus = "guest" | "syncing" | "synced" | "error";

/** Bản lưu một bộ so sánh trường đại học (lưu trên PostgreSQL theo tài khoản). */
export interface SavedSchoolComparison {
  recordId?: string;
  key: string;
  ids: string[];
  labels: string[];
  savedAt: string;
}

/** Bản lưu một bộ so sánh ngành học (lưu trên PostgreSQL theo tài khoản). */
export interface SavedMajorComparison {
  recordId?: string;
  key: string;
  ids: string[];
  labels: string[];
  savedAt: string;
}

interface State {
  favoriteSchools: FavoriteEntityRecord[];
  favoriteMajors: FavoriteEntityRecord[];
  compare: string[];
  schoolCompare: string[];
  savedSchoolComparisons: SavedSchoolComparison[];
  majorCompare: string[];
  savedMajorComparisons: SavedMajorComparison[];
  riasec: RiasecResult | null;
  preferences: RecommendationPreferences | null;
  owner: string | null;
}

const initialState: State = {
  favoriteSchools: [],
  favoriteMajors: [],
  compare: [],
  schoolCompare: [],
  savedSchoolComparisons: [],
  majorCompare: [],
  savedMajorComparisons: [],
  riasec: null,
  preferences: null,
  owner: null,
};

interface Store extends Omit<State, "owner"> {
  hydrated: boolean;
  user: SessionUser | null;
  sync: SyncStatus;
  inCompare: (id: string) => boolean;
  toggleCompare: (id: string) => "added" | "removed" | "full";
  replaceCompare: (oldId: string, newId: string) => "replaced" | "duplicate" | "not_found";
  reorderCompare: (fromIndex: number, toIndex: number) => void;
  setCompare: (ids: string[]) => void;
  clearCompare: () => void;
  inSchoolCompare: (id: string) => boolean;
  toggleSchoolCompare: (id: string) => "added" | "removed" | "full";
  replaceSchoolCompare: (oldId: string, newId: string) => "replaced" | "duplicate" | "not_found";
  reorderSchoolCompare: (fromIndex: number, toIndex: number) => void;
  setSchoolCompare: (ids: string[]) => void;
  clearSchoolCompare: () => void;
  saveSchoolComparison: (ids: string[], labels: string[]) => boolean;
  deleteSavedSchoolComparison: (key: string) => void;
  inMajorCompare: (id: string) => boolean;
  toggleMajorCompare: (id: string) => "added" | "removed" | "full";
  replaceMajorCompare: (oldId: string, newId: string) => "replaced" | "duplicate" | "not_found";
  reorderMajorCompare: (fromIndex: number, toIndex: number) => void;
  setMajorCompare: (ids: string[]) => void;
  clearMajorCompare: () => void;
  saveMajorComparison: (ids: string[], labels: string[]) => boolean;
  deleteSavedMajorComparison: (key: string) => void;
  setRiasec: (result: RiasecResult | null) => void;
  setRecommendationPreferences: (preferences: RecommendationPreferences) => void;
  isInterestedMajor: (id: string) => boolean;
  toggleInterestedMajor: (id: string) => boolean;
  isFavoriteSchool: (id: string) => boolean;
  toggleFavoriteSchool: (id: string) => boolean;
  resetAll: () => void;
  setPendingIntent: (intent: PendingIntent | null) => void;
}

const StoreContext = createContext<Store | null>(null);

function purgeLegacyBrowserStorage() {
  if (typeof window === "undefined") return;
  try {
    for (const key of LEGACY_LOCAL_KEYS) {
      window.localStorage.removeItem(key);
    }
    window.sessionStorage.removeItem("trovio:intent");
    window.sessionStorage.removeItem("trovio:nudged");
    window.sessionStorage.removeItem("trovio:auto-logged-out");
  } catch {
    /* ignore restricted storage environments */
  }
}

function writeIntentCookie(intent: PendingIntent | null) {
  if (typeof document === "undefined") return;
  if (!intent) {
    document.cookie = `${INTENT_COOKIE}=; Path=/; Max-Age=0; SameSite=Lax`;
    return;
  }
  const encoded = encodeURIComponent(`${intent.kind}:${intent.id}`);
  document.cookie = `${INTENT_COOKIE}=${encoded}; Path=/; Max-Age=600; SameSite=Lax`;
}

function takeIntentCookie(): PendingIntent | null {
  if (typeof document === "undefined") return null;
  const prefix = `${INTENT_COOKIE}=`;
  let rawValue: string | null = null;
  for (const part of document.cookie.split(";")) {
    const trimmed = part.trim();
    if (trimmed.startsWith(prefix)) {
      rawValue = decodeURIComponent(trimmed.slice(prefix.length));
      break;
    }
  }
  if (!rawValue) return null;
  document.cookie = `${INTENT_COOKIE}=; Path=/; Max-Age=0; SameSite=Lax`;
  const sep = rawValue.indexOf(":");
  if (sep <= 0) return null;
  const kind = rawValue.slice(0, sep);
  const id = rawValue.slice(sep + 1);
  if (!id) return null;
  if (kind === "favorite-school" || kind === "favorite-major") {
    return { kind, id };
  }
  return null;
}

function mapSavedComparisons(records: SavedComparisonRecord[] | undefined) {
  const schools: SavedSchoolComparison[] = [];
  const majors: SavedMajorComparison[] = [];
  for (const rec of records ?? []) {
    const labels = rec.name ? rec.name.split(/\s+vs\s+/i) : rec.itemIds;
    const entry = {
      recordId: rec.id,
      key: rec.itemIds.join("|"),
      ids: rec.itemIds,
      labels,
      savedAt: rec.savedAt,
    };
    if (rec.kind === "school") schools.push(entry);
    else if (rec.kind === "major") majors.push(entry);
  }
  return { schools, majors };
}

const syncedPart = (s: State) => ({
  favoriteSchools: s.favoriteSchools,
  favoriteMajors: s.favoriteMajors,
  riasec: s.riasec,
  preferences: s.preferences,
});

export function TrovioStoreProvider({ children, user }: { children: ReactNode; user: SessionUser | null }) {
  const toast = useToast();
  const [state, setState] = useState<State>(initialState);
  const [hydrated, setHydrated] = useState(false);
  const [sync, setSync] = useState<SyncStatus>(user ? "syncing" : "guest");
  const syncedFor = useRef<string | null>(null);
  const inflight = useRef<string | null>(null);
  const pendingPush = useRef<{ uid: string; body: string } | null>(null);
  const serverVersion = useRef<string | null>(null);
  const acknowledged = useRef<string | null>(null);
  const pushing = useRef(false);
  const conflict = useRef(false);
  const syncOwner = useRef<string | null>(null);
  syncOwner.current = user?.id ?? null;

  const refreshServerVersion = useCallback(async (uid: string) => {
    const r = await fetch("/api/account/data", { cache: "no-store" }).catch(() => null);
    if (!r?.ok) return;
    const json = (await r.json().catch(() => null)) as { data?: UserData } | null;
    if (json?.data && syncOwner.current === uid) {
      serverVersion.current = json.data.updatedAt;
      const mapped = mapSavedComparisons(json.data.savedComparisons);
      setState((prev) => ({
        ...prev,
        savedSchoolComparisons: mapped.schools,
        savedMajorComparisons: mapped.majors,
      }));
    }
  }, []);

  const pushPending = useCallback(async (keepalive = false) => {
    const pending = pendingPush.current;
    if (!pending || pushing.current || conflict.current || !serverVersion.current || syncOwner.current !== pending.uid) return;
    pushing.current = true;
    setSync("syncing");
    try {
      const response = await fetch("/api/account/data", {
        method: "PUT",
        keepalive,
        headers: { "Content-Type": "application/json", "If-Unmodified-Since": serverVersion.current },
        body: pending.body,
      });
      if (syncOwner.current !== pending.uid) return;
      if (response.status === 401) {
        window.dispatchEvent(new Event("trovio:session-expired"));
        return;
      }
      if (response.status === 409 || response.status === 428) {
        await refreshServerVersion(pending.uid);
        conflict.current = false;
        return;
      }
      if (!response.ok) throw new Error("Synchronization failed");
      const result = (await response.json()) as { data: UserData };
      if (syncOwner.current !== pending.uid) return;
      serverVersion.current = result.data.updatedAt;
      acknowledged.current = pending.body;
      if (pendingPush.current === pending) pendingPush.current = null;
      setSync(pendingPush.current ? "syncing" : "synced");
    } catch {
      if (syncOwner.current === pending.uid) setSync("error");
    } finally {
      pushing.current = false;
    }
  }, [refreshServerVersion]);

  useEffect(() => {
    purgeLegacyBrowserStorage();
    setHydrated(true);
    track("visit");
  }, []);

  const update = useCallback((fn: (s: State) => State) => setState((s) => fn(s)), []);

  const applyIntent = useCallback(
    (intent: PendingIntent | null) => {
      if (!intent) return;
      const now = new Date().toISOString();
      if (intent.kind === "favorite-school") {
        update((s) =>
          s.favoriteSchools.some((f) => f.id === intent.id)
            ? s
            : { ...s, favoriteSchools: [{ id: intent.id, savedAt: now }, ...s.favoriteSchools].slice(0, 100) },
        );
        toast("Đã lưu trường vào danh sách yêu thích", "success");
        trackUsage("school_save", intent.id);
      } else if (intent.kind === "favorite-major") {
        update((s) =>
          s.favoriteMajors.some((f) => f.id === intent.id)
            ? s
            : { ...s, favoriteMajors: [{ id: intent.id, savedAt: now }, ...s.favoriteMajors].slice(0, 100) },
        );
        toast("Đã lưu ngành vào danh sách quan tâm", "success");
        trackUsage("major_save", intent.id);
      }
    },
    [toast, update],
  );

  // Đăng nhập → tải thẳng từ PostgreSQL (/api/account/data). Đăng xuất → xoá dữ liệu phiên khỏi RAM.
  const uid = user?.id ?? null;
  useEffect(() => {
    if (!hydrated) return;
    if (!uid) {
      syncedFor.current = null;
      pendingPush.current = null;
      serverVersion.current = null;
      acknowledged.current = null;
      conflict.current = false;
      inflight.current = null;
      setSync("guest");
      setState((s) => ({
        ...initialState,
        compare: s.compare,
        schoolCompare: s.schoolCompare,
        majorCompare: s.majorCompare,
      }));
      return;
    }
    if (syncedFor.current === uid || inflight.current === uid) return;
    inflight.current = uid;
    setSync("syncing");

    fetch("/api/account/data", { cache: "no-store" })
      .then((r) => {
        if (r.status === 401) {
          window.dispatchEvent(new Event("trovio:session-expired"));
        }
        return r.ok ? r.json() : Promise.reject(new Error(String(r.status)));
      })
      .then(({ data }: { data: UserData }) => {
        if (inflight.current !== uid) return;
        inflight.current = null;
        syncedFor.current = uid;
        serverVersion.current = data.updatedAt;
        acknowledged.current = JSON.stringify({
          favoriteSchools: data.favoriteSchools ?? [],
          favoriteMajors: data.favoriteMajors ?? [],
          riasec: sanitizeRiasecResult(data.riasec),
          preferences: data.preferences ?? null,
        });
        conflict.current = false;
        const mappedComparisons = mapSavedComparisons(data.savedComparisons);
        setState((s) => ({
          ...initialState,
          compare: s.compare,
          schoolCompare: s.schoolCompare,
          savedSchoolComparisons: mappedComparisons.schools,
          majorCompare: s.majorCompare,
          savedMajorComparisons: mappedComparisons.majors,
          favoriteSchools: data.favoriteSchools ?? [],
          favoriteMajors: data.favoriteMajors ?? [],
          riasec: sanitizeRiasecResult(data.riasec),
          preferences: data.preferences ?? null,
          owner: uid,
        }));
        setSync("synced");
        applyIntent(takeIntentCookie());
      })
      .catch(() => {
        if (inflight.current !== uid) return;
        inflight.current = null;
        setSync("error");
      });
  }, [hydrated, uid, applyIntent]);

  // Đẩy thay đổi trực tiếp lên PostgreSQL (debounce 250ms); flush ngay khi rời trang.
  useEffect(() => {
    if (!uid || syncedFor.current !== uid || state.owner !== uid) return;
    const body = JSON.stringify(syncedPart(state));
    if (body === acknowledged.current) return;
    pendingPush.current = { uid, body };
    setSync(conflict.current ? "error" : "syncing");
    const timer = setTimeout(() => void pushPending(), 250);
    return () => clearTimeout(timer);
  }, [
    uid,
    state.favoriteSchools,
    state.favoriteMajors,
    state.riasec,
    state.preferences,
    state.owner,
    pushPending,
  ]);

  useEffect(() => {
    const retry = () => void pushPending();
    const flush = () => void pushPending(true);
    const timer = setInterval(retry, 5000);
    window.addEventListener("online", retry);
    window.addEventListener("pagehide", flush);
    return () => {
      clearInterval(timer);
      window.removeEventListener("online", retry);
      window.removeEventListener("pagehide", flush);
    };
  }, [pushPending]);

  const store = useMemo<Store>(
    () => ({
      favoriteSchools: state.favoriteSchools,
      favoriteMajors: state.favoriteMajors,
      compare: state.compare,
      schoolCompare: state.schoolCompare,
      savedSchoolComparisons: state.savedSchoolComparisons,
      majorCompare: state.majorCompare,
      savedMajorComparisons: state.savedMajorComparisons,
      riasec: state.riasec,
      preferences: state.preferences,
      hydrated,
      user,
      sync,
      inCompare: (id) => state.compare.includes(id),
      toggleCompare: (id) => {
        if (state.compare.includes(id)) {
          update((s) => ({ ...s, compare: s.compare.filter((x) => x !== id) }));
          return "removed";
        }
        if (state.compare.length >= MAX_COMPARE) return "full";
        update((s) => ({ ...s, compare: [...s.compare, id] }));
        return "added";
      },
      replaceCompare: (oldId, newId) => {
        if (!state.compare.includes(oldId)) return "not_found";
        if (oldId !== newId && state.compare.includes(newId)) return "duplicate";
        update((s) => ({
          ...s,
          compare: s.compare.map((id) => (id === oldId ? newId : id)),
        }));
        return "replaced";
      },
      reorderCompare: (fromIndex, toIndex) => {
        update((s) => {
          if (
            fromIndex < 0 ||
            toIndex < 0 ||
            fromIndex >= s.compare.length ||
            toIndex >= s.compare.length ||
            fromIndex === toIndex
          ) {
            return s;
          }
          const next = [...s.compare];
          const [moved] = next.splice(fromIndex, 1);
          next.splice(toIndex, 0, moved);
          return { ...s, compare: next };
        });
      },
      setCompare: (ids) => {
        const clean = [...new Set(ids.map((s) => s.trim()).filter(Boolean))].slice(0, MAX_COMPARE);
        update((s) => ({ ...s, compare: clean }));
      },
      clearCompare: () => update((s) => ({ ...s, compare: [] })),
      inSchoolCompare: (id) => state.schoolCompare.includes(id),
      toggleSchoolCompare: (id) => {
        if (state.schoolCompare.includes(id)) {
          update((s) => ({ ...s, schoolCompare: s.schoolCompare.filter((x) => x !== id) }));
          return "removed";
        }
        if (state.schoolCompare.length >= MAX_SCHOOL_COMPARE) return "full";
        update((s) => ({
          ...s,
          schoolCompare: s.schoolCompare.includes(id) ? s.schoolCompare : [...s.schoolCompare, id].slice(0, MAX_SCHOOL_COMPARE),
        }));
        return "added";
      },
      replaceSchoolCompare: (oldId, newId) => {
        if (!state.schoolCompare.includes(oldId)) return "not_found";
        if (oldId !== newId && state.schoolCompare.includes(newId)) return "duplicate";
        update((s) => ({
          ...s,
          schoolCompare: s.schoolCompare.map((id) => (id === oldId ? newId : id)),
        }));
        return "replaced";
      },
      reorderSchoolCompare: (fromIndex, toIndex) => {
        update((s) => {
          if (
            fromIndex < 0 ||
            toIndex < 0 ||
            fromIndex >= s.schoolCompare.length ||
            toIndex >= s.schoolCompare.length ||
            fromIndex === toIndex
          ) {
            return s;
          }
          const next = [...s.schoolCompare];
          const [moved] = next.splice(fromIndex, 1);
          next.splice(toIndex, 0, moved);
          return { ...s, schoolCompare: next };
        });
      },
      setSchoolCompare: (ids) => {
        const clean = [...new Set(ids.filter((x) => typeof x === "string" && x.trim().length > 0))].slice(0, MAX_SCHOOL_COMPARE);
        update((s) => ({ ...s, schoolCompare: clean }));
      },
      clearSchoolCompare: () => update((s) => ({ ...s, schoolCompare: [] })),
      saveSchoolComparison: (ids, labels) => {
        if (!user) return false;
        const clean = [...new Set(ids.filter(Boolean))].slice(0, MAX_SCHOOL_COMPARE);
        if (clean.length < 2) return false;
        const key = clean.join("|");
        const entry: SavedSchoolComparison = {
          key,
          ids: clean,
          labels: labels.slice(0, MAX_SCHOOL_COMPARE),
          savedAt: new Date().toISOString(),
        };
        update((s) => ({
          ...s,
          savedSchoolComparisons: [entry, ...s.savedSchoolComparisons.filter((x) => x.key !== key)].slice(0, 12),
        }));
        void fetch("/api/account/profile-hub", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "save-comparison",
            kind: "school",
            name: entry.labels.join(" vs ").slice(0, 120) || "So sánh trường",
            itemIds: clean,
          }),
        })
          .then(() => refreshServerVersion(user.id))
          .catch(() => undefined);
        return true;
      },
      deleteSavedSchoolComparison: (key) => {
        const target = state.savedSchoolComparisons.find((x) => x.key === key);
        update((s) => ({
          ...s,
          savedSchoolComparisons: s.savedSchoolComparisons.filter((x) => x.key !== key),
        }));
        if (user && target?.recordId) {
          void fetch("/api/account/profile-hub", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ action: "delete-comparison", id: target.recordId }),
          })
            .then(() => refreshServerVersion(user.id))
            .catch(() => undefined);
        }
      },
      inMajorCompare: (id) => state.majorCompare.includes(id),
      toggleMajorCompare: (id) => {
        if (state.majorCompare.includes(id)) {
          update((s) => ({ ...s, majorCompare: s.majorCompare.filter((x) => x !== id) }));
          return "removed";
        }
        if (state.majorCompare.length >= MAX_MAJOR_COMPARE) return "full";
        update((s) => ({
          ...s,
          majorCompare: s.majorCompare.includes(id) ? s.majorCompare : [...s.majorCompare, id].slice(0, MAX_MAJOR_COMPARE),
        }));
        return "added";
      },
      replaceMajorCompare: (oldId, newId) => {
        if (!state.majorCompare.includes(oldId)) return "not_found";
        if (oldId !== newId && state.majorCompare.includes(newId)) return "duplicate";
        update((s) => ({
          ...s,
          majorCompare: s.majorCompare.map((id) => (id === oldId ? newId : id)),
        }));
        return "replaced";
      },
      reorderMajorCompare: (fromIndex, toIndex) => {
        update((s) => {
          if (
            fromIndex < 0 ||
            toIndex < 0 ||
            fromIndex >= s.majorCompare.length ||
            toIndex >= s.majorCompare.length ||
            fromIndex === toIndex
          ) {
            return s;
          }
          const next = [...s.majorCompare];
          const [moved] = next.splice(fromIndex, 1);
          next.splice(toIndex, 0, moved);
          return { ...s, majorCompare: next };
        });
      },
      setMajorCompare: (ids) => {
        const clean = [...new Set(ids.filter((x) => typeof x === "string" && x.trim().length > 0))].slice(0, MAX_MAJOR_COMPARE);
        update((s) => ({ ...s, majorCompare: clean }));
      },
      clearMajorCompare: () => update((s) => ({ ...s, majorCompare: [] })),
      saveMajorComparison: (ids, labels) => {
        if (!user) return false;
        const clean = [...new Set(ids.filter(Boolean))].slice(0, MAX_MAJOR_COMPARE);
        if (clean.length < 2) return false;
        const key = clean.join("|");
        const entry: SavedMajorComparison = {
          key,
          ids: clean,
          labels: labels.slice(0, MAX_MAJOR_COMPARE),
          savedAt: new Date().toISOString(),
        };
        update((s) => ({
          ...s,
          savedMajorComparisons: [entry, ...s.savedMajorComparisons.filter((x) => x.key !== key)].slice(0, 12),
        }));
        void fetch("/api/account/profile-hub", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "save-comparison",
            kind: "major",
            name: entry.labels.join(" vs ").slice(0, 120) || "So sánh ngành",
            itemIds: clean,
          }),
        })
          .then(() => refreshServerVersion(user.id))
          .catch(() => undefined);
        return true;
      },
      deleteSavedMajorComparison: (key) => {
        const target = state.savedMajorComparisons.find((x) => x.key === key);
        update((s) => ({
          ...s,
          savedMajorComparisons: s.savedMajorComparisons.filter((x) => x.key !== key),
        }));
        if (user && target?.recordId) {
          void fetch("/api/account/profile-hub", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ action: "delete-comparison", id: target.recordId }),
          })
            .then(() => refreshServerVersion(user.id))
            .catch(() => undefined);
        }
      },
      setRiasec: (result) => update((s) => ({ ...s, riasec: sanitizeRiasecResult(result) })),
      setRecommendationPreferences: (preferences) => update((s) => ({ ...s, preferences })),
      isFavoriteSchool: (id) => state.favoriteSchools.some((f) => f.id === id),
      toggleFavoriteSchool: (id) => {
        const exists = state.favoriteSchools.some((f) => f.id === id);
        const added = !exists;
        if (added) trackUsage("school_save", id);
        const now = new Date().toISOString();
        update((s) => ({
          ...s,
          favoriteSchools: added
            ? [{ id, savedAt: now }, ...s.favoriteSchools.filter((f) => f.id !== id)].slice(0, 100)
            : s.favoriteSchools.filter((f) => f.id !== id),
        }));
        return added;
      },
      isInterestedMajor: (id) =>
        state.favoriteMajors.some((f) => f.id === id) || (state.preferences?.interestMajorIds.includes(id) ?? false),
      toggleInterestedMajor: (id) => {
        const exists = state.favoriteMajors.some((f) => f.id === id) || (state.preferences?.interestMajorIds.includes(id) ?? false);
        const added = !exists;
        if (added) trackUsage("major_save", id);
        const now = new Date().toISOString();
        update((s) => {
          const current = s.preferences?.interestMajorIds ?? [];
          const nextMajors = added
            ? [{ id, savedAt: now }, ...s.favoriteMajors.filter((f) => f.id !== id)].slice(0, 100)
            : s.favoriteMajors.filter((f) => f.id !== id);
          return {
            ...s,
            favoriteMajors: nextMajors,
            preferences: {
              ...s.preferences,
              groupIds: s.preferences?.groupIds ?? [],
              strongSubjectIds: s.preferences?.strongSubjectIds ?? [],
              useSavedBehavior: s.preferences?.useSavedBehavior ?? false,
              ...(s.preferences?.interestIds?.length ? { interestIds: s.preferences.interestIds } : {}),
              interestMajorIds: added
                ? [id, ...current.filter((item) => item !== id)].slice(0, 20)
                : current.filter((item) => item !== id),
              updatedAt: now,
            },
          };
        });
        return added;
      },
      resetAll: () => update(() => initialState),
      setPendingIntent: (intent) => writeIntentCookie(intent),
    }),
    [state, hydrated, user, sync, update, refreshServerVersion],
  );

  return <StoreContext.Provider value={store}>{children}</StoreContext.Provider>;
}

export function useTrovio(): Store {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error("useTrovio phải nằm trong <TrovioStoreProvider>");
  return ctx;
}
