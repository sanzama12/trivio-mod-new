import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import type { ComponentType, ReactNode } from "react";
import {
  LuArrowRight,
  LuBadgeCheck,
  LuBrainCircuit,
  LuCheck,
  LuChevronDown,
  LuCircleAlert,
  LuCompass,
  LuEye,
  LuFileCheck2,
  LuGraduationCap,
  LuHeartHandshake,
  LuListChecks,
  LuLockKeyhole,
  LuScale,
  LuSearch,
  LuShieldAlert,
  LuSparkles,
  LuTarget,
  LuUsers,
} from "react-icons/lu";
import { AboutBannerCenter, Reveal } from "@/components/about/about-banner-center";
import { AboutTimeline } from "@/components/about/about-timeline";
import { DonateLoadingBar } from "@/components/donate/donate-loading-bar";
import { Breadcrumb } from "@/components/ui/misc";

export const metadata: Metadata = {
  title: "Giới thiệu về Trovio — Nền tảng tra cứu tuyển sinh & hướng nghiệp đại học",
  description:
    "Tìm hiểu sứ mệnh, nguyên tắc minh bạch dữ liệu, bộ 60 câu trắc nghiệm Holland RIASEC và hệ sinh thái tra cứu điểm chuẩn, học phí, so sánh trường ngành miễn phí của Trovio.",
  keywords: [
    "giới thiệu Trovio",
    "hướng nghiệp đại học",
    "tra cứu điểm chuẩn đại học",
    "trắc nghiệm Holland RIASEC",
    "cách tính điểm xét tuyển THPT",
  ],
  alternates: { canonical: "/gioi-thieu" },
  openGraph: {
    title: "Giới thiệu về Trovio — Định hướng đại học minh bạch cho sĩ tử",
    description:
      "Khám phá nguyên tắc minh bạch nguồn dữ liệu, tâm lý chọn ngành và hệ sinh thái công cụ tra cứu tuyển sinh miễn phí của Trovio.",
    url: "/gioi-thieu",
    type: "website",
  },
};

type Icon = ComponentType<{ className?: string; "aria-hidden"?: boolean }>;

const foundations: Array<{ icon: Icon; title: string; description: ReactNode }> = [
  {
    icon: LuTarget,
    title: "Tầm nhìn",
    description:
      "Mọi học sinh Việt Nam — dù ở thành phố hay vùng xa — đều có quyền tiếp cận dữ liệu tuyển sinh rõ nguồn, dễ đối chiếu và không bị dẫn dắt bởi tin đồn.",
  },
  {
    icon: LuSparkles,
    title: "Sứ mệnh",
    description:
      "Tổ chức lại thông tin trường, ngành, tổ hợp, học phí và quy chế xét tuyển thành một hành trình liền mạch giúp sĩ tử tự tin quyết định tương lai.",
  },
  {
    icon: LuGraduationCap,
    title: "Giá trị cốt lõi",
    description: (
      <ul className="space-y-1.5 text-left">
        <li className="flex items-center gap-2">
          <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#57D061]" />
          Minh bạch nguồn gốc và công thức gợi ý
        </li>
        <li className="flex items-center gap-2">
          <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#0F4F50]" />
          Tôn trọng tối đa quyền riêng tư cá nhân
        </li>
        <li className="flex items-center gap-2">
          <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#57D061]" />
          Trao quyền quyết định cuối cho người học
        </li>
        <li className="flex items-center gap-2">
          <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#0F4F50]" />
          Luôn đối chiếu với công bố mới nhất
        </li>
      </ul>
    ),
  },
];

