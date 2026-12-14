import { repositories, type DonationRecord, type DonationStats, type ExpiredDonationRecord } from "@database/repositories";
import { buildVnpayPaymentUrl, verifyVnpayCallback } from "./vnpay.service";
import { createMomoPayment, queryMomoTransaction, verifyMomoCallback } from "./momo.service";
import { randomUUID } from "node:crypto";
import { emailError } from "@/lib/email-validation";
import QRCode from "qrcode";
import {
  ANONYMOUS_DONOR_NAME,
  DONATION_EXPIRY_MINUTES,
  DONATION_EXPIRY_MS,
  DONATION_MAX_AMOUNT,
  DONATION_MIN_AMOUNT,
  MOMO_MAX_AMOUNT,
  publicDonorName,
  type DonationPayment,
  type DonationPaymentMethod,
} from "@/domain/donation";
import { buildTransferQr, getDonationPaymentAvailability, getTransferConfig, isDonationPaymentMethod } from "./donation-payment.service";
import { fetchBankHistory, matchingBankReference } from "./bank-history.service";
import { buildCongratulationEmail, DEFAULT_CONGRATULATION_TEMPLATE } from "./email-templates";
import { isMailerConfigured, sendMail } from "./mailer";

export interface CreateDonationInput {
  amount: number;
  donorName?: string;
  donorEmail?: string;
  message?: string;
  bankCode?: string;
  method?: DonationPaymentMethod;
  /** Origin gốc của request (dùng cho MoMo redirectUrl/ipnUrl khi không cấu hình cứng trong env). */
  origin?: string;
}

export type CreateDonationResult = DonationPayment;

export class DonationValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "DonationValidationError";
  }
}

export class DonationUnavailableError extends Error {}

// In-memory cache để loại bỏ query chậm trên trang chủ và API public
let cachedStats: DonationStats | null = null;
let statsCachedAt = 0;
const STATS_CACHE_TTL_MS = 60 * 1000; // 60s cache TTL

type PublicDonor = { id: string; name: string; amount: number; paidAt: string | null };
type PublicSummary = { totalAmount: number; donorCount: number; thisMonthAmount: number; latestPaidAt: string | null };
let cachedRecentDonors: PublicDonor[] | null = null;
let recentDonorsCachedAt = 0;
let cachedAllDonors: PublicDonor[] | null = null;
let allDonorsCachedAt = 0;
let cachedPublicSummary: PublicSummary | null = null;
let publicSummaryCachedAt = 0;
const RECENT_DONORS_CACHE_TTL_MS = 30 * 1000; // 30s cache TTL

export function invalidateDonationCache(): void {
  cachedStats = null;
  statsCachedAt = 0;
  cachedRecentDonors = null;
  recentDonorsCachedAt = 0;
  cachedAllDonors = null;
  allDonorsCachedAt = 0;
  cachedPublicSummary = null;
  publicSummaryCachedAt = 0;
}

export function isDonationExpired(createdAt?: string | null, nowMs = Date.now()): boolean {
  if (!createdAt) return false;
  const createdMs = Date.parse(createdAt);
  if (!Number.isFinite(createdMs)) return false;
  return nowMs - createdMs >= DONATION_EXPIRY_MS;
}

async function cleanupExpiredPending(): Promise<void> {
  const fn = repositories.donations.expirePendingOlderThan;
  if (typeof fn !== "function") return;
  const { deletedCount } = await fn(DONATION_EXPIRY_MINUTES);
  if (deletedCount > 0) invalidateDonationCache();
}

const notifiedDonations = new Set<string>();

function dispatchDonationSuccessMail(donation?: DonationRecord | null): void {
  if (!donation || donation.status !== "success" || !donation.donorEmail || !isMailerConfigured()) return;
  if (notifiedDonations.has(donation.vnpTxnRef)) return;
  if (notifiedDonations.size > 500) notifiedDonations.clear();
  notifiedDonations.add(donation.vnpTxnRef);

  const amountText = new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND" }).format(donation.amount);
  const appUrl = (process.env.APP_URL ?? "http://localhost:3000").replace(/\/$/, "");
  const mail = buildCongratulationEmail({
    recipientName: donation.donorName,
    recipientEmail: donation.donorEmail,
    highlightLabel: `Mã giao dịch ${donation.vnpTxnRef}`,
    highlightValue: amountText,
    ctaUrl: `${appUrl}${DEFAULT_CONGRATULATION_TEMPLATE.defaultHref}`,
  });

  void sendMail({
    to: donation.donorEmail,
    subject: mail.subject,
    text: mail.text,
    html: mail.html,
    idempotencyKey: `donation-congrats-${donation.vnpTxnRef}`,
  }).catch(() => undefined);
}

