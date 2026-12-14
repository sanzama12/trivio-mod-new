import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";
import { NextRequest } from "next/server";
import { repositories, type DonationRecord, type ExpiredDonationRecord } from "../repositories";
import {
  createMomoPayment,
  getMomoConfig,
  isMomoConfigured,
  queryMomoTransaction,
  resetMomoQueryCache,
  signMomoCallbackPayload,
  signMomoCreateRequest,
  signMomoQueryRequest,
  verifyMomoCallback,
} from "../../src/services/momo.service";
import {
  donationService,
  DonationUnavailableError,
  DonationValidationError,
} from "../../src/services/donation.service";
import { POST as postMomoIpn } from "../../src/app/api/donations/momo-ipn/route";
import { GET as getMomoReturn } from "../../src/app/api/donations/momo-return/route";

const TEST_PARTNER_CODE = "MOMO_UNIT_TEST";
const TEST_ACCESS_KEY = "unitAccessKey123";
const TEST_SECRET_KEY = "unitSecretKeySuperLongForHmacSha256Test";

beforeEach(() => {
  process.env.APP_URL = "https://trovio.test";
  process.env.MOMO_PARTNER_CODE = TEST_PARTNER_CODE;
  process.env.MOMO_ACCESS_KEY = TEST_ACCESS_KEY;
  process.env.MOMO_SECRET_KEY = TEST_SECRET_KEY;
  process.env.MOMO_API_URL = "https://test-payment.momo.vn/v2/gateway/api";
  delete process.env.MOMO_REDIRECT_URL;
  delete process.env.MOMO_IPN_URL;
  resetMomoQueryCache();
});

function buildSignedCallback(overrides: Partial<Record<string, string | number>> = {}) {
  const base = {
    partnerCode: TEST_PARTNER_CODE,
    orderId: "TM1122334455667788",
    requestId: "TM1122334455667788_1700000000000",
    amount: 50000,
    orderInfo: "Ung ho Trovio TM1122334455667788",
    orderType: "momo_wallet",
    transId: "4012345678",
    resultCode: 0,
    message: "Thành công.",
    payType: "qr",
    responseTime: "1700000001000",
    extraData: "",
    ...overrides,
  };
  const signature = signMomoCallbackPayload(
    {
      accessKey: TEST_ACCESS_KEY,
      amount: String(base.amount),
      extraData: String(base.extraData),
      message: String(base.message),
      orderId: String(base.orderId),
      orderInfo: String(base.orderInfo),
      orderType: String(base.orderType),
      partnerCode: String(base.partnerCode),
      payType: String(base.payType),
      requestId: String(base.requestId),
      responseTime: String(base.responseTime),
      resultCode: String(base.resultCode),
      transId: String(base.transId),
    },
    TEST_SECRET_KEY,
  );
  return { ...base, signature };
}

test("MoMo configuration detection and sandbox flag work accurately", () => {
  assert.equal(isMomoConfigured(), true);
  const cfg = getMomoConfig();
  assert.equal(cfg.partnerCode, TEST_PARTNER_CODE);
  assert.equal(cfg.isSandbox, true);
  assert.equal(cfg.redirectUrl, "https://trovio.test/api/donations/momo-return");
  assert.equal(cfg.ipnUrl, "https://trovio.test/api/donations/momo-ipn");

  process.env.MOMO_API_URL = "https://payment.momo.vn/v2/gateway/api";
  assert.equal(getMomoConfig().isSandbox, false);

  delete process.env.MOMO_SECRET_KEY;
  assert.equal(isMomoConfigured(), false);
  assert.throws(() => getMomoConfig());
});

