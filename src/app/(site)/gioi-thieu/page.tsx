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
    "cách tính điểm xét tuyển THPT",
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
  icon: Icon;
  accentBar: string;
  badgeTone: string;
  title: string;
  description: ReactNode;
}> = [
  {
    icon: LuTarget,
    accentBar: "bg-[#0F4F50]",
    badgeTone: "border-[#CBE2E0] bg-[#EAF5F4] text-[#0F4F50]",
    title: "Tầm nhìn",
    description:
      "Mọi học sinh Việt Nam — dù ở thành phố hay vùng xa — đều có quyền tiếp cận dữ liệu tuyển sinh rõ nguồn, dễ đối chiếu và không bị dẫn dắt bởi tin đồn.",
  },
  {
    icon: LuSparkles,
    accentBar: "bg-[#287E29]",
    badgeTone: "border-[#CCE6CD] bg-[#EEF8EE] text-[#1F6A23]",
    title: "Sứ mệnh",
    description:
      "Tổ chức lại thông tin trường, ngành, tổ hợp, học phí và quy chế xét tuyển thành một hành trình liền mạch giúp sĩ tử tự tin quyết định tương lai.",
  },
  {
    icon: LuGraduationCap,
    accentBar: "bg-[#1B6B5A]",
    badgeTone: "border-[#C7E4DC] bg-[#EBF6F2] text-[#16594B]",
    title: "Giá trị cốt lõi",
    description: (
      <ul className="space-y-2 text-left">
        <li className="flex items-start gap-2.5">
          <LuCheck className="mt-1 size-4 shrink-0 text-[#287E29]" aria-hidden />
          <span>Minh bạch nguồn gốc và công thức gợi ý</span>
        </li>
        <li className="flex items-start gap-2.5">
          <LuCheck className="mt-1 size-4 shrink-0 text-[#287E29]" aria-hidden />
          <span>Tôn trọng tối đa quyền riêng tư cá nhân</span>
        </li>
        <li className="flex items-start gap-2.5">
          <LuCheck className="mt-1 size-4 shrink-0 text-[#287E29]" aria-hidden />
          <span>Trao quyền quyết định cuối cho người học</span>
        </li>
        <li className="flex items-start gap-2.5">
          <LuCheck className="mt-1 size-4 shrink-0 text-[#287E29]" aria-hidden />
          <span>Luôn đối chiếu với công bố mới nhất</span>
        </li>
      </ul>
    ),
  },
];

const psychologyInsights: Array<{
  step: string;
  icon: Icon;
  title: string;
  pain: string;
  solution: string;
}> = [
  {
    step: "01",
    icon: LuScale,
    title: "Quá tải nhận thức & nhiễu thang điểm",
    pain: "Học sinh dễ bị choáng ngợp khi so lẫn điểm thi THPT (thang 30), học bạ, ĐGNL ĐHQG-HN (150) và ĐGNL ĐHQG-HCM (1200).",
    solution:
      "Trovio tách bạch từng phương thức xét tuyển, quy đổi điểm ưu tiên đúng quy chế và gắn nhãn “Ước tính” minh bạch khi trường chưa công bố số chính thức.",
  },
  {
    step: "02",
    icon: LuBrainCircuit,
    title: "Hiệu ứng đám đông & bẫy hồ sơ phẳng",
    pain: "Nhiều bạn chọn ngành theo xu hướng hoặc làm trắc nghiệm cho điểm các nhóm ngang nhau nhưng vẫn bị ép ra kết luận cứng nhắc.",
    solution:
      "Bộ trắc nghiệm Holland RIASEC 60 câu, Big Five và Năng lực chọn trường phát hiện hồ sơ phẳng, công khai trọng số đối chiếu trực tiếp với ngành đào tạo thực tế.",
  },
  {
    step: "03",
    icon: LuShieldAlert,
    title: "Tâm lý sợ trượt & đặt ngược nguyện vọng",
    pain: "Do sợ rớt đại học, nhiều thí sinh đẩy ngành điểm thấp lên NV1 và vô tình bỏ lỡ ngành mơ ước dù hệ thống xét từ NV1 xuống theo mong muốn thật.",
    solution:
      "Phân tầng cơ hội An toàn / Vừa sức / Thử sức kèm bộ kiểm tra chiến lược phát hiện thứ tự ngược, thiếu NV An toàn và mô phỏng biến động điểm ±2.",
  },
  {
    step: "04",
    icon: LuUsers,
    title: "Khoảng cách trao đổi với phụ huynh",
    pain: "Học sinh thường ngại đưa mật khẩu tài khoản cho gia đình nhưng vẫn cần người thân góp ý cho lựa chọn quan trọng.",
    solution:
      "Liên kết chia sẻ chỉ xem 7 hoặc 30 ngày (/chia-se) thu hồi được bất cứ lúc nào; phụ huynh xem được mức độ an toàn và gửi lời khuyên mà không cần tài khoản.",
  },
];

