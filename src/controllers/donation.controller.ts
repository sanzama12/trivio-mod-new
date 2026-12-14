/**
 * CONTROLLER LAYER — DonationController
 * Quản lý các endpoint liên quan đến ủng hộ qua VNPay và doanh thu quản trị
 */
import { NextResponse, type NextRequest } from "next/server";
import { donationService, DonationUnavailableError, DonationValidationError } from "@/services/donation.service";
import { getCurrentUser, requireAdmin } from "@/lib/auth";
import { clientIp, jsonBody, tooMany } from "@/lib/http";
import { rateLimit } from "@/lib/rate-limit";
import { isDonationPaymentMethod, verifySepayAuthorization } from "@/services/donation-payment.service";

const STATUS_NO_STORE_HEADERS = { "Cache-Control": "private, no-store", "X-Robots-Tag": "noindex, nofollow" };
const TXN_REF_RE = /^(?:(?:TQ|TS|TM)[A-Fa-f0-9]{12}(?:[A-Fa-f0-9]{4})?|TROVIO(?:_|QR|SEPAY)[A-Fa-f0-9]{32})$/;

export class DonationController {
  /**
   * Khởi tạo giao dịch ủng hộ và nhận link thanh toán VNPay
   * POST /api/donations
   */
  static async createDonation(req: NextRequest): Promise<Response> {
    try {
      const ip = clientIp(req);
      const wait = await rateLimit(`donation:create:${ip}`, 12, 60);
      if (wait) return tooMany(wait);
      const { body, error } = await jsonBody<Record<string, unknown>>(req, 8 * 1024);
      if (error) return error;
      if (!body || typeof body !== "object" || Array.isArray(body)) {
        return NextResponse.json({ ok: false, message: "Thông tin đóng góp không hợp lệ." }, { status: 400 });
      }
      if (body?.method !== undefined && !isDonationPaymentMethod(body.method)) {
        return NextResponse.json({ ok: false, message: "Phương thức thanh toán không hợp lệ." }, { status: 400 });
      }
      const user = await getCurrentUser().catch(() => null);

      const result = await donationService.createDonation(
        {
          amount: Number(body.amount),
          donorName: typeof body.donorName === "string" ? body.donorName : undefined,
          donorEmail: typeof body.donorEmail === "string" ? body.donorEmail : undefined,
          message: typeof body.message === "string" ? body.message : undefined,
          bankCode: typeof body.bankCode === "string" ? body.bankCode : undefined,
          method: isDonationPaymentMethod(body?.method) ? body.method : undefined,
          origin: req.nextUrl.origin,
        },
        ip,
        user?.id ?? null
      );

      return NextResponse.json({
        ok: true,
        data: result,
      });
    } catch (err: unknown) {
      if (err instanceof DonationUnavailableError) {
        return NextResponse.json({ ok: false, message: err.message }, { status: 503 });
      }
      if (err instanceof DonationValidationError) {
        return NextResponse.json({ ok: false, message: err.message }, { status: 400 });
      }
      console.error("[DonationController.createDonation] Failed:", err instanceof Error ? err.name : "unknown");
      return NextResponse.json(
        { ok: false, message: "Không thể tạo liên kết thanh toán. Vui lòng thử lại sau." },
        { status: 500 }
      );
    }
  }

  /**
   * Xử lý callback khi người dùng hoàn tất thanh toán và được VNPay chuyển hướng về
   * GET /api/donations/vnpay-return
   */
  static async handleVnpayReturn(req: NextRequest): Promise<Response> {
    try {
      const searchParams = req.nextUrl.searchParams;
      const queryParams: Record<string, string> = {};
      searchParams.forEach((val, key) => {
        queryParams[key] = val;
      });

      const result = await donationService.processReturn(queryParams);

      const baseRedirectUrl = new URL("/ung-ho/ket-qua", req.nextUrl.origin);
      baseRedirectUrl.searchParams.set("status", result.success ? "success" : "failed");

      if (result.donation) {
        baseRedirectUrl.searchParams.set("txnRef", result.donation.vnpTxnRef);
        baseRedirectUrl.searchParams.set("amount", String(result.donation.amount));
        if (result.donation.vnpBankCode) {
          baseRedirectUrl.searchParams.set("bankCode", result.donation.vnpBankCode);
        }
        if (result.donation.vnpTransactionNo) {
          baseRedirectUrl.searchParams.set("transNo", result.donation.vnpTransactionNo);
        }
        if (result.donation.paidAt) {
          baseRedirectUrl.searchParams.set("paidAt", result.donation.paidAt);
        }
      }

      return NextResponse.redirect(baseRedirectUrl);
    } catch (err) {
      console.error("[DonationController.handleVnpayReturn] Error:", err);
      const fallbackUrl = new URL("/ung-ho/ket-qua?status=error&message=LoiXacThuc", req.nextUrl.origin);
      return NextResponse.redirect(fallbackUrl);
    }
  }

