"use client";

import Image from "next/image";
import { useEffect, useState } from "react";
import styles from "./about-animations.module.css";
import { AboutTimelineNav } from "./about-banner-center";
import { LuFactory, LuRocket, LuSchool, LuVideo } from "react-icons/lu";

const milestones = [
  {
    year: "Năm 2025",
    icon: LuSchool,
    image: "/images/about/students-planning.webp",
    alt: "Ý tưởng Trovio khởi đầu từ nhu cầu định hướng nguyện vọng",
    title: "Trovio bắt đầu từ một nỗi lo quen thuộc của sĩ tử",
    description:
      "Thông tin tuyển sinh nằm rải rác qua hàng trăm đề án, thông báo và cổng dữ liệu khiến học sinh dễ rối. Trovio ra đời để sắp xếp lại các mảnh ghép đó theo trường, ngành, chương trình và phương thức xét tuyển — dễ tìm, dễ đối chiếu và biết rõ bước nào cần kiểm tra tiếp.",
  },
  {
    year: "Bước đầu",
    icon: LuVideo,
    image: "/images/about/students-guidance.webp",
    alt: "Xây dựng bộ dữ liệu chương trình có nguồn gốc rõ ràng",
    title: "Xây nền dữ liệu chuẩn nguồn, tách bạch thang điểm",
    description:
      "Đối chiếu chỉ tiêu, tổ hợp, phương thức, học phí và điểm chuẩn ưu tiên từ đề án hoặc thông báo chính thức của cơ sở đào tạo. Mỗi con số gắn với năm, phương thức và thang điểm đúng — tuyệt đối không trộn lẫn điểm thi THPT, học bạ và ĐGNL.",
  },
  {
    year: "Hiện tại",
    icon: LuRocket,
    image: "/images/about/students-campus.webp",
    alt: "Hệ sinh thái tra cứu, tính điểm và gợi ý nguyện vọng",
    title: "Hệ sinh thái định hướng & tâm lý chọn ngành minh bạch",
    description:
      "Kết hợp trắc nghiệm 60 câu Holland RIASEC chống hồ sơ phẳng, tính điểm quy đổi theo quy chế mới nhất, phân tầng cơ hội An toàn / Vừa sức / Thử sức, kiểm tra chiến lược nguyện vọng và chia sẻ an toàn tới phụ huynh — không cần tài khoản vẫn bắt đầu được.",
  },
  {
    year: "Tiếp theo",
    icon: LuFactory,
    image: "/images/about/students-guidance.webp",
    alt: "Mở rộng dữ liệu và cải tiến gợi ý minh bạch",
    title: "Mở rộng độ phủ mùa tuyển sinh và giải thích sâu hơn",
    description:
      "Tiếp tục chuẩn hóa dữ liệu mùa tuyển sinh mới trên PostgreSQL, hoàn thiện ma trận quyết định đa tiêu chí, trợ lý hỏi đáp có căn cứ nguồn gốc và giữ vững nguyên tắc: Trovio giúp bạn nhìn rõ bức tranh, mọi quyết định vẫn thuộc về bạn.",
  },
] as const;

export function AboutTimeline() {
  const [active, setActive] = useState(0);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (paused) return;
    const timer = window.setInterval(() => setActive((current) => (current + 1) % milestones.length), 3500);
    return () => window.clearInterval(timer);
  }, [paused]);

  const item = milestones[active];
  const Icon = item.icon;

  return (
    <div onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)}>
      <header className="mx-auto flex max-w-2xl flex-col items-center">
        <div className="rounded-t-xl border border-b-0 border-[#57D061] bg-[#E8FAE8] px-4 py-1 text-xs font-extrabold tracking-wider text-[#287E29] uppercase">
          Cột mốc
        </div>
        <div className="flex w-full items-center gap-4 border-t-2 border-[#073A3B] pt-4">
          <h2 className="mx-auto text-center text-2xl font-extrabold tracking-[-.02em] text-[#073A3B] uppercase sm:text-4xl">
            Lịch sử phát triển
          </h2>
        </div>
      </header>

      <div className="mt-8">
        <AboutTimelineNav milestones={milestones} active={active} onSelect={setActive} />
      </div>

      <div key={active} className={styles.timelinePane}>
        <div className="mt-8 flex flex-col items-center gap-8 rounded-[20px] border border-[#CFDFE2] bg-gradient-to-br from-[#F3F9FA] via-white to-[#F7FFF0] p-6 shadow-sm sm:p-10 lg:flex-row lg:gap-12">
          <div className="w-full max-w-sm shrink-0">
            <div className="relative aspect-[4/3] w-full overflow-hidden rounded-2xl border border-[#CFDFE2] bg-[#E8F1F2] shadow-sm">
              <Image
                src={item.image}
                alt={item.alt}
                fill
                sizes="(max-width: 1024px) 90vw, 380px"
                className="object-cover"
              />
            </div>
          </div>
          <div className="min-w-0 flex-1">
            <div className="inline-flex items-center gap-2 rounded-full border border-[#C9F7CE] bg-[#E8FAE8] px-3.5 py-1 text-xs font-extrabold tracking-wider text-[#287E29] uppercase">
              <Icon className="size-4 text-[#0F4F50]" aria-hidden /> {item.year}
            </div>
            <h3 className="mt-4 text-xl leading-snug font-extrabold text-[#073A3B] sm:text-2xl">{item.title}</h3>
            <p className="mt-3 text-sm leading-7 text-slate-600 sm:text-base">{item.description}</p>
          </div>
        </div>
      </div>
    </div>
  );
}
