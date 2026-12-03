/**
 * HTML & Plain-text Email Template — Mẫu Thư Chúc Mừng & Cảm Ơn Ủng Hộ Làm Sẵn Duy Nhất.
 * Thiết kế Phong Bì Hoàng Gia Đêm Trăng & Giấy Thư Ngà Nhũ Vàng cố định:
 * - Vương miện hoàng gia, chữ nghệ thuật phát sáng ("Thư Chúc Mừng / Cảm Ơn Bạn!")
 * - Dải ruy-băng nhũ vàng ("♥ Đã Ủng Hộ (Donate) Cho Trang Web ♥")
 * - Trang giấy thư ngà viền kép, huy hiệu xanh sapphire [[donate (ủng hộ)]] & đường ngăn kim cương (---)
 * - Huy chương sao trung tâm ("Cảm ơn bạn / vì đã đồng hành cùng chúng tôi!")
 * - Nắp gập phong bì chữ V viền vàng kim & Ấn sáp trái tim phát sáng ở đáy thư.
 * Mọi nội dung động đều được escape HTML nghiêm ngặt trước khi render.
 */

export interface CongratulationEmailInput {
  recipientName?: string | null;
  recipientEmail?: string | null;
  title?: string | null;
  body?: string | null;
  ctaUrl?: string | null;
  ctaLabel?: string | null;
  highlightLabel?: string | null;
  highlightValue?: string | null;
  badgeText?: string | null;
  heroHeading?: string | null;
}

export interface AnnouncementEmailInput {
  recipientName?: string | null;
  title: string;
  body: string;
  ctaUrl?: string | null;
}

export const DEFAULT_CONGRATULATION_TEMPLATE = {
  badge: "Thư Chúc Mừng",
  heroHeading: "Cảm Ơn Bạn!",
  title: "Đã Ủng Hộ (Donate) Cho Trang Web",
  greeting: "Xin chào {ten}! ♡",
  body:
    "Chúng tôi xin gửi lời cảm ơn chân thành và sâu sắc nhất\nvì bạn đã [[donate (ủng hộ)]] cho trang web.\n\n---\n\nSự ủng hộ của bạn là nguồn động lực vô cùng to lớn,\ngiúp chúng tôi duy trì hoạt động, nâng cấp hệ thống\nvà không ngừng cải thiện để mang đến những trải nghiệm\ntốt hơn, nhiều tính năng hữu ích hơn trong tương lai.",
  medallionTitle: "Cảm ơn bạn",
  medallionSubtitle: "vì đã đồng hành cùng chúng tôi!",
  closingText: "Chúng tôi rất trân trọng sự đóng góp này! ♡",
  ctaLabel: "Xem bảng vinh danh ủng hộ",
  defaultHref: "/ung-ho",
  signature: "Đội ngũ Trovio – Định hướng đại học Việt Nam",
} as const;

const PALETTE = {
  skyBg: "#081026",
  skyBackdrop:
    "radial-gradient(circle at 83% 14%,rgba(218,234,255,0.34) 0%,rgba(147,184,255,0.12) 15%,transparent 34%),radial-gradient(circle at 14% 16%,rgba(196,181,253,0.26) 0%,transparent 30%),radial-gradient(circle at 92% 44%,rgba(251,191,36,0.22) 0%,transparent 26%),linear-gradient(180deg,#09122B 0%,#12214B 48%,#091126 100%)",
  envelopeWall: "#10204A",
  envelopeDark: "#0A1432",
  envelopeFlapLight: "#1B3270",
  crestBg:
    "radial-gradient(circle at 50% 0%,rgba(246,211,139,0.24) 0%,transparent 52%),linear-gradient(180deg,#0D1A3D 0%,#162A60 62%,#10204A 100%)",
  goldPrimary: "#E6C17A",
  goldLight: "#FFF1CC",
  goldDeep: "#9F6E24",
  ribbonGradient: "linear-gradient(90deg,#C99746 0%,#F6E2B8 20%,#FFF9EA 50%,#F6E2B8 80%,#C99746 100%)",
  ribbonText: "#43260B",
  pillBgFallback: "#234CC6",
  pillGradient: "linear-gradient(180deg,#3E73FF 0%,#1B42B5 100%)",
  pillBorder: "#9EC2FF",
  medallionFallback: "#213573",
  medallionGradient:
    "radial-gradient(circle at 22% 28%,rgba(255,255,255,0.2) 0%,transparent 22%),radial-gradient(circle at 80% 72%,rgba(246,209,138,0.24) 0%,transparent 25%),linear-gradient(135deg,#182759 0%,#334E9B 50%,#19285C 100%)",
  sealGradient: "radial-gradient(circle,#35509E 0%,#1A2B63 65%,#0F1A40 100%)",
  sealHeartColor: "#FFD6E7",
  inkColor: "#172342",
  accentColor: "#1D3B8B",
} as const;

