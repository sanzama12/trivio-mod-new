"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import {
  LuArrowUpRight,
  LuBadgeCheck,
  LuBookOpen,
  LuChevronRight,
  LuDatabase,
  LuGitCompare,
  LuHeart,
  LuHistory,
  LuKeyRound,
  LuLogOut,
  LuPencil,
  LuSettings,
  LuShieldCheck,
  LuSlidersHorizontal,
  LuSparkles,
  LuUserRound,
} from "react-icons/lu";
import { formatDateVi } from "@/lib/format";
import { ROLE_LABELS } from "@/domain/provinces";
import { useTrovio } from "@/stores/trovio-store";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import type { Combo, MajorGroup, PublicUser, Subject } from "@/domain/types";
import { Avatar } from "@/components/ui/avatar";
import { FieldError, Input, Label } from "@/components/ui/field";
import { ProfileFields, type ProfileFormValue } from "@/components/account/profile-fields";
import { LoginMethods } from "@/components/account/login-methods";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { AcademicDossier } from "./academic-dossier";
import { cn } from "@/lib/cn";

function ResendVerification({ email }: { email: string }) {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState(false);
  return <div className="mt-2 rounded-lg bg-white/10 p-3 text-sm"><p>Email chưa xác thực.</p><button type="button" disabled={busy} className="min-h-11 font-semibold underline" onClick={async () => {
    setBusy(true); setMessage(""); setError(false);
    try {
      const res = await fetch("/api/auth/verify-email/resend", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email }) });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || data.ok !== true) throw new Error(data.message ?? "Không gửi lại được mã.");
      setMessage("Đã yêu cầu gửi lại mã.");
    } catch (e) { setError(true); setMessage(e instanceof Error ? e.message : "Không thể kết nối."); } finally { setBusy(false); }
  }}>{busy ? "Đang gửi…" : "Gửi lại mã"}</button> · <Link href={`/xac-thuc-email?email=${encodeURIComponent(email)}&next=%2Fho-so`} className="font-semibold underline">Nhập mã xác thực</Link>{message && <p role={error ? "alert" : "status"}>{message}</p>}</div>;
}

const NAV = [
  { href: "#hoat-dong", label: "Hoạt động", icon: LuHistory },
  { href: "#tong-quan", label: "Thông tin cơ bản", icon: LuUserRound },
  { href: "#dieu-kien", label: "Học lực & xét tuyển", icon: LuSlidersHorizontal },
  { href: "#dang-nhap", label: "Phương thức đăng nhập", icon: LuKeyRound },
  { href: "#cai-dat", label: "Cài đặt tài khoản", icon: LuSettings },
];

export interface ProfileClientProps {
  user: PublicUser;
  googleConfigured: boolean;
  notice?: { linked?: string; error?: string };
  combos?: Combo[];
  subjects?: Subject[];
  groups?: MajorGroup[];
  majors?: { id: string; name: string; groupId: string }[];
}