export const donationService = {
  getByTxnRef: (txnRef: string) => repositories.donations.getByTxnRef(txnRef),
  getExpiredByTxnRef: async (txnRef: string): Promise<ExpiredDonationRecord | null> => {
    const fn = repositories.donations.getExpiredByTxnRef;
    return typeof fn === "function" ? fn(txnRef) : null;
  },
  cleanupExpiredPending,
  async rangeReport(from: string, to: string) {
    await cleanupExpiredPending();
    return repositories.donations.rangeReport(from, to);
  },
  async refreshQrPayment(donation: DonationRecord, fetchImpl: typeof fetch = fetch) {
    if (donation.status !== "pending") {
      return { donation, verificationUnavailable: false, expired: false };
    }
    const isQrRef = /^(?:TQ[A-F0-9]{12}(?:[A-F0-9]{4})?|TROVIOQR[A-F0-9]{32})$/.test(donation.vnpTxnRef);
    const isMomoRef = /^TM[A-F0-9]{16}$/.test(donation.vnpTxnRef);
    let verificationUnavailable = false;
    if (isMomoRef) {
      const momoStatus = await queryMomoTransaction(donation.vnpTxnRef, fetchImpl);
      if (!momoStatus.available) {
        verificationUnavailable = true;
      } else if (momoStatus.isSuccess && (momoStatus.amount === null || momoStatus.amount === Math.round(donation.amount))) {
        const updated = await repositories.donations.updatePaymentResult(donation.vnpTxnRef, {
          status: "success",
          transactionNo: momoStatus.transactionNo,
          bankCode: "MOMO",
          cardType: momoStatus.payType,
          payDate: null,
          responseCode: String(momoStatus.resultCode),
        });
        invalidateDonationCache();
        const confirmed = updated ?? (await repositories.donations.getByTxnRef(donation.vnpTxnRef)) ?? donation;
        dispatchDonationSuccessMail(confirmed);
        return { donation: confirmed, verificationUnavailable: false, expired: false };
      } else if (momoStatus.isFailed) {
        const updated = await repositories.donations.updatePaymentResult(donation.vnpTxnRef, {
          status: "failed",
          transactionNo: momoStatus.transactionNo,
          bankCode: "MOMO",
          cardType: momoStatus.payType,
          payDate: null,
          responseCode: String(momoStatus.resultCode),
        });
        invalidateDonationCache();
        return {
          donation: updated ?? { ...donation, status: "failed" as const },
          verificationUnavailable: false,
          expired: false,
        };
      }
    } else if (isQrRef) {
      const bank = getTransferConfig("qr");
      const transfers = bank ? await fetchBankHistory(fetchImpl) : null;
      if (!bank || !transfers) {
        verificationUnavailable = true;
      } else {
        const matched = transfers.map((transfer) => ({
          transfer,
          reference: matchingBankReference(transfer, {
            accountNumber: bank.accountNumber, amount: donation.amount, txnRef: donation.vnpTxnRef,
          }),
        })).find((item) => item.reference);
        if (matched) {
          const truncatedReference = matched.reference === donation.vnpTxnRef ? undefined : matched.reference;
          const confirmed = truncatedReference
            ? await repositories.donations.confirmBankTransfer(donation.vnpTxnRef, donation.amount, matched.transfer.transactionId, bank.bankCode, truncatedReference)
            : await repositories.donations.confirmBankTransfer(donation.vnpTxnRef, donation.amount, matched.transfer.transactionId, bank.bankCode);
          if (confirmed) {
            invalidateDonationCache();
            dispatchDonationSuccessMail(confirmed);
            return { donation: confirmed, verificationUnavailable: false, expired: false };
          }
          return {
            donation: await repositories.donations.getByTxnRef(donation.vnpTxnRef) ?? donation,
            verificationUnavailable: false,
            expired: false,
          };
        }
      }
    }

    if (isDonationExpired(donation.createdAt)) {
      const expireFn = repositories.donations.expireSingleIfStale;
      if (typeof expireFn === "function") {
        await expireFn(donation.vnpTxnRef, DONATION_EXPIRY_MINUTES);
      }
      invalidateDonationCache();
      return {
        donation: { ...donation, status: "failed" as const },
        verificationUnavailable,
        expired: true,
      };
    }

    return { donation, verificationUnavailable, expired: false };
  },
  async refreshExpiredQrPayment(expired: ExpiredDonationRecord, fetchImpl: typeof fetch = fetch) {
    const isMomoRef = /^TM[A-F0-9]{16}$/.test(expired.vnpTxnRef);
    if (isMomoRef) {
      const momoStatus = await queryMomoTransaction(expired.vnpTxnRef, fetchImpl);
      if (!momoStatus.available) {
        return { donation: null as DonationRecord | null, verificationUnavailable: true, expired: true };
      }
      if (!momoStatus.isSuccess || (momoStatus.amount !== null && momoStatus.amount !== Math.round(expired.amount))) {
        return { donation: null as DonationRecord | null, verificationUnavailable: false, expired: true };
      }
      const restoreFn = repositories.donations.restoreAndUpdateLateVnpay;
      const restored = typeof restoreFn === "function"
        ? await restoreFn(expired.vnpTxnRef, {
            transactionNo: momoStatus.transactionNo,
            bankCode: "MOMO",
            cardType: momoStatus.payType,
            payDate: null,
            responseCode: String(momoStatus.resultCode),
          })
        : null;
      if (restored) {
        invalidateDonationCache();
        dispatchDonationSuccessMail(restored);
        return { donation: restored, verificationUnavailable: false, expired: false };
      }
      const existing = await repositories.donations.getByTxnRef(expired.vnpTxnRef);
      if (existing?.status === "success") {
        return { donation: existing, verificationUnavailable: false, expired: false };
      }
      return { donation: null as DonationRecord | null, verificationUnavailable: false, expired: true };
    }
    const isQrRef = /^(?:TQ[A-F0-9]{12}(?:[A-F0-9]{4})?|TROVIOQR[A-F0-9]{32})$/.test(expired.vnpTxnRef);
    if (!isQrRef) {
      return { donation: null as DonationRecord | null, verificationUnavailable: false, expired: true };
    }
    const bank = getTransferConfig("qr");
    if (!bank) return { donation: null as DonationRecord | null, verificationUnavailable: true, expired: true };
    const transfers = await fetchBankHistory(fetchImpl);
    if (!transfers) return { donation: null as DonationRecord | null, verificationUnavailable: true, expired: true };
    const matched = transfers.map((transfer) => ({
      transfer,
      reference: matchingBankReference(transfer, {
        accountNumber: bank.accountNumber, amount: expired.amount, txnRef: expired.vnpTxnRef,
      }),
    })).find((item) => item.reference);
    if (!matched) return { donation: null as DonationRecord | null, verificationUnavailable: false, expired: true };

    const truncatedReference = matched.reference === expired.vnpTxnRef ? undefined : matched.reference;
    const restoreFn = repositories.donations.restoreAndConfirmLateTransfer;
    const restored = typeof restoreFn === "function"
      ? (truncatedReference
        ? await restoreFn(expired.vnpTxnRef, expired.amount, matched.transfer.transactionId, bank.bankCode, truncatedReference)
        : await restoreFn(expired.vnpTxnRef, expired.amount, matched.transfer.transactionId, bank.bankCode))
      : null;
    if (restored) {
      invalidateDonationCache();
      dispatchDonationSuccessMail(restored);
      return { donation: restored, verificationUnavailable: false, expired: false };
    }
    const existing = await repositories.donations.getByTxnRef(expired.vnpTxnRef);
    if (existing?.status === "success") {
      return { donation: existing, verificationUnavailable: false, expired: false };
    }
    return { donation: null as DonationRecord | null, verificationUnavailable: false, expired: true };
  },
  /**
   * Khởi tạo giao dịch ủng hộ và tạo link thanh toán VNPay
   */
  async createDonation(
    input: CreateDonationInput,
    clientIp?: string | null,
    userId?: string | null
  ): Promise<CreateDonationResult> {
    const rawAmount = Number(input.amount);
    if (!Number.isSafeInteger(rawAmount) || rawAmount < DONATION_MIN_AMOUNT) {
      throw new DonationValidationError(`Số tiền ủng hộ tối thiểu là ${DONATION_MIN_AMOUNT.toLocaleString("vi-VN")} VNĐ.`);
    }
    if (rawAmount > DONATION_MAX_AMOUNT) {
      throw new DonationValidationError("Số tiền ủng hộ tối đa cho mỗi lượt là 100.000.000 VNĐ.");
    }
    const amount = Math.round(rawAmount);

    let donorName = (input.donorName || "").trim();
    if (!donorName) {
      donorName = ANONYMOUS_DONOR_NAME;
    } else if (donorName.length > 80) {
      donorName = donorName.slice(0, 80);
    }

    let donorEmail: string | null = null;
    if (input.donorEmail && input.donorEmail.trim()) {
      const trimmedEmail = input.donorEmail.trim();
      if (emailError(trimmedEmail)) {
        throw new DonationValidationError("Địa chỉ email không đúng định dạng.");
      }
      donorEmail = trimmedEmail;
    }

    let message: string | null = null;
    if (input.message && input.message.trim()) {
      message = input.message.trim().slice(0, 500);
    }

    const method = input.method ?? "vnpay";
    if (!isDonationPaymentMethod(method)) throw new DonationValidationError("Phương thức thanh toán không hợp lệ.");
    if (method === "momo" && amount > MOMO_MAX_AMOUNT) {
      throw new DonationValidationError(`Hạn mức thanh toán qua Ví MoMo tối đa là ${MOMO_MAX_AMOUNT.toLocaleString("vi-VN")} VNĐ mỗi lần.`);
    }
    if (!getDonationPaymentAvailability()[method]) throw new DonationUnavailableError("Phương thức này đang chờ cấu hình nhận tiền. Vui lòng chọn phương thức khác hoặc liên hệ đội ngũ.");
    if (input.bankCode && !["VNPAYQR", "VNBANK", "INTCARD"].includes(input.bankCode)) {
      throw new DonationValidationError("Phương thức thanh toán không hợp lệ.");
    }
    const cleanOrigin = input.origin?.replace(/\/$/, "");
    for (let attempt = 0; attempt < 3; attempt++) {
      const prefix = method === "vnpay" ? "TROVIO_" : method === "sepay" ? "TS" : method === "momo" ? "TM" : "TQ";
      const txnRef = `${prefix}${randomUUID().replaceAll("-", "").slice(0, method === "vnpay" ? 32 : 16).toUpperCase()}`;
      const orderInfo = `Ung ho Trovio ${txnRef}`;
      const paymentUrl = method === "vnpay" ? buildVnpayPaymentUrl({
        txnRef, amount, orderInfo, ipAddress: clientIp, bankCode: input.bankCode,
      }) : "";
      const payment = method === "vnpay"
        ? { qrImageUrl: await QRCode.toDataURL(paymentUrl, { width: 320, margin: 4, errorCorrectionLevel: "M" }) }
        : method === "momo"
          ? { qrImageUrl: "" }
          : buildTransferQr(method, amount, txnRef);

      try {
        const donation = await repositories.donations.create({
          donorName,
          donorEmail,
          amount,
          message,
          orderInfo,
          vnpTxnRef: txnRef,
          ipAddress: clientIp ?? null,
          userId: userId ?? null,
        });
        const createdMs = donation.createdAt && Number.isFinite(Date.parse(donation.createdAt))
          ? Date.parse(donation.createdAt)
          : Date.now();
        const expiresAt = new Date(createdMs + DONATION_EXPIRY_MS).toISOString();

        if (method === "momo") {
          try {
            const momo = await createMomoPayment({
              orderId: txnRef,
              amount,
              orderInfo,
              redirectUrl: process.env.MOMO_REDIRECT_URL?.trim() || (cleanOrigin ? `${cleanOrigin}/api/donations/momo-return` : undefined),
              ipnUrl: process.env.MOMO_IPN_URL?.trim() || (cleanOrigin ? `${cleanOrigin}/api/donations/momo-ipn` : undefined),
            });
            const qrTarget = momo.isSandbox ? momo.payUrl : (momo.qrCodeUrl || momo.payUrl);
            const qrImageUrl = await QRCode.toDataURL(qrTarget, { width: 320, margin: 4, errorCorrectionLevel: "M" });
            return {
              donationId: donation.id,
              txnRef,
              paymentUrl: momo.payUrl,
              qrImageUrl,
              deeplink: momo.deeplink ?? undefined,
              isSandbox: momo.isSandbox,
              amount,
              method,
              expiresAt,
            };
          } catch (momoErr) {
            await repositories.donations.updatePaymentResult(txnRef, {
              status: "failed",
              bankCode: "MOMO",
              responseCode: "MOMO_INIT_ERR",
            }).catch(() => null);
            const reason = momoErr instanceof Error ? momoErr.message : "Không thể kết nối cổng MoMo.";
            throw new DonationUnavailableError(reason);
          }
        }

        return { donationId: donation.id, txnRef, paymentUrl, amount, method, expiresAt, ...payment };
      } catch (error) {
        if ((error as { code?: string })?.code !== "23505" || attempt === 2) throw error;
      }
    }
    throw new Error("Không thể tạo mã giao dịch duy nhất.");
  },

  async processSepayWebhook(payload: Record<string, unknown>): Promise<void> {
    if (payload.transferType !== "in") return;
    const transactionId = payload.id;
    const amount = Number(payload.transferAmount);
    if ((!Number.isSafeInteger(transactionId) && typeof transactionId !== "string") || !transactionId || !Number.isSafeInteger(amount) || amount <= 0) {
      throw new DonationValidationError("Giao dịch SePay không hợp lệ.");
    }
    const content = `${typeof payload.code === "string" ? payload.code : ""} ${typeof payload.content === "string" ? payload.content : ""}`;
    const refs = [...new Set(content.toUpperCase().match(/(?:TQ|TS)[A-F0-9]{16}(?![A-Z0-9])|(?:TQ|TS)[A-F0-9]{12}(?![A-Z0-9])|TROVIO(?:SEPAY|QR)[A-F0-9]{32}(?![A-Z0-9])/g))];
    if (refs.length !== 1) return;
    const txnRef = refs[0];
    const config = getTransferConfig(txnRef.startsWith("TROVIOSEPAY") || txnRef.startsWith("TS") ? "sepay" : "qr");
    if (!config || String(payload.accountNumber ?? "") !== config.accountNumber) {
      throw new DonationValidationError("Tài khoản nhận tiền không khớp.");
    }
    const existing = await repositories.donations.getByTxnRef(txnRef);
    if (!existing) {
      const expired = await donationService.getExpiredByTxnRef(txnRef);
      if (!expired) return;
      if (expired.amount !== amount) throw new DonationValidationError("Số tiền không khớp với giao dịch.");
      const restoreFn = repositories.donations.restoreAndConfirmLateTransfer;
      if (typeof restoreFn === "function") {
        const restored = await restoreFn(txnRef, amount, `SEPAY_${transactionId}`, config.bankCode);
        invalidateDonationCache();
        dispatchDonationSuccessMail(restored);
      }
      return;
    }
    if (existing.amount !== amount) throw new DonationValidationError("Số tiền không khớp với giao dịch.");
    if (existing.status !== "pending") return;
    const confirmed = await repositories.donations.confirmBankTransfer(txnRef, amount, `SEPAY_${transactionId}`, config.bankCode);
    invalidateDonationCache();
    dispatchDonationSuccessMail(confirmed);
  },

  /**
   * Xử lý kết quả trả về từ trình duyệt của người dùng (VNPay Return URL)
   */
  async processReturn(queryParams: Record<string, string | string[] | undefined>): Promise<{
    success: boolean;
    message: string;
    donation: DonationRecord | null;
  }> {
    const verified = verifyVnpayCallback(queryParams);
    if (!verified.isValid) {
      return {
        success: false,
        message: "Chữ ký xác thực giao dịch VNPay không hợp lệ.",
        donation: null,
      };
    }

    const existing = await repositories.donations.getByTxnRef(verified.txnRef);
    if (!existing) {
      const expired = await donationService.getExpiredByTxnRef(verified.txnRef);
      if (!expired) {
        return {
          success: false,
          message: "Không tìm thấy thông tin đơn giao dịch trong hệ thống.",
          donation: null,
        };
      }
      if (Number(expired.amount) !== verified.amount) {
        return { success: false, message: "Số tiền xác thực không khớp với giao dịch.", donation: null };
      }
      if (verified.isSuccess) {
        const restoreVnpay = repositories.donations.restoreAndUpdateLateVnpay;
        const restored = typeof restoreVnpay === "function"
          ? await restoreVnpay(verified.txnRef, {
              transactionNo: verified.transactionNo,
              bankCode: verified.bankCode,
              cardType: verified.cardType,
              payDate: verified.payDate,
              responseCode: verified.responseCode,
            })
          : null;
        if (restored) {
          invalidateDonationCache();
          dispatchDonationSuccessMail(restored);
          return {
            success: true,
            message: "Thanh toán ủng hộ thành công! Chân thành cảm ơn tấm lòng hảo tâm của bạn.",
            donation: restored,
          };
        }
      }
      return {
        success: false,
        message: "Đơn thanh toán đã hết hạn (quá 60 phút) và chưa ghi nhận thanh toán.",
        donation: null,
      };
    }

    if (Number(existing.amount) !== verified.amount) {
      return { success: false, message: "Số tiền xác thực không khớp với giao dịch.", donation: null };
    }

    // Cập nhật trạng thái nếu đơn vẫn đang pending
    if (existing.status === "pending") {
      const updated = await repositories.donations.updatePaymentResult(verified.txnRef, {
        status: verified.isSuccess ? "success" : "failed",
        transactionNo: verified.transactionNo,
        bankCode: verified.bankCode,
        cardType: verified.cardType,
        payDate: verified.payDate,
        responseCode: verified.responseCode,
      });

      // Xóa cache thống kê & danh sách để cập nhật doanh thu ngay lập tức
      invalidateDonationCache();

      const confirmed = updated ?? await repositories.donations.getByTxnRef(verified.txnRef) ?? existing;
      dispatchDonationSuccessMail(confirmed);
      return {
        success: confirmed.status === "success",
        message: confirmed.status === "success"
          ? "Thanh toán ủng hộ thành công! Chân thành cảm ơn tấm lòng hảo tâm của bạn."
          : `Giao dịch chưa hoàn tất (Mã lỗi: ${verified.responseCode}).`,
        donation: confirmed,
      };
    }

    return {
      success: existing.status === "success",
      message:
        existing.status === "success"
          ? "Giao dịch đã được ghi nhận thành công trước đó."
          : `Giao dịch không thành công (Mã phản hồi: ${existing.vnpResponseCode || "không xác định"}).`,
      donation: existing,
    };
  },

  /**
   * Xử lý webhook Instant Payment Notification (IPN) ngầm từ máy chủ VNPay
   */
  async processIpn(queryParams: Record<string, string | string[] | undefined>): Promise<{
    RspCode: string;
    Message: string;
  }> {
    const verified = verifyVnpayCallback(queryParams);
    if (!verified.isValid) {
      return { RspCode: "97", Message: "Invalid Checksum" };
    }

    const existing = await repositories.donations.getByTxnRef(verified.txnRef);
    if (!existing) {
      const expired = await donationService.getExpiredByTxnRef(verified.txnRef);
      if (!expired) return { RspCode: "01", Message: "Order Not Found" };
      if (Math.round(expired.amount) !== verified.amount) {
        return { RspCode: "04", Message: "Invalid Amount" };
      }
      if (!verified.isSuccess) {
        return { RspCode: "00", Message: "Order Expired" };
      }
      const restoreVnpay = repositories.donations.restoreAndUpdateLateVnpay;
      const restored = typeof restoreVnpay === "function"
        ? await restoreVnpay(verified.txnRef, {
            transactionNo: verified.transactionNo,
            bankCode: verified.bankCode,
            cardType: verified.cardType,
            payDate: verified.payDate,
            responseCode: verified.responseCode,
          })
        : null;
      if (!restored) return { RspCode: "99", Message: "Confirmation not saved" };
      invalidateDonationCache();
      dispatchDonationSuccessMail(restored);
      return { RspCode: "00", Message: "Confirm Success" };
    }

    // Kiểm tra số tiền khớp
    if (Math.round(existing.amount) !== verified.amount) {
      return { RspCode: "04", Message: "Invalid Amount" };
    }

    // Nếu đã cập nhật rồi thì trả về idempotent
    if (existing.status !== "pending") {
      return { RspCode: "02", Message: "Order already confirmed" };
    }

    const updated = await repositories.donations.updatePaymentResult(verified.txnRef, {
      status: verified.isSuccess ? "success" : "failed",
      transactionNo: verified.transactionNo,
      bankCode: verified.bankCode,
      cardType: verified.cardType,
      payDate: verified.payDate,
      responseCode: verified.responseCode,
    });

    if (!updated) {
      const latest = await repositories.donations.getByTxnRef(verified.txnRef);
      if (!latest) return { RspCode: "01", Message: "Order Not Found" };
      return latest.status === "pending"
        ? { RspCode: "99", Message: "Confirmation not saved" }
        : { RspCode: "02", Message: "Order already confirmed" };
    }

    // Cập nhật doanh thu ngay tức thì
    invalidateDonationCache();
    dispatchDonationSuccessMail(updated);

    return { RspCode: "00", Message: "Confirm Success" };
  },

  /**
   * Xử lý kết quả trả về từ trình duyệt sau khi thanh toán MoMo (GET /api/donations/momo-return)
   */
  async processMomoReturn(queryParams: Record<string, unknown>): Promise<{
    success: boolean;
    message: string;
    donation: DonationRecord | null;
  }> {
    const verified = verifyMomoCallback(queryParams);
    if (!verified.isValid) {
      return {
        success: false,
        message: "Chữ ký xác thực giao dịch MoMo không hợp lệ.",
        donation: null,
      };
    }

    const existing = await repositories.donations.getByTxnRef(verified.txnRef);
    if (!existing) {
      const expired = await donationService.getExpiredByTxnRef(verified.txnRef);
      if (!expired) {
        return {
          success: false,
          message: "Không tìm thấy thông tin đơn giao dịch MoMo trong hệ thống.",
          donation: null,
        };
      }
      if (Math.round(expired.amount) !== verified.amount) {
        return { success: false, message: "Số tiền xác thực MoMo không khớp với giao dịch.", donation: null };
      }
      if (verified.isSuccess) {
        const restoreFn = repositories.donations.restoreAndUpdateLateVnpay;
        const restored = typeof restoreFn === "function"
          ? await restoreFn(verified.txnRef, {
              transactionNo: verified.transactionNo,
              bankCode: "MOMO",
              cardType: verified.payType,
              payDate: null,
              responseCode: String(verified.resultCode),
            })
          : null;
        if (restored) {
          invalidateDonationCache();
          dispatchDonationSuccessMail(restored);
          return {
            success: true,
            message: "Thanh toán ủng hộ qua MoMo thành công! Chân thành cảm ơn tấm lòng của bạn.",
            donation: restored,
          };
        }
      }
      return {
        success: false,
        message: "Đơn thanh toán MoMo đã hết hạn và chưa ghi nhận thanh toán.",
        donation: null,
      };
    }

    if (Math.round(existing.amount) !== verified.amount) {
      return { success: false, message: "Số tiền xác thực MoMo không khớp với giao dịch.", donation: null };
    }

    if (existing.status === "pending" && !verified.isPending) {
      const updated = await repositories.donations.updatePaymentResult(verified.txnRef, {
        status: verified.isSuccess ? "success" : "failed",
        transactionNo: verified.transactionNo,
        bankCode: "MOMO",
        cardType: verified.payType,
        payDate: null,
        responseCode: String(verified.resultCode),
      });
      invalidateDonationCache();
      const confirmed = updated ?? (await repositories.donations.getByTxnRef(verified.txnRef)) ?? existing;
      dispatchDonationSuccessMail(confirmed);
      return {
        success: confirmed.status === "success",
        message: confirmed.status === "success"
          ? "Thanh toán ủng hộ qua MoMo thành công! Chân thành cảm ơn tấm lòng của bạn."
          : `Giao dịch MoMo chưa hoàn tất (Mã: ${verified.resultCode}).`,
        donation: confirmed,
      };
    }

    return {
      success: existing.status === "success",
      message: existing.status === "success"
        ? "Giao dịch MoMo đã được ghi nhận thành công trước đó."
        : verified.isPending
          ? "Giao dịch MoMo đang được xử lý."
          : `Giao dịch MoMo không thành công (Mã: ${existing.vnpResponseCode || verified.resultCode}).`,
      donation: existing,
    };
  },

  /**
   * Xử lý Webhook IPN (Instant Payment Notification) từ máy chủ MoMo (POST /api/donations/momo-ipn)
   * Đảm bảo idempotent tuyệt đối và kiểm tra HMAC-SHA256 + khớp số tiền.
   */
  async processMomoIpn(payload: Record<string, unknown>): Promise<{
    ok: boolean;
    status: number;
    resultCode: number;
    message: string;
  }> {
    const verified = verifyMomoCallback(payload);
    if (!verified.isValid) {
      return { ok: false, status: 400, resultCode: 13, message: "Invalid MoMo signature" };
    }

    const existing = await repositories.donations.getByTxnRef(verified.txnRef);
    if (!existing) {
      const expired = await donationService.getExpiredByTxnRef(verified.txnRef);
      if (!expired) {
        return { ok: false, status: 404, resultCode: 20, message: "Order not found" };
      }
      if (Math.round(expired.amount) !== verified.amount) {
        return { ok: false, status: 400, resultCode: 21, message: "Invalid amount" };
      }
      if (!verified.isSuccess) {
        return { ok: true, status: 204, resultCode: 0, message: "Expired order acknowledged" };
      }
      const restoreFn = repositories.donations.restoreAndUpdateLateVnpay;
      const restored = typeof restoreFn === "function"
        ? await restoreFn(verified.txnRef, {
            transactionNo: verified.transactionNo,
            bankCode: "MOMO",
            cardType: verified.payType,
            payDate: null,
            responseCode: String(verified.resultCode),
          })
        : null;
      if (!restored) {
        return { ok: false, status: 500, resultCode: 99, message: "Confirmation not saved" };
      }
      invalidateDonationCache();
      dispatchDonationSuccessMail(restored);
      return { ok: true, status: 204, resultCode: 0, message: "Late MoMo payment restored" };
    }

    if (Math.round(existing.amount) !== verified.amount) {
      return { ok: false, status: 400, resultCode: 21, message: "Invalid amount" };
    }

    if (existing.status !== "pending") {
      return { ok: true, status: 204, resultCode: 0, message: "Order already confirmed" };
    }

    if (verified.isPending) {
      return { ok: true, status: 204, resultCode: 0, message: "Pending acknowledged" };
    }

    const updated = await repositories.donations.updatePaymentResult(verified.txnRef, {
      status: verified.isSuccess ? "success" : "failed",
      transactionNo: verified.transactionNo,
      bankCode: "MOMO",
      cardType: verified.payType,
      payDate: null,
      responseCode: String(verified.resultCode),
    });

    if (!updated) {
      const latest = await repositories.donations.getByTxnRef(verified.txnRef);
      if (!latest) return { ok: false, status: 404, resultCode: 20, message: "Order not found" };
      return latest.status === "pending"
        ? { ok: false, status: 500, resultCode: 99, message: "Confirmation not saved" }
        : { ok: true, status: 204, resultCode: 0, message: "Order already confirmed" };
    }

    invalidateDonationCache();
    dispatchDonationSuccessMail(updated);
    return { ok: true, status: 204, resultCode: 0, message: "Confirm Success" };
  },

  /**
   * Thống kê tổng hợp doanh thu và số liệu ủng hộ cho quản trị viên (có RAM cache 60s)
   */
  /** Lịch sử đóng góp của chính tài khoản đang đăng nhập (không chứa IP hay mã nội bộ của cổng thanh toán). */
  async listForUser(userId: string): Promise<Array<Pick<DonationRecord, "id" | "amount" | "status" | "message" | "vnpTxnRef" | "vnpBankCode" | "vnpTransactionNo" | "createdAt" | "paidAt">>> {
    await cleanupExpiredPending();
    const rows = await repositories.donations.listByUser(userId);
    return rows.map(({ id, amount, status, message, vnpTxnRef, vnpBankCode, vnpTransactionNo, createdAt, paidAt }) => ({
      id, amount, status, message, vnpTxnRef, vnpBankCode, vnpTransactionNo, createdAt, paidAt,
    }));
  },

  async getAdminStats(forceRefresh = false): Promise<DonationStats> {
    await cleanupExpiredPending();
    const now = Date.now();
    if (!forceRefresh && cachedStats && now - statsCachedAt < STATS_CACHE_TTL_MS) {
      return cachedStats;
    }
    const stats = await repositories.donations.getStats();
    cachedStats = stats;
    statsCachedAt = now;
    return stats;
  },

  /**
   * Danh sách lịch sử giao dịch ủng hộ cho quản trị viên (có phân trang & lọc)
   */
  async listAdminDonations(params?: {
    status?: string;
    search?: string;
    page?: number;
    limit?: number;
  }): Promise<{ items: DonationRecord[]; total: number }> {
    await cleanupExpiredPending();
    return repositories.donations.list(params);
  },

  /**
   * Danh sách người ủng hộ gần đây công khai (có RAM cache 30s)
   */
  async getRecentDonors(limit = 8, forceRefresh = false): Promise<PublicDonor[]> {
    const now = Date.now();
    if (
      !forceRefresh &&
      limit === 8 &&
      cachedRecentDonors &&
      now - recentDonorsCachedAt < RECENT_DONORS_CACHE_TTL_MS
    ) {
      return cachedRecentDonors;
    }
    const items = (await repositories.donations.getRecentSuccess(limit)).map(({ id, donorName, amount, paidAt }) => ({
      id, name: publicDonorName(donorName), amount, paidAt,
    }));
    if (limit === 8) {
      cachedRecentDonors = items;
      recentDonorsCachedAt = now;
    }
    return items;
  },

  /**
   * Toàn bộ danh sách ủng hộ đã xác nhận để hiển thị minh bạch trên trang /ung-ho (có RAM cache 30s)
   */
  async getAllPublicDonors(forceRefresh = false): Promise<PublicDonor[]> {
    const now = Date.now();
    if (!forceRefresh && cachedAllDonors && now - allDonorsCachedAt < RECENT_DONORS_CACHE_TTL_MS) {
      return cachedAllDonors;
    }
    const items = (await repositories.donations.getRecentSuccess(500)).map(({ id, donorName, amount, paidAt }) => ({
      id, name: publicDonorName(donorName), amount, paidAt,
    }));
    cachedAllDonors = items;
    allDonorsCachedAt = now;
    return items;
  },

  /**
   * Thống kê tổng hợp công khai phục vụ minh bạch trên trang ủng hộ (không chứa PII)
   */
  async getPublicSummary(forceRefresh = false): Promise<PublicSummary> {
    const now = Date.now();
    if (!forceRefresh && cachedPublicSummary && now - publicSummaryCachedAt < RECENT_DONORS_CACHE_TTL_MS) {
      return cachedPublicSummary;
    }
    const summary = await repositories.donations.getPublicSummary();
    cachedPublicSummary = summary;
    publicSummaryCachedAt = now;
    return summary;
  },
};

