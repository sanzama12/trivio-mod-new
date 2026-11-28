import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import type { ComponentType, ReactNode } from "react";
import {
  LuArrowRight,
  LuBadgeCheck,
  LuBrainCircuit,
  LuCheck,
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
import { About3DCompass } from "@/components/about/about-3d-compass";
import { AboutBannerCenter, Reveal } from "@/components/about/about-banner-center";
import { AboutTimeline } from "@/components/about/about-timeline";
import { DonateLoadingBar } from "@/components/donate/donate-loading-bar";
import { Breadcrumb } from "@/components/ui/misc";
import { catalogService, programService } from "@/services";

export const metadata: Metadata = {
  title: "Giới thiệu về Trovio",
  description: "Tìm hiểu kiến trúc dữ liệu, tâm lý chọn ngành và hệ sinh thái hướng nghiệp đại học minh bạch của Trovio.",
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
          <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-yellow-400" />
          Minh bạch nguồn gốc và công thức gợi ý
        </li>
        <li className="flex items-center gap-2">
          <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-blue-500" />
          Tôn trọng tối đa quyền riêng tư cá nhân
        </li>
        <li className="flex items-center gap-2">
          <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-yellow-400" />
          Trao quyền quyết định cuối cho người học
        </li>
        <li className="flex items-center gap-2">
          <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-blue-500" />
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

function SectionBand({ label, title, description }: { label: string; title: string; description?: string }) {
  return (
    <header className="mx-auto flex max-w-2xl flex-col items-center">
      <div className="rounded-t-xl border-2 border-b-0 border-blue-600 bg-yellow-400 px-4 py-1 text-sm font-black tracking-wider text-slate-950 uppercase">
        {label}
      </div>
      <div className="flex w-full items-center gap-4 border-t-2 border-blue-600 pt-4">
        <h2 className="mx-auto text-center text-2xl font-extrabold tracking-[-.02em] text-slate-900 uppercase sm:text-4xl">
          {title}
        </h2>
      </div>
      {description && <p className="mx-auto mt-3 max-w-3xl text-center text-sm leading-7 text-slate-600 sm:text-base">{description}</p>}
    </header>
  );
}

export default async function AboutPage() {
  let stats = { schools: 0, programs: 0 };
  let majorsCount = 0;
  try {
    const [s, majors] = await Promise.all([programService.stats(), catalogService.getMajors()]);
    stats = s;
    majorsCount = majors.length;
  } catch {
    // Giữ hiển thị trang giới thiệu kể cả khi DB tạm gián đoạn.
  }

  return (
    <div className="bg-white text-slate-900">
      <DonateLoadingBar />
      <div className="h-1.5 bg-gradient-to-r from-sky-400 via-blue-500 to-yellow-400" aria-hidden />

      <div className="bg-gradient-to-b from-sky-50/75 via-blue-50/25 to-white">
        <div className="container-page pt-6">
          <Breadcrumb items={[{ label: "Trang chủ", href: "/" }, { label: "Giới thiệu" }]} />
        </div>

        <main className="container-page pb-20">
          <AboutBannerCenter />

          {/* Live Platform Numbers Strip */}
          {stats.schools > 0 && (
            <div className="mx-auto mt-8 grid max-w-5xl grid-cols-2 gap-3 sm:grid-cols-4">
              <div className="rounded-2xl border border-blue-200/80 bg-white p-4 text-center shadow-xs transition-all duration-300 hover:-translate-y-0.5 hover:border-blue-400 hover:shadow-md">
                <strong className="block text-2xl font-black text-blue-600 tabular-nums sm:text-3xl">
                  {stats.schools.toLocaleString("vi-VN")}
                </strong>
                <span className="mt-1 block text-xs font-semibold text-slate-600">Trường đại học & học viện</span>
              </div>
              <div className="rounded-2xl border border-blue-200/80 bg-white p-4 text-center shadow-xs transition-all duration-300 hover:-translate-y-0.5 hover:border-blue-400 hover:shadow-md">
                <strong className="block text-2xl font-black text-blue-600 tabular-nums sm:text-3xl">
                  {majorsCount.toLocaleString("vi-VN")}
                </strong>
                <span className="mt-1 block text-xs font-semibold text-slate-600">Ngành đào tạo chuẩn hóa</span>
              </div>
              <div className="rounded-2xl border border-blue-200/80 bg-white p-4 text-center shadow-xs transition-all duration-300 hover:-translate-y-0.5 hover:border-blue-400 hover:shadow-md">
                <strong className="block text-2xl font-black text-blue-600 tabular-nums sm:text-3xl">
                  {stats.programs.toLocaleString("vi-VN")}
                </strong>
                <span className="mt-1 block text-xs font-semibold text-slate-600">Chương trình & phương thức</span>
              </div>
              <div className="rounded-2xl border border-yellow-300 bg-yellow-50/80 p-4 text-center shadow-xs transition-all duration-300 hover:-translate-y-0.5 hover:border-yellow-400 hover:shadow-md">
                <strong className="block text-2xl font-black text-slate-950 tabular-nums sm:text-3xl">100%</strong>
                <span className="mt-1 block text-xs font-bold text-slate-800">Miễn phí & không quảng cáo</span>
              </div>
            </div>
          )}

          {/* 3D Interactive RIASEC Constellation & User Psychology Showcase */}
          <Reveal className="pt-12 sm:pt-16">
            <About3DCompass />
          </Reveal>

          {/* Tổng quan & Tầm nhìn / Sứ mệnh / Giá trị */}
          <Reveal>
            <section className="pt-16 sm:pt-20">
              <SectionBand label="Về chúng tôi" title="Tổng quan dự án" />
              <div className="mx-auto mt-8 max-w-4xl space-y-4 rounded-3xl border border-blue-200/70 bg-sky-50/55 p-6 text-[15px] leading-8 text-slate-700 sm:p-8 sm:text-base">
                <p>
                  <strong className="text-slate-950">Trovio</strong> là cổng định hướng đại học được xây dựng trên kiến
                  trúc Next.js + PostgreSQL phân lớp, giúp học sinh THPT và phụ huynh tra cứu chương trình đào tạo, tính
                  điểm theo nhiều phương thức xét tuyển, khám phá sở thích nghề nghiệp RIASEC và kiểm tra chiến lược sắp
                  xếp nguyện vọng tại một nơi duy nhất.
                </p>
                <p>
                  Thay vì hiển thị những con số rời rạc dễ gây hiểu nhầm, mọi dữ liệu trên Trovio đều tách bạch theo
                  trường, ngành, năm công bố, tổ hợp môn và thang điểm. Các công cụ cốt lõi đều mở miễn phí và không bắt
                  buộc đăng nhập mới dùng được.
                </p>
              </div>

              <div className="mt-10 grid gap-5 md:grid-cols-3">
                {foundations.map(({ icon: Icon, title, description }) => (
                  <article
                    key={title}
                    className="group flex min-h-[21rem] flex-col items-center rounded-[2rem] border border-blue-200 bg-white p-7 text-center shadow-xs transition-all duration-300 hover:-translate-y-1 hover:border-blue-400 hover:shadow-lg"
                  >
                    <h3 className="text-2xl font-black text-slate-950">{title}</h3>
                    <div className="mt-7 flex size-22 items-center justify-center rounded-3xl border border-blue-100 bg-sky-50 text-blue-600 shadow-xs transition-all duration-300 group-hover:scale-105 group-hover:border-yellow-400 group-hover:bg-yellow-400 group-hover:text-slate-950">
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
                    className="group rounded-2xl border border-blue-200/80 bg-white p-6 shadow-xs transition-all duration-300 hover:-translate-y-1 hover:border-blue-400 hover:shadow-lg"
                  >
                    <div className="flex items-start gap-4">
                      <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl border border-blue-200 bg-sky-50 text-blue-600 transition-all duration-300 group-hover:border-yellow-400 group-hover:bg-yellow-400 group-hover:text-slate-950">
                        <Icon className="size-6" aria-hidden />
                      </span>
                      <h3 className="pt-1 text-lg font-extrabold text-slate-900">{title}</h3>
                    </div>

                    <div className="mt-4 space-y-3 text-sm leading-relaxed">
                      <p className="rounded-xl bg-slate-50 p-3 text-slate-600">
                        <strong className="text-slate-800">Thực tế tâm lý: </strong>
                        {pain}
                      </p>
                      <p className="rounded-xl border border-blue-100 bg-sky-50/70 p-3 text-slate-700">
                        <strong className="text-blue-700">Cách Trovio giải quyết: </strong>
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
                    className="group grid gap-5 rounded-2xl border border-blue-200/80 bg-white p-6 shadow-xs transition-all duration-300 hover:-translate-y-1 hover:border-blue-400 hover:shadow-lg sm:grid-cols-[7.5rem_1fr] sm:items-start"
                  >
                    <div className="flex aspect-square w-28 items-center justify-center rounded-2xl bg-gradient-to-br from-sky-400 to-blue-600 p-2.5 shadow-sm transition-transform duration-300 group-hover:scale-105 sm:w-full">
                      <div className="flex size-full flex-col items-center justify-center rounded-xl bg-white text-blue-600">
                        <Icon className="size-9" aria-hidden />
                        <span className="mt-1.5 rounded-full bg-yellow-100 px-2 py-0.5 text-[10px] font-extrabold tracking-wide text-slate-900 uppercase">
                          {tag}
                        </span>
                      </div>
                    </div>
                    <div className="min-w-0">
                      <h3 className="text-xl font-black text-slate-900 sm:text-2xl">{title}</h3>
                      <p className="mt-2.5 text-sm leading-7 text-slate-600">{description}</p>
                      <Link
                        href={href}
                        className="mt-4 inline-flex items-center gap-2 rounded-xl border border-yellow-400/70 bg-yellow-300/90 px-4 py-2 text-xs font-extrabold text-slate-950 transition-all duration-200 hover:-translate-y-0.5 hover:bg-yellow-400"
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
                      <div className="rounded-[2.2rem] border border-blue-200 bg-white p-3.5 shadow-[0_20px_45px_-28px_rgba(37,99,235,0.35)]">
                        <div className="relative aspect-[16/10] overflow-hidden rounded-[1.75rem]">
                          <Image src={image} alt={alt} fill sizes="(max-width: 1024px) 100vw, 50vw" className="object-cover" />
                        </div>
                      </div>
                    </div>
                    <div className={index % 2 ? "lg:order-1" : undefined}>
                      <div className="flex items-stretch overflow-hidden rounded-2xl border border-blue-200 bg-sky-50/75 shadow-xs">
                        <div className="flex w-20 shrink-0 items-center justify-center bg-gradient-to-br from-blue-500 to-sky-500 text-white">
                          <Icon className="size-9" aria-hidden />
                        </div>
                        <h3 className="flex items-center px-5 py-4 text-xl font-black text-slate-950 sm:text-2xl">{title}</h3>
                      </div>
                      <p className="mt-5 text-sm leading-7 text-slate-600 sm:text-base">{description}</p>
                      <ul className="mt-4 space-y-2.5">
                        {bullets.map((bullet) => (
                          <li key={bullet} className="flex gap-2.5 text-sm text-slate-700">
                            <LuCheck className="mt-0.5 size-4 shrink-0 text-blue-600" aria-hidden /> {bullet}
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
                    className="group rounded-2xl border border-blue-200/80 bg-white p-5 shadow-xs transition-all duration-300 hover:-translate-y-1 hover:border-blue-400 hover:shadow-md"
                  >
                    <span className="inline-block rounded-lg bg-yellow-100 px-2.5 py-0.5 text-xl font-black text-slate-900 transition-colors group-hover:bg-yellow-400">
                      {number}
                    </span>
                    <h3 className="mt-3 font-black text-slate-900">{title}</h3>
                    <p className="mt-2 text-sm leading-6 text-slate-600">{description}</p>
                  </li>
                ))}
              </ol>

              <div className="mt-6 grid gap-4 rounded-2xl border border-yellow-300 bg-yellow-50/90 p-5 sm:grid-cols-[auto_1fr_auto] sm:items-center sm:p-6">
                <div className="flex size-12 items-center justify-center rounded-xl bg-yellow-400 text-slate-950">
                  <LuCircleAlert className="size-6" aria-hidden />
                </div>
                <div>
                  <h3 className="font-black text-slate-900">Giới hạn cần biết</h3>
                  <p className="mt-1 text-sm leading-6 text-slate-700">
                    Điểm chuẩn, học phí và phương thức có thể thay đổi sau thời điểm cập nhật. Trovio không cam kết kết
                    quả tuyển sinh và không phải cổng đăng ký chính thức.
                  </p>
                </div>
                <Link
                  href="/dieu-khoan"
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-blue-200 bg-white px-4 text-sm font-bold text-blue-700 transition hover:border-blue-400 hover:bg-sky-50"
                >
                  Đọc đầy đủ <LuArrowRight className="size-4" aria-hidden />
                </Link>
              </div>
            </section>
          </Reveal>

          {/* Final CTA Banner */}
          <section className="pt-16 sm:pt-20">
            <div className="relative overflow-hidden rounded-[2rem] border border-blue-400/30 bg-gradient-to-br from-[#1d4ed8] via-[#2563eb] to-[#0284c7] px-6 py-10 text-white shadow-[0_24px_60px_rgba(37,99,235,0.25)] sm:px-10 sm:py-12">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -top-24 -right-24 h-72 w-72 rounded-full bg-yellow-300/25 blur-3xl"
              />
              <div className="relative grid items-center gap-6 lg:grid-cols-[1fr_auto]">
                <div>
                  <div className="inline-flex items-center gap-2 rounded-full border border-yellow-300/50 bg-yellow-400/20 px-3.5 py-1 text-xs font-bold text-yellow-200">
                    <LuBadgeCheck className="size-4 text-yellow-300" aria-hidden /> Có thể bắt đầu không cần tài khoản
                  </div>
                  <h2 className="mt-3.5 max-w-3xl text-2xl font-black tracking-tight sm:text-3xl">
                    Tìm chương trình, khám phá tâm lý nghề nghiệp và đối chiếu điểm trước khi chọn.
                  </h2>
                </div>
                <div className="flex flex-wrap gap-3">
                  <Link
                    href="/chuong-trinh"
                    className="inline-flex min-h-[48px] items-center gap-2 rounded-xl border border-yellow-500/60 bg-gradient-to-r from-yellow-400 via-amber-300 to-yellow-400 px-6 text-sm font-extrabold text-slate-950 shadow-[0_10px_28px_rgba(250,204,21,0.45)] transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_14px_34px_rgba(234,179,8,0.6)]"
                  >
                    Tìm chương trình <LuArrowRight className="size-4" aria-hidden />
                  </Link>
                  <Link
                    href="/ung-ho"
                    className="inline-flex min-h-[48px] items-center gap-2 rounded-xl border border-white/30 bg-white/10 px-5 text-sm font-bold text-white transition-all duration-200 hover:border-white/55 hover:bg-white/20"
                  >
                    <LuHeartHandshake className="size-4 text-yellow-300" aria-hidden /> Ủng hộ Trovio
                  </Link>
                </div>
              </div>
            </div>
          </section>
        </main>
      </div>
    </div>
  );
}
