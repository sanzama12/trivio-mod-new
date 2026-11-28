import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import {
  LuArrowUpRight,
  LuBookOpenCheck,
  LuChevronRight,
  LuCompass,
  LuHeartHandshake,
  LuServer,
  LuShieldCheck,
  LuSparkles,
} from "react-icons/lu";
import { DonateForm } from "@/components/donate/donate-form";
import { DonateGratitude3DBg } from "@/components/donate/donate-gratitude-3d-bg";
import { DonateLoadingBar } from "@/components/donate/donate-loading-bar";
import { PublicDonorLedger } from "@/components/donate/public-donor-ledger";
import { donationService } from "@/services/donation.service";
import { getDonationPaymentAvailability } from "@/services/donation-payment.service";
import { getCurrentUser } from "@/lib/auth";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Ủng hộ Trovio",
  description: "Đồng hành cùng Trovio giữ công cụ tra cứu tuyển sinh và hướng nghiệp miễn phí cho học sinh Việt Nam.",
};

const allocations = [
  {
    icon: LuServer,
    title: "Hạ tầng & cơ sở dữ liệu",
    detail: "Duy trì máy chủ, kết nối PostgreSQL ổn định trong mùa cao điểm xét tuyển.",
  },
  {
    icon: LuBookOpenCheck,
    title: "Rà soát dữ liệu tuyển sinh",
    detail: "Cập nhật điểm chuẩn, tổ hợp môn và học phí theo công bố chính thức.",
  },
  {
    icon: LuCompass,
    title: "Công cụ định hướng miễn phí",
    detail: "Mở rộng trắc nghiệm RIASEC, tính điểm và sắp xếp nguyện vọng cho sĩ tử.",
  },
];

const commitments = [
  { label: "Minh bạch đối soát", detail: "Mọi giao dịch thành công đều được xác thực tự động và công khai." },
  { label: "Không quảng cáo rác", detail: "Giữ trải nghiệm tập trung, sạch sẽ cho học sinh và phụ huynh." },
  { label: "Miễn phí trọn vẹn", detail: "Các công cụ cốt lõi luôn mở không giới hạn cho mọi thí sinh." },
];

