"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import {
  LuArrowRight,
  LuCircleCheck,
  LuCircleX,
  LuClock3,
  LuCoins,
  LuHandHeart,
} from "@/components/ui/icons";
import type { DonationPayment } from "@/domain/donation";
import type { ProfileDonationItem } from "@/domain/profile-hub";
import { IconMedallion } from "@/components/ui/icon-medallion";
import { cn } from "@/lib/cn";
import { ProfileCard, ProfileEmptyBlock, ProfileSectionHead } from "./profile-ui";

const DonationSuccess = dynamic(
  () => import("@/components/donate/donation-success").then((m) => m.DonationSuccess),
  { ssr: false },
);

type Confirmation = {
  payment: Pick<DonationPayment, "txnRef" | "amount" | "method">;
  confirmedAt: string;
};

const STATUS_LABELS: Record<ProfileDonationItem["status"], string> = {
  success: "Đã xác nhận",
  pending: "Đang đối soát",
  failed: "Không thành công",
  cancelled: "Đã huỷ",
};

const STATUS_CLASSES: Record<ProfileDonationItem["status"], string> = {
  success: "border-emerald-200 bg-emerald-50 text-emerald-700",
  pending: "border-amber-200 bg-amber-50 text-amber-800",
  failed: "border-rose-200 bg-rose-50 text-rose-700",
  cancelled: "border-slate-200 bg-slate-100 text-slate-600",
};

const money = (amount: number) => `${amount.toLocaleString("vi-VN")} ₫`;

const formatWhen = (iso: string | null) =>
  iso
    ? new Date(iso).toLocaleString("vi-VN", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
        timeZone: "Asia/Ho_Chi_Minh",
      })
    : "Chưa xác nhận";

const methodOf = (ref: string): DonationPayment["method"] =>
  ref.startsWith("TM")
    ? "momo"
    : ref.startsWith("TROVIO_")
      ? "vnpay"
      : ref.startsWith("TS") || ref.startsWith("TROVIOSEPAY")
        ? "sepay"
        : "qr";

const METHOD_LABELS: Record<DonationPayment["method"], string> = {
  momo: "Ví MoMo",
  qr: "Chuyển khoản QR",
  sepay: "SePay",
  vnpay: "VNPAY",
};