const psychologyInsights: Array<{
  icon: Icon;
  title: string;
  pain: string;
  solution: string;
}> = [
  {
    icon: LuScale,
    title: "1. Quá tải nhận thức & nhiễu thang điểm",
    pain: "Học sinh dễ bị choáng ngợp khi so lẫn điểm thi THPT (thang 30), học bạ, ĐGNL ĐHQG-HN (150) và ĐGNL ĐHQG-HCM (1200).",
    solution: "Trovio tách bạch từng phương thức xét tuyển, quy đổi điểm ưu tiên đúng quy chế và gắn nhãn 'Ước tính' minh bạch khi trường chưa công bố số chính thức.",
  },
  {
    icon: LuBrainCircuit,
    title: "2. Hiệu ứng đám đông & bẫy 'Hồ sơ phẳng'",
    pain: "Nhiều bạn chọn ngành theo xu hướng hoặc làm trắc nghiệm cho điểm 6 nhóm ngang nhau nhưng vẫn bị ép ra kết luận cứng nhắc.",
    solution: "Bộ 60 câu Holland RIASEC phát hiện hồ sơ phẳng và các nhóm đồng điểm; công khai tỷ trọng 45% RIASEC · 35% Khả năng trúng tuyển · 10% Vị trí · 10% Nhóm ngành.",
  },
  {
    icon: LuShieldAlert,
    title: "3. Tâm lý sợ trượt & đặt ngược nguyện vọng",
    pain: "Do sợ rớt đại học, nhiều thí sinh đẩy ngành điểm thấp lên NV1 và vô tình bỏ lỡ ngành mơ ước dù hệ thống xét từ NV1 xuống theo mong muốn thật.",
    solution: "Phân tầng cơ hội An toàn / Vừa sức / Thử sức kèm bộ kiểm tra chiến lược phát hiện thứ tự ngược, thiếu NV An toàn và mô phỏng kéo điểm ±2.",
  },
  {
    icon: LuUsers,
    title: "4. Khoảng cách trao đổi với phụ huynh",
    pain: "Học sinh thường ngại đưa mật khẩu tài khoản cho gia đình nhưng vẫn cần người thân góp ý cho lựa chọn quan trọng.",
    solution: "Link chia sẻ chỉ xem 7 hoặc 30 ngày (/chia-se) thu hồi được bất cứ lúc nào; phụ huynh xem được mức độ an toàn và gửi lời khuyên mà không cần tài khoản.",
  },
];

const products: Array<{
  icon: Icon;
  tag: string;
  title: string;
  description: string;
  href: string;
  label: string;
}> = [
  {
    icon: LuSearch,
    tag: "Dữ liệu thực",
    title: "Tra cứu và so sánh",
    description:
      "Lọc nhanh trường, ngành, chương trình theo khu vực, học phí, tổ hợp và phương thức xét tuyển; đặt tối đa nhiều chương trình cạnh nhau để so điểm chuẩn 3 năm.",
    href: "/chuong-trinh",
    label: "Xem chương trình",
  },
  {
    icon: LuScale,
    tag: "Chuẩn quy chế",
    title: "Đối chiếu điểm",
    description:
      "Tính điểm thi THPT, học bạ, ĐGNL, quy đổi chứng chỉ ngoại ngữ hợp lệ và cộng điểm ưu tiên theo đúng ngưỡng quy chế, rồi phân tầng cơ hội ngay tức thì.",
    href: "/diem-cua-toi",
    label: "Nhập điểm",
  },
  {
    icon: LuCompass,
    tag: "Holland RIASEC",
    title: "Khám phá ngành",
    description:
      "Trắc nghiệm 60 câu hỏi cân bằng 6 nhóm sở thích nghề nghiệp, giải thích rõ 'Vì sao Trovio gợi ý?' thay vì đưa ra một danh sách hộp đen.",
    href: "/trac-nghiem",
    label: "Làm trắc nghiệm",
  },
  {
    icon: LuListChecks,
    tag: "Chiến lược NV",
    title: "Danh sách nguyện vọng",
    description:
      "Lưu, sắp xếp thứ tự mong muốn, kiểm tra xung đột ngân sách/ngành Sư phạm, cân nhắc bằng Ma trận đa tiêu chí (SAW) và chia sẻ với phụ huynh.",
    href: "/da-luu",
    label: "Xem nguyện vọng",
  },
];