export function ProfileClient({
  user,
  googleConfigured,
  notice,
  combos = [],
  subjects = [],
  groups = [],
  majors = [],
}: ProfileClientProps) {
  const router = useRouter();
  const toast = useToast();
  const store = useTrovio();
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [editing, setEditing] = useState(false);
  const [activeNav, setActiveNav] = useState("#hoat-dong");
  const [name, setName] = useState(user.name);
  const [fields, setFields] = useState<ProfileFormValue>({
    gradYear: user.gradYear,
    province: user.province,
    under16: user.under16,
    parentConsent: user.parentConsent,
  });
  const [formError, setFormError] = useState<string | null>(null);
  const [nameError, setNameError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [askDiscard, setAskDiscard] = useState(false);
  const initialFields = { gradYear: user.gradYear, province: user.province, under16: user.under16, parentConsent: user.parentConsent };
  const dirty = name.trim() !== user.name || JSON.stringify(fields) !== JSON.stringify(initialFields);
  const discard = () => {
    setName(user.name);
    setFields(initialFields);
    setFormError(null);
    setNameError(null);
    setEditing(false);
    setAskDiscard(false);
  };

  useEffect(() => {
    if (editing) return;
    setName(user.name);
    setFields({ gradYear: user.gradYear, province: user.province, under16: user.under16, parentConsent: user.parentConsent });
  }, [editing, user]);

  useEffect(() => {
    if (notice?.linked === "google") toast("Đã liên kết tài khoản Google", "success");
  }, [notice?.linked, toast]);

  // Rời trang khi đang sửa dở → trình duyệt hỏi lại.
  useEffect(() => {
    if (!editing || !dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [editing, dirty]);

  const saveProfile = async () => {
    setSaving(true);
    setFormError(null);
    setNameError(null);
    const res = await fetch("/api/account", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: name.trim(), ...fields }),
    }).catch(() => null);
    setSaving(false);
    if (!res) return setFormError("Không lưu được, thử lại sau.");
    const data = await res.json().catch(() => null);
    if (!data?.ok) {
      const message = typeof data?.message === "string" ? data.message : "Không lưu được hồ sơ.";
      if (data?.field === "name") setNameError(message);
      else setFormError(message);
      return;
    }
    setEditing(false);
    toast("Đã cập nhật hồ sơ", "success");
    router.refresh();
  };

  const deleteAccount = async () => {
    if (deleting) return;
    setDeleting(true);
    const res = await fetch("/api/account", { method: "DELETE" }).catch(() => null);
    const data = await res?.json().catch(() => null);
    setDeleting(false);
    if (!res?.ok || data?.ok === false) {
      setConfirmDelete(false);
      return toast(typeof data?.message === "string" ? data.message : "Không xoá được tài khoản, vui lòng thử lại", "warning");
    }
    toast("Đã xoá tài khoản và toàn bộ dữ liệu", "info");
    router.push("/");
    router.refresh();
  };

  const logout = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/");
    router.refresh();
  };

  const missing = [
    user.gradYear == null && "năm tốt nghiệp",
    !user.province && "tỉnh/thành sinh sống",
    !(store.preferences?.strongSubjectIds?.length) && "môn học thế mạnh",
    !(store.preferences?.groupIds?.length || store.profile?.groupIds?.length) && "lĩnh vực yêu thích",
    !(store.preferences?.academicPerformance || store.profile?.academicPerformance || store.preferences?.estimatedScore || store.profile?.admission) && "học lực / điểm dự kiến",
    !(store.preferences?.targetRegions?.length || store.profile?.regions?.length) && "địa điểm học tập",
    !(store.preferences?.budgetMax != null || store.profile?.budgetMax != null) && "mức học phí mong muốn",
  ].filter((item): item is string => Boolean(item));

  const facts: [string, string][] = [
    ["Email", user.email],
    ...(user.role ? [["Vai trò", ROLE_LABELS[user.role]] as [string, string]] : []),
    ...(user.gradYear != null
      ? [["Năm tốt nghiệp THPT", String(user.gradYear)] as [string, string]]
      : []),
    ...(user.province ? [["Tỉnh/thành", user.province] as [string, string]] : []),
    ["Ngày tạo", formatDateVi(user.createdAt)],
    ...(user.lastLoginAt ? [["Đăng nhập gần nhất", formatDateVi(user.lastLoginAt)] as [string, string]] : []),
  ];

  const totalCriteria = 7;
  const profileCompletion = Math.round(((totalCriteria - missing.length) / totalCriteria) * 100);
  const activity = [
    { n: store.saved.length, label: "Chương trình đã lưu", detail: "Xem lại & theo dõi nhanh", href: "/da-luu", icon: LuHeart, accent: "bg-[#57D061] text-[#073A3B]" },
    { n: store.wishlist.length, label: "Nguyện vọng dự kiến", detail: "Sắp xếp thứ tự ưu tiên", href: "/da-luu", icon: LuBookOpen, accent: "bg-[#FF6531] text-white" },
    { n: store.compare.length, label: "Đang so sánh", detail: "Đối chiếu điểm chuẩn & học phí", href: "/so-sanh", icon: LuGitCompare, accent: "bg-[#0F4F50] text-white" },
  ];

  return (
    <div className="mx-auto max-w-6xl">
      {/* Banner hồ sơ phong cách Dungmori: nền teal rừng sâu #073A3B -> #0F4F50 + nhấn xanh lá #57D061 / lime #96D962 */}
      <section className="relative overflow-hidden rounded-3xl border-2 border-[#0F4F50] bg-gradient-to-br from-[#073A3B] via-[#0B4546] to-[#0F4F50] text-white shadow-[0_6px_0_rgba(7,58,59,0.16)]">
        <span aria-hidden className="pointer-events-none absolute -top-20 right-10 size-60 rounded-full border-[32px] border-[#96D962]/10" />
        <span aria-hidden className="pointer-events-none absolute -right-12 -bottom-16 size-48 rounded-full bg-[#57D061]/15 blur-2xl" />
        <div className="relative flex flex-col gap-5 p-6 sm:flex-row sm:items-center sm:p-8">
          <div className="shrink-0 rounded-2xl border-2 border-[#96D962]/60 bg-white p-1.5 shadow-lg">
            <Avatar name={user.name} src={user.avatarUrl} className="size-20 rounded-xl text-2xl sm:size-24" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-[11px] font-extrabold tracking-wider text-[#96D962] uppercase ring-1 ring-white/15">
              Không gian cá nhân
            </div>
            <h1 className="mt-2 truncate text-2xl font-black tracking-tight sm:text-4xl">{user.name}</h1>
            <p className="mt-1 truncate text-sm text-[#D3EBE6]">{user.email}</p>
            <div className="mt-3.5 flex flex-wrap items-center gap-2">
              {!user.verified && <ResendVerification email={user.email} />}
              {user.verified && (
                <span className="inline-flex items-center gap-1.5 rounded-full border border-[#57D061]/40 bg-[#57D061]/20 px-3 py-1 text-xs font-bold text-[#E8FFD4]">
                  <LuBadgeCheck className="size-4 text-[#96D962]" aria-hidden /> Email đã xác thực
                </span>
              )}
              {user.role && (
                <span className="rounded-full bg-[#96D962] px-3 py-1 text-xs font-extrabold text-[#073A3B]">
                  {ROLE_LABELS[user.role]}
                </span>
              )}
              <span className="rounded-full border border-white/20 bg-white/10 px-3 py-1 text-xs font-semibold text-white">
                Hoàn thiện {profileCompletion}%
              </span>
            </div>
          </div>
          <div className="flex flex-wrap gap-2.5 sm:flex-col sm:items-end lg:flex-row">
            {!editing && (
              <button
                type="button"
                onClick={() => setEditing(true)}
                className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-[#57D061] px-4 py-2.5 text-sm font-extrabold text-[#073A3B] shadow-[0_3px_0_#41A336] transition hover:-translate-y-0.5 hover:bg-[#96D962]"
              >
                <LuPencil className="size-4" aria-hidden /> Chỉnh sửa hồ sơ
              </button>
            )}
            <button
              type="button"
              onClick={logout}
              className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-white/25 bg-white/10 px-4 py-2.5 text-sm font-bold text-white transition hover:bg-white/20"
            >
              <LuLogOut className="size-4" aria-hidden /> Đăng xuất
            </button>
          </div>
        </div>
      </section>

      <div className="mt-7 grid items-start gap-6 lg:grid-cols-[268px_minmax(0,1fr)]">
        <aside className="space-y-4 lg:sticky lg:top-24">
          <nav aria-label="Mục hồ sơ" className="overflow-hidden rounded-[22px] border-[1.5px] border-[#CFDFE2] bg-white p-2.5 shadow-[0_4px_0_rgba(7,58,59,0.05)]">
            {NAV.map((n) => {
              const active = activeNav === n.href;
              return (
                <a
                  key={n.href}
                  href={n.href}
                  onClick={() => setActiveNav(n.href)}
                  className={cn(
                    "group flex items-center gap-3 rounded-xl px-3 py-3 text-sm font-bold transition-colors",
                    active
                      ? "bg-[#F7FFF0] text-[#073A3B]"
                      : "text-[#4A6B6E] hover:bg-[#F3F9FA] hover:text-[#073A3B]",
                  )}
                >
                  <span
                    className={cn(
                      "flex size-8 shrink-0 items-center justify-center rounded-lg transition-colors",
                      active
                        ? "bg-[#57D061] text-[#073A3B]"
                        : "bg-[#E9F3F4] text-[#0F4F50] group-hover:bg-[#E8FFD4] group-hover:text-[#287E29]",
                    )}
                  >
                    <n.icon className="size-4" aria-hidden />
                  </span>
                  <span className="min-w-0 flex-1">{n.label}</span>
                  <LuChevronRight
                    className={cn("size-4 transition-transform", active ? "text-[#41A336] translate-x-0.5" : "text-slate-300")}
                    aria-hidden
                  />
                </a>
              );
            })}
          </nav>

          <div className="rounded-[22px] border-[1.5px] border-[#CFDFE2] bg-white p-5 shadow-[0_4px_0_rgba(7,58,59,0.05)]">
            <div className="flex items-center justify-between gap-3">
              <p className="text-sm font-extrabold text-[#073A3B]">Tiến độ hồ sơ</p>
              <span className="rounded-full bg-[#E8FFD4] px-2.5 py-0.5 text-xs font-extrabold text-[#287E29]">
                {profileCompletion}%
              </span>
            </div>
            <div className="mt-3 h-2.5 overflow-hidden rounded-full bg-[#E9F3F4]">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#57D061] to-[#96D962] transition-all duration-300"
                style={{ width: `${profileCompletion}%` }}
              />
            </div>
            <p className="mt-3 text-xs leading-relaxed text-[#4A6B6E]">
              {missing.length
                ? `Bổ sung ${missing.slice(0, 2).join(", ")}${missing.length > 2 ? ` và ${missing.length - 2} mục khác` : ""} để gợi ý sát hơn.`
                : "Hồ sơ đã đầy đủ thông tin để Trovio đối chiếu và gợi ý chuẩn xác."}
            </p>
          </div>

          {user.admin && (
            <Link
              href="/quan-tri"
              className="flex items-center justify-between gap-3 rounded-[22px] border-2 border-[#0F4F50] bg-[#073A3B] p-4 text-sm font-extrabold text-white shadow-[0_4px_0_rgba(7,58,59,0.16)] transition hover:-translate-y-0.5 hover:bg-[#0F4F50]"
            >
              <span className="flex items-center gap-2.5">
                <span className="flex size-8 items-center justify-center rounded-lg bg-[#96D962] text-[#073A3B]">
                  <LuDatabase className="size-4" aria-hidden />
                </span>
                Mở trang quản trị
              </span>
              <LuArrowUpRight className="size-4 text-[#96D962]" aria-hidden />
            </Link>
          )}
        </aside>

        <div className="min-w-0 space-y-6">
          {/* Hoạt động nhanh 3 ô cân đối */}
          <section id="hoat-dong" className="scroll-mt-24">
            <div className="grid gap-3.5 sm:grid-cols-3">
              {activity.map((item) => (
                <Link
                  key={item.label}
                  href={item.href}
                  className="group flex flex-col justify-between rounded-[20px] border-[1.5px] border-[#CFDFE2] bg-white p-4.5 shadow-[0_3px_0_rgba(7,58,59,0.05)] transition-all duration-200 hover:-translate-y-1 hover:border-[#57D061] hover:bg-[#F7FFF0]/60 hover:shadow-[0_10px_24px_rgba(7,58,59,0.08)]"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className={cn("flex size-10 items-center justify-center rounded-xl", item.accent)}>
                      <item.icon className="size-4.5" aria-hidden />
                    </span>
                    <LuArrowUpRight className="size-4 text-[#67878A] transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[#073A3B]" aria-hidden />
                  </div>
                  <div className="mt-4">
                    <p className="text-3xl font-black tracking-tight text-[#073A3B] tabular-nums">{store.hydrated ? item.n : "–"}</p>
                    <p className="mt-1 text-sm font-bold text-[#073A3B]">{item.label}</p>
                    <p className="text-xs text-[#4A6B6E]">{item.detail}</p>
                  </div>
                </Link>
              ))}
            </div>
          </section>

          <section id="tong-quan" className="scroll-mt-24 overflow-hidden rounded-[22px] border-[1.5px] border-[#CFDFE2] bg-white shadow-[0_4px_0_rgba(7,58,59,0.05)]">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E9F3F4] bg-[#F7FFF0]/70 px-5 py-4 sm:px-6">
              <div className="flex items-center gap-3">
                <span className="flex size-10 items-center justify-center rounded-xl bg-[#E8FFD4] text-[#287E29]">
                  <LuUserRound className="size-5" aria-hidden />
                </span>
                <div>
                  <h2 className="text-lg font-extrabold tracking-tight text-[#073A3B]">Thông tin cơ bản</h2>
                  <p className="text-xs text-[#4A6B6E]">Thông tin tài khoản và khu vực ưu tiên của bạn</p>
                </div>
              </div>
              {!editing && (
                <button
                  type="button"
                  onClick={() => setEditing(true)}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-[#CFDFE2] bg-white px-3.5 py-2 text-xs font-bold text-[#0F4F50] transition hover:border-[#57D061] hover:bg-[#F7FFF0]"
                >
                  Chỉnh sửa <LuPencil className="size-3.5" aria-hidden />
                </button>
              )}
            </div>
            <div className="p-5 sm:p-6">
              {editing ? (
                <div className="space-y-5">
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                      <Label htmlFor="pf-name">Họ và tên</Label>
                      <Input id="pf-name" value={name} onChange={(e) => (setName(e.target.value), setNameError(null))} autoComplete="name" invalid={!!nameError} />
                      <FieldError>{nameError}</FieldError>
                    </div>
                    <div>
                      <Label htmlFor="pf-email">Email</Label>
                      <Input id="pf-email" value={user.email} disabled readOnly />
                      <p className="mt-1 text-xs text-slate-600">Email được dùng chung cho mọi phương thức đăng nhập.</p>
                    </div>
                  </div>
                  <ProfileFields value={fields} onChange={(v) => (setFields(v), setFormError(null))} error={formError} />
                  <div className="flex flex-wrap justify-end gap-2 border-t border-slate-100 pt-5">
                    <Button variant="ghost" size="sm" onClick={() => (dirty ? setAskDiscard(true) : setEditing(false))} disabled={saving}>Huỷ</Button>
                    <Button size="sm" onClick={saveProfile} disabled={saving || !dirty}>{saving ? "Đang lưu…" : "Lưu thay đổi"}</Button>
                  </div>
                  <ConfirmDialog
                    open={askDiscard}
                    tone="warning"
                    title="Chưa lưu thay đổi"
                    confirmLabel="Lưu thay đổi"
                    cancelLabel="Huỷ"
                    secondary={{ label: "Không lưu", onClick: discard }}
                    onCancel={() => setAskDiscard(false)}
                    onConfirm={() => (setAskDiscard(false), void saveProfile())}
                  >
                    Bạn vừa thay đổi thông tin hồ sơ nhưng chưa lưu lại. Bạn có muốn lưu trước khi thoát?
                  </ConfirmDialog>
                </div>
              ) : (
                <>
                  <dl className="grid gap-3 sm:grid-cols-2">
                    {facts.map(([k, v], index) => (
                      <div key={k} className="min-w-0 rounded-2xl border border-[#DDEBED] bg-[#F3F9FA]/75 px-4 py-3.5">
                        <dt className="flex items-center gap-2 text-xs font-bold text-[#4A6B6E]">
                          <span className={cn("size-2 rounded-full", index % 3 === 0 ? "bg-[#FF6531]" : index % 3 === 1 ? "bg-[#57D061]" : "bg-[#0F4F50]")} aria-hidden /> {k}
                        </dt>
                        <dd className="mt-1.5 truncate font-bold text-[#073A3B]">{v}</dd>
                      </div>
                    ))}
                  </dl>
                  {missing.length > 0 && (
                    <div className="mt-4 flex items-start gap-3 rounded-2xl border border-[#FFC7A6] bg-[#FFF4EE] p-4 text-sm text-[#073A3B]">
                      <LuSparkles className="mt-0.5 size-5 shrink-0 text-[#FF6531]" aria-hidden />
                      <p>Hồ sơ còn thiếu <strong>{missing.join(", ")}</strong>. Bổ sung để Trovio cá nhân hoá gợi ý sát hơn.</p>
                    </div>
                  )}
                  {user.under16 && (
                    <p className="mt-3 flex items-center gap-2 text-sm text-[#4A6B6E]"><LuShieldCheck className="size-4 text-[#41A336]" aria-hidden /> Đã ghi nhận dưới 16 tuổi{user.parentConsent ? ", có đồng ý của cha mẹ hoặc người giám hộ" : ""}.</p>
                  )}
                </>
              )}
            </div>
          </section>

          <AcademicDossier
            combos={combos}
            subjects={subjects}
            groups={groups}
            majors={majors}
            userProvince={user.province}
          />

          <LoginMethods user={user} googleConfigured={googleConfigured} error={notice?.error} />

          <section id="cai-dat" className="scroll-mt-24 rounded-[22px] border-[1.5px] border-danger-200 bg-danger-50/50 p-5 shadow-xs sm:p-6">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="max-w-2xl">
                <p className="text-xs font-extrabold tracking-wide text-danger-700 uppercase">Vùng nguy hiểm</p>
                <h2 className="mt-1 text-lg font-extrabold text-[#073A3B]">Xoá tài khoản</h2>
                <p className="mt-1 max-w-prose text-sm leading-relaxed text-[#4A6B6E]">Xoá vĩnh viễn tài khoản và toàn bộ dữ liệu. Hành động này không thể hoàn tác.</p>
              </div>
              <Button variant="danger" size="sm" onClick={() => setConfirmDelete(true)} disabled={deleting}>Xoá tài khoản</Button>
            </div>
            <ConfirmDialog
              open={confirmDelete}
              tone="danger"
              title="Xoá tài khoản"
              confirmLabel={deleting ? "Đang xoá…" : "Xác nhận xoá"}
              onCancel={() => { if (!deleting) setConfirmDelete(false); }}
              onConfirm={() => void deleteAccount()}
            >
              Xoá vĩnh viễn tài khoản {user.email}, hồ sơ, danh sách đã lưu, nguyện vọng và kết quả trắc nghiệm. Không hoàn tác được.
            </ConfirmDialog>
          </section>
        </div>
      </div>
    </div>
  );
}
