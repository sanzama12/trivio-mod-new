/**
 * SERVICE LAYER — Cổng thanh toán MoMo Payment Gateway API v2 (All-in-One / captureWallet)
 *
 * Chuẩn kỹ thuật MoMo Developers v2:
 * - Khởi tạo giao dịch: POST {MOMO_API_URL}/create (HMAC-SHA256)
 * - Truy vấn trạng thái: POST {MOMO_API_URL}/query (HMAC-SHA256)
 * - Xác thực IPN & Return URL: HMAC-SHA256 + crypto.timingSafeEqual chống timing attack
 * - Hỗ trợ chuyển đổi mượt giữa Sandbox (test-payment.momo.vn) và Production (payment.momo.vn)
 *   chỉ qua biến môi trường, không hardcode secret trong mã nguồn.
 */
import crypto from "node:crypto";

export interface MomoConfig {
  partnerCode: string;
  accessKey: string;
  secretKey: string;
  apiBaseUrl: string;
  redirectUrl: string;
  ipnUrl: string;
  partnerName: string;
  storeId: string;
  isSandbox: boolean;
}

const DEFAULT_MOMO_SANDBOX_API = "https://test-payment.momo.vn/v2/gateway/api";

export function isMomoConfigured(): boolean {
  return Boolean(
    process.env.MOMO_PARTNER_CODE?.trim() &&
      process.env.MOMO_ACCESS_KEY?.trim() &&
      process.env.MOMO_SECRET_KEY?.trim(),
  );
}