const BODY_FONT_STACK = "'Cormorant Garamond', Georgia, 'Palatino Linotype', 'Times New Roman', serif";
const SCRIPT_FONT_STACK = "'Great Vibes', 'Palatino Linotype', 'Book Antiqua', Georgia, cursive, serif";

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function normalizeRecipientDisplayName(raw?: string | null): string {
  const trimmed = raw?.trim() ?? "";
  if (
    !trimmed ||
    trimmed === "Người ủng hộ ẩn danh" ||
    trimmed === "Nhà hảo tâm" ||
    trimmed === "Quý khách"
  ) {
    return "bạn";
  }
  return trimmed;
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

function formatInlineSafeHtml(escapedLine: string): string {
  return escapedLine
    .replace(
      /\[\[([^\]]+)\]\]/g,
      `<span style="display:inline-block;margin:1px 3px;padding:2px 14px 3px;border-radius:999px;background-color:${PALETTE.pillBgFallback};background-image:${PALETTE.pillGradient};border:1px solid ${PALETTE.pillBorder};color:#ffffff;font-weight:700;font-size:0.95em;line-height:1.45;box-shadow:0 3px 10px rgba(20,44,120,0.28);">$1</span>`,
    )
    .replace(/\*\*([^*]+)\*\*/g, `<strong style="color:${PALETTE.accentColor};font-weight:700;">$1</strong>`)
    .replace(/\*([^*]+)\*/g, `<em style="color:#334155;">$1</em>`);
}

function buildOrnamentalDividerHtml(): string {
  return `
    <table role="presentation" width="68%" cellspacing="0" cellpadding="0" align="center" style="margin:14px auto 16px;">
      <tr>
        <td style="border-bottom:1px solid #d5c3a1;font-size:0;line-height:0;">&nbsp;</td>
        <td width="38" align="center" valign="middle" style="font-size:14px;line-height:1;color:${PALETTE.accentColor};">
          &middot; &#10022; &middot;
        </td>
        <td style="border-bottom:1px solid #d5c3a1;font-size:0;line-height:0;">&nbsp;</td>
      </tr>
    </table>`;
}