const commitments = [
  {
    image: "/images/about/students-guidance.webp",
    alt: "Học sinh thảo luận thông tin tuyển sinh với người hướng dẫn",
    icon: LuFileCheck2,
    title: "Thông tin có nguồn, có ngữ cảnh",
    description: "Ưu tiên đề án và thông báo của trường. Luôn xem năm, phương thức và thang điểm đi kèm dữ liệu.",
    bullets: [
      "Không trộn điểm thi THPT, học bạ và ĐGNL",
      "Ưu tiên nguồn công bố chính thức từ cơ sở đào tạo",
      "Gắn nhãn cảnh báo khi dữ liệu mang tính ước tính",
    ],
  },
  {
    image: "/images/about/students-planning.webp",
    alt: "Học sinh cùng lập kế hoạch nguyện vọng trên máy tính bảng",
    icon: LuEye,
    title: "Gợi ý phải giải thích được",
    description: "Gợi ý nêu rõ các yếu tố đã dùng như sở thích RIASEC, điểm số, khu vực và học phí để bạn tự kiểm chứng.",
    bullets: [
      "Hiển thị lý do từng chương trình được đề xuất",
      "Áp dụng bộ lọc ngân sách & khu vực trước khi xếp hạng",
      "Không cam kết hay dự đoán chắc chắn kết quả đỗ",
    ],
  },
  {
    image: "/images/about/students-campus.webp",
    alt: "Nhóm học sinh khám phá khuôn viên đại học",
    icon: LuLockKeyhole,
    title: "Quyền riêng tư thuộc về người dùng",
    description: "Trovio thu thập tối thiểu thông tin và không bao giờ dùng dữ liệu học sinh cho quảng cáo nhắm mục tiêu.",
    bullets: [
      "Không yêu cầu số điện thoại, ngày sinh hay Facebook",
      "Liên kết chia sẻ có thời hạn và thu hồi bất cứ lúc nào",
      "Tôn trọng Do Not Track và cho phép xóa toàn bộ dữ liệu",
    ],
  },
];

const rules = [
  ["01", "Nguồn chính thức", "Ưu tiên đề án, thông báo và cổng tuyển sinh của cơ sở đào tạo."],
  ["02", "Đúng phương thức", "Chỉ so sánh dữ liệu khi cùng phương thức và cùng thang điểm."],
  ["03", "Có thời điểm", "Thông tin luôn gắn với năm hoặc thời điểm cập nhật có thể xác định."],
  ["04", "Có giải thích", "Gợi ý nêu tiêu chí và giới hạn để người dùng tự kiểm chứng."],
  ["05", "Người học quyết định", "Trovio hỗ trợ thu hẹp lựa chọn, không đăng ký hay quyết định thay bạn."],
] as const;

const aboutFaqs = [
  {
    question: "Trovio là gì và phù hợp với ai?",
    answer:
      "Trovio là nền tảng tra cứu thông tin tuyển sinh đại học và định hướng nghề nghiệp miễn phí, phục vụ học sinh THPT, thí sinh tự do và phụ huynh tại Việt Nam trong quá trình tìm trường, chọn ngành và sắp xếp nguyện vọng.",
  },
  {
    question: "Các công cụ trên Trovio có mất phí hay bắt buộc đăng nhập không?",
    answer:
      "Toàn bộ công cụ cốt lõi gồm tra cứu trường, ngành, tính điểm xét tuyển, trắc nghiệm Holland RIASEC 60 câu và so sánh trường/ngành đều mở miễn phí và có thể sử dụng ngay không cần đăng nhập.",
  },
  {
    question: "Trovio tách bạch dữ liệu giữa các phương thức xét tuyển như thế nào?",
    answer:
      "Mọi ngưỡng điểm trên Trovio đều gắn liền với năm công bố, phương thức xét tuyển (THPT, học bạ, ĐGNL) và tổ hợp môn cụ thể, không trộn lẫn các thang điểm khác nhau và luôn hiển thị nhãn cảnh báo khi thông tin mang tính ước tính.",
  },
  {
    question: "Kết quả gợi ý ngành và đánh giá nguyện vọng có đảm bảo trúng tuyển không?",
    answer:
      "Không. Trovio cung cấp thông tin đối chiếu minh bạch để hỗ trợ bạn thu hẹp lựa chọn và kiểm tra thứ tự nguyện vọng; quyết định cuối cùng và kết quả trúng tuyển phụ thuộc quy chế chính thức từng năm của Bộ GD&ĐT và cơ sở đào tạo.",
  },
] as const;

