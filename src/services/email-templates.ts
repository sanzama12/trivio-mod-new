/**
 * HTML & Plain-text Email Templates cho hệ thống Trovio.
 * Hỗ trợ thiết kế giao diện (bảng màu, bộ chữ cái / font chữ, huy hiệu, lời chào, chữ ký, định dạng an toàn).
 * Mọi nội dung nhập từ người dùng đều được escape HTML trước khi chuyển đổi định dạng an toàn.
 */

export type CongratulationPresetKey = "donation" | "admission" | "milestone" | "custom";
export type EmailDesignTheme = "emerald" | "gold" | "royal" | "rose";
export type EmailFontFamily = "sans" | "serif" | "rounded" | "mono";

export interface EmailDesignOptions {
  theme?: EmailDesignTheme;
  fontFamily?: EmailFontFamily;
  badgeText?: string | null;
  greetingText?: string | null;
  footerSignature?: string | null;
  ctaLabel?: string | null;
}

export interface CongratulationEmailInput extends EmailDesignOptions {
  recipientName?: string | null;
  recipientEmail?: string | null;
  title: string;
  body: string;
  ctaUrl?: string | null;
  highlightLabel?: string | null;
  highlightValue?: string | null;
}

export interface AnnouncementEmailInput {
  recipientName?: string | null;
  title: string;
  body: string;
  ctaUrl?: string | null;
}

export const EMAIL_THEMES: Record<
  EmailDesignTheme,
  {
    label: string;
    swatch: string;
    headerGradient: string;
    badgeBg: string;
    badgeBorder: string;
    badgeColor: string;
    ctaBg: string;
    ctaColor: string;
    cardBg: string;
    cardBorder: string;
    cardLabelColor: string;
    accentColor: string;
  }
> = {
  emerald: {
    label: "Ngọc lục bảo Trovio",
    swatch: "#073A3B",
    headerGradient: "linear-gradient(135deg,#073A3B 0%,#0E5A5B 100%)",
    badgeBg: "rgba(87,208,97,0.18)",
    badgeBorder: "rgba(87,208,97,0.45)",
    badgeColor: "#96D962",
    ctaBg: "#57D061",
    ctaColor: "#073A3B",
    cardBg: "#F0FDF4",
    cardBorder: "#BBF7D0",
    cardLabelColor: "#15803D",
    accentColor: "#073A3B",
  },
  gold: {
    label: "Vàng kim vinh danh",
    swatch: "#92400E",
    headerGradient: "linear-gradient(135deg,#1F2937 0%,#78350F 100%)",
    badgeBg: "rgba(251,191,36,0.18)",
    badgeBorder: "rgba(251,191,36,0.5)",
    badgeColor: "#FDE68A",
    ctaBg: "#F59E0B",
    ctaColor: "#1F2937",
    cardBg: "#FFFBEB",
    cardBorder: "#FDE68A",
    cardLabelColor: "#B45309",
    accentColor: "#78350F",
  },
  royal: {
    label: "Xanh học thuật",
    swatch: "#1E3A8A",
    headerGradient: "linear-gradient(135deg,#0F172A 0%,#1E3A8A 100%)",
    badgeBg: "rgba(56,189,248,0.18)",
    badgeBorder: "rgba(56,189,248,0.45)",
    badgeColor: "#BAE6FD",
    ctaBg: "#38BDF8",
    ctaColor: "#0F172A",
    cardBg: "#F0F9FF",
    cardBorder: "#BAE6FD",
    cardLabelColor: "#0369A1",
    accentColor: "#1E3A8A",
  },
  rose: {
    label: "Tri ân ấm áp",
    swatch: "#881337",
    headerGradient: "linear-gradient(135deg,#4C0519 0%,#881337 100%)",
    badgeBg: "rgba(251,113,133,0.2)",
    badgeBorder: "rgba(251,113,133,0.5)",
    badgeColor: "#FECDD3",
    ctaBg: "#FB7185",
    ctaColor: "#FFFFFF",
    cardBg: "#FFF1F2",
    cardBorder: "#FECDD3",
    cardLabelColor: "#BE123C",
    accentColor: "#881337",
  },
};

