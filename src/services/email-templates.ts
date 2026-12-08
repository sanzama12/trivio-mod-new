/**
 * HTML & Plain-text Email Templates — Bộ mẫu Email phong cách Poster ALTAVAL Swiss-Alpine của Trovio:
 * Đồng bộ tuyệt đối với giao diện Web (#28A0FA Xanh trời · #FFFFFF Trắng tuyết cắt chéo · #FFF000 Vàng · #041E42 Xanh đêm,
 * viền 2px–2.5px #041E42 & đổ bóng khối 4px–6px sắc nét), kết hợp màu nhấn ấn tượng theo từng ngữ cảnh thư:
 * 1) `donation`     — Thư cảm ơn ủng hộ (Poster Xanh trời #28A0FA cắt chéo Trắng #FFFFFF & Vàng năng lượng #FFF000)
 * 2) `birthday`     — Thiệp mừng sinh nhật (Poster Vàng rực rỡ #FFF000 cắt chéo Trắng & Đỏ Hồng lễ hội #FF3B6B)
 * 3) `announcement` — Thông báo tuyển sinh (Poster Xanh đêm #041E42 cắt chéo Xanh trời #28A0FA & Vàng #FFF000)
 * 4) `security`     — Mã OTP xác thực / khôi phục mật khẩu (Poster Bảo mật Xanh đêm #041E42 & Két mã Vàng #FFF000)
 * Mọi dữ liệu động từ người dùng đều được escape HTML nghiêm ngặt trước khi render.
 */

export type ReadyEmailTemplateKey = "donation" | "birthday" | "announcement";

export interface CongratulationEmailInput {
  template?: ReadyEmailTemplateKey;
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
  omitDefaultHighlight?: boolean;
}

export interface AnnouncementEmailInput {
  recipientName?: string | null;
  recipientEmail?: string | null;
  title: string;
  body: string;
  ctaUrl?: string | null;
}

export interface SecurityEmailInput {
  recipientEmail?: string | null;
  badge: string;
  title: string;
  intro: string;
  code?: string | null;
  actionUrl?: string | null;
  actionLabel?: string | null;
  validityNote: string;
  securityNote?: string;
}

interface AltavalEmailPalette {
  canvasBg: string;
  cardBorder: string;
  cardShadowColor: string;
  topStripeGradient: string;
  topStripeFallback: string;
  heroBgFallback: string;
  heroDiagonalGradient: string;
  brandBoxBg: string;
  brandBoxText: string;
  brandNameColor: string;
  brandSubColor: string;
  badgeBg: string;
  badgeText: string;
  eyebrowBg: string;
  eyebrowText: string;
  heroTitleColor: string;
  bodyColor: string;
  accentColor: string;
  inlineChipBg: string;
  inlineChipBorder: string;
  inlineChipText: string;
  listBoxBg: string;
  listBoxBorder: string;
  bulletBg: string;
  bulletText: string;
  highlightBg: string;
  highlightAccentBar: string;
  highlightLabelColor: string;
  highlightValueColor: string;
  noteBg: string;
  noteTitleColor: string;
  ctaBg: string;
  ctaText: string;
  ctaShadowColor: string;
  footerBg: string;
  dividerLine: string;
}

export interface ReadyEmailTemplateConfig {
  key: ReadyEmailTemplateKey;
  name: string;
  shortDesc: string;
  badge: string;
  heroHeading: string;
  title: string;
  greeting: string;
  body: string;
  defaultHighlightLabel: string | null;
  defaultHighlightValue: string | null;
  medallionTitle: string;
  medallionSubtitle: string;
  closingText: string;
  ctaLabel: string;
  defaultHref: string;
  signature: string;
}

