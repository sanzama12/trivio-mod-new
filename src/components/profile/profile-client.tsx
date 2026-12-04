"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import {
  LuBookmark,
  LuClipboardCheck,
  LuHandHeart,
  LuHeart,
  LuKeyRound,
  LuLayoutDashboard,
  LuLink2,
  LuLogOut,
  LuMessageSquare,
  LuRefreshCw,
  LuScale,
  LuSettings,
  LuUserRound,
} from "react-icons/lu";
import type { PublicUser } from "@/domain/types";
import type { ProfileHubPayload, UserPrivacySettings } from "@/domain/profile-hub";
import { Avatar } from "@/components/ui/avatar";
import { useToast } from "@/components/ui/toast";
import { SavedView, type SavedViewSubTab } from "@/components/program/saved-view";
import { useTrovio } from "@/stores/trovio-store";
import { cn } from "@/lib/cn";
import { ProfileOverviewSection, type ProfileTabKey } from "./profile-overview-section";
import { ProfilePersonalSection } from "./profile-personal-section";
import { ProfileAssessmentsSection } from "./profile-assessments-section";
import { ProfileFavoritesSection } from "./profile-favorites-section";
import { ProfileComparisonsSection } from "./profile-comparisons-section";
import { ProfileChoicesSection } from "./profile-choices-section";
import { ProfileChatHistorySection } from "./profile-chat-history-section";
import { ProfileDonationsSection } from "./profile-donations-section";
import {
  ProfileConnectedSection,
  ProfilePrivacySection,
  ProfileSecuritySection,
} from "./profile-account-sections";

interface NavItem {
  key: ProfileTabKey;
  label: string;
  icon: typeof LuLayoutDashboard;
  badge?: number;
}

const VALID_TABS: readonly ProfileTabKey[] = [
  "overview",
  "personal",
  "assessments",
  "favorites",
  "saved",
  "comparisons",
  "choices",
  "chat-history",
  "donations",
  "security",
  "connected",
  "privacy",
];

function isTabKey(value: string | undefined | null): value is ProfileTabKey {
  return Boolean(value && (VALID_TABS as readonly string[]).includes(value));
}

function resolveTabRoute(raw: string | undefined | null): { tab: ProfileTabKey; savedSubTab?: SavedViewSubTab } {
  if (raw === "wishlist") return { tab: "saved", savedSubTab: "wish" };
  if (raw === "choices") return { tab: "saved", savedSubTab: "choices" };
  if (raw === "saved") return { tab: "saved", savedSubTab: "saved" };
  if (isTabKey(raw)) return { tab: raw };
  return { tab: "overview" };
}

export interface ProfileClientProps {
  initialUser: PublicUser;
  initialHub: ProfileHubPayload | null;
  googleConfigured: boolean;
  initialTab?: string;
  notice?: { linked?: string; error?: string };
}