export function ProfileDonationsSection({
  initialDonations,
  onUpdated,
}: {
  initialDonations: ProfileDonationItem[];
  onUpdated?: () => Promise<void> | void;
}) {
  const router = useRouter();
  const [items, setItems] = useState<ProfileDonationItem[]>(initialDonations);
  const [confirmation, setConfirmation] = useState<Confirmation | null>(null);
  const itemsRef = useRef<ProfileDonationItem[]>(items);

  useEffect(() => {
    itemsRef.current = items;
  }, [items]);

  useEffect(() => {
    setItems(initialDonations);
  }, [initialDonations]);

  const pending = items.filter((item) => item.status === "pending");
  const pendingRefs = pending.slice(0, 5).map((item) => item.vnpTxnRef).join("|");

  // Tự động kiểm tra tối đa 5 giao dịch đang chờ đối soát (tái sử dụng API /api/donations/status)
  useEffect(() => {
    if (!pendingRefs) return;
    let cancelled = false;
    const controller = new AbortController();
    let checking = false;
    const refs = pendingRefs.split("|");

    const check = async () => {
      if (cancelled || checking || document.visibilityState !== "visible") return;
      checking = true;
      await Promise.all(
        refs.map(async (ref) => {
          if (cancelled) return;
          try {
            const response = await fetch(`/api/donations/status/${encodeURIComponent(ref)}`, {
              cache: "no-store",
              signal: AbortSignal.any([controller.signal, AbortSignal.timeout(20_000)]),
            });
            if (!response.ok) return;
            const body = (await response.json()) as {
              data?: { status: ProfileDonationItem["status"]; paidAt: string | null };
            };
            if (cancelled || !body.data || body.data.status === "pending") return;
            const previous = itemsRef.current.find((item) => item.vnpTxnRef === ref);
            if (!previous) return;
            setItems((current) =>
              current.map((item) =>
                item.vnpTxnRef === ref
                  ? { ...item, status: body.data!.status, paidAt: body.data!.paidAt }
                  : item,
              ),
            );
            if (body.data.status === "success") {
              setConfirmation({
                payment: { txnRef: ref, amount: previous.amount, method: methodOf(ref) },
                confirmedAt: body.data.paidAt ?? new Date().toISOString(),
              });
              void onUpdated?.();
            }
          } catch {
            /* Thử lại ở chu kỳ tiếp theo */
          }
        }),
      );
      checking = false;
    };

    void check();
    const timer = window.setInterval(() => void check(), 10_000);
    const onVisible = () => {
      if (document.visibilityState === "visible") void check();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      cancelled = true;
      controller.abort();
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [pendingRefs, onUpdated]);

  const confirmed = items.filter((item) => item.status === "success");
  const totalAmount = confirmed.reduce((sum, item) => sum + item.amount, 0);

  return (
    <div className="space-y-6">
      <ProfileCard>
        <ProfileSectionHead
          icon={LuHandHeart}
          tone="emerald"
          title="Lịch sử đóng góp"
          description="Các khoản ủng hộ duy trì nền tảng Trovio thực hiện khi đăng nhập — hiển thị tối đa 50 giao dịch gần nhất."
          actions={
            <Link
              href="/ung-ho"
              className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-[#061B42] px-4 text-xs font-bold text-white shadow-xs transition-colors hover:bg-[#0A3D82]"
            >
              <LuHandHeart className="size-4 text-[#F9E382]" aria-hidden />
              <span>Ủng hộ Trovio</span>
              <LuArrowRight className="size-3.5" aria-hidden />
            </Link>
          }
        />

        {/* 3 chỉ số tổng quan từ dữ liệu giao dịch thật */}
        <div className="mt-5 grid grid-cols-1 gap-3.5 sm:grid-cols-3">
          <div className="flex items-start justify-between gap-3 rounded-2xl border border-[#DCEAEB] bg-gradient-to-br from-[#F4FBF6] to-white p-4">
            <div>
              <p className="text-xs font-bold text-[#4C6A6C]">Tổng đã xác nhận</p>
              <p className="mt-1.5 text-xl font-extrabold tracking-tight text-[#061B42] tabular-nums">
                {money(totalAmount)}
              </p>
              <p className="mt-0.5 text-[11px] text-[#526E70]">Trong {items.length} giao dịch gần nhất</p>
            </div>
            <IconMedallion icon={LuCoins} tone="emerald" size="sm" interactive={false} />
          </div>

          <div className="flex items-start justify-between gap-3 rounded-2xl border border-[#DCEAEB] bg-gradient-to-br from-[#F7FBFB] to-white p-4">
            <div>
              <p className="text-xs font-bold text-[#4C6A6C]">Giao dịch hoàn tất</p>
              <p className="mt-1.5 text-xl font-extrabold tracking-tight text-[#061B42] tabular-nums">
                {confirmed.length.toLocaleString("vi-VN")}
              </p>
              <p className="mt-0.5 text-[11px] text-[#526E70]">Đã được hệ thống ghi nhận</p>
            </div>
            <IconMedallion icon={LuCircleCheck} tone="forest" size="sm" interactive={false} />
          </div>

          <div className="flex items-start justify-between gap-3 rounded-2xl border border-[#DCEAEB] bg-gradient-to-br from-[#FFFDF7] to-white p-4">
            <div>
              <p className="text-xs font-bold text-[#4C6A6C]">Đang đối soát</p>
              <p className="mt-1.5 text-xl font-extrabold tracking-tight text-amber-700 tabular-nums">
                {pending.length.toLocaleString("vi-VN")}
              </p>
              <p className="mt-0.5 text-[11px] text-[#526E70]">Tự động kiểm tra trạng thái</p>
            </div>
            <IconMedallion icon={LuClock3} tone="amber" size="sm" interactive={false} />
          </div>
        </div>

        {/* Danh sách giao dịch */}
        {items.length === 0 ? (
          <ProfileEmptyBlock
            icon={LuHandHeart}
            tone="emerald"
            title="Chưa có giao dịch đóng góp nào"
            description="Các khoản ủng hộ duy trì nền tảng Trovio thực hiện khi bạn đăng nhập sẽ được lưu trữ minh bạch và đối soát tự động tại đây."
            actions={
              <Link
                href="/ung-ho"
                className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-[#061B42] px-4 text-xs font-bold text-white shadow-xs transition-colors hover:bg-[#0A3D82]"
              >
                <span>Đến trang ủng hộ</span>
                <LuArrowRight className="size-3.5 text-[#F9E382]" aria-hidden />
              </Link>
            }
          />
        ) : (
          <ol className="mt-5 space-y-3" aria-label="Danh sách giao dịch đóng góp">
            {items.map((item) => {
              const method = methodOf(item.vnpTxnRef);
              return (
                <li
                  key={item.id}
                  className="group rounded-2xl border border-[#DCEAEB] bg-white p-4 transition-all hover:border-[#9AD3CE] hover:shadow-xs"
                >
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-3.5">
                      <IconMedallion
                        icon={
                          item.status === "success"
                            ? LuCircleCheck
                            : item.status === "pending"
                              ? LuClock3
                              : LuCircleX
                        }
                        tone={
                          item.status === "success"
                            ? "emerald"
                            : item.status === "pending"
                              ? "amber"
                              : "rose"
                        }
                        size="md"
                      />
                      <div>
                        <p className="text-base font-extrabold text-[#061B42] tabular-nums">{money(item.amount)}</p>
                        <p className="text-xs text-[#526E70]">
                          {METHOD_LABELS[method]} · {formatWhen(item.createdAt)}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={cn(
                          "rounded-full border px-2.5 py-0.5 text-xs font-bold",
                          STATUS_CLASSES[item.status],
                        )}
                      >
                        {STATUS_LABELS[item.status]}
                      </span>
                      <span className="rounded-lg border border-[#DCEAEB] bg-[#F3F8FF] px-2.5 py-0.5 font-mono text-[11px] font-bold text-[#0A3D82]">
                        {item.vnpTxnRef}
                      </span>
                    </div>
                  </div>

                  <details className="mt-3 border-t border-[#EAF2F3] pt-2.5 text-xs text-[#526E70]">
                    <summary className="cursor-pointer font-bold text-[#0A3D82] hover:underline">
                      Chi tiết giao dịch
                    </summary>
                    <dl className="mt-2.5 grid grid-cols-1 gap-2 rounded-xl bg-[#F7FBFB] p-3 sm:grid-cols-2">
                      <div>
                        <dt className="text-[11px] text-[#6A8688]">Thời gian khởi tạo</dt>
                        <dd className="font-semibold text-[#061B42]">{formatWhen(item.createdAt)}</dd>
                      </div>
                      <div>
                        <dt className="text-[11px] text-[#6A8688]">Thời gian xác nhận</dt>
                        <dd className="font-semibold text-[#061B42]">{formatWhen(item.paidAt)}</dd>
                      </div>
                      {item.vnpBankCode && (
                        <div>
                          <dt className="text-[11px] text-[#6A8688]">Ngân hàng</dt>
                          <dd className="font-semibold text-[#061B42]">{item.vnpBankCode}</dd>
                        </div>
                      )}
                      {item.vnpTransactionNo && (
                        <div>
                          <dt className="text-[11px] text-[#6A8688]">Mã từ cổng thanh toán</dt>
                          <dd className="font-mono font-semibold text-[#061B42]">{item.vnpTransactionNo}</dd>
                        </div>
                      )}
                      {item.message && (
                        <div className="sm:col-span-2">
                          <dt className="text-[11px] text-[#6A8688]">Lời nhắn</dt>
                          <dd className="font-medium text-[#061B42]">{item.message}</dd>
                        </div>
                      )}
                    </dl>
                    {item.status === "pending" && (
                      <p className="mt-2 font-medium text-amber-700">
                        Giao dịch đang được đối soát tự động. Chỉ chuyển khoản một lần với đúng số tiền và nội dung mã tham chiếu.
                      </p>
                    )}
                    {item.status === "failed" && (
                      <p className="mt-2 font-medium text-rose-700">
                        Trạng thái này không xác nhận ngân hàng đã hoàn tiền. Hãy kiểm tra lịch sử chuyển khoản trước khi thử lại.
                      </p>
                    )}
                  </details>
                </li>
              );
            })}
          </ol>
        )}

        <p className="mt-5 border-t border-[#EAF2F3] pt-4 text-xs text-[#526E70]">
          Cần hỗ trợ đối soát giao dịch?{" "}
          <Link href="/lien-he" className="font-bold text-[#0A3D82] hover:underline">
            Liên hệ Trovio
          </Link>{" "}
          và cung cấp mã giao dịch tương ứng.
        </p>
      </ProfileCard>

      {confirmation && (
        <DonationSuccess
          payment={confirmation.payment}
          confirmedAt={confirmation.confirmedAt}
          onClose={() => setConfirmation(null)}
          onAgain={() => router.push("/ung-ho")}
        />
      )}
    </div>
  );
}