export const EMAIL_FONTS: Record<
  EmailFontFamily,
  { label: string; sample: string; stack: string }
> = {
  sans: {
    label: "Bộ chữ Hiện đại (Sans)",
    sample: "Aa Bb · Rõ nét",
    stack: "'Segoe UI', Roboto, Helvetica, Arial, sans-serif",
  },
  serif: {
    label: "Bộ chữ Thư mời (Serif)",
    sample: "Aa Bb · Trang trọng",
    stack: "Georgia, 'Times New Roman', Cambria, serif",
  },
  rounded: {
    label: "Bộ chữ Thân thiện (Rounded)",
    sample: "Aa Bb · Mềm mại",
    stack: "'Trebuchet MS', 'Segoe UI', Verdana, sans-serif",
  },
  mono: {
    label: "Bộ chữ Kỹ thuật (Mono)",
    sample: "Aa Bb · Chuẩn xác",
    stack: "Consolas, 'Courier New', monospace",
  },
};

export const CONGRATULATION_PRESETS: Record<
  CongratulationPresetKey,
  {
    label: string;
    badge: string;
    theme: EmailDesignTheme;
    fontFamily: EmailFontFamily;
    defaultGreeting: string;
    defaultTitle: string;
    defaultBody: string;
    defaultHref: string;
    defaultCtaLabel: string;
  }
> = {
  donation: {
    label: "Chúc mừng ủng hộ thành công",
    badge: "XÁC NHẬN & TRI ÂN ĐÓNG GÓP",
    theme: "emerald",
    fontFamily: "sans",
    defaultGreeting: "Xin chào {ten},",
    defaultTitle: "Chúc mừng & Cảm ơn bạn đã ủng hộ Trovio thành công!",
    defaultBody:
      "Hệ thống Trovio đã ghi nhận khoản đóng góp của bạn thành công vào ngày {ngay}.\n\n## Giá trị bạn vừa lan toả\n- Giúp duy trì dữ liệu điểm chuẩn, học phí và công cụ hướng nghiệp hoàn toàn miễn phí\n- Tiếp sức cho hàng trăm nghìn học sinh tự tin chọn đúng ngành, đúng trường\n\n**Chúc bạn thật nhiều sức khoẻ, bình an và thành công rực rỡ!**",
    defaultHref: "/ung-ho",
    defaultCtaLabel: "Xem bảng vinh danh Trovio",
  },
  admission: {
    label: "Chúc mừng trúng tuyển / Đạt mục tiêu",
    badge: "CHÚC MỪNG THÀNH TÍCH MỚI",
    theme: "gold",
    fontFamily: "serif",
    defaultGreeting: "Thân gửi {ten},",
    defaultTitle: "Chúc mừng bạn đã xuất sắc chinh phục mục tiêu đại học!",
    defaultBody:
      "Trovio xin gửi lời chúc mừng nồng nhiệt nhất tới **{ten}** trên cột mốc đáng tự hào này.\n\n- Mọi nỗ lực bền bỉ của bạn suốt thời gian qua đã được đền đáp xứng đáng\n- Chúc bạn bước vào giảng đường đại học với thật nhiều niềm vui, tri thức mới và trải nghiệm rực rỡ!",
    defaultHref: "/nganh",
    defaultCtaLabel: "Khám phá lộ trình ngành học",
  },
  milestone: {
    label: "Chúc mừng hoàn thành hồ sơ / Khảo sát",
    badge: "HOÀN THÀNH CỘT MỐC",
    theme: "royal",
    fontFamily: "rounded",
    defaultGreeting: "Chào bạn {ten},",
    defaultTitle: "Chúc mừng bạn đã hoàn thành lộ trình định hướng tại Trovio!",
    defaultBody:
      "Hồ sơ năng lực và sở thích RIASEC của **{ten}** đã được cập nhật đầy đủ.\n\n- Hệ thống đã tổng hợp nhóm ngành phù hợp nhất với điểm số và sở thích của bạn\n- Hãy mở bảng **So sánh ngành & trường** để tự tin chốt thứ tự nguyện vọng tối ưu!",
    defaultHref: "/so-sanh?tab=nganh",
    defaultCtaLabel: "Mở bảng so sánh ngành",
  },
  custom: {
    label: "Thư chúc mừng tuỳ chỉnh",
    badge: "THƯ CHÚC MỪNG TỪ TRIOVO",
    theme: "emerald",
    fontFamily: "sans",
    defaultGreeting: "Xin chào {ten},",
    defaultTitle: "",
    defaultBody: "",
    defaultHref: "/",
    defaultCtaLabel: "Khám phá ngay trên Trovio",
  },
};

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function applyPlaceholders(
  raw: string,
  ctx: { name: string; email: string; today: string },
): string {
  return raw
    .replaceAll("{ten}", ctx.name)
    .replaceAll("{email}", ctx.email)
    .replaceAll("{ngay}", ctx.today);
}