test("MoMo HMAC-SHA256 signatures and callback verification detect tampering", () => {
  const createSig = signMomoCreateRequest(
    {
      accessKey: TEST_ACCESS_KEY,
      amount: 50000,
      extraData: "",
      ipnUrl: "https://trovio.test/api/donations/momo-ipn",
      orderId: "TM1122334455667788",
      orderInfo: "Ung ho Trovio",
      partnerCode: TEST_PARTNER_CODE,
      redirectUrl: "https://trovio.test/api/donations/momo-return",
      requestId: "REQ1",
      requestType: "captureWallet",
    },
    TEST_SECRET_KEY,
  );
  assert.match(createSig, /^[a-f0-9]{64}$/);

  const querySig = signMomoQueryRequest(
    {
      accessKey: TEST_ACCESS_KEY,
      orderId: "TM1122334455667788",
      partnerCode: TEST_PARTNER_CODE,
      requestId: "Q1",
    },
    TEST_SECRET_KEY,
  );
  assert.match(querySig, /^[a-f0-9]{64}$/);

  const validPayload = buildSignedCallback();
  const ok = verifyMomoCallback(validPayload);
  assert.equal(ok.isValid, true);
  assert.equal(ok.isSuccess, true);
  assert.equal(ok.isPending, false);
  assert.equal(ok.txnRef, "TM1122334455667788");
  assert.equal(ok.amount, 50000);
  assert.equal(ok.transactionNo, "MOMO_4012345678");

  // Tampered amount must fail HMAC verification
  const tampered = verifyMomoCallback({ ...validPayload, amount: 999999 });
  assert.equal(tampered.isValid, false);
  assert.equal(tampered.isSuccess, false);

  // Wrong partnerCode must fail even with valid signature for that partner
  const wrongPartner = verifyMomoCallback(buildSignedCallback({ partnerCode: "OTHER_PARTNER" }));
  assert.equal(wrongPartner.isValid, false);

  // Pending code 1000 with transId=0 must normalize transactionNo to null
  const pending = verifyMomoCallback(buildSignedCallback({ resultCode: 1000, transId: 0 }));
  assert.equal(pending.isValid, true);
  assert.equal(pending.isSuccess, false);
  assert.equal(pending.isPending, true);
  assert.equal(pending.transactionNo, null);
});

test("createMomoPayment signs payload and parses payUrl, qrCodeUrl, and deeplink", async () => {
  let sentBody: Record<string, unknown> | null = null;
  const mockFetch = (async (_url: string | URL | Request, init?: RequestInit) => {
    sentBody = JSON.parse(String(init?.body ?? "{}")) as Record<string, unknown>;
    return Response.json({
      partnerCode: TEST_PARTNER_CODE,
      orderId: sentBody.orderId,
      requestId: sentBody.requestId,
      amount: sentBody.amount,
      resultCode: 0,
      message: "Thành công.",
      payUrl: "https://test-payment.momo.vn/v2/gateway/pay?t=abc",
      qrCodeUrl: "momo://app?action=payWithApp&serviceType=qr",
      deeplink: "momo://app?action=payWithApp&serviceType=app",
    });
  }) as typeof fetch;

  const result = await createMomoPayment(
    {
      orderId: "TM1122334455667788",
      amount: 100000,
      orderInfo: "Ung ho Trovio TM1122334455667788",
    },
    mockFetch,
  );

  assert.ok(sentBody);
  assert.equal((sentBody as Record<string, unknown>).requestType, "captureWallet");
  assert.equal((sentBody as Record<string, unknown>).autoCapture, true);
  assert.equal(result.payUrl, "https://test-payment.momo.vn/v2/gateway/pay?t=abc");
  assert.equal(result.qrCodeUrl, "momo://app?action=payWithApp&serviceType=qr");
  assert.equal(result.deeplink, "momo://app?action=payWithApp&serviceType=app");
  assert.equal(result.isSandbox, true);
});

