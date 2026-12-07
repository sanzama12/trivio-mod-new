"use client";

/** A08 — danh sách người dùng: lọc vai trò/trạng thái/ngày đăng ký, xem chi tiết, khoá/mở khoá, xoá (gõ lại email), thêm người dùng. */
import { useEffect, useState } from "react";
import { LuEye, LuLock, LuLockOpen, LuPlus, LuSearch, LuTrash2 } from "@/components/ui/icons";
import type { AdminUserRow } from "@/services/user-admin.service";
import { Avatar } from "@/components/ui/avatar";
import { Badge, type BadgeTone } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useRouter } from "next/navigation";
import { cn } from "@/lib/cn";
import { Dialog, Drawer, Pager } from "./overlay";
import { useAdminPost } from "./use-admin-post";
import { ago, fmtDate, inputCls, Panel, selectCls, td, th } from "./ui";

type Detail = { user: { id: string; email: string; verified: boolean; hasPassword: boolean; hasGoogle: boolean; gradYear: number | null; province: string | null; under16: boolean }; usage: { favoriteSchools: number; favoriteMajors: number; hasScores: boolean } };

const STATUS: Record<AdminUserRow["status"], { label: string; tone: BadgeTone }> = {
  active: { label: "Hoạt động", tone: "success" },
  unverified: { label: "Chưa xác thực", tone: "accent" },
  locked: { label: "Bị khóa", tone: "danger" },
};

function roleBadge(r: AdminUserRow): { label: string; tone: BadgeTone } {
  if (r.admin) return { label: "Admin", tone: "danger" };
  return { label: "User", tone: "primary" };
}