export const READY_EMAIL_TEMPLATES: Record<ReadyEmailTemplateKey, ReadyEmailTemplateConfig> = {
  donation: {
    key: "donation",
    name: "Thư cảm ơn ủng hộ",
    shortDesc: "Poster Xanh trời #28A0FA & Vàng #FFF000 — xác nhận đóng góp và tri ân người ủng hộ",
    badge: "Thư cảm ơn ủng hộ",
    heroHeading: "Cảm ơn bạn đã đồng hành",
    title: "Xác nhận và cảm ơn bạn đã ủng hộ Trovio",
    greeting: "Xin chào {ten},",
    body:
      "Đội ngũ Trovio chân thành cảm ơn bạn đã [[ủng hộ kinh phí]] giúp duy trì và phát triển cổng tra cứu tuyển sinh.\n\nKhoản đóng góp của bạn được sử dụng trực tiếp cho các hạng mục thiết thực:\n- Duy trì máy chủ và cơ sở dữ liệu hoạt động ổn định, tra cứu nhanh.\n- Cập nhật chính xác điểm chuẩn, học phí và thông tin hơn 600 trường Đại học, Cao đẳng.\n- Phát triển miễn phí các công cụ trắc nghiệm hướng nghiệp và so sánh trường, ngành cho học sinh.",
    defaultHighlightLabel: null,
    defaultHighlightValue: null,
    medallionTitle: "Trân trọng từng sự sẻ chia",
    medallionSubtitle: "Mọi đóng góp đều giúp học sinh Việt Nam tiếp cận dữ liệu tuyển sinh minh bạch và miễn phí.",
    closingText: "Kính chúc bạn luôn nhiều sức khỏe, niềm vui và thuận lợi trong công việc.",
    ctaLabel: "Xem trang ghi nhận ủng hộ",
    defaultHref: "/ung-ho",
    signature: "Đội ngũ Trovio",
  },
  birthday: {
    key: "birthday",
    name: "Thiệp mừng sinh nhật",
    shortDesc: "Poster Vàng rực rỡ #FFF000 & Hồng lễ hội #FF3B6B — chúc mừng tuổi mới ấn tượng",
    badge: "Thiệp mừng sinh nhật",
    heroHeading: "Chúc mừng sinh nhật",
    title: "Chúc bạn tuổi mới nhiều niềm vui và vững bước tương lai",
    greeting: "Chúc mừng sinh nhật {ten},",
    body:
      "Nhân ngày đặc biệt hôm nay, đội ngũ Trovio xin gửi tới bạn lời chúc [[sinh nhật ấm áp]] và tốt đẹp nhất.\n\nChúc bạn bước sang tuổi mới:\n- Luôn dồi dào sức khỏe, giữ tinh thần lạc quan và nguồn năng lượng tích cực mỗi ngày.\n- Tự tin theo đuổi mục tiêu học tập, chọn đúng ngành nghề yêu thích và ngôi trường phù hợp.\n- Đạt được nhiều cột mốc đáng tự hào trên hành trình phía trước.",
    defaultHighlightLabel: "Lời chúc tuổi mới từ Trovio",
    defaultHighlightValue: "Tuổi mới tỏa sáng · Tự tin chạm tới ước mơ",
    medallionTitle: "Tuổi mới rạng rỡ & bình an",
    medallionSubtitle: "Trovio luôn sẵn sàng đồng hành cùng bạn trên chặng đường định hướng tương lai.",
    closingText: "Chúc bạn có một ngày sinh nhật thật trọn vẹn bên gia đình và những người thân yêu.",
    ctaLabel: "Khám phá trắc nghiệm định hướng",
    defaultHref: "/trac-nghiem",
    signature: "Đội ngũ Trovio",
  },
  announcement: {
    key: "announcement",
    name: "Thông báo tuyển sinh",
    shortDesc: "Poster Xanh đêm #041E42 & Xanh trời #28A0FA — thông báo điểm chuẩn & tính năng mới",
    badge: "Thông báo từ Trovio",
    heroHeading: "Cập nhật mới trên hệ thống",
    title: "Thông báo cập nhật dữ liệu tuyển sinh mới nhất",
    greeting: "Xin chào {ten},",
    body:
      "Trovio vừa hoàn tất đợt [[cập nhật dữ liệu tuyển sinh]] mới trên hệ thống để hỗ trợ bạn tra cứu và đối chiếu trường, ngành thuận tiện hơn.\n\nNội dung cập nhật chính:\n- Bổ sung và chuẩn hóa danh sách trường Đại học, Cao đẳng trên toàn quốc.\n- Cập nhật điểm chuẩn, tổ hợp xét tuyển và mức học phí tham khảo theo từng ngành.\n- Cải thiện tốc độ tìm kiếm, lọc khu vực và so sánh trường, ngành trực tuyến.",
    defaultHighlightLabel: "Dữ liệu tra cứu hiện có",
    defaultHighlightValue: "600+ trường Đại học & Cao đẳng toàn quốc",
    medallionTitle: "Tra cứu chính xác & miễn phí",
    medallionSubtitle: "Bạn có thể đăng nhập bất cứ lúc nào để lưu lại các trường và ngành học đang quan tâm.",
    closingText: "Cảm ơn bạn đã tin tưởng sử dụng Trovio trong quá trình tìm hiểu thông tin tuyển sinh.",
    ctaLabel: "Tra cứu trường & ngành ngay",
    defaultHref: "/truong",
    signature: "Đội ngũ Trovio",
  },
};

