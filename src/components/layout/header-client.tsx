"use client";

/**
 * Thanh điều hướng tự co giãn — mọi mục luôn nằm trên MỘT dòng:
 * 1. Đo chiều rộng thật (theo font đang hiển thị, cỡ chữ người dùng, zoom trình duyệt…).
 * 2. Không đủ chỗ → lần lượt thu gọn: bỏ tên người dùng → chữ menu 14px
 *    → chữ 13px và bỏ dòng khẩu hiệu dưới logo (giới hạn dưới, vẫn dễ đọc).
 * 3. Vẫn không đủ → chuyển sang giao diện di động (nút menu ☰), kể cả trên màn hình rộng.
 * Trước khi JavaScript chạy: dùng breakpoint CSS (≥ 1280px hiện menu ngang ở mức gọn; nút bên phải chỉ còn biểu tượng
 * để HTML ban đầu không bao giờ tràn ngang).
 */
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import {
  LuArrowLeftRight,
  LuBrain,
  LuBuilding2,
  LuChevronDown,
  LuDatabase,
  LuGraduationCap,
  LuLogOut,
  LuMenu,
  LuUser,
  LuX,
  PhCompassRose,
} from "@/components/ui/icons";
import { cn } from "@/lib/cn";
import { Avatar } from "@/components/ui/avatar";
import { buttonClass } from "@/components/ui/button";
import { IconMedallion, type MedallionTone } from "@/components/ui/icon-medallion";
import { NotificationBell } from "@/components/layout/notification-bell";
import { UiVersionToggle } from "@/components/layout/ui-version-toggle";
import { Logo } from "./logo";

const QUIZ_ITEMS = [
  {
    href: "/trac-nghiem",
    label: "Holland RIASEC (60 câu)",
    desc: "Sở thích nghề nghiệp · Bản đồ Holland & nghề O*NET",
    icon: PhCompassRose,
    tone: "emerald" as MedallionTone,
  },
  {
    href: "/trac-nghiem/big-five",
    label: "Big Five OCEAN (50 câu)",
    desc: "5 chiều tính cách · Đăng nhập để lưu kết quả",
    icon: LuBrain,
    tone: "violet" as MedallionTone,
  },
] as const;

const COMPARE_ITEMS = [
  {
    href: "/so-sanh?tab=chuong-trinh",
    label: "Ngành giữa các trường",
    desc: "So sánh ngành của trường này với ngành đó ở trường khác",
    icon: LuArrowLeftRight,
    tone: "emerald" as MedallionTone,
  },
  {
    href: "/so-sanh?tab=truong",
    label: "So sánh trường",
    desc: "Đối chiếu thông tin tổng quan & đào tạo",
    icon: LuBuilding2,
    tone: "forest" as MedallionTone,
  },
  {
    href: "/so-sanh?tab=nganh",
    label: "So sánh ngành",
    desc: "So sánh mặt bằng chung các ngành nghề",
    icon: LuGraduationCap,
    tone: "amber" as MedallionTone,
  },
] as const;

const NAV = [
  { href: "/truong", label: "Tìm trường", match: ["/truong"] },
  { href: "/nganh", label: "Tìm ngành", match: ["/nganh"] },
  { href: "/trac-nghiem", label: "Trắc nghiệm", match: ["/trac-nghiem"] },
  { href: "/so-sanh", label: "So sánh", match: ["/so-sanh"] },
  { href: "/gioi-thieu", label: "Giới thiệu", match: ["/gioi-thieu"] },
  { href: "/lien-he", label: "Liên hệ", match: ["/lien-he"] },
  { href: "/ung-ho", label: "Ủng hộ", match: ["/ung-ho"] },
];

/** 0 = rộng rãi nhất … 4 = gọn nhất (chữ 13px); "mobile" = menu ☰. */
type Mode = 0 | 1 | 2 | 3 | 4 | "mobile";
const NEXT: Record<string, Mode> = { 0: 1, 1: 2, 2: 3, 3: 4, 4: "mobile" };
const DESKTOP_MIN = 1024; // dưới mức này luôn dùng giao diện di động
const useIsoLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;

type HeaderUser = { name: string; email: string; avatarUrl: string | null; admin: boolean; } | null;