  /**
   * Xử lý Webhook IPN từ máy chủ VNPay (server-to-server)
   * GET /api/donations/vnpay-ipn
   */
  static async handleVnpayIpn(req: NextRequest): Promise<Response> {
    try {
      const searchParams = req.nextUrl.searchParams;
      const queryParams: Record<string, string> = {};
      searchParams.forEach((val, key) => {
        queryParams[key] = val;
      });

      const ipnResult = await donationService.processIpn(queryParams);
      return NextResponse.json(ipnResult);
    } catch (err) {
      console.error("[DonationController.handleVnpayIpn] Error:", err);
      return NextResponse.json({ RspCode: "99", Message: "Unknown Error" });
    }
  }

  /**
   * Xử lý callback khi người dùng hoàn tất thanh toán trên MoMo và được chuyển hướng về
   * GET /api/donations/momo-return
   */
  static async handleMomoReturn(req: NextRequest): Promise<Response> {
    try {
      const queryParams: Record<string, string> = {};
      req.nextUrl.searchParams.forEach((val, key) => {
        queryParams[key] = val;
      });
      const result = await donationService.processMomoReturn(queryParams);
      const redirectUrl = new URL("/ung-ho/ket-qua", req.nextUrl.origin);
      redirectUrl.searchParams.set("status", result.success ? "success" : "failed");
      if (result.donation) {
        redirectUrl.searchParams.set("txnRef", result.donation.vnpTxnRef);
        redirectUrl.searchParams.set("amount", String(result.donation.amount));
        redirectUrl.searchParams.set("bankCode", "MOMO");
        if (result.donation.vnpTransactionNo) {
          redirectUrl.searchParams.set("transNo", result.donation.vnpTransactionNo);
        }
        if (result.donation.paidAt) {
          redirectUrl.searchParams.set("paidAt", result.donation.paidAt);
        }
      } else if (typeof queryParams.orderId === "string" && TXN_REF_RE.test(queryParams.orderId)) {
        redirectUrl.searchParams.set("txnRef", queryParams.orderId);
      }
      return NextResponse.redirect(redirectUrl);
    } catch (err) {
      console.error("[DonationController.handleMomoReturn] Error:", err);
      return NextResponse.redirect(new URL("/ung-ho/ket-qua?status=error&message=LoiXacThucMoMo", req.nextUrl.origin));
    }
  }

