import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import {
  LuArrowUpRight,
  LuCheck,
  LuHeartHandshake,
  LuShieldCheck,
  LuSparkles,
} from "@/components/ui/icons";
import { DonateForm } from "@/components/donate/donate-form";
import { DonateLoadingBar } from "@/components/donate/donate-loading-bar";
import { PublicDonorLedger } from "@/components/donate/public-donor-ledger";
import { Breadcrumb } from "@/components/ui/misc";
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
    title: "Hạ tầng & cơ sở dữ liệu",
    detail: "Duy trì máy chủ, kết nối PostgreSQL ổn định trong mùa cao điểm xét tuyển.",
  },
  {
    title: "Rà soát dữ liệu tuyển sinh",
    detail: "Cập nhật điểm chuẩn, tổ hợp môn và học phí trung bình theo công bố chính thức.",
  },
  {
    title: "Công cụ định hướng miễn phí",
    detail: "Phát triển miễn phí trắc nghiệm RIASEC, Big Five, so sánh trường ngành và Trợ lý AI cho sĩ tử.",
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
    <div className="bg-[#F3F8FF] text-[#041E42]">
      <DonateLoadingBar />

      <section aria-labelledby="donation-appeal-title" className="pt-5 pb-14 sm:pt-7 sm:pb-20">
        <div className="container-page">
          <Breadcrumb items={[{ label: "Trang chủ", href: "/" }, { label: "Ủng hộ Trovio" }]} />

          {/* ALTAVAL SWISS-ALPINE POSTER HERO */}
          <div className="relative isolate mt-3 overflow-hidden rounded-[26px] border-[2.5px] border-[#041E42] bg-[#28A0FA] px-6 py-8 text-white shadow-[6px_6px_0_#041E42] sm:px-9 sm:py-10">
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

            <div className="max-w-3xl">
              <span className="inline-flex items-center gap-2 rounded-full border-[1.5px] border-[#041E42] bg-[#FFF000] px-3.5 py-1 font-display text-xs font-black tracking-[0.12em] text-[#041E42] uppercase shadow-[2px_2px_0_#041E42]">
                <LuHeartHandshake className="h-4 w-4 text-[#041E42]" aria-hidden />
                <span>Chung tay vì cộng đồng học sinh</span>
              </span>

              <h1
                id="donation-appeal-title"
                className="mt-3.5 font-display text-4xl leading-[1.06] font-black tracking-[-0.02em] text-white uppercase sm:text-5xl lg:text-[54px]"
              >
                <span className="text-[#FFF000]">Giữ Trovio luôn mở</span>, miễn phí và chuẩn xác cho mọi sĩ tử.
              </h1>

              <p className="mt-3.5 max-w-2xl text-sm font-medium leading-relaxed text-white/95 sm:text-base">
                Mỗi mùa tuyển sinh, hàng nghìn học sinh cần một nơi tra cứu điểm chuẩn, so sánh trường – ngành và định
                hướng ngành học rõ ràng mà không bị làm phiền bởi quảng cáo. Sự đóng góp tự nguyện của bạn giúp dự án
                tiếp tục vận hành bền vững.
              </p>
            </div>
          </div>

          <div className="mt-9 grid grid-cols-1 items-start gap-8 lg:grid-cols-[minmax(0,0.95fr)_minmax(0,1.05fr)] lg:gap-12">
            <div className="animate-donate-enter grid min-w-0 gap-6">
              <div className="rounded-[24px] border-2 border-[#041E42] bg-white p-5 shadow-[4px_4px_0_#041E42] sm:p-6">
                <span className="inline-flex items-center rounded-full border-[1.5px] border-[#041E42] bg-[#FFF000] px-3 py-0.5 font-display text-xs font-black tracking-wider text-[#041E42] uppercase">
                  Phân bổ nguồn lực
                </span>
                <h2 className="mt-2.5 font-display text-2xl font-black tracking-tight text-[#041E42] uppercase">
                  Khoản ủng hộ được dùng vào việc gì?
                </h2>
                <ul className="mt-4 space-y-2.5">
                  {allocations.map(({ title, detail }) => (
                    <li
                      key={title}
                      className="flex items-start gap-3 rounded-xl border border-[#041E42]/15 bg-[#F3F8FF] p-3.5"
                    >
                      <span className="mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full border border-[#041E42] bg-[#FFF000] text-[#041E42]">
                        <LuCheck className="size-3" aria-hidden />
                      </span>
                      <div className="min-w-0">
                        <strong className="block text-sm font-extrabold text-[#041E42]">{title}</strong>
                        <p className="mt-0.5 text-xs leading-relaxed text-[#354B6B] sm:text-[13px]">{detail}</p>
                      </div>
                    </li>
                  ))}
                </ul>
              </div>

              <figure className="group relative aspect-[16/9] min-h-[220px] w-full overflow-hidden rounded-[24px] border-2 border-[#041E42] bg-[#E8F4FF] shadow-[4px_4px_0_#041E42]">
                <Image
                  src="/images/about/students-planning.webp"
                  alt="Hai học sinh cùng xem thông tin học tập trên máy tính bảng tại khuôn viên trường"
                  fill
                  sizes="(max-width: 767px) 100vw, (max-width: 1280px) 44vw, 540px"
                  className="object-cover object-[59%_45%] transition-transform duration-700 ease-out group-hover:scale-105"
                />
                <figcaption className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#041E42]/92 via-[#041E42]/50 to-transparent px-5 pt-10 pb-4 font-display text-sm font-black tracking-wide text-[#FFF000] uppercase sm:text-base">
                  Thông tin minh bạch hôm nay, lựa chọn vững vàng ngày mai.
                </figcaption>
              </figure>
            </div>

            <div className="animate-donate-enter relative min-w-0 lg:sticky lg:top-24">
              <div className="relative">
                <DonateForm
                  availability={availability}
                  defaultDonorName={user?.name}
                  demoMethods={process.env.DONATION_PAYMENT_DEMO === "true"}
                />
              </div>
              <p className="mx-auto mt-4 flex max-w-lg items-start justify-center gap-2 text-center text-xs font-medium leading-relaxed text-[#354B6B]">
                <LuShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#1582E6]" aria-hidden />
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

      <section aria-labelledby="gratitude-title" className="bg-[#F3F8FF] py-14 sm:py-20">
        <div className="container-page">
          <div className="relative isolate overflow-hidden rounded-[28px] border-[2.5px] border-[#041E42] bg-[#28A0FA] p-7 text-white shadow-[6px_6px_0_#041E42] sm:p-11">
            <svg
              aria-hidden="true"
              viewBox="0 0 1200 420"
              preserveAspectRatio="none"
              className="pointer-events-none absolute inset-0 -z-10 h-full w-full"
            >
              <path d="M 960 0 L 1200 0 L 1200 225 C 1105 220 1020 265 935 340 Z" fill="#FFFFFF" />
              <line x1="720" y1="0" x2="1200" y2="180" stroke="#041E42" strokeWidth="3" />
            </svg>

            <div className="relative z-10 max-w-3xl">
              <span className="inline-flex items-center gap-2 rounded-full border-[1.5px] border-[#041E42] bg-[#FFF000] px-3.5 py-1 font-display text-xs font-black tracking-[0.12em] text-[#041E42] uppercase shadow-[2px_2px_0_#041E42]">
                <LuSparkles className="h-3.5 w-3.5 text-[#041E42]" aria-hidden /> Lời cảm ơn từ đội ngũ Trovio
              </span>
              <h2
                id="gratitude-title"
                className="mt-4 font-display text-3xl leading-[1.06] font-black tracking-[-0.02em] text-white uppercase sm:text-4xl lg:text-[44px]"
              >
                Cảm ơn tất cả mọi người đã tin tưởng, <span className="text-[#FFF000]">ủng hộ và đồng hành</span> cùng Trovio.
              </h2>
              <p className="mt-3.5 text-sm font-medium leading-relaxed text-white/95 sm:text-base">
                Dù là một khoản đóng góp nhỏ tương đương ly cà phê, một phần tiếp sức hạ tầng hay đơn giản là chia sẻ
                Trovio tới bạn bè đang chuẩn bị thi đại học — từng sự quan tâm đều là động lực rất lớn để chúng tôi giữ
                nền tảng sạch đẹp, chính xác và tử tế mỗi ngày.
              </p>
            </div>

            <div className="relative z-10 mt-8 grid grid-cols-1 gap-4 md:grid-cols-3">
              {commitments.map((item) => (
                <div
                  key={item.label}
                  className="rounded-2xl border-2 border-[#041E42] bg-white p-5 text-[#041E42] shadow-[4px_4px_0_#041E42]"
                >
                  <strong className="block font-display text-lg font-black tracking-wide text-[#041E42] uppercase">
                    {item.label}
                  </strong>
                  <p className="mt-1.5 text-xs font-medium leading-relaxed text-[#354B6B] sm:text-[13px]">{item.detail}</p>
                </div>
              ))}
            </div>

            <div className="relative z-10 mt-8 flex flex-col gap-4 border-t-2 border-[#041E42]/20 pt-6 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-sm font-medium text-white">
                Trân trọng cảm ơn, <span className="ml-1 font-extrabold text-[#FFF000]">Đội ngũ phát triển Trovio</span>
              </p>
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                <a
                  href="#dong-gop"
                  className="inline-flex min-h-[48px] items-center justify-center rounded-xl border-2 border-[#041E42] bg-[#FFF000] px-6 font-display text-base font-black tracking-wider text-[#041E42] uppercase shadow-[3px_3px_0_#041E42] transition-all duration-200 hover:-translate-y-0.5 hover:bg-[#041E42] hover:text-[#FFF000]"
                >
                  Gửi thêm đóng góp
                </a>
                <Link
                  href="/lien-he"
                  className="group inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl border-2 border-[#041E42] bg-white px-5 font-display text-base font-black tracking-wider text-[#041E42] uppercase shadow-[3px_3px_0_#041E42] transition-all duration-200 hover:-translate-y-0.5 hover:bg-[#FFF000]"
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
