import type { Metadata } from "next";
import Link from "next/link";
import {
  LuArrowRight,
  LuArrowUpRight,
  LuBadgeCheck,
  LuChevronDown,
  LuCircleAlert,
  LuCircleHelp,
  LuClock3,
  LuMail,
  LuMapPin,
  LuNavigation,
  LuSparkles,
  PhHeadset,
} from "@/components/ui/icons";
import { Breadcrumb } from "@/components/ui/misc";
import { EnterpriseContactForm } from "@/components/contact/contact-form";
import { DonateLoadingBar } from "@/components/donate/donate-loading-bar";
import { siteContact } from "@/lib/site-contact";

/* ─── SEO Metadata ─── */
export const metadata: Metadata = {
  title: "Liên hệ — Trovio | Gửi câu hỏi, góp ý & hợp tác tuyển sinh",
  description:
    "Liên hệ Trovio — kênh hỗ trợ tra cứu tuyển sinh đại học, gửi câu hỏi điểm chuẩn, chọn ngành, đối chiếu giao dịch ủng hộ hoặc đề xuất hợp tác dữ liệu giáo dục.",
  keywords: [
    "liên hệ Trovio",
    "hỗ trợ tuyển sinh đại học",
    "gửi câu hỏi điểm chuẩn",
    "hợp tác giáo dục",
    "tra cứu ngành học",
    "RIASEC tư vấn hướng nghiệp",
  ],
  alternates: { canonical: "/lien-he" },
  openGraph: {
    title: "Liên hệ — Trovio | Gửi câu hỏi, góp ý & hợp tác",
    description:
      "Gửi câu hỏi, góp ý hoặc đề xuất hợp tác tuyển sinh. Trovio phản hồi trong 24 giờ làm việc qua email hoặc trợ lý AI 24/7.",
    url: "/lien-he",
    type: "website",
  },
};

const MAP_QUERY_URL = "https://www.google.com/maps/search/?api=1&query=Ho+Chi+Minh+City,+Vietnam";
const MAP_EMBED_URL = "https://maps.google.com/maps?q=Ho%20Chi%20Minh%20City%2C%20Vietnam&t=&z=13&ie=UTF8&iwloc=&output=embed";

/* ─── FAQ chuẩn SEO ─── */
const contactFaqs = [
  {
    question: "Trovio phản hồi email trong bao lâu?",
    answer:
      "Email gửi qua form liên hệ hoặc trực tiếp đến hộp thư hỗ trợ được phản hồi trong 24 giờ làm việc (Thứ 2 – Thứ 7, 08:00 – 21:00 giờ Việt Nam). Ngoài giờ hành chính, trợ lý AI trên nền tảng vẫn hỗ trợ tra cứu 24/7.",
  },
  {
    question: "Tôi cần hỗ trợ đối chiếu giao dịch ủng hộ thì liên hệ ở đâu?",
    answer:
      "Chọn mục \"Ủng hộ & chuyển khoản\" trong form bên dưới và ghi mã tham chiếu giao dịch. Đội ngũ sẽ tra cứu và phản hồi trạng thái chuyển khoản qua email bạn cung cấp.",
  },
  {
    question: "Doanh nghiệp hoặc trường đại học muốn hợp tác dữ liệu tuyển sinh thì bắt đầu từ đâu?",
    answer:
      "Chuyển sang tab \"Doanh nghiệp & Đối tác\" trong form liên hệ, chọn lĩnh vực phù hợp (API điểm chuẩn, số hóa đề án, ngày hội hướng nghiệp…) và mô tả ngắn nhu cầu. Trovio sẽ phản hồi đề xuất hợp tác trong 2 ngày làm việc.",
  },
  {
    question: "Trovio có đường dây nóng hoặc số điện thoại tư vấn không?",
    answer:
      "Hiện tại Trovio hỗ trợ qua email và trợ lý AI trực tuyến. Chưa có tổng đài điện thoại — toàn bộ tra cứu điểm chuẩn, chọn ngành và trắc nghiệm RIASEC đều thao tác miễn phí trực tiếp trên nền tảng.",
  },
];