const aboutJsonLd = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "AboutPage",
      name: "Giới thiệu về Trovio",
      url: "https://triovo.vn/gioi-thieu",
      description:
        "Thông tin tổng quan về sứ mệnh, nguyên tắc minh bạch dữ liệu và bộ công cụ định hướng tuyển sinh đại học Trovio.",
    },
    {
      "@type": "Organization",
      name: "Trovio",
      url: "https://triovo.vn",
      description: "Nền tảng tra cứu thông tin tuyển sinh đại học, điểm chuẩn, học phí và hướng nghiệp tại Việt Nam.",
    },
    {
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Trang chủ", item: "https://triovo.vn/" },
        { "@type": "ListItem", position: 2, name: "Giới thiệu", item: "https://triovo.vn/gioi-thieu" },
      ],
    },
    {
      "@type": "FAQPage",
      mainEntity: aboutFaqs.map((item) => ({
        "@type": "Question",
        name: item.question,
        acceptedAnswer: {
          "@type": "Answer",
          text: item.answer,
        },
      })),
    },
  ],
};

function SectionBand({
  label,
  title,
  description,
  headingId,
}: {
  label: string;
  title: string;
  description?: string;
  headingId?: string;
}) {
  return (
    <header className="mx-auto flex max-w-2xl flex-col items-center">
      <div className="rounded-t-xl border border-b-0 border-[#57D061] bg-[#E8FAE8] px-4 py-1 text-xs font-extrabold tracking-wider text-[#287E29] uppercase">
        {label}
      </div>
      <div className="flex w-full items-center gap-4 border-t-2 border-[#073A3B] pt-4">
        <h2
          id={headingId}
          className="mx-auto text-center text-2xl font-extrabold tracking-[-.02em] text-[#073A3B] uppercase sm:text-4xl"
        >
          {title}
        </h2>
      </div>
      {description && <p className="mx-auto mt-3 max-w-3xl text-center text-sm leading-7 text-slate-600 sm:text-base">{description}</p>}
    </header>
  );
}