test("createDonation with MoMo enforces 50M cap, generates TM reference, QR, and cleans up on API failure", async (t) => {
  await assert.rejects(
    () => donationService.createDonation({ method: "momo", amount: 50_000_001 }),
    DonationValidationError,
  );

  const createdRecord = {
    id: "don-momo-1",
    amount: 50000,
    status: "pending",
    vnpTxnRef: "TM0000000000000001",
    createdAt: new Date().toISOString(),
  } as DonationRecord;

  t.mock.method(repositories.donations, "create", async () => createdRecord);
  const updateMock = t.mock.method(repositories.donations, "updatePaymentResult", async () => ({
    ...createdRecord,
    status: "failed" as const,
  }));

  const originalFetch = globalThis.fetch;
  try {
    // 1) Happy path
    globalThis.fetch = (async () =>
      Response.json({
        resultCode: 0,
        message: "Thành công.",
        payUrl: "https://test-payment.momo.vn/v2/gateway/pay?t=ok",
        qrCodeUrl: "momo://app?qr=1",
        deeplink: "momo://app?dl=1",
      })) as typeof fetch;

    const payment = await donationService.createDonation({
      method: "momo",
      amount: 50000,
      donorName: "Minh Anh",
      origin: "https://trovio.test",
    });

    assert.equal(payment.method, "momo");
    assert.match(payment.txnRef, /^TM[A-F0-9]{16}$/);
    assert.equal(payment.paymentUrl, "https://test-payment.momo.vn/v2/gateway/pay?t=ok");
    assert.match(payment.qrImageUrl, /^data:image\/png;base64,/);
    assert.equal(payment.deeplink, "momo://app?dl=1");
    assert.equal(payment.isSandbox, true);

    // 2) MoMo API rejects -> marks row failed and throws DonationUnavailableError
    globalThis.fetch = (async () =>
      Response.json({
        resultCode: 1003,
        message: "Giao dịch bị từ chối bởi hệ thống MoMo.",
      })) as typeof fetch;

    await assert.rejects(
      () => donationService.createDonation({ method: "momo", amount: 50000 }),
      DonationUnavailableError,
    );
    assert.equal(updateMock.mock.callCount(), 1);
    const failedUpdateArg = updateMock.mock.calls[0]?.arguments[1];
    assert.ok(failedUpdateArg);
    assert.equal(failedUpdateArg.status, "failed");
    assert.equal(failedUpdateArg.bankCode, "MOMO");
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("MoMo IPN confirms valid payment, stays idempotent, rejects tampering/mismatches, and restores late payments", async (t) => {
  const txnRef = "TM1122334455667788";
  let status: "pending" | "success" = "pending";
  const baseRecord = {
    id: "momo-ipn-1",
    donorName: "Minh",
    donorEmail: null,
    amount: 50000,
    status: "pending",
    vnpTxnRef: txnRef,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  } as DonationRecord;

  t.mock.method(repositories.donations, "getByTxnRef", async (ref: string) =>
    ref === txnRef ? { ...baseRecord, status } : null,
  );
  const updateMock = t.mock.method(repositories.donations, "updatePaymentResult", async () => {
    status = "success";
    return { ...baseRecord, status: "success" as const, vnpBankCode: "MOMO", vnpTransactionNo: "MOMO_4012345678" };
  });

  // 1) Tampered signature -> 400
  const badSigPayload = { ...buildSignedCallback({ orderId: txnRef }), signature: "0".repeat(64) };
  const badSigRes = await postMomoIpn(
    new NextRequest("https://trovio.test/api/donations/momo-ipn", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(badSigPayload),
    }),
  );
  assert.equal(badSigRes.status, 400);

  // 2) Amount mismatch -> 400
  const wrongAmtRes = await postMomoIpn(
    new NextRequest("https://trovio.test/api/donations/momo-ipn", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(buildSignedCallback({ orderId: txnRef, amount: 90000 })),
    }),
  );
  assert.equal(wrongAmtRes.status, 400);

  // 3) Valid IPN -> 204 and transitions to success
  const validPayload = buildSignedCallback({ orderId: txnRef, amount: 50000 });
  const okRes = await postMomoIpn(
    new NextRequest("https://trovio.test/api/donations/momo-ipn", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(validPayload),
    }),
  );
  assert.equal(okRes.status, 204);
  assert.equal(updateMock.mock.callCount(), 1);
  const ipnUpdateArg = updateMock.mock.calls[0]?.arguments[1];
  assert.ok(ipnUpdateArg);
  assert.equal(ipnUpdateArg.bankCode, "MOMO");
  assert.equal(ipnUpdateArg.transactionNo, "MOMO_4012345678");

  // 4) Duplicate IPN -> idempotent 204 without second DB update
  const dupRes = await postMomoIpn(
    new NextRequest("https://trovio.test/api/donations/momo-ipn", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(validPayload),
    }),
  );
  assert.equal(dupRes.status, 204);
  assert.equal(updateMock.mock.callCount(), 1);

  // 5) Late IPN for expired order restores from trovio.ung_ho_het_han
  const lateRef = "TM9988776655443322";
  const expiredRow: ExpiredDonationRecord = {
    id: "exp-momo-1",
    donorName: "Lan",
    donorEmail: null,
    amount: 50000,
    message: null,
    orderInfo: `Ung ho Trovio ${lateRef}`,
    vnpTxnRef: lateRef,
    ipAddress: null,
    userId: null,
    createdAt: new Date(Date.now() - 65 * 60 * 1000).toISOString(),
    expiredAt: new Date().toISOString(),
  };
  t.mock.method(repositories.donations, "getExpiredByTxnRef", async (ref: string) =>
    ref === lateRef ? expiredRow : null,
  );
  const restoreMock = t.mock.method(repositories.donations, "restoreAndUpdateLateVnpay", async () => ({
    ...baseRecord,
    vnpTxnRef: lateRef,
    status: "success" as const,
    vnpBankCode: "MOMO",
  }));
  const lateRes = await postMomoIpn(
    new NextRequest("https://trovio.test/api/donations/momo-ipn", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(buildSignedCallback({ orderId: lateRef, amount: 50000, transId: "998877" })),
    }),
  );
  assert.equal(lateRes.status, 204);
  assert.equal(restoreMock.mock.callCount(), 1);
});

