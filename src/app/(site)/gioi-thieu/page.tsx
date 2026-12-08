import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import type { ComponentType, ReactNode } from "react";
import {
  LuArrowRight,
  LuBadgeCheck,
  LuChartSpline,
  LuCheck,
  LuChevronDown,
  LuEye,
  LuFileCheck2,
  LuHeartHandshake,
  LuListChecks,
  LuLockKeyhole,
  LuRocket,
  LuScale,
  LuShieldCheck,
  PhCompassRose,
  type PremiumIcon,
} from "@/components/ui/icons";
import { AboutBannerCenter, Reveal } from "@/components/about/about-banner-center";
import { AboutTimeline } from "@/components/about/about-timeline";
import { Breadcrumb } from "@/components/ui/misc";
import { getSiteUrl, serializeJsonLd } from "@/lib/site-seo";

export const metadata: Metadata = {
  title: "Giới thiệu Trovio — Tra cứu điểm chuẩn đại học, học phí & hướng nghiệp",
  description:
    "Giới thiệu Trovio — cổng tra cứu điểm chuẩn đại học, học phí, mã ngành, so sánh trường đại học và trắc nghiệm hướng nghiệp Holland RIASEC miễn phí cho học sinh Việt Nam.",
  keywords: [
    "giới thiệu Trovio",
    "tra cứu điểm chuẩn đại học",
    "học phí các trường đại học",
    "trắc nghiệm hướng nghiệp Holland RIASEC",
    "so sánh trường đại học và ngành học",
  ],
  alternates: { canonical: "/gioi-thieu" },
  openGraph: {
    title: "Giới thiệu Trovio — Nền tảng tra cứu điểm chuẩn & hướng nghiệp đại học",
    description:
      "Tìm hiểu sứ mệnh minh bạch dữ liệu tuyển sinh, bộ trắc nghiệm hướng nghiệp Holland RIASEC và hệ sinh thái tra cứu điểm chuẩn, học phí miễn phí của Trovio.",
    url: "/gioi-thieu",
    type: "website",
  },
};

type Icon = ComponentType<{ className?: string; "aria-hidden"?: boolean }>;

const foundations: Array<{
  accentBar: string;
  badgeClass: string;
  icon: PremiumIcon;
  title: string;
  description: ReactNode;
}> = [
    {
      accentBar: "bg-[#28A0FA]",
      badgeClass: "bg-[#28A0FA] text-white",
      icon: PhCompassRose,
      title: "Tầm nhìn",
      description:
        "Mọi học sinh Việt Nam — dù ở thành phố hay vùng xa — đều có quyền tiếp cận dữ liệu tuyển sinh rõ nguồn, dễ đối chiếu và không bị dẫn dắt bởi tin đồn.",
    },
    {
      accentBar: "bg-[#FFF000]",
      badgeClass: "bg-[#FFF000] text-[#041E42]",
      icon: LuRocket,
      title: "Sứ mệnh",
      description:
        "Tổ chức lại thông tin trường, ngành, tổ hợp, học phí và quy chế xét tuyển thành một hành trình liền mạch giúp sĩ tử tự tin quyết định tương lai.",
    },
    {
      accentBar: "bg-[#041E42]",
      badgeClass: "bg-[#041E42] text-[#FFF000]",
      icon: LuShieldCheck,
      title: "Giá trị cốt lõi",
      description: (
        <ul className="space-y-2 text-left">
          <li className="flex items-start gap-2.5">
            <LuCheck className="mt-1 size-4 shrink-0 text-[#1582E6]" aria-hidden />
            <span>Minh bạch nguồn gốc và công thức gợi ý</span>
          </li>
          <li className="flex items-start gap-2.5">
            <LuCheck className="mt-1 size-4 shrink-0 text-[#1582E6]" aria-hidden />
            <span>Tôn trọng tối đa quyền riêng tư cá nhân</span>
          </li>
          <li className="flex items-start gap-2.5">
            <LuCheck className="mt-1 size-4 shrink-0 text-[#1582E6]" aria-hidden />
            <span>Trao quyền quyết định cuối cho người học</span>
          </li>
          <li className="flex items-start gap-2.5">
            <LuCheck className="mt-1 size-4 shrink-0 text-[#1582E6]" aria-hidden />
            <span>Luôn đối chiếu với công bố mới nhất</span>
          </li>
        </ul>
      ),
    },
  ];

