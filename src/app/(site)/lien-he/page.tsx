import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import {
  LuArrowRight,
  LuArrowUpRight,
  LuBadgeCheck,
  LuBookOpen,
  LuChevronDown,
  LuCircleAlert,
  LuCircleHelp,
  LuClock3,
  LuHandHeart,
  LuHeadphones,
  LuMail,
  LuMapPin,
  LuNavigation,
  LuSparkles,
} from "react-icons/lu";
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
      icon: LuMapPin,
      title: "Địa chỉ",
      line1: "TP. Hồ Chí Minh, Việt Nam",
      line2: "Hỗ trợ tra cứu trực tuyến toàn quốc",
    },
    {
      icon: LuClock3,
      title: "Thời gian làm việc",
      line1: "Thứ 2 – Thứ 7: 08:00 – 21:00",
      line2: "Phản hồi email trong 24 giờ làm việc",
    },
    {
      icon: LuHeadphones,
      title: "Hỗ trợ trực tuyến",
      line1: "Trung tâm trợ giúp & Trợ lý AI",
      line2: "Giải đáp thắc mắc 24/7 trên nền tảng",
    },
    {
      icon: LuMail,
      title: "Email",
      line1: siteContact.email,
      line2: siteContact.demo ? "Kênh tiếp nhận góp ý & hợp tác" : "Kênh phản hồi chính thức",
      href: `mailto:${siteContact.email}`,
    },
  ];

  return (
    <div className="relative isolate min-h-screen bg-[#f4fbfb] text-slate-900">
      {/* Ảnh nền huyền ảo toàn trang */}
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
        <Image
          src="/images/about/about-ethereal-bg.jpg"
          alt=""
          fill
          priority
          sizes="100vw"
          className="object-cover object-center opacity-80"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-white/50 via-[#f4fbfb]/35 to-white/55" />
      </div>

      <DonateLoadingBar />
      <div className="h-1.5 bg-gradient-to-r from-[#57D061] via-[#96D962] to-[#FF6531]" aria-hidden />

      {/* Breadcrumb */}
      <div className="container-page pt-6">
        <Breadcrumb items={[{ label: "Trang chủ", href: "/" }, { label: "Liên hệ" }]} />
      </div>

      {/* Hero Section — compact, centered */}
      <section aria-labelledby="contact-h1" className="container-page pt-10 pb-2 sm:pt-14">
        <header className="mx-auto max-w-3xl text-center">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#C9F7CE] bg-[#E8FAE8]/90 px-3.5 py-1 text-xs font-extrabold tracking-wider text-[#287E29] uppercase backdrop-blur-xs">
            <LuSparkles className="size-3.5" aria-hidden /> Kết nối với Trovio
          </span>
          <h1
            id="contact-h1"
            className="mt-4 text-3xl leading-[1.2] font-extrabold tracking-tight text-[#073A3B] sm:text-4xl lg:text-[42px]"
          >
            Liên hệ — Gửi câu hỏi, góp ý & hợp tác tuyển sinh
          </h1>
          <p className="mx-auto mt-4 max-w-2xl text-[15px] leading-7 text-slate-600 sm:text-base">
            Có thắc mắc về điểm chuẩn, chọn ngành, tài khoản hay muốn đề xuất hợp tác dữ liệu?
            Điền form hoặc gửi email trực tiếp — Trovio phản hồi trong 24 giờ làm việc.
          </p>
        </header>
      </section>

      {/* Main Content */}
      <main className="container-page pb-20">
        {/* Thông tin liên hệ — 4 cards */}
        <section className="pt-10 sm:pt-12" aria-labelledby="contact-info-title">
          <div className="flex items-center gap-2.5">
            <span className="h-2.5 w-2.5 rounded-full bg-[#57D061] ring-4 ring-[#E8FAE8]" aria-hidden="true" />
            <h2 id="contact-info-title" className="text-xs font-extrabold tracking-wider text-[#287E29] uppercase">
              Kết nối trực tiếp
            </h2>
          </div>

          <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {contactCards.map(({ icon: Icon, title, line1, line2, href }) => (
              <div
                key={title}
                className="group flex items-start gap-4 rounded-[20px] border border-white/85 bg-white/88 p-5 shadow-xs ring-1 ring-[#CFDFE2]/80 backdrop-blur-md transition-all duration-300 hover:-translate-y-0.5 hover:border-[#57D061] hover:bg-white hover:shadow-md"
              >
                <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full border border-[#C9F7CE] bg-[#F4FFF4] text-[#0F4F50] transition-all duration-300 group-hover:scale-105 group-hover:border-[#41A336] group-hover:bg-[#57D061] group-hover:text-[#073A3B]">
                  <Icon className="h-5 w-5" aria-hidden />
                </span>
                <div className="min-w-0">
                  <h3 className="text-sm font-extrabold text-[#073A3B]">{title}</h3>
                  {href ? (
                    <a
                      href={href}
                      className="mt-1 block text-sm font-bold break-all text-[#287E29] transition-colors hover:text-[#073A3B] hover:underline"
                    >
                      {line1}
                    </a>
                  ) : (
                    <p className="mt-1 text-sm font-medium text-slate-700">{line1}</p>
                  )}
                  <p className="mt-0.5 text-xs leading-relaxed text-slate-500">{line2}</p>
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
                className="rounded-[24px] border border-white/80 bg-white/85 p-6 shadow-[0_14px_38px_rgba(7,58,59,0.06)] ring-1 ring-[#CFDFE2]/80 backdrop-blur-md sm:p-8"
              >
                <h2 className="text-xl font-extrabold tracking-tight text-[#073A3B] sm:text-2xl">
                  Gửi thắc mắc cho chúng tôi
                </h2>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">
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
              <div className="relative overflow-hidden rounded-[24px] border border-white/80 bg-white/60 shadow-[0_20px_50px_rgba(7,58,59,0.1)] ring-1 ring-[#CFDFE2]/80 backdrop-blur-md">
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
                <div className="top-4 left-4 z-10 m-3 rounded-xl border border-[#CFDFE2] bg-white/95 p-4 shadow-lg backdrop-blur-md sm:absolute sm:m-0 sm:max-w-[300px]">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-[#E8FAE8] px-2.5 py-0.5 text-[11px] font-extrabold text-[#287E29]">
                    <LuMapPin className="h-3 w-3 text-[#287E29]" aria-hidden /> Văn phòng điều phối
                  </span>
                  <strong className="mt-2 block text-sm font-extrabold text-[#073A3B]">
                    Nền tảng Hướng nghiệp Trovio
                  </strong>
                  <p className="mt-1 text-xs leading-relaxed text-slate-600">
                    TP. Hồ Chí Minh · Kết nối thông tin tuyển sinh đại học & cao đẳng trên toàn quốc.
                  </p>
                  <a
                    href={MAP_QUERY_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-3 inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[#41A336] bg-[#57D061] px-3.5 text-xs font-extrabold text-[#073A3B] shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:bg-[#49BA52]"
                  >
                    <LuNavigation className="h-3.5 w-3.5" aria-hidden />
                    <span>Xem bản đồ lớn</span>
                  </a>
                </div>
              </div>

              {/* Help Panel */}
              <aside
                aria-labelledby="help-panel-title"
                className="relative overflow-hidden rounded-[24px] border border-[#0F4F50] bg-gradient-to-br from-[#073A3B] via-[#0F4F50] to-[#0A3132] p-6 text-white shadow-[0_18px_42px_rgba(7,58,59,0.2)] sm:p-7"
              >
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute -top-16 -right-16 h-48 w-48 rounded-full bg-[#57D061]/20 blur-2xl"
                />
                <div className="relative flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                  <div className="max-w-md">
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-[#57D061]/40 bg-[#57D061]/15 px-3 py-1 text-[11px] font-bold text-[#96D962]">
                      <LuCircleHelp className="h-3.5 w-3.5 text-[#96D962]" aria-hidden /> Trung tâm hỗ trợ
                    </span>
                    <h3 id="help-panel-title" className="mt-2.5 text-lg font-extrabold text-white sm:text-xl">
                      Tìm lời giải nhanh trước khi gửi.
                    </h3>
                    <p className="mt-1.5 text-xs leading-relaxed text-[#D6F5E3]/90 sm:text-sm">
                      Các câu hỏi thường gặp về cách tính điểm, chọn tổ hợp và tra cứu giao dịch đã được tổng hợp sẵn.
                    </p>
                  </div>

                  <Link
                    href="/tro-giup"
                    className="inline-flex min-h-[46px] shrink-0 items-center justify-center gap-2 rounded-xl border border-[#41A336] bg-[#57D061] px-5 text-sm font-extrabold text-[#073A3B] shadow-[0_8px_22px_rgba(87,208,97,0.3)] transition-all duration-200 hover:-translate-y-0.5 hover:bg-[#49BA52]"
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
          <header className="mx-auto flex max-w-2xl flex-col items-center">
            <div className="rounded-t-xl border border-b-0 border-[#57D061] bg-[#E8FAE8] px-4 py-1 text-xs font-extrabold tracking-wider text-[#287E29] uppercase">
              Giải đáp nhanh
            </div>
            <div className="flex w-full items-center gap-4 border-t-2 border-[#073A3B] pt-4">
              <h2
                id="contact-faq-title"
                className="mx-auto text-center text-2xl font-extrabold tracking-[-.02em] text-[#073A3B] uppercase sm:text-4xl"
              >
                Câu hỏi thường gặp
              </h2>
            </div>
            <p className="mx-auto mt-3 max-w-3xl text-center text-sm leading-7 text-slate-600 sm:text-base">
              Tổng hợp những thắc mắc phổ biến về cách liên hệ, thời gian phản hồi và hợp tác với Trovio.
            </p>
          </header>

          <div className="mx-auto mt-8 max-w-4xl space-y-3">
            {contactFaqs.map((faq) => (
              <details
                key={faq.question}
                className="group rounded-2xl border border-white/85 bg-white/88 px-5 py-4 shadow-xs ring-1 ring-[#CFDFE2]/80 backdrop-blur-md transition-colors open:border-[#57D061] open:bg-[#F7FFF0]/95"
              >
                <summary className="flex cursor-pointer list-none items-center justify-between gap-3 text-sm font-extrabold text-[#073A3B] sm:text-base">
                  <h3>{faq.question}</h3>
                  <LuChevronDown
                    className="size-4 shrink-0 text-[#0F4F50] transition-transform duration-200 group-open:rotate-180"
                    aria-hidden
                  />
                </summary>
                <p className="mt-3 border-t border-[#E8F1F2] pt-3 text-sm leading-7 text-slate-700">
                  {faq.answer}
                </p>
              </details>
            ))}
          </div>
        </section>

        {/* Lưu ý quan trọng */}
        <section className="pt-12 sm:pt-14">
          <div className="grid gap-4 rounded-2xl border border-[#FCD9C4] bg-[#FFF8F4]/90 p-5 shadow-xs backdrop-blur-sm sm:grid-cols-[auto_1fr] sm:items-center sm:p-6">
            <div className="flex size-12 items-center justify-center rounded-xl bg-[#FF6531] text-white">
              <LuCircleAlert className="size-6" aria-hidden />
            </div>
            <div>
              <h3 className="font-black text-[#073A3B]">Lưu ý khi liên hệ</h3>
              <p className="mt-1 text-sm leading-6 text-slate-700">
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
              <span className="text-xs font-extrabold tracking-wider text-[#287E29] uppercase">
                Các kênh tra cứu nhanh
              </span>
              <h2 id="channels-title" className="mt-1.5 text-2xl font-extrabold tracking-tight text-[#073A3B]">
                Đến đúng nơi bạn cần
              </h2>
            </div>
            <Link
              href="/nganh"
              className="inline-flex items-center gap-1.5 text-sm font-bold text-[#287E29] transition-colors hover:text-[#073A3B] hover:underline"
            >
              Khám phá ngành học <LuArrowRight className="h-4 w-4" aria-hidden />
            </Link>
          </div>

          <div className="mt-7 grid grid-cols-1 gap-4 md:grid-cols-3">
            <Link
              href="/tro-giup"
              className="group rounded-[20px] border border-white/85 bg-white/88 p-6 shadow-xs ring-1 ring-[#CFDFE2]/80 backdrop-blur-md transition-all duration-300 hover:-translate-y-1 hover:border-[#57D061] hover:bg-white hover:shadow-lg"
            >
              <span className="grid h-11 w-11 place-items-center rounded-xl border border-[#C9F7CE] bg-[#F4FFF4] text-[#0F4F50] transition-all duration-300 group-hover:border-[#41A336] group-hover:bg-[#57D061] group-hover:text-[#073A3B]">
                <LuCircleHelp className="h-5 w-5" aria-hidden />
              </span>
              <strong className="mt-4 block text-base font-extrabold text-[#073A3B]">Trung tâm trợ giúp</strong>
              <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
                Hướng dẫn sử dụng công cụ tính điểm, gợi ý RIASEC và giải đáp tài khoản.
              </p>
              <span className="mt-4 inline-flex items-center gap-1 text-xs font-bold text-[#287E29] group-hover:text-[#073A3B]">
                Xem hướng dẫn <LuArrowUpRight className="h-3.5 w-3.5" aria-hidden />
              </span>
            </Link>

            <Link
              href="/ung-ho/lich-su"
              className="group rounded-[20px] border border-white/85 bg-white/88 p-6 shadow-xs ring-1 ring-[#CFDFE2]/80 backdrop-blur-md transition-all duration-300 hover:-translate-y-1 hover:border-[#57D061] hover:bg-white hover:shadow-lg"
            >
              <span className="grid h-11 w-11 place-items-center rounded-xl border border-[#C9F7CE] bg-[#F4FFF4] text-[#0F4F50] transition-all duration-300 group-hover:border-[#41A336] group-hover:bg-[#57D061] group-hover:text-[#073A3B]">
                <LuHandHeart className="h-5 w-5" aria-hidden />
              </span>
              <strong className="mt-4 block text-base font-extrabold text-[#073A3B]">Lịch sử ủng hộ</strong>
              <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
                Kiểm tra trạng thái giao dịch và lấy mã tham chiếu khi cần hỗ trợ.
              </p>
              <span className="mt-4 inline-flex items-center gap-1 text-xs font-bold text-[#287E29] group-hover:text-[#073A3B]">
                Xem giao dịch <LuArrowUpRight className="h-3.5 w-3.5" aria-hidden />
              </span>
            </Link>

            <Link
              href="/chuong-trinh"
              className="group rounded-[20px] border border-white/85 bg-white/88 p-6 shadow-xs ring-1 ring-[#CFDFE2]/80 backdrop-blur-md transition-all duration-300 hover:-translate-y-1 hover:border-[#57D061] hover:bg-white hover:shadow-lg"
            >
              <span className="grid h-11 w-11 place-items-center rounded-xl border border-[#C9F7CE] bg-[#F4FFF4] text-[#0F4F50] transition-all duration-300 group-hover:border-[#41A336] group-hover:bg-[#57D061] group-hover:text-[#073A3B]">
                <LuBookOpen className="h-5 w-5" aria-hidden />
              </span>
              <strong className="mt-4 block text-base font-extrabold text-[#073A3B]">Thông tin tuyển sinh</strong>
              <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
                Đối chiếu ngành, trường, điểm chuẩn và học phí trước khi đặt câu hỏi.
              </p>
              <span className="mt-4 inline-flex items-center gap-1 text-xs font-bold text-[#287E29] group-hover:text-[#073A3B]">
                Tra cứu chương trình <LuArrowUpRight className="h-3.5 w-3.5" aria-hidden />
              </span>
            </Link>
          </div>
        </section>

        {/* Final CTA Banner */}
        <section className="pt-16 sm:pt-20">
          <div className="relative overflow-hidden rounded-[2rem] border border-[#0F4F50] bg-gradient-to-br from-[#073A3B] via-[#0F4F50] to-[#0A3132] px-6 py-10 text-white shadow-[0_24px_60px_rgba(7,58,59,0.25)] sm:px-10 sm:py-12">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -top-24 -right-24 h-72 w-72 rounded-full bg-[#57D061]/25 blur-3xl"
            />
            <div className="relative grid items-center gap-6 lg:grid-cols-[1fr_auto]">
              <div>
                <div className="inline-flex items-center gap-2 rounded-full border border-[#57D061]/40 bg-[#57D061]/15 px-3.5 py-1 text-xs font-bold text-[#96D962]">
                  <LuBadgeCheck className="size-4 text-[#96D962]" aria-hidden /> Miễn phí — không cần đăng ký
                </div>
                <h2 className="mt-3.5 max-w-3xl text-2xl font-black tracking-tight sm:text-3xl">
                  Khám phá ngay trước khi hỏi — điểm chuẩn, chọn ngành & trắc nghiệm RIASEC đều sẵn sàng.
                </h2>
              </div>
              <div className="flex flex-wrap gap-3">
                <Link
                  href="/chuong-trinh"
                  className="inline-flex min-h-[48px] items-center gap-2 rounded-xl border border-[#41A336] bg-[#57D061] px-6 text-sm font-extrabold text-[#073A3B] shadow-[0_10px_28px_rgba(87,208,97,0.35)] transition-all duration-200 hover:-translate-y-0.5 hover:bg-[#49BA52]"
                >
                  Tìm chương trình <LuArrowRight className="size-4" aria-hidden />
                </Link>
                <Link
                  href="/gioi-thieu"
                  className="inline-flex min-h-[48px] items-center gap-2 rounded-xl border border-white/25 bg-white/10 px-5 text-sm font-bold text-white transition-all duration-200 hover:border-white/50 hover:bg-white/20"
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
