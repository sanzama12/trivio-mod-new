"use client";

/**
 * Trạng thái phía client (đã lưu, nguyện vọng, so sánh, hồ sơ điểm, kết quả trắc nghiệm).
 *
 * - Khách: lưu trong localStorage của trình duyệt.
 * - Đã đăng nhập: sau khi đăng nhập, dữ liệu trên máy được GỘP vào tài khoản (/api/account/data/merge),
 *   mọi thay đổi sau đó tự đồng bộ lên server (debounce) → dùng được trên nhiều thiết bị.
 * - Đăng xuất / hết phiên: xoá bản sao dữ liệu tài khoản khỏi trình duyệt (giữ danh sách so sánh).
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type { Goal, RecommendationPreferences, RiasecResult, StoredProfile, UserData, WishlistItem } from "@/domain/types";
import type { FavoriteEntityRecord } from "@/domain/profile-hub";
import { sanitizeRiasecResult } from "@/services/riasec.service";
import { track, trackUsage } from "@/lib/track";
import { useToast } from "@/components/ui/toast";

export type { Goal, StoredProfile, WishlistItem } from "@/domain/types";

export const MAX_COMPARE = 4;
export const MAX_SCHOOL_COMPARE = 3;
export const MAX_MAJOR_COMPARE = 3;
const STORAGE_KEY = "trovio:v1";
const INTENT_KEY = "trovio:intent";

/** Người dùng đang đăng nhập (tối thiểu cho client). */
export interface SessionUser {
  id: string;
  name: string;
  email: string;
  avatarUrl: string | null;
}

/** Thao tác khách định làm trước khi được mời đăng nhập — tự thực hiện lại sau khi đăng nhập xong. */
export type PendingIntent = { kind: "wishlist"; id: string } | { kind: "save"; id: string };

export type SyncStatus = "guest" | "syncing" | "synced" | "error";

/** Bản lưu nhanh một bộ so sánh trường đại học (lưu cục bộ không cần đăng nhập). */
export interface SavedSchoolComparison {
  key: string;
  ids: string[];
  labels: string[];
  savedAt: string;
}

/** Bản lưu nhanh một bộ so sánh ngành học (độc lập với so sánh trường, không cần đăng nhập). */
export interface SavedMajorComparison {
  key: string;
  ids: string[];
  labels: string[];
  savedAt: string;
}

interface State {
  saved: string[];
  wishlist: WishlistItem[];
  favoriteSchools: FavoriteEntityRecord[];
  favoriteMajors: FavoriteEntityRecord[];
  compare: string[];
  schoolCompare: string[];
  savedSchoolComparisons: SavedSchoolComparison[];
  majorCompare: string[];
  savedMajorComparisons: SavedMajorComparison[];
  profile: StoredProfile | null;
  riasec: RiasecResult | null;
  /** Mục tiêu đặt qua hội thoại. */
  goal: Goal | null;
  preferences: RecommendationPreferences | null;
  /** id tài khoản sở hữu dữ liệu đang lưu trên máy (null = dữ liệu của khách). */
  owner: string | null;
}

const initialState: State = {
  saved: [],
  wishlist: [],
  favoriteSchools: [],
  favoriteMajors: [],
  compare: [],
  schoolCompare: [],
  savedSchoolComparisons: [],
  majorCompare: [],
  savedMajorComparisons: [],
  profile: null,
  riasec: null,
  goal: null,
  preferences: null,
  owner: null,
};

interface Store extends Omit<State, "owner"> {
  hydrated: boolean;
  user: SessionUser | null;
  sync: SyncStatus;
  isSaved: (id: string) => boolean;
  toggleSaved: (id: string) => boolean;
  inWishlist: (id: string) => boolean;
  addWishlist: (id: string) => void;
  removeWishlist: (id: string) => void;
  moveWishlist: (id: string, dir: -1 | 1) => void;
  /** Đặt lại thứ tự nguyện vọng theo danh sách id (id thiếu giữ nguyên ở cuối). */
  reorderWishlist: (ids: string[]) => void;
  setWishlistNote: (id: string, note: string) => void;
  inCompare: (id: string) => boolean;
  toggleCompare: (id: string) => "added" | "removed" | "full";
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
  setProfile: (profile: StoredProfile | null) => void;
  setRiasec: (result: RiasecResult | null) => void;
  setGoal: (goal: Goal | null) => void;
  setRecommendationPreferences: (preferences: RecommendationPreferences) => void;
  isInterestedMajor: (id: string) => boolean;
  toggleInterestedMajor: (id: string) => boolean;
  isFavoriteSchool: (id: string) => boolean;
  toggleFavoriteSchool: (id: string) => boolean;
  resetAll: () => void;
  setPendingIntent: (intent: PendingIntent | null) => void;
}