export default function AboutPage() {
  return (
    <div className="relative isolate min-h-screen bg-[#f4fbfb] text-slate-900">
      {/* Ảnh nền huyền ảo toàn trang (giữ độ sáng dịu cho văn bản và thẻ kính mờ đọc rõ) */}
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
        <Image
          src="/images/about/about-ethereal-bg.jpg"
          alt=""
          fill
          priority
          sizes="100vw"
          className="object-cover object-center opacity-85"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-white/45 via-white/30 to-[#f3f9fa]/65" />
      </div>

      <DonateLoadingBar />
      <div className="h-1.5 bg-gradient-to-r from-[#57D061] via-[#96D962] to-[#FF6531]" aria-hidden />

      <div>
        <div className="container-page pt-6">
          <Breadcrumb items={[{ label: "Trang chủ", href: "/" }, { label: "Giới thiệu" }]} />
        </div>

        <AboutBannerCenter />

        <main className="container-page pb-20">
          {/* Tiêu đề SEO H1 & Tổng quan dự án */}
          <Reveal>
            <section className="pt-14 sm:pt-16" aria-labelledby="about-h1-title">
              <header className="mx-auto max-w-4xl text-center">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-[#C9F7CE] bg-[#E8FAE8]/90 px-3.5 py-1 text-xs font-extrabold tracking-wider text-[#287E29] uppercase backdrop-blur-xs">
                  <LuSparkles className="size-3.5" aria-hidden /> Về nền tảng Trovio
                </span>
                <h1
                  id="about-h1-title"
                  className="mt-4 text-3xl leading-[1.2] font-extrabold tracking-tight text-[#073A3B] sm:text-4xl lg:text-[42px]"
                >
                  Giới thiệu Trovio — Cổng thông tin tuyển sinh đại học &amp; hướng nghiệp minh bạch
                </h1>
              </header>

              <div className="mx-auto mt-7 max-w-4xl space-y-4 rounded-[24px] border border-white/80 bg-white/85 p-6 text-[15px] leading-8 text-slate-700 shadow-[0_14px_38px_rgba(7,58,59,0.06)] ring-1 ring-[#CFDFE2]/80 backdrop-blur-md sm:p-8 sm:text-base">
                <p>
                  <strong className="text-[#073A3B]">Trovio</strong> là cổng định hướng đại học được xây dựng trên kiến
                  trúc Next.js và PostgreSQL phân lớp, giúp học sinh THPT và phụ huynh tra cứu chương trình đào tạo, tính
                  điểm theo nhiều phương thức xét tuyển, khám phá sở thích nghề nghiệp Holland RIASEC và kiểm tra chiến
                  lược sắp xếp nguyện vọng tại một nơi duy nhất.
                </p>
                <p>
                  Thay vì hiển thị những con số rời rạc dễ gây hiểu nhầm, mọi dữ liệu trên Trovio đều tách bạch rõ ràng
                  theo trường, ngành, năm công bố, tổ hợp môn và thang điểm. Các công cụ cốt lõi đều mở miễn phí và
                  không bắt buộc đăng nhập mới sử dụng được.
                </p>
              </div>

              <div className="mt-12">
                <SectionBand label="Giá trị cốt lõi" title="Tầm nhìn, sứ mệnh & nguyên tắc" />
              </div>

              <div className="mt-8 grid gap-5 md:grid-cols-3">
                {foundations.map(({ icon: Icon, title, description }) => (
                  <article
                    key={title}
                    className="group flex min-h-[21rem] flex-col items-center rounded-[2rem] border border-white/85 bg-white/88 p-7 text-center shadow-xs ring-1 ring-[#CFDFE2]/80 backdrop-blur-md transition-all duration-300 hover:-translate-y-1 hover:border-[#57D061] hover:bg-white hover:shadow-lg"
                  >
                    <h3 className="text-2xl font-black text-[#073A3B]">{title}</h3>
                    <div className="mt-7 flex size-22 items-center justify-center rounded-3xl border border-[#C9F7CE] bg-[#F4FFF4] text-[#0F4F50] shadow-xs transition-all duration-300 group-hover:scale-105 group-hover:border-[#41A336] group-hover:bg-[#57D061] group-hover:text-[#073A3B]">
                      <Icon className="size-10" aria-hidden />
                    </div>
                    <div className="mt-7 text-sm leading-6 text-slate-600">{description}</div>
                  </article>
                ))}
              </div>
            </section>
          </Reveal>

          {/* Tâm lý người dùng mùa tuyển sinh */}
          <Reveal>
            <section className="pt-16 sm:pt-20">
              <SectionBand
                label="Tâm lý học"
                title="Hiểu tâm lý sĩ tử trước giờ G"
                description="Mỗi tính năng của Trovio đều xuất phát từ một rào cản tâm lý có thật của học sinh và phụ huynh khi đối mặt với kỳ xét tuyển."
              />

              <div className="mt-10 grid gap-5 md:grid-cols-2">
                {psychologyInsights.map(({ icon: Icon, title, pain, solution }) => (
                  <article
                    key={title}
                    className="group rounded-[20px] border border-[#CFDFE2] bg-white p-6 shadow-xs transition-all duration-300 hover:-translate-y-1 hover:border-[#57D061] hover:shadow-lg"
                  >
                    <div className="flex items-start gap-4">
                      <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl border border-[#C9F7CE] bg-[#F4FFF4] text-[#0F4F50] transition-all duration-300 group-hover:border-[#41A336] group-hover:bg-[#57D061] group-hover:text-[#073A3B]">
                        <Icon className="size-6" aria-hidden />
                      </span>
                      <h3 className="pt-1 text-lg font-extrabold text-[#073A3B]">{title}</h3>
                    </div>

                    <div className="mt-4 space-y-3 text-sm leading-relaxed">
                      <p className="rounded-xl bg-[#F3F9FA] p-3 text-slate-600">
                        <strong className="text-[#073A3B]">Thực tế tâm lý: </strong>
                        {pain}
                      </p>
                      <p className="rounded-xl border border-[#C9F7CE] bg-[#F7FFF0] p-3 text-slate-700">
                        <strong className="text-[#287E29]">Cách Trovio giải quyết: </strong>
                        {solution}
                      </p>
                    </div>
                  </article>
                ))}
              </div>
            </section>
          </Reveal>

          {/* Trovio có gì? */}
          <Reveal>
            <section className="pt-16 sm:pt-20">
              <SectionBand
                label="Công cụ"
                title="Trovio có gì?"
                description="Hệ sinh thái tra cứu, đối chiếu điểm, trắc nghiệm hướng nghiệp và kiểm tra chiến lược nguyện vọng ở cùng một nơi."
              />
              <div className="mt-10 grid gap-6 lg:grid-cols-2">
                {products.map(({ icon: Icon, tag, title, description, href, label }) => (
                  <article
                    key={title}
                    className="group grid gap-5 rounded-[20px] border border-[#CFDFE2] bg-white p-6 shadow-xs transition-all duration-300 hover:-translate-y-1 hover:border-[#57D061] hover:shadow-lg sm:grid-cols-[7.5rem_1fr] sm:items-start"
                  >
                    <div className="flex aspect-square w-28 items-center justify-center rounded-2xl bg-gradient-to-br from-[#073A3B] to-[#0F4F50] p-2.5 shadow-sm transition-transform duration-300 group-hover:scale-105 sm:w-full">
                      <div className="flex size-full flex-col items-center justify-center rounded-xl bg-white text-[#0F4F50]">
                        <Icon className="size-9" aria-hidden />
                        <span className="mt-1.5 rounded-full bg-[#E8FAE8] px-2 py-0.5 text-[10px] font-extrabold tracking-wide text-[#287E29] uppercase">
                          {tag}
                        </span>
                      </div>
                    </div>
                    <div className="min-w-0">
                      <h3 className="text-xl font-black text-[#073A3B] sm:text-2xl">{title}</h3>
                      <p className="mt-2.5 text-sm leading-7 text-slate-600">{description}</p>
                      <Link
                        href={href}
                        className="mt-4 inline-flex items-center gap-2 rounded-xl border border-[#41A336] bg-[#57D061] px-4 py-2 text-xs font-extrabold text-[#073A3B] transition-all duration-200 hover:-translate-y-0.5 hover:bg-[#49BA52]"
                      >
                        {label} <LuArrowRight className="size-4" aria-hidden />
                      </Link>
                    </div>
                  </article>
                ))}
              </div>
            </section>
          </Reveal>

          {/* Lịch sử phát triển */}
          <section className="pt-16 sm:pt-20">
            <AboutTimeline />
          </section>

          {/* Nguyên tắc trình bày dữ liệu */}
          <Reveal>
            <section className="pt-16 sm:pt-20">
              <SectionBand label="Nguyên tắc" title="Cách Trovio trình bày dữ liệu" />
              <div className="mt-10 space-y-12 sm:space-y-16">
                {commitments.map(({ image, alt, icon: Icon, title, description, bullets }, index) => (
                  <article key={title} className="grid items-center gap-7 lg:grid-cols-2 lg:gap-14">
                    <div className={index % 2 ? "lg:order-2" : undefined}>
                      <div className="rounded-[2.2rem] border border-[#CFDFE2] bg-white p-3.5 shadow-[0_20px_45px_-28px_rgba(7,58,59,0.22)]">
                        <div className="relative aspect-[16/10] overflow-hidden rounded-[1.75rem]">
                          <Image src={image} alt={alt} fill sizes="(max-width: 1024px) 100vw, 50vw" className="object-cover" />
                        </div>
                      </div>
                    </div>
                    <div className={index % 2 ? "lg:order-1" : undefined}>
                      <div className="flex items-stretch overflow-hidden rounded-2xl border border-[#CFDFE2] bg-[#F3F9FA] shadow-xs">
                        <div className="flex w-20 shrink-0 items-center justify-center bg-gradient-to-br from-[#073A3B] to-[#0F4F50] text-[#96D962]">
                          <Icon className="size-9" aria-hidden />
                        </div>
                        <h3 className="flex items-center px-5 py-4 text-xl font-black text-[#073A3B] sm:text-2xl">{title}</h3>
                      </div>
                      <p className="mt-5 text-sm leading-7 text-slate-600 sm:text-base">{description}</p>
                      <ul className="mt-4 space-y-2.5">
                        {bullets.map((bullet) => (
                          <li key={bullet} className="flex gap-2.5 text-sm text-slate-700">
                            <LuCheck className="mt-0.5 size-4 shrink-0 text-[#287E29]" aria-hidden /> {bullet}
                          </li>
                        ))}
                      </ul>
                    </div>
                  </article>
                ))}
              </div>
            </section>
          </Reveal>

          {/* Quy tắc thông tin */}
          <Reveal>
            <section className="pt-16 sm:pt-20">
              <SectionBand
                label="Dữ liệu"
                title="Quy tắc thông tin"
                description="Năm nguyên tắc bất biến để đọc và đối chiếu thông tin tuyển sinh."
              />
              <ol className="mt-9 grid gap-3.5 md:grid-cols-5">
                {rules.map(([number, title, description]) => (
                  <li
                    key={number}
                    className="group rounded-[20px] border border-[#CFDFE2] bg-white p-5 shadow-xs transition-all duration-300 hover:-translate-y-1 hover:border-[#57D061] hover:shadow-md"
                  >
                    <span className="inline-block rounded-lg bg-[#E8FAE8] px-2.5 py-0.5 text-xl font-black text-[#287E29] transition-colors group-hover:bg-[#57D061] group-hover:text-[#073A3B]">
                      {number}
                    </span>
                    <h3 className="mt-3 font-black text-[#073A3B]">{title}</h3>
                    <p className="mt-2 text-sm leading-6 text-slate-600">{description}</p>
                  </li>
                ))}
              </ol>

              <div className="mt-6 grid gap-4 rounded-2xl border border-[#FCD9C4] bg-[#FFF8F4] p-5 sm:grid-cols-[auto_1fr_auto] sm:items-center sm:p-6">
                <div className="flex size-12 items-center justify-center rounded-xl bg-[#FF6531] text-white">
                  <LuCircleAlert className="size-6" aria-hidden />
                </div>
                <div>
                  <h3 className="font-black text-[#073A3B]">Giới hạn cần biết</h3>
                  <p className="mt-1 text-sm leading-6 text-slate-700">
                    Điểm chuẩn, học phí và phương thức có thể thay đổi sau thời điểm cập nhật. Trovio không cam kết kết
                    quả tuyển sinh và không phải cổng đăng ký chính thức.
                  </p>
                </div>
                <Link
                  href="/dieu-khoan"
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#CFDFE2] bg-white px-4 text-sm font-bold text-[#073A3B] transition hover:border-[#57D061] hover:bg-[#F7FFF0]"
                >
                  Đọc đầy đủ <LuArrowRight className="size-4" aria-hidden />
                </Link>
              </div>
            </section>
          </Reveal>

          {/* Câu hỏi thường gặp chuẩn SEO FAQPage */}
          <Reveal>
            <section className="pt-16 sm:pt-20" aria-labelledby="about-faq-title">
              <SectionBand
                headingId="about-faq-title"
                label="Giải đáp nhanh"
                title="Câu hỏi thường gặp về Trovio"
                description="Tổng hợp những thắc mắc phổ biến về dữ liệu tuyển sinh, quyền riêng tư và cách sử dụng các công cụ định hướng."
              />
              <div className="mx-auto mt-8 max-w-4xl space-y-3">
                {aboutFaqs.map((faq) => (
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
          </Reveal>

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
                    <LuBadgeCheck className="size-4 text-[#96D962]" aria-hidden /> Có thể bắt đầu không cần tài khoản
                  </div>
                  <h2 className="mt-3.5 max-w-3xl text-2xl font-black tracking-tight sm:text-3xl">
                    Tìm chương trình, khám phá tâm lý nghề nghiệp và đối chiếu điểm trước khi chọn.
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
                    href="/ung-ho"
                    className="inline-flex min-h-[48px] items-center gap-2 rounded-xl border border-white/25 bg-white/10 px-5 text-sm font-bold text-white transition-all duration-200 hover:border-white/50 hover:bg-white/20"
                  >
                    <LuHeartHandshake className="size-4 text-[#96D962]" aria-hidden /> Ủng hộ Trovio
                  </Link>
                </div>
              </div>
            </div>
          </section>
        </main>
      </div>

      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(aboutJsonLd).replace(/</g, "\\u003c") }}
      />
    </div>
  );
}
