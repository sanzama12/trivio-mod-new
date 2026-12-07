"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  LuBadgeCheck,
  LuBookmark,
  LuCalendar,
  LuCircleAlert,
  LuClipboardCheck,
  LuDatabase,
  LuGraduationCap,
  LuHandHeart,
  LuHeart,
  LuKeyRound,
  LuLayoutDashboard,
  LuLink2,
  LuLogOut,
  LuMapPin,
  LuMessageSquare,
  LuPencil,
  LuRefreshCw,
  LuScale,
  LuSettings,
  LuShieldCheck,
  LuUserRound,
  PhCrown,
  type PremiumIcon,
} from "@/components/ui/icons";
import type { PublicUser } from "@/domain/types";
import type { ProfileHubPayload, UserPrivacySettings } from "@/domain/profile-hub";
import { Avatar } from "@/components/ui/avatar";
import { useToast } from "@/components/ui/toast";
import { SavedView, type SavedViewSubTab } from "@/components/program/saved-view";
import { useTrovio } from "@/stores/trovio-store";
import { formatDateVi } from "@/lib/format";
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
  icon: PremiumIcon;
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

  // Tính mức độ hoàn thiện hồ sơ học tập từ dữ liệu thực của tài khoản
  const readiness = useMemo(() => {
    const hasBasicName = Boolean(user.name && user.name.trim().length >= 2);
    const hasVerifiedEmail = Boolean(user.verified);
    const hasAcademicMeta = Boolean(user.province || user.gradYear || hub?.personal.gradeLevel);
    const hasQuiz = (hub?.overview.completedAssessmentsCount ?? 0) > 0;
    const hasSavedOrChoices =
      (hub?.overview.savedSchoolsCount ?? 0) +
        (hub?.overview.savedMajorsCount ?? 0) +
        (hub?.overview.choicesCount ?? 0) +
        (store.hydrated ? store.saved.length + store.wishlist.length : 0) >
      0;

    const checks = [
      { done: hasBasicName, label: "Thông tin định danh", target: "personal" as ProfileTabKey },
      { done: hasVerifiedEmail, label: "Xác minh email bảo mật", target: "security" as ProfileTabKey },
      { done: hasAcademicMeta, label: "Tỉnh/thành & năm tuyển sinh", target: "personal" as ProfileTabKey },
      { done: hasQuiz, label: "Trắc nghiệm định hướng", target: "assessments" as ProfileTabKey },
      { done: hasSavedOrChoices, label: "Lưu trường, ngành hoặc nguyện vọng", target: "saved" as ProfileTabKey },
    ];
    const doneCount = checks.filter((c) => c.done).length;
    const pct = Math.round((doneCount / checks.length) * 100);
    const nextHint = checks.find((c) => !c.done) ?? null;
    return { pct, doneCount, total: checks.length, nextHint };
  }, [user, hub, store.hydrated, store.saved.length, store.wishlist.length]);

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
    <div className="space-y-6">
      {/* Banner Định danh Hồ sơ Cá nhân chuẩn Thương hiệu Trovio */}
      <header className="relative overflow-hidden rounded-[24px] border border-[#0F4F50] bg-gradient-to-br from-[#073A3B] via-[#0B4748] to-[#0F4F50] p-5 text-white shadow-[0_20px_48px_-20px_rgba(7,58,59,0.45)] sm:p-7">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 -right-16 h-64 w-64 rounded-full bg-[#57D061]/20 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-24 left-1/4 h-52 w-52 rounded-full bg-[#96D962]/12 blur-3xl"
        />

        <div className="relative flex flex-col justify-between gap-6 lg:flex-row lg:items-center">
          {/* Cụm Avatar + Thông tin định danh */}
          <div className="flex min-w-0 flex-col gap-4 sm:flex-row sm:items-center">
            <div className="relative shrink-0 self-start sm:self-center">
              <Avatar
                name={user.name}
                src={user.avatarUrl}
                className="size-16 rounded-2xl text-xl ring-2 ring-[#96D962]/80 shadow-lg sm:size-20 sm:text-2xl"
              />
              <button
                type="button"
                onClick={() => selectTab("personal")}
                title="Chỉnh sửa hồ sơ & ảnh đại diện"
                aria-label="Chỉnh sửa hồ sơ & ảnh đại diện"
                className="absolute -right-1.5 -bottom-1.5 inline-flex size-7 cursor-pointer items-center justify-center rounded-full border border-[#073A3B] bg-[#96D962] text-[#073A3B] shadow-md transition-transform hover:scale-105"
              >
                <LuPencil className="size-3.5" aria-hidden />
              </button>
            </div>

            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1 rounded-full border border-[#96D962]/40 bg-[#96D962]/15 px-2.5 py-0.5 text-[11px] font-extrabold tracking-wider text-[#96D962] uppercase">
                  {user.admin ? (
                    <>
                      <PhCrown className="size-3.5" aria-hidden /> Quản trị viên Trovio
                    </>
                  ) : (
                    <>
                      <LuShieldCheck className="size-3.5" aria-hidden /> Hồ sơ thành viên Trovio
                    </>
                  )}
                </span>

                {user.verified ? (
                  <span className="inline-flex items-center gap-1 rounded-full border border-emerald-400/35 bg-emerald-400/15 px-2.5 py-0.5 text-[11px] font-bold text-emerald-200">
                    <LuBadgeCheck className="size-3.5 text-[#57D061]" aria-hidden /> Email đã xác minh
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={() => selectTab("security")}
                    className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-amber-300/45 bg-amber-400/15 px-2.5 py-0.5 text-[11px] font-bold text-amber-200 transition-colors hover:bg-amber-400/25"
                  >
                    <LuCircleAlert className="size-3.5" aria-hidden /> Chưa xác minh email
                  </button>
                )}
              </div>

              <h1 className="mt-2 truncate text-xl font-extrabold tracking-tight text-white sm:text-2xl">
                {user.name}
              </h1>
              <p className="mt-0.5 truncate text-sm font-medium text-[#CBE4E1]">{user.email}</p>

              <div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-[#B4D5D1]">
                <span className="inline-flex items-center gap-1.5">
                  <LuCalendar className="size-3.5 text-[#96D962]" aria-hidden />
                  <span>Tham gia {formatDateVi(user.createdAt)}</span>
                </span>
                {user.province && (
                  <span className="inline-flex items-center gap-1.5">
                    <LuMapPin className="size-3.5 text-[#96D962]" aria-hidden />
                    <span>{user.province}</span>
                  </span>
                )}
                {user.gradYear && (
                  <span className="inline-flex items-center gap-1.5">
                    <LuGraduationCap className="size-3.5 text-[#96D962]" aria-hidden />
                    <span>Kỳ tuyển sinh {user.gradYear}</span>
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Cụm Tiến độ hoàn thiện hồ sơ & Thao tác nhanh */}
          <div className="flex w-full shrink-0 flex-col justify-between gap-3 rounded-2xl border border-white/14 bg-white/[0.07] p-4 backdrop-blur-sm lg:w-[320px]">
            <div>
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-[#DFF5E4]">Mức độ hoàn thiện hồ sơ</span>
                <span className="font-mono text-sm font-extrabold text-[#96D962] tabular-nums">
                  {readiness.pct}%
                </span>
              </div>
              <div
                role="progressbar"
                aria-label="Mức độ hoàn thiện hồ sơ"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={readiness.pct}
                className="mt-2 h-2 overflow-hidden rounded-full bg-white/15"
              >
                <div
                  className="h-full rounded-full bg-gradient-to-r from-[#57D061] to-[#96D962] transition-[width] duration-300"
                  style={{ width: `${readiness.pct}%` }}
                />
              </div>
              {readiness.nextHint ? (
                <button
                  type="button"
                  onClick={() => selectTab(readiness.nextHint!.target)}
                  className="mt-2 inline-flex cursor-pointer items-center gap-1 text-left text-[11.5px] font-medium text-[#CBE4E1] hover:text-white hover:underline"
                >
                  <span>Gợi ý tiếp theo: {readiness.nextHint.label}</span>
                </button>
              ) : (
                <p className="mt-2 text-[11.5px] font-medium text-[#B8ECC0]">
                  Hồ sơ học tập của bạn đã đầy đủ thông tin cốt lõi.
                </p>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => selectTab("personal")}
                className="inline-flex h-9 flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-[#57D061] px-3.5 text-xs font-extrabold text-[#073A3B] shadow-xs transition-colors hover:bg-[#67DA70]"
              >
                <LuPencil className="size-3.5" aria-hidden />
                <span>Cập nhật hồ sơ</span>
              </button>
              {user.admin && (
                <Link
                  href="/quan-tri"
                  className="inline-flex h-9 items-center justify-center gap-1.5 rounded-xl border border-white/25 bg-white/10 px-3.5 text-xs font-bold text-white transition-colors hover:bg-white/20"
                >
                  <LuDatabase className="size-3.5 text-[#96D962]" aria-hidden />
                  <span>Quản trị</span>
                </Link>
              )}
            </div>
          </div>
        </div>
      </header>

      {/* Thanh chọn mục ngang gọn cho điện thoại / tablet */}
      <nav
        aria-label="Menu hồ sơ di động"
        className="flex gap-1.5 overflow-x-auto rounded-2xl border border-[#CFDFE2] bg-white p-1.5 shadow-2xs lg:hidden"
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

      {/* Bố cục chính: Sidebar trái chuẩn thương hiệu + Nội dung chính */}
      <div className="grid items-start gap-6 lg:grid-cols-[270px_minmax(0,1fr)]">
        <aside className="hidden lg:sticky lg:top-24 lg:block">
          <nav
            aria-label="Menu trung tâm hồ sơ cá nhân"
            className="space-y-5 rounded-[22px] border border-[#CFDFE2] bg-white p-3.5 shadow-[0_12px_32px_-18px_rgba(7,58,59,0.10)]"
          >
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