function formatRichBodyHtml(text: string): string {
  const lines = text.trim().split(/\r?\n/);
  const blocks: string[] = [];
  let listItems: string[] = [];
  let paragraphLines: string[] = [];

  const flushParagraph = () => {
    if (!paragraphLines.length) return;
    const joined = paragraphLines
      .map((line) => formatInlineSafeHtml(escapeHtml(line)))
      .join("<br/>");
    blocks.push(
      `<p style="margin:0 0 14px;font-size:16px;line-height:1.78;color:${PALETTE.inkColor};text-align:center;">${joined}</p>`,
    );
    paragraphLines = [];
  };

  const flushList = () => {
    if (!listItems.length) return;
    const itemsHtml = listItems
      .map(
        (item) =>
          `<tr>
            <td valign="top" style="padding:0 10px 8px 0;font-size:13px;line-height:1.68;color:${PALETTE.goldDeep};font-weight:800;">&#10022;</td>
            <td valign="top" style="padding:0 0 8px;font-size:15.5px;line-height:1.68;color:${PALETTE.inkColor};text-align:left;">${formatInlineSafeHtml(escapeHtml(item))}</td>
          </tr>`,
      )
      .join("");
    blocks.push(
      `<table role="presentation" width="92%" cellspacing="0" cellpadding="0" align="center" style="margin:6px auto 16px;">${itemsHtml}</table>`,
    );
    listItems = [];
  };

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) {
      flushParagraph();
      flushList();
      continue;
    }
    if (line === "---" || line === "***") {
      flushParagraph();
      flushList();
      blocks.push(buildOrnamentalDividerHtml());
      continue;
    }
    if (line.startsWith("## ")) {
      flushParagraph();
      flushList();
      const headingText = formatInlineSafeHtml(escapeHtml(line.slice(3).trim()));
      blocks.push(
        `<div style="margin:18px auto 10px;padding-bottom:5px;border-bottom:1px dashed #DFC99B;font-size:13.5px;line-height:1.4;font-weight:800;letter-spacing:0.08em;text-transform:uppercase;color:${PALETTE.accentColor};text-align:center;">&#10022; ${headingText} &#10022;</div>`,
      );
      continue;
    }
    if (line.startsWith("- ") || line.startsWith("• ")) {
      flushParagraph();
      listItems.push(line.slice(2).trim());
      continue;
    }
    flushList();
    paragraphLines.push(line);
  }

  flushParagraph();
  flushList();
  return blocks.join("");
}

function stripMarkdownForText(raw: string): string {
  return raw
    .replace(/^---+$/gm, "────────────────")
    .replace(/^##\s+/gm, "")
    .replace(/\[\[([^\]]+)\]\]/g, "$1")
    .replace(/\*\*([^*]+)\*\*/g, "$1")
    .replace(/\*([^*]+)\*/g, "$1");
}