const products: Array<{
  icon: Icon;
  tag: string;
  badgeClass: string;
  tagClass: string;
  title: string;
  description: string;
  href: string;
  label: string;
}> = [
  {
    icon: LuSearch,
    tag: "Dữ liệu thực",
    badgeClass: "border-[#CBE2E0] bg-[#EAF5F4] text-[#0F4F50]",
    tagClass: "bg-[#EAF5F4] text-[#0F4F50]",
    title: "Tra cứu và so sánh trường · ngành",
    description:
      "Lọc nhanh trường, ngành, chương trình theo khu vực, học phí, tổ hợp và phương thức xét tuyển; đặt song song nhiều trường hoặc ngành để đối chiếu điểm chuẩn nhiều năm.",
    href: "/chuong-trinh",
    label: "Khám phá chương trình",
  },
  {
    icon: LuScale,
    tag: "Chuẩn quy chế",
    badgeClass: "border-[#CCE6CD] bg-[#EEF8EE] text-[#1F6A23]",
    tagClass: "bg-[#EEF8EE] text-[#1F6A23]",
    title: "Tính & đối chiếu điểm xét tuyển",
    description:
      "Tính điểm thi THPT, học bạ, ĐGNL, quy đổi chứng chỉ ngoại ngữ hợp lệ và cộng điểm ưu tiên giảm dần theo đúng ngưỡng quy chế Bộ GD&ĐT.",
    href: "/diem-cua-toi",
    label: "Nhập điểm của tôi",
  },
  {
    icon: LuCompass,
    tag: "Đa chiều",
    badgeClass: "border-[#C7E4DC] bg-[#EBF6F2] text-[#16594B]",
    tagClass: "bg-[#EBF6F2] text-[#16594B]",
    title: "Trắc nghiệm sở thích & chọn trường",
    description:
      "Kết hợp Holland RIASEC 60 câu, tính cách học tập Big Five (Mini-IPIP) và khung năng lực chọn trường O*NET® đối chiếu trực tiếp vào 153 trường đại học.",
    href: "/trac-nghiem",
    label: "Làm bài trắc nghiệm",
  },
  {
    icon: LuListChecks,
    tag: "Chiến lược NV",
    badgeClass: "border-[#E9D9BE] bg-[#FDF6EA] text-[#8F5314]",
    tagClass: "bg-[#FDF6EA] text-[#8F5314]",
    title: "Kế hoạch & ma trận nguyện vọng",
    description:
      "Lưu, sắp xếp thứ tự mong muốn, kiểm tra xung đột ngân sách/ngành Sư phạm, cân nhắc bằng Ma trận đa tiêu chí (SAW) và chia sẻ an toàn tới gia đình.",
    href: "/da-luu",
    label: "Lập danh sách nguyện vọng",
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
      "Ưu tiên đề án và thông báo chính thức của cơ sở đào tạo. Mọi con số đều gắn chặt với năm công bố, phương thức xét tuyển và thang điểm gốc.",
    bullets: [
      "Không trộn lẫn điểm thi THPT, học bạ và ĐGNL",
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
      "Thay vì đưa ra danh sách bí ẩn, hệ thống giải thích rõ từng yếu tố đóng góp như sở thích RIASEC, chênh lệch điểm chuẩn, khu vực và mức học phí.",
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
      "Liên kết chia sẻ phụ huynh có thời hạn và thu hồi tức thì",
      "Tôn trọng Do Not Track và hỗ trợ xoá sạch dữ liệu cá nhân",
    ],
  },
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
      "Toàn bộ công cụ cốt lõi gồm tra cứu trường, ngành, tính điểm xét tuyển, bộ trắc nghiệm định hướng và so sánh trường/ngành đều mở miễn phí và có thể sử dụng ngay không cần đăng nhập.",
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
      <span className="text-[11px] font-extrabold tracking-[0.17em] text-[#287E29] uppercase">
        {kicker}
      </span>
      <HeadingTag
        id={headingId}
        className="mt-2.5 text-2xl leading-tight font-extrabold tracking-[-0.025em] text-[#073A3B] sm:text-3xl lg:text-[36px]"
      >
        {title}
      </HeadingTag>
      {description && (
        <p className="mx-auto mt-3 max-w-2xl text-sm leading-relaxed text-[#486668] sm:text-base">
          {description}
        </p>
      )}
    </header>
  );
}