function formatInlineSafeHtml(escapedLine: string, accentColor: string): string {
  return escapedLine
    .replace(/\*\*([^*]+)\*\*/g, `<strong style="color:${accentColor};font-weight:700;">$1</strong>`)
    .replace(/\*([^*]+)\*/g, `<em>$1</em>`);
}

function formatRichBodyHtml(text: string, accentColor: string): string {
  const lines = text.trim().split(/\r?\n/);
  const blocks: string[] = [];
  let listItems: string[] = [];
  let paragraphLines: string[] = [];

  const flushParagraph = () => {
    if (!paragraphLines.length) return;
    const joined = paragraphLines
      .map((line) => formatInlineSafeHtml(escapeHtml(line), accentColor))
      .join("<br/>");
    blocks.push(`<p style="margin:0 0 14px;font-size:15px;line-height:1.7;color:#1e293b;">${joined}</p>`);
    paragraphLines = [];
  };

  const flushList = () => {
    if (!listItems.length) return;
    const itemsHtml = listItems
      .map(
        (item) =>
          `<li style="margin:0 0 6px;line-height:1.6;color:#1e293b;">${formatInlineSafeHtml(escapeHtml(item), accentColor)}</li>`,
      )
      .join("");
    blocks.push(`<ul style="margin:0 0 16px;padding-left:20px;font-size:15px;">${itemsHtml}</ul>`);
    listItems = [];
  };

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) {
      flushParagraph();
      flushList();
      continue;
    }
    if (line.startsWith("## ")) {
      flushParagraph();
      flushList();
      const headingText = formatInlineSafeHtml(escapeHtml(line.slice(3).trim()), accentColor);
      blocks.push(
        `<h2 style="margin:18px 0 8px;font-size:16px;line-height:1.4;font-weight:800;color:${accentColor};">${headingText}</h2>`,
      );
      continue;
    }
    if (line.startsWith("- ") || line.startsWith("• ")) {
      flushParagraph();
      listItems.push(line.slice(2).trim());
      continue;
    }
    flushList();
    paragraphLines.push(rawLine);
  }

  flushParagraph();
  flushList();
  return blocks.join("");
}

