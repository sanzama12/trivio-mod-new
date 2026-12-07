/**
 * HTML & Plain-text Email Templates — Bộ mẫu email tối giản, tinh tế & lấp lánh của Trovio:
 * 1) `donation`     — Thư cảm ơn ủng hộ (Ngọc trai sáng, điểm nhấn Lục bảo & Ánh sao Vàng Champagne)
 * 2) `birthday`     — Thiệp mừng sinh nhật (Trắng ngà ấm, điểm nhấn Hổ phách & Ánh sao Hồng Kim)
 * 3) `announcement` — Thông báo tuyển sinh (Trắng sứ thanh lịch, điểm nhấn Xanh rừng & Ánh sao Ngọc)
 * Kèm mẫu email mã xác thực / khôi phục bảo mật đồng bộ nhận diện.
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

interface SparkleMinimalPalette {
  canvasBg: string;
  cardBorder: string;
  shimmerBarFallback: string;
  shimmerBarGradient: string;
  headerWash: string;
  headerBorder: string;
  brandIconBg: string;
  brandIconBorder: string;
  brandIconColor: string;
  badgeBg: string;
  badgeBorder: string;
  badgeText: string;
  eyebrowColor: string;
  sparkleGold: string;
  headingColor: string;
  bodyColor: string;
  accentColor: string;
  inlineChipBg: string;
  inlineChipBorder: string;
  inlineChipText: string;
  highlightBg: string;
  highlightGradient: string;
  highlightBorder: string;
  highlightLabelColor: string;
  highlightValueColor: string;
  noteBg: string;
  noteBorder: string;
  ctaBg: string;
  ctaGradient: string;
  ctaBorder: string;
  ctaText: string;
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
    shortDesc: "Xác nhận khoản đóng góp và gửi lời cảm ơn rõ ràng, trang nhã tới người ủng hộ",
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
    shortDesc: "Gửi lời chúc sinh nhật ấm áp, rõ ràng và khích lệ tinh thần học tập",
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
    shortDesc: "Thông báo ngắn gọn, rõ ràng về cập nhật điểm chuẩn, trường học hoặc tính năng mới",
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

const PALETTES: Record<ReadyEmailTemplateKey, SparkleMinimalPalette> = {
  donation: {
    canvasBg: "#F4F8F6",
    cardBorder: "#DFECE6",
    shimmerBarFallback: "#0A3D82",
    shimmerBarGradient:
      "linear-gradient(90deg,#061B42 0%,#0E69C2 32%,#F3CF7A 64%,#3CA648 84%,#061B42 100%)",
    headerWash:
      "radial-gradient(circle at 88% 0%,rgba(243,207,122,0.22) 0%,transparent 48%),radial-gradient(circle at 12% 0%,rgba(29, 155, 240,0.12) 0%,transparent 44%),linear-gradient(180deg,#F9FCFA 0%,#FFFFFF 100%)",
    headerBorder: "#ECF3F0",
    brandIconBg: "#EFFAF1",
    brandIconBorder: "#CBEFD2",
    brandIconColor: "#0A3D82",
    badgeBg: "#FFFDF6",
    badgeBorder: "#EDE0B8",
    badgeText: "#8A5A12",
    eyebrowColor: "#1F6E32",
    sparkleGold: "#CFA045",
    headingColor: "#061B42",
    bodyColor: "#334155",
    accentColor: "#0A3D82",
    inlineChipBg: "#F2FBF4",
    inlineChipBorder: "#CBEFD2",
    inlineChipText: "#0C4A9E",
    highlightBg: "#F9FCFA",
    highlightGradient: "linear-gradient(135deg,#F7FBF9 0%,#FFFDF7 100%)",
    highlightBorder: "#DCEBE3",
    highlightLabelColor: "#8A5A12",
    highlightValueColor: "#061B42",
    noteBg: "#FAFDFB",
    noteBorder: "#E3EFE8",
    ctaBg: "#061B42",
    ctaGradient: "linear-gradient(135deg,#061B42 0%,#0F5456 60%,#196944 100%)",
    ctaBorder: "#061B42",
    ctaText: "#FFFFFF",
    dividerLine: "#E6EFEA",
  },
  birthday: {
    canvasBg: "#FAF6F3",
    cardBorder: "#EFE3DA",
    shimmerBarFallback: "#C26D3A",
    shimmerBarGradient:
      "linear-gradient(90deg,#9A3412 0%,#E07A3C 34%,#F7D78C 64%,#DB5A6B 86%,#9A3412 100%)",
    headerWash:
      "radial-gradient(circle at 88% 0%,rgba(247,215,140,0.28) 0%,transparent 50%),radial-gradient(circle at 14% 0%,rgba(244,114,182,0.10) 0%,transparent 42%),linear-gradient(180deg,#FFFBF8 0%,#FFFFFF 100%)",
    headerBorder: "#F5ECE5",
    brandIconBg: "#FFF7ED",
    brandIconBorder: "#FED7AA",
    brandIconColor: "#9A3412",
    badgeBg: "#FFFBEB",
    badgeBorder: "#F5DC9B",
    badgeText: "#92400E",
    eyebrowColor: "#B45309",
    sparkleGold: "#D49B38",
    headingColor: "#431407",
    bodyColor: "#3F3A36",
    accentColor: "#9A3412",
    inlineChipBg: "#FFF8F1",
    inlineChipBorder: "#FCD9B6",
    inlineChipText: "#9A3412",
    highlightBg: "#FFFDF9",
    highlightGradient: "linear-gradient(135deg,#FFFBF5 0%,#FFF6F7 100%)",
    highlightBorder: "#F2DFC8",
    highlightLabelColor: "#92400E",
    highlightValueColor: "#7C2D12",
    noteBg: "#FFFCF9",
    noteBorder: "#F3E6D8",
    ctaBg: "#9A3412",
    ctaGradient: "linear-gradient(135deg,#8C2D19 0%,#B45309 65%,#C26D2D 100%)",
    ctaBorder: "#8C2D19",
    ctaText: "#FFFFFF",
    dividerLine: "#F0E5DA",
  },
  announcement: {
    canvasBg: "#F4F7F9",
    cardBorder: "#E1EAEF",
    shimmerBarFallback: "#061B42",
    shimmerBarGradient:
      "linear-gradient(90deg,#061B42 0%,#146356 40%,#7AD96A 72%,#061B42 100%)",
    headerWash:
      "radial-gradient(circle at 86% 0%,rgba(122,217,106,0.16) 0%,transparent 46%),radial-gradient(circle at 15% 0%,rgba(20,99,86,0.09) 0%,transparent 42%),linear-gradient(180deg,#F8FBFD 0%,#FFFFFF 100%)",
    headerBorder: "#EBF1F4",
    brandIconBg: "#F0FAF3",
    brandIconBorder: "#CBEFD2",
    brandIconColor: "#061B42",
    badgeBg: "#F4FBF6",
    badgeBorder: "#CDEED5",
    badgeText: "#0A3D82",
    eyebrowColor: "#0A3D82",
    sparkleGold: "#C89B3C",
    headingColor: "#0F172A",
    bodyColor: "#334155",
    accentColor: "#061B42",
    inlineChipBg: "#F2FAF5",
    inlineChipBorder: "#CFEFD6",
    inlineChipText: "#061B42",
    highlightBg: "#F8FCFA",
    highlightGradient: "linear-gradient(135deg,#F6FBF9 0%,#F9FAFB 100%)",
    highlightBorder: "#DCE8E5",
    highlightLabelColor: "#0A3D82",
    highlightValueColor: "#061B42",
    noteBg: "#F9FCFB",
    noteBorder: "#E3ECEA",
    ctaBg: "#061B42",
    ctaGradient: "linear-gradient(135deg,#061B42 0%,#0A3D82 100%)",
    ctaBorder: "#061B42",
    ctaText: "#FFFFFF",
    dividerLine: "#E6EEF0",
  },
};

const SANS_FONT_STACK =
  "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif";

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

function formatInlineSafeHtml(escapedLine: string, palette: SparkleMinimalPalette): string {
  return escapedLine
    .replace(
      /\[\[([^\]]+)\]\]/g,
      `<span style="display:inline-block;padding:1px 8px;border-radius:6px;background-color:${palette.inlineChipBg};border:1px solid ${palette.inlineChipBorder};color:${palette.inlineChipText};font-weight:600;">$1</span>`,
    )
    .replace(/\*\*([^*]+)\*\*/g, `<strong style="color:${palette.accentColor};font-weight:700;">$1</strong>`)
    .replace(/\*([^*]+)\*/g, `<em style="color:#475569;">$1</em>`);
}