const psychologyInsights: Array<{
  step: string;
  title: string;
  pain: string;
  solution: string;
}> = [
    {
      step: "01",
      title: "Quá tải thông tin & nhầm lẫn phương thức",
      pain: "Học sinh dễ bị rối khi thông tin điểm chuẩn thi tốt nghiệp THPT, xét học bạ và học phí nằm rải rác ở nhiều nguồn không thống nhất.",
      solution:
        "Trovio chuẩn hóa dữ liệu theo từng phương thức xét tuyển (Điểm thi THPT và Xét học bạ thang 30), tính học phí trung bình minh bạch và gắn nhãn “Ước tính” rõ ràng khi chờ số liệu chính thức.",
    },
    {
      step: "02",
      title: "Hiệu ứng đám đông & bẫy hồ sơ phẳng",
      pain: "Nhiều bạn chọn ngành theo xu hướng hoặc làm trắc nghiệm cho điểm các nhóm ngang nhau nhưng vẫn bị ép ra kết luận cứng nhắc.",
      solution:
        "Bài trắc nghiệm hướng nghiệp Holland RIASEC (O*NET 60 câu) phát hiện hồ sơ phẳng, đối chiếu Pearson với 923 nghề nghiệp O*NET 31.0 và liên kết sang ngành đào tạo Việt Nam đã xác minh.",
    },
    {
      step: "03",
      title: "Tâm lý lo lắng khi ước lượng cơ hội",
      pain: "Không ít thí sinh khó xác định chương trình nào nằm ở nhóm vừa tầm hay cần bứt phá khi đối chiếu điểm chuẩn các năm trước.",
      solution:
        "Hệ thống đối chiếu điểm chuẩn nhiều năm theo thang phân tầng tham khảo An toàn / Vừa sức / Thử sức cùng biểu đồ xu hướng trực quan để bạn chủ động cân nhắc thứ tự ưu tiên.",
    },
    {
      step: "04",
      title: "Khó tổng hợp quy chế & đối chiếu nhiều phương án",
      pain: "Học sinh phải tự đọc hàng chục trang đề án tuyển sinh rời rạc khi muốn đối chiếu học phí trung bình, tổ hợp môn và điểm chuẩn giữa các trường.",
      solution:
        "Bảng so sánh trực quan tô màu điểm khác biệt giữa tối đa 3 trường hoặc 3 ngành, kết hợp Trợ lý AI giải đáp quy chế có trích dẫn nguồn.",
    },
  ];

const products: Array<{
  tag: string;
  tagClass: string;
  badgeClass: string;
  icon: PremiumIcon;
  title: string;
  description: string;
  href: string;
  label: string;
}> = [
    {
      tag: "Dữ liệu thực",
      tagClass: "border-[1.5px] border-[#041E42] bg-[#FFF000] text-[#041E42]",
      badgeClass: "bg-[#28A0FA] text-white",
      icon: LuScale,
      title: "Tra cứu và so sánh trường · ngành",
      description:
        "Lọc nhanh trường, ngành, chương trình theo khu vực, học phí trung bình, tổ hợp và phương thức xét tuyển; đặt song song nhiều trường hoặc ngành để đối chiếu điểm chuẩn nhiều năm.",
      href: "/chuong-trinh",
      label: "Khám phá chương trình",
    },
    {
      tag: "Dữ liệu nhiều năm",
      tagClass: "border-[1.5px] border-[#041E42] bg-[#E8F4FF] text-[#041E42]",
      badgeClass: "bg-[#FFF000] text-[#041E42]",
      icon: LuChartSpline,
      title: "Xu hướng điểm chuẩn nhiều năm",
      description:
        "Theo dõi biến động điểm chuẩn theo từng trường, ngành và phương thức xét tuyển (Điểm thi THPT, Xét học bạ) qua nhiều mùa tuyển sinh với nguồn công bố rõ ràng.",
      href: "/xu-huong-diem-chuan",
      label: "Xem xu hướng điểm chuẩn",
    },
    {
      tag: "Đa chiều",
      tagClass: "border-[1.5px] border-[#041E42] bg-[#28A0FA] text-white",
      badgeClass: "bg-[#041E42] text-[#FFF000]",
      icon: PhCompassRose,
      title: "Trắc nghiệm sở thích & chọn trường",
      description:
        "Sử dụng bộ trắc nghiệm Holland RIASEC (O*NET 60 câu) đối chiếu Pearson với dữ liệu O*NET 31.0 và các ngành đào tạo đại học tại Việt Nam.",
      href: "/trac-nghiem",
      label: "Làm bài trắc nghiệm",
    },
    {
      tag: "Trợ lý AI",
      tagClass: "border-[1.5px] border-[#041E42] bg-[#041E42] text-[#FFF000]",
      badgeClass: "bg-[#FFF000] text-[#041E42]",
      icon: LuListChecks,
      title: "Tư vấn tuyển sinh & đối chiếu thông minh",
      description:
        "Hỏi đáp trực tiếp quy chế Bộ GD&ĐT, gợi ý ngành học phù hợp, lưu trường & ngành yêu thích và quản lý các bộ so sánh chuyên sâu theo tài khoản.",
      href: "/tro-ly",
      label: "Mở Trợ lý AI Trovio",
    },
  ];

