"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent } from "react";
import {
  LuArrowLeft,
  LuCheck,
  LuCopy,
  LuEye,
  LuEyeOff,
  LuMail,
  LuShieldCheck,
  LuSparkles,
  LuUser,
} from "@/components/ui/icons";
import { LogoMark } from "@/components/layout/logo";
import { Checkbox, FieldError } from "@/components/ui/field";
import { emailError } from "@/lib/email-validation";
import { isFirebaseConfigured } from "@/lib/firebase";
import { checkPassword } from "@/services/password.rules";
import { GoogleButton } from "./google-button";
import { PasswordStrength } from "./password-input";
import { oauthErrorMessage } from "./oauth-errors";
import styles from "./auth-experience.module.css";

type Field = "name" | "email" | "password" | "confirm" | "terms";

export function AuthExperience({
  next,
  error,
  initialMode = "login",
  registered = false,
}: {
  next: string;
  error?: string;
  initialMode?: "login" | "register";
  registered?: boolean;
}) {
  const [mode, setMode] = useState(initialMode);
  const [form, setForm] = useState({
    name: "",
    email: "",
    password: "",
    confirm: "",
    terms: false,
  });
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [copiedCred, setCopiedCred] = useState<"email" | "password" | null>(null);
  const [errors, setErrors] = useState<Partial<Record<Field, string>>>({});
  const effectiveError =
    error === "google_unconfigured" && isFirebaseConfigured() ? undefined : error;
  const [message, setMessage] = useState(oauthErrorMessage(effectiveError) ?? "");
  const [showRegistered, setShowRegistered] = useState(registered);
  const [locked, setLocked] = useState<"temporary" | "permanent" | null>(null);
  const [loading, setLoading] = useState(false);
  const submitting = useRef(false);
  const cardRef = useRef<HTMLElement>(null);
  const curtainRef = useRef<HTMLDivElement>(null);
  const leftPanelRef = useRef<HTMLElement>(null);
  const rightPanelRef = useRef<HTMLElement>(null);
  const formPaneRef = useRef<HTMLElement>(null);
  const formInnerRef = useRef<HTMLDivElement>(null);
  const animRef = useRef<number>(0);
  const switchingRef = useRef(false);
  const register = mode === "register";

  useEffect(() => () => {
    if (animRef.current) window.cancelAnimationFrame(animRef.current);
  }, []);

  useEffect(() => {
    const url = new URL(window.location.href);
    let dirty = false;
    if (registered && url.searchParams.get("registered") === "1") {
      url.searchParams.delete("registered");
      dirty = true;
    }
    if (url.searchParams.get("error") === "google_unconfigured" && isFirebaseConfigured()) {
      url.searchParams.delete("error");
      dirty = true;
    }
    if (dirty) {
      window.history.replaceState(
        window.history.state,
        "",
        url.pathname + url.search + url.hash,
      );
    }
  }, [registered]);

  function change(field: Field, value: string | boolean) {
    setForm((old) => ({ ...old, [field]: value }));
    setErrors((old) => ({ ...old, [field]: undefined }));
    setMessage("");
  }

  function applySwitchState(value: "login" | "register") {
    setMode(value);
    setErrors({});
    setMessage("");
    setLocked(null);
    setShowRegistered(false);
    setShowPassword(false);
    setShowConfirm(false);
    setForm((old) => ({ ...old, password: "", confirm: "", terms: false }));
    const url = new URL(window.location.href);
    if (value === "register") url.searchParams.set("mode", "register");
    else url.searchParams.delete("mode");
    url.searchParams.delete("error");
    url.searchParams.delete("registered");
    window.history.replaceState(window.history.state, "", url.pathname + url.search);
  }

  function clearAnimationStyles() {
    if (cardRef.current) delete cardRef.current.dataset.animating;
    if (curtainRef.current) curtainRef.current.style.left = "";
    if (leftPanelRef.current) {
      leftPanelRef.current.style.transform = "";
      leftPanelRef.current.style.opacity = "";
    }
    if (rightPanelRef.current) {
      rightPanelRef.current.style.transform = "";
      rightPanelRef.current.style.opacity = "";
    }
    if (formPaneRef.current) formPaneRef.current.style.transform = "";
    if (formInnerRef.current) {
      formInnerRef.current.style.opacity = "";
      formInnerRef.current.style.transform = "";
    }
  }

  function switchMode(value: "login" | "register") {
    if (value === mode || switchingRef.current || loading) return;
    if (animRef.current) window.cancelAnimationFrame(animRef.current);

    const curtain = curtainRef.current;
    const leftPanel = leftPanelRef.current;
    const rightPanel = rightPanelRef.current;
    const formPane = formPaneRef.current;
    const formInner = formInnerRef.current;

    if (!curtain || !leftPanel || !rightPanel || !formPane || !formInner) {
      applySwitchState(value);
      return;
    }

    switchingRef.current = true;
    if (cardRef.current) cardRef.current.dataset.animating = "true";
    const toRegister = value === "register";
    const isDesktop = window.innerWidth > 820;
    const duration = isDesktop ? 720 : 380;
    const start = performance.now();
    let swapped = false;

    const easeInOutCubic = (x: number) =>
      x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;

    const tick = (now: number) => {
      const raw = Math.min(1, (now - start) / duration);
      const t = easeInOutCubic(raw);

      if (isDesktop) {
        const curtainLeft = toRegister ? -250 + 300 * t : 50 - 300 * t;
        curtain.style.left = `${curtainLeft}%`;

        const leftX = toRegister ? -125 * t : -125 * (1 - t);
        const leftOp = toRegister ? Math.max(0, 1 - raw * 1.9) : Math.min(1, Math.max(0, (raw - 0.38) / 0.62));
        leftPanel.style.transform = `translateX(${leftX}%)`;
        leftPanel.style.opacity = String(leftOp);

        const rightX = toRegister ? 125 * (1 - t) : 125 * t;
        const rightOp = toRegister ? Math.min(1, Math.max(0, (raw - 0.38) / 0.62)) : Math.max(0, 1 - raw * 1.9);
        rightPanel.style.transform = `translateX(${rightX}%)`;
        rightPanel.style.opacity = String(rightOp);

        const paneX = toRegister ? -100 * t : -100 * (1 - t);
        formPane.style.transform = `translateX(${paneX}%)`;
      }

      if (!swapped && raw >= 0.44) {
        swapped = true;
        applySwitchState(value);
      }

      const innerOpacity =
        raw < 0.44
          ? Math.max(0, 1 - raw / 0.34)
          : Math.min(1, Math.max(0, (raw - 0.54) / 0.46));
      formInner.style.opacity = String(innerOpacity);
      formInner.style.transform = `translateY(${(1 - innerOpacity) * 8}px)`;

      if (raw < 1) {
        animRef.current = window.requestAnimationFrame(tick);
      } else {
        clearAnimationStyles();
        switchingRef.current = false;
      }
    };

    animRef.current = window.requestAnimationFrame(tick);
  }

  const fieldProps = (field: Field) => ({
    id: `auth-${field}`,
    "aria-invalid": !!errors[field] || undefined,
    "aria-describedby": errors[field] ? `auth-${field}-error` : undefined,
  });

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting.current) return;
    const problems: Partial<Record<Field, string>> = {};
    const emailProblem = emailError(form.email);
    if (emailProblem) problems.email = emailProblem;
    if (!form.password) problems.password = "Vui lòng nhập mật khẩu.";
    if (register) {
      if (form.name.trim().length === 1 || form.name.trim().length > 60) {
        problems.name = "Tên gọi cần từ 2 đến 60 ký tự, hoặc để trống.";
      }
      if (!checkPassword(form.password).every((item) => item.passed)) {
        problems.password = "Cần ít nhất 8 ký tự, 1 chữ hoa và 1 chữ số.";
      }
      if (form.confirm !== form.password || !form.confirm) {
        problems.confirm = "Mật khẩu xác nhận không khớp.";
      }
      if (!form.terms) {
        problems.terms = "Bạn cần đồng ý với Điều khoản sử dụng.";
      }
    }
    setErrors(problems);
    setMessage("");
    setLocked(null);
    const first = Object.keys(problems)[0];
    if (first) {
      document.getElementById(`auth-${first}`)?.focus();
      return;
    }
    setShowRegistered(false);
    submitting.current = true;
    setLoading(true);
    try {
      const response = await fetch(`/api/auth/${mode}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...form,
          email: form.email.trim().toLowerCase(),
        }),
      });
      const data = await response.json();
      if (response.ok && data.ok) {
        if (register) {
          setMode("login");
          setErrors({});
          setMessage("");
          setLocked(null);
          setShowRegistered(true);
          setShowPassword(false);
          setShowConfirm(false);
          setForm((old) => ({ ...old, password: "", confirm: "", terms: false }));
          const url = new URL(window.location.href);
          url.searchParams.delete("mode");
          url.searchParams.delete("error");
          url.searchParams.delete("registered");
          window.history.replaceState(window.history.state, "", url.pathname + url.search);
          return;
        }
        window.location.assign(next);
        return;
      }
      if (response.status === 429 || response.status >= 500) {
        setMessage(data.message ?? "Hệ thống đang bận. Vui lòng thử lại sau.");
        return;
      }
      if (register || data.field) {
        const field: Field = ["name", "email", "password", "confirm", "terms"].includes(
          data.field,
        )
          ? data.field
          : "email";
        setErrors({
          [field]: data.message ?? "Không thể tạo tài khoản. Vui lòng thử lại.",
        });
        document.getElementById(`auth-${field}`)?.focus();
        return;
      }
      if (data.reason === "locked") {
        if (data.permanent) {
          setLocked("permanent");
          setMessage(
            "Tài khoản đã bị khóa sau 5 lần nhập sai mật khẩu. Chỉ quản trị viên mới có thể mở khóa.",
          );
        } else {
          setLocked("temporary");
          const until = data.lockUntil
            ? new Date(data.lockUntil).toLocaleString("vi-VN", {
                dateStyle: "short",
                timeStyle: "short",
                timeZone: "Asia/Ho_Chi_Minh",
              })
            : null;
          setMessage(
            `Tài khoản bị khóa 30 phút do nhập sai mật khẩu.${until ? ` Có thể thử lại sau ${until}.` : ""} Sau tổng cộng 5 lần sai, bạn cần liên hệ quản trị viên để mở khóa.`,
          );
        }
        return;
      }
      if (data.reason === "google_only") {
        setMessage(
          "Email này đã liên kết với Google. Hãy tiếp tục với Google hoặc dùng Quên mật khẩu để tạo mật khẩu.",
        );
        return;
      }
      setMessage(
        `Email hoặc mật khẩu không đúng.${data.attemptsLeft > 0 ? ` Còn ${data.attemptsLeft} lần thử trước khi khóa 30 phút.` : " Vui lòng thử lại sau."} Sau 5 lần sai, tài khoản cần quản trị viên mở khóa.`,
      );
    } catch {
      setMessage("Không thể kết nối. Hãy kiểm tra mạng và thử lại nhé.");
    } finally {
      submitting.current = false;
      setLoading(false);
    }
  }

  return (
    <div className={styles.page}>
      <svg
        aria-hidden="true"
        viewBox="0 0 1440 900"
        preserveAspectRatio="none"
        className={styles.alpineBg}
      >
        <polygon points="0,0 620,0 320,900 0,900" fill="#28A0FA" opacity="0.14" />
        <polygon points="980,0 1440,0 1440,900 720,900" fill="#FFFFFF" />
        <line x1="0" y1="140" x2="1440" y2="680" stroke="#041E42" strokeOpacity="0.08" strokeWidth="2.5" />
      </svg>

      <header className={styles.header}>
        <Link href="/" className={styles.brandTop}>
          <LogoMark className="size-9 rounded-xl border-2 border-[#041E42] shadow-[2px_2px_0_#041E42]" />
          <span className={styles.brandWordmark}>
            <strong>TROVIO</strong>
            <small>ĐỊNH HƯỚNG TƯƠNG LAI</small>
          </span>
        </Link>
        <Link href="/" className={styles.back}>
          <LuArrowLeft aria-hidden /> Về trang chủ
        </Link>
      </header>

      <main
        ref={cardRef}
        className={styles.splitCard}
        data-mode={mode}
        aria-label="Xác thực tài khoản Trovio"
      >
        {/* Sliding deep-teal curved curtain */}
        <div ref={curtainRef} className={styles.curtain} aria-hidden />

        {/* Left curved panel (Login mode) */}
        <section
          ref={leftPanelRef}
          className={`${styles.togglePanel} ${styles.togglePanelLeft}`}
          aria-hidden={register}
        >
          <span className={styles.panelBadge}>
            <LuSparkles className="size-3.5" aria-hidden /> Tuyển sinh & Hướng nghiệp 2026
          </span>
          <h2>
            Xin chào,
            <br />
            <em>Chào mừng bạn!</em>
          </h2>
          <p>Bạn chưa có tài khoản? Tạo tài khoản để lưu điểm chuẩn và theo dõi nguyện vọng.</p>
          <button
            type="button"
            className={styles.outlineSwitchBtn}
            disabled={loading}
            tabIndex={register ? -1 : 0}
            onClick={() => switchMode("register")}
          >
            Đăng ký
          </button>
        </section>

        {/* Right curved panel (Register mode) */}
        <section
          ref={rightPanelRef}
          className={`${styles.togglePanel} ${styles.togglePanelRight}`}
          aria-hidden={!register}
        >
          <span className={styles.panelBadge}>
            <LuSparkles className="size-3.5" aria-hidden /> Hồ sơ Trovio
          </span>
          <h2>
            Chào mừng
            <br />
            <em>trở lại!</em>
          </h2>
          <p>Đã có tài khoản Trovio? Đăng nhập để tiếp tục xem hồ sơ và ngành đã lưu.</p>
          <button
            type="button"
            className={styles.outlineSwitchBtn}
            disabled={loading}
            tabIndex={register ? 0 : -1}
            onClick={() => switchMode("login")}
          >
            Đăng nhập
          </button>
        </section>

        {/* Form column sliding opposite to the curved curtain */}
        <section ref={formPaneRef} className={styles.formPane} aria-label={register ? "Biểu mẫu đăng ký" : "Biểu mẫu đăng nhập"}>
          <div ref={formInnerRef} className={styles.formInner}>
            <div className={styles.formHeading}>
              <span className={styles.formHeadingKicker}>
                {register ? "KHỞI TẠO HỒ SƠ MỚI" : "CỔNG TÀI KHOẢN TROVIO"}
              </span>
              <h1>{register ? "Đăng ký" : "Đăng nhập"}</h1>
              <p>
                {register
                  ? "Tạo tài khoản miễn phí trong vài giây"
                  : "Đăng nhập vào tài khoản Trovio của bạn"}
              </p>
            </div>

            {showRegistered && !register && (
              <div className={styles.success} role="status">
                <strong>Đăng ký thành công.</strong>
                Tài khoản đã được tạo. Đăng nhập để tiếp tục hoặc xác thực email trong Hồ sơ.
              </div>
            )}

            {message && (
              <div className={styles.alert} role="alert">
                {message}
                {locked === "permanent" && (
                  <p className="mt-1">
                    <Link href="/lien-he">Liên hệ quản trị viên</Link>
                  </p>
                )}
              </div>
            )}

            <form noValidate onSubmit={submit} aria-busy={loading}>
              <fieldset disabled={loading} className={styles.fields}>
                {register && (
                  <div>
                    <label htmlFor="auth-name" className="sr-only">
                      Tên gọi (không bắt buộc)
                    </label>
                    <div className={styles.inputWrap}>
                      <input
                        {...fieldProps("name")}
                        type="text"
                        autoComplete="nickname"
                        placeholder="Tên gọi (không bắt buộc)"
                        maxLength={60}
                        className={styles.pillInput}
                        value={form.name}
                        onChange={(e) => change("name", e.target.value)}
                      />
                      <span className={styles.inputIcon} aria-hidden>
                        <LuUser className="size-[18px]" />
                      </span>
                    </div>
                    <FieldError id="auth-name-error">{errors.name}</FieldError>
                  </div>
                )}

                <div>
                  <label htmlFor="auth-email" className="sr-only">
                    Email của bạn
                  </label>
                  <div className={styles.inputWrap}>
                    <input
                      {...fieldProps("email")}
                      type="email"
                      autoComplete="email"
                      autoCapitalize="none"
                      spellCheck={false}
                      placeholder="Email của bạn"
                      maxLength={200}
                      className={styles.pillInput}
                      value={form.email}
                      onBlur={() =>
                        setErrors((old) => ({
                          ...old,
                          email: form.email ? emailError(form.email) : old.email,
                        }))
                      }
                      onChange={(e) => change("email", e.target.value)}
                    />
                    <span className={styles.inputIcon} aria-hidden>
                      <LuMail className="size-[18px]" />
                    </span>
                  </div>
                  <FieldError id="auth-email-error">
                    {errors.email}
                    {register && errors.email === "Email này đã được đăng ký." && (
                      <>
                        {" "}
                        <button
                          type="button"
                          className={styles.textButton}
                          onClick={() => switchMode("login")}
                        >
                          Đăng nhập ngay
                        </button>
                      </>
                    )}
                  </FieldError>
                </div>

                <div>
                  <label htmlFor="auth-password" className="sr-only">
                    {register ? "Tạo mật khẩu" : "Mật khẩu"}
                  </label>
                  <div className={styles.inputWrap}>
                    <input
                      {...fieldProps("password")}
                      type={showPassword ? "text" : "password"}
                      autoComplete={register ? "new-password" : "current-password"}
                      placeholder={
                        register
                          ? "Mật khẩu (tối thiểu 8 ký tự, 1 hoa, 1 số)"
                          : "Mật khẩu"
                      }
                      maxLength={200}
                      className={styles.pillInput}
                      value={form.password}
                      onChange={(e) => change("password", e.target.value)}
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      className={styles.inputIconBtn}
                      aria-label={showPassword ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
                    >
                      {showPassword ? (
                        <LuEyeOff className="size-[18px]" />
                      ) : (
                        <LuEye className="size-[18px]" />
                      )}
                    </button>
                  </div>
                  <FieldError id="auth-password-error">{errors.password}</FieldError>
                  {register && <PasswordStrength value={form.password} />}
                </div>

                {register && (
                  <>
                    <div>
                      <label htmlFor="auth-confirm" className="sr-only">
                        Nhập lại mật khẩu
                      </label>
                      <div className={styles.inputWrap}>
                        <input
                          {...fieldProps("confirm")}
                          type={showConfirm ? "text" : "password"}
                          autoComplete="new-password"
                          placeholder="Nhập lại mật khẩu"
                          maxLength={200}
                          className={styles.pillInput}
                          value={form.confirm}
                          onChange={(e) => change("confirm", e.target.value)}
                        />
                        <button
                          type="button"
                          onClick={() => setShowConfirm((v) => !v)}
                          className={styles.inputIconBtn}
                          aria-label={
                            showConfirm ? "Ẩn mật khẩu xác nhận" : "Hiện mật khẩu xác nhận"
                          }
                        >
                          {showConfirm ? (
                            <LuEyeOff className="size-[18px]" />
                          ) : (
                            <LuEye className="size-[18px]" />
                          )}
                        </button>
                      </div>
                      <FieldError id="auth-confirm-error">{errors.confirm}</FieldError>
                    </div>

                    <div className="pt-0.5">
                      <Checkbox
                        id="auth-terms"
                        checked={form.terms}
                        aria-invalid={!!errors.terms}
                        aria-describedby={errors.terms ? "auth-terms-error" : undefined}
                        onChange={(e) => change("terms", e.target.checked)}
                        label={
                          <>
                            Tôi đồng ý với{" "}
                            <Link href="/dieu-khoan">Điều khoản sử dụng</Link> và{" "}
                            <Link href="/chinh-sach-rieng-tu">Chính sách riêng tư</Link>.
                          </>
                        }
                      />
                      <FieldError id="auth-terms-error">{errors.terms}</FieldError>
                    </div>
                  </>
                )}

                {!register && (
                  <div className={styles.forgotRow}>
                    <Link href="/quen-mat-khau">Quên mật khẩu?</Link>
                  </div>
                )}

                <button
                  type="submit"
                  className={styles.submitBtn}
                  disabled={loading}
                >
                  {loading
                    ? "Đang xử lý…"
                    : register
                      ? "Đăng ký"
                      : "Đăng nhập"}
                </button>
              </fieldset>
            </form>

            <div className={styles.divider}>
              <span />
              Hoặc đăng nhập bằng
              <span />
            </div>

            <div className={styles.social}>
              <GoogleButton
                next={next}
                label={register ? "Đăng ký nhanh với Google" : "Tiếp tục với Google"}
                onError={setMessage}
                disabled={loading}
              />
            </div>

            {!register && (
              <div className="mt-4 rounded-2xl border-2 border-[#041E42] bg-[#F3F8FF] p-3 text-left text-xs text-[#041E42] shadow-[3px_3px_0_#041E42]">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 font-display text-xs font-black tracking-wider text-[#041E42] uppercase">
                    <LuShieldCheck className="size-4 text-[#28A0FA]" aria-hidden /> Tài khoản Admin test
                  </span>
                  <button
                    type="button"
                    disabled={loading}
                    onClick={() => {
                      setForm((old) => ({
                        ...old,
                        email: "admin.test@trovio.vn",
                        password: "Trovio@2026Admin",
                      }));
                      setErrors({});
                      setMessage("");
                    }}
                    className="cursor-pointer rounded-full border-[1.5px] border-[#041E42] bg-[#FFF000] px-3 py-1 font-display text-[11.5px] font-black tracking-wider text-[#041E42] uppercase shadow-[2px_2px_0_#041E42] transition hover:bg-[#28A0FA] hover:text-white"
                  >
                    Điền nhanh
                  </button>
                </div>
                <div className="mt-2 space-y-1.5">
                  <div className="flex items-center justify-between gap-2 rounded-xl border-[1.5px] border-[#041E42] bg-white px-2.5 py-1.5">
                    <span className="truncate font-mono text-[11.5px] font-bold text-[#041E42]">admin.test@trovio.vn</span>
                    <button
                      type="button"
                      onClick={async () => {
                        try {
                          await navigator.clipboard.writeText("admin.test@trovio.vn");
                          setCopiedCred("email");
                          window.setTimeout(() => setCopiedCred(null), 1400);
                        } catch {}
                      }}
                      className="inline-flex shrink-0 cursor-pointer items-center gap-1 text-[11px] font-extrabold text-[#1582E6] hover:underline"
                    >
                      {copiedCred === "email" ? <LuCheck className="size-3" /> : <LuCopy className="size-3" />}
                      {copiedCred === "email" ? "Đã chép" : "Chép"}
                    </button>
                  </div>
                  <div className="flex items-center justify-between gap-2 rounded-xl border-[1.5px] border-[#041E42] bg-white px-2.5 py-1.5">
                    <span className="truncate font-mono text-[11.5px] font-bold text-[#041E42]">Trovio@2026Admin</span>
                    <button
                      type="button"
                      onClick={async () => {
                        try {
                          await navigator.clipboard.writeText("Trovio@2026Admin");
                          setCopiedCred("password");
                          window.setTimeout(() => setCopiedCred(null), 1400);
                        } catch {}
                      }}
                      className="inline-flex shrink-0 cursor-pointer items-center gap-1 text-[11px] font-extrabold text-[#1582E6] hover:underline"
                    >
                      {copiedCred === "password" ? <LuCheck className="size-3" /> : <LuCopy className="size-3" />}
                      {copiedCred === "password" ? "Đã chép" : "Chép"}
                    </button>
                  </div>
                </div>
              </div>
            )}

            <p className={styles.mobileSwitchHint}>
              {register ? "Đã có tài khoản? " : "Bạn chưa có tài khoản? "}
              <button
                type="button"
                disabled={loading}
                onClick={() => switchMode(register ? "login" : "register")}
              >
                {register ? "Đăng nhập" : "Đăng ký"}
              </button>
            </p>
          </div>
        </section>
      </main>

      <footer className={styles.footer}>
        <span>© {new Date().getFullYear()} TROVIO · ĐỊNH HƯỚNG TƯƠNG LAI</span>
        <Link href="/tro-giup">Cần trợ giúp?</Link>
      </footer>
    </div>
  );
}