function stripMarkdownForText(raw: string): string {
  return raw
    .replace(/^##\s+/gm, "")
    .replace(/\*\*([^*]+)\*\*/g, "$1")
    .replace(/\*([^*]+)\*/g, "$1");
}

export function buildCongratulationEmail(input: CongratulationEmailInput): {
  subject: string;
  text: string;
  html: string;
} {
  const today = new Intl.DateTimeFormat("vi-VN", { timeZone: "Asia/Ho_Chi_Minh" }).format(new Date());
  const ctx = {
    name: input.recipientName?.trim() || "bạn",
    email: input.recipientEmail?.trim() || "",
    today,
  };

  const theme = EMAIL_THEMES[input.theme ?? "emerald"] ?? EMAIL_THEMES.emerald;
  const font = EMAIL_FONTS[input.fontFamily ?? "sans"] ?? EMAIL_FONTS.sans;

  const badge = applyPlaceholders(input.badgeText?.trim() || "CHÚC MỪNG TỪ TRIOVO", ctx);
  const greeting = applyPlaceholders(input.greetingText?.trim() || `Xin chào {ten},`, ctx);
  const title = applyPlaceholders(input.title.trim(), ctx);
  const body = applyPlaceholders(input.body.trim(), ctx);
  const ctaLabel = applyPlaceholders(input.ctaLabel?.trim() || "Khám phá ngay trên Trovio", ctx);
  const signature = applyPlaceholders(
    input.footerSignature?.trim() || "Đội ngũ Trovio – Định hướng đại học Việt Nam",
    ctx,
  );
  const ctaUrl = input.ctaUrl?.trim() || null;

  const subject = `Trovio – ${title}`;
  const textParts = [
    greeting,
    "",
    title,
    "",
    stripMarkdownForText(body),
  ];
  if (input.highlightLabel && input.highlightValue) {
    textParts.push("", `${input.highlightLabel}: ${input.highlightValue}`);
  }
  if (ctaUrl) {
    textParts.push("", `${ctaLabel}: ${ctaUrl}`);
  }
  textParts.push("", "Trân trọng,", signature);

  const highlightHtml =
    input.highlightLabel && input.highlightValue
      ? `<div style="margin:18px 0;border:1px solid ${theme.cardBorder};background:${theme.cardBg};border-radius:14px;padding:14px 18px;">
           <div style="font-size:11px;font-weight:700;letter-spacing:0.08em;text-transform:uppercase;color:${theme.cardLabelColor};">${escapeHtml(input.highlightLabel)}</div>
           <div style="margin-top:4px;font-size:20px;font-weight:800;color:${theme.accentColor};">${escapeHtml(input.highlightValue)}</div>
         </div>`
      : "";

  const ctaHtml = ctaUrl
    ? `<div style="margin-top:24px;">
         <a href="${escapeHtml(ctaUrl)}" style="display:inline-block;background:${theme.ctaBg};color:${theme.ctaColor};text-decoration:none;font-weight:800;font-size:14px;padding:12px 22px;border-radius:12px;">
           ${escapeHtml(ctaLabel)}
         </a>
       </div>`
    : "";

  const html = `<!doctype html>
<html lang="vi">
  <body style="margin:0;padding:24px 12px;background:#f4f8f9;font-family:${font.stack};">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:600px;margin:0 auto;background:#ffffff;border-radius:20px;overflow:hidden;border:1px solid #d7e6e8;font-family:${font.stack};">
      <tr>
        <td style="background:${theme.headerGradient};padding:26px 28px;color:#ffffff;">
          <div style="display:inline-block;background:${theme.badgeBg};border:1px solid ${theme.badgeBorder};color:${theme.badgeColor};font-size:11px;font-weight:800;letter-spacing:0.08em;padding:5px 12px;border-radius:999px;">
            ${escapeHtml(badge)}
          </div>
          <h1 style="margin:14px 0 0;font-size:22px;line-height:1.35;font-weight:800;color:#ffffff;">
            ${escapeHtml(title)}
          </h1>
        </td>
      </tr>
      <tr>
        <td style="padding:28px;">
          <p style="margin:0 0 14px;font-size:15px;font-weight:700;color:${theme.accentColor};">
            ${escapeHtml(greeting)}
          </p>
          ${formatRichBodyHtml(body, theme.accentColor)}
          ${highlightHtml}
          ${ctaHtml}
        </td>
      </tr>
      <tr>
        <td style="border-top:1px solid #eef2f6;background:#f8fbfc;padding:18px 28px;font-size:12px;line-height:1.6;color:#64748b;">
          <strong style="color:${theme.accentColor};">${escapeHtml(signature)}</strong><br/>
          Cổng tra cứu tuyển sinh &amp; định hướng ngành học Việt Nam · Trovio.
        </td>
      </tr>
    </table>
  </body>
</html>`;

  return { subject, text: textParts.join("\n"), html };
}

export function buildAdminAnnouncementEmail(input: AnnouncementEmailInput) {
  return buildCongratulationEmail({
    recipientName: input.recipientName,
    title: input.title,
    body: input.body,
    ctaUrl: input.ctaUrl,
    ctaLabel: "Xem chi tiết trên Trovio",
    badgeText: "THÔNG BÁO TỪ TRIOVO",
  });
}
