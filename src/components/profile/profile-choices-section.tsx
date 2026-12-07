"use client";

import Link from "next/link";
import { useMemo, useState, type FormEvent } from "react";
import {
  LuArrowDown,
  LuArrowUp,
  LuCheck,
  LuExternalLink,
  LuInfo,
  LuListOrdered,
  LuPencil,
  LuPlus,
  LuTrash2,
  LuX,
} from "@/components/ui/icons";
import {
  MAX_PERSONAL_CHOICES,
  type ChoiceCatalogOption,
  type ResolvedPersonalChoice,
} from "@/domain/profile-hub";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { FieldError } from "@/components/ui/field";
import { IconMedallion } from "@/components/ui/icon-medallion";
import { useToast } from "@/components/ui/toast";
import {
  ProfileCallout,
  ProfileCard,
  ProfileEmptyBlock,
  ProfileSectionHead,
  profileInputCls,
} from "./profile-ui";

const CHOICE_YEARS = Array.from({ length: 12 }, (_, idx) => 2024 + idx);

export function ProfileChoicesSection({
  choices,
  choiceCatalog,
  defaultYear,
  onRefresh,
  embedded = false,
}: {
  choices: ResolvedPersonalChoice[];
  choiceCatalog: ChoiceCatalogOption[];
  defaultYear: number;
  onRefresh: () => Promise<void> | void;
  embedded?: boolean;
}) {
  const toast = useToast();
  const [schoolId, setSchoolId] = useState("");
  const [majorId, setMajorId] = useState("");
  const [admissionYear, setAdmissionYear] = useState(String(defaultYear));
  const [note, setNote] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editYear, setEditYear] = useState("");
  const [editNote, setEditNote] = useState("");
  const [deleteTarget, setDeleteTarget] = useState<ResolvedPersonalChoice | null>(null);
  const [busy, setBusy] = useState(false);

  const selectedSchool = useMemo(
    () => choiceCatalog.find((s) => s.schoolId === schoolId) ?? null,
    [choiceCatalog, schoolId],
  );

  const handleAdd = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (!schoolId || !majorId) {
      setFormError("Vui lòng chọn cả trường đại học và ngành học đang đào tạo tại trường đó.");
      return;
    }
    setAdding(true);
    try {
      const res = await fetch("/api/account/profile-hub", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "add-choice",
          schoolId,
          majorId,
          admissionYear: Number(admissionYear),
          note: note.trim(),
        }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.ok) {
        setFormError(data?.message ?? "Không thêm được nguyện vọng.");
        return;
      }
      setSchoolId("");
      setMajorId("");
      setNote("");
      toast("Đã thêm nguyện vọng cá nhân", "success");
      await onRefresh();
    } catch {
      setFormError("Lỗi kết nối mạng. Vui lòng thử lại.");
    } finally {
      setAdding(false);
    }
  };

  const handleSaveEdit = async (id: string) => {
    setBusy(true);
    try {
      const res = await fetch("/api/account/profile-hub", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "update-choice",
          id,
          admissionYear: Number(editYear),
          note: editNote.trim(),
        }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.ok) {
        toast(data?.message ?? "Không cập nhật được nguyện vọng.", "error");
        return;
      }
      setEditingId(null);
      toast("Đã cập nhật nguyện vọng", "success");
      await onRefresh();
    } catch {
      toast("Lỗi kết nối mạng.", "error");
    } finally {
      setBusy(false);
    }
  };

  const handleMove = async (index: number, direction: -1 | 1) => {
    const targetIdx = index + direction;
    if (targetIdx < 0 || targetIdx >= choices.length) return;
    const next = [...choices];
    const [moved] = next.splice(index, 1);
    next.splice(targetIdx, 0, moved);
    setBusy(true);
    try {
      const res = await fetch("/api/account/profile-hub", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "reorder-choices",
          orderedIds: next.map((c) => c.id),
        }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.ok) {
        toast(data?.message ?? "Không sắp xếp lại được thứ tự.", "error");
        return;
      }
      await onRefresh();
    } catch {
      toast("Lỗi kết nối mạng.", "error");
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setBusy(true);
    try {
      const res = await fetch("/api/account/profile-hub", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "delete-choice", id: deleteTarget.id }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.ok) {
        toast(data?.message ?? "Không xoá được nguyện vọng.", "error");
        return;
      }
      setDeleteTarget(null);
      toast("Đã xoá nguyện vọng và tự động cập nhật thứ tự ưu tiên", "info");
      await onRefresh();
    } catch {
      toast("Lỗi kết nối mạng.", "error");
    } finally {
      setBusy(false);
    }
  };

  const innerContent = (
    <>
      {embedded ? (
        <div className="flex flex-wrap items-start gap-3">
          <IconMedallion icon={LuListOrdered} tone="forest" size="sm" interactive={false} className="mt-0.5" />
          <div>
            <h3 className="text-sm font-extrabold text-[#073A3B] sm:text-base">
              Nguyện vọng trường & ngành ({choices.length}/{MAX_PERSONAL_CHOICES})
            </h3>
            <p className="mt-0.5 text-xs text-[#4C6A6C]">
              Hệ thống tự lọc đúng các ngành đang đào tạo tại trường bạn chọn và ngăn nguyện vọng trùng lặp.
            </p>
          </div>
        </div>
      ) : (
        <ProfileSectionHead
          icon={LuListOrdered}
          tone="forest"
          title={`Nguyện vọng cá nhân (${choices.length}/${MAX_PERSONAL_CHOICES})`}
          description="Hệ thống tự lọc đúng các ngành đang đào tạo tại trường bạn chọn và ngăn nguyện vọng trùng lặp."
        />
      )}

      <ProfileCallout icon={LuInfo} tone="amber" className="mt-4">
        Đây là <strong>danh sách nguyện vọng cá nhân tham khảo</strong> do bạn tự lập — không phải cổng đăng ký xét tuyển chính thức của Bộ GD&ĐT. AI không tự động chỉnh sửa danh sách này.
      </ProfileCallout>

      <form
        onSubmit={handleAdd}
        className="mt-5 space-y-4 rounded-2xl border border-[#DCEAEB] bg-[#F7FBFB] p-4 sm:p-5"
      >
        <p className="text-xs font-extrabold tracking-wider text-[#0F4F50] uppercase">Thêm nguyện vọng mới</p>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div>
            <label htmlFor="ch-school" className="block text-[11px] font-bold tracking-wider text-[#4C6A6C] uppercase">
              Trường đại học
            </label>
            <select
              id="ch-school"
              value={schoolId}
              onChange={(e) => {
                setSchoolId(e.target.value);
                setMajorId("");
                setFormError(null);
              }}
              className={profileInputCls}
            >
              <option value="">— Chọn trường đại học —</option>
              {choiceCatalog.map((s) => (
                <option key={s.schoolId} value={s.schoolId}>
                  {s.schoolName} ({s.schoolCode})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="ch-major" className="block text-[11px] font-bold tracking-wider text-[#4C6A6C] uppercase">
              Ngành đào tạo tại trường
            </label>
            <select
              id="ch-major"
              value={majorId}
              disabled={!selectedSchool}
              onChange={(e) => {
                setMajorId(e.target.value);
                setFormError(null);
              }}
              className={profileInputCls}
            >
              <option value="">
                {selectedSchool ? `— Chọn ngành (${selectedSchool.majors.length} ngành) —` : "— Hãy chọn trường trước —"}
              </option>
              {selectedSchool?.majors.map((m) => (
                <option key={m.majorId} value={m.majorId}>
                  {m.majorName}{m.majorCode ? ` (${m.majorCode})` : ""}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="ch-year" className="block text-[11px] font-bold tracking-wider text-[#4C6A6C] uppercase">
              Năm tuyển sinh
            </label>
            <select
              id="ch-year"
              value={admissionYear}
              onChange={(e) => setAdmissionYear(e.target.value)}
              className={profileInputCls}
            >
              {CHOICE_YEARS.map((y) => (
                <option key={y} value={String(y)}>
                  Năm {y}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="ch-note" className="block text-[11px] font-bold tracking-wider text-[#4C6A6C] uppercase">
              Ghi chú cá nhân <span className="font-normal text-slate-400 normal-case">(không bắt buộc)</span>
            </label>
            <input
              id="ch-note"
              type="text"
              maxLength={300}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="VD: Mục tiêu NV1, tổ hợp A01…"
              className={profileInputCls}
            />
          </div>
        </div>

        <FieldError>{formError}</FieldError>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={adding || choices.length >= MAX_PERSONAL_CHOICES}
            className="inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-xl bg-[#073A3B] px-4 text-xs font-bold text-white shadow-xs transition-colors hover:bg-[#0F4F50] disabled:opacity-50 sm:text-sm"
          >
            <LuPlus className="size-4 text-[#96D962]" aria-hidden />
            <span>{adding ? "Đang thêm…" : "Thêm nguyện vọng"}</span>
          </button>
        </div>
      </form>

      {/* Danh sách nguyện vọng theo thứ tự ưu tiên */}
      {choices.length === 0 ? (
        <ProfileEmptyBlock
          icon={LuListOrdered}
          tone="forest"
          title="Chưa có nguyện vọng cá nhân nào"
          description="Chọn trường và ngành đào tạo ở biểu mẫu phía trên để bắt đầu sắp xếp thứ tự ưu tiên dự kiến của bạn."
        />
      ) : (
        <ol className="mt-6 space-y-3">
          {choices.map((ch, idx) => {
            const isEditing = editingId === ch.id;
            return (
              <li
                key={ch.id}
                className="group rounded-2xl border border-[#DCEAEB] bg-white p-4 transition-all hover:border-[#9AD3CE] hover:shadow-xs"
              >
                <div className="flex flex-wrap items-start gap-3.5">
                  <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-[#073A3B] text-xs font-extrabold text-[#96D962] tabular-nums shadow-2xs ring-1 ring-[#0F4F50]">
                    NV{ch.priority}
                  </span>

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      {ch.majorSlug ? (
                        <Link
                          href={`/nganh/${ch.majorSlug}`}
                          className="text-sm font-extrabold text-[#073A3B] hover:text-[#0F4F50] hover:underline"
                        >
                          {ch.majorName}
                        </Link>
                      ) : (
                        <span className="text-sm font-extrabold text-[#073A3B]">{ch.majorName}</span>
                      )}
                      <span className="rounded-lg border border-[#CFDFE2] bg-[#F3F9FA] px-2 py-0.5 text-[11px] font-bold text-[#0F4F50]">
                        Năm {ch.admissionYear}
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs font-semibold text-[#4C6A6C]">
                      {ch.schoolSlug ? (
                        <Link href={`/truong/${ch.schoolSlug}`} className="hover:text-[#073A3B] hover:underline">
                          {ch.schoolName}
                        </Link>
                      ) : (
                        ch.schoolName
                      )}
                    </p>

                    {isEditing ? (
                      <div className="mt-3 flex flex-wrap items-center gap-2">
                        <select
                          value={editYear}
                          onChange={(e) => setEditYear(e.target.value)}
                          className="h-9 rounded-xl border border-[#CFDFE2] bg-white px-2.5 text-xs font-bold text-[#073A3B] focus:border-[#41A336] focus:outline-none"
                        >
                          {CHOICE_YEARS.map((y) => (
                            <option key={y} value={String(y)}>
                              Năm {y}
                            </option>
                          ))}
                        </select>
                        <input
                          type="text"
                          maxLength={300}
                          value={editNote}
                          onChange={(e) => setEditNote(e.target.value)}
                          placeholder="Ghi chú cá nhân…"
                          className="h-9 min-w-[200px] flex-1 rounded-xl border border-[#CFDFE2] bg-white px-3 text-xs font-medium text-slate-800 focus:border-[#41A336] focus:outline-none"
                        />
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => void handleSaveEdit(ch.id)}
                          className="inline-flex h-9 cursor-pointer items-center gap-1 rounded-xl bg-[#073A3B] px-3 text-xs font-bold text-white hover:bg-[#0F4F50]"
                        >
                          <LuCheck className="size-3.5 text-[#96D962]" aria-hidden /> Lưu
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingId(null)}
                          className="inline-flex size-9 cursor-pointer items-center justify-center rounded-xl border border-[#CFDFE2] bg-white text-slate-500 hover:bg-[#F3F9FA]"
                          aria-label="Huỷ sửa"
                        >
                          <LuX className="size-3.5" aria-hidden />
                        </button>
                      </div>
                    ) : ch.note ? (
                      <p className="mt-1.5 rounded-lg bg-[#F7FBFB] px-2.5 py-1 text-xs text-[#4C6A6C]">
                        <span className="font-bold text-[#0F4F50]">Ghi chú:</span> {ch.note}
                      </p>
                    ) : null}
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      disabled={busy || idx === 0}
                      onClick={() => void handleMove(idx, -1)}
                      className="inline-flex size-8 cursor-pointer items-center justify-center rounded-xl border border-[#CFDFE2] bg-white text-[#355658] transition-colors hover:border-[#0F4F50] hover:bg-[#F3F9FA] hover:text-[#073A3B] disabled:opacity-35"
                      aria-label="Tăng mức ưu tiên"
                      title="Đưa lên trước"
                    >
                      <LuArrowUp className="size-3.5" aria-hidden />
                    </button>
                    <button
                      type="button"
                      disabled={busy || idx === choices.length - 1}
                      onClick={() => void handleMove(idx, 1)}
                      className="inline-flex size-8 cursor-pointer items-center justify-center rounded-xl border border-[#CFDFE2] bg-white text-[#355658] transition-colors hover:border-[#0F4F50] hover:bg-[#F3F9FA] hover:text-[#073A3B] disabled:opacity-35"
                      aria-label="Giảm mức ưu tiên"
                      title="Đưa xuống sau"
                    >
                      <LuArrowDown className="size-3.5" aria-hidden />
                    </button>
                    {ch.programSlug && (
                      <Link
                        href={`/chuong-trinh/${ch.programSlug}`}
                        className="inline-flex size-8 items-center justify-center rounded-xl border border-[#CFDFE2] bg-white text-[#355658] transition-colors hover:border-[#0F4F50] hover:bg-[#F3F9FA] hover:text-[#073A3B]"
                        title="Xem chi tiết chương trình"
                        aria-label="Xem chi tiết chương trình"
                      >
                        <LuExternalLink className="size-3.5" aria-hidden />
                      </Link>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setEditingId(ch.id);
                        setEditYear(String(ch.admissionYear));
                        setEditNote(ch.note);
                      }}
                      className="inline-flex size-8 cursor-pointer items-center justify-center rounded-xl border border-[#CFDFE2] bg-white text-[#355658] transition-colors hover:border-[#0F4F50] hover:bg-[#F3F9FA] hover:text-[#073A3B]"
                      title="Chỉnh sửa ghi chú"
                      aria-label="Chỉnh sửa nguyện vọng"
                    >
                      <LuPencil className="size-3.5" aria-hidden />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(ch)}
                      className="inline-flex size-8 cursor-pointer items-center justify-center rounded-xl border border-[#CFDFE2] bg-white text-slate-500 transition-colors hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600"
                      title="Xoá nguyện vọng"
                      aria-label="Xoá nguyện vọng"
                    >
                      <LuTrash2 className="size-3.5" aria-hidden />
                    </button>
                  </div>
                </div>
              </li>
            );
          })}
        </ol>
      )}
    </>
  );

  return (
    <div className="space-y-6">
      {embedded ? <div>{innerContent}</div> : <ProfileCard>{innerContent}</ProfileCard>}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        tone="danger"
        title="Xoá nguyện vọng cá nhân?"
        confirmLabel="Xoá nguyện vọng"
        cancelLabel="Huỷ"
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => void handleDelete()}
      >
        Nguyện vọng <strong>NV{deleteTarget?.priority} — {deleteTarget?.majorName}</strong> tại{" "}
        <strong>{deleteTarget?.schoolShortName}</strong> sẽ bị xoá và các nguyện vọng còn lại sẽ tự động đánh số lại.
      </ConfirmDialog>
    </div>
  );
}