const StoreContext = createContext<Store | null>(null);

function save(state: State) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    /* storage không khả dụng: giữ trong bộ nhớ */
  }
}

function load(): State {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return initialState;
    const parsed = JSON.parse(raw) as Partial<State>;
    const s = { ...initialState, ...parsed };
    // Bảo vệ khi dữ liệu cũ/hỏng trong localStorage.
    return {
      ...initialState,
      profile: s.profile ?? null,
      riasec: sanitizeRiasecResult(s.riasec),
      owner: s.owner ?? null,
      saved: Array.isArray(s.saved) ? s.saved : [],
      wishlist: Array.isArray(s.wishlist) ? s.wishlist : [],
      favoriteSchools: Array.isArray(s.favoriteSchools)
        ? s.favoriteSchools.filter(
            (x): x is FavoriteEntityRecord => !!x && typeof x === "object" && typeof x.id === "string" && typeof x.savedAt === "string",
          )
        : [],
      favoriteMajors: Array.isArray(s.favoriteMajors)
        ? s.favoriteMajors.filter(
            (x): x is FavoriteEntityRecord => !!x && typeof x === "object" && typeof x.id === "string" && typeof x.savedAt === "string",
          )
        : [],
      compare: Array.isArray(s.compare) ? s.compare : [],
      schoolCompare: Array.isArray(s.schoolCompare)
        ? [...new Set(s.schoolCompare.filter((x): x is string => typeof x === "string" && x.length > 0))].slice(0, MAX_SCHOOL_COMPARE)
        : [],
      savedSchoolComparisons: Array.isArray(s.savedSchoolComparisons)
        ? s.savedSchoolComparisons.filter(
            (item): item is SavedSchoolComparison =>
              !!item &&
              typeof item === "object" &&
              typeof item.key === "string" &&
              Array.isArray(item.ids) &&
              item.ids.length >= 2,
          ).slice(0, 12)
        : [],
      majorCompare: Array.isArray(s.majorCompare)
        ? [...new Set(s.majorCompare.filter((x): x is string => typeof x === "string" && x.length > 0))].slice(0, MAX_MAJOR_COMPARE)
        : [],
      savedMajorComparisons: Array.isArray(s.savedMajorComparisons)
        ? s.savedMajorComparisons
            .filter(
              (item): item is SavedMajorComparison =>
                !!item &&
                typeof item === "object" &&
                typeof item.key === "string" &&
                Array.isArray(item.ids) &&
                item.ids.length >= 2,
            )
            .slice(0, 12)
        : [],
      goal: s.goal && typeof s.goal === "object" ? s.goal : null,
      preferences: s.preferences && typeof s.preferences === "object" ? s.preferences : null,
    };
  } catch {
    return initialState;
  }
}

const syncedPart = (s: State) => ({
  saved: s.saved,
  wishlist: s.wishlist,
  favoriteSchools: s.favoriteSchools,
  favoriteMajors: s.favoriteMajors,
  profile: s.profile,
  riasec: s.riasec,
  goal: s.goal,
  preferences: s.preferences,
});
const hasGuestData = (s: State) =>
  s.saved.length > 0 ||
  s.wishlist.length > 0 ||
  s.favoriteSchools.length > 0 ||
  s.favoriteMajors.length > 0 ||
  !!s.profile ||
  !!s.riasec ||
  !!s.goal ||
  !!s.preferences;