export function HeaderClient({ user }: { user: HeaderUser }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [menu, setMenu] = useState(false);
  const [quizOpen, setQuizOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 28);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);
  const heroOverlay =
    (pathname === "/" ||
      pathname === "/gioi-thieu" ||
      pathname === "/lien-he" ||
      pathname === "/ung-ho" ||
      pathname.startsWith("/truong/") ||
      pathname.startsWith("/nganh/") ||
      pathname.startsWith("/chuong-trinh/")) &&
    !scrolled &&
    !open;
  const [mobileQuizOpen, setMobileQuizOpen] = useState(false);
  const [compareOpen, setCompareOpen] = useState(false);
  const [mobileCompareOpen, setMobileCompareOpen] = useState(false);
  /** null = chưa đo (trước khi JS chạy) → dùng breakpoint CSS. */
  const [mode, setMode] = useState<Mode | null>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const quizRef = useRef<HTMLDivElement>(null);
  const compareRef = useRef<HTMLDivElement>(null);
  const rowRef = useRef<HTMLDivElement>(null);
  const leftRef = useRef<HTMLDivElement>(null);
  const rightRef = useRef<HTMLDivElement>(null);
  const lastWidth = useRef(0);
  const lastWindowWidth = useRef(0);
  const quizHoverTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const compareHoverTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [tick, setTick] = useState(0);

  const openQuizHover = () => {
    if (quizHoverTimer.current) clearTimeout(quizHoverTimer.current);
    if (compareHoverTimer.current) clearTimeout(compareHoverTimer.current);
    setCompareOpen(false);
    setQuizOpen(true);
  };
  const closeQuizHover = () => {
    if (quizHoverTimer.current) clearTimeout(quizHoverTimer.current);
    quizHoverTimer.current = setTimeout(() => setQuizOpen(false), 140);
  };
  const openCompareHover = () => {
    if (compareHoverTimer.current) clearTimeout(compareHoverTimer.current);
    if (quizHoverTimer.current) clearTimeout(quizHoverTimer.current);
    setQuizOpen(false);
    setCompareOpen(true);
  };
  const closeCompareHover = () => {
    if (compareHoverTimer.current) clearTimeout(compareHoverTimer.current);
    compareHoverTimer.current = setTimeout(() => setCompareOpen(false), 140);
  };

  useEffect(() => {
    setOpen(false);
    setMenu(false);
    setQuizOpen(false);
    setMobileQuizOpen(false);
    setCompareOpen(false);
    setMobileCompareOpen(false);
  }, [pathname]);

  useEffect(() => {
    const onPointerDown = (e: PointerEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) setMenu(false);
      if (quizRef.current && !quizRef.current.contains(e.target as Node)) setQuizOpen(false);
      if (compareRef.current && !compareRef.current.contains(e.target as Node)) setCompareOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setMenu(false);
        setQuizOpen(false);
        setCompareOpen(false);
      }
    };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKey);
      if (quizHoverTimer.current) clearTimeout(quizHoverTimer.current);
      if (compareHoverTimer.current) clearTimeout(compareHoverTimer.current);
    };
  }, []);

  /** Đo lại: bắt đầu từ mức rộng nhất, mỗi lần tràn thì thu gọn một bậc (bỏ qua dao động thanh cuộn 1-4px để không dịch nút khi đang click). */
  const remeasure = useCallback(() => {
    const row = rowRef.current;
    if (!row) return;
    lastWidth.current = row.clientWidth;
    lastWindowWidth.current = window.innerWidth;
    setMode(window.innerWidth < DESKTOP_MIN ? "mobile" : 0);
    setTick((t) => t + 1);
  }, []);

  useIsoLayoutEffect(() => {
    if (mode === null || mode === "mobile") return;
    const row = rowRef.current;
    const left = leftRef.current;
    const right = rightRef.current;
    if (!row || !left || !right) return;
    const style = getComputedStyle(row);
    const avail = row.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
    const need = left.scrollWidth + right.scrollWidth + 24;
    if (need > avail) setMode(NEXT[mode]);
  }, [mode, user, tick]);

  useEffect(() => {
    const row = rowRef.current;
    if (!row) return;
    remeasure();
    const ro = new ResizeObserver(() => {
      if (
        Math.abs(window.innerWidth - lastWindowWidth.current) >= 6 ||
        Math.abs(row.clientWidth - lastWidth.current) >= 16
      ) {
        remeasure();
      }
    });
    ro.observe(row);
    // Font web tải xong có thể làm chữ rộng hơn → đo lại.
    document.fonts?.ready.then(remeasure).catch(() => undefined);
    return () => ro.disconnect();
  }, [remeasure]);

  const isActive = (m: string[]) => m.some((p) => pathname === p || pathname.startsWith(`${p}/`));
  const resolveQuizHref = (target: string) =>
    user ? target : `/dang-nhap?next=${encodeURIComponent(target)}`;
  const mobile = mode === "mobile";
  // Chưa đo (HTML từ server, trước khi JS chạy): dùng mức gọn (2) để không tràn ngang trên điện thoại lẫn màn 1280px.
  const level = typeof mode === "number" ? mode : mode === null ? 2 : 1;

  const logout = async () => {
    setMenu(false);
    await fetch("/api/auth/logout", { method: "POST", cache: "no-store" }).catch(() => null);
    window.location.assign("/");
  };

  // Lớp CSS theo trạng thái: chưa đo → breakpoint; đã đo → theo mức.
  const navVisible = mode === null ? "hidden xl:flex" : mobile ? "hidden" : "flex";
  const burgerVisible = mode === null ? "flex xl:hidden" : mobile ? "flex" : "hidden";
  // Thứ tự thu gọn: ưu tiên giữ cỡ chữ menu (dễ đọc) → rút gọn nút bên phải trước, rồi mới giảm chữ.
  const navText = level <= 2 ? "text-[15px]" : level === 3 ? "text-sm" : "text-[13px]";
  const navGap = level === 0 ? "gap-7" : level === 1 ? "gap-6" : level <= 3 ? "gap-5" : "gap-4";
  const showName = level <= 1;
  const showTagline = level <= 3;

  return (
    <>
      <a
        href="#noi-dung"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[80] focus:rounded-lg focus:bg-primary-700 focus:px-4 focus:py-2.5 focus:text-sm focus:font-semibold focus:text-white focus:shadow-elevated"
      >
        Bỏ qua, đến nội dung chính
      </a>
      <header
        data-site-header
        data-mode={mode ?? "css"}
        className={cn(
          "sticky top-0 z-[70] transition-colors duration-200",
          heroOverlay
            ? "border-b border-transparent bg-transparent"
            : "border-b-2 border-[#041E42]/10 bg-white/95 backdrop-blur-xl",
        )}
      >
        <div ref={rowRef} className="container-page flex h-16 items-center justify-between gap-3 sm:gap-6 md:h-20">
          <div ref={leftRef} className={cn("flex shrink-0 items-center", level <= 1 ? "gap-10" : "gap-6")}>
            <Logo compact={!showTagline} taglineFromSm />
            <nav aria-label="Điều hướng chính" className={cn("items-center whitespace-nowrap", navVisible, navText, navGap)}>
              {NAV.map((n) =>
                n.href === "/trac-nghiem" ? (
                  <div
                    key={n.href}
                    ref={quizRef}
                    className="relative flex items-center"
                    onMouseEnter={openQuizHover}
                    onMouseLeave={closeQuizHover}
                  >
                    <Link
                      href={resolveQuizHref(n.href)}
                      prefetch
                      onClick={() => {
                        setQuizOpen(false);
                        setCompareOpen(false);
                      }}
                      aria-current={isActive(n.match) ? "page" : undefined}
                      data-tour="nav-quiz"
                      className={cn(
                        "relative inline-flex cursor-pointer items-center py-2 transition-colors",
                        isActive(n.match) || quizOpen ? "font-bold text-[#0A3D82]" : "font-semibold text-[#061B42]/80 hover:text-[#3E8DCA]",
                      )}
                    >
                      <span>{n.label}</span>
                      {isActive(n.match) && <span aria-hidden className={cn("absolute inset-x-0 -bottom-[22px] h-1 rounded-full", heroOverlay ? "bg-[#FCEB92]" : "bg-[#58AAE4]")} />}
                    </Link>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setQuizOpen((v) => !v);
                        setCompareOpen(false);
                      }}
                      aria-expanded={quizOpen}
                      aria-haspopup="menu"
                      aria-label="Mở danh sách bài trắc nghiệm"
                      className={cn(
                        "ml-0.5 inline-flex size-6 cursor-pointer items-center justify-center rounded-md transition-colors hover:bg-[#EBF5FF]",
                        isActive(n.match) || quizOpen ? "text-[#0A3D82]" : "text-[#061B42]/80 hover:text-[#3E8DCA]",
                      )}
                    >
                      <LuChevronDown className={cn("size-3.5 transition-transform duration-200", quizOpen && "rotate-180")} aria-hidden />
                    </button>

                    {quizOpen && (
                      <div
                        role="menu"
                        aria-label="Chọn bài trắc nghiệm"
                        className="absolute left-0 top-full z-[80] mt-2 w-80 overflow-hidden rounded-2xl border border-[#CFE0F5] bg-white p-1.5 shadow-elevated"
                      >
                        {QUIZ_ITEMS.map((item) => {
                          const Icon = item.icon;
                          const itemActive = pathname === item.href;
                          return (
                            <Link
                              key={item.href}
                              role="menuitem"
                              href={resolveQuizHref(item.href)}
                              prefetch
                              onClick={() => setQuizOpen(false)}
                              className={cn(
                                "group flex items-start gap-3 rounded-xl px-3 py-2.5 text-left transition-colors hover:bg-[#F2F8FF]",
                                itemActive && "bg-[#EBF5FF]",
                              )}
                            >
                              <IconMedallion icon={Icon} tone={item.tone} size="sm" className="mt-0.5 size-9 rounded-xl" />
                              <span className="min-w-0 flex-1 whitespace-normal">
                                <span className="block text-sm font-bold text-[#061B42]">{item.label}</span>
                                <span className="mt-0.5 block text-xs leading-snug text-slate-500">{item.desc}</span>
                              </span>
                            </Link>
                          );
                        })}
                      </div>
                    )}
                  </div>
                ) : n.href === "/so-sanh" ? (
                  <div
                    key={n.href}
                    ref={compareRef}
                    className="relative flex items-center"
                    onMouseEnter={openCompareHover}
                    onMouseLeave={closeCompareHover}
                  >
                    <Link
                      href={n.href}
                      prefetch
                      onClick={() => {
                        setCompareOpen(false);
                        setQuizOpen(false);
                      }}
                      aria-current={isActive(n.match) ? "page" : undefined}
                      className={cn(
                        "relative inline-flex cursor-pointer items-center py-2 transition-colors",
                        isActive(n.match) || compareOpen ? "font-bold text-[#0A3D82]" : "font-semibold text-[#061B42]/80 hover:text-[#3E8DCA]",
                      )}
                    >
                      <span>{n.label}</span>
                      {isActive(n.match) && <span aria-hidden className={cn("absolute inset-x-0 -bottom-[22px] h-1 rounded-full", heroOverlay ? "bg-[#FCEB92]" : "bg-[#58AAE4]")} />}
                    </Link>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setCompareOpen((v) => !v);
                        setQuizOpen(false);
                      }}
                      aria-expanded={compareOpen}
                      aria-haspopup="menu"
                      aria-label="Mở tùy chọn so sánh"
                      className={cn(
                        "ml-0.5 inline-flex size-6 cursor-pointer items-center justify-center rounded-md transition-colors hover:bg-[#EBF5FF]",
                        isActive(n.match) || compareOpen ? "text-[#0A3D82]" : "text-[#061B42]/80 hover:text-[#3E8DCA]",
                      )}
                    >
                      <LuChevronDown className={cn("size-3.5 transition-transform duration-200", compareOpen && "rotate-180")} aria-hidden />
                    </button>

                    {compareOpen && (
                      <div
                        role="menu"
                        aria-label="Chọn loại so sánh"
                        className="absolute left-0 top-full z-[80] mt-2 w-72 overflow-hidden rounded-2xl border border-[#CFE0F5] bg-white p-1.5 shadow-elevated"
                      >
                        {COMPARE_ITEMS.map((item) => {
                          const Icon = item.icon;
                          return (
                            <Link
                              key={item.href}
                              role="menuitem"
                              href={item.href}
                              prefetch
                              onClick={() => setCompareOpen(false)}
                              className="group flex items-start gap-3 rounded-xl px-3 py-2.5 text-left transition-colors hover:bg-[#F2F8FF]"
                            >
                              <IconMedallion icon={Icon} tone={item.tone} size="sm" className="mt-0.5 size-9 rounded-xl" />
                              <span className="min-w-0 flex-1 whitespace-normal">
                                <span className="block text-sm font-bold text-[#061B42]">{item.label}</span>
                                <span className="mt-0.5 block text-xs leading-snug text-slate-500">{item.desc}</span>
                              </span>
                            </Link>
                          );
                        })}
                      </div>
                    )}
                  </div>
                ) : (
                  <Link
                    key={n.href}
                    href={n.href}
                    prefetch
                    onClick={() => {
                      setQuizOpen(false);
                      setCompareOpen(false);
                      setMenu(false);
                    }}
                    aria-current={isActive(n.match) ? "page" : undefined}
                    className={cn(
                      "relative py-2 transition-colors",
                      isActive(n.match) ? "font-bold text-[#0A3D82]" : "font-semibold text-[#061B42]/80 hover:text-[#3E8DCA]",
                    )}
                  >
                    {n.label}
                    {isActive(n.match) && <span aria-hidden className={cn("absolute inset-x-0 -bottom-[22px] h-1 rounded-full", heroOverlay ? "bg-[#FCEB92]" : "bg-[#58AAE4]")} />}
                  </Link>
                ),
              )}
              <UiVersionToggle compact={level >= 2} />
            </nav>
          </div>

          <div ref={rightRef} className="flex shrink-0 items-center gap-2 whitespace-nowrap sm:gap-3">
            {user && <NotificationBell />}

            {user ? (
              <div className="relative" ref={menuRef}>
                <button
                  type="button"
                  onClick={() => setMenu((v) => !v)}
                  aria-expanded={menu}
                  aria-haspopup="menu"
                  aria-label={`Tài khoản: ${user.name}`}
                  className="flex h-10 items-center gap-2 rounded-full border-2 border-[#93CEFF] bg-[#F2F8FF] py-1 pr-3 pl-1 transition-colors hover:bg-[#E6F2FF]"
                >
                  <Avatar name={user.name} src={user.avatarUrl} className="size-8 text-xs" />
                  {showName && !mobile && <span className="max-w-[9rem] truncate text-sm font-bold text-[#0A3D82]">{user.name}</span>}
                  <LuChevronDown className="size-4 text-[#0A3D82]" aria-hidden />
                </button>
                {menu && (
                  <div role="menu" className="absolute right-0 z-[80] mt-2 w-64 overflow-hidden rounded-xl border border-slate-200 bg-white py-2 shadow-elevated">
                    <p className="truncate px-4 pb-1 text-sm font-semibold text-slate-900">{user.name}</p>
                    <p className="truncate px-4 pb-2 text-xs text-slate-600">{user.email}</p>
                    <Link role="menuitem" href="/ho-so" prefetch onClick={() => setMenu(false)} className="group flex items-center gap-2.5 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50">
                      <IconMedallion icon={LuUser} tone="forest" size="xs" /> Hồ sơ cá nhân
                    </Link>
                    {user.admin ? (
                      <Link role="menuitem" href="/quan-tri" prefetch onClick={() => setMenu(false)} className="group flex items-center gap-2.5 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50">
                        <IconMedallion icon={LuDatabase} tone="emerald" size="xs" /> Quản trị dữ liệu
                      </Link>
                    ) : null}
                    <button
                      role="menuitem"
                      type="button"
                      onClick={logout}
                      className="group flex w-full items-center gap-2.5 px-4 py-2 text-left text-sm font-medium text-danger-700 hover:bg-danger-50"
                    >
                      <IconMedallion icon={LuLogOut} tone="rose" size="xs" /> Đăng xuất
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <Link
                href={`/dang-nhap?next=${encodeURIComponent(pathname)}`}
                className="inline-flex h-10 items-center justify-center rounded-full border-2 border-[#041E42] bg-[#FCEB92] px-4 text-xs font-black tracking-wide text-[#041E42] uppercase shadow-[2px_2px_0_#041E42] transition-all hover:-translate-y-0.5 hover:bg-[#FEF3AD] sm:px-5 sm:text-[13px]"
              >
                Đăng nhập
              </Link>
            )}

            <button
              type="button"
              className={cn("size-10 shrink-0 items-center justify-center rounded-lg text-slate-700 hover:bg-slate-100", burgerVisible)}
              aria-label={open ? "Đóng menu" : "Mở menu"}
              aria-expanded={open}
              aria-controls="menu-di-dong"
              onClick={() => setOpen((v) => !v)}
            >
              {open ? <LuX className="size-5" aria-hidden /> : <LuMenu className="size-5" aria-hidden />}
            </button>
          </div>
        </div>

        {open && (
          <nav id="menu-di-dong" aria-label="Menu di động" className="border-t border-slate-200 bg-white">
            <div className="container-page grid gap-1 py-2 sm:grid-cols-2">
              {NAV.map((n) =>
                n.href === "/trac-nghiem" ? (
                  <div key={n.href} className="sm:col-span-2">
                    <button
                      type="button"
                      aria-expanded={mobileQuizOpen}
                      data-tour="nav-quiz"
                      onClick={() => setMobileQuizOpen((v) => !v)}
                      className={cn(
                        "flex w-full items-center justify-between rounded-lg px-3 py-3 text-left text-base",
                        isActive(n.match) ? "bg-primary-50 font-semibold text-primary-700" : "text-slate-700 hover:bg-slate-50",
                      )}
                    >
                      <span>{n.label}</span>
                      <LuChevronDown className={cn("size-4 transition-transform duration-200", mobileQuizOpen && "rotate-180")} aria-hidden />
                    </button>
                    {mobileQuizOpen && (
                      <div className="mt-1 ml-3 grid gap-1 border-l-2 border-primary-100 pl-3 sm:grid-cols-2">
                        {QUIZ_ITEMS.map((item) => {
                          const Icon = item.icon;
                          return (
                            <Link
                              key={item.href}
                              href={resolveQuizHref(item.href)}
                              onClick={() => {
                                setMobileQuizOpen(false);
                                setOpen(false);
                              }}
                              className="flex items-center gap-2.5 rounded-lg px-3 py-2.5 text-sm font-medium text-slate-700 hover:bg-primary-50 hover:text-primary-700"
                            >
                              <Icon className="size-4 text-primary-600" aria-hidden />
                              <span>{item.label}</span>
                            </Link>
                          );
                        })}
                      </div>
                    )}
                  </div>
                ) : n.href === "/so-sanh" ? (
                  <div key={n.href} className="sm:col-span-2">
                    <button
                      type="button"
                      aria-expanded={mobileCompareOpen}
                      onClick={() => setMobileCompareOpen((v) => !v)}
                      className={cn(
                        "flex w-full items-center justify-between rounded-lg px-3 py-3 text-left text-base",
                        isActive(n.match) ? "bg-primary-50 font-semibold text-primary-700" : "text-slate-700 hover:bg-slate-50",
                      )}
                    >
                      <span>{n.label}</span>
                      <LuChevronDown className={cn("size-4 transition-transform duration-200", mobileCompareOpen && "rotate-180")} aria-hidden />
                    </button>
                    {mobileCompareOpen && (
                      <div className="mt-1 ml-3 grid gap-1 border-l-2 border-primary-100 pl-3 sm:grid-cols-2">
                        {COMPARE_ITEMS.map((item) => {
                          const Icon = item.icon;
                          return (
                            <Link
                              key={item.href}
                              href={item.href}
                              onClick={() => {
                                setMobileCompareOpen(false);
                                setOpen(false);
                              }}
                              className="flex items-center gap-2.5 rounded-lg px-3 py-2.5 text-sm font-medium text-slate-700 hover:bg-primary-50 hover:text-primary-700"
                            >
                              <Icon className="size-4 text-primary-600" aria-hidden />
                              <span>{item.label}</span>
                            </Link>
                          );
                        })}
                      </div>
                    )}
                  </div>
                ) : (
                  <Link
                    key={n.href}
                    href={n.href}
                    aria-current={isActive(n.match) ? "page" : undefined}
                    data-tour={n.href === "/trac-nghiem" ? "nav-quiz" : undefined}
                    className={cn("rounded-lg px-3 py-3 text-base", isActive(n.match) ? "bg-primary-50 font-semibold text-primary-700" : "text-slate-700 hover:bg-slate-50")}
                  >
                    {n.label}
                  </Link>
                ),
              )}
              <div className="pt-1 sm:col-span-2">
                <UiVersionToggle variant="mobile" onAfterToggle={() => setOpen(false)} />
              </div>
            </div>
          </nav>
        )}
      </header>
    </>
  );
}
