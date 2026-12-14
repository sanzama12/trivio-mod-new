"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import dynamic from "next/dynamic";
import {
  LuArrowRight,
  LuArrowUpRight,
  LuCheck,
  LuClock3,
  LuCoins,
  LuCopy,
  LuCreditCard,
  LuHeart,
  LuLockKeyhole,
  LuQrCode,
  LuRefreshCw,
  LuWallet,
} from "@/components/ui/icons";
import { Input, Label } from "@/components/ui/field";
import {
  DONATION_EXPIRY_MS,
  DONATION_MAX_AMOUNT,
  DONATION_MIN_AMOUNT,
  MOMO_MAX_AMOUNT,
  type DonationPayment,
  type DonationPaymentAvailability,
  type DonationPaymentMethod,
} from "@/domain/donation";
import { DONATION_TIERS } from "@/components/donate/donation-tiers";
import { formatVndInput, parseVndInput } from "@/lib/vnd-amount";
import styles from "./donate-form.module.css";

const DonationSuccess = dynamic(() => import("@/components/donate/donation-success").then((module) => module.DonationSuccess), { ssr: false });

const money = (amount: number) => `${amount.toLocaleString("vi-VN")} ₫`;
const METHODS = [
  { value: "momo", label: "Ví MoMo", Icon: LuWallet },
  { value: "qr", label: "QR ngân hàng", Icon: LuQrCode },
  { value: "vnpay", label: "VNPAY", Icon: LuCreditCard },
  { value: "usdt", label: "USDT", Icon: LuCoins },
] as const;
type DisplayMethod = (typeof METHODS)[number]["value"];
const DEMO_VND_PER_USDT = 25_000;

type PaymentStatus = "pending" | "success" | "failed" | "cancelled";