const commitments = [
  {
    eyebrow: "Nguyên tắc 01 · Minh bạch nguồn gốc",
    image: "/images/about/students-guidance.webp",
    alt: "Học sinh thảo luận thông tin tuyển sinh với người hướng dẫn",
    icon: LuFileCheck2,
    title: "Thông tin luôn đi kèm nguồn và ngữ cảnh",
    description:
      "Ưu tiên đề án và thông báo chính thức của cơ sở đào tạo. Mọi con số đều gắn chặt với năm công bố, phương thức xét tuyển và thang điểm chuẩn hóa.",
    bullets: [
      "Tách bạch rõ điểm chuẩn thi tốt nghiệp THPT và xét học bạ",
      "Ưu tiên văn bản đề án chính thức từ cơ sở đào tạo",
      "Hiển thị nhãn rõ ràng khi dữ liệu mang tính ước tính",
    ],
  },
  {
    eyebrow: "Nguyên tắc 02 · Không hộp đen",
    image: "/images/about/students-planning.webp",
    alt: "Học sinh cùng lập kế hoạch nguyện vọng trên máy tính bảng",
    icon: LuEye,
    title: "Mọi gợi ý đều có thể kiểm chứng lại",
    description:
      "Thay vì đưa ra danh sách bí ẩn, hệ thống giải thích rõ từng yếu tố đóng góp như sở thích RIASEC, chênh lệch điểm chuẩn, khu vực và mức học phí trung bình.",
    bullets: [
      "Hiển thị lý do cụ thể cho từng chương trình được đề xuất",
      "Áp dụng bộ lọc ngân sách & vùng miền trước khi xếp hạng",
      "Tuyệt đối không tự chế xác suất hay cam kết chắc chắn đỗ",
    ],
  },
  {
    eyebrow: "Nguyên tắc 03 · Tôn trọng người học",
    image: "/images/about/students-campus.webp",
    alt: "Nhóm học sinh khám phá khuôn viên đại học",
    icon: LuLockKeyhole,
    title: "Quyền riêng tư thuộc trọn về người dùng",
    description:
      "Trovio chỉ lưu những thông tin phục vụ trực tiếp cho hồ sơ học tập của bạn và không bao giờ khai thác dữ liệu học sinh cho mục đích quảng cáo.",
    bullets: [
      "Không yêu cầu số điện thoại, ngày sinh hay mạng xã hội",
      "Chủ động bật/tắt cá nhân hóa AI ngay trong hồ sơ tài khoản",
      "Tôn trọng Do Not Track và hỗ trợ xoá sạch dữ liệu cá nhân",
    ],
  },
] as const;