export default async function DonatePage() {
  const [donors, summary, user] = await Promise.all([
    donationService.getAllPublicDonors(),
    donationService.getPublicSummary(),
    getCurrentUser(),
  ]);
  const availability = getDonationPaymentAvailability();

  return (
    <div className="bg-white text-slate-900">
      <DonateLoadingBar />

      <section
        aria-labelledby="donation-appeal-title"
        className="relative overflow-hidden bg-gradient-to-b from-sky-100/65 via-blue-50/45 to-white pb-14 sm:pb-20"
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 -left-24 h-80 w-80 rounded-full bg-sky-300/30 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute top-16 right-0 h-96 w-96 rounded-full bg-yellow-300/25 blur-3xl"
        />

        <div className="container-page relative">
          <nav className="flex items-center gap-2 pt-6 text-xs text-slate-500 sm:text-sm" aria-label="Đường dẫn">
            <Link href="/" className="transition-colors hover:text-blue-600">
              Trang chủ
            </Link>
            <LuChevronRight className="h-3.5 w-3.5 text-slate-400" aria-hidden />
            <span aria-current="page" className="font-semibold text-slate-900">
              Ủng hộ Trovio
            </span>
          </nav>

          <div className="mt-8 grid grid-cols-1 items-start gap-9 lg:grid-cols-[minmax(0,0.96fr)_minmax(0,1.04fr)] lg:gap-14">
            <div className="animate-donate-enter grid min-w-0 gap-6">
              <div>
                <span className="inline-flex items-center gap-2 rounded-full border border-yellow-300 bg-yellow-50 px-3.5 py-1.5 text-xs font-bold text-slate-900 shadow-xs">
                  <span className="relative flex h-2.5 w-2.5" aria-hidden="true">
                    <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-yellow-400 opacity-80" />
                    <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-yellow-400 ring-2 ring-yellow-200" />
                  </span>
                  <LuHeartHandshake className="h-4 w-4 text-blue-600" aria-hidden />
                  <span>Chung tay vì cộng đồng học sinh</span>
                </span>

                <h1
                  id="donation-appeal-title"
                  className="mt-4 text-3xl leading-[1.16] font-extrabold tracking-tight text-slate-900 sm:text-4xl lg:text-[42px]"
                >
                  Giữ Trovio luôn mở, miễn phí và chuẩn xác cho mọi sĩ tử.
                </h1>

                <p className="mt-4 max-w-[60ch] text-base leading-relaxed text-slate-600">
                  Mỗi mùa tuyển sinh, hàng nghìn học sinh cần một nơi tra cứu điểm chuẩn, tính điểm xét tuyển và định
                  hướng ngành học rõ ràng mà không bị làm phiền bởi quảng cáo. Sự đóng góp tự nguyện của bạn giúp dự án
                  tiếp tục vận hành bền vững.
                </p>
              </div>

              <div className="rounded-2xl border border-blue-200/80 bg-white/95 p-5 shadow-sm backdrop-blur-xs sm:p-6">
                <h2 className="text-sm font-extrabold tracking-tight text-slate-900 sm:text-base">
                  Khoản ủng hộ được dùng vào việc gì?
                </h2>
                <ul className="mt-3 divide-y divide-blue-50">
                  {allocations.map(({ icon: Icon, title, detail }) => (
                    <li
                      key={title}
                      className="group flex items-start gap-3.5 rounded-xl px-2 py-3.5 transition-colors duration-200 hover:bg-sky-50/75"
                    >
                      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-blue-50 text-blue-600 ring-1 ring-blue-200/80 transition-all duration-300 group-hover:scale-105 group-hover:bg-yellow-400 group-hover:text-slate-950 group-hover:ring-yellow-400">
                        <Icon className="h-5 w-5" aria-hidden />
                      </span>
                      <div className="min-w-0">
                        <strong className="block text-sm font-bold text-slate-900">{title}</strong>
                        <p className="mt-0.5 text-xs leading-relaxed text-slate-600 sm:text-[13px]">{detail}</p>
                      </div>
                    </li>
                  ))}
                </ul>
              </div>

              <figure className="group relative aspect-[16/9] min-h-[220px] w-full overflow-hidden rounded-2xl border border-blue-200/80 bg-sky-100 shadow-sm">
                <Image
                  src="/images/about/students-planning.webp"
                  alt="Hai học sinh cùng xem thông tin học tập trên máy tính bảng tại khuôn viên trường"
                  fill
                  sizes="(max-width: 767px) 100vw, (max-width: 1280px) 44vw, 540px"
                  className="object-cover object-[59%_45%] transition-transform duration-700 ease-out group-hover:scale-105"
                />
                <figcaption className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-slate-950/85 via-slate-950/35 to-transparent px-5 pt-10 pb-4 text-xs font-semibold text-white sm:text-sm">
                  Thông tin minh bạch hôm nay, lựa chọn vững vàng ngày mai.
                </figcaption>
              </figure>
            </div>

            <div className="animate-donate-enter relative min-w-0 lg:sticky lg:top-24">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -inset-2 rounded-3xl bg-gradient-to-tr from-sky-300/40 via-blue-200/30 to-yellow-300/35 opacity-80 blur-2xl"
              />
              <div className="relative">
                <DonateForm
                  availability={availability}
                  defaultDonorName={user?.name}
                  demoMethods={process.env.DONATION_PAYMENT_DEMO === "true"}
                />
              </div>
              <p className="mx-auto mt-3.5 flex max-w-lg items-start justify-center gap-2 text-center text-xs leading-relaxed text-slate-500">
                <LuShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-blue-600" aria-hidden />
                <span>
                  Đóng góp hoàn toàn tự nguyện. Hệ thống tự động đối chiếu giao dịch thực tế và bảo vệ tên người ủng hộ
                  trên bảng công khai.
                </span>
              </p>
            </div>
          </div>
        </div>
      </section>

      <PublicDonorLedger donors={donors} summary={summary} />

      <section aria-labelledby="gratitude-title" className="bg-white py-14 sm:py-20">
        <div className="container-page">
          <div className="relative overflow-hidden rounded-3xl border border-blue-400/30 bg-gradient-to-br from-[#1d4ed8] via-[#2563eb] to-[#0284c7] p-7 text-white shadow-[0_24px_60px_rgba(37,99,235,0.25)] sm:p-12">
            {/* Subtle generated artwork blend + atmospheric glows in background (zero layout shift) */}
            <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
              <Image
                src="/images/donate/thank-you-banner.webp"
                alt=""
                fill
                sizes="(max-width: 1280px) 100vw, 1200px"
                className="object-cover object-right opacity-22 mix-blend-screen [mask-image:radial-gradient(ellipse_at_78%_35%,black_15%,transparent_72%)]"
              />
              <div className="absolute -top-24 -right-24 h-80 w-80 rounded-full bg-yellow-300/25 blur-3xl" />
              <div className="absolute -bottom-24 -left-24 h-72 w-72 rounded-full bg-sky-300/25 blur-3xl" />
            </div>

            {/* Live ethereal 3D WebGL scene floating unobtrusively behind the banner copy */}
            <DonateGratitude3DBg />

            <div className="relative z-10 max-w-3xl">
              <span className="inline-flex items-center gap-2 rounded-full border border-yellow-300/50 bg-yellow-400/20 px-3.5 py-1.5 text-xs font-bold text-yellow-200 backdrop-blur-xs">
                <LuSparkles className="h-3.5 w-3.5 text-yellow-300" aria-hidden /> Lời cảm ơn từ đội ngũ Trovio
              </span>
              <h2
                id="gratitude-title"
                className="mt-4 font-serif text-2xl leading-snug font-bold text-white drop-shadow-[0_2px_12px_rgba(15,23,42,0.22)] sm:text-3xl lg:text-4xl"
              >
                Cảm ơn tất cả mọi người đã tin tưởng, ủng hộ và đi cùng Trovio.
              </h2>
              <p className="mt-3.5 text-sm leading-relaxed text-blue-50/95 sm:text-base">
                Dù là một khoản đóng góp nhỏ tương đương ly cà phê, một phần tiếp sức hạ tầng hay đơn giản là chia sẻ
                Trovio tới bạn bè đang chuẩn bị thi đại học — từng sự quan tâm đều là động lực rất lớn để chúng tôi giữ
                nền tảng sạch đẹp, chính xác và tử tế mỗi ngày.
              </p>
            </div>

            <div className="relative z-10 mt-8 grid grid-cols-1 gap-3.5 md:grid-cols-3">
              {commitments.map((item) => (
                <div
                  key={item.label}
                  className="rounded-2xl border border-white/20 bg-white/10 p-5 backdrop-blur-md transition-all duration-300 hover:-translate-y-1 hover:border-yellow-300/70 hover:bg-white/15"
                >
                  <strong className="block text-sm font-bold text-yellow-200 sm:text-[15px]">{item.label}</strong>
                  <p className="mt-1.5 text-xs leading-relaxed text-blue-50/90 sm:text-[13px]">{item.detail}</p>
                </div>
              ))}
            </div>

            <div className="relative z-10 mt-8 flex flex-col gap-4 border-t border-white/20 pt-6 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-sm text-blue-100">
                Trân trọng cảm ơn, <span className="ml-1 font-bold text-white">Đội ngũ phát triển Trovio</span>
              </p>
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                <a
                  href="#dong-gop"
                  className="inline-flex min-h-[48px] items-center justify-center rounded-xl border border-yellow-500/60 bg-gradient-to-r from-yellow-400 via-amber-300 to-yellow-400 px-6 text-sm font-extrabold text-slate-950 shadow-[0_10px_28px_rgba(250,204,21,0.45)] transition-all duration-200 hover:-translate-y-0.5 hover:from-yellow-300 hover:to-amber-300 hover:shadow-[0_14px_34px_rgba(234,179,8,0.6)] active:translate-y-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-yellow-300"
                >
                  Gửi thêm đóng góp
                </a>
                <Link
                  href="/lien-he"
                  className="group inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl border border-white/30 bg-white/10 px-5 text-sm font-bold text-white transition-all duration-200 hover:border-white/55 hover:bg-white/20 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-yellow-300"
                >
                  <span>Đồng hành bằng cách khác</span>
                  <LuArrowUpRight
                    className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                    aria-hidden
                  />
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