export function DonateForm({ availability, defaultDonorName = "", demoMethods = false }: { availability: DonationPaymentAvailability; defaultDonorName?: string; demoMethods?: boolean }) {
  const [amount, setAmount] = useState(50000);
  const [custom, setCustom] = useState(false);
  const [customAmount, setCustomAmount] = useState("");
  const [method, setMethod] = useState<DisplayMethod>(() =>
    availability.momo ? "momo" : availability.qr ? "qr" : availability.vnpay || demoMethods ? "vnpay" : "momo",
  );
  const [demoPayment, setDemoPayment] = useState<{ method: "vnpay" | "usdt"; amount: number; reference: string } | null>(null);
  const [demoComplete, setDemoComplete] = useState(false);
  const demoPanelRef = useRef<HTMLElement>(null);
  const [anonymous, setAnonymous] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [payment, setPayment] = useState<DonationPayment | null>(null);
  const [paymentStatus, setPaymentStatus] = useState<PaymentStatus>("pending");
  const [expiresAtMs, setExpiresAtMs] = useState<number | null>(null);
  const [secondsLeft, setSecondsLeft] = useState<number>(Math.floor(DONATION_EXPIRY_MS / 1000));
  const [isExpired, setIsExpired] = useState(false);
  const [rechecking, setRechecking] = useState(false);
  const [showSuccess, setShowSuccess] = useState(false);
  const [confirmedAt, setConfirmedAt] = useState<string | null>(null);
  const [pollingError, setPollingError] = useState(false);
  const [qrFailed, setQrFailed] = useState(false);
  const [copied, setCopied] = useState<"account" | "reference" | null>(null);
  const [paymentDonor, setPaymentDonor] = useState({ donorName: "", message: "" });
  const [nextAmount, setNextAmount] = useState("");
  const selectedAmount = custom ? parseVndInput(customAmount) : amount;
  const isDemoChoice = demoMethods && (method === "usdt" || method === "vnpay");
  const enabled = method === "usdt" ? demoMethods : availability[method] || isDemoChoice;

  useEffect(() => {
    if (demoPayment) demoPanelRef.current?.scrollIntoView({ block: "start", behavior: "smooth" });
  }, [demoPayment]);

  const formatCountdown = (totalSeconds: number) => {
    const mins = Math.floor(Math.max(0, totalSeconds) / 60);
    const secs = Math.max(0, totalSeconds) % 60;
    return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
  };

  useEffect(() => {
    if (paymentStatus !== "success" || !payment) return;
    setConfirmedAt((previous) => previous ?? new Date().toISOString());
    setIsExpired(false);
    setShowSuccess(true);
  }, [paymentStatus, payment]);

  // Đồng hồ đếm ngược hiệu lực 60 phút
  useEffect(() => {
    if (!payment || !expiresAtMs || paymentStatus !== "pending") return;
    const tick = () => {
      const remaining = Math.max(0, Math.ceil((expiresAtMs - Date.now()) / 1000));
      setSecondsLeft(remaining);
    };
    tick();
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, [payment, expiresAtMs, paymentStatus]);

  // Tự động kiểm tra trạng thái: mỗi 10s khi đang chờ, và mỗi 30s (tối đa 30 phút) sau khi quá 60p để bắt thanh toán muộn (VD: phút 61+)
  useEffect(() => {
    if (!payment) return;
    const isLateReconcile = paymentStatus === "failed" && isExpired;
    if (paymentStatus !== "pending" && !isLateReconcile) return;
    if (isLateReconcile && expiresAtMs && Date.now() - expiresAtMs > 30 * 60 * 1000) return;

    const controller = new AbortController();
    let inFlight = false;
    async function checkStatus() {
      if (inFlight || controller.signal.aborted) return;
      inFlight = true;
      try {
        const response = await fetch(`/api/donations/status/${payment!.txnRef}`, {
          signal: AbortSignal.any([controller.signal, AbortSignal.timeout(20000)]),
          cache: "no-store",
        });
        const result = await response.json();
        if (controller.signal.aborted) return;
        if (!response.ok || !result.ok) throw new Error("Không kiểm tra được giao dịch.");
        if (result.data?.expired === true) {
          setIsExpired(true);
        }
        if (["pending", "success", "failed", "cancelled"].includes(result.data?.status)) {
          setPaymentStatus(result.data.status);
          if (result.data.status === "success") {
            setIsExpired(false);
            setConfirmedAt(result.data.paidAt ?? new Date().toISOString());
          }
        }
        setPollingError(result.data?.verificationUnavailable === true);
      } catch {
        if (!controller.signal.aborted) setPollingError(true);
      } finally {
        inFlight = false;
      }
    }
    void checkStatus();
    const intervalMs = isLateReconcile ? 30_000 : 10_000;
    const timer = setInterval(() => void checkStatus(), intervalMs);
    const onVisible = () => { if (document.visibilityState === "visible") void checkStatus(); };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      controller.abort();
      clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [payment, paymentStatus, isExpired, expiresAtMs]);

  // Ngay khi đếm ngược về 00:00, kích hoạt kiểm tra lần cuối với server để dọn đơn hết hạn và báo thất bại
  useEffect(() => {
    if (!payment || paymentStatus !== "pending" || secondsLeft > 0) return;
    let cancelled = false;
    fetch(`/api/donations/status/${payment.txnRef}`, { cache: "no-store" })
      .then((res) => res.json())
      .then((result) => {
        if (cancelled) return;
        if (result?.data?.status === "success") {
          setPaymentStatus("success");
          setIsExpired(false);
          setConfirmedAt(result.data.paidAt ?? new Date().toISOString());
        } else {
          setIsExpired(true);
          setPaymentStatus("failed");
        }
      })
      .catch(() => {
        if (!cancelled) {
          setIsExpired(true);
          setPaymentStatus("failed");
        }
      });
    return () => {
      cancelled = true;
    };
  }, [payment, paymentStatus, secondsLeft]);

  async function recheckLatePayment() {
    if (!payment || rechecking) return;
    setRechecking(true);
    try {
      const response = await fetch(`/api/donations/status/${payment.txnRef}`, { cache: "no-store" });
      const result = await response.json();
      if (response.ok && result?.ok && result.data?.status === "success") {
        setIsExpired(false);
        setPaymentStatus("success");
        setConfirmedAt(result.data.paidAt ?? new Date().toISOString());
      } else {
        setPollingError(result?.data?.verificationUnavailable === true);
      }
    } catch {
      setPollingError(true);
    } finally {
      setRechecking(false);
    }
  }

  async function createPayment(nextValue: number, nextMethod: DonationPaymentMethod, donor: { donorName: string; message: string }): Promise<boolean> {
    if (!availability[nextMethod] || loading) return false;
    setError("");
    const maxAmount = nextMethod === "momo" ? MOMO_MAX_AMOUNT : DONATION_MAX_AMOUNT;
    if (!Number.isSafeInteger(nextValue) || nextValue < DONATION_MIN_AMOUNT || nextValue > maxAmount) {
      setError(
        nextMethod === "momo"
          ? "Ví MoMo hỗ trợ số tiền từ 5.000 đến 50.000.000 ₫ mỗi giao dịch."
          : "Nhập số tiền từ 5.000 đến 100.000.000 ₫.",
      );
      return false;
    }
    setLoading(true);
    try {
      const response = await fetch("/api/donations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          amount: nextValue,
          method: nextMethod,
          bankCode: nextMethod === "vnpay" ? "VNPAYQR" : undefined,
          donorName: donor.donorName,
          message: donor.message,
        }),
      });
      const result = await response.json();
      if (!response.ok || !result.ok || !result.data?.qrImageUrl) {
        throw new Error(result.message || "Chưa tạo được mã thanh toán. Vui lòng thử lại.");
      }
      setPaymentStatus("pending");
      setIsExpired(false);
      const parsedExp = result.data.expiresAt ? Date.parse(result.data.expiresAt) : NaN;
      const nextExpMs = Number.isFinite(parsedExp) ? parsedExp : Date.now() + DONATION_EXPIRY_MS;
      setExpiresAtMs(nextExpMs);
      setSecondsLeft(Math.max(0, Math.ceil((nextExpMs - Date.now()) / 1000)));
      setShowSuccess(false);
      setConfirmedAt(null);
      setQrFailed(false);
      setPollingError(false);
      setCopied(null);
      setPayment(result.data);
      return true;
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Kết nối bị gián đoạn. Vui lòng thử lại.");
      return false;
    } finally {
      setLoading(false);
    }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!enabled || loading) return;
    if (isDemoChoice) {
      if (!Number.isSafeInteger(selectedAmount) || selectedAmount < DONATION_MIN_AMOUNT || selectedAmount > DONATION_MAX_AMOUNT) {
        setError("Nhập số tiền từ 5.000 đến 100.000.000 ₫.");
        return;
      }
      setError("");
      setDemoComplete(false);
      const id = globalThis.crypto?.randomUUID?.().slice(0, 8) ?? Math.random().toString(36).slice(2, 10);
      setDemoPayment({ method: method as "vnpay" | "usdt", amount: selectedAmount, reference: `DEMO-${id.toUpperCase()}` });
      return;
    }
    const fields = new FormData(event.currentTarget);
    const donor = {
      donorName: anonymous ? "" : String(fields.get("donorName") ?? ""),
      message: String(fields.get("message") ?? ""),
    };
    if (await createPayment(selectedAmount, method as DonationPaymentMethod, donor)) setPaymentDonor(donor);
  }

  async function changeQrAmount(value: number) {
    if (!payment || loading) return;
    if (value === payment.amount) { setNextAmount(""); return; }
    if (await createPayment(value, payment.method, paymentDonor)) {
      setCustom(!DONATION_TIERS.some((tier) => tier.value === value));
      setAmount(value);
      setCustomAmount(formatVndInput(String(value)));
      setNextAmount("");
    }
  }

  async function copy(value: string, field: "account" | "reference") {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(field);
    } catch {
      setError("Không thể sao chép tự động. Bạn có thể chọn và sao chép thông tin bên dưới.");
    }
  }

  return (
    <div id="dong-gop" className={styles.form}>
      <header className={styles.heading}>
        <span className={styles.headingIcon}><LuHeart aria-hidden /></span>
        <div>
          <span className={styles.headingLabel}>ĐÓNG GÓP TỰ NGUYỆN</span>
          <h2 id="donate-form-title">{demoPayment ? "Mô phỏng thanh toán" : payment ? "Thông tin thanh toán" : "Tạo khoản ủng hộ"}</h2>
          <p>{demoPayment ? `${METHODS.find(item => item.value === demoPayment.method)?.label} · DEMO` : payment ? `Đóng góp ${money(payment.amount)} qua ${METHODS.find(item => item.value === payment.method)?.label}` : "Chọn mức đóng góp phù hợp với bạn."}</p>
        </div>
      </header>

      <form onSubmit={submit} aria-labelledby="donate-form-title" hidden={!!payment || !!demoPayment}>
        <fieldset disabled={loading} className={styles.controls}>
          <fieldset className={styles.step}>
            <legend><span>01</span> Chọn số tiền</legend>
            <div className={styles.amounts}>
              {DONATION_TIERS.map(tier => (
                <button key={tier.value} type="button" aria-pressed={!custom && amount === tier.value}
                  onClick={() => { setCustom(false); setAmount(tier.value); setError(""); }}>
                  <strong>{money(tier.value)}</strong>
                  <small>{tier.desc}</small>
                </button>
              ))}
              <button type="button" aria-pressed={custom} className={styles.customToggle}
                onClick={() => { setCustom(true); setError(""); }}>
                <strong>Số tiền khác</strong>
                <small>Từ 5.000 ₫</small>
              </button>
            </div>
            {custom && (
              <div className={styles.customAmount}>
                <Label htmlFor="donate-amount">Số tiền bạn muốn đóng góp</Label>
                <div className={styles.amountInput}>
                  <Input id="donate-amount" type="text"
                    required autoFocus inputMode="numeric" value={customAmount}
                    aria-describedby="donate-amount-hint" aria-invalid={!!error || undefined}
                    onChange={event => { setCustomAmount(formatVndInput(event.target.value)); setError(""); }}
                    placeholder="Ví dụ: 150.000" />
                  <span>VNĐ</span>
                </div>
                <p id="donate-amount-hint" className={styles.hint}>
                  {method === "momo"
                    ? "Ví MoMo hỗ trợ từ 5.000 đến 50.000.000 ₫ mỗi lần."
                    : "Tối đa 100.000.000 ₫ mỗi lần."}
                </p>
              </div>
            )}
          </fieldset>

          <fieldset className={styles.step}>
            <legend><span>02</span> Phương thức thanh toán</legend>
            <div className={styles.methods}>
              {METHODS.map(({ value, label, Icon }) => {
                const available = value === "usdt" ? demoMethods : value === "vnpay" ? availability.vnpay || demoMethods : availability[value];
                const demo = value === "usdt" || (value === "vnpay" && demoMethods);
                return (
                <label key={value} className={styles.method}>
                  <input type="radio" name="paymentMethod" value={value} checked={method === value}
                    disabled={!available} onChange={() => { setMethod(value); setError(""); }} />
                  <span><Icon aria-hidden /><strong>{label}</strong>{!available ? <small>Chưa khả dụng</small> : demo && demoMethods ? <small>Demo</small> : null}</span>
                </label>
              );})}
            </div>
            {isDemoChoice && <p className={styles.demoNotice}>Chế độ mô phỏng: không chuyển tiền, không ghi nhận khoản ủng hộ thật.</p>}
          </fieldset>

          <fieldset className={styles.step}>
            <legend><span>03</span> Thông tin hiển thị <small>(tùy chọn)</small></legend>
            <div className={styles.nameHeading}>
              <Label htmlFor="donor-name">Tên người ủng hộ</Label>
              <label className={styles.anonymous}>
                <input type="checkbox" checked={anonymous} onChange={event => setAnonymous(event.target.checked)} />
                Ủng hộ ẩn danh
              </label>
            </div>
            <Input id="donor-name" name="donorName" disabled={anonymous} defaultValue={defaultDonorName} maxLength={80} autoComplete="name"
              placeholder={anonymous ? "Người ủng hộ ẩn danh" : "Tên của bạn"} />
            {!anonymous && <p className={styles.hint}>Tên trên danh sách công khai sẽ được che một phần.</p>}
            <div className={styles.messageField}>
              <Label htmlFor="donor-message">Lời nhắn <span className={styles.hint}>(không hiển thị công khai)</span></Label>
              <textarea id="donor-message" name="message" maxLength={500} rows={2}
                placeholder="Một lời nhắn gửi đến Trovio..." />
            </div>
          </fieldset>

          <div className={styles.actions}>
            {error && <p role="alert" className={styles.error}>{error}</p>}
            {!enabled && <p role="status" className={styles.notice}>Chưa có phương thức nhận tiền khả dụng. Bạn có thể <Link href="/lien-he">liên hệ Trovio</Link> để được hỗ trợ.</p>}
            <div className={styles.total}><span>Tổng đóng góp</span><strong>{custom && !customAmount ? "Chưa nhập" : Number.isFinite(selectedAmount) ? money(selectedAmount) : "Số tiền không hợp lệ"}</strong></div>
            <button type="submit" disabled={!enabled || loading} className={styles.submit} aria-busy={loading}>
              <span>{loading ? "Đang tạo mã..." : isDemoChoice ? "Xem mô phỏng thanh toán" : "Tạo mã thanh toán"}</span>
              <LuArrowRight aria-hidden />
            </button>
          </div>
        </fieldset>
      </form>

      {demoPayment && <section ref={demoPanelRef} className={styles.demoPanel} aria-label="Mô phỏng thanh toán" aria-live="polite">
        <span className={styles.demoBadge}>DEMO · KHÔNG CHUYỂN TIỀN</span>
        <h3>{demoComplete ? "Mô phỏng hoàn tất" : demoPayment.method === "vnpay" ? "Thanh toán VNPAY mô phỏng" : "Chuyển USDT mô phỏng"}</h3>
        <p>{demoComplete ? "Đây chỉ là bản xem thử. Không có giao dịch hay khoản ủng hộ nào được ghi nhận." : "Kiểm tra thông tin hiển thị trước khi hoàn tất mô phỏng."}</p>
        <dl>
          <div><dt>Mệnh giá chọn</dt><dd>{money(demoPayment.amount)}</dd></div>
          {demoPayment.method === "usdt" && <div><dt>Số USDT minh họa</dt><dd>{(demoPayment.amount / DEMO_VND_PER_USDT).toLocaleString("vi-VN", { maximumFractionDigits: 4 })} USDT</dd></div>}
          {demoPayment.method === "usdt" && <div><dt>Tỷ giá giả lập</dt><dd>1 USDT = 25.000 ₫</dd></div>}
          <div><dt>Mã mô phỏng</dt><dd>{demoPayment.reference}</dd></div>
        </dl>
        {demoPayment.method === "usdt" && <p className={styles.demoNotice}>Không có địa chỉ ví hoặc mạng chuyển trong bản demo. Không gửi USDT theo màn hình này.</p>}
        {!demoComplete && <button type="button" className={styles.submit} onClick={() => setDemoComplete(true)}>Hoàn tất mô phỏng <LuArrowRight aria-hidden /></button>}
        <button type="button" className={styles.changePayment} onClick={() => { setDemoPayment(null); setDemoComplete(false); }}>Chọn phương thức khác</button>
      </section>}

      {payment && (
        <section className={styles.payment} aria-label="Thông tin thanh toán" aria-live="polite">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className={styles.paymentState} data-status={paymentStatus}>
              <span className={styles.stateDot} />
              {paymentStatus === "pending"
                ? "Đang chờ thanh toán"
                : paymentStatus === "success"
                  ? "Đã xác nhận thành công"
                  : isExpired
                    ? "Thanh toán thất bại (hết hạn 60 phút)"
                    : "Thanh toán thất bại"}
            </div>
            {paymentStatus === "pending" && (
              <span
                className="inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-3 py-1 font-mono text-xs font-bold text-amber-800 tabular-nums"
                title="Đơn thanh toán chỉ có giá trị trong vòng 60 phút"
              >
                <LuClock3 className="size-3.5 shrink-0" aria-hidden />
                Hiệu lực: {formatCountdown(secondsLeft)}
              </span>
            )}
          </div>
          {paymentStatus === "success" ? (
            <div className={styles.success} role="status"><LuCheck aria-hidden />Đã nhận {money(payment.amount)}. Cảm ơn bạn đã đồng hành! <button type="button" onClick={() => setShowSuccess(true)}>Xem xác nhận</button></div>
          ) : paymentStatus === "pending" ? (
            <>
              {(payment.method === "qr" || payment.method === "sepay" || payment.method === "momo") && <div className={styles.paymentAmounts}>
                <p>Chọn mệnh giá để cập nhật mã QR</p>
                <div>
                  {DONATION_TIERS.map((tier) => <button key={tier.value} type="button" disabled={loading || payment.amount === tier.value} aria-pressed={payment.amount === tier.value}
                    onClick={() => void changeQrAmount(tier.value)}>{money(tier.value)}</button>)}
                </div>
                <form onSubmit={(event) => { event.preventDefault(); void changeQrAmount(parseVndInput(nextAmount)); }} className={styles.paymentCustom}>
                  <label htmlFor="qr-next-amount">Số tiền khác</label>
                  <input id="qr-next-amount" type="text" inputMode="numeric" value={nextAmount}
                    onChange={(event) => setNextAmount(formatVndInput(event.target.value))} placeholder="Nhập số tiền" />
                  <button type="submit" disabled={loading || !nextAmount}>Đổi QR</button>
                </form>
              </div>}
              {payment.method === "momo" && payment.isSandbox && (
                <p className="rounded-lg border border-pink-200 bg-pink-50/90 px-3 py-2 text-xs font-semibold text-pink-900">
                  Chế độ MoMo Sandbox (kiểm thử): bấm <strong>Mở cổng thanh toán MoMo</strong> bên dưới để thử thanh toán và tự động xác nhận mà không trừ tiền thật.
                </p>
              )}
              {loading ? (
                <p className={styles.qrHelp} role="status">Đang tạo mã QR theo số tiền mới…</p>
              ) : qrFailed ? (
                <p className={styles.error}>Chưa tải được ảnh QR. Bạn có thể dùng liên kết thanh toán bên dưới.</p>
              ) : (
                <div className={styles.qrFrame}>
                  <img src={payment.qrImageUrl} alt={`Mã thanh toán ${money(payment.amount)}`}
                    width={280} height={280} onError={() => setQrFailed(true)} />
                </div>
              )}
              <p className={styles.qrHelp}>
                {payment.method === "momo"
                  ? "Quét mã QR bằng ứng dụng MoMo, hoặc bấm nút bên dưới để mở trang thanh toán MoMo trực tiếp."
                  : payment.method === "vnpay"
                    ? "Quét mã để mở VNPAY, hoặc tiếp tục trên thiết bị này."
                    : "Quét mã bằng ứng dụng ngân hàng và kiểm tra số tiền, tài khoản nhận và mã giao dịch trong nội dung trước khi chuyển."}
              </p>
              {!loading && payment.method === "momo" && (
                <dl className={styles.bankDetails}>
                  <div><dt>Cổng thanh toán</dt><dd>{payment.isSandbox ? "Ví MoMo (Sandbox)" : "Ví điện tử MoMo"}</dd></div>
                  <div><dt>Số tiền</dt><dd>{money(payment.amount)}</dd></div>
                  <div className={styles.transferReference}>
                    <dt>Mã giao dịch MoMo</dt>
                    <dd>{payment.txnRef}<button type="button" title="Sao chép mã giao dịch MoMo"
                      aria-label="Sao chép mã giao dịch MoMo" onClick={() => copy(payment.txnRef, "reference")}>
                      {copied === "reference" ? <LuCheck aria-hidden /> : <LuCopy aria-hidden />}
                    </button></dd>
                  </div>
                </dl>
              )}
              {!loading && payment.accountNumber && (
                <dl className={styles.bankDetails}>
                  <div><dt>Ngân hàng</dt><dd>{payment.bankName}</dd></div>
                  <div><dt>Chủ tài khoản</dt><dd>{payment.accountName}</dd></div>
                  <div>
                    <dt>Số tài khoản</dt>
                    <dd>{payment.accountNumber}<button type="button" title="Sao chép số tài khoản"
                      aria-label="Sao chép số tài khoản" onClick={() => copy(payment.accountNumber!, "account")}>
                      {copied === "account" ? <LuCheck aria-hidden /> : <LuCopy aria-hidden />}
                    </button></dd>
                  </div>
                  <div><dt>Số tiền</dt><dd>{money(payment.amount)}</dd></div>
                  <div className={styles.transferReference}>
                    <dt>Nội dung chuyển khoản</dt>
                    <dd>{payment.transferContent}<button type="button" title="Sao chép nội dung chuyển khoản"
                      aria-label="Sao chép nội dung chuyển khoản" onClick={() => copy(payment.transferContent!, "reference")}>
                      {copied === "reference" ? <LuCheck aria-hidden /> : <LuCopy aria-hidden />}
                    </button></dd>
                  </div>
                </dl>
              )}
              {error && <p role="alert" className={styles.error}>{error}</p>}
              {payment.paymentUrl && <a className={styles.submit} href={payment.paymentUrl}
                target="_blank" rel="noopener noreferrer">{payment.method === "momo" ? "Mở cổng thanh toán MoMo" : "Mở VNPAY để thanh toán"} <LuArrowUpRight aria-hidden /></a>}
              <div className={styles.pollingStatus}>
                <div className={styles.pollingBar} aria-hidden="true"><span /></div>
                <p className={styles.hint} role="status">
                  {pollingError
                    ? payment.method === "momo"
                      ? "Cổng đối soát MoMo đang phản hồi chậm. Hệ thống vẫn tự động kiểm tra mỗi 10 giây; vui lòng giữ lại mã giao dịch để đối chiếu khi cần."
                      : "Cổng đối soát ngân hàng đang tạm gián đoạn hoặc phản hồi chậm. Hệ thống vẫn tự động kiểm tra mỗi 10 giây; nếu đã chuyển khoản, vui lòng lưu lại mã tham chiếu để đối chiếu khi cần."
                    : payment.method === "momo"
                      ? "Đang tự động đối soát trạng thái giao dịch với MoMo mỗi 10 giây..."
                      : payment.method === "qr"
                        ? "Đang tự động kiểm tra tài khoản mỗi 10 giây..."
                        : "Trạng thái sẽ tự động cập nhật sau khi thanh toán."}
                </p>
              </div>
            </>
          ) : (
            <div className="space-y-3 rounded-xl border border-rose-200 bg-rose-50/80 p-4 text-sm text-rose-900" role="status">
              <p className="font-bold">
                {isExpired
                  ? "Thanh toán thất bại: Giao dịch đã quá thời hạn 60 phút và đã bị xóa khỏi danh sách chờ."
                  : "Giao dịch chưa hoàn tất. Bạn có thể tạo mã thanh toán khác."}
              </p>
              {isExpired && (
                <div className="space-y-2.5 text-xs text-rose-800">
                  <p>
                    Nếu bạn vừa hoàn tất thanh toán sau khi hết 60 phút (ví dụ phút 61+), hệ thống vẫn tự động đối chiếu mỗi 30 giây và sẽ ghi nhận thành công lên trang Quản trị &amp; tài khoản của bạn ngay khi xác nhận được giao dịch.
                  </p>
                  <button
                    type="button"
                    onClick={() => void recheckLatePayment()}
                    disabled={rechecking}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-rose-300 bg-white px-3 py-1.5 font-bold text-rose-900 transition hover:bg-rose-100 disabled:opacity-60"
                  >
                    <LuRefreshCw className={`size-3.5 ${rechecking ? "animate-spin" : ""}`} aria-hidden />
                    <span>{rechecking ? "Đang kiểm tra giao dịch..." : "Đã thanh toán sau 60 phút? Kiểm tra ngay"}</span>
                  </button>
                </div>
              )}
            </div>
          )}
          <button type="button" className={styles.changePayment} onClick={() => { setPayment(null); setExpiresAtMs(null); setIsExpired(false); setPaymentStatus("pending"); }}>
            Quay lại thông tin đóng góp
          </button>
        </section>
      )}

      <p className={styles.secure}><LuLockKeyhole aria-hidden />
        {demoPayment || isDemoChoice ? "Chế độ demo không tạo giao dịch thật" : payment ? "Trạng thái được đối chiếu với giao dịch thực tế" : "Mã thanh toán được tạo theo đúng số tiền bạn chọn"}
      </p>
      <Link href="/ung-ho/lich-su" className={styles.history}>Xem lịch sử đóng góp</Link>
      {showSuccess && payment && paymentStatus === "success" && <DonationSuccess
        payment={payment}
        confirmedAt={confirmedAt ?? new Date().toISOString()}
        onClose={() => setShowSuccess(false)}
        onAgain={() => { setShowSuccess(false); setPayment(null); setPaymentStatus("pending"); }}
      />}
    </div>
  );
}