export default function AboutPage() {
  return (
    <div className="bg-[#F4F9FA] text-[#073A3B]">
      {/* DẢI ẢNH HOẠT ĐỘNG + TẦM NHÌN, SỨ MỆNH, GIÁ TRỊ CỐT LÕI TRÊN NỀN SỨ SÁNG (#F4F9FA) */}
      <div className="pt-6 pb-16 sm:pt-8 sm:pb-20">
        <div className="container-page pb-4">
          <Breadcrumb items={[{ label: "Trang chủ", href: "/" }, { label: "Giới thiệu" }]} />
        </div>

        <AboutBannerCenter />

        <Reveal className="container-page pt-14 sm:pt-18">
          <SectionHeader
            as="h1"
            headingId="about-h1-title"
            kicker="Về nền tảng Trovio"
            title="Giới thiệu Trovio — Cổng tra cứu điểm chuẩn, học phí & hướng nghiệp đại học"
            description="Trovio chuẩn hoá dữ liệu điểm chuẩn THPT, học bạ, mã ngành, học phí và bộ trắc nghiệm hướng nghiệp Holland RIASEC trên cùng một hệ thống rõ nguồn gốc — giúp học sinh THPT và phụ huynh tự tin chọn đúng ngành, đúng trường."
          />

          <nav
            aria-label="Lối tắt các công cụ tuyển sinh cốt lõi"
            className="mx-auto mt-6 flex max-w-3xl flex-wrap items-center justify-center gap-2 text-xs font-bold"
          >
            <Link
              href="/truong"
              className="rounded-full border border-[#CBE2E0] bg-white px-3.5 py-1.5 text-[#0F4F50] transition hover:border-[#68BF70] hover:bg-[#EEF8EE]"
            >
              Tra cứu trường đại học
            </Link>
            <Link
              href="/nganh"
              className="rounded-full border border-[#CBE2E0] bg-white px-3.5 py-1.5 text-[#0F4F50] transition hover:border-[#68BF70] hover:bg-[#EEF8EE]"
            >
              Danh mục mã ngành học
            </Link>
            <Link
              href="/diem-cua-toi"
              className="rounded-full border border-[#CBE2E0] bg-white px-3.5 py-1.5 text-[#0F4F50] transition hover:border-[#68BF70] hover:bg-[#EEF8EE]"
            >
              Tính điểm xét tuyển THPT &amp; học bạ
            </Link>
            <Link
              href="/trac-nghiem"
              className="rounded-full border border-[#CBE2E0] bg-white px-3.5 py-1.5 text-[#0F4F50] transition hover:border-[#68BF70] hover:bg-[#EEF8EE]"
            >
              Trắc nghiệm Holland RIASEC
            </Link>
            <Link
              href="/so-sanh?tab=truong"
              className="rounded-full border border-[#CBE2E0] bg-white px-3.5 py-1.5 text-[#0F4F50] transition hover:border-[#68BF70] hover:bg-[#EEF8EE]"
            >
              So sánh trường &amp; ngành
            </Link>
          </nav>

          <div className="mt-10 grid gap-6 md:grid-cols-3">
            {foundations.map(({ icon: Icon, accentBar, badgeTone, title, description }) => (
              <article
                key={title}
                className="group relative flex flex-col overflow-hidden rounded-[24px] border border-[#D4E4E6] bg-white p-7 shadow-[0_10px_28px_-16px_rgba(7,58,59,0.1)] transition-all duration-300 hover:-translate-y-1 hover:border-[#8CC992] hover:shadow-[0_18px_36px_-16px_rgba(7,58,59,0.14)]"
              >
                <span aria-hidden className={`absolute inset-x-7 top-0 h-1 rounded-b-full ${accentBar}`} />
                <div className={`flex size-13 items-center justify-center rounded-2xl border ${badgeTone}`}>
                  <Icon className="size-6" aria-hidden />
                </div>
                <h3 className="mt-5 text-xl font-extrabold tracking-[-0.015em] text-[#073A3B]">{title}</h3>
                <div className="mt-3 text-sm leading-7 text-[#456365]">{description}</div>
              </article>
            ))}
          </div>
        </Reveal>
      </div>

      {/* BAND 3: TÂM LÝ SĨ TỬ — NỀN NGỌC BÍCH NHẠT DỊU MẮT (#EAF3F3) TẠO NHỊP NGHỈ THỊ GIÁC */}
      <section className="border-y border-[#D4E4E6] bg-[radial-gradient(ellipse_at_88%_0%,rgba(150,217,98,0.14),transparent_55%),#EAF3F3] py-16 sm:py-20">
        <Reveal className="container-page">
          <SectionHeader
            kicker="Thấu hiểu người học"
            title="Giải quyết 4 bài toán chọn ngành, chọn trường đại học"
            description="Mỗi công cụ tra cứu điểm chuẩn, tính điểm ưu tiên và xếp nguyện vọng trên Trovio đều bắt nguồn từ nhu cầu thực tế của sĩ tử."
          />

          <div className="mt-10 grid gap-5 md:grid-cols-2">
            {psychologyInsights.map(({ step, icon: Icon, title, pain, solution }) => (
              <article
                key={title}
                className="flex flex-col justify-between rounded-[24px] border border-[#D2E3E5] bg-white p-6 shadow-[0_8px_24px_-16px_rgba(7,58,59,0.1)] transition-all duration-300 hover:border-[#8CC992] sm:p-7"
              >
                <div>
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex items-center gap-3.5">
                      <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl border border-[#CBE2E0] bg-[#EAF5F4] text-[#0F4F50]">
                        <Icon className="size-5" aria-hidden />
                      </span>
                      <h3 className="text-lg leading-snug font-extrabold text-[#073A3B]">{title}</h3>
                    </div>
                    <span className="font-mono text-xs font-extrabold text-[#7B999B] tabular-nums">{step}</span>
                  </div>

                  <p className="mt-4 text-sm leading-relaxed text-[#537173]">
                    <strong className="font-semibold text-[#0F4F50]">Thực tế thường gặp: </strong>
                    {pain}
                  </p>
                </div>

                <div className="mt-4 border-t border-[#E6F0F1] pt-4">
                  <p className="flex items-start gap-2.5 text-sm leading-relaxed text-[#365355]">
                    <LuCheck className="mt-1 size-4 shrink-0 text-[#287E29]" aria-hidden />
                    <span>
                      <strong className="font-bold text-[#1F6A23]">Giải pháp trên Trovio: </strong>
                      {solution}
                    </span>
                  </p>
                </div>
              </article>
            ))}
          </div>
        </Reveal>
      </section>

      {/* BAND 4: HỆ SINH THÁI CÔNG CỤ + DÒNG THỜI GIAN + CÁCH TRÌNH BÀY DỮ LIỆU (#F6FAFA) */}
      <div className="relative isolate overflow-hidden bg-[#F6FAFA] py-16 sm:py-22">
        <Image
          src="/images/home/method-ethereal-bg.jpg"
          alt=""
          fill
          sizes="100vw"
          className="-z-10 object-cover object-top opacity-45"
          aria-hidden="true"
        />

        <div className="container-page space-y-20 sm:space-y-24">
          {/* Hệ sinh thái công cụ */}
          <Reveal>
            <SectionHeader
              kicker="Hệ sinh thái công cụ"
              title="Bốn mảnh ghép cho một quyết định vững vàng"
              description="Tra cứu đào tạo, tính điểm chuẩn quy chế, trắc nghiệm đa chiều và kiểm tra chiến lược nguyện vọng ở cùng một nơi."
            />

            <div className="mt-10 grid gap-5 lg:grid-cols-2">
              {products.map(({ icon: Icon, tag, badgeClass, tagClass, title, description, href, label }) => (
                <article
                  key={title}
                  className="group flex flex-col justify-between rounded-[24px] border border-[#D4E4E6] bg-white p-6 shadow-[0_10px_28px_-16px_rgba(7,58,59,0.09)] transition-all duration-300 hover:-translate-y-1 hover:border-[#8CC992] hover:shadow-[0_18px_36px_-16px_rgba(7,58,59,0.14)] sm:p-7"
                >
                  <div>
                    <div className="flex items-center justify-between gap-3">
                      <span className={`flex size-12 items-center justify-center rounded-2xl border ${badgeClass}`}>
                        <Icon className="size-6" aria-hidden />
                      </span>
                      <span className={`rounded-full px-3 py-1 text-[11px] font-bold tracking-wide ${tagClass}`}>
                        {tag}
                      </span>
                    </div>

                    <h3 className="mt-5 text-xl font-extrabold tracking-[-0.015em] text-[#073A3B]">{title}</h3>
                    <p className="mt-2.5 text-sm leading-7 text-[#486668]">{description}</p>
                  </div>

                  <div className="mt-6 border-t border-[#EBF3F4] pt-4">
                    <Link
                      href={href}
                      className="inline-flex items-center gap-2 text-sm font-extrabold text-[#0F4F50] transition-colors group-hover:text-[#287E29]"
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
                    <div className="rounded-[26px] border border-[#D4E4E6] bg-white p-3 shadow-[0_18px_42px_-24px_rgba(7,58,59,0.18)]">
                      <div className="relative aspect-[16/10] overflow-hidden rounded-[18px] bg-[#EAF3F4]">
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
                    <div className="inline-flex items-center gap-2 rounded-full border border-[#CBE2E0] bg-[#EAF5F4] px-3.5 py-1 text-xs font-bold text-[#0F4F50]">
                      <Icon className="size-3.5 text-[#287E29]" aria-hidden />
                      <span>{eyebrow}</span>
                    </div>
                    <h3 className="mt-4 text-2xl leading-snug font-extrabold tracking-[-0.02em] text-[#073A3B] sm:text-[28px]">
                      {title}
                    </h3>
                    <p className="mt-3.5 text-sm leading-7 text-[#456365] sm:text-base">{description}</p>
                    <ul className="mt-5 space-y-2.5">
                      {bullets.map((bullet) => (
                        <li key={bullet} className="flex items-start gap-2.5 text-sm font-medium text-[#2E4B4D]">
                          <span className="mt-1 flex size-4.5 shrink-0 items-center justify-center rounded-full bg-[#E6F6E7] text-[#287E29]">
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

      {/* CÂU HỎI THƯỜNG GẶP & LỜI MỜI BẮT ĐẦU SÁNG DỊU — TÁCH LỚP HÀI HOÀ TRƯỚC FOOTER #073A3B */}
      <div className="border-t border-[#D4E4E6] bg-[#F4F9FA] py-16 sm:py-20">
        <div className="container-page space-y-16 sm:space-y-20">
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
                    className="group rounded-2xl border border-[#D4E4E6] bg-white px-5 py-4 shadow-[0_6px_18px_-12px_rgba(7,58,59,0.08)] transition-colors open:border-[#68BF70] open:bg-[#FAFDF9] sm:px-6"
                  >
                    <summary className="flex cursor-pointer list-none items-center justify-between gap-3 text-sm font-bold text-[#073A3B] sm:text-base">
                      <h3>{faq.question}</h3>
                      <LuChevronDown
                        className="size-4 shrink-0 text-[#0F4F50] transition-transform duration-200 group-open:rotate-180"
                        aria-hidden
                      />
                    </summary>
                    <p className="mt-3 border-t border-[#E6F0F1] pt-3 text-sm leading-7 text-[#456365]">
                      {faq.answer}
                    </p>
                  </details>
                ))}
              </div>
            </section>
          </Reveal>

          {/* Khối CTA tông Ngọc Bích Sáng (#E6F4F0 -> #EEF8EC) — Tách biệt thanh thoát với Footer #073A3B ngay bên dưới */}
          <section>
            <div className="relative overflow-hidden rounded-[28px] border border-[#BFE0D6] bg-gradient-to-br from-[#E5F4F0] via-[#ECF7EE] to-[#E3F2EC] px-6 py-10 shadow-[0_18px_44px_-24px_rgba(7,58,59,0.16)] sm:px-10 sm:py-12">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -top-20 -right-20 h-64 w-64 rounded-full bg-[#96D962]/20 blur-3xl"
              />
              <div className="relative grid items-center gap-6 lg:grid-cols-[1fr_auto]">
                <div>
                  <span className="inline-flex items-center gap-2 rounded-full border border-[#B3DEC2] bg-white/80 px-3.5 py-1 text-xs font-bold text-[#1F6A23]">
                    <LuBadgeCheck className="size-4 text-[#287E29]" aria-hidden />
                    Bắt đầu miễn phí không cần tài khoản
                  </span>
                  <h2 className="mt-3.5 max-w-2xl text-2xl leading-snug font-extrabold tracking-[-0.02em] text-[#073A3B] sm:text-3xl">
                    Tìm chương trình, khám phá sở thích nghề nghiệp và đối chiếu điểm trước khi chọn.
                  </h2>
                </div>

                <div className="flex flex-wrap gap-3">
                  <Link
                    href="/chuong-trinh"
                    className="inline-flex min-h-12 items-center gap-2 rounded-xl bg-[#073A3B] px-6 py-3 text-sm font-extrabold text-white shadow-xs transition-all hover:-translate-y-0.5 hover:bg-[#0F4F50]"
                  >
                    <span>Tìm chương trình</span>
                    <LuArrowRight className="size-4 text-[#96D962]" aria-hidden />
                  </Link>
                  <Link
                    href="/ung-ho"
                    className="inline-flex min-h-12 items-center gap-2 rounded-xl border border-[#B8DBD1] bg-white px-5 py-3 text-sm font-bold text-[#073A3B] transition-colors hover:border-[#68BF70] hover:bg-[#F7FCF8]"
                  >
                    <LuHeartHandshake className="size-4 text-[#287E29]" aria-hidden />
                    <span>Ủng hộ Trovio</span>
                  </Link>
                </div>
              </div>
            </div>
          </section>
        </div>
      </div>

      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(aboutJsonLd) }}
      />
    </div>
  );
}