export function getMomoConfig(): MomoConfig {
  if (!isMomoConfigured()) {
    throw new Error("Cổng thanh toán MoMo chưa được cấu hình.");
  }
  const appUrl = (
    process.env.APP_URL?.trim() ||
    (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL.trim()}` : "http://localhost:3000")
  ).replace(/\/$/, "");
  const apiBaseUrl = (process.env.MOMO_API_URL?.trim() || DEFAULT_MOMO_SANDBOX_API).replace(/\/$/, "");
  const isSandbox = /test-payment\.momo\.vn/i.test(apiBaseUrl);

  return {
    partnerCode: process.env.MOMO_PARTNER_CODE!.trim(),
    accessKey: process.env.MOMO_ACCESS_KEY!.trim(),
    secretKey: process.env.MOMO_SECRET_KEY!.trim(),
    apiBaseUrl,
    redirectUrl: process.env.MOMO_REDIRECT_URL?.trim() || `${appUrl}/api/donations/momo-return`,
    ipnUrl: process.env.MOMO_IPN_URL?.trim() || `${appUrl}/api/donations/momo-ipn`,
    partnerName: process.env.MOMO_PARTNER_NAME?.trim() || "Trovio",
    storeId: process.env.MOMO_STORE_ID?.trim() || "TrovioWeb",
    isSandbox,
  };
}

function hmacSha256Hex(rawSignature: string, secretKey: string): string {
  return crypto.createHmac("sha256", secretKey).update(Buffer.from(rawSignature, "utf-8")).digest("hex");
}

function safeHexEqual(expected: string, received: string): boolean {
  if (!expected || !received || expected.length !== received.length) return false;
  return crypto.timingSafeEqual(
    Buffer.from(expected.toLowerCase(), "utf-8"),
    Buffer.from(received.toLowerCase(), "utf-8"),
  );
}

export function signMomoCreateRequest(
  params: {
    accessKey: string;
    amount: number;
    extraData: string;
    ipnUrl: string;
    orderId: string;
    orderInfo: string;
    partnerCode: string;
    redirectUrl: string;
    requestId: string;
    requestType: string;
  },
  secretKey: string,
): string {
  const raw =
    `accessKey=${params.accessKey}` +
    `&amount=${params.amount}` +
    `&extraData=${params.extraData}` +
    `&ipnUrl=${params.ipnUrl}` +
    `&orderId=${params.orderId}` +
    `&orderInfo=${params.orderInfo}` +
    `&partnerCode=${params.partnerCode}` +
    `&redirectUrl=${params.redirectUrl}` +
    `&requestId=${params.requestId}` +
    `&requestType=${params.requestType}`;
  return hmacSha256Hex(raw, secretKey);
}

export function signMomoQueryRequest(
  params: {
    accessKey: string;
    orderId: string;
    partnerCode: string;
    requestId: string;
  },
  secretKey: string,
): string {
  const raw =
    `accessKey=${params.accessKey}` +
    `&orderId=${params.orderId}` +
    `&partnerCode=${params.partnerCode}` +
    `&requestId=${params.requestId}`;
  return hmacSha256Hex(raw, secretKey);
}

export function signMomoCallbackPayload(
  params: {
    accessKey: string;
    amount: string;
    extraData: string;
    message: string;
    orderId: string;
    orderInfo: string;
    orderType: string;
    partnerCode: string;
    payType: string;
    requestId: string;
    responseTime: string;
    resultCode: string;
    transId: string;
  },
  secretKey: string,
): string {
  const raw =
    `accessKey=${params.accessKey}` +
    `&amount=${params.amount}` +
    `&extraData=${params.extraData}` +
    `&message=${params.message}` +
    `&orderId=${params.orderId}` +
    `&orderInfo=${params.orderInfo}` +
    `&orderType=${params.orderType}` +
    `&partnerCode=${params.partnerCode}` +
    `&payType=${params.payType}` +
    `&requestId=${params.requestId}` +
    `&responseTime=${params.responseTime}` +
    `&resultCode=${params.resultCode}` +
    `&transId=${params.transId}`;
  return hmacSha256Hex(raw, secretKey);
}

export interface CreateMomoPaymentInput {
  orderId: string;
  amount: number;
  orderInfo: string;
  requestId?: string;
  extraData?: string;
  redirectUrl?: string;
  ipnUrl?: string;
  requestType?: "captureWallet" | "payWithATM" | "payWithCC";
}

export interface CreateMomoPaymentResult {
  payUrl: string;
  qrCodeUrl: string | null;
  deeplink: string | null;
  shortLink: string | null;
  requestId: string;
  resultCode: number;
  message: string;
  isSandbox: boolean;
}

/**
 * Gọi API MoMo v2 `/create` để khởi tạo phiên thanh toán và lấy `payUrl` / `qrCodeUrl`.
 */
export async function createMomoPayment(
  input: CreateMomoPaymentInput,
  fetchImpl: typeof fetch = fetch,
): Promise<CreateMomoPaymentResult> {
  const config = getMomoConfig();
  const amount = Math.round(input.amount);
  const requestId = input.requestId || `${input.orderId}_${Date.now()}`;
  const extraData = input.extraData ?? "";
  const requestType = input.requestType ?? "captureWallet";
  const redirectUrl = input.redirectUrl || config.redirectUrl;
  const ipnUrl = input.ipnUrl || config.ipnUrl;

  const signature = signMomoCreateRequest(
    {
      accessKey: config.accessKey,
      amount,
      extraData,
      ipnUrl,
      orderId: input.orderId,
      orderInfo: input.orderInfo,
      partnerCode: config.partnerCode,
      redirectUrl,
      requestId,
      requestType,
    },
    config.secretKey,
  );

  const payload = {
    partnerCode: config.partnerCode,
    partnerName: config.partnerName,
    storeId: config.storeId,
    requestId,
    amount,
    orderId: input.orderId,
    orderInfo: input.orderInfo,
    redirectUrl,
    ipnUrl,
    lang: "vi",
    extraData,
    requestType,
    autoCapture: true,
    signature,
  };

  const response = await fetchImpl(`${config.apiBaseUrl}/create`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json; charset=UTF-8",
      Accept: "application/json",
    },
    body: JSON.stringify(payload),
    cache: "no-store",
    signal: AbortSignal.timeout(15_000),
  });

  const text = await response.text();
  let data: Record<string, unknown>;
  try {
    data = JSON.parse(text) as Record<string, unknown>;
  } catch {
    throw new Error(`MoMo phản hồi không hợp lệ (HTTP ${response.status}).`);
  }

  const resultCode = Number(data.resultCode);
  const payUrl = typeof data.payUrl === "string" ? data.payUrl.trim() : "";
  const message = typeof data.message === "string" ? data.message : "Không thể khởi tạo giao dịch MoMo.";

  if (!response.ok || resultCode !== 0 || !payUrl) {
    throw new Error(`MoMo từ chối khởi tạo giao dịch (mã ${Number.isFinite(resultCode) ? resultCode : response.status}): ${message}`);
  }

  return {
    payUrl,
    qrCodeUrl: typeof data.qrCodeUrl === "string" && data.qrCodeUrl.trim() ? data.qrCodeUrl.trim() : null,
    deeplink: typeof data.deeplink === "string" && data.deeplink.trim() ? data.deeplink.trim() : null,
    shortLink: typeof data.shortLink === "string" && data.shortLink.trim() ? data.shortLink.trim() : null,
    requestId,
    resultCode,
    message,
    isSandbox: config.isSandbox,
  };
}

export interface VerifyMomoCallbackResult {
  isValid: boolean;
  isSuccess: boolean;
  isPending: boolean;
  txnRef: string;
  amount: number;
  transactionNo: string | null;
  payType: string | null;
  orderType: string | null;
  responseTime: string | null;
  resultCode: number;
  message: string;
}

function readField(payload: Record<string, unknown>, key: string): string {
  const val = payload[key];
  if (Array.isArray(val)) return val[0] == null ? "" : String(val[0]);
  if (val === undefined || val === null) return "";
  return String(val);
}

/**
 * Xác thực chữ ký HMAC-SHA256 cho cả MoMo IPN webhook (POST JSON) và MoMo Return URL (GET query).
 * Lưu ý: `resultCode = 0` là thành công, `resultCode = 1000` hoặc `7000`/`7002` là đang chờ xử lý.
 */
export function verifyMomoCallback(payload: Record<string, unknown>): VerifyMomoCallbackResult {
  const config = getMomoConfig();

  const partnerCode = readField(payload, "partnerCode");
  const orderId = readField(payload, "orderId");
  const requestId = readField(payload, "requestId");
  const amountStr = readField(payload, "amount");
  const orderInfo = readField(payload, "orderInfo");
  const orderType = readField(payload, "orderType");
  const transId = readField(payload, "transId");
  const resultCodeStr = readField(payload, "resultCode");
  const message = readField(payload, "message");
  const payType = readField(payload, "payType");
  const responseTime = readField(payload, "responseTime");
  const extraData = readField(payload, "extraData");
  const receivedSig = readField(payload, "signature");

  const expectedSig = signMomoCallbackPayload(
    {
      accessKey: config.accessKey,
      amount: amountStr,
      extraData,
      message,
      orderId,
      orderInfo,
      orderType,
      partnerCode,
      payType,
      requestId,
      responseTime,
      resultCode: resultCodeStr,
      transId,
    },
    config.secretKey,
  );

  const amount = Number(amountStr);
  const resultCode = Number(resultCodeStr);

  const isValid =
    partnerCode === config.partnerCode &&
    orderId.length > 0 &&
    Number.isSafeInteger(amount) &&
    amount > 0 &&
    Number.isInteger(resultCode) &&
    safeHexEqual(expectedSig, receivedSig);

  const isSuccess = isValid && resultCode === 0;
  const isPending = isValid && (resultCode === 1000 || resultCode === 7000 || resultCode === 7002);

  return {
    isValid,
    isSuccess,
    isPending,
    txnRef: orderId,
    amount: Number.isFinite(amount) ? amount : 0,
    transactionNo: transId && transId !== "0" ? `MOMO_${transId}` : null,
    payType: payType || null,
    orderType: orderType || null,
    responseTime: responseTime || null,
    resultCode: Number.isFinite(resultCode) ? resultCode : -1,
    message,
  };
}

export interface MomoQueryStatusResult {
  available: boolean;
  isSuccess: boolean;
  isPending: boolean;
  isFailed: boolean;
  amount: number | null;
  transactionNo: string | null;
  payType: string | null;
  resultCode: number;
  message: string;
}

const queryCache = new Map<string, { promise: Promise<MomoQueryStatusResult>; at: number }>();

export function resetMomoQueryCache(): void {
  queryCache.clear();
}

/**
 * Truy vấn trực tiếp trạng thái giao dịch tới MoMo `/v2/gateway/api/query`.
 * Có single-flight cooldown 5 giây theo mã đơn để tránh spam MoMo khi trình duyệt poll.
 */
export async function queryMomoTransaction(
  orderId: string,
  fetchImpl: typeof fetch = fetch,
): Promise<MomoQueryStatusResult> {
  if (!isMomoConfigured()) {
    return {
      available: false,
      isSuccess: false,
      isPending: true,
      isFailed: false,
      amount: null,
      transactionNo: null,
      payType: null,
      resultCode: -1,
      message: "MoMo chưa cấu hình.",
    };
  }

  const now = Date.now();
  if (fetchImpl === fetch) {
    const cached = queryCache.get(orderId);
    if (cached && now - cached.at < 5_000) {
      return cached.promise;
    }
    if (queryCache.size > 200) queryCache.clear();
  }

  const run = (async (): Promise<MomoQueryStatusResult> => {
    try {
      const config = getMomoConfig();
      const requestId = `Q_${orderId}_${Date.now()}`;
      const signature = signMomoQueryRequest(
        {
          accessKey: config.accessKey,
          orderId,
          partnerCode: config.partnerCode,
          requestId,
        },
        config.secretKey,
      );

      const response = await fetchImpl(`${config.apiBaseUrl}/query`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json; charset=UTF-8",
          Accept: "application/json",
        },
        body: JSON.stringify({
          partnerCode: config.partnerCode,
          requestId,
          orderId,
          lang: "vi",
          signature,
        }),
        cache: "no-store",
        signal: AbortSignal.timeout(12_000),
      });

      if (!response.ok) {
        return {
          available: false,
          isSuccess: false,
          isPending: true,
          isFailed: false,
          amount: null,
          transactionNo: null,
          payType: null,
          resultCode: response.status,
          message: `HTTP ${response.status}`,
        };
      }

      const data = (await response.json()) as Record<string, unknown>;
      const resultCode = Number(data.resultCode);
      const amount = Number(data.amount);
      const rawTransId = data.transId != null ? String(data.transId).trim() : "";
      const transId = rawTransId && rawTransId !== "0" ? rawTransId : "";
      const payType = typeof data.payType === "string" && data.payType.trim() ? data.payType.trim() : null;
      const message = typeof data.message === "string" ? data.message : "";

      const isSuccess = resultCode === 0;
      const isPending = resultCode === 1000 || resultCode === 7000 || resultCode === 7002 || resultCode === 9000;
      const isFailed = !isSuccess && !isPending && Number.isInteger(resultCode);

      return {
        available: true,
        isSuccess,
        isPending,
        isFailed,
        amount: Number.isSafeInteger(amount) && amount > 0 ? amount : null,
        transactionNo: transId && transId !== "0" ? `MOMO_${transId}` : null,
        payType,
        resultCode: Number.isFinite(resultCode) ? resultCode : -1,
        message,
      };
    } catch (error) {
      console.warn("[momo-query] Request failed:", error instanceof Error ? error.name : "UnknownError");
      return {
        available: false,
        isSuccess: false,
        isPending: true,
        isFailed: false,
        amount: null,
        transactionNo: null,
        payType: null,
        resultCode: -1,
        message: "Không thể kết nối cổng truy vấn MoMo.",
      };
    }
  })();

  if (fetchImpl === fetch) {
    queryCache.set(orderId, { promise: run, at: now });
  }
  return run;
}
