"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import {
  LuBadgeCheck,
  LuCircleAlert,
  LuClipboardCheck,
  LuDatabase,
  LuHandHeart,
  LuHeart,
  LuKeyRound,
  LuLayoutDashboard,
  LuLink2,
  LuLogOut,
  LuMessageSquare,
  LuPencil,
  LuRefreshCw,
  LuScale,
  LuSettings,
  LuUserRound,
  type PremiumIcon,
} from "@/components/ui/icons";
import type { PublicUser } from "@/domain/types";
import type { ProfileHubPayload, UserPrivacySettings } from "@/domain/profile-hub";
import { Avatar } from "@/components/ui/avatar";
import { useToast } from "@/components/ui/toast";
import { cn } from "@/lib/cn";
import { ProfileOverviewSection, type ProfileTabKey } from "./profile-overview-section";
import { ProfilePersonalSection } from "./profile-personal-section";
import { ProfileAssessmentsSection } from "./profile-assessments-section";
import { ProfileFavoritesSection } from "./profile-favorites-section";
import { ProfileComparisonsSection } from "./profile-comparisons-section";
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
  icon: PremiumIcon;
  badge?: number;
}

const VALID_TABS: readonly ProfileTabKey[] = [
  "overview",
  "personal",
  "assessments",
  "favorites",
  "comparisons",
  "chat-history",
  "donations",
  "security",
  "connected",
  "privacy",
];

function isTabKey(value: string | undefined | null): value is ProfileTabKey {
  return Boolean(value && (VALID_TABS as readonly string[]).includes(value));
}