export const DEFAULT_CONGRATULATION_TEMPLATE = READY_EMAIL_TEMPLATES.donation;

const PALETTES: Record<ReadyEmailTemplateKey, AltavalEmailPalette> = {
  // 1. ỦNG HỘ: Xanh trời chủ đạo #28A0FA cắt chéo Trắng tuyết #FFFFFF + Vàng năng lượng #FFF000
  donation: {
    canvasBg: "#EAF4FF",
    cardBorder: "#041E42",
    cardShadowColor: "#041E42",
    topStripeFallback: "#FFF000",
    topStripeGradient: "linear-gradient(90deg,#FFF000 0%,#FFF000 35%,#28A0FA 35%,#28A0FA 72%,#041E42 72%,#041E42 100%)",
    heroBgFallback: "#28A0FA",
    heroDiagonalGradient: "linear-gradient(122deg,#28A0FA 0%,#28A0FA 79.5%,#FFFFFF 79.8%,#FFFFFF 100%)",
    brandBoxBg: "#FFF000",
    brandBoxText: "#041E42",
    brandNameColor: "#FFFFFF",
    brandSubColor: "#E6F4FF",
    badgeBg: "#FFF000",
    badgeText: "#041E42",
    eyebrowBg: "#041E42",
    eyebrowText: "#FFF000",
    heroTitleColor: "#FFFFFF",
    bodyColor: "#1E3557",
    accentColor: "#041E42",
    inlineChipBg: "#FFF000",
    inlineChipBorder: "#041E42",
    inlineChipText: "#041E42",
    listBoxBg: "#F3F8FF",
    listBoxBorder: "#BFD9F8",
    bulletBg: "#FFF000",
    bulletText: "#041E42",
    highlightBg: "#FFFDF0",
    highlightAccentBar: "#FFF000",
    highlightLabelColor: "#1582E6",
    highlightValueColor: "#041E42",
    noteBg: "#E8F4FF",
    noteTitleColor: "#041E42",
    ctaBg: "#FFF000",
    ctaText: "#041E42",
    ctaShadowColor: "#041E42",
    footerBg: "#041E42",
    dividerLine: "#D5E6FA",
  },
  // 2. SINH NHẬT: Vàng rực rỡ #FFF000 cắt chéo Trắng tuyết #FFFFFF + Đỏ Hồng lễ hội ấn tượng #FF3B6B & Xanh trời #28A0FA
  birthday: {
    canvasBg: "#FFF9E6",
    cardBorder: "#041E42",
    cardShadowColor: "#041E42",
    topStripeFallback: "#FF3B6B",
    topStripeGradient: "linear-gradient(90deg,#FF3B6B 0%,#FF3B6B 34%,#FFF000 34%,#FFF000 70%,#28A0FA 70%,#28A0FA 100%)",
    heroBgFallback: "#FFF000",
    heroDiagonalGradient: "linear-gradient(122deg,#FFF000 0%,#FFF000 73%,#FFFFFF 73.3%,#FFFFFF 100%)",
    brandBoxBg: "#041E42",
    brandBoxText: "#FFF000",
    brandNameColor: "#041E42",
    brandSubColor: "#2C456B",
    badgeBg: "#FF3B6B",
    badgeText: "#FFFFFF",
    eyebrowBg: "#041E42",
    eyebrowText: "#FFF000",
    heroTitleColor: "#041E42",
    bodyColor: "#1E3557",
    accentColor: "#041E42",
    inlineChipBg: "#FFE4EC",
    inlineChipBorder: "#041E42",
    inlineChipText: "#9F1239",
    listBoxBg: "#FFFDF2",
    listBoxBorder: "#F5D97E",
    bulletBg: "#FF3B6B",
    bulletText: "#FFFFFF",
    highlightBg: "#FFF2F6",
    highlightAccentBar: "#FF3B6B",
    highlightLabelColor: "#C81E51",
    highlightValueColor: "#041E42",
    noteBg: "#F3F8FF",
    noteTitleColor: "#041E42",
    ctaBg: "#28A0FA",
    ctaText: "#FFFFFF",
    ctaShadowColor: "#041E42",
    footerBg: "#041E42",
    dividerLine: "#E6E0C8",
  },
  // 3. THÔNG BÁO & BẢO MẬT: Xanh đêm #041E42 cắt chéo Xanh trời #28A0FA + Vàng tiêu điểm #FFF000
  announcement: {
    canvasBg: "#EAF3FF",
    cardBorder: "#041E42",
    cardShadowColor: "#28A0FA",
    topStripeFallback: "#28A0FA",
    topStripeGradient: "linear-gradient(90deg,#28A0FA 0%,#28A0FA 45%,#FFF000 45%,#FFF000 78%,#041E42 78%,#041E42 100%)",
    heroBgFallback: "#041E42",
    heroDiagonalGradient: "linear-gradient(122deg,#041E42 0%,#041E42 73%,#28A0FA 73.3%,#28A0FA 100%)",
    brandBoxBg: "#28A0FA",
    brandBoxText: "#FFFFFF",
    brandNameColor: "#FFFFFF",
    brandSubColor: "#BFDDFC",
    badgeBg: "#FFF000",
    badgeText: "#041E42",
    eyebrowBg: "#28A0FA",
    eyebrowText: "#FFFFFF",
    heroTitleColor: "#FFFFFF",
    bodyColor: "#1E3557",
    accentColor: "#041E42",
    inlineChipBg: "#E8F4FF",
    inlineChipBorder: "#041E42",
    inlineChipText: "#041E42",
    listBoxBg: "#F3F8FF",
    listBoxBorder: "#BFD9F8",
    bulletBg: "#FFF000",
    bulletText: "#041E42",
    highlightBg: "#E8F4FF",
    highlightAccentBar: "#28A0FA",
    highlightLabelColor: "#1582E6",
    highlightValueColor: "#041E42",
    noteBg: "#FFFDF2",
    noteTitleColor: "#041E42",
    ctaBg: "#FFF000",
    ctaText: "#041E42",
    ctaShadowColor: "#041E42",
    footerBg: "#041E42",
    dividerLine: "#D5E6FA",
  },
};

