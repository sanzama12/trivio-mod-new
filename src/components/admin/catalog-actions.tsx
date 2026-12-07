"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { LuEye, LuEyeOff, LuTrash2 } from "@/components/ui/icons";
import { Button } from "@/components/ui/button";
import { Dialog } from "./overlay";
import { useAdminPost } from "./use-admin-post";

/** Tạm ẩn / hiển thị lại một chương trình (không xoá dữ liệu). */
export function ProgramVisibility({ id, hidden }: { id: string; hidden: boolean }) {
  const { post, busy } = useAdminPost();
  return (
    <button
      type="button"
      disabled={busy}
      onClick={() =>
        post(
          "/api/admin/catalog",
          { entity: "program", action: hidden ? "show" : "hide", id },
          { success: hidden ? "Đã hiển thị lại chương trình." : "Đã tạm ẩn chương trình." },
        )
      }
      className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-600 hover:text-slate-900 disabled:opacity-50"
    >
      {hidden ? <LuEye className="size-4" aria-hidden /> : <LuEyeOff className="size-4" aria-hidden />}
      {hidden ? "Hiển thị lại" : "Tạm ẩn"}
    </button>
  );
}

/** Xoá hẳn một chương trình đào tạo và quay về danh sách chương trình. */
export function ProgramDeleteButton({ id, name }: { id: string; name: string }) {
  const router = useRouter();
  const { post, busy } = useAdminPost();
  const [open, setOpen] = useState(false);

  return (
    <>
      <button
        type="button"
        disabled={busy}
        onClick={() => setOpen(true)}
        className="inline-flex cursor-pointer items-center gap-1.5 text-sm font-semibold text-danger-600 hover:text-danger-700 disabled:opacity-50"
      >
        <LuTrash2 className="size-4" aria-hidden />
        Xoá chương trình
      </button>

      <Dialog
        open={open}
        onClose={() => setOpen(false)}
        title="Xoá vĩnh viễn chương trình này?"
        subtitle={name}
        footer={
          <>
            <Button variant="outline" onClick={() => setOpen(false)}>
              Hủy
            </Button>
            <Button
              variant="danger"
              disabled={busy}
              onClick={async () => {
                const res = await post(
                  "/api/admin/catalog",
                  { entity: "program", action: "delete", id },
                  { success: "Đã xoá chương trình đào tạo.", refresh: false },
                );
                if (res.ok) {
                  setOpen(false);
                  router.push("/quan-tri/chuong-trinh");
                  router.refresh();
                }
              }}
            >
              Xoá hẳn
            </Button>
          </>
        }
      >
        <p className="text-sm text-slate-600">
          Chương trình <strong>{name}</strong> cùng toàn bộ điểm chuẩn các năm và tổ hợp đi kèm sẽ bị xoá vĩnh viễn khỏi cơ sở dữ liệu.
        </p>
      </Dialog>
    </>
  );
}
