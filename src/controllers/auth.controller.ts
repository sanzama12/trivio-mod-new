/**
 * CONTROLLER LAYER (MVC Architecture) — AuthController
 * Xử lý đăng nhập, đăng ký, OAuth Google/Firebase, OTP/khôi phục mật khẩu và phiên người dùng.
 */
import { randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { NextResponse, type NextRequest } from "next/server";
import { authService, buildGoogleAuthUrl, fetchGoogleProfile, isGoogleConfigured } from "@/services";
import { isFirebaseServerConfigured, verifyFirebaseGoogleToken } from "@/services/firebase-auth.service";
import { isMailerConfigured } from "@/services/mailer";
import { readSessionToken, SESSION_COOKIE, SESSION_MAX_AGE } from "@/services/session.service";
import {
  appOrigin,
  attachOAuthState,
  attachSession,
  clearOAuthState,
  clearSession,
  getCurrentUser as getSessionUser,
  googleRedirectUri,
  readOAuthState,
  requireUser,
  safeNext,
} from "@/lib/auth";
import { emailError } from "@/lib/email-validation";
import { clientIp, jsonBody, tooMany } from "@/lib/http";
import { rateLimit } from "@/lib/rate-limit";

const NO_STORE_HEADERS = { "Cache-Control": "private, no-store" };

export class AuthController {
  /** POST /api/auth/login */
  static async login(req: Request): Promise<Response> {
    const { body, error } = await jsonBody<{ email?: unknown; password?: unknown }>(req, 8 * 1024);
    if (error) return error;
    const email = String(body?.email ?? "").trim().toLowerCase();
    const password = String(body?.password ?? "").slice(0, 200);

    const wait = Math.max(
      ...(await Promise.all([
        rateLimit(`login:ip:${clientIp(req)}`, 30, 600),
        rateLimit(`login:email:${email}`, 10, 600),
      ])),
    );
    if (wait) return tooMany(wait);

    const invalidEmail = emailError(email);
    if (invalidEmail) {
      return NextResponse.json({ ok: false, field: "email", message: invalidEmail }, { status: 400 });
    }

    const result = await authService.login(email, password);
    if (!result.ok) {
      const status = result.reason === "locked" ? 423 : result.reason === "google_only" ? 409 : 401;
      return NextResponse.json(result, { status });
    }
    return await attachSession(NextResponse.json(result), result.user.id);
  }

  /** POST /api/auth/logout */
  static async logout(): Promise<Response> {
    return clearSession(NextResponse.json({ ok: true }));
  }

  /** GET /api/auth/me */
  static async getCurrentUser(): Promise<Response> {
    const rawCookie = (await cookies()).get(SESSION_COOKIE)?.value;
    const user = await getSessionUser();
    const session = user ? readSessionToken(rawCookie) : null;
    const res = NextResponse.json(
      {
        user,
        sessionExpiresAt: session ? new Date(session.exp * 1000).toISOString() : null,
      },
      { headers: NO_STORE_HEADERS },
    );
    if (!user && rawCookie) {
      return clearSession(res);
    }
    return res;
  }

  /** POST /api/auth/refresh */
  static async refreshSession(): Promise<Response> {
    const { user, error } = await requireUser();
    if (error) return error;
    const sessionExpiresAt = new Date(Date.now() + SESSION_MAX_AGE * 1000).toISOString();
    return await attachSession(
      NextResponse.json({ ok: true, sessionExpiresAt }, { headers: NO_STORE_HEADERS }),
      user.id,
    );
  }

  /** POST /api/auth/register */
  static async register(req: Request): Promise<Response> {
    const { body, error } = await jsonBody(req, 8 * 1024);
    if (error) return error;
    const wait = await rateLimit(`register:${clientIp(req)}`, 10, 3600);
    if (wait) return tooMany(wait);

    const b = body ?? {};
    const result = await authService.register({
      name: String(b.name ?? "").slice(0, 100),
      email: String(b.email ?? ""),
      password: String(b.password ?? "").slice(0, 200),
      confirm: String(b.confirm ?? "").slice(0, 200),
      terms: b.terms === true,
    });
    return NextResponse.json(result, { status: result.ok ? 201 : 400 });
  }

  /** POST /api/auth/verify-email */
  static async verifyEmail(req: Request): Promise<Response> {
    const { body, error } = await jsonBody<{ email?: unknown; code?: unknown }>(req, 4 * 1024);
    if (error) return error;
    const email = String(body?.email ?? "").slice(0, 200);
    const code = String(body?.code ?? "").slice(0, 12);

    const wait = Math.max(
      ...(await Promise.all([
        rateLimit(`otp:ip:${clientIp(req)}`, 20, 600),
        rateLimit(`otp:email:${email.toLowerCase()}`, 8, 600),
      ])),
    );
    if (wait) return tooMany(wait);

    const result = await authService.verifyEmail(email, code);
    if (!result.ok) return NextResponse.json(result, { status: 400 });
    return await attachSession(NextResponse.json(result), result.user.id);
  }

  /** POST /api/auth/verify-email/resend */
  static async resendEmailVerification(req: Request): Promise<Response> {
    const { body, error } = await jsonBody<{ email?: unknown }>(req, 4 * 1024);
    if (error) return error;
    const email = String(body?.email ?? "").slice(0, 200);

    const wait = Math.max(
      ...(await Promise.all([
        rateLimit(`otp-resend:ip:${clientIp(req)}`, 5, 600),
        rateLimit(`otp-resend:email:${email.toLowerCase()}`, 3, 600),
      ])),
    );
    if (wait) return tooMany(wait);
    return NextResponse.json(await authService.resendEmailOtp(email));
  }

  /** POST /api/auth/forgot-password */
  static async forgotPassword(req: Request): Promise<Response> {
    const { body, error } = await jsonBody<{ email?: unknown }>(req, 4 * 1024);
    if (error) return error;
    const email = String(body?.email ?? "").trim().toLowerCase().slice(0, 200);
    if (emailError(email)) {
      return NextResponse.json({ ok: false, message: "Email không hợp lệ." }, { status: 400 });
    }

    const wait = Math.max(
      ...(await Promise.all([
        rateLimit(`forgot:ip:${clientIp(req)}`, 10, 900),
        rateLimit(`forgot:email:${email}`, 3, 900),
      ])),
    );
    if (wait) return tooMany(wait);
    if (!isMailerConfigured()) {
      return NextResponse.json(
        { ok: false, message: "Dịch vụ gửi email chưa được cấu hình. Vui lòng thử lại sau." },
        { status: 503 },
      );
    }

    try {
      await authService.requestPasswordResetCode(email);
      return NextResponse.json({ ok: true });
    } catch {
      console.warn("[password-reset] Không thể gửi mã khôi phục.");
      return NextResponse.json(
        { ok: false, message: "Chưa gửi được mã xác nhận. Vui lòng thử lại sau." },
        { status: 503 },
      );
    }
  }

  /** POST /api/auth/verify-reset-code */
  static async verifyResetCode(req: Request): Promise<Response> {
    const { body, error } = await jsonBody<{ email?: unknown; code?: unknown }>(req, 4 * 1024);
    if (error) return error;
    const email = String(body?.email ?? "").trim().toLowerCase().slice(0, 200);
    const code = String(body?.code ?? "").slice(0, 12);

    const wait = Math.max(
      ...(await Promise.all([
        rateLimit(`reset-code:ip:${clientIp(req)}`, 20, 900),
        rateLimit(`reset-code:email:${email}`, 8, 900),
      ])),
    );
    if (wait) return tooMany(wait);

    const result = await authService.verifyPasswordResetCode(email, code);
    return NextResponse.json(
      result.ok
        ? result
        : { ok: false, message: "Mã không đúng, đã hết hạn hoặc vượt số lần thử. Hãy yêu cầu mã mới." },
      { status: result.ok ? 200 : 400, headers: NO_STORE_HEADERS },
    );
  }

  /** POST /api/auth/reset-password */
  static async resetPassword(req: Request): Promise<Response> {
    const { body, error } = await jsonBody<{ token?: unknown; password?: unknown }>(req, 8 * 1024);
    if (error) return error;
    const wait = await rateLimit(`reset:ip:${clientIp(req)}`, 10, 900);
    if (wait) return tooMany(wait);
    const result = await authService.resetPassword(
      String(body?.token ?? "").slice(0, 1000),
      String(body?.password ?? "").slice(0, 200),
    );
    return NextResponse.json(result, { status: result.ok ? 200 : 400 });
  }

  /** GET /api/auth/google */
  static async startGoogleOAuth(req: NextRequest): Promise<Response> {
    const origin = appOrigin(req);
    const mode = req.nextUrl.searchParams.get("mode") === "link" ? "link" : "login";
    const next = safeNext(req.nextUrl.searchParams.get("next"), mode === "link" ? "/ho-so" : "/");

    if (!isGoogleConfigured()) {
      if (isFirebaseServerConfigured()) {
        const cleanBack =
          mode === "link"
            ? "/ho-so?tab=connected"
            : `/dang-nhap?next=${encodeURIComponent(next)}`;
        return NextResponse.redirect(new URL(cleanBack, origin));
      }
      const back = mode === "link"
        ? "/ho-so?error=google_unconfigured"
        : `/dang-nhap?error=google_unconfigured&next=${encodeURIComponent(next)}`;
      return NextResponse.redirect(new URL(back, origin));
    }
    if (mode === "link" && !(await getSessionUser())) {
      return NextResponse.redirect(new URL(`/dang-nhap?next=${encodeURIComponent("/ho-so")}`, origin));
    }

    const state = randomBytes(16).toString("base64url");
    const res = NextResponse.redirect(buildGoogleAuthUrl({ redirectUri: googleRedirectUri(req), state }));
    return attachOAuthState(res, { state, next, mode });
  }

  /** GET /api/auth/google/callback */
  static async handleGoogleCallback(req: NextRequest): Promise<Response> {
    const origin = appOrigin(req);
    const params = req.nextUrl.searchParams;
    const intent = await readOAuthState();

    const fail = (code: string) => {
      const path =
        intent?.mode === "link"
          ? `/ho-so?error=${code}#dang-nhap`
          : `/dang-nhap?error=${code}${intent ? `&next=${encodeURIComponent(intent.next)}` : ""}`;
      return clearOAuthState(NextResponse.redirect(new URL(path, origin)));
    };

    if (params.get("error")) return fail("google_cancelled");
    const code = params.get("code");
    if (!intent || !code || params.get("state") !== intent.state) return fail("google_state");

    let profile;
    try {
      profile = await fetchGoogleProfile(code, googleRedirectUri(req));
    } catch (e) {
      console.error("[google-oauth]", e);
      return fail("google_failed");
    }

    const current = intent.mode === "link" ? await getSessionUser() : null;
    if (intent.mode === "link" && !current) return fail("google_state");

    const result = await authService.loginWithGoogle(profile, { linkToUserId: current?.id });
    if (!result.ok) return fail(`google_${result.reason}`);

    const dest = intent.mode === "link" ? "/ho-so?linked=google#dang-nhap" : intent.next;
    const res = NextResponse.redirect(new URL(dest, origin));
    clearOAuthState(res);
    return await attachSession(res, result.user.id);
  }

  /** POST /api/auth/firebase */
  static async loginWithFirebase(req: Request): Promise<Response> {
    const wait = await rateLimit(`auth:firebase:${clientIp(req)}`, 20, 60);
    if (wait) return tooMany(wait);
    const { body, error } = await jsonBody<{ idToken?: unknown; next?: unknown; mode?: unknown }>(req, 12 * 1024);
    if (error) return error;
    if (!isFirebaseServerConfigured()) {
      return NextResponse.json({ ok: false, message: "Đăng nhập Google chưa được cấu hình." }, { status: 503 });
    }
    if (typeof body?.idToken !== "string" || body.idToken.length > 10000) {
      return NextResponse.json({ ok: false, message: "Thiếu phiên đăng nhập Google." }, { status: 400 });
    }

    const mode = body.mode === "link" ? "link" : "login";
    const next = safeNext(typeof body.next === "string" ? body.next : null, mode === "link" ? "/ho-so" : "/");
    try {
      const current = mode === "link" ? await getSessionUser() : null;
      if (mode === "link" && !current) {
        return NextResponse.json({ ok: false, message: "Bạn cần đăng nhập để liên kết Google." }, { status: 401 });
      }
      const profile = await verifyFirebaseGoogleToken(body.idToken);
      const result = await authService.loginWithGoogle(profile, { linkToUserId: current?.id });
      if (!result.ok) {
        const messages: Record<string, string> = {
          email_unverified: "Email Google chưa được xác minh.",
          conflict: "Google đã liên kết với tài khoản khác.",
          not_found: "Không tìm thấy tài khoản cần liên kết.",
          disabled: "Tài khoản đã bị khóa. Hãy liên hệ quản trị viên.",
          locked: "Tài khoản tạm khóa. Hãy thử lại sau.",
        };
        return NextResponse.json({ ok: false, message: messages[result.reason] ?? "Đăng nhập thất bại." }, { status: 403 });
      }
      const redirect = mode === "link" ? "/ho-so?linked=google#dang-nhap" : next;
      return attachSession(NextResponse.json({ ok: true, redirect, user: result.user }), result.user.id);
    } catch (e) {
      console.warn("[firebase-auth] Không xác minh được đăng nhập Google:", e instanceof Error ? e.message : "unknown");
      return NextResponse.json({ ok: false, message: "Không xác minh được đăng nhập Google. Hãy thử lại." }, { status: 401 });
    }
  }
}
