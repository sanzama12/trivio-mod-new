/**
 * SERVICE LAYER — gửi email qua Node.js (`nodemailer` SMTP) hoặc Resend REST API.
 * 1) Nếu có `SMTP_USER` + `SMTP_PASS` (hoặc `SMTP_HOST`), gửi trực tiếp qua `nodemailer`.
 * 2) Nếu có `RESEND_API_KEY` + `MAIL_FROM`, gửi qua Resend REST API.
 * 3) Nếu chưa cấu hình cả hai, chế độ phát triển in nội dung ra terminal để kiểm thử luồng.
 */
import nodemailer, { type Transporter } from "nodemailer";

export type MailProvider = "nodemailer" | "resend" | "log";

export interface MailMessage {
  to: string;
  subject: string;
  text: string;
  /** Nội dung HTML đã được làm sạch; text luôn được giữ làm bản dự phòng. */
  html?: string;
  /** Khoá chống gửi lặp khi nhà cung cấp nhận lại cùng một request. */
  idempotencyKey?: string;
}

export interface MailerStatus {
  configured: boolean;
  provider: MailProvider;
  host: string | null;
  from: string | null;
}

export interface MailSendResult {
  provider: MailProvider;
  messageId?: string;
}

interface SmtpConfig {
  host: string;
  port: number;
  secure: boolean;
  user: string;
  pass: string;
  from: string;
}

function getSmtpConfig(): SmtpConfig | null {
  const user = process.env.SMTP_USER?.trim() ?? "";
  const pass = process.env.SMTP_PASS?.trim() ?? "";
  let host = process.env.SMTP_HOST?.trim() ?? "";
  if (!host && /@(gmail|googlemail)\.com$/i.test(user)) {
    host = "smtp.gmail.com";
  }
  if (!host || !user || !pass) return null;

  const rawPort = Number.parseInt(process.env.SMTP_PORT?.trim() || "", 10);
  const rawSecure = process.env.SMTP_SECURE?.trim().toLowerCase();
  const port = Number.isFinite(rawPort) && rawPort > 0 && rawPort <= 65535
    ? rawPort
    : rawSecure === "false"
      ? 587
      : 465;
  const secure = rawSecure === "true" ? true : rawSecure === "false" ? false : port === 465;
  const from = process.env.MAIL_FROM?.trim() || process.env.SMTP_FROM?.trim() || `Trovio <${user}>`;

  return { host, port, secure, user, pass, from };
}

function getResendConfig() {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  const from = process.env.MAIL_FROM?.trim();
  if (!apiKey || !from) return null;
  return { apiKey, from };
}

let cachedTransportKey = "";
let cachedTransport: Transporter | null = null;

function getSmtpTransporter(cfg: SmtpConfig): Transporter {
  const key = `${cfg.host}:${cfg.port}:${cfg.secure}:${cfg.user}:${cfg.pass.length}`;
  if (cachedTransport && cachedTransportKey === key) {
    return cachedTransport;
  }
  cachedTransport = nodemailer.createTransport({
    host: cfg.host,
    port: cfg.port,
    secure: cfg.secure,
    auth: {
      user: cfg.user,
      pass: cfg.pass,
    },
    connectionTimeout: 10_000,
    greetingTimeout: 10_000,
    socketTimeout: 15_000,
  });
  cachedTransportKey = key;
  return cachedTransport;
}

export function getMailerStatus(): MailerStatus {
  const smtp = getSmtpConfig();
  if (smtp) {
    return {
      configured: true,
      provider: "nodemailer",
      host: `${smtp.host}:${smtp.port}`,
      from: smtp.from,
    };
  }
  const resend = getResendConfig();
  if (resend) {
    return {
      configured: true,
      provider: "resend",
      host: "api.resend.com",
      from: resend.from,
    };
  }
  return {
    configured: false,
    provider: "log",
    host: null,
    from: null,
  };
}

export function isMailerConfigured(): boolean {
  return getMailerStatus().configured;
}

export async function sendMail(msg: MailMessage): Promise<MailSendResult> {
  const smtp = getSmtpConfig();
  if (smtp) {
    const transporter = getSmtpTransporter(smtp);
    const info = await transporter.sendMail({
      from: smtp.from,
      to: msg.to,
      subject: msg.subject,
      text: msg.text,
      ...(msg.html ? { html: msg.html } : {}),
      ...(msg.idempotencyKey ? { headers: { "X-Idempotency-Key": msg.idempotencyKey } } : {}),
    });
    return { provider: "nodemailer", messageId: info.messageId };
  }

  const resend = getResendConfig();
  if (resend) {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${resend.apiKey}`,
        ...(msg.idempotencyKey ? { "Idempotency-Key": msg.idempotencyKey } : {}),
      },
      body: JSON.stringify({
        from: resend.from,
        to: [msg.to],
        subject: msg.subject,
        text: msg.text,
        ...(msg.html ? { html: msg.html } : {}),
      }),
      signal: AbortSignal.timeout(15_000),
    });
    if (!response.ok) {
      const detail = (await response.text().catch(() => "")).slice(0, 500);
      throw new Error(`Không gửi được email (${response.status})${detail ? `: ${detail}` : "."}`);
    }
    const payload = (await response.json().catch(() => null)) as { id?: string } | null;
    return { provider: "resend", messageId: payload?.id };
  }

  console.info(`[trovio:email] → ${msg.to}\n  ${msg.subject}\n  ${msg.text.replace(/\n/g, "\n  ")}`);
  return { provider: "log" };
}