function buildSparkleDividerHtml(palette: SparkleMinimalPalette): string {
  return `
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin:18px 0;">
      <tr>
        <td style="border-bottom:1px solid ${palette.dividerLine};font-size:0;line-height:0;">&nbsp;</td>
        <td width="44" align="center" valign="middle" style="font-size:12px;line-height:1;color:${palette.sparkleGold};">
          &#10023; &#10022; &#10023;
        </td>
        <td style="border-bottom:1px solid ${palette.dividerLine};font-size:0;line-height:0;">&nbsp;</td>
      </tr>
    </table>`;
}

function formatRichBodyHtml(text: string, palette: SparkleMinimalPalette): string {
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
      `<p style="margin:0 0 14px;font-size:15px;line-height:1.76;color:${palette.bodyColor};text-align:left;">${joined}</p>`,
    );
    paragraphLines = [];
  };

  const flushList = () => {
    if (!listItems.length) return;
    const itemsHtml = listItems
      .map(
        (item) =>
          `<tr>
            <td valign="top" width="22" style="padding:0 0 9px;font-size:12.5px;line-height:1.72;color:${palette.sparkleGold};font-weight:700;">&#10022;</td>
            <td valign="top" style="padding:0 0 9px;font-size:14.5px;line-height:1.72;color:${palette.bodyColor};text-align:left;">${formatInlineSafeHtml(escapeHtml(item), palette)}</td>
          </tr>`,
      )
      .join("");
    blocks.push(
      `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin:4px 0 14px;padding:12px 16px 4px;border-radius:12px;background-color:${palette.noteBg};border:1px solid ${palette.noteBorder};">${itemsHtml}</table>`,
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
      blocks.push(buildSparkleDividerHtml(palette));
      continue;
    }
    if (line.startsWith("## ")) {
      flushParagraph();
      flushList();
      const headingText = formatInlineSafeHtml(escapeHtml(line.slice(3).trim()), palette);
      blocks.push(
        `<div style="margin:18px 0 8px;font-size:12.5px;line-height:1.45;font-weight:700;letter-spacing:0.06em;text-transform:uppercase;color:${palette.accentColor};">&#10022;&nbsp; ${headingText}</div>`,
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
  palette: SparkleMinimalPalette;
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
  <body style="margin:0;padding:28px 12px 36px;background-color:${palette.canvasBg};font-family:${SANS_FONT_STACK};-webkit-font-smoothing:antialiased;color:${palette.bodyColor};">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" align="center" style="max-width:560px;margin:0 auto;background-color:#FFFFFF;border:1px solid ${palette.cardBorder};border-radius:20px;overflow:hidden;box-shadow:0 12px 34px rgba(15,38,39,0.06);font-family:${SANS_FONT_STACK};">
      <!-- Dải ánh sáng lấp lánh mảnh phía trên -->
      <tr>
        <td style="height:4px;background-color:${palette.shimmerBarFallback};background-image:${palette.shimmerBarGradient};font-size:0;line-height:0;">&nbsp;</td>
      </tr>

      <!-- Thanh nhận diện thương hiệu & Nhãn thư -->
      <tr>
        <td style="padding:22px 28px 18px;background-color:#FFFFFF;background-image:${palette.headerWash};border-bottom:1px solid ${palette.headerBorder};">
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
            <tr>
              <td valign="middle" align="left">
                <table role="presentation" cellspacing="0" cellpadding="0">
                  <tr>
                    <td valign="middle" align="center" style="width:30px;height:30px;border-radius:9px;background-color:${palette.brandIconBg};border:1px solid ${palette.brandIconBorder};font-size:14px;line-height:30px;color:${palette.brandIconColor};font-weight:700;">
                      &#10022;
                    </td>
                    <td valign="middle" style="padding-left:10px;">
                      <div style="font-size:16px;line-height:1.2;font-weight:800;letter-spacing:-0.01em;color:#061B42;">Trovio</div>
                      <div style="margin-top:1px;font-size:11px;line-height:1.3;color:#64748B;">Định hướng Đại học &amp; Cao đẳng</div>
                    </td>
                  </tr>
                </table>
              </td>
              <td valign="middle" align="right">
                <span style="display:inline-block;padding:4px 11px;border-radius:999px;background-color:${palette.badgeBg};border:1px solid ${palette.badgeBorder};font-size:11.5px;line-height:1.35;font-weight:700;color:${palette.badgeText};">
                  &#10022;&nbsp; ${escapeHtml(badge)}
                </span>
              </td>
            </tr>
          </table>

          <!-- Cụm tiêu đề chính thoáng, rõ ràng -->
          <div style="margin-top:20px;">
            <div style="font-size:11.5px;line-height:1.4;font-weight:700;letter-spacing:0.08em;text-transform:uppercase;color:${palette.eyebrowColor};">
              <span style="color:${palette.sparkleGold};">&#10023;</span>&nbsp; ${escapeHtml(eyebrow)} &nbsp;<span style="color:${palette.sparkleGold};">&#10023;</span>
            </div>
            <h1 style="margin:7px 0 0;font-size:22px;line-height:1.36;font-weight:800;letter-spacing:-0.015em;color:${palette.headingColor};">
              ${escapeHtml(title)}
            </h1>
          </div>
        </td>
      </tr>

      <!-- Nội dung chính của bức thư -->
      <tr>
        <td style="padding:24px 28px 22px;background-color:#FFFFFF;">
          ${innerBodyHtml}
        </td>
      </tr>

      <!-- Chân thư tối giản, minh bạch -->
      <tr>
        <td style="padding:16px 28px 20px;background-color:#FAFCFB;border-top:1px solid ${palette.headerBorder};">
          <div style="font-size:12px;line-height:1.6;color:#64748B;">
            ${footerMetaText}
          </div>
          <div style="margin-top:4px;font-size:11.5px;line-height:1.5;color:#94A3B8;">
            <span style="color:${palette.sparkleGold};">&#10022;</span> Trovio — Cổng dữ liệu tuyển sinh &amp; định hướng ngành học Việt Nam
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
      ? `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin:18px 0;background-color:${palette.highlightBg};background-image:${palette.highlightGradient};border:1px solid ${palette.highlightBorder};border-radius:14px;">
           <tr>
             <td style="padding:14px 18px;">
               <div style="font-size:11px;line-height:1.4;font-weight:700;letter-spacing:0.08em;text-transform:uppercase;color:${palette.highlightLabelColor};">
                 <span style="color:${palette.sparkleGold};">&#10022;</span>&nbsp; ${escapeHtml(hLabel)}
               </div>
               <div style="margin-top:4px;font-size:18px;line-height:1.4;font-weight:800;color:${palette.highlightValueColor};">
                 ${escapeHtml(hValue)}
               </div>
             </td>
           </tr>
         </table>`
      : "";

  const sparkleNoteHtml = `
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin:16px 0 14px;border-radius:12px;background-color:${palette.noteBg};border:1px dashed ${palette.cardBorder};">
      <tr>
        <td style="padding:12px 16px;">
          <div style="font-size:13.5px;line-height:1.45;font-weight:700;color:${palette.accentColor};">
            <span style="color:${palette.sparkleGold};">&#10022;</span>&nbsp; ${escapeHtml(medallionTitle)}
          </div>
          <div style="margin-top:3px;font-size:13.5px;line-height:1.6;color:#475569;">
            ${escapeHtml(medallionSubtitle)}
          </div>
        </td>
      </tr>
    </table>`;

  const ctaHtml = ctaUrl
    ? `<table role="presentation" cellspacing="0" cellpadding="0" style="margin:18px 0 6px;">
         <tr>
           <td align="left">
             <a href="${escapeHtml(ctaUrl)}" style="display:inline-block;padding:11px 22px;border-radius:11px;background-color:${palette.ctaBg};background-image:${palette.ctaGradient};border:1px solid ${palette.ctaBorder};color:${palette.ctaText};text-decoration:none;font-size:13.5px;line-height:1.4;font-weight:700;">
               <span style="color:#FBE3A4;">&#10022;</span>&nbsp; ${escapeHtml(ctaLabel)} &nbsp;&rarr;
             </a>
           </td>
         </tr>
       </table>`
    : "";

  const innerBodyHtml = `
    <div style="margin:0 0 14px;font-size:15.5px;line-height:1.5;font-weight:700;color:#0F172A;">
      ${escapeHtml(greeting)}
    </div>

    ${formatRichBodyHtml(body, palette)}

    ${highlightHtml}

    ${sparkleNoteHtml}

    <p style="margin:12px 0 0;font-size:14.5px;line-height:1.7;color:${palette.bodyColor};">
      ${escapeHtml(closingText)}
    </p>

    ${ctaHtml}

    <div style="margin-top:20px;padding-top:14px;border-top:1px solid ${palette.dividerLine};font-size:14px;line-height:1.6;color:#475569;">
      Trân trọng,<br/>
      <strong style="color:${palette.headingColor};font-weight:700;">${escapeHtml(signature)}</strong>
    </div>`;

  const footerMetaText = ctx.email
    ? `Thư được gửi tới <strong style="color:#334155;font-weight:600;">${escapeHtml(ctx.email)}</strong> &middot; Ngày ${escapeHtml(today)}`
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
    ? `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin:18px 0;background-color:#F8FCFA;border:1px solid #CBEFD2;border-radius:14px;">
         <tr>
           <td align="center" style="padding:18px 20px;">
             <div style="font-size:11px;font-weight:700;letter-spacing:0.1em;text-transform:uppercase;color:#0A3D82;">
               &#10022; Mã xác minh của bạn &#10022;
             </div>
             <div style="margin-top:6px;font-family:ui-monospace,SFMono-Regular,Menlo,Monaco,Consolas,monospace;font-size:28px;line-height:1.25;font-weight:800;letter-spacing:0.26em;color:#061B42;">
               ${escapeHtml(input.code)}
             </div>
             <div style="margin-top:6px;font-size:12.5px;color:#64748B;">
               ${escapeHtml(input.validityNote)}
             </div>
           </td>
         </tr>
       </table>`
    : `<p style="margin:12px 0;font-size:13.5px;line-height:1.65;color:#475569;">${escapeHtml(input.validityNote)}</p>`;

  const actionHtml = safeUrl
    ? `<table role="presentation" cellspacing="0" cellpadding="0" style="margin:18px 0;">
         <tr>
           <td align="left">
             <a href="${escapeHtml(safeUrl)}" style="display:inline-block;padding:11px 22px;border-radius:11px;background-color:#061B42;color:#FFFFFF;text-decoration:none;font-size:13.5px;font-weight:700;">
               <span style="color:#FBE3A4;">&#10022;</span>&nbsp; ${escapeHtml(input.actionLabel || "Tiếp tục xác nhận")} &nbsp;&rarr;
             </a>
           </td>
         </tr>
       </table>`
    : "";

  const securityNote =
    input.securityNote ??
    "Nếu bạn không thực hiện yêu cầu này, vui lòng bỏ qua email — tài khoản của bạn vẫn an toàn.";

  const innerBodyHtml = `
    <p style="margin:0 0 14px;font-size:15px;line-height:1.75;color:#334155;">
      ${escapeHtml(input.intro)}
    </p>
    ${codeBlockHtml}
    ${actionHtml}
    <p style="margin:14px 0 0;font-size:13.5px;line-height:1.65;color:#64748B;">
      ${escapeHtml(securityNote)}
    </p>
    <div style="margin-top:20px;padding-top:14px;border-top:1px solid ${palette.dividerLine};font-size:14px;line-height:1.6;color:#475569;">
      Trân trọng,<br/>
      <strong style="color:#061B42;font-weight:700;">Đội ngũ Trovio</strong>
    </div>`;

  const footerMetaText = input.recipientEmail
    ? `Thư bảo mật gửi tới <strong style="color:#334155;font-weight:600;">${escapeHtml(input.recipientEmail)}</strong> &middot; Ngày ${escapeHtml(today)}`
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