  /**
   * Xử lý Webhook IPN từ máy chủ MoMo (POST /api/donations/momo-ipn)
   */
  static async handleMomoIpn(req: NextRequest): Promise<Response> {
    const { body, error } = await jsonBody<Record<string, unknown>>(req, 16 * 1024);
    if (error) return error;
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return NextResponse.json({ resultCode: 13, message: "Invalid payload" }, { status: 400 });
    }
    try {
      const outcome = await donationService.processMomoIpn(body);
      if (outcome.status === 204) {
        return new NextResponse(null, { status: 204 });
      }
      return NextResponse.json(
        { resultCode: outcome.resultCode, message: outcome.message },
        { status: outcome.status },
      );
    } catch (err) {
      console.error("[DonationController.handleMomoIpn] Error:", err);
      return NextResponse.json({ resultCode: 99, message: "Unknown Error" }, { status: 500 });
    }
  }

  /**
   * Lấy danh sách ủng hộ công khai để vinh danh
   * GET /api/donations
   */
  static async getPublicDonors(req: NextRequest): Promise<Response> {
    const limit = Number(req.nextUrl.searchParams.get("limit") || 8);
    const donors = await donationService.getRecentDonors(limit);
    return NextResponse.json(
      { ok: true, data: donors },
      {
        headers: {
          "Cache-Control": "public, max-age=30, s-maxage=60, stale-while-revalidate=120",
        },
      }
    );
  }

  /**
   * Lấy thống kê doanh thu và lịch sử giao dịch ủng hộ cho quản trị viên
   * GET /api/admin/donations
   */
  static async getAdminDonations(req: NextRequest): Promise<Response> {
    const { user, error } = await requireAdmin();
    if (error) return error;

    const sp = req.nextUrl.searchParams;
    const page = Math.max(1, Number(sp.get("page") || 1));
    const limit = Math.min(100, Math.max(1, Number(sp.get("limit") || 20)));
    const status = sp.get("status") || "all";
    const search = sp.get("q") || sp.get("search") || undefined;

    const [stats, listData] = await Promise.all([
      donationService.getAdminStats(),
      donationService.listAdminDonations({ page, limit, status, search }),
    ]);

    return NextResponse.json({
      ok: true,
      stats,
      items: listData.items,
      total: listData.total,
      page,
      limit,
    });
  }

  /** POST /api/donations/sepay-webhook */
  static async handleSepayWebhook(request: Request): Promise<Response> {
    if (!verifySepayAuthorization(request.headers.get("authorization"))) {
      return NextResponse.json({ success: false }, { status: 401 });
    }
    const { body, error } = await jsonBody<Record<string, unknown>>(request);
    if (error) return error;
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return NextResponse.json({ success: false }, { status: 400 });
    }
    try {
      await donationService.processSepayWebhook(body);
      return NextResponse.json({ success: true }, { status: 201 });
    } catch (err) {
      if (err instanceof DonationValidationError) {
        return NextResponse.json({ success: false, message: err.message }, { status: 400 });
      }
      console.error("[SePay webhook]", err);
      return NextResponse.json({ success: false }, { status: 500 });
    }
  }

  /** GET /api/donations/status/[txnRef] */
  static async getPaymentStatus(request: Request, txnRef: string): Promise<Response> {
    if (!TXN_REF_RE.test(txnRef)) {
      return NextResponse.json({ ok: false }, { status: 400, headers: STATUS_NO_STORE_HEADERS });
    }
    const wait = await rateLimit(`donation:status:${clientIp(request)}`, 120, 60);
    if (wait) return tooMany(wait);
    const donation = await donationService.getByTxnRef(txnRef);
    if (!donation) {
      const expiredRecord = await donationService.getExpiredByTxnRef(txnRef);
      if (!expiredRecord) return NextResponse.json({ ok: false }, { status: 404, headers: STATUS_NO_STORE_HEADERS });
      const late = await donationService.refreshExpiredQrPayment(expiredRecord);
      if (late.donation?.status === "success") {
        return NextResponse.json(
          {
            ok: true,
            data: {
              status: "success",
              expired: false,
              amount: late.donation.amount,
              paidAt: late.donation.paidAt,
              verificationUnavailable: false,
            },
          },
          { headers: STATUS_NO_STORE_HEADERS },
        );
      }
      return NextResponse.json(
        {
          ok: true,
          data: {
            status: "failed",
            expired: true,
            amount: expiredRecord.amount,
            paidAt: null,
            verificationUnavailable: late.verificationUnavailable,
          },
        },
        { headers: STATUS_NO_STORE_HEADERS },
      );
    }

    const checked = await donationService.refreshQrPayment(donation);
    const isExpired = "expired" in checked && Boolean(checked.expired);
    return NextResponse.json(
      {
        ok: true,
        data: {
          status: isExpired ? "failed" : checked.donation.status,
          expired: isExpired,
          amount: checked.donation.amount,
          paidAt: isExpired ? null : checked.donation.paidAt,
          verificationUnavailable: checked.verificationUnavailable,
        },
      },
      { headers: STATUS_NO_STORE_HEADERS },
    );
  }
}