const SANS_FONT_STACK =
  "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif";
const DISPLAY_FONT_STACK =
  "'Barlow Condensed', 'Arial Narrow', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Arial, sans-serif";

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function sanitizeHttpUrl(raw?: string | null): string | null {
  const trimmed = raw?.trim() ?? "";
  if (!trimmed) return null;
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return null;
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

function formatInlineSafeHtml(escapedLine: string, palette: AltavalEmailPalette): string {
  return escapedLine
    .replace(
      /\[\[([^\]]+)\]\]/g,
      `<span style="display:inline-block;padding:1px 8px;border-radius:6px;background-color:${palette.inlineChipBg};border:1.5px solid ${palette.inlineChipBorder};color:${palette.inlineChipText};font-weight:800;">$1</span>`,
    )
    .replace(/\*\*([^*]+)\*\*/g, `<strong style="color:${palette.accentColor};font-weight:800;">$1</strong>`)
    .replace(/\*([^*]+)\*/g, `<em style="color:#475B78;">$1</em>`);
}

function buildPosterDividerHtml(palette: AltavalEmailPalette): string {
  return `
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin:20px 0;">
      <tr>
        <td style="border-bottom:2px solid ${palette.dividerLine};font-size:0;line-height:0;">&nbsp;</td>
        <td width="54" align="center" valign="middle">
          <span style="display:inline-block;padding:2px 8px;border-radius:999px;border:1.5px solid #041E42;background-color:#FFF000;font-size:10px;line-height:1.2;font-weight:900;color:#041E42;">&#10022;</span>
        </td>
        <td style="border-bottom:2px solid ${palette.dividerLine};font-size:0;line-height:0;">&nbsp;</td>
      </tr>
    </table>`;
}