export function ProfileClient({
  initialUser,
  initialHub,
  googleConfigured,
  initialTab,
  notice,
}: ProfileClientProps) {
  const router = useRouter();
  const toast = useToast();
  const store = useTrovio();

  const [user, setUser] = useState<PublicUser>(initialUser);
  const [hub, setHub] = useState<ProfileHubPayload | null>(initialHub);
  const [loading, setLoading] = useState(!initialHub);
  const [loadError, setLoadError] = useState<string | null>(null);
  const initialRoute = resolveTabRoute(initialTab);
  const [activeTab, setActiveTab] = useState<ProfileTabKey>(() => {
    if (notice?.linked === "google" || notice?.error) return "connected";
    return initialRoute.tab;
  });
  const [savedSubTab, setSavedSubTab] = useState<SavedViewSubTab>(initialRoute.savedSubTab ?? "saved");

  useEffect(() => {
    if (!initialTab) return;
    const resolved = resolveTabRoute(initialTab);
    setActiveTab(resolved.tab);
    if (resolved.savedSubTab) setSavedSubTab(resolved.savedSubTab);
  }, [initialTab]);

  useEffect(() => {
    if (notice?.linked === "google") {
      toast("Đã liên kết tài khoản Google thành công", "success");
    }
  }, [notice?.linked, toast]);

  const refreshHub = useCallback(async () => {
    setLoadError(null);
    if (!hub) setLoading(true);
    try {
      const res = await fetch("/api/account/profile-hub", { cache: "no-store" });
      if (res.status === 401) {
        toast("Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.", "warning");
        router.push("/dang-nhap?next=/ho-so");
        return;
      }
      const data = (await res.json().catch(() => null)) as {
        ok?: boolean;
        user?: PublicUser;
        hub?: ProfileHubPayload;
        message?: string;
      } | null;
      if (!res.ok || !data?.ok || !data.hub) {
        setLoadError(data?.message ?? "Không tải được dữ liệu hồ sơ cá nhân.");
        return;
      }
      if (data.user) setUser(data.user);
      setHub(data.hub);
    } catch {
      setLoadError("Lỗi kết nối mạng khi tải hồ sơ. Vui lòng thử lại.");
    } finally {
      setLoading(false);
    }
  }, [hub, router, toast]);

  useEffect(() => {
    if (!initialHub) void refreshHub();
  }, [initialHub, refreshHub]);

  const selectTab = useCallback((tab: ProfileTabKey) => {
    const resolved = resolveTabRoute(tab);
    setActiveTab(resolved.tab);
    if (resolved.savedSubTab) setSavedSubTab(resolved.savedSubTab);
    if (typeof window !== "undefined") {
      const url = new URL(window.location.href);
      if (tab === "overview") url.searchParams.delete("tab");
      else url.searchParams.set("tab", tab);
      window.history.replaceState(null, "", `${url.pathname}${url.search}`);
    }
  }, []);

  const handleLogout = useCallback(async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    toast("Đã đăng xuất tài khoản", "info");
    router.push("/");
    router.refresh();
  }, [router, toast]);

  const handleUpdatePrivacy = useCallback(
    async (
      patch: Partial<
        Pick<
          UserPrivacySettings,
          "notificationsEnabled" | "admissionAlertsEnabled" | "aiPersonalizationEnabled"
        >
      >,
    ) => {
      try {
        const res = await fetch("/api/account/profile-hub", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "update-privacy", ...patch }),
        });
        const data = (await res.json().catch(() => null)) as {
          ok?: boolean;
          settings?: UserPrivacySettings;
          message?: string;
        } | null;
        if (!res.ok || !data?.ok || !data.settings) {
          toast(data?.message ?? "Không cập nhật được cài đặt quyền riêng tư.", "error");
          return;
        }
        setHub((prev) => (prev ? { ...prev, privacy: data.settings! } : prev));
        toast("Đã cập nhật cài đặt quyền riêng tư", "success");
      } catch {
        toast("Lỗi kết nối mạng.", "error");
      }
    },
    [toast],
  );

  const navGroups: Array<{ title: string; items: NavItem[] }> = [
    {
      title: "Tổng quan",
      items: [
        { key: "overview", label: "Trang tổng quan", icon: LuLayoutDashboard },
        { key: "personal", label: "Thông tin cá nhân", icon: LuUserRound },
      ],
    },
    {
      title: "Hoạt động cá nhân",
      items: [
        {
          key: "assessments",
          label: "Kết quả trắc nghiệm",
          icon: LuClipboardCheck,
          badge: hub?.overview.completedAssessmentsCount,
        },
        {
          key: "favorites",
          label: "Trường & ngành yêu thích",
          icon: LuHeart,
          badge: hub ? hub.overview.savedSchoolsCount + hub.overview.savedMajorsCount : undefined,
        },
        {
          key: "saved",
          label: "Đã lưu & nguyện vọng",
          icon: LuBookmark,
          badge:
            (store.hydrated ? store.saved.length + store.wishlist.length : 0) +
            (hub?.overview.choicesCount ?? 0),
        },
        {
          key: "comparisons",
          label: "So sánh đã lưu",
          icon: LuScale,
          badge: hub?.overview.savedComparisonsCount,
        },
        {
          key: "chat-history",
          label: "Lịch sử tư vấn AI",
          icon: LuMessageSquare,
          badge: hub?.overview.chatConversationsCount,
        },
        {
          key: "donations",
          label: "Lịch sử đóng góp",
          icon: LuHandHeart,
          badge: hub?.overview.donationsCount,
        },
      ],
    },
    {
      title: "Tài khoản",
      items: [
        { key: "security", label: "Mật khẩu & bảo mật", icon: LuKeyRound },
        { key: "connected", label: "Tài khoản liên kết", icon: LuLink2 },
        { key: "privacy", label: "Cài đặt & quyền riêng tư", icon: LuSettings },
      ],
    },
  ];

  const allNavItems = navGroups.flatMap((g) => g.items);

  return (
    <div className="space-y-5">
      {/* Thanh tiêu đề tối giản */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-xl font-bold tracking-tight text-slate-800 sm:text-2xl">
          <Link href="/" className="font-normal text-slate-400 transition-colors hover:text-[#073A3B]">
            TriOVO
          </Link>
          <span className="mx-1.5 font-normal text-slate-300">/</span>
          <span>Hồ sơ cá nhân</span>
        </h1>
      </div>

      {/* Thanh chọn mục ngang gọn cho điện thoại / tablet */}
      <nav aria-label="Menu hồ sơ di động" className="flex gap-1.5 overflow-x-auto pb-1 lg:hidden">
        {allNavItems.map((item) => {
          const active = activeTab === item.key;
          return (
            <button
              key={item.key}
              type="button"
              onClick={() => selectTab(item.key)}
              className={cn(
                "inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-semibold transition-colors",
                active
                  ? "border-[#073A3B] bg-[#073A3B] text-white"
                  : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50",
              )}
            >
              <item.icon className="size-3.5" aria-hidden />
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Bố cục chính: Sidebar trái + Nội dung chính */}
      <div className="grid items-start gap-6 lg:grid-cols-[260px_minmax(0,1fr)]">
        <aside className="hidden space-y-4 lg:sticky lg:top-24 lg:block">
          {/* Thẻ người dùng gọn trên đầu Sidebar */}
          <div className="flex items-center gap-3 rounded-xl border border-slate-200/85 bg-white p-4 shadow-2xs">
            <Avatar name={user.name} src={user.avatarUrl} className="size-11 shrink-0 rounded-xl text-sm" />
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-bold text-slate-900">{user.name}</p>
              <p className="truncate text-xs text-slate-500">{user.email}</p>
            </div>
          </div>

          {/* Menu 3 nhóm theo chuẩn trung tâm cá nhân */}
          <nav
            aria-label="Menu trung tâm hồ sơ cá nhân"
            className="space-y-4 rounded-xl border border-slate-200/85 bg-white p-3 shadow-2xs"
          >
            {navGroups.map((group) => (
              <div key={group.title}>
                <p className="px-2.5 pb-1.5 text-[11px] font-bold tracking-wider text-slate-400 uppercase">
                  {group.title}
                </p>
                <ul className="space-y-0.5">
                  {group.items.map((item) => {
                    const active = activeTab === item.key;
                    return (
                      <li key={item.key}>
                        <button
                          type="button"
                          onClick={() => selectTab(item.key)}
                          className={cn(
                            "flex w-full cursor-pointer items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-sm font-semibold transition-colors",
                            active
                              ? "bg-[#EBF5F6] text-[#073A3B]"
                              : "text-slate-600 hover:bg-slate-50 hover:text-slate-900",
                          )}
                        >
                          <item.icon
                            className={cn("size-4 shrink-0", active ? "text-[#0F4F50]" : "text-slate-400")}
                            aria-hidden
                          />
                          <span className="min-w-0 flex-1 truncate">{item.label}</span>
                          {typeof item.badge === "number" && item.badge > 0 && (
                            <span
                              className={cn(
                                "rounded-full px-1.5 py-0.5 text-[11px] font-bold tabular-nums",
                                active ? "bg-[#073A3B] text-white" : "bg-slate-100 text-slate-600",
                              )}
                            >
                              {item.badge}
                            </span>
                          )}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))}

            <div className="border-t border-slate-100 pt-2">
              <button
                type="button"
                onClick={() => void handleLogout()}
                className="flex w-full cursor-pointer items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-sm font-semibold text-rose-600 transition-colors hover:bg-rose-50"
              >
                <LuLogOut className="size-4 shrink-0" aria-hidden />
                <span>Đăng xuất</span>
              </button>
            </div>
          </nav>
        </aside>

        {/* Khu vực nội dung chính */}
        <main className="min-w-0">
          {loading ? (
            <div className="space-y-4">
              <div className="h-44 animate-pulse rounded-xl bg-white ring-1 ring-slate-200/80" />
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="h-52 animate-pulse rounded-xl bg-white ring-1 ring-slate-200/80" />
                <div className="h-52 animate-pulse rounded-xl bg-white ring-1 ring-slate-200/80" />
              </div>
            </div>
          ) : loadError && !hub ? (
            <div className="rounded-xl border border-rose-200 bg-white p-8 text-center shadow-2xs">
              <p className="text-sm font-bold text-rose-700">{loadError}</p>
              <p className="mt-1 text-xs text-slate-500">
                Kiểm tra kết nối mạng và thử tải lại dữ liệu hồ sơ của bạn.
              </p>
              <button
                type="button"
                onClick={() => void refreshHub()}
                className="mt-4 inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-lg bg-[#073A3B] px-4 text-xs font-bold text-white hover:bg-[#0F4F50]"
              >
                <LuRefreshCw className="size-4" aria-hidden /> Tải lại hồ sơ
              </button>
            </div>
          ) : hub ? (
            <>
              {activeTab === "overview" && (
                <ProfileOverviewSection user={user} overview={hub.overview} onNavigate={selectTab} />
              )}
              {activeTab === "personal" && (
                <ProfilePersonalSection user={user} personal={hub.personal} onUpdated={refreshHub} />
              )}
              {activeTab === "assessments" && (
                <ProfileAssessmentsSection assessments={hub.assessments} onRefresh={refreshHub} />
              )}
              {activeTab === "favorites" && (
                <ProfileFavoritesSection
                  favoriteSchools={hub.favoriteSchools}
                  favoriteMajors={hub.favoriteMajors}
                  onRefresh={refreshHub}
                />
              )}
              {activeTab === "comparisons" && (
                <ProfileComparisonsSection comparisons={hub.savedComparisons} onRefresh={refreshHub} />
              )}
              {activeTab === "saved" && (
                <SavedView
                  embedded
                  initialTab={savedSubTab}
                  choicesCount={hub.choices.length}
                  choicesSlot={
                    <ProfileChoicesSection
                      embedded
                      choices={hub.choices}
                      choiceCatalog={hub.choiceCatalog}
                      defaultYear={user.gradYear ?? new Date().getFullYear()}
                      onRefresh={refreshHub}
                    />
                  }
                />
              )}
              {activeTab === "chat-history" && (
                <ProfileChatHistorySection
                  privacy={hub.privacy}
                  onToggleAiPersonalization={(enabled) =>
                    handleUpdatePrivacy({ aiPersonalizationEnabled: enabled })
                  }
                  onChanged={refreshHub}
                />
              )}
              {activeTab === "donations" && (
                <ProfileDonationsSection initialDonations={hub.donations} onUpdated={refreshHub} />
              )}
              {activeTab === "security" && (
                <ProfileSecuritySection user={user} onUpdated={refreshHub} onLogout={handleLogout} />
              )}
              {activeTab === "connected" && (
                <ProfileConnectedSection
                  user={user}
                  googleConfigured={googleConfigured}
                  oauthErrorCode={notice?.error}
                  onUpdated={refreshHub}
                  onGoToSecurity={() => selectTab("security")}
                />
              )}
              {activeTab === "privacy" && (
                <ProfilePrivacySection
                  user={user}
                  privacy={hub.privacy}
                  onUpdatePrivacy={handleUpdatePrivacy}
                  onLogout={handleLogout}
                />
              )}
            </>
          ) : null}
        </main>
      </div>
    </div>
  );
}
