import type { Metadata } from "next";
import Link from "next/link";
import { LuCircleCheck, LuCircleHelp, LuArrowRight } from "@/components/ui/icons";
import { donationService } from "@/services/donation.service";
import { DonationResultCelebration } from "@/components/donate/donation-result-celebration";

export const metadata: Metadata = { title: "Kết quả ủng hộ", robots: { index: false, follow: false } };

export default async function DonationResultPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const params = await searchParams;
  const txnRef = typeof params.txnRef === "string" ? params.txnRef : "";
  let donation = /^[A-Za-z0-9_]{1,100}$/.test(txnRef) ? await donationService.getByTxnRef(txnRef) : null;
  if (!donation && /^[A-Za-z0-9_]{1,100}$/.test(txnRef)) {
    const expired = await donationService.getExpiredByTxnRef(txnRef);
    if (expired) {
      donation = (await donationService.refreshExpiredQrPayment(expired)).donation;
    }
  }
  const success = donation?.status === "success";
  return (
    <section className="flex min-h-[65vh] items-center justify-center bg-[#F3F8FF] px-5 py-16">
      <div className="w-full max-w-lg rounded-[26px] border-2 border-[#041E42] bg-white p-8 text-center shadow-[6px_6px_0_#041E42] sm:p-12">
        <div className="mx-auto flex size-16 items-center justify-center rounded-2xl border-2 border-[#041E42] bg-[#FFF000] text-[#041E42] shadow-[3px_3px_0_#041E42]">
          {success ? <LuCircleCheck className="size-8" aria-hidden /> : <LuCircleHelp className="size-8" aria-hidden />}
        </div>
        <h1 className="mt-6 font-display text-3xl font-black tracking-tight text-[#041E42] uppercase sm:text-4xl">
          {success ? "Cảm ơn bạn đã đồng hành!" : "Giao dịch chưa hoàn tất"}
        </h1>
        <p className="mt-3 text-sm leading-7 text-[#354B6B]">
          {success ? "Khoản đóng góp của bạn đã được xác nhận trên hệ thống Trovio." : "Bạn có thể kiểm tra trạng thái tại ngân hàng hoặc liên hệ đội ngũ Trovio để được hỗ trợ."}
        </p>
        {donation && (
          <dl className="mt-6 space-y-3 rounded-xl border-2 border-[#041E42]/20 bg-[#F3F8FF] p-4 text-left text-sm">
            <div>
              <dt className="text-xs font-bold text-[#354B6B] uppercase">Mã tham chiếu</dt>
              <dd className="mt-1 break-all font-mono text-xs font-bold text-[#041E42]">{donation.vnpTxnRef}</dd>
            </div>
            <div>
              <dt className="text-xs font-bold text-[#354B6B] uppercase">Số tiền</dt>
              <dd className="mt-1 font-display text-xl font-black text-[#1582E6]">{donation.amount.toLocaleString("vi-VN")} ₫</dd>
            </div>
          </dl>
        )}
        {success && donation && (
          <DonationResultCelebration
            payment={{
              txnRef: donation.vnpTxnRef,
              amount: donation.amount,
              method: donation.vnpTxnRef.startsWith("TROVIO_")
                ? "vnpay"
                : donation.vnpTxnRef.startsWith("TS") || donation.vnpTxnRef.startsWith("TROVIOSEPAY")
                  ? "sepay"
                  : "qr",
            }}
            confirmedAt={donation.paidAt ?? donation.updatedAt}
          />
        )}
        <Link
          href="/ung-ho"
          className="mt-7 inline-flex min-h-12 items-center justify-center gap-2 rounded-xl border-2 border-[#041E42] bg-[#FFF000] px-6 font-display text-base font-black tracking-wider text-[#041E42] uppercase shadow-[3px_3px_0_#041E42] transition hover:-translate-y-0.5 hover:bg-[#041E42] hover:text-[#FFF000]"
        >
          Về trang Ủng hộ
          <LuArrowRight className="size-4" aria-hidden />
        </Link>
        <Link href="/lien-he" className="mt-4 block font-display text-sm font-black tracking-wider text-[#1582E6] uppercase underline underline-offset-4 hover:text-[#041E42]">
          Liên hệ hỗ trợ
        </Link>
      </div>
    </section>
  );
}
