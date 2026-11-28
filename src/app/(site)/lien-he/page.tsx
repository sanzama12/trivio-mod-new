import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import {
  LuArrowRight,
  LuArrowUpRight,
  LuBookOpen,
  LuCircleHelp,
  LuClock3,
  LuHandHeart,
  LuHeadphones,
  LuMail,
  LuMapPin,
  LuNavigation,
} from "react-icons/lu";
import { EnterpriseContactForm } from "@/components/contact/contact-form";
import { DonateLoadingBar } from "@/components/donate/donate-loading-bar";
import { siteContact } from "@/lib/site-contact";

export const metadata: Metadata = {
  title: "Liên hệ",
  description: "Thông tin liên hệ, bản đồ và kênh gửi câu hỏi góp ý về tuyển sinh cùng các công cụ của Trovio.",
};

const MAP_QUERY_URL = "https://www.google.com/maps/search/?api=1&query=Ho+Chi+Minh+City,+Vietnam";
const MAP_EMBED_URL = "https://maps.google.com/maps?q=Ho%20Chi%20Minh%20City%2C%20Vietnam&t=&z=13&ie=UTF8&iwloc=&output=embed";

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
    <div className="bg-white text-slate-900">
      <DonateLoadingBar />

      {/* Centered Atmospheric Hero Banner — theo bố cục tham chiếu */}
      <section
        aria-labelledby="contact-title"
        className="relative flex min-h-[240px] items-center justify-center overflow-hidden bg-slate-950 py-14 text-center sm:min-h-[290px] sm:py-20"
      >
        <Image
          src="/images/about/students-guidance.webp"
          alt="Không gian tư vấn và đồng hành học tập cùng Trovio"
          fill
          priority
          sizes="100vw"
          className="object-cover object-center opacity-35"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-b from-slate-950/75 via-blue-950/65 to-slate-950/90"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 left-1/2 h-64 w-[520px] -translate-x-1/2 rounded-full bg-sky-400/20 blur-3xl"
        />

        <div className="container-page relative z-10 animate-donate-enter">
          <h1
            id="contact-title"
            className="font-serif text-4xl font-bold tracking-tight text-white sm:text-5xl lg:text-[54px]"
          >
            Liên hệ
          </h1>
          <nav
            aria-label="Đường dẫn"
            className="mt-4 inline-flex items-center justify-center gap-2 text-xs font-medium text-sky-100/90 sm:text-sm"
          >
            <Link href="/" className="transition-colors hover:text-yellow-300">
              Trang chủ
            </Link>
            <span aria-hidden="true" className="text-sky-300/70">/</span>
            <span aria-current="page" className="font-semibold text-yellow-300">
              Liên hệ
            </span>
          </nav>
        </div>
      </section>

      {/* Main 2-Column Section: Thông tin liên hệ + Form (Trái) & Bản đồ + Hỗ trợ (Phải) */}
      <section className="relative bg-gradient-to-b from-sky-50/60 via-white to-white py-12 sm:py-16">
        <div className="container-page">
          <div className="grid grid-cols-1 items-start gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.02fr)] lg:gap-12">
            {/* Left Column: Thông tin liên hệ 2x2 + Form gửi thắc mắc */}
            <div className="animate-donate-enter grid min-w-0 gap-10">
              <div>
                <div className="flex items-center gap-2.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-yellow-400 ring-4 ring-yellow-100" aria-hidden="true" />
                  <span className="text-xs font-bold tracking-wider text-blue-600 uppercase">Kết nối trực tiếp</span>
                </div>
                <h2 className="mt-2 text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
                  Thông tin liên hệ
                </h2>

                <div className="mt-6 grid grid-cols-1 gap-x-6 gap-y-6 sm:grid-cols-2">
                  {contactCards.map(({ icon: Icon, title, line1, line2, href }) => (
                    <div
                      key={title}
                      className="group flex items-start gap-4 rounded-2xl border border-blue-100 bg-white p-4 shadow-xs transition-all duration-300 hover:-translate-y-0.5 hover:border-blue-300 hover:shadow-md"
                    >
                      <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full border border-blue-200 bg-sky-50 text-blue-600 transition-all duration-300 group-hover:scale-105 group-hover:border-yellow-400 group-hover:bg-yellow-400 group-hover:text-slate-950">
                        <Icon className="h-5 w-5" aria-hidden />
                      </span>
                      <div className="min-w-0">
                        <h3 className="text-sm font-extrabold text-slate-900">{title}</h3>
                        {href ? (
                          <a
                            href={href}
                            className="mt-1 block text-sm font-semibold break-all text-blue-600 transition-colors hover:text-blue-700 hover:underline"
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
              </div>

              {/* Form gửi thắc mắc cho chúng tôi */}
              <div
                id="gui-thac-mac"
                className="rounded-2xl border border-blue-200/80 bg-white p-6 shadow-[0_18px_46px_rgba(59,130,246,0.08)] sm:p-8"
              >
                <h2 className="text-xl font-extrabold tracking-tight text-slate-900 sm:text-2xl">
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

            {/* Right Column: Bản đồ trực quan + Card Trung tâm hỗ trợ */}
            <div className="animate-donate-enter grid min-w-0 gap-6 lg:sticky lg:top-24">
              <div className="relative overflow-hidden rounded-2xl border border-blue-200/90 bg-sky-50 shadow-[0_20px_50px_rgba(37,99,235,0.12)]">
                <div className="relative h-[360px] w-full sm:h-[440px]">
                  <iframe
                    title="Bản đồ khu vực hỗ trợ Trovio tại TP. Hồ Chí Minh"
                    src={MAP_EMBED_URL}
                    loading="lazy"
                    referrerPolicy="no-referrer-when-downgrade"
                    className="h-full w-full border-0"
                  />
                </div>

                {/* Floating Address Overlay Card (giống bố cục mẫu) */}
                <div className="top-4 left-4 z-10 m-3 rounded-xl border border-blue-200/90 bg-white/95 p-4 shadow-lg backdrop-blur-md sm:absolute sm:m-0 sm:max-w-[300px]">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-yellow-100 px-2.5 py-0.5 text-[11px] font-extrabold text-slate-900">
                    <LuMapPin className="h-3 w-3 text-blue-600" aria-hidden /> Văn phòng điều phối
                  </span>
                  <strong className="mt-2 block text-sm font-extrabold text-slate-900">
                    Nền tảng Hướng nghiệp Trovio
                  </strong>
                  <p className="mt-1 text-xs leading-relaxed text-slate-600">
                    TP. Hồ Chí Minh · Kết nối thông tin tuyển sinh đại học & cao đẳng trên toàn quốc.
                  </p>
                  <a
                    href={MAP_QUERY_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-3 inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-gradient-to-r from-yellow-400 to-amber-300 px-3.5 text-xs font-extrabold text-slate-950 shadow-sm shadow-yellow-400/40 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md"
                  >
                    <LuNavigation className="h-3.5 w-3.5" aria-hidden />
                    <span>Xem bản đồ lớn</span>
                  </a>
                </div>
              </div>

              <aside
                aria-labelledby="help-panel-title"
                className="relative overflow-hidden rounded-2xl border border-blue-400/30 bg-gradient-to-br from-[#1d4ed8] via-[#2563eb] to-[#0284c7] p-6 text-white shadow-[0_18px_42px_rgba(37,99,235,0.22)] sm:p-7"
              >
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute -top-16 -right-16 h-48 w-48 rounded-full bg-yellow-300/25 blur-2xl"
                />
                <div className="relative flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                  <div className="max-w-md">
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-yellow-300/50 bg-yellow-400/20 px-3 py-1 text-[11px] font-bold text-yellow-200">
                      <LuCircleHelp className="h-3.5 w-3.5 text-yellow-300" aria-hidden /> Trung tâm hỗ trợ
                    </span>
                    <h3 id="help-panel-title" className="mt-2.5 text-lg font-extrabold text-white sm:text-xl">
                      Tìm lời giải nhanh trước khi gửi.
                    </h3>
                    <p className="mt-1.5 text-xs leading-relaxed text-blue-50/90 sm:text-sm">
                      Các câu hỏi thường gặp về cách tính điểm, chọn tổ hợp và tra cứu giao dịch đã được tổng hợp sẵn.
                    </p>
                  </div>

                  <Link
                    href="/tro-giup"
                    className="inline-flex min-h-[46px] shrink-0 items-center justify-center gap-2 rounded-xl border border-yellow-500/60 bg-gradient-to-r from-yellow-400 via-amber-300 to-yellow-400 px-5 text-sm font-extrabold text-slate-950 shadow-[0_8px_22px_rgba(250,204,21,0.42)] transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_12px_28px_rgba(234,179,8,0.55)]"
                  >
                    <span>Xem trợ giúp</span>
                    <LuArrowRight className="h-4 w-4" aria-hidden />
                  </Link>
                </div>
              </aside>
            </div>
          </div>
        </div>
      </section>

      {/* Bottom Quick Channels Strip */}
      <section aria-labelledby="channels-title" className="border-t border-blue-100 bg-sky-50/55 py-12 sm:py-16">
        <div className="container-page">
          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
            <div>
              <span className="text-xs font-bold tracking-wider text-blue-600 uppercase">Các kênh tra cứu nhanh</span>
              <h2 id="channels-title" className="mt-1.5 text-2xl font-extrabold tracking-tight text-slate-900">
                Đến đúng nơi bạn cần
              </h2>
            </div>
            <Link
              href="/nganh"
              className="inline-flex items-center gap-1.5 text-sm font-bold text-blue-600 transition-colors hover:text-blue-700 hover:underline"
            >
              Khám phá ngành học <LuArrowRight className="h-4 w-4" aria-hidden />
            </Link>
          </div>

          <div className="mt-7 grid grid-cols-1 gap-4 md:grid-cols-3">
            <Link
              href="/tro-giup"
              className="group rounded-2xl border border-blue-200/80 bg-white p-6 shadow-xs transition-all duration-300 hover:-translate-y-1 hover:border-blue-400 hover:shadow-lg"
            >
              <span className="grid h-11 w-11 place-items-center rounded-xl bg-sky-50 text-blue-600 ring-1 ring-blue-200 transition-all duration-300 group-hover:bg-yellow-400 group-hover:text-slate-950 group-hover:ring-yellow-400">
                <LuCircleHelp className="h-5 w-5" aria-hidden />
              </span>
              <strong className="mt-4 block text-base font-extrabold text-slate-900">Trung tâm trợ giúp</strong>
              <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
                Hướng dẫn sử dụng công cụ tính điểm, gợi ý RIASEC và giải đáp tài khoản.
              </p>
              <span className="mt-4 inline-flex items-center gap-1 text-xs font-bold text-blue-600 group-hover:text-blue-700">
                Xem hướng dẫn <LuArrowUpRight className="h-3.5 w-3.5" aria-hidden />
              </span>
            </Link>

            <Link
              href="/ung-ho/lich-su"
              className="group rounded-2xl border border-blue-200/80 bg-white p-6 shadow-xs transition-all duration-300 hover:-translate-y-1 hover:border-blue-400 hover:shadow-lg"
            >
              <span className="grid h-11 w-11 place-items-center rounded-xl bg-sky-50 text-blue-600 ring-1 ring-blue-200 transition-all duration-300 group-hover:bg-yellow-400 group-hover:text-slate-950 group-hover:ring-yellow-400">
                <LuHandHeart className="h-5 w-5" aria-hidden />
              </span>
              <strong className="mt-4 block text-base font-extrabold text-slate-900">Lịch sử ủng hộ</strong>
              <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
                Kiểm tra trạng thái giao dịch và lấy mã tham chiếu khi cần hỗ trợ.
              </p>
              <span className="mt-4 inline-flex items-center gap-1 text-xs font-bold text-blue-600 group-hover:text-blue-700">
                Xem giao dịch <LuArrowUpRight className="h-3.5 w-3.5" aria-hidden />
              </span>
            </Link>

            <Link
              href="/chuong-trinh"
              className="group rounded-2xl border border-blue-200/80 bg-white p-6 shadow-xs transition-all duration-300 hover:-translate-y-1 hover:border-blue-400 hover:shadow-lg"
            >
              <span className="grid h-11 w-11 place-items-center rounded-xl bg-sky-50 text-blue-600 ring-1 ring-blue-200 transition-all duration-300 group-hover:bg-yellow-400 group-hover:text-slate-950 group-hover:ring-yellow-400">
                <LuBookOpen className="h-5 w-5" aria-hidden />
              </span>
              <strong className="mt-4 block text-base font-extrabold text-slate-900">Thông tin tuyển sinh</strong>
              <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
                Đối chiếu ngành, trường, điểm chuẩn và học phí trước khi đặt câu hỏi.
              </p>
              <span className="mt-4 inline-flex items-center gap-1 text-xs font-bold text-blue-600 group-hover:text-blue-700">
                Tra cứu chương trình <LuArrowUpRight className="h-3.5 w-3.5" aria-hidden />
              </span>
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