function resolveTabRoute(raw: string | undefined | null): ProfileTabKey {
  if (isTabKey(raw)) return raw;
  return "overview";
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

  const [user, setUser] = useState<PublicUser>(initialUser);
  const [hub, setHub] = useState<ProfileHubPayload | null>(initialHub);
  const [loading, setLoading] = useState(!initialHub);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<ProfileTabKey>(() => {
    if (notice?.linked === "google" || notice?.error) return "connected";
    return resolveTabRoute(initialTab);
  });

  useEffect(() => {
    if (!initialTab) return;
    setActiveTab(resolveTabRoute(initialTab));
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
    setActiveTab(resolved);
    if (typeof window !== "undefined") {
      const url = new URL(window.location.href);
      if (resolved === "overview") url.searchParams.delete("tab");
      else url.searchParams.set("tab", resolved);
      window.history.replaceState(null, "", `${url.pathname}${url.search}`);
    }
  }, []);

  const handleLogout = useCallback(async () => {
    await fetch("/api/auth/logout", { method: "POST", cache: "no-store" }).catch(() => null);
    window.location.assign("/");
  }, []);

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
      title: "Hồ sơ tuyển sinh",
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
      title: "Bảo mật & tài khoản",
      items: [
        { key: "security", label: "Mật khẩu & bảo mật", icon: LuKeyRound },
        { key: "connected", label: "Tài khoản liên kết", icon: LuLink2 },
        { key: "privacy", label: "Cài đặt & quyền riêng tư", icon: LuSettings },
      ],
    },
  ];

  const allNavItems = navGroups.flatMap((g) => g.items);

  return (
    <div className="space-y-4">
      <h1 className="sr-only">Hồ sơ cá nhân — {user.name}</h1>

      {/* Thẻ thông tin ngắn gọn + Thanh chọn mục cho điện thoại / tablet */}
      <div className="space-y-2.5 lg:hidden">
        <div className="flex items-center justify-between gap-3 rounded-2xl border border-[#CFDFE2] bg-white px-4 py-3 shadow-2xs">
          <div className="flex min-w-0 items-center gap-3">
            <Avatar name={user.name} src={user.avatarUrl} className="size-11 rounded-xl text-sm ring-1 ring-[#CFDFE2]" />
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <p className="truncate text-sm font-extrabold text-[#073A3B]">{user.name}</p>
                {user.verified ? (
                  <LuBadgeCheck className="size-4 shrink-0 text-[#287E29]" aria-label="Email đã xác minh" />
                ) : (
                  <LuCircleAlert className="size-4 shrink-0 text-amber-500" aria-label="Chưa xác minh email" />
                )}
              </div>
              <p className="truncate text-xs text-[#526E70]">{user.email}</p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => selectTab("personal")}
            title="Chỉnh sửa thông tin cá nhân"
            aria-label="Chỉnh sửa thông tin cá nhân"
            className="inline-flex size-8.5 shrink-0 cursor-pointer items-center justify-center rounded-xl border border-[#CFDFE2] bg-[#F7FBFB] text-[#0F4F50] transition-colors hover:border-[#57D061] hover:bg-white"
          >
            <LuPencil className="size-3.5" aria-hidden />
          </button>
        </div>

        <nav
          aria-label="Menu hồ sơ di động"
          className="flex gap-1.5 overflow-x-auto rounded-2xl border border-[#CFDFE2] bg-white p-1.5 shadow-2xs"
        >
          {allNavItems.map((item) => {
            const active = activeTab === item.key;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => selectTab(item.key)}
                className={cn(
                  "inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold transition-all",
                  active
                    ? "bg-[#073A3B] text-white shadow-xs"
                    : "text-[#365759] hover:bg-[#F3F9FA] hover:text-[#073A3B]",
                )}
              >
                <item.icon className={cn("size-3.5", active ? "text-[#96D962]" : "text-[#0F4F50]")} aria-hidden />
                <span>{item.label}</span>
                {typeof item.badge === "number" && item.badge > 0 && (
                  <span
                    className={cn(
                      "rounded-full px-1.5 py-0.2 text-[10.5px] font-extrabold tabular-nums",
                      active ? "bg-[#96D962] text-[#073A3B]" : "bg-[#EAF4F4] text-[#0F4F50]",
                    )}
                  >
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </div>

      {/* Bố cục chính: Sidebar trái chuẩn thương hiệu + Nội dung chính */}
      <div className="grid items-start gap-6 lg:grid-cols-[270px_minmax(0,1fr)]">
        <aside className="hidden lg:sticky lg:top-24 lg:block">
          <nav
            aria-label="Menu trung tâm hồ sơ cá nhân"
            className="space-y-4 rounded-[22px] border border-[#CFDFE2] bg-white p-3.5 shadow-[0_12px_32px_-18px_rgba(7,58,59,0.10)]"
          >
            {/* Thông tin định danh gọn ở đầu cột menu trái */}
            <div className="border-b border-[#E8F1F2] px-1.5 pt-1 pb-3.5">
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => selectTab("personal")}
                  title="Đổi ảnh đại diện & thông tin cá nhân"
                  className="group relative shrink-0 cursor-pointer"
                >
                  <Avatar
                    name={user.name}
                    src={user.avatarUrl}
                    className="size-12 rounded-xl text-base ring-1 ring-[#CFDFE2] transition-all group-hover:ring-[#57D061]"
                  />
                  <span className="absolute -right-1 -bottom-1 inline-flex size-5 items-center justify-center rounded-full border border-white bg-[#073A3B] text-[#96D962] shadow-2xs">
                    <LuPencil className="size-2.5" aria-hidden />
                  </span>
                </button>

                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <p className="truncate text-sm font-extrabold text-[#073A3B]">{user.name}</p>
                    {user.verified ? (
                      <span title="Email đã xác minh" className="inline-flex shrink-0">
                        <LuBadgeCheck className="size-4 text-[#287E29]" aria-label="Email đã xác minh" />
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => selectTab("security")}
                        title="Email chưa xác minh — bấm để xác minh"
                        className="cursor-pointer text-amber-500 hover:text-amber-600"
                      >
                        <LuCircleAlert className="size-4 shrink-0" aria-hidden />
                      </button>
                    )}
                  </div>
                  <p className="mt-0.5 truncate text-xs text-[#526E70]">{user.email}</p>
                </div>
              </div>

              {user.admin && (
                <Link
                  href="/quan-tri"
                  className="mt-3 flex h-8.5 w-full items-center justify-center gap-1.5 rounded-xl border border-[#CFDFE2] bg-[#F4FAFA] text-xs font-bold text-[#073A3B] transition-colors hover:border-[#57D061] hover:bg-[#ECF8EC]"
                >
                  <LuDatabase className="size-3.5 text-[#287E29]" aria-hidden />
                  <span>Mở trang Quản trị</span>
                </Link>
              )}
            </div>

            {navGroups.map((group) => (
              <div key={group.title}>
                <p className="px-3 pb-1.5 text-[10.5px] font-extrabold tracking-[0.14em] text-[#5C7D7F] uppercase">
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
                            "group flex w-full cursor-pointer items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-[13.5px] font-bold transition-all",
                            active
                              ? "bg-[#073A3B] text-white shadow-xs"
                              : "text-[#335355] hover:bg-[#F3F9FA] hover:text-[#073A3B]",
                          )}
                        >
                          <item.icon
                            className={cn(
                              "size-4.5 shrink-0 transition-colors",
                              active ? "text-[#96D962]" : "text-[#0F4F50]/80 group-hover:text-[#287E29]",
                            )}
                            aria-hidden
                          />
                          <span className="min-w-0 flex-1 truncate">{item.label}</span>
                          {typeof item.badge === "number" && item.badge > 0 && (
                            <span
                              className={cn(
                                "rounded-full px-2 py-0.5 text-[11px] font-extrabold tabular-nums",
                                active ? "bg-[#96D962] text-[#073A3B]" : "bg-[#EEF6F6] text-[#0F4F50]",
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

            <div className="border-t border-[#E8F1F2] pt-2.5">
              <button
                type="button"
                onClick={() => void handleLogout()}
                className="flex w-full cursor-pointer items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-[13.5px] font-bold text-rose-600 transition-colors hover:bg-rose-50"
              >
                <LuLogOut className="size-4.5 shrink-0" aria-hidden />
                <span>Đăng xuất tài khoản</span>
              </button>
            </div>
          </nav>
        </aside>

        {/* Khu vực nội dung chính */}
        <main className="min-w-0">
          {loading ? (
            <div className="space-y-5">
              <div className="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
                {[1, 2, 3, 4].map((n) => (
                  <div key={n} className="h-32 animate-pulse rounded-[20px] border border-[#CFDFE2] bg-white" />
                ))}
              </div>
              <div className="grid gap-5 lg:grid-cols-2">
                <div className="h-60 animate-pulse rounded-[22px] border border-[#CFDFE2] bg-white" />
                <div className="h-60 animate-pulse rounded-[22px] border border-[#CFDFE2] bg-white" />
              </div>
            </div>
          ) : loadError && !hub ? (
            <div className="rounded-[22px] border border-rose-200 bg-white p-8 text-center shadow-xs">
              <p className="text-sm font-bold text-rose-700">{loadError}</p>
              <p className="mt-1 text-xs text-slate-500">
                Kiểm tra kết nối mạng và thử tải lại dữ liệu hồ sơ của bạn.
              </p>
              <button
                type="button"
                onClick={() => void refreshHub()}
                className="mt-4 inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-xl bg-[#073A3B] px-4 text-xs font-bold text-white hover:bg-[#0F4F50]"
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
