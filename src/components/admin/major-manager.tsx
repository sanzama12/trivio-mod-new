"use client";

/** A03 — danh mục ngành: lọc theo nhóm/trạng thái, thêm/sửa ngành, duyệt / tạm ẩn / xoá hẳn / xoá hàng loạt. */
import Link from "next/link";
import { useMemo, useState } from "react";
import { LuCheck, LuEyeOff, LuPencil, LuPlus, LuSearch, LuTrash2 } from "@/components/ui/icons";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { normalizeVi } from "@/lib/text";
import { cn } from "@/lib/cn";
import { Dialog, Drawer, Pager, paginate } from "./overlay";
import { useAdminPost } from "./use-admin-post";
import { inputCls, Panel, selectCls, td, th } from "./ui";

export interface MajorItem {
  id: string;
  slug: string;
  code: string;
  name: string;
  groupId: string;
  groupName: string;
  summary: string;
  programs: number;
  hidden: boolean;
}

type Form = { id?: string; code: string; name: string; groupId: string; summary: string };

export function MajorManager({ rows, groups }: { rows: MajorItem[]; groups: { id: string; name: string }[] }) {
  const { post, busy } = useAdminPost();
  const [q, setQ] = useState("");
  const [group, setGroup] = useState("");
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [form, setForm] = useState<Form | null>(null);
  const [err, setErr] = useState<{ field?: string; message?: string } | null>(null);
  const [confirmHide, setConfirmHide] = useState<MajorItem | null>(null);
  const [removing, setRemoving] = useState<MajorItem | null>(null);
  const [confirmBulkDelete, setConfirmBulkDelete] = useState(false);
  const [clearAllOpen, setClearAllOpen] = useState(false);
  const [clearConfirmText, setClearConfirmText] = useState("");
  const [clearError, setClearError] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const nq = normalizeVi(q.trim());
    return rows.filter(
      (r) =>
        (!nq || normalizeVi(`${r.code} ${r.name}`).includes(nq)) &&
        (!group || r.groupId === group) &&
        (!status || (status === "pending") === r.hidden),
    );
  }, [rows, q, group, status]);
  const pg = paginate(filtered, page, 8);
  const allOnPage = pg.slice.length > 0 && pg.slice.every((r) => selected.has(r.id));

  const open = (r?: MajorItem) => {
    setErr(null);
    setForm(
      r
        ? { id: r.id, code: r.code, name: r.name, groupId: r.groupId, summary: r.summary }
        : { code: "", name: "", groupId: "", summary: "" },
    );
  };
  const save = async () => {
    if (!form) return;
    const res = await post(
      "/api/admin/catalog",
      { entity: "major", action: "save", data: form },
      { success: form.id ? "Đã lưu ngành." : "Đã thêm ngành (đang chờ duyệt)." },
    );
    if (res.ok) setForm(null);
    else setErr({ field: res.field, message: res.message });
  };
  const fieldErr = (f: string) => (err?.field === f ? <p className="mt-1 text-xs text-danger-700">{err.message}</p> : null);

  return (
    <>
      <Panel className="flex flex-wrap items-center gap-3 p-4 sm:p-5">
        <label className="relative min-w-[220px] flex-1">
          <span className="sr-only">Tìm theo tên hoặc mã ngành</span>
          <LuSearch className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-slate-400" aria-hidden />
          <input
            type="search"
            value={q}
            onChange={(e) => (setQ(e.target.value), setPage(1))}
            placeholder="Tìm theo tên hoặc mã ngành…"
            className={`${inputCls} pl-9`}
          />
        </label>
        <select aria-label="Nhóm ngành" className={selectCls} value={group} onChange={(e) => (setGroup(e.target.value), setPage(1))}>
          <option value="">Nhóm ngành: Tất cả</option>
          {groups.map((g) => (
            <option key={g.id} value={g.id}>
              {g.name}
            </option>
          ))}
        </select>
        <select aria-label="Trạng thái" className={selectCls} value={status} onChange={(e) => (setStatus(e.target.value), setPage(1))}>
          <option value="">Trạng thái: Tất cả</option>
          <option value="approved">Đã duyệt</option>
          <option value="pending">Chờ duyệt</option>
        </select>
        {rows.length > 0 && (
          <Button
            variant="danger"
            onClick={() => {
              setClearAllOpen(true);
              setClearConfirmText("");
              setClearError(null);
            }}
          >
            <LuTrash2 className="size-4" aria-hidden /> Xoá toàn bộ ngành
          </Button>
        )}
        <Button onClick={() => open()}>
          <LuPlus className="size-4" aria-hidden /> Thêm ngành mới
        </Button>
      </Panel>

      {selected.size > 0 && (
        <div className="flex flex-wrap items-center gap-3 rounded-xl bg-primary-50 px-4 py-2.5 text-sm">
          <span className="font-semibold text-primary-800">{selected.size} ngành đã chọn</span>
          <Button size="sm" variant="danger" disabled={busy} onClick={() => setConfirmBulkDelete(true)}>
            <LuTrash2 className="size-3.5" aria-hidden /> Xoá đã chọn
          </Button>
          <button type="button" className="text-sm text-slate-600 hover:underline" onClick={() => setSelected(new Set())}>
            Bỏ chọn
          </button>
        </div>
      )}

      <Panel className="overflow-hidden">
        <div className="relative overflow-x-auto">
          <table className="w-full min-w-[880px]">
            <thead className="bg-slate-50">
              <tr>
                <th className={`${th} w-10`}>
                  <input
                    type="checkbox"
                    aria-label="Chọn tất cả ngành trên trang"
                    className="size-4 accent-primary-600"
                    checked={allOnPage}
                    onChange={() =>
                      setSelected((s) => {
                        const n = new Set(s);
                        pg.slice.forEach((r) => (allOnPage ? n.delete(r.id) : n.add(r.id)));
                        return n;
                      })
                    }
                  />
                </th>
                <th className={th}>Mã ngành</th>
                <th className={th}>Tên ngành</th>
                <th className={th}>Nhóm ngành</th>
                <th className={th}>Mô tả tóm tắt</th>
                <th className={`${th} text-center`}>Số CTĐT</th>
                <th className={th}>Trạng thái</th>
                <th className={`${th} text-right`}>Hành động</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {pg.slice.length === 0 && (
                <tr>
                  <td colSpan={8} className="px-4 py-10 text-center text-sm text-slate-500">
                    Không có ngành nào khớp bộ lọc.
                  </td>
                </tr>
              )}
              {pg.slice.map((r) => (
                <tr key={r.id}>
                  <td className={td}>
                    <input
                      type="checkbox"
                      aria-label={`Chọn ${r.name}`}
                      className="size-4 accent-primary-600"
                      checked={selected.has(r.id)}
                      onChange={() =>
                        setSelected((s) => {
                          const n = new Set(s);
                          if (n.has(r.id)) n.delete(r.id);
                          else n.add(r.id);
                          return n;
                        })
                      }
                    />
                  </td>
                  <td className={`${td} font-semibold text-slate-900 tabular-nums`}>{r.code || "Cần đối soát mã"}</td>
                  <td className={`${td} font-semibold text-slate-900`}>
                    {r.hidden ? r.name : <Link href={`/nganh/${r.slug}`} className="hover:text-primary-700 hover:underline">{r.name}</Link>}
                  </td>
                  <td className={td}>
                    <Badge tone="primary">{r.groupName}</Badge>
                  </td>
                  <td className={`${td} max-w-[220px] truncate text-slate-500`} title={r.summary}>
                    {r.summary}
                  </td>
                  <td className={`${td} text-center tabular-nums`}>{r.programs}</td>
                  <td className={td}>{r.hidden ? <Badge tone="accent">Chờ duyệt</Badge> : <Badge tone="success">Đã duyệt</Badge>}</td>
                  <td className={`${td} text-right whitespace-nowrap`}>
                    {r.hidden ? (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => post("/api/admin/catalog", { entity: "major", action: "show", id: r.id }, { success: "Đã duyệt ngành." })}
                        className="rounded-md p-1.5 text-success-700 hover:bg-success-50"
                        aria-label={`Duyệt ${r.name}`}
                        title="Duyệt"
                      >
                        <LuCheck className="size-4" aria-hidden />
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmHide(r)}
                        className="rounded-md p-1.5 text-slate-600 hover:bg-slate-100"
                        aria-label={`Tạm ẩn ${r.name}`}
                        title="Tạm ẩn"
                      >
                        <LuEyeOff className="size-4" aria-hidden />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => open(r)}
                      className="rounded-md p-1.5 text-primary-600 hover:bg-primary-50"
                      aria-label={`Sửa ${r.name}`}
                      title="Sửa"
                    >
                      <LuPencil className="size-4" aria-hidden />
                    </button>
                    <button
                      type="button"
                      onClick={() => setRemoving(r)}
                      className="rounded-md p-1.5 text-danger-600 hover:bg-danger-50"
                      aria-label={`Xoá hẳn ${r.name}`}
                      title="Xoá hẳn"
                    >
                      <LuTrash2 className="size-4" aria-hidden />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <Pager page={pg.page} pageCount={pg.pageCount} onChange={setPage} total={filtered.length} from={pg.from} to={pg.to} unit="ngành" />
      </Panel>

      <Drawer
        open={!!form}
        onClose={() => setForm(null)}
        title={form?.id ? "Sửa ngành" : "Thêm ngành mới"}
        subtitle="Mã ngành theo danh mục của Bộ GD&ĐT (7 chữ số)"
        footer={
          <>
            <Button variant="outline" onClick={() => setForm(null)}>
              Hủy
            </Button>
            <Button onClick={save} disabled={busy}>
              Lưu ngành
            </Button>
          </>
        }
      >
        {form && (
          <form className="space-y-5" onSubmit={(e) => (e.preventDefault(), save())} noValidate>
            {err && !err.field && <p className="rounded-lg bg-danger-50 px-3 py-2 text-sm text-danger-700">{err.message}</p>}
            <div>
              <label htmlFor="m-code" className="text-sm font-semibold text-slate-800">
                Mã ngành <span className="text-danger-600">*</span>
              </label>
              <input
                id="m-code"
                data-autofocus
                inputMode="numeric"
                maxLength={7}
                className={cn(inputCls, "mt-1.5 h-11", err?.field === "code" && "!border-danger-500")}
                value={form.code}
                onChange={(e) => setForm({ ...form, code: e.target.value.replace(/\D/g, "") })}
                placeholder="VD: 7480201"
              />
              {fieldErr("code")}
            </div>
            <div>
              <label htmlFor="m-name" className="text-sm font-semibold text-slate-800">
                Tên ngành <span className="text-danger-600">*</span>
              </label>
              <input
                id="m-name"
                maxLength={120}
                className={cn(inputCls, "mt-1.5 h-11", err?.field === "name" && "!border-danger-500")}
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
              />
              {fieldErr("name")}
            </div>
            <div>
              <label htmlFor="m-group" className="text-sm font-semibold text-slate-800">
                Nhóm ngành <span className="text-danger-600">*</span>
              </label>
              <select
                id="m-group"
                className={cn(selectCls, "mt-1.5 h-11 w-full", err?.field === "groupId" && "!border-danger-500")}
                value={form.groupId}
                onChange={(e) => setForm({ ...form, groupId: e.target.value })}
              >
                <option value="">Chọn nhóm ngành…</option>
                {groups.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.name}
                  </option>
                ))}
              </select>
              {fieldErr("groupId")}
            </div>
            <div>
              <label htmlFor="m-sum" className="text-sm font-semibold text-slate-800">
                Mô tả tóm tắt <span className="text-danger-600">*</span>
              </label>
              <textarea
                id="m-sum"
                rows={4}
                maxLength={300}
                className={cn(inputCls, "mt-1.5 h-auto py-2.5", err?.field === "summary" && "!border-danger-500")}
                value={form.summary}
                onChange={(e) => setForm({ ...form, summary: e.target.value })}
              />
              {fieldErr("summary")}
            </div>
            {!form.id && (
              <p className="rounded-lg bg-primary-50 px-3 py-2 text-[13px] text-primary-800">
                Ngành mới ở trạng thái “Chờ duyệt” — chưa hiện cho học sinh cho tới khi bạn bấm Duyệt.
              </p>
            )}
          </form>
        )}
      </Drawer>

      <Dialog
        open={!!confirmHide}
        onClose={() => setConfirmHide(null)}
        title="Tạm ẩn ngành này?"
        subtitle={confirmHide?.name}
        footer={
          <>
            <Button variant="outline" onClick={() => setConfirmHide(null)}>
              Hủy
            </Button>
            <Button
              variant="danger"
              disabled={busy}
              onClick={async () => {
                const r = confirmHide;
                setConfirmHide(null);
                if (r) await post("/api/admin/catalog", { entity: "major", action: "hide", id: r.id }, { success: "Đã chuyển ngành về Chờ duyệt (tạm ẩn)." });
              }}
            >
              Tạm ẩn
            </Button>
          </>
        }
      >
        <p className="text-sm text-slate-600">Ngành và {confirmHide?.programs ?? 0} chương trình liên kết sẽ không hiện cho học sinh. Có thể duyệt lại bất cứ lúc nào.</p>
      </Dialog>

      <Dialog
        open={!!removing}
        onClose={() => setRemoving(null)}
        title="Xoá vĩnh viễn ngành này?"
        subtitle={removing?.name}
        footer={
          <>
            <Button variant="outline" onClick={() => setRemoving(null)}>
              Hủy
            </Button>
            <Button
              variant="danger"
              disabled={busy}
              onClick={async () => {
                if (!removing) return;
                const res = await post("/api/admin/catalog", { entity: "major", action: "delete", id: removing.id }, { success: "Đã xoá ngành đào tạo." });
                if (res.ok) setRemoving(null);
              }}
            >
              Xoá hẳn
            </Button>
          </>
        }
      >
        <p className="text-sm text-slate-600">
          Ngành <strong>{removing?.name}</strong> cùng <strong>{removing?.programs ?? 0} chương trình đào tạo</strong> gắn với ngành này sẽ bị xoá hẳn khỏi cơ sở dữ liệu.
        </p>
      </Dialog>

      <Dialog
        open={confirmBulkDelete}
        onClose={() => setConfirmBulkDelete(false)}
        title={`Xoá vĩnh viễn ${selected.size} ngành đã chọn?`}
        subtitle="Bao gồm tất cả chương trình đào tạo thuộc các ngành này"
        footer={
          <>
            <Button variant="outline" onClick={() => setConfirmBulkDelete(false)}>
              Hủy
            </Button>
            <Button
              variant="danger"
              disabled={busy}
              onClick={async () => {
                const ids = [...selected];
                const res = await post("/api/admin/catalog", { entity: "major", action: "delete-many", ids }, { success: `Đã xoá ${ids.length} ngành.` });
                if (res.ok) {
                  setSelected(new Set());
                  setConfirmBulkDelete(false);
                }
              }}
            >
              Xoá {selected.size} ngành
            </Button>
          </>
        }
      >
        <p className="text-sm text-slate-600">Toàn bộ các ngành đã chọn và chương trình liên kết sẽ bị xoá vĩnh viễn.</p>
      </Dialog>

      <Dialog
        open={clearAllOpen}
        onClose={() => setClearAllOpen(false)}
        title="Xoá toàn bộ danh mục Ngành & Chương trình?"
        subtitle={`Hiện có ${rows.length} ngành trong hệ thống`}
        footer={
          <>
            <Button variant="outline" onClick={() => setClearAllOpen(false)}>
              Hủy
            </Button>
            <Button
              variant="danger"
              disabled={busy || clearConfirmText.trim().toUpperCase() !== "XOA"}
              onClick={async () => {
                setClearError(null);
                const res = await post(
                  "/api/admin/catalog",
                  { entity: "major", action: "clear-all", scope: "majors", confirm: clearConfirmText },
                  { success: "Đã xoá toàn bộ ngành và chương trình đào tạo." },
                );
                if (res.ok) {
                  setSelected(new Set());
                  setClearAllOpen(false);
                } else {
                  setClearError(res.message ?? "Không thể xoá toàn bộ ngành.");
                }
              }}
            >
              Xoá sạch toàn bộ ngành
            </Button>
          </>
        }
      >
        <p className="text-sm text-slate-600">
          Thao tác này sẽ xoá sạch toàn bộ <strong>{rows.length} ngành đào tạo</strong> và các chương trình liên kết (vẫn giữ nguyên 8 nhóm ngành khung) để bạn cập nhật danh mục mới.
        </p>
        <label htmlFor="major-clear-all-confirm" className="mt-4 block text-sm font-semibold text-slate-700">
          Nhập chữ <span className="font-mono font-extrabold text-danger-700">XOA</span> để xác nhận
        </label>
        <input
          id="major-clear-all-confirm"
          value={clearConfirmText}
          onChange={(e) => setClearConfirmText(e.target.value)}
          placeholder="Gõ XOA"
          autoComplete="off"
          className={`${inputCls} mt-1.5 uppercase`}
        />
        {clearError && <p role="alert" className="mt-2 text-sm font-medium text-danger-700">{clearError}</p>}
      </Dialog>
    </>
  );
}