export function buildCongratulationEmail(input: CongratulationEmailInput = {}): {
  subject: string;
  text: string;
  html: string;
} {
  const now = new Date();
  const today = new Intl.DateTimeFormat("vi-VN", { timeZone: "Asia/Ho_Chi_Minh" }).format(now);

  const ctx = {
    name: normalizeRecipientDisplayName(input.recipientName),
    email: input.recipientEmail?.trim() || "",
    today,
  };

  const badge = applyPlaceholders(input.badgeText?.trim() || DEFAULT_CONGRATULATION_TEMPLATE.badge, ctx);
  const heroHeading = applyPlaceholders(input.heroHeading?.trim() || DEFAULT_CONGRATULATION_TEMPLATE.heroHeading, ctx);
  const greeting = applyPlaceholders(DEFAULT_CONGRATULATION_TEMPLATE.greeting, ctx);
  const title = applyPlaceholders(input.title?.trim() || DEFAULT_CONGRATULATION_TEMPLATE.title, ctx);
  const body = applyPlaceholders(input.body?.trim() || DEFAULT_CONGRATULATION_TEMPLATE.body, ctx);
  const medallionTitle = DEFAULT_CONGRATULATION_TEMPLATE.medallionTitle;
  const medallionSubtitle = DEFAULT_CONGRATULATION_TEMPLATE.medallionSubtitle;
  const closingText = DEFAULT_CONGRATULATION_TEMPLATE.closingText;
  const ctaLabel = applyPlaceholders(input.ctaLabel?.trim() || DEFAULT_CONGRATULATION_TEMPLATE.ctaLabel, ctx);
  const signature = DEFAULT_CONGRATULATION_TEMPLATE.signature;
  const ctaUrl = input.ctaUrl?.trim() || null;

  const subject = `Trovio – ${title}`;
  const textParts = [
    `${badge} — ${heroHeading}`,
    title,
    "",
    greeting,
    "",
    stripMarkdownForText(body),
  ];
  if (input.highlightLabel && input.highlightValue) {
    textParts.push("", `${input.highlightLabel}: ${input.highlightValue}`);
  }
  textParts.push("", `${medallionTitle} — ${medallionSubtitle}`, closingText);
  if (ctaUrl) {
    textParts.push("", `${ctaLabel}: ${ctaUrl}`);
  }
  textParts.push("", "Trân trọng,", signature);

  const highlightHtml =
    input.highlightLabel && input.highlightValue
      ? `<table role="presentation" width="90%" cellspacing="0" cellpadding="0" align="center" style="margin:16px auto 18px;border:1px solid #DFC48C;background-color:#FFFDF8;border-radius:14px;">
           <tr>
             <td align="center" style="padding:11px 16px;">
               <div style="font-size:11px;font-weight:700;letter-spacing:0.12em;text-transform:uppercase;color:${PALETTE.goldDeep};">
                 &#10022; ${escapeHtml(input.highlightLabel.trim())} &#10022;
               </div>
               <div style="margin-top:4px;font-size:20px;line-height:1.3;font-weight:800;color:${PALETTE.accentColor};">
                 ${escapeHtml(input.highlightValue.trim())}
               </div>
             </td>
           </tr>
         </table>`
      : "";

  const ctaHtml = ctaUrl
    ? `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin-top:16px;">
         <tr>
           <td align="center">
             <a href="${escapeHtml(ctaUrl)}" style="display:inline-block;padding:11px 26px;border-radius:999px;background-color:${PALETTE.goldPrimary};background-image:${PALETTE.ribbonGradient};border:1px solid ${PALETTE.goldPrimary};color:${PALETTE.ribbonText};text-decoration:none;font-size:13.5px;font-weight:800;letter-spacing:0.04em;box-shadow:0 6px 16px rgba(15,23,42,0.16);">
               &#10022;&nbsp; ${escapeHtml(ctaLabel)} &nbsp;&rarr;
             </a>
           </td>
         </tr>
       </table>`
    : "";

  const recipientMailLine = ctx.email
    ? `<div style="margin-top:4px;font-size:11.5px;color:#9FB2D9;">Thư điện tử gửi tới: <strong style="color:${PALETTE.goldLight};">${escapeHtml(ctx.email)}</strong> &middot; ${escapeHtml(today)}</div>`
    : `<div style="margin-top:4px;font-size:11.5px;color:#9FB2D9;">Phát hành ngày ${escapeHtml(today)}</div>`;

  const html = `<!doctype html>
<html lang="vi">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width,initial-scale=1" />
    <title>${escapeHtml(subject)}</title>
    <link rel="preconnect" href="https://fonts.googleapis.com" />
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
    <link href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,600;0,700;1,600;1,700&family=Great+Vibes&display=swap" rel="stylesheet" />
  </head>
  <body style="margin:0;padding:26px 10px 34px;background-color:${PALETTE.skyBg};background-image:${PALETTE.skyBackdrop};font-family:${BODY_FONT_STACK};-webkit-font-smoothing:antialiased;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" align="center" style="max-width:610px;margin:0 auto;background-color:${PALETTE.envelopeWall};border-radius:28px;overflow:hidden;border:2px solid ${PALETTE.goldPrimary};box-shadow:0 26px 64px rgba(3,7,22,0.68),0 0 36px rgba(230,193,122,0.18);font-family:${BODY_FONT_STACK};">
      <tr>
        <td style="height:5px;background-color:${PALETTE.goldPrimary};background-image:${PALETTE.ribbonGradient};font-size:0;line-height:0;">&nbsp;</td>
      </tr>

      <!-- Vương miện & Chữ nghệ thuật phát sáng -->
      <tr>
        <td align="center" style="padding:24px 20px 22px;background-color:${PALETTE.envelopeDark};background-image:${PALETTE.crestBg};border-bottom:1px solid rgba(230,193,122,0.32);">
          <div style="font-size:12px;letter-spacing:0.28em;color:${PALETTE.goldPrimary};">
            &#10048; &middot; &#10022; &middot; <span style="font-size:22px;vertical-align:-2px;color:${PALETTE.goldLight};text-shadow:0 0 14px rgba(255,241,204,0.65);">&#9819;</span> &middot; &#10022; &middot; &#10048;
          </div>

          <div style="margin-top:8px;font-size:16px;font-weight:700;letter-spacing:0.06em;color:${PALETTE.goldLight};">
            ${escapeHtml(badge)}
          </div>

          <div style="margin:6px 0 4px;font-family:${SCRIPT_FONT_STACK};font-size:48px;line-height:1.18;font-weight:400;color:${PALETTE.goldLight};text-shadow:0 2px 16px rgba(246,196,105,0.58),0 0 30px rgba(255,241,204,0.28);">
            <span style="font-size:20px;vertical-align:middle;color:${PALETTE.goldPrimary};">&#10022;</span>
            &nbsp;${escapeHtml(heroHeading)}&nbsp;<span style="font-size:30px;vertical-align:middle;color:${PALETTE.goldPrimary};">&#9825;</span>
            <span style="font-size:20px;vertical-align:middle;color:${PALETTE.goldPrimary};">&#10022;</span>
          </div>

          <!-- Dải ruy-băng vàng kim -->
          <table role="presentation" cellspacing="0" cellpadding="0" align="center" style="margin:12px auto 0;max-width:94%;">
            <tr>
              <td align="center" style="padding:9px 24px;border-radius:999px;background-color:${PALETTE.goldPrimary};background-image:${PALETTE.ribbonGradient};border:1.5px solid ${PALETTE.goldLight};box-shadow:0 8px 20px rgba(5,10,28,0.45);">
                <span style="font-size:15px;line-height:1.4;font-weight:800;letter-spacing:0.02em;color:${PALETTE.ribbonText};">
                  &#9829;&nbsp;&nbsp;${escapeHtml(title)}&nbsp;&nbsp;&#9829;
                </span>
              </td>
            </tr>
          </table>
        </td>
      </tr>

      <!-- Trang giấy thư ngà -->
      <tr>
        <td style="padding:18px 16px 0;background-color:${PALETTE.envelopeWall};">
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#FAF5EB;background-image:linear-gradient(180deg,#FCF9F2 0%,#F6EFE2 60%,#EFE5D4 100%);border:2px solid ${PALETTE.goldPrimary};border-bottom:0;border-radius:20px 20px 0 0;box-shadow:0 -4px 24px rgba(5,10,28,0.28);">
            <tr>
              <td style="padding:10px 10px 0;">
                <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border:1px solid rgba(198,154,75,0.48);border-bottom:0;border-radius:14px 14px 0 0;">
                  <tr>
                    <td style="padding:22px 24px 20px;">
                      <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin-bottom:8px;">
                        <tr>
                          <td align="left" style="font-size:13px;color:${PALETTE.goldDeep};letter-spacing:0.12em;">&#9556;&#9552; &#10022;</td>
                          <td align="right" style="font-size:13px;color:${PALETTE.goldDeep};letter-spacing:0.12em;">&#10022; &#9552;&#9559;</td>
                        </tr>
                      </table>

                      <div style="margin:0 0 14px;font-size:19px;line-height:1.45;font-weight:800;color:${PALETTE.inkColor};text-align:left;">
                        ${escapeHtml(greeting)}
                      </div>

                      ${formatRichBodyHtml(body)}

                      ${highlightHtml}

                      <!-- Huy chương sao trung tâm -->
                      <table role="presentation" cellspacing="0" cellpadding="0" align="center" style="margin:20px auto 16px;max-width:94%;">
                        <tr>
                          <td valign="middle" style="padding-right:8px;font-size:18px;color:${PALETTE.goldDeep};">&#10087;</td>
                          <td align="center" style="padding:12px 30px 14px;border-radius:999px;background-color:${PALETTE.medallionFallback};background-image:${PALETTE.medallionGradient};border:2px solid ${PALETTE.goldPrimary};box-shadow:0 10px 24px rgba(16,28,68,0.26);">
                            <div style="font-family:${SCRIPT_FONT_STACK};font-size:34px;line-height:1.12;color:${PALETTE.goldLight};text-shadow:0 2px 10px rgba(246,196,105,0.45);">
                              &#10022; ${escapeHtml(medallionTitle)} &#10022;
                            </div>
                            <div style="margin-top:3px;font-size:14.5px;line-height:1.4;font-weight:700;color:#ffffff;letter-spacing:0.01em;">
                              ${escapeHtml(medallionSubtitle)}
                            </div>
                          </td>
                          <td valign="middle" style="padding-left:8px;font-size:18px;color:${PALETTE.goldDeep};">&#10087;</td>
                        </tr>
                      </table>

                      <div style="margin-top:8px;font-size:16px;line-height:1.6;font-weight:700;color:${PALETTE.inkColor};text-align:center;">
                        ${escapeHtml(closingText)}
                      </div>

                      ${ctaHtml}

                      <div style="margin-top:14px;text-align:center;font-size:12px;letter-spacing:0.24em;color:${PALETTE.goldDeep};">
                        &middot; &#9670; &#10022; &#9670; &middot;
                      </div>
                    </td>
                  </tr>
                </table>
              </td>
            </tr>
          </table>
        </td>
      </tr>

      <!-- Nắp gập phong bì chữ V & Ấn sáp trái tim phát sáng -->
      <tr>
        <td align="center" style="padding:10px 16px 22px;background-color:${PALETTE.envelopeDark};background-image:linear-gradient(19deg,${PALETTE.envelopeDark} 0%,${PALETTE.envelopeFlapLight} 48%,${PALETTE.goldPrimary} 48.7%,${PALETTE.goldLight} 49.6%,transparent 50.4%),linear-gradient(-19deg,${PALETTE.envelopeDark} 0%,${PALETTE.envelopeFlapLight} 48%,${PALETTE.goldPrimary} 48.7%,${PALETTE.goldLight} 49.6%,transparent 50.4%),linear-gradient(180deg,#EFE5D4 0%,#EFE5D4 58%,${PALETTE.envelopeDark} 58.5%);">
          <table role="presentation" cellspacing="0" cellpadding="0" align="center" style="margin:12px auto 0;">
            <tr>
              <td valign="middle" align="right" style="padding-right:6px;font-size:15px;color:${PALETTE.goldPrimary};">
                &#10022; &#9552;&#9552;
              </td>
              <td align="center" valign="middle">
                <div style="width:68px;height:68px;line-height:68px;border-radius:999px;background-color:${PALETTE.envelopeWall};background-image:${PALETTE.sealGradient};border:3px solid ${PALETTE.goldPrimary};box-shadow:0 0 0 4px rgba(230,193,122,0.22),0 10px 24px rgba(4,8,24,0.65);text-align:center;">
                  <span style="font-size:30px;line-height:68px;color:${PALETTE.sealHeartColor};text-shadow:0 0 14px rgba(255,214,231,0.88);">&#9825;</span>
                </div>
              </td>
              <td valign="middle" align="left" style="padding-left:6px;font-size:15px;color:${PALETTE.goldPrimary};">
                &#9552;&#9552; &#10022;
              </td>
            </tr>
          </table>

          <div style="margin-top:6px;font-size:14px;color:${PALETTE.goldPrimary};letter-spacing:0.18em;">
            &#9586; &#9670; &#9585;
          </div>
          <div style="margin-top:8px;font-size:13.5px;font-weight:700;color:${PALETTE.goldLight};letter-spacing:0.02em;">
            &#10022; ${escapeHtml(signature)} &#10022;
          </div>
          ${recipientMailLine}
        </td>
      </tr>

      <tr>
        <td style="height:4px;background-color:${PALETTE.goldPrimary};background-image:${PALETTE.ribbonGradient};font-size:0;line-height:0;">&nbsp;</td>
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
    badgeText: "Thông Báo Từ Hệ Thống",
    heroHeading: "Thông Báo Mới!",
  });
}