test("MoMo return URL redirects cleanly to /ung-ho/ket-qua after verifying HMAC", async (t) => {
  const txnRef = "TM5544332211AABBCC";
  const pendingRow = {
    id: "momo-ret-1",
    donorName: "Huy",
    donorEmail: null,
    amount: 75000,
    status: "pending",
    vnpTxnRef: txnRef,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  } as DonationRecord;

  t.mock.method(repositories.donations, "getByTxnRef", async () => pendingRow);
  t.mock.method(repositories.donations, "updatePaymentResult", async () => ({
    ...pendingRow,
    status: "success" as const,
    vnpBankCode: "MOMO",
  }));

  const payload = buildSignedCallback({ orderId: txnRef, amount: 75000, resultCode: 0 });
  const qs = new URLSearchParams(
    Object.entries(payload).map(([k, v]) => [k, String(v)]),
  );
  const res = await getMomoReturn(
    new NextRequest(`https://trovio.test/api/donations/momo-return?${qs.toString()}`),
  );
  assert.equal(res.status, 307);
  const redirectUrl = new URL(res.headers.get("location") ?? "");
  assert.equal(redirectUrl.pathname, "/ung-ho/ket-qua");
  assert.equal(redirectUrl.searchParams.get("status"), "success");
  assert.equal(redirectUrl.searchParams.get("txnRef"), txnRef);
  assert.equal(redirectUrl.searchParams.get("amount"), "75000");
  assert.equal(redirectUrl.searchParams.get("bankCode"), "MOMO");
});

test("MoMo status polling via queryMomoTransaction handles pending, success, failed, and unavailable states", async (t) => {
  const txnRef = "TMAABBCCDDEEFF0011";
  const pendingRow = {
    id: "momo-poll-1",
    donorName: "Trang",
    donorEmail: null,
    amount: 100000,
    status: "pending",
    vnpTxnRef: txnRef,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  } as DonationRecord;

  // 1) Query returns resultCode 1000 (waiting) & transId 0 -> stays pending, transactionNo null
  const pendingStatus = await queryMomoTransaction(
    txnRef,
    (async () =>
      Response.json({
        resultCode: 1000,
        amount: 100000,
        transId: 0,
        payType: "",
        message: "Chờ người dùng xác nhận",
      })) as typeof fetch,
  );
  assert.equal(pendingStatus.available, true);
  assert.equal(pendingStatus.isPending, true);
  assert.equal(pendingStatus.isSuccess, false);
  assert.equal(pendingStatus.isFailed, false);
  assert.equal(pendingStatus.transactionNo, null);

  // 2) refreshQrPayment confirms success when MoMo query returns resultCode 0
  const updateMock = t.mock.method(
    repositories.donations,
    "updatePaymentResult",
    async (_ref: string, data: Parameters<typeof repositories.donations.updatePaymentResult>[1]) => ({
      ...pendingRow,
      status: data.status,
      vnpBankCode: data.bankCode ?? null,
      vnpTransactionNo: data.transactionNo ?? null,
    }),
  );

  const confirmed = await donationService.refreshQrPayment(
    pendingRow,
    (async () =>
      Response.json({
        resultCode: 0,
        amount: 100000,
        transId: "77889900",
        payType: "qr",
        message: "Thành công.",
      })) as typeof fetch,
  );
  assert.equal(confirmed.donation.status, "success");
  assert.equal(confirmed.donation.vnpTransactionNo, "MOMO_77889900");
  assert.equal(confirmed.verificationUnavailable, false);
  assert.equal(updateMock.mock.callCount(), 1);

  // 3) refreshQrPayment marks failed when MoMo returns 1006 (user cancelled)
  const cancelled = await donationService.refreshQrPayment(
    pendingRow,
    (async () =>
      Response.json({
        resultCode: 1006,
        amount: 100000,
        transId: 0,
        message: "Người dùng đã từ chối xác nhận thanh toán.",
      })) as typeof fetch,
  );
  assert.equal(cancelled.donation.status, "failed");
  assert.equal(cancelled.expired, false);
});