const aboutFaqs = [
  {
    question: "Trovio là gì và phù hợp với ai?",
    answer:
      "Trovio là nền tảng tra cứu thông tin tuyển sinh đại học và định hướng nghề nghiệp miễn phí, phục vụ học sinh THPT, thí sinh tự do và phụ huynh tại Việt Nam trong quá trình tìm trường, chọn ngành và đối chiếu điểm chuẩn.",
  },
  {
    question: "Các công cụ trên Trovio có mất phí hay bắt buộc đăng nhập không?",
    answer:
      "Toàn bộ công cụ cốt lõi gồm tra cứu trường, ngành, chương trình đào tạo và so sánh trường/ngành đều mở miễn phí; đăng nhập tài khoản giúp bạn làm bài và lưu lịch sử trắc nghiệm cũng như đồng bộ trường, ngành yêu thích.",
  },
  {
    question: "Trovio tách bạch dữ liệu giữa các phương thức xét tuyển như thế nào?",
    answer:
      "Mọi ngưỡng điểm trên Trovio đều gắn liền với năm công bố, phương thức xét tuyển (Điểm thi THPT hoặc Xét học bạ trên thang điểm 30) và tổ hợp môn cụ thể, kèm nhãn cảnh báo minh bạch khi thông tin mang tính ước tính.",
  },
  {
    question: "Kết quả gợi ý ngành và đối chiếu điểm chuẩn có đảm bảo trúng tuyển không?",
    answer:
      "Không. Trovio cung cấp thông tin đối chiếu minh bạch để hỗ trợ bạn thu hẹp lựa chọn trường và ngành phù hợp; quyết định cuối cùng và kết quả trúng tuyển phụ thuộc quy chế chính thức từng năm của Bộ GD&ĐT và cơ sở đào tạo.",
  },
] as const;

const SITE_BASE = getSiteUrl();