/* ─── JSON-LD ─── */
const contactJsonLd = [
  {
    "@context": "https://schema.org",
    "@type": "ContactPage",
    name: "Liên hệ Trovio",
    description: "Kênh hỗ trợ tra cứu tuyển sinh đại học, gửi câu hỏi và đề xuất hợp tác dữ liệu giáo dục.",
    url: "https://trovio.vn/lien-he",
    mainEntity: {
      "@type": "Organization",
      name: "Trovio",
      url: "https://trovio.vn",
      email: "support@trovio.vn",
      contactPoint: {
        "@type": "ContactPoint",
        contactType: "customer support",
        email: "support@trovio.vn",
        availableLanguage: "Vietnamese",
        areaServed: "VN",
      },
    },
  },
  {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Trang chủ", item: "https://trovio.vn/" },
      { "@type": "ListItem", position: 2, name: "Liên hệ", item: "https://trovio.vn/lien-he" },
    ],
  },
  {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: contactFaqs.map((item) => ({
      "@type": "Question",
      name: item.question,
      acceptedAnswer: { "@type": "Answer", text: item.answer },
    })),
  },
];

export default function ContactPage() {
  const contactCards = [
    {
      title: "Địa chỉ",
      line1: "TP. Hồ Chí Minh, Việt Nam",
      line2: "Hỗ trợ tra cứu trực tuyến toàn quốc",
      icon: LuMapPin,
      badgeClass: "bg-[#28A0FA] text-white",
    },
    {
      title: "Thời gian làm việc",
      line1: "Thứ 2 – Thứ 7: 08:00 – 21:00",
      line2: "Phản hồi email trong 24 giờ làm việc",
      icon: LuClock3,
      badgeClass: "bg-[#FFF000] text-[#041E42]",
    },
    {
      title: "Hỗ trợ trực tuyến",
      line1: "Trung tâm trợ giúp & Trợ lý AI",
      line2: "Giải đáp thắc mắc 24/7 trên nền tảng",
      icon: PhHeadset,
      badgeClass: "bg-[#041E42] text-[#FFF000]",
    },
    {
      title: "Email",
      line1: siteContact.email,
      line2: siteContact.demo ? "Kênh tiếp nhận góp ý & hợp tác" : "Kênh phản hồi chính thức",
      href: `mailto:${siteContact.email}`,
      icon: LuMail,
      badgeClass: "bg-[#FFF000] text-[#041E42]",
    },
  ];

  return (
    <div className="relative min-h-screen bg-[#F3F8FF] text-[#041E42]">
      <DonateLoadingBar />

      {/* Breadcrumb + ALTAVAL Swiss-Alpine Poster Hero */}
      <div className="container-page pt-5 sm:pt-7">
        <Breadcrumb items={[{ label: "Trang chủ", href: "/" }, { label: "Liên hệ" }]} />

        <section
          aria-labelledby="contact-h1"
          className="relative isolate mt-3 overflow-hidden rounded-[26px] border-[2.5px] border-[#041E42] bg-[#28A0FA] px-6 py-8 text-white shadow-[6px_6px_0_#041E42] sm:px-9 sm:py-10"
        >
          <svg
            aria-hidden="true"
            viewBox="0 0 1440 300"
            preserveAspectRatio="none"
            className="pointer-events-none absolute inset-0 -z-10 h-full w-full"
          >
            <path d="M 1085 0 L 1440 0 L 1440 180 C 1315 175 1210 225 1095 300 L 955 300 Z" fill="#FFFFFF" />
            <line x1="740" y1="0" x2="1440" y2="218" stroke="#041E42" strokeWidth="3.5" />
            <line x1="1205" y1="145" x2="1205" y2="168" stroke="#041E42" strokeWidth="3" />
            <rect x="1182" y="168" width="46" height="30" rx="9" fill="#FFF000" stroke="#041E42" strokeWidth="2.5" />
            <rect x="1188" y="173" width="34" height="14" rx="4" fill="#28A0FA" stroke="#041E42" strokeWidth="1.5" />
          </svg>

          <header className="max-w-3xl">
            <span className="inline-flex items-center gap-1.5 rounded-full border-[1.5px] border-[#041E42] bg-[#FFF000] px-3.5 py-1 font-display text-xs font-black tracking-[0.12em] text-[#041E42] uppercase shadow-[2px_2px_0_#041E42]">
              <LuSparkles className="size-3.5" aria-hidden /> Kết nối với Trovio
            </span>
            <h1
              id="contact-h1"
              className="mt-3.5 font-display text-4xl leading-[1.06] font-black tracking-[-0.02em] text-white uppercase sm:text-5xl lg:text-[54px]"
            >
              <span className="text-[#FFF000]">Liên hệ</span> — Gửi câu hỏi, góp ý &amp; hợp tác tuyển sinh
            </h1>
            <p className="mt-3.5 max-w-2xl text-sm font-medium leading-relaxed text-white/95 sm:text-base">
              Có thắc mắc về điểm chuẩn, chọn ngành, tài khoản hay muốn đề xuất hợp tác dữ liệu?
              Điền form hoặc gửi email trực tiếp — Trovio phản hồi trong 24 giờ làm việc.
            </p>
          </header>
        </section>
      </div>

      {/* Main Content */}
      <main className="container-page pb-20">
        {/* Thông tin liên hệ — 4 cards */}
        <section className="pt-10 sm:pt-12" aria-labelledby="contact-info-title">
          <div className="flex items-center gap-2.5">
            <span className="size-2.5 rounded-full border border-[#041E42] bg-[#FFF000]" aria-hidden="true" />
            <h2 id="contact-info-title" className="font-display text-sm font-black tracking-[0.12em] text-[#041E42] uppercase">
              Kết nối trực tiếp
            </h2>
          </div>

          <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {contactCards.map(({ title, line1, line2, href, icon: Icon, badgeClass }) => (
              <div
                key={title}
                className="group rounded-[22px] border-2 border-[#041E42] bg-white p-5 shadow-[4px_4px_0_#041E42] transition-transform duration-200 hover:-translate-y-1"
              >
                <span
                  className={`mb-3.5 inline-flex size-10 items-center justify-center rounded-xl border-2 border-[#041E42] shadow-[2px_2px_0_#041E42] ${badgeClass}`}
                >
                  <Icon className="size-5" aria-hidden />
                </span>
                <div className="min-w-0">
                  <h3 className="font-display text-base font-black tracking-wide text-[#041E42] uppercase">{title}</h3>
                  {href ? (
                    <a
                      href={href}
                      className="mt-1 block text-sm font-bold break-all text-[#1582E6] transition-colors hover:text-[#041E42] hover:underline"
                    >
                      {line1}
                    </a>
                  ) : (
                    <p className="mt-1 text-sm font-bold text-[#041E42]">{line1}</p>
                  )}
                  <p className="mt-0.5 text-xs leading-relaxed text-[#354B6B]">{line2}</p>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* 2-Column: Form + Map/Help */}
        <section className="pt-12 sm:pt-14">
          <div className="grid grid-cols-1 items-start gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.02fr)] lg:gap-12">
            {/* Left: Form gửi thắc mắc */}
            <div className="grid min-w-0 gap-10">
              <div
                id="gui-thac-mac"
                className="rounded-[26px] border-2 border-[#041E42] bg-white p-6 shadow-[5px_5px_0_#041E42] sm:p-8"
              >
                <h2 className="font-display text-2xl font-black tracking-tight text-[#041E42] uppercase sm:text-3xl">
                  Gửi thắc mắc cho chúng tôi
                </h2>
                <p className="mt-2 text-sm leading-relaxed text-[#354B6B]">
                  Nếu bạn có thắc mắc về ngành học, điểm chuẩn, tài khoản hoặc cần đối chiếu khoản ủng hộ, hãy gửi lời
                  nhắn cho Trovio nhé!
                </p>
                <div className="mt-6">
                  <EnterpriseContactForm />
                </div>
              </div>
            </div>

            {/* Right: Map + Help panel */}
            <div className="grid min-w-0 gap-6 lg:sticky lg:top-24">
              {/* Map */}
              <div className="relative overflow-hidden rounded-[26px] border-2 border-[#041E42] bg-white shadow-[5px_5px_0_#041E42]">
                <div className="relative h-[360px] w-full sm:h-[440px]">
                  <iframe
                    title="Bản đồ khu vực hỗ trợ Trovio tại TP. Hồ Chí Minh"
                    src={MAP_EMBED_URL}
                    loading="lazy"
                    referrerPolicy="no-referrer-when-downgrade"
                    className="h-full w-full border-0"
                  />
                </div>

                {/* Floating Address Overlay */}
                <div className="top-4 left-4 z-10 m-3 rounded-2xl border-2 border-[#041E42] bg-white p-4 shadow-[4px_4px_0_#041E42] sm:absolute sm:m-0 sm:max-w-[300px]">
                  <span className="inline-flex items-center gap-1.5 rounded-full border-[1.5px] border-[#041E42] bg-[#FFF000] px-2.5 py-0.5 font-display text-[11px] font-black tracking-wider text-[#041E42] uppercase">
                    <LuMapPin className="h-3 w-3 text-[#041E42]" aria-hidden /> Văn phòng điều phối
                  </span>
                  <strong className="mt-2 block text-sm font-extrabold text-[#041E42]">
                    Nền tảng Hướng nghiệp Trovio
                  </strong>
                  <p className="mt-1 text-xs leading-relaxed text-[#354B6B]">
                    TP. Hồ Chí Minh · Kết nối thông tin tuyển sinh đại học &amp; cao đẳng trên toàn quốc.
                  </p>
                  <a
                    href={MAP_QUERY_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-3 inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border-2 border-[#041E42] bg-[#FFF000] px-3.5 font-display text-xs font-black tracking-wider text-[#041E42] uppercase shadow-[2px_2px_0_#041E42] transition-all duration-200 hover:-translate-y-0.5 hover:bg-[#28A0FA] hover:text-white"
                  >
                    <LuNavigation className="h-3.5 w-3.5" aria-hidden />
                    <span>Xem bản đồ lớn</span>
                  </a>
                </div>
              </div>

              {/* Help Panel — ALTAVAL Midnight Navy + Sky Blue Diagonal Cutout */}
              <aside
                aria-labelledby="help-panel-title"
                className="relative isolate overflow-hidden rounded-[24px] border-2 border-[#041E42] bg-[#041E42] p-6 text-white shadow-[5px_5px_0_#28A0FA] sm:p-7"
              >
                <svg
                  aria-hidden="true"
                  viewBox="0 0 600 200"
                  preserveAspectRatio="none"
                  className="pointer-events-none absolute inset-0 -z-10 h-full w-full"
                >
                  <path d="M 465 0 L 600 0 L 600 200 L 395 200 Z" fill="#28A0FA" fillOpacity="0.32" />
                </svg>
                <div className="relative flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                  <div className="max-w-md">
                    <span className="inline-flex items-center gap-1.5 rounded-full border-[1.5px] border-[#041E42] bg-[#FFF000] px-3 py-0.5 font-display text-xs font-black tracking-wider text-[#041E42] uppercase">
                      <LuCircleHelp className="h-3.5 w-3.5 text-[#041E42]" aria-hidden /> Trung tâm hỗ trợ
                    </span>
                    <h3 id="help-panel-title" className="mt-2.5 font-display text-xl font-black tracking-tight text-white uppercase sm:text-2xl">
                      Tìm lời giải nhanh trước khi gửi.
                    </h3>
                    <p className="mt-1.5 text-xs leading-relaxed text-[#D8EAFF] sm:text-sm">
                      Các câu hỏi thường gặp về tra cứu điểm chuẩn, chọn tổ hợp và kiểm tra giao dịch đã được tổng hợp sẵn.
                    </p>
                  </div>

                  <Link
                    href="/tro-giup"
                    className="inline-flex min-h-[46px] shrink-0 items-center justify-center gap-2 rounded-xl border-2 border-[#041E42] bg-[#FFF000] px-5 font-display text-sm font-black tracking-wider text-[#041E42] uppercase shadow-[3px_3px_0_#28A0FA] transition-all duration-200 hover:-translate-y-0.5 hover:bg-white"
                  >
                    <span>Xem trợ giúp</span>
                    <LuArrowRight className="h-4 w-4" aria-hidden />
                  </Link>
                </div>
              </aside>
            </div>
          </div>
        </section>

        {/* FAQ chuẩn SEO */}
        <section className="pt-16 sm:pt-20" aria-labelledby="contact-faq-title">
          <header className="mx-auto flex max-w-2xl flex-col items-center text-center">
            <span className="inline-flex items-center rounded-full border-[1.5px] border-[#041E42] bg-[#FFF000] px-3.5 py-1 font-display text-xs font-black tracking-[0.12em] text-[#041E42] uppercase shadow-[2px_2px_0_#041E42]">
              Giải đáp nhanh
            </span>
            <h2
              id="contact-faq-title"
              className="mt-3 font-display text-3xl font-black tracking-[-0.02em] text-[#041E42] uppercase sm:text-4xl lg:text-[44px]"
            >
              Câu hỏi thường gặp
            </h2>
            <p className="mx-auto mt-3 max-w-3xl text-sm leading-7 text-[#354B6B] sm:text-base">
              Tổng hợp những thắc mắc phổ biến về cách liên hệ, thời gian phản hồi và hợp tác với Trovio.
            </p>
          </header>

          <div className="mx-auto mt-8 max-w-4xl space-y-3">
            {contactFaqs.map((faq) => (
              <details
                key={faq.question}
                className="group rounded-2xl border-2 border-[#041E42] bg-white px-5 py-4 shadow-[3px_3px_0_#041E42] transition-colors open:bg-[#F8FBFF]"
              >
                <summary className="flex cursor-pointer list-none items-center justify-between gap-3 text-sm font-extrabold text-[#041E42] sm:text-base">
                  <h3>{faq.question}</h3>
                  <LuChevronDown
                    className="size-4 shrink-0 text-[#041E42] transition-transform duration-200 group-open:rotate-180"
                    aria-hidden
                  />
                </summary>
                <p className="mt-3 border-t border-[#041E42]/12 pt-3 text-sm leading-7 text-[#354B6B]">
                  {faq.answer}
                </p>
              </details>
            ))}
          </div>
        </section>

        {/* Lưu ý quan trọng — Đồng bộ Vàng ALTAVAL (#FFF000) & Xanh Đêm (#041E42) */}
        <section className="pt-12 sm:pt-14">
          <div className="grid gap-4 rounded-2xl border-2 border-[#041E42] bg-white p-5 shadow-[4px_4px_0_#041E42] sm:grid-cols-[auto_1fr] sm:items-center sm:p-6">
            <div className="flex size-12 items-center justify-center rounded-xl border-2 border-[#041E42] bg-[#FFF000] text-[#041E42] shadow-[2px_2px_0_#041E42]">
              <LuCircleAlert className="size-6" aria-hidden />
            </div>
            <div>
              <h3 className="font-display text-lg font-black tracking-wide text-[#041E42] uppercase">Lưu ý khi liên hệ</h3>
              <p className="mt-1 text-sm leading-6 text-[#354B6B]">
                Trovio không phải cổng đăng ký xét tuyển chính thức. Các thông tin điểm chuẩn, học phí và chỉ tiêu có
                thể thay đổi sau thời điểm cập nhật. Vui lòng đối chiếu với nguồn công bố của trường trước khi ra quyết
                định.
              </p>
            </div>
          </div>
        </section>

        {/* Quick Channels */}
        <section aria-labelledby="channels-title" className="pt-16 sm:pt-20">
          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
            <div>
              <span className="inline-flex items-center rounded-full border-[1.5px] border-[#041E42] bg-[#FFF000] px-3 py-0.5 font-display text-xs font-black tracking-[0.12em] text-[#041E42] uppercase">
                Các kênh tra cứu nhanh
              </span>
              <h2 id="channels-title" className="mt-2 font-display text-3xl font-black tracking-tight text-[#041E42] uppercase">
                Đến đúng nơi bạn cần
              </h2>
            </div>
            <Link
              href="/nganh"
              className="inline-flex items-center gap-1.5 font-display text-sm font-black tracking-wider text-[#041E42] uppercase transition-colors hover:text-[#1582E6] hover:underline"
            >
              Khám phá ngành học <LuArrowRight className="h-4 w-4" aria-hidden />
            </Link>
          </div>

          <div className="mt-7 grid grid-cols-1 gap-4 md:grid-cols-3">
            <Link
              href="/tro-giup"
              className="group rounded-[22px] border-2 border-[#041E42] bg-white p-6 shadow-[4px_4px_0_#041E42] transition-transform duration-200 hover:-translate-y-1"
            >
              <strong className="block font-display text-xl font-black tracking-tight text-[#041E42] uppercase">Trung tâm trợ giúp</strong>
              <p className="mt-1.5 text-sm leading-relaxed text-[#354B6B]">
                Hướng dẫn tra cứu trường ngành, trắc nghiệm RIASEC &amp; Big Five và giải đáp tài khoản.
              </p>
              <span className="mt-4 inline-flex items-center gap-1 font-display text-xs font-black tracking-wider text-[#1582E6] uppercase group-hover:text-[#041E42]">
                Xem hướng dẫn <LuArrowUpRight className="h-3.5 w-3.5" aria-hidden />
              </span>
            </Link>

            <Link
              href="/ung-ho/lich-su"
              className="group rounded-[22px] border-2 border-[#041E42] bg-white p-6 shadow-[4px_4px_0_#041E42] transition-transform duration-200 hover:-translate-y-1"
            >
              <strong className="block font-display text-xl font-black tracking-tight text-[#041E42] uppercase">Lịch sử ủng hộ</strong>
              <p className="mt-1.5 text-sm leading-relaxed text-[#354B6B]">
                Kiểm tra trạng thái giao dịch và lấy mã tham chiếu khi cần hỗ trợ.
              </p>
              <span className="mt-4 inline-flex items-center gap-1 font-display text-xs font-black tracking-wider text-[#1582E6] uppercase group-hover:text-[#041E42]">
                Xem giao dịch <LuArrowUpRight className="h-3.5 w-3.5" aria-hidden />
              </span>
            </Link>

            <Link
              href="/chuong-trinh"
              className="group rounded-[22px] border-2 border-[#041E42] bg-white p-6 shadow-[4px_4px_0_#041E42] transition-transform duration-200 hover:-translate-y-1"
            >
              <strong className="block font-display text-xl font-black tracking-tight text-[#041E42] uppercase">Thông tin tuyển sinh</strong>
              <p className="mt-1.5 text-sm leading-relaxed text-[#354B6B]">
                Đối chiếu ngành, trường, điểm chuẩn và học phí trước khi đặt câu hỏi.
              </p>
              <span className="mt-4 inline-flex items-center gap-1 font-display text-xs font-black tracking-wider text-[#1582E6] uppercase group-hover:text-[#041E42]">
                Tra cứu chương trình <LuArrowUpRight className="h-3.5 w-3.5" aria-hidden />
              </span>
            </Link>
          </div>
        </section>

        {/* Final CTA Banner — ALTAVAL Swiss-Alpine Poster */}
        <section className="pt-16 sm:pt-20">
          <div className="relative isolate overflow-hidden rounded-[28px] border-[2.5px] border-[#041E42] bg-[#28A0FA] px-6 py-9 text-white shadow-[6px_6px_0_#041E42] sm:px-10 sm:py-11">
            <svg
              aria-hidden="true"
              viewBox="0 0 1200 260"
              preserveAspectRatio="none"
              className="pointer-events-none absolute inset-0 -z-10 h-full w-full"
            >
              <path d="M 1020 0 L 1200 0 L 1200 260 L 885 260 Z" fill="#FFFFFF" />
            </svg>
            <div className="relative grid items-center gap-6 lg:grid-cols-[1fr_auto]">
              <div className="max-w-2xl">
                <div className="inline-flex items-center gap-2 rounded-full border-[1.5px] border-[#041E42] bg-[#FFF000] px-3.5 py-1 font-display text-xs font-black tracking-wider text-[#041E42] uppercase shadow-[2px_2px_0_#041E42]">
                  <LuBadgeCheck className="size-4 text-[#041E42]" aria-hidden /> Miễn phí — không cần đăng ký
                </div>
                <h2 className="mt-3.5 font-display text-3xl leading-[1.06] font-black tracking-[-0.02em] text-white uppercase sm:text-4xl">
                  Khám phá ngay trước khi hỏi — điểm chuẩn, chọn ngành &amp; <span className="text-[#FFF000]">RIASEC</span> đều sẵn sàng.
                </h2>
              </div>
              <div className="flex flex-wrap gap-3">
                <Link
                  href="/chuong-trinh"
                  className="inline-flex min-h-[48px] items-center gap-2 rounded-xl border-2 border-[#041E42] bg-[#FFF000] px-6 font-display text-base font-black tracking-wider text-[#041E42] uppercase shadow-[3px_3px_0_#041E42] transition-all duration-200 hover:-translate-y-0.5 hover:bg-[#041E42] hover:text-[#FFF000]"
                >
                  Tìm chương trình <LuArrowRight className="size-4" aria-hidden />
                </Link>
                <Link
                  href="/gioi-thieu"
                  className="inline-flex min-h-[48px] items-center gap-2 rounded-xl border-2 border-[#041E42] bg-white px-5 font-display text-base font-black tracking-wider text-[#041E42] uppercase shadow-[3px_3px_0_#041E42] transition-all duration-200 hover:-translate-y-0.5 hover:bg-[#FFF000]"
                >
                  Về Trovio
                </Link>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* JSON-LD */}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(contactJsonLd) }}
      />
    </div>
  );
}