function takeIntent(): PendingIntent | null {
  try {
    const raw = window.sessionStorage.getItem(INTENT_KEY);
    window.sessionStorage.removeItem(INTENT_KEY);
    return raw ? (JSON.parse(raw) as PendingIntent) : null;
  } catch {
    return null;
  }
}

export function TrovioStoreProvider({ children, user }: { children: ReactNode; user: SessionUser | null }) {
  const toast = useToast();
  const [state, setState] = useState<State>(initialState);
  const [hydrated, setHydrated] = useState(false);
  const [sync, setSync] = useState<SyncStatus>(user ? "syncing" : "guest");
  const hydratedRef = useRef(false);
  const syncedFor = useRef<string | null>(null);
  const inflight = useRef<string | null>(null);
  const pendingPush = useRef<{ uid: string; body: string } | null>(null);
  const serverVersion = useRef<string | null>(null);
  const acknowledged = useRef<string | null>(null);
  const pushing = useRef(false);
  const conflict = useRef(false);
  const syncOwner = useRef<string | null>(null);
  syncOwner.current = user?.id ?? null;

  const pushPending = useCallback(async (keepalive = false) => {
    const pending = pendingPush.current;
    if (!pending || pushing.current || conflict.current || !serverVersion.current || syncOwner.current !== pending.uid) return;
    pushing.current = true;
    setSync("syncing");
    try {
      const response = await fetch("/api/account/data", {
        method: "PUT", keepalive,
        headers: { "Content-Type": "application/json", "If-Unmodified-Since": serverVersion.current },
        body: pending.body,
      });
      if (syncOwner.current !== pending.uid) return;
      if (response.status === 401) {
        window.dispatchEvent(new Event("trovio:session-expired"));
        return;
      }
      if (response.status === 409 || response.status === 428) {
        conflict.current = true;
        toast("Dữ liệu đã thay đổi trên thiết bị khác. Thay đổi trên máy vẫn được giữ; tải lại trang để đồng bộ.", "error");
        setSync("error");
        return;
      }
      if (!response.ok) throw new Error("Synchronization failed");
      const result = await response.json() as { data: UserData };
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
  }, [toast]);

  useEffect(() => {
    setState(load());
    hydratedRef.current = true;
    setHydrated(true);
    track("visit");
  }, []);

  // Ghi đồng bộ ngay khi cập nhật để không mất dữ liệu nếu trang điều hướng/tải lại ngay sau đó.
  const update = useCallback(
    (fn: (s: State) => State) =>
      setState((s) => {
        // Nếu người dùng thao tác trước khi kịp đọc storage, gộp với dữ liệu đã lưu để không ghi đè.
        const next = fn(hydratedRef.current ? s : load());
        save(next);
        return next;
      }),
    [],
  );

  const applyIntent = useCallback(
    (intent: PendingIntent | null) => {
      if (!intent) return;
      if (intent.kind === "wishlist") {
        update((s) =>
          s.wishlist.some((w) => w.id === intent.id)
            ? s
            : { ...s, wishlist: [...s.wishlist, { id: intent.id, note: "" }], saved: s.saved.includes(intent.id) ? s.saved : [intent.id, ...s.saved] },
        );
        toast("Đã thêm vào nguyện vọng dự kiến", "success");
        track("wishlist_added");
        trackUsage("wishlist_add", intent.id);
      } else if (intent.kind === "save") {
        update((s) => (s.saved.includes(intent.id) ? s : { ...s, saved: [intent.id, ...s.saved] }));
        toast("Đã lưu chương trình vào tài khoản", "success");
        track("program_saved");
        trackUsage("program_save", intent.id);
      }
    },
    [toast, update],
  );

  // Đăng nhập → gộp dữ liệu khách vào tài khoản. Đăng xuất/hết phiên → xoá bản sao dữ liệu tài khoản.
  const uid = user?.id ?? null;
  useEffect(() => {
    if (!hydrated) return;
    const local = load();
    if (!uid) {
      syncedFor.current = null;
      pendingPush.current = null;
      serverVersion.current = null;
      acknowledged.current = null;
      conflict.current = false;
      inflight.current = null;
      setSync("guest");
      if (local.owner) update((s) => ({ ...s, saved: [], wishlist: [], profile: null, riasec: null, goal: null, preferences: null, owner: null }));
      return;
    }
    if (syncedFor.current === uid || inflight.current === uid) return;
    inflight.current = uid;
    setSync("syncing");
    // Dữ liệu của tài khoản khác còn sót trên máy thì không gộp.
    const mine = local.owner === null || local.owner === uid;
    const wasGuest = local.owner === null && hasGuestData(local);
    fetch("/api/account/data/merge", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(mine ? syncedPart(local) : {}),
    })
      .then((r) => {
        if (r.status === 401) {
          window.dispatchEvent(new Event("trovio:session-expired"));
        }
        return r.ok ? r.json() : Promise.reject(new Error(String(r.status)));
      })
      .then(({ data, added }: { data: UserData; added: number }) => {
        if (inflight.current !== uid) return; // đã đăng xuất/đổi tài khoản trong lúc chờ
        inflight.current = null;
        syncedFor.current = uid;
        serverVersion.current = data.updatedAt;
        acknowledged.current = JSON.stringify({
          saved: data.saved,
          wishlist: data.wishlist,
          favoriteSchools: data.favoriteSchools ?? [],
          favoriteMajors: data.favoriteMajors ?? [],
          profile: data.profile,
          riasec: sanitizeRiasecResult(data.riasec),
          goal: data.goal ?? null,
          preferences: data.preferences ?? null,
        });
        conflict.current = false;
        update((s) => ({
          ...initialState,
          compare: s.compare,
          schoolCompare: s.schoolCompare,
          savedSchoolComparisons: s.savedSchoolComparisons,
          majorCompare: s.majorCompare,
          savedMajorComparisons: s.savedMajorComparisons,
          saved: data.saved,
          wishlist: data.wishlist,
          favoriteSchools: data.favoriteSchools ?? [],
          favoriteMajors: data.favoriteMajors ?? [],
          profile: data.profile,
          riasec: sanitizeRiasecResult(data.riasec),
          goal: data.goal ?? null,
          preferences: data.preferences ?? null,
          owner: uid,
        }));
        setSync("synced");
        if (wasGuest && added > 0) toast(`Đã đồng bộ ${added} mục từ máy này vào tài khoản`, "success");
        applyIntent(takeIntent());
      })
      .catch(() => {
        if (inflight.current !== uid) return;
        inflight.current = null;
        setSync("error");
      });
  }, [hydrated, uid, update, toast, applyIntent]);

  // Đẩy thay đổi lên server (debounce 600ms); flush khi rời trang.
  // Serialize writes; keep the latest snapshot until the server acknowledges it.
  useEffect(() => {
    if (!uid || syncedFor.current !== uid || state.owner !== uid) return;
    const body = JSON.stringify(syncedPart(state));
    if (body === acknowledged.current) return;
    pendingPush.current = { uid, body };
    setSync(conflict.current ? "error" : "syncing");
    const timer = setTimeout(() => void pushPending(), 600);
    return () => clearTimeout(timer);
  }, [uid, state.saved, state.wishlist, state.favoriteSchools, state.favoriteMajors, state.profile, state.riasec, state.goal, state.preferences, state.owner, pushPending]);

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
      saved: state.saved,
      wishlist: state.wishlist,
      favoriteSchools: state.favoriteSchools,
      favoriteMajors: state.favoriteMajors,
      compare: state.compare,
      schoolCompare: state.schoolCompare,
      savedSchoolComparisons: state.savedSchoolComparisons,
      majorCompare: state.majorCompare,
      savedMajorComparisons: state.savedMajorComparisons,
      profile: state.profile,
      riasec: state.riasec,
      goal: state.goal,
      preferences: state.preferences,
      hydrated,
      user,
      sync,
      isSaved: (id) => state.saved.includes(id),
      toggleSaved: (id) => {
        const willSave = !state.saved.includes(id);
        update((s) => ({ ...s, saved: willSave ? [id, ...s.saved] : s.saved.filter((x) => x !== id) }));
        if (willSave) {
          // Trường được lưu với tiền tố "school:"; chương trình lưu bằng mã chương trình.
          if (id.startsWith("school:")) trackUsage("school_save", id.slice(7));
          else {
            track("program_saved");
            trackUsage("program_save", id);
          }
        }
        return willSave;
      },
      inWishlist: (id) => state.wishlist.some((w) => w.id === id),
      addWishlist: (id) => {
        if (!state.wishlist.some((w) => w.id === id)) {
          track("wishlist_added");
          trackUsage("wishlist_add", id);
        }
        update((s) =>
          s.wishlist.some((w) => w.id === id)
            ? s
            : { ...s, wishlist: [...s.wishlist, { id, note: "" }], saved: s.saved.includes(id) ? s.saved : [id, ...s.saved] },
        );
      },
      removeWishlist: (id) => update((s) => ({ ...s, wishlist: s.wishlist.filter((w) => w.id !== id) })),
      moveWishlist: (id, dir) =>
        update((s) => {
          const i = s.wishlist.findIndex((w) => w.id === id);
          const j = i + dir;
          if (i < 0 || j < 0 || j >= s.wishlist.length) return s;
          const next = [...s.wishlist];
          [next[i], next[j]] = [next[j], next[i]];
          return { ...s, wishlist: next };
        }),
      reorderWishlist: (ids) =>
        update((s) => {
          const byId = new Map(s.wishlist.map((w) => [w.id, w]));
          const ordered = ids.map((id) => byId.get(id)).filter((w): w is WishlistItem => !!w);
          const rest = s.wishlist.filter((w) => !ids.includes(w.id));
          return { ...s, wishlist: [...ordered, ...rest] };
        }),
      setWishlistNote: (id, note) => update((s) => ({ ...s, wishlist: s.wishlist.map((w) => (w.id === id ? { ...w, note } : w)) })),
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
        if (user) {
          void fetch("/api/account/profile-hub", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              action: "save-comparison",
              kind: "school",
              name: entry.labels.join(" vs ").slice(0, 120) || "So sánh trường",
              itemIds: clean,
            }),
          }).catch(() => undefined);
        }
        return true;
      },
      deleteSavedSchoolComparison: (key) =>
        update((s) => ({
          ...s,
          savedSchoolComparisons: s.savedSchoolComparisons.filter((x) => x.key !== key),
        })),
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
        if (user) {
          void fetch("/api/account/profile-hub", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              action: "save-comparison",
              kind: "major",
              name: entry.labels.join(" vs ").slice(0, 120) || "So sánh ngành",
              itemIds: clean,
            }),
          }).catch(() => undefined);
        }
        return true;
      },
      deleteSavedMajorComparison: (key) =>
        update((s) => ({
          ...s,
          savedMajorComparisons: s.savedMajorComparisons.filter((x) => x.key !== key),
        })),
      setProfile: (profile) => update((s) => ({ ...s, profile })),
      setRiasec: (result) => update((s) => ({ ...s, riasec: sanitizeRiasecResult(result) })),
      setGoal: (goal) => update((s) => ({ ...s, goal })),
      setRecommendationPreferences: (preferences) => update((s) => ({ ...s, preferences })),
      isFavoriteSchool: (id) =>
        state.favoriteSchools.some((f) => f.id === id) || state.saved.includes(`school:${id}`),
      toggleFavoriteSchool: (id) => {
        const exists = state.favoriteSchools.some((f) => f.id === id) || state.saved.includes(`school:${id}`);
        const added = !exists;
        if (added) trackUsage("school_save", id);
        const now = new Date().toISOString();
        update((s) => ({
          ...s,
          saved: s.saved.filter((x) => x !== `school:${id}`),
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
              groupIds: s.preferences?.groupIds ?? s.profile?.groupIds ?? [],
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
      setPendingIntent: (intent) => {
        try {
          if (intent) window.sessionStorage.setItem(INTENT_KEY, JSON.stringify(intent));
          else window.sessionStorage.removeItem(INTENT_KEY);
        } catch {
          /* bỏ qua */
        }
      },
    }),
    [state, hydrated, user, sync, update],
  );

  return <StoreContext.Provider value={store}>{children}</StoreContext.Provider>;
}

export function useTrovio(): Store {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error("useTrovio phải nằm trong <TrovioStoreProvider>");
  return ctx;
}