const aboutJsonLd = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "AboutPage",
      name: "Giới thiệu Trovio — Cổng tra cứu điểm chuẩn đại học & hướng nghiệp",
      url: `${SITE_BASE}/gioi-thieu`,
      inLanguage: "vi-VN",
      description:
        "Thông tin tổng quan về sứ mệnh, tiêu chuẩn minh bạch dữ liệu điểm chuẩn, học phí và bộ công cụ trắc nghiệm hướng nghiệp đại học Trovio.",
    },
    {
      "@type": "EducationalOrganization",
      name: "Trovio",
      url: SITE_BASE,
      description: "Nền tảng tra cứu điểm chuẩn đại học, học phí, mã ngành, so sánh trường và định hướng nghề nghiệp tại Việt Nam.",
    },
    {
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Trang chủ", item: `${SITE_BASE}/` },
        { "@type": "ListItem", position: 2, name: "Giới thiệu", item: `${SITE_BASE}/gioi-thieu` },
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

function SectionHeader({
  kicker,
  title,
  description,
  headingId,
  as: HeadingTag = "h2",
}: {
  kicker: string;
  title: string;
  description?: string;
  headingId?: string;
  as?: "h1" | "h2";
}) {
  return (
    <header className="mx-auto max-w-2xl text-center">
      <span className="inline-flex items-center rounded-full border-[1.5px] border-[#041E42] bg-[#FFF000] px-3.5 py-1 font-display text-xs font-black tracking-[0.12em] text-[#041E42] uppercase shadow-[2px_2px_0_#041E42]">
        {kicker}
      </span>
      <HeadingTag
        id={headingId}
        className="mt-3 font-display text-3xl leading-[0.98] font-black tracking-[-0.02em] text-[#041E42] uppercase sm:text-4xl lg:text-[44px]"
      >
        {title}
      </HeadingTag>
      {description && (
        <p className="mx-auto mt-3 max-w-2xl text-sm leading-relaxed text-[#354B6B] sm:text-base">
          {description}
        </p>
      )}
    </header>
  );
}

export default function AboutPage() {
  return (
    <div className="bg-[#F3F8FF] text-[#041E42]">
      {/* ALTAVAL FULL-BLEED SWISS-ALPINE POSTER HERO (TRÀN TOÀN TRANG ĐỒNG BỘ TRANG CHỦ) */}
      <section
        aria-labelledby="about-h1-title"
        className="relative isolate z-10 -mt-16 overflow-hidden border-b-[2.5px] border-[#041E42] bg-[#28A0FA] pt-16 text-white md:-mt-20 md:pt-20"
      >
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 hidden overflow-hidden md:block">
          <svg
            viewBox="0 0 1440 420"
            preserveAspectRatio="none"
            className="absolute inset-0 h-full w-full"
          >
            <path
              d="M 1265 0 L 1440 0 L 1440 252 C 1310 246 1185 308 1035 420 L 895 420 Z"
              fill="#FFFFFF"
            />
            <line x1="910" y1="84" x2="1440" y2="294" stroke="#041E42" strokeWidth="3.5" />
            <g transform="translate(1215, 205)">
              <rect x="-10" y="-4" width="20" height="7" rx="2.5" fill="#041E42" />
              <line x1="0" y1="3" x2="0" y2="24" stroke="#041E42" strokeWidth="3" />
              <rect x="-24" y="24" width="48" height="32" rx="9" fill="#FFF000" stroke="#041E42" strokeWidth="2.5" />
              <rect x="-17" y="29.5" width="34" height="14" rx="4" fill="#28A0FA" stroke="#041E42" strokeWidth="1.5" />
            </g>
            <circle cx="965" cy="355" r="3" fill="#FFFFFF" fillOpacity="0.85" />
            <circle cx="1045" cy="312" r="2.3" fill="#FFFFFF" fillOpacity="0.75" />
          </svg>
        </div>

        <div className="container-page relative z-10 pt-4 pb-10 sm:pt-6 sm:pb-14">
          <div className="[&_a]:font-semibold [&_a]:text-white/90 [&_a:hover]:text-[#FFF000] [&_span[aria-current='page']]:font-extrabold [&_span[aria-current='page']]:text-[#FFF000] [&_svg]:text-white/70">
            <Breadcrumb items={[{ label: "Trang chủ", href: "/" }, { label: "Giới thiệu" }]} inverse />
          </div>

          <div className="mt-4 max-w-3xl">
            <span className="inline-flex items-center gap-2 rounded-full border-[1.5px] border-[#041E42] bg-[#FFF000] px-3.5 py-1 font-display text-xs font-black tracking-[0.12em] text-[#041E42] uppercase shadow-[2px_2px_0_#041E42]">
              Về nền tảng Trovio
            </span>
            <h1
              id="about-h1-title"
              className="mt-3.5 font-display text-4xl leading-[1.15] font-black tracking-[-0.02em] text-white uppercase sm:text-5xl lg:text-[54px]"
            >
              <span className="text-[#FFF000]">Giới thiệu Trovio</span> — Cổng tra cứu điểm chuẩn, học phí &amp; hướng nghiệp
            </h1>
            <p className="mt-3.5 max-w-2xl text-sm font-medium leading-relaxed text-white/95 sm:text-base">
              Trovio chuẩn hoá dữ liệu điểm chuẩn THPT, học bạ, mã ngành, học phí trung bình và bộ trắc nghiệm hướng nghiệp Holland RIASEC trên cùng một hệ thống rõ nguồn gốc — giúp học sinh THPT và phụ huynh tự tin chọn đúng ngành, đúng trường.
            </p>

            <nav
              aria-label="Lối tắt các công cụ tuyển sinh cốt lõi"
              className="mt-6 flex flex-wrap items-center gap-2.5"
            >
              <Link
                href="/truong"
                className="rounded-full border-[1.5px] border-[#041E42] bg-[#FFF000] px-4 py-1.5 font-display text-xs font-black tracking-wider text-[#041E42] uppercase shadow-[2px_2px_0_#041E42] transition hover:-translate-y-0.5 hover:bg-white"
              >
                Tra cứu trường đại học
              </Link>
              <Link
                href="/nganh"
                className="rounded-full border-[1.5px] border-[#041E42] bg-white px-4 py-1.5 font-display text-xs font-black tracking-wider text-[#041E42] uppercase shadow-[2px_2px_0_#041E42] transition hover:-translate-y-0.5 hover:bg-[#FFF000]"
              >
                Danh mục mã ngành
              </Link>
              <Link
                href="/trac-nghiem"
                className="rounded-full border-[1.5px] border-[#041E42] bg-white px-4 py-1.5 font-display text-xs font-black tracking-wider text-[#041E42] uppercase shadow-[2px_2px_0_#041E42] transition hover:-translate-y-0.5 hover:bg-[#FFF000]"
              >
                Trắc nghiệm RIASEC
              </Link>
              <Link
                href="/so-sanh?tab=truong"
                className="rounded-full border-[1.5px] border-[#041E42] bg-white px-4 py-1.5 font-display text-xs font-black tracking-wider text-[#041E42] uppercase shadow-[2px_2px_0_#041E42] transition hover:-translate-y-0.5 hover:bg-[#FFF000]"
              >
                So sánh trường &amp; ngành
              </Link>
            </nav>
          </div>
        </div>
      </section>

      {/* BENTO PHOTO MARQUEE + TẦM NHÌN, SỨ MỆNH, GIÁ TRỊ CỐT LÕI */}
      <div className="pt-6 pb-16 sm:pt-8 sm:pb-20">
        <AboutBannerCenter />

        <Reveal className="container-page pt-14 sm:pt-18">
          <div className="grid gap-6 md:grid-cols-3">
            {foundations.map(({ accentBar, badgeClass, icon: Icon, title, description }) => (
              <article
                key={title}
                className="group relative flex flex-col overflow-hidden rounded-[24px] border-2 border-[#041E42] bg-white p-7 shadow-[4px_4px_0_#041E42] transition-transform duration-200 hover:-translate-y-1"
              >
                <span aria-hidden className={`absolute inset-x-0 top-0 h-2 border-b border-[#041E42]/20 ${accentBar}`} />
                <span
                  className={`mb-4 inline-flex size-12 items-center justify-center rounded-2xl border-2 border-[#041E42] shadow-[2px_2px_0_#041E42] ${badgeClass}`}
                >
                  <Icon className="size-6" aria-hidden />
                </span>
                <h2 className="font-display text-2xl font-black tracking-[-0.015em] text-[#041E42] uppercase">{title}</h2>
                <div className="mt-3 text-sm leading-7 text-[#354B6B]">{description}</div>
              </article>
            ))}
          </div>
        </Reveal>
      </div>

      {/* BAND 3: TÂM LÝ SĨ TỬ — NỀN BĂNG TUYẾT ALPINE (#E8F3FF) */}
      <section className="border-y-2 border-[#041E42] bg-[#E8F3FF] py-16 sm:py-20">
        <Reveal className="container-page">
          <SectionHeader
            kicker="Thấu hiểu người học"
            title="Giải quyết 4 bài toán chọn ngành, chọn trường đại học"
            description="Mỗi công cụ tra cứu điểm chuẩn, trắc nghiệm hướng nghiệp và so sánh trường ngành trên Trovio đều bắt nguồn từ nhu cầu thực tế của sĩ tử."
          />

          <div className="mt-10 grid gap-5 md:grid-cols-2">
            {psychologyInsights.map(({ step, title, pain, solution }) => (
              <article
                key={title}
                className="flex flex-col justify-between rounded-[24px] border-2 border-[#041E42] bg-white p-6 shadow-[4px_4px_0_#041E42] sm:p-7"
              >
                <div>
                  <div className="flex items-start justify-between gap-4">
                    <h3 className="text-lg leading-snug font-extrabold text-[#041E42]">{title}</h3>
                    <span className="shrink-0 rounded-full border-[1.5px] border-[#041E42] bg-[#FFF000] px-2.5 py-0.5 font-display text-xs font-black tracking-wider text-[#041E42] tabular-nums">
                      {step}
                    </span>
                  </div>

                  <p className="mt-4 text-sm leading-relaxed text-[#354B6B]">
                    <strong className="font-bold text-[#041E42]">Thực tế thường gặp: </strong>
                    {pain}
                  </p>
                </div>

                <div className="mt-4 rounded-xl border border-[#041E42]/15 bg-[#F3F8FF] p-3.5">
                  <p className="flex items-start gap-2.5 text-sm leading-relaxed text-[#041E42]">
                    <span className="mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full border border-[#041E42] bg-[#FFF000] text-[#041E42]">
                      <LuCheck className="size-3" aria-hidden />
                    </span>
                    <span>
                      <strong className="font-extrabold text-[#1582E6]">Giải pháp trên Trovio: </strong>
                      {solution}
                    </span>
                  </p>
                </div>
              </article>
            ))}
          </div>
        </Reveal>
      </section>

      {/* BAND 4: HỆ SINH THÁI CÔNG CỤ + DÒNG THỜI GIAN + CÁCH TRÌNH BÀY DỮ LIỆU (#F3F8FF) */}
      <div className="relative isolate overflow-hidden bg-[#F3F8FF] py-16 sm:py-22">
        <div className="container-page space-y-20 sm:space-y-24">
          {/* Hệ sinh thái công cụ */}
          <Reveal>
            <SectionHeader
              kicker="Hệ sinh thái công cụ"
              title="Bốn mảnh ghép cho một quyết định vững vàng"
              description="Tra cứu đào tạo, theo dõi xu hướng điểm chuẩn, trắc nghiệm đa chiều và so sánh trường ngành trực quan ở cùng một nơi."
            />

            <div className="mt-10 grid gap-5 lg:grid-cols-2">
              {products.map(({ tag, tagClass, badgeClass, icon: Icon, title, description, href, label }) => (
                <article
                  key={title}
                  className="group flex flex-col justify-between rounded-[24px] border-2 border-[#041E42] bg-white p-6 shadow-[4px_4px_0_#041E42] transition-transform duration-200 hover:-translate-y-1 sm:p-7"
                >
                  <div>
                    <div className="flex items-center justify-between gap-3">
                      <span
                        className={`inline-flex size-11 items-center justify-center rounded-xl border-2 border-[#041E42] shadow-[2px_2px_0_#041E42] ${badgeClass}`}
                      >
                        <Icon className="size-5" aria-hidden />
                      </span>
                      <span className={`inline-flex rounded-full px-3 py-0.5 font-display text-xs font-black tracking-wider uppercase ${tagClass}`}>
                        {tag}
                      </span>
                    </div>

                    <h3 className="mt-4 text-xl font-extrabold tracking-[-0.015em] text-[#041E42]">{title}</h3>
                    <p className="mt-2.5 text-sm leading-7 text-[#354B6B]">{description}</p>
                  </div>

                  <div className="mt-6 border-t border-[#041E42]/12 pt-4">
                    <Link
                      href={href}
                      className="inline-flex items-center gap-2 font-display text-sm font-black tracking-wider text-[#041E42] uppercase transition-colors group-hover:text-[#1582E6]"
                    >
                      <span>{label}</span>
                      <LuArrowRight className="size-4 transition-transform group-hover:translate-x-1" aria-hidden />
                    </Link>
                  </div>
                </article>
              ))}
            </div>
          </Reveal>

          {/* Lịch sử phát triển */}
          <section>
            <AboutTimeline />
          </section>

          {/* Cách Trovio trình bày dữ liệu */}
          <Reveal>
            <SectionHeader
              kicker="Chuẩn mực biên tập"
              title="Cách Trovio trình bày và bảo vệ dữ liệu"
              description="Rõ ngữ cảnh tuyển sinh, giải thích minh bạch và đặt quyền riêng tư của học sinh làm mặc định."
            />

            <div className="mt-12 space-y-12 sm:space-y-16">
              {commitments.map(({ eyebrow, image, alt, icon: Icon, title, description, bullets }, index) => (
                <article key={title} className="grid items-center gap-7 lg:grid-cols-2 lg:gap-14">
                  <div className={index % 2 ? "lg:order-2" : undefined}>
                    <div className="rounded-[24px] border-2 border-[#041E42] bg-white p-3 shadow-[5px_5px_0_#041E42]">
                      <div className="relative aspect-[16/10] overflow-hidden rounded-[16px] border border-[#041E42]/15 bg-[#E8F4FF]">
                        <Image
                          src={image}
                          alt={alt}
                          fill
                          sizes="(max-width: 1024px) 100vw, 50vw"
                          className="object-cover"
                        />
                      </div>
                    </div>
                  </div>

                  <div className={index % 2 ? "lg:order-1" : undefined}>
                    <div className="inline-flex items-center gap-2 rounded-full border-[1.5px] border-[#041E42] bg-[#FFF000] px-3.5 py-1 font-display text-xs font-black tracking-wider text-[#041E42] uppercase shadow-[2px_2px_0_#041E42]">
                      <Icon className="size-3.5 text-[#041E42]" aria-hidden />
                      <span>{eyebrow}</span>
                    </div>
                    <h3 className="mt-4 text-2xl leading-snug font-extrabold tracking-[-0.02em] text-[#041E42] sm:text-[28px]">
                      {title}
                    </h3>
                    <p className="mt-3.5 text-sm leading-7 text-[#354B6B] sm:text-base">{description}</p>
                    <ul className="mt-5 space-y-2.5">
                      {bullets.map((bullet) => (
                        <li key={bullet} className="flex items-start gap-2.5 text-sm font-semibold text-[#041E42]">
                          <span className="mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full border border-[#041E42] bg-[#FFF000] text-[#041E42]">
                            <LuCheck className="size-3" aria-hidden />
                          </span>
                          <span>{bullet}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </article>
              ))}
            </div>
          </Reveal>
        </div>
      </div>

      {/* CÂU HỎI THƯỜNG GẶP */}
      <div className="border-t-2 border-[#041E42] bg-[#E8F3FF] py-16 sm:py-20">
        <div className="container-page">
          <Reveal>
            <section aria-labelledby="about-faq-title">
              <SectionHeader
                headingId="about-faq-title"
                kicker="Giải đáp nhanh"
                title="Câu hỏi thường gặp về Trovio"
                description="Tổng hợp những thắc mắc phổ biến về dữ liệu tuyển sinh, quyền riêng tư và cách khai thác hiệu quả các công cụ."
              />

              <div className="mx-auto mt-9 max-w-3xl space-y-3">
                {aboutFaqs.map((faq) => (
                  <details
                    key={faq.question}
                    className="group rounded-2xl border-2 border-[#041E42] bg-white px-5 py-4 shadow-[3px_3px_0_#041E42] transition-colors open:bg-[#F8FBFF] sm:px-6"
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
          </Reveal>
        </div>
      </div>

      {/* FULL-BLEED POSTER CTA ALTAVAL (TRÀN TOÀN TRANG, KHÔNG ĐÓNG KHUÔN) */}
      <section className="relative isolate overflow-hidden border-t-[2.5px] border-[#041E42] bg-[#28A0FA] py-14 text-white sm:py-16">
        <svg
          aria-hidden="true"
          viewBox="0 0 1440 280"
          preserveAspectRatio="none"
          className="pointer-events-none absolute inset-0 -z-10 hidden h-full w-full md:block"
        >
          <path d="M 1180 0 L 1440 0 L 1440 280 L 1015 280 Z" fill="#FFFFFF" />
        </svg>

        <div className="container-page relative grid items-center gap-6 lg:grid-cols-[1fr_auto]">
          <div className="max-w-2xl">
            <span className="inline-flex items-center gap-2 rounded-full border-[1.5px] border-[#041E42] bg-[#FFF000] px-3.5 py-1 font-display text-xs font-black tracking-wider text-[#041E42] uppercase shadow-[2px_2px_0_#041E42]">
              <LuBadgeCheck className="size-4 text-[#041E42]" aria-hidden />
              Bắt đầu miễn phí không cần tài khoản
            </span>
            <h2 className="mt-3.5 font-display text-3xl leading-[1.15] font-black tracking-[-0.02em] text-white uppercase sm:text-4xl">
              Tìm chương trình, khám phá <span className="text-[#FFF000]">RIASEC</span> &amp; đối chiếu điểm trước khi chọn.
            </h2>
          </div>

          <div className="flex flex-wrap gap-3">
            <Link
              href="/chuong-trinh"
              className="inline-flex min-h-12 items-center gap-2 rounded-xl border-2 border-[#041E42] bg-[#FFF000] px-6 py-3 font-display text-base font-black tracking-wider text-[#041E42] uppercase shadow-[3px_3px_0_#041E42] transition-all hover:-translate-y-0.5 hover:bg-[#041E42] hover:text-[#FFF000]"
            >
              <span>Tìm chương trình</span>
              <LuArrowRight className="size-4" aria-hidden />
            </Link>
            <Link
              href="/ung-ho"
              className="inline-flex min-h-12 items-center gap-2 rounded-xl border-2 border-[#041E42] bg-white px-5 py-3 font-display text-base font-black tracking-wider text-[#041E42] uppercase shadow-[3px_3px_0_#041E42] transition-all hover:-translate-y-0.5 hover:bg-[#FFF000]"
            >
              <LuHeartHandshake className="size-4 text-[#1582E6]" aria-hidden />
              <span>Ủng hộ Trovio</span>
            </Link>
          </div>
        </div>
      </section>

      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(aboutJsonLd) }}
      />
    </div>
  );
}