function formatRichBodyHtml(text: string, palette: AltavalEmailPalette): string {
  const lines = text.trim().split(/\r?\n/);
  const blocks: string[] = [];
  let listItems: string[] = [];
  let paragraphLines: string[] = [];

  const flushParagraph = () => {
    if (!paragraphLines.length) return;
    const joined = paragraphLines
      .map((line) => formatInlineSafeHtml(escapeHtml(line), palette))
      .join("<br/>");
    blocks.push(
      `<p style="margin:0 0 14px;font-size:15px;line-height:1.75;color:${palette.bodyColor};text-align:left;">${joined}</p>`,
    );
    paragraphLines = [];
  };

  const flushList = () => {
    if (!listItems.length) return;
    const itemsHtml = listItems
      .map(
        (item) =>
          `<tr>
            <td valign="top" width="28" style="padding:0 0 10px;">
              <span style="display:inline-block;width:18px;height:18px;line-height:18px;text-align:center;border-radius:999px;border:1.5px solid #041E42;background-color:${palette.bulletBg};color:${palette.bulletText};font-size:10px;font-weight:900;">&#10003;</span>
            </td>
            <td valign="top" style="padding:0 0 10px;font-size:14.5px;line-height:1.68;color:${palette.bodyColor};font-weight:600;text-align:left;">${formatInlineSafeHtml(escapeHtml(item), palette)}</td>
          </tr>`,
      )
      .join("");
    blocks.push(
      `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin:6px 0 16px;padding:14px 16px 6px;border-radius:16px;background-color:${palette.listBoxBg};border:2px solid #041E42;">${itemsHtml}</table>`,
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
      blocks.push(buildPosterDividerHtml(palette));
      continue;
    }
    if (line.startsWith("## ")) {
      flushParagraph();
      flushList();
      const headingText = formatInlineSafeHtml(escapeHtml(line.slice(3).trim()), palette);
      blocks.push(
        `<div style="margin:18px 0 8px;font-family:${DISPLAY_FONT_STACK};font-size:14px;line-height:1.4;font-weight:900;letter-spacing:0.06em;text-transform:uppercase;color:${palette.accentColor};">&#9656;&nbsp; ${headingText}</div>`,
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

function renderEmailShellHtml(params: {
  subject: string;
  palette: AltavalEmailPalette;
  badge: string;
  eyebrow: string;
  title: string;
  innerBodyHtml: string;
  footerMetaText: string;
}): string {
  const { subject, palette, badge, eyebrow, title, innerBodyHtml, footerMetaText } = params;

  return `<!doctype html>
<html lang="vi">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width,initial-scale=1" />
    <title>${escapeHtml(subject)}</title>
  </head>
  <body style="margin:0;padding:28px 12px 38px;background-color:${palette.canvasBg};font-family:${SANS_FONT_STACK};-webkit-font-smoothing:antialiased;color:${palette.bodyColor};">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" align="center" style="max-width:580px;margin:0 auto;background-color:#FFFFFF;border:2.5px solid ${palette.cardBorder};border-radius:24px;overflow:hidden;box-shadow:6px 6px 0 ${palette.cardShadowColor};font-family:${SANS_FONT_STACK};">
      <!-- Dải màu nhận diện Poster ALTAVAL phía trên -->
      <tr>
        <td style="height:6px;background-color:${palette.topStripeFallback};background-image:${palette.topStripeGradient};border-bottom:2px solid #041E42;font-size:0;line-height:0;">&nbsp;</td>
      </tr>

      <!-- HERO POSTER BANNER CẮT CHÉO SWISS-ALPINE -->
      <tr>
        <td style="padding:24px 28px 22px;background-color:${palette.heroBgFallback};background-image:${palette.heroDiagonalGradient};border-bottom:2.5px solid #041E42;">
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
            <tr>
              <td valign="middle" align="left">
                <table role="presentation" cellspacing="0" cellpadding="0">
                  <tr>
                    <td valign="middle" align="center" style="width:36px;height:36px;border-radius:10px;background-color:${palette.brandBoxBg};border:2px solid #041E42;box-shadow:2px 2px 0 #041E42;font-size:16px;line-height:32px;color:${palette.brandBoxText};font-weight:900;">
                      &#9733;
                    </td>
                    <td valign="middle" style="padding-left:11px;">
                      <div style="font-family:${DISPLAY_FONT_STACK};font-size:20px;line-height:1.05;font-weight:900;letter-spacing:0.03em;text-transform:uppercase;color:${palette.brandNameColor};">TROVIO</div>
                      <div style="margin-top:2px;font-size:10.5px;line-height:1.25;font-weight:700;letter-spacing:0.04em;text-transform:uppercase;color:${palette.brandSubColor};">Định hướng tương lai</div>
                    </td>
                  </tr>
                </table>
              </td>
              <td valign="middle" align="right">
                <span style="display:inline-block;padding:5px 12px;border-radius:999px;background-color:${palette.badgeBg};border:2px solid #041E42;box-shadow:2px 2px 0 #041E42;font-family:${DISPLAY_FONT_STACK};font-size:12px;line-height:1.25;font-weight:900;letter-spacing:0.05em;text-transform:uppercase;color:${palette.badgeText};">
                  ${escapeHtml(badge)}
                </span>
              </td>
            </tr>
          </table>

          <!-- Cụm tiêu đề chính phong cách Poster -->
          <div style="margin-top:20px;max-width:390px;">
            <span style="display:inline-block;padding:3px 10px;border-radius:6px;background-color:${palette.eyebrowBg};border:1.5px solid #041E42;font-family:${DISPLAY_FONT_STACK};font-size:11.5px;line-height:1.35;font-weight:900;letter-spacing:0.08em;text-transform:uppercase;color:${palette.eyebrowText};">
              &#10022;&nbsp; ${escapeHtml(eyebrow)}
            </span>
            <h1 style="margin:10px 0 0;font-family:${DISPLAY_FONT_STACK};font-size:26px;line-height:1.18;font-weight:900;letter-spacing:-0.01em;text-transform:uppercase;color:${palette.heroTitleColor};">
              ${escapeHtml(title)}
            </h1>
          </div>
        </td>
      </tr>

      <!-- Nội dung chính của bức thư -->
      <tr>
        <td style="padding:26px 28px 24px;background-color:#FFFFFF;">
          ${innerBodyHtml}
        </td>
      </tr>

      <!-- Chân thư đồng bộ Xanh Đêm #041E42 của Footer website -->
      <tr>
        <td style="padding:18px 28px 22px;background-color:${palette.footerBg};border-top:2.5px solid #041E42;color:#D8EAFF;">
          <div style="font-size:12px;line-height:1.6;color:#D8EAFF;">
            ${footerMetaText}
          </div>
          <div style="margin-top:5px;font-size:11.5px;line-height:1.5;color:#9CC8F7;font-weight:600;">
            <span style="color:#FFF000;">&#9733;</span> Trovio — Cổng dữ liệu tuyển sinh &amp; định hướng ngành học Việt Nam
          </div>
        </td>
      </tr>
    </table>
  </body>
</html>`;
}

export function buildCongratulationEmail(input: CongratulationEmailInput = {}): {
  subject: string;
  text: string;
  html: string;
} {
  const templateKey: ReadyEmailTemplateKey =
    input.template === "birthday"
      ? "birthday"
      : input.template === "announcement"
        ? "announcement"
        : "donation";
  const tpl = READY_EMAIL_TEMPLATES[templateKey];
  const palette = PALETTES[templateKey];

  const now = new Date();
  const today = new Intl.DateTimeFormat("vi-VN", { timeZone: "Asia/Ho_Chi_Minh" }).format(now);

  const ctx = {
    name: normalizeRecipientDisplayName(input.recipientName),
    email: input.recipientEmail?.trim() || "",
    today,
  };

  const badge = applyPlaceholders(input.badgeText?.trim() || tpl.badge, ctx);
  const heroHeading = applyPlaceholders(input.heroHeading?.trim() || tpl.heroHeading, ctx);
  const greeting = applyPlaceholders(tpl.greeting, ctx);
  const title = applyPlaceholders(input.title?.trim() || tpl.title, ctx);
  const body = applyPlaceholders(input.body?.trim() || tpl.body, ctx);
  const medallionTitle = tpl.medallionTitle;
  const medallionSubtitle = tpl.medallionSubtitle;
  const closingText = tpl.closingText;
  const ctaLabel = applyPlaceholders(input.ctaLabel?.trim() || tpl.ctaLabel, ctx);
  const signature = tpl.signature;
  const ctaUrl = sanitizeHttpUrl(input.ctaUrl);

  const hLabel = input.omitDefaultHighlight
    ? input.highlightLabel?.trim() || null
    : input.highlightLabel?.trim() || tpl.defaultHighlightLabel;
  const hValue = input.omitDefaultHighlight
    ? input.highlightValue?.trim() || null
    : input.highlightValue?.trim() || tpl.defaultHighlightValue;

  const subject = `Trovio – ${title}`;
  const textParts = [
    `${badge} — ${heroHeading}`,
    title,
    "",
    greeting,
    "",
    stripMarkdownForText(body),
  ];
  if (hLabel && hValue) {
    textParts.push("", `${hLabel}: ${hValue}`);
  }
  textParts.push("", `${medallionTitle} — ${medallionSubtitle}`, closingText);
  if (ctaUrl) {
    textParts.push("", `${ctaLabel}: ${ctaUrl}`);
  }
  textParts.push("", "Trân trọng,", signature);

  const highlightHtml =
    hLabel && hValue
      ? `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin:18px 0;background-color:${palette.highlightBg};border:2px solid #041E42;border-radius:16px;box-shadow:4px 4px 0 #041E42;overflow:hidden;">
           <tr>
             <td width="8" style="background-color:${palette.highlightAccentBar};border-right:2px solid #041E42;font-size:0;line-height:0;">&nbsp;</td>
             <td style="padding:14px 18px;">
               <div style="font-family:${DISPLAY_FONT_STACK};font-size:12px;line-height:1.35;font-weight:900;letter-spacing:0.08em;text-transform:uppercase;color:${palette.highlightLabelColor};">
                 &#10022;&nbsp; ${escapeHtml(hLabel)}
               </div>
               <div style="margin-top:4px;font-family:${DISPLAY_FONT_STACK};font-size:21px;line-height:1.3;font-weight:900;color:${palette.highlightValueColor};">
                 ${escapeHtml(hValue)}
               </div>
             </td>
           </tr>
         </table>`
      : "";

  const posterNoteHtml = `
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin:16px 0 14px;border-radius:14px;background-color:${palette.noteBg};border:2px solid #041E42;">
      <tr>
        <td style="padding:13px 16px;">
          <div style="font-size:14px;line-height:1.45;font-weight:800;color:${palette.noteTitleColor};">
            &#9733;&nbsp; ${escapeHtml(medallionTitle)}
          </div>
          <div style="margin-top:4px;font-size:13.5px;line-height:1.6;color:#354B6B;font-weight:500;">
            ${escapeHtml(medallionSubtitle)}
          </div>
        </td>
      </tr>
    </table>`;

  const ctaHtml = ctaUrl
    ? `<table role="presentation" cellspacing="0" cellpadding="0" style="margin:20px 0 8px;">
         <tr>
           <td align="left">
             <a href="${escapeHtml(ctaUrl)}" style="display:inline-block;padding:12px 24px;border-radius:12px;background-color:${palette.ctaBg};border:2px solid #041E42;box-shadow:3px 3px 0 ${palette.ctaShadowColor};color:${palette.ctaText};text-decoration:none;font-family:${DISPLAY_FONT_STACK};font-size:15px;line-height:1.3;font-weight:900;letter-spacing:0.05em;text-transform:uppercase;">
               ${escapeHtml(ctaLabel)} &nbsp;&rarr;
             </a>
           </td>
         </tr>
       </table>`
    : "";

  const innerBodyHtml = `
    <div style="margin:0 0 14px;font-size:16px;line-height:1.5;font-weight:800;color:#041E42;">
      ${escapeHtml(greeting)}
    </div>

    ${formatRichBodyHtml(body, palette)}

    ${highlightHtml}

    ${posterNoteHtml}

    <p style="margin:12px 0 0;font-size:14.5px;line-height:1.7;color:${palette.bodyColor};font-weight:500;">
      ${escapeHtml(closingText)}
    </p>

    ${ctaHtml}

    <div style="margin-top:22px;padding-top:14px;border-top:2px solid ${palette.dividerLine};font-size:14px;line-height:1.6;color:#354B6B;">
      Trân trọng,<br/>
      <strong style="color:#041E42;font-weight:800;">${escapeHtml(signature)}</strong>
    </div>`;

  const footerMetaText = ctx.email
    ? `Thư được gửi tới <strong style="color:#FFF000;font-weight:700;">${escapeHtml(ctx.email)}</strong> &middot; Ngày ${escapeHtml(today)}`
    : `Phát hành ngày ${escapeHtml(today)}`;

  const html = renderEmailShellHtml({
    subject,
    palette,
    badge,
    eyebrow: heroHeading,
    title,
    innerBodyHtml,
    footerMetaText,
  });

  return { subject, text: textParts.join("\n"), html };
}

export function buildBirthdayEmail(input: Omit<CongratulationEmailInput, "template"> = {}) {
  return buildCongratulationEmail({ ...input, template: "birthday" });
}

export function buildAdminAnnouncementEmail(input: AnnouncementEmailInput) {
  return buildCongratulationEmail({
    template: "announcement",
    recipientName: input.recipientName,
    recipientEmail: input.recipientEmail,
    title: input.title,
    body: input.body,
    ctaUrl: input.ctaUrl,
    ctaLabel: "Xem chi tiết trên Trovio",
    badgeText: "Thông báo từ Trovio",
    heroHeading: "Thông báo mới",
    omitDefaultHighlight: true,
  });
}

export function buildSecurityEmail(input: SecurityEmailInput): {
  html: string;
} {
  const palette = PALETTES.announcement;
  const now = new Date();
  const today = new Intl.DateTimeFormat("vi-VN", { timeZone: "Asia/Ho_Chi_Minh" }).format(now);
  const safeUrl = sanitizeHttpUrl(input.actionUrl);

  const codeBlockHtml = input.code
    ? `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin:20px 0;background-color:#F3F8FF;border:2.5px solid #041E42;border-radius:18px;box-shadow:4px 4px 0 #28A0FA;">
         <tr>
           <td align="center" style="padding:20px 22px;">
             <span style="display:inline-block;padding:3px 12px;border-radius:999px;background-color:#FFF000;border:1.5px solid #041E42;font-family:${DISPLAY_FONT_STACK};font-size:11.5px;font-weight:900;letter-spacing:0.1em;text-transform:uppercase;color:#041E42;">
               &#9733; Mã xác minh của bạn &#9733;
             </span>
             <div style="margin-top:10px;font-family:ui-monospace,SFMono-Regular,Menlo,Monaco,Consolas,monospace;font-size:32px;line-height:1.25;font-weight:900;letter-spacing:0.28em;color:#041E42;">
               ${escapeHtml(input.code)}
             </div>
             <div style="margin-top:8px;font-size:12.5px;font-weight:600;color:#354B6B;">
               ${escapeHtml(input.validityNote)}
             </div>
           </td>
         </tr>
       </table>`
    : `<p style="margin:12px 0;font-size:13.5px;line-height:1.65;color:#354B6B;font-weight:600;">${escapeHtml(input.validityNote)}</p>`;

  const actionHtml = safeUrl
    ? `<table role="presentation" cellspacing="0" cellpadding="0" style="margin:20px 0;">
         <tr>
           <td align="left">
             <a href="${escapeHtml(safeUrl)}" style="display:inline-block;padding:12px 24px;border-radius:12px;background-color:#FFF000;border:2px solid #041E42;box-shadow:3px 3px 0 #041E42;color:#041E42;text-decoration:none;font-family:${DISPLAY_FONT_STACK};font-size:15px;font-weight:900;letter-spacing:0.05em;text-transform:uppercase;">
               ${escapeHtml(input.actionLabel || "Tiếp tục xác nhận")} &nbsp;&rarr;
             </a>
           </td>
         </tr>
       </table>`
    : "";

  const securityNote =
    input.securityNote ??
    "Nếu bạn không thực hiện yêu cầu này, vui lòng bỏ qua email — tài khoản của bạn vẫn an toàn.";

  const innerBodyHtml = `
    <p style="margin:0 0 14px;font-size:15px;line-height:1.75;color:#1E3557;font-weight:500;">
      ${escapeHtml(input.intro)}
    </p>
    ${codeBlockHtml}
    ${actionHtml}
    <p style="margin:14px 0 0;font-size:13px;line-height:1.65;color:#475B78;">
      ${escapeHtml(securityNote)}
    </p>
    <div style="margin-top:22px;padding-top:14px;border-top:2px solid ${palette.dividerLine};font-size:14px;line-height:1.6;color:#354B6B;">
      Trân trọng,<br/>
      <strong style="color:#041E42;font-weight:800;">Đội ngũ Trovio</strong>
    </div>`;

  const footerMetaText = input.recipientEmail
    ? `Thư bảo mật gửi tới <strong style="color:#FFF000;font-weight:700;">${escapeHtml(input.recipientEmail)}</strong> &middot; Ngày ${escapeHtml(today)}`
    : `Phát hành ngày ${escapeHtml(today)}`;

  return {
    html: renderEmailShellHtml({
      subject: `Trovio – ${input.title}`,
      palette,
      badge: input.badge,
      eyebrow: "Bảo mật tài khoản",
      title: input.title,
      innerBodyHtml,
      footerMetaText,
    }),
  };
}