export function UserManager({ rows, total, filters, meId, initialStatus }: {
  rows: AdminUserRow[]; total: number; filters: { q?: string; role?: string; since?: string; page?: string; status?: string }; meId: string; initialStatus: string;
}) {
  const router = useRouter();
  const [now] = useState(() => Date.now());
  const { post, busy } = useAdminPost();
  const [q, setQ] = useState(filters.q ?? "");
  const [role, setRole] = useState(filters.role ?? "");
  const [status, setStatus] = useState(initialStatus);
  useEffect(() => setStatus(initialStatus), [initialStatus]);
  const [since, setSince] = useState(filters.since ?? "");
  const [page, setPage] = useState(Math.max(1, parseInt(filters.page ?? "1",10)||1));
  useEffect(() => setPage((current) => Math.min(current, Math.max(1, Math.ceil(total / 10)))), [total]);
  const [view, setView] = useState<AdminUserRow | null>(null);
  const [detail, setDetail] = useState<Detail | null>(null);
  const [lockTarget, setLockTarget] = useState<AdminUserRow | null>(null);
  const [delTarget, setDelTarget] = useState<AdminUserRow | null>(null);
  const [roleTarget, setRoleTarget] = useState<AdminUserRow | null>(null);
  const [delConfirm, setDelConfirm] = useState("");
  const [delErr, setDelErr] = useState<string | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [form, setForm] = useState({ name: "", email: "" });
  const [formErr, setFormErr] = useState<{ field?: string; message?: string } | null>(null);
  useEffect(() => {
    const restore = () => {
      const params = new URLSearchParams(window.location.search);
      setQ(params.get("q") ?? "");
      setRole(params.get("role") ?? "");
      setStatus(params.get("status") ?? "");
      setSince(params.get("since") ?? "");
      setPage(Math.max(1,parseInt(params.get("page") ?? "1",10)||1));
    };
    window.addEventListener("popstate",restore);
    return () => window.removeEventListener("popstate",restore);
  }, []);
  useEffect(() => {
    const next = new URLSearchParams();
    if (q) next.set("q",q);
    if (role) next.set("role",role);
    if (status) next.set("status",status);
    if (since) next.set("since",since);
    if (page > 1) next.set("page",String(page));
    const timer = setTimeout(() => {
      if (window.location.search.slice(1) !== next.toString()) router.replace(`/quan-tri/nguoi-dung?${next}`, {scroll:false});
    },300);
    return () => clearTimeout(timer);
  }, [q,role,status,since,page,router]);
  const pg = { slice: rows, page, pageCount: Math.max(1, Math.ceil(total/10)), from: rows.length ? (page-1)*10+1 : 0, to: Math.min(page*10,total) };

  const openView = async (r: AdminUserRow) => {
    setView(r);
    setDetail(null);
    const res = await fetch(`/api/admin/users/${encodeURIComponent(r.id)}`, { cache: "no-store" });
    if (res.ok) setDetail((await res.json()) as Detail);
  };
  const act = async (r: AdminUserRow, body: Record<string, unknown>, success: string) => {
    const res = await post(`/api/admin/users/${encodeURIComponent(r.id)}`, body, { success });
    return res;
  };

  return (
    <>
      <Panel className="flex flex-wrap items-center gap-3 p-4 sm:p-5">
        <label className="relative min-w-[220px] flex-1">
          <span className="sr-only">Tìm theo tên, email</span>
          <LuSearch className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-slate-400" aria-hidden />
          <input type="search" value={q} onChange={(e) => (setQ(e.target.value), setPage(1))} placeholder="Tìm theo tên, email…" className={`${inputCls} pl-9`} />
        </label>
        <select aria-label="Vai trò" className={selectCls} value={role} onChange={(e) => (setRole(e.target.value), setPage(1))}>
          <option value="">Vai trò: Tất cả</option>
          <option value="user">User</option>
          <option value="admin">Admin</option>
        </select>
        <select aria-label="Trạng thái" className={selectCls} value={status} onChange={(e) => (setStatus(e.target.value), setPage(1))}>
          <option value="">Trạng thái: Tất cả</option>
          <option value="active">Hoạt động</option>
          <option value="unverified">Chưa xác thực</option>
          <option value="locked">Bị khóa</option>
        </select>
        <select aria-label="Ngày đăng ký" className={selectCls} value={since} onChange={(e) => (setSince(e.target.value), setPage(1))}>
          <option value="">Ngày đăng ký: Tất cả</option>
          <option value="7">7 ngày qua</option>
          <option value="30">30 ngày qua</option>
          <option value="month">Tháng này</option>
        </select>
        <Button onClick={() => (setFormErr(null), setForm({ name: "", email: "" }), setCreateOpen(true))}>
          <LuPlus className="size-4" aria-hidden /> Thêm người dùng
        </Button>
      </Panel>

      <Panel className="overflow-hidden">
        <div className="relative overflow-x-auto">
          <table className="w-full min-w-[960px]">
            <thead className="bg-slate-50">
              <tr>
                <th className={th}>Tên người dùng</th>
                <th className={th}>Email</th>
                <th className={th}>Vai trò</th>
                <th className={th}>Ngày đăng ký</th>
                <th className={th}>Truy cập cuối</th>
                <th className={th}>Trạng thái</th>
                <th className={`${th} text-right`}>Hành động</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {pg.slice.length === 0 && (
                <tr>
                  <td colSpan={7} className="px-4 py-10 text-center text-sm text-slate-500">
                    Không có người dùng nào khớp bộ lọc.
                  </td>
                </tr>
              )}
              {pg.slice.map((r) => {
                const rb = roleBadge(r);
                return (
                  <tr key={r.id}>
                    <td className={td}>
                      <span className="flex items-center gap-3">
                        <Avatar name={r.name} className="size-8 text-xs" />
                        <span className="font-semibold text-slate-900">{r.name}</span>
                        {r.id === meId && <span className="text-xs text-slate-400">(bạn)</span>}
                      </span>
                    </td>
                    <td className={`${td} max-w-[200px] truncate text-slate-500`} title={r.email}>
                      {r.email}
                    </td>
                    <td className={td}>
                      <Badge tone={rb.tone}>{rb.label}</Badge>
                    </td>
                    <td className={`${td} text-slate-500 tabular-nums`}>{fmtDate(r.createdAt)}</td>
                    <td className={`${td} text-slate-500`}>{ago(r.lastLoginAt, now)}</td>
                    <td className={td}>
                      <Badge tone={STATUS[r.status].tone}>{STATUS[r.status].label}</Badge>
                      {r.lockNote && <span className="mt-1 block max-w-36 text-xs text-slate-600">{r.lockNote}</span>}
                    </td>
                    <td className={`${td} text-right whitespace-nowrap`}>
                      <button type="button" onClick={() => openView(r)} className="rounded-md p-1.5 text-primary-600 hover:bg-primary-50" aria-label={`Xem ${r.name}`}>
                        <LuEye className="size-4" aria-hidden />
                      </button>
                      <button type="button" disabled={r.id === meId || (r.admin && r.status !== "locked")} onClick={() => setLockTarget(r)} className="rounded-md p-1.5 text-accent-700 hover:bg-accent-50 disabled:opacity-30" aria-label={r.status === "locked" ? `Mở khoá ${r.name}` : `Khoá ${r.name}`}>
                        {r.status === "locked" ? <LuLockOpen className="size-4" aria-hidden /> : <LuLock className="size-4" aria-hidden />}
                      </button>
                      <button type="button" disabled={r.id === meId || r.admin} onClick={() => (setDelTarget(r), setDelConfirm(""), setDelErr(null))} className="rounded-md p-1.5 text-danger-600 hover:bg-danger-50 disabled:opacity-30" aria-label={`Xoá ${r.name}`}>
                        <LuTrash2 className="size-4" aria-hidden />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <Pager page={pg.page} pageCount={pg.pageCount} onChange={setPage} total={total} from={pg.from} to={pg.to} unit="người dùng" />
      </Panel>

      <Drawer open={!!view} onClose={() => setView(null)} title={view?.name ?? ""} subtitle={view?.email}>
        {view && (
          <div className="space-y-5 text-sm">
            <dl className="grid grid-cols-2 gap-x-4 gap-y-3">
              <div>
                <dt className="text-xs text-slate-500">Vai trò</dt>
                <dd className="mt-0.5 font-semibold text-slate-900">{roleBadge(view).label}</dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Trạng thái</dt>
                <dd className="mt-0.5">
                  <Badge tone={STATUS[view.status].tone}>{STATUS[view.status].label}</Badge>
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Ngày đăng ký</dt>
                <dd className="mt-0.5 text-slate-900">{fmtDate(view.createdAt)}</dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Truy cập cuối</dt>
                <dd className="mt-0.5 text-slate-900">{ago(view.lastLoginAt, now)}</dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Đăng nhập bằng</dt>
                <dd className="mt-0.5 text-slate-900">{detail ? [detail.user.hasPassword && "Mật khẩu", detail.user.hasGoogle && "Google"].filter(Boolean).join(" + ") || "Chưa đặt mật khẩu" : "…"}</dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Tỉnh/thành · Năm tốt nghiệp</dt>
                <dd className="mt-0.5 text-slate-900">{detail ? `${detail.user.province ?? "—"} · ${detail.user.gradYear ?? "—"}` : "…"}</dd>
              </div>
            </dl>
            {detail && (
              <div className="rounded-xl bg-slate-50 p-4">
                <p className="text-xs font-semibold tracking-wide text-slate-500 uppercase">Mức sử dụng (không hiện dữ liệu cá nhân chi tiết)</p>
                <p className="mt-2 text-slate-700">
                  {detail.usage.favoriteSchools} trường yêu thích · {detail.usage.favoriteMajors} ngành yêu thích · {detail.usage.hasScores ? "đã" : "chưa"} nhập điểm
                </p>
              </div>
            )}
            <div className="rounded-xl border border-slate-200 p-4">
              <p className="text-sm font-semibold text-slate-900">Vai trò: {view.admin ? "Quản trị viên" : "Học sinh"}</p>
              <p className="mt-1 text-xs text-slate-600">
                {view.id === meId ? "Bạn không thể tự đổi vai trò của mình." : view.admin ? "Hạ xuống học sinh sẽ đăng xuất mọi thiết bị của tài khoản này." : "Quản trị viên xem và sửa được toàn bộ dữ liệu. Chỉ cấp cho tài khoản đã xác thực email."}
              </p>
              <Button className="mt-3" variant="outline" size="sm" disabled={busy || view.id === meId} onClick={() => setRoleTarget(view)}>
                {view.admin ? "Hạ xuống học sinh" : "Cấp quyền quản trị"}
              </Button>
            </div>
            <Button variant="outline" size="sm" disabled={busy} onClick={() => act(view, { action: "invite" }, "Đã gửi email đặt lại mật khẩu.")}>
              Gửi link đặt lại mật khẩu
            </Button>
          </div>
        )}
      </Drawer>

      <Dialog
        open={!!roleTarget}
        onClose={() => setRoleTarget(null)}
        title={roleTarget?.admin ? "Hạ xuống học sinh?" : "Cấp quyền quản trị?"}
        subtitle={roleTarget?.email}
        footer={
          <>
            <Button variant="outline" onClick={() => setRoleTarget(null)}>Hủy</Button>
            <Button
              disabled={busy}
              onClick={async () => {
                const r = roleTarget;
                setRoleTarget(null);
                if (!r) return;
                const res = await act(r, { action: "set-role", role: r.admin ? "user" : "admin" }, r.admin ? "Đã hạ xuống học sinh." : "Đã cấp quyền quản trị.");
                if (res.ok) setView(null);
              }}
            >
              Xác nhận
            </Button>
          </>
        }
      >
        <p className="text-sm text-slate-600">
          {roleTarget?.admin ? "Tài khoản sẽ mất quyền vào khu quản trị và bị đăng xuất khỏi mọi thiết bị." : "Tài khoản sẽ vào được khu quản trị và sửa được toàn bộ dữ liệu của hệ thống."}
        </p>
      </Dialog>

      <Dialog
        open={!!lockTarget}
        onClose={() => setLockTarget(null)}
        title={lockTarget?.status === "locked" ? "Mở khoá tài khoản?" : "Khoá tài khoản?"}
        subtitle={lockTarget?.email}
        footer={
          <>
            <Button variant="outline" onClick={() => setLockTarget(null)}>
              Hủy
            </Button>
            <Button
              variant={lockTarget?.status === "locked" ? "primary" : "danger"}
              disabled={busy}
              onClick={async () => {
                const r = lockTarget;
                setLockTarget(null);
                if (r) await act(r, { action: r.status === "locked" ? "unlock" : "lock" }, r.status === "locked" ? "Đã mở khoá tài khoản." : "Đã khoá tài khoản và đăng xuất mọi thiết bị.");
              }}
            >
              {lockTarget?.status === "locked" ? "Mở khoá" : "Khoá tài khoản"}
            </Button>
          </>
        }
      >
        <p className="text-sm text-slate-600">
          {lockTarget?.status === "locked" ? "Người dùng đăng nhập lại được ngay. Bộ đếm 5 lần nhập sai được đặt lại." : "Người dùng bị đăng xuất khỏi mọi thiết bị và không đăng nhập được (kể cả bằng Google) cho tới khi mở khoá. Dữ liệu được giữ nguyên."}
        </p>
      </Dialog>

      <Dialog
        open={!!delTarget}
        onClose={() => setDelTarget(null)}
        title="Xác nhận xoá tài khoản"
        subtitle={delTarget?.email}
        footer={
          <>
            <Button variant="outline" onClick={() => setDelTarget(null)}>
              Hủy
            </Button>
            <Button
              variant="danger"
              disabled={busy || delConfirm.trim().toLowerCase() !== delTarget?.email.toLowerCase()}
              onClick={async () => {
                if (!delTarget) return;
                const res = await act(delTarget, { action: "delete", confirm: delConfirm }, "Đã xoá tài khoản.");
                if (res.ok) setDelTarget(null);
                else setDelErr(res.message ?? "Không xoá được.");
              }}
            >
              Xoá vĩnh viễn
            </Button>
          </>
        }
      >
        <p className="text-sm text-slate-600">Xoá vĩnh viễn tài khoản cùng hồ sơ học tập, kết quả trắc nghiệm, danh sách yêu thích và thông báo. Không thể hoàn tác.</p>
        <label htmlFor="del-confirm" className="mt-4 block text-sm font-semibold text-slate-800">
          Nhập lại email để xác nhận
        </label>
        <input id="del-confirm" data-autofocus className={cn(inputCls, "mt-1.5")} value={delConfirm} onChange={(e) => setDelConfirm(e.target.value)} placeholder={delTarget?.email} autoComplete="off" />
        {delErr && <p className="mt-1 text-xs text-danger-700">{delErr}</p>}
      </Dialog>

      <Drawer
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Thêm người dùng"
        subtitle="Người dùng nhận email để tự đặt mật khẩu (link có hạn 30 phút)"
        footer={
          <>
            <Button variant="outline" onClick={() => setCreateOpen(false)}>
              Hủy
            </Button>
            <Button
              disabled={busy}
              onClick={async () => {
                const res = await post("/api/admin/users", form, { success: "Đã tạo tài khoản và gửi email đặt mật khẩu." });
                if (res.ok) setCreateOpen(false);
                else setFormErr({ field: res.field, message: res.message });
              }}
            >
              Tạo tài khoản
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          {formErr && !formErr.field && <p className="rounded-lg bg-danger-50 px-3 py-2 text-sm text-danger-700">{formErr.message}</p>}
          <div>
            <label htmlFor="u-name" className="text-sm font-semibold text-slate-800">
              Họ tên <span className="text-danger-600">*</span>
            </label>
            <input id="u-name" data-autofocus maxLength={60} className={cn(inputCls, "mt-1.5", formErr?.field === "name" && "!border-danger-500")} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
            {formErr?.field === "name" && <p className="mt-1 text-xs text-danger-700">{formErr.message}</p>}
          </div>
          <div>
            <label htmlFor="u-email" className="text-sm font-semibold text-slate-800">
              Email <span className="text-danger-600">*</span>
            </label>
            <input id="u-email" type="email" maxLength={120} className={cn(inputCls, "mt-1.5", formErr?.field === "email" && "!border-danger-500")} value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
            {formErr?.field === "email" && <p className="mt-1 text-xs text-danger-700">{formErr.message}</p>}
          </div>
        </div>
      </Drawer>
    </>
  );
}
