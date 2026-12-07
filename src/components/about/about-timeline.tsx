"use client";

import Image from "next/image";
import { useEffect, useState } from "react";
import styles from "./about-animations.module.css";
import { AboutTimelineNav } from "./about-banner-center";
import { LuBookOpenCheck, LuCompass, LuDatabase, LuRocket } from "@/components/ui/icons";

const milestones = [
  {
    year: "Năm 2025",
    icon: LuCompass,
    image: "/images/about/students-planning.webp",
    alt: "Ý tưởng Trovio khởi đầu từ nhu cầu định hướng nguyện vọng",
    title: "Trovio bắt đầu từ một nỗi lo quen thuộc của sĩ tử",
    description:
      "Thông tin tuyển sinh nằm rải rác qua hàng trăm đề án, thông báo và cổng dữ liệu khiến học sinh dễ rối. Trovio ra đời để sắp xếp lại các mảnh ghép đó theo trường, ngành, chương trình và phương thức xét tuyển — dễ tìm, dễ đối chiếu và biết rõ bước nào cần kiểm tra tiếp.",
  },
  {
    year: "Bước đầu",
    icon: LuDatabase,
    image: "/images/about/students-library.jpg",
    alt: "Xây dựng bộ dữ liệu chương trình có nguồn gốc rõ ràng",
    title: "Xây nền dữ liệu chuẩn nguồn, tách bạch phương thức",
    description:
      "Đối chiếu chỉ tiêu, tổ hợp, phương thức, học phí trung bình và điểm chuẩn từ đề án hoặc thông báo chính thức của cơ sở đào tạo. Mỗi con số gắn với năm, phương thức và thang điểm 30 chuẩn hóa — tách bạch rõ điểm thi tốt nghiệp THPT và xét học bạ.",
  },
  {
    year: "Hiện tại",
    icon: LuRocket,
    image: "/images/about/students-campus.webp",
    alt: "Hệ sinh thái tra cứu tuyển sinh, trắc nghiệm hướng nghiệp và so sánh trường ngành",
    title: "Hệ sinh thái định hướng & tâm lý chọn ngành minh bạch",
    description:
      "Trang bị bài trắc nghiệm Holland RIASEC (O*NET 60 câu) và Big Five OCEAN (50 câu), tra cứu điểm chuẩn nhiều năm, so sánh trường và ngành trực quan, cùng lưu mục yêu thích theo tài khoản.",
  },
  {
    year: "Tiếp theo",
    icon: LuBookOpenCheck,
    image: "/images/about/students-workshop.jpg",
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
    const timer = window.setInterval(() => setActive((current) => (current + 1) % milestones.length), 4200);
    return () => window.clearInterval(timer);
  }, [paused]);

  const item = milestones[active];
  const Icon = item.icon;

  return (
    <div onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)}>
      <header className="mx-auto max-w-2xl text-center">
        <span className="text-[11px] font-extrabold tracking-[0.17em] text-[#0B5ED7] uppercase">
          Cột mốc hình thành
        </span>
        <h2 className="mt-2.5 text-2xl leading-tight font-extrabold tracking-[-0.025em] text-[#061B42] sm:text-3xl lg:text-[36px]">
          Hành trình xây dựng cổng dữ liệu mở
        </h2>
        <p className="mt-3 text-sm leading-relaxed text-[#475B78] sm:text-base">
          Từng bước hoàn thiện để dữ liệu tuyển sinh ngày càng rõ nguồn gốc, dễ hiểu và đáng tin cậy hơn.
        </p>
      </header>

      <div className="mt-7">
        <AboutTimelineNav milestones={milestones} active={active} onSelect={setActive} />
      </div>

      <div key={active} className={styles.timelinePane}>
        <div className="mt-7 flex flex-col items-center gap-7 rounded-[24px] border border-[#D3E3F7] bg-white p-6 shadow-[0_16px_40px_-20px_rgba(6, 27, 66,0.12)] sm:p-9 lg:flex-row lg:gap-11">
          <div className="w-full max-w-sm shrink-0">
            <div className="relative aspect-[4/3] w-full overflow-hidden rounded-2xl border border-[#DCE9EA] bg-[#EAF3F4]">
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
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-2 rounded-full border border-[#C8DDF5] bg-[#EAF5F4] px-3.5 py-1 text-xs font-bold text-[#0A3D82]">
                <Icon className="size-3.5 text-[#0B5ED7]" aria-hidden />
                <span>{item.year}</span>
              </span>
              <span className="font-mono text-xs font-bold text-[#6A888A] tabular-nums">
                Mốc 0{active + 1} / 0{milestones.length}
              </span>
            </div>

            <h3 className="mt-4 text-xl leading-snug font-extrabold tracking-[-0.015em] text-[#061B42] sm:text-2xl">
              {item.title}
            </h3>
            <p className="mt-3 max-w-[68ch] text-sm leading-7 text-[#475B78] sm:text-[15.5px]">
              {item.description}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
