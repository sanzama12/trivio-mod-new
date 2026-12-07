"use client";

import { useState } from "react";
import Link from "next/link";
import {
  LuArrowRight,
  LuArrowUpRight,
  LuBookOpen,
  LuBot,
  LuBuilding2,
  LuChartSpline,
  LuCheck,
  LuGraduationCap,
  LuScale,
  LuX,
  PhCompassRose,
  type PremiumIcon,
} from "@/components/ui/icons";
import { cn } from "@/lib/cn";
import styles from "./featured-benefits.module.css";

interface HandbookSpec {
  id: string;
  volume: string;
  editionTag: string;
  coverLine1: string;
  coverLine2: string;
  coverSubtitle: string;
  theme: "sky" | "yellow" | "navy" | "snow";
  icon: PremiumIcon;
  insideKicker: string;
  insideTitle: string;
  insideLead: string;
  highlights: readonly string[];
  chips: readonly string[];
  primaryAction: { label: string; href: string };
  secondaryAction?: { label: string; href: string };
}

const HANDBOOKS: readonly HandbookSpec[] = [
  {
    id: "riasec",
    volume: "01",
    editionTag: "TẬP 01 · BẢN THÂN",
    coverLine1: "HOLLAND",
    coverLine2: "RIASEC",
    coverSubtitle: "Trắc nghiệm 60 câu chuẩn O*NET & Bản đồ 6 chiều sở thích nghề nghiệp.",
    theme: "sky",
    icon: PhCompassRose,
    insideKicker: "CHƯƠNG 01 · ĐỊNH VỊ SỞ THÍCH",
    insideTitle: "Hiểu mình trước khi chọn ngành",
    insideLead:
      "Đánh giá mức độ hứng thú với 60 hoạt động thực tế để giải mã tổ hợp 3 nhóm tính cách nổi trội và ngành đại học phù hợp.",
    highlights: [
      "Bản đồ Holland 6 chiều (R · I · A · S · E · C) trực quan trên thang chuẩn",
      "Đối sánh độ tương đồng nghề nghiệp O*NET & nhóm ngành Việt Nam",
      "Tự động lưu tiến độ nháp và lịch sử kết quả vào hồ sơ tài khoản",
    ],
    chips: ["R · Thực tế", "I · Nghiên cứu", "A · Nghệ thuật", "S · Xã hội", "E · Quản lý", "C · Nghiệp vụ"],
    primaryAction: { label: "Làm trắc nghiệm RIASEC", href: "/trac-nghiem" },
    secondaryAction: { label: "Big Five 50 câu", href: "/trac-nghiem/big-five" },
  },
  {
    id: "catalog",
    volume: "02",
    editionTag: "TẬP 02 · DANH MỤC",
    coverLine1: "TRƯỜNG",
    coverLine2: "& NGÀNH",
    coverSubtitle: "Sổ tay tra cứu trường đại học, mã ngành 7 chữ số, tổ hợp môn & học phí.",
    theme: "yellow",
    icon: LuGraduationCap,
    insideKicker: "CHƯƠNG 02 · TRA CỨU ĐÀO TẠO",
    insideTitle: "Hồ sơ trường, mã ngành & học phí TB",
    insideLead:
      "Hệ thống hóa danh mục trường đại học – học viện, mã ngành cấp IV và chương trình đào tạo trên toàn quốc.",
    highlights: [
      "Tìm nhanh theo tên trường, mã trường (BKA, QSB…), khu vực và loại hình",
      "Lọc ngành học theo mã 7 chữ số và tổ hợp môn (A00, A01, D01, B00…)",
      "Hiển thị học phí trung bình/năm tính chuẩn hóa cùng điểm chuẩn THPT",
    ],
    chips: ["A00", "A01", "D01", "B00", "D07", "Công lập · Tư thục"],
    primaryAction: { label: "Tra cứu trường đại học", href: "/truong" },
    secondaryAction: { label: "Tìm ngành học", href: "/nganh" },
  },
  {
    id: "compare",
    volume: "03",
    editionTag: "TẬP 03 · BÀN CÂN",
    coverLine1: "SO SÁNH",
    coverLine2: "& XU HƯỚNG",
    coverSubtitle: "Đặt cạnh nhau trường – ngành để đối chiếu điểm chuẩn & học phí nhiều năm.",
    theme: "navy",
    icon: LuScale,
    insideKicker: "CHƯƠNG 03 · BÀN CÂN ĐỐI CHIẾU",
    insideTitle: "Đặt lên bàn cân để chọn đúng",
    insideLead:
      "Phân tích song song các lựa chọn nguyện vọng và theo dõi lịch sử biến động điểm chuẩn qua từng mùa tuyển sinh.",
    highlights: [
      "So sánh trực tiếp các trường hoặc ngành học trên cùng một bảng tiêu chí",
      "Đối chiếu ngưỡng điểm chuẩn THPT, chỉ tiêu và học phí trung bình",
      "Theo dõi xu hướng điểm chuẩn tăng – giảm đa năm theo từng ngành",
    ],
    chips: ["So sánh trường", "So sánh ngành", "Biến động điểm chuẩn"],
    primaryAction: { label: "Mở bàn cân so sánh", href: "/so-sanh" },
    secondaryAction: { label: "Xu hướng điểm", href: "/xu-huong-diem-chuan" },
  },
  {
    id: "assistant",
    volume: "04",
    editionTag: "TẬP 04 · CỐ VẤN AI",
    coverLine1: "TRỢ LÝ",
    coverLine2: "AI 24/7",
    coverSubtitle: "Hỏi đáp tức thì quy chế tuyển sinh, chọn tổ hợp môn & gợi ý sát hồ sơ.",
    theme: "snow",
    icon: LuBot,
    insideKicker: "CHƯƠNG 04 · TƯ VẤN THÔNG MINH",
    insideTitle: "Giải đáp tuyển sinh 24/7",
    insideLead:
      "Trợ lý AI kết nối trực tiếp kho tri thức điểm chuẩn, học phí và quy chế xét tuyển để trả lời câu hỏi riêng của bạn.",
    highlights: [
      "Gợi ý danh sách trường & ngành khớp mức điểm dự kiến và ngân sách học phí",
      "Giải thích chi tiết tổ hợp xét tuyển, mã ngành và phân tầng nguyện vọng",
      "Hoạt động 24/7 kèm trích dẫn dữ liệu chương trình đào tạo minh bạch",
    ],
    chips: ["Hỏi học phí < 30tr", "Gợi ý theo điểm thi", "Tư vấn tổ hợp môn"],
    primaryAction: { label: "Hỏi trợ lý AI ngay", href: "/tro-ly" },
    secondaryAction: { label: "Sổ chương trình", href: "/chuong-trinh" },
  },
] as const;

export function FeaturedBenefits() {
  const [openIndex, setOpenIndex] = useState<number | null>(null);

  const toggleBook = (idx: number) => {
    setOpenIndex((prev) => (prev === idx ? null : idx));
  };

  return (
    <section
      className="relative overflow-hidden border-y-[2.5px] border-[#041E42] bg-[#F3F8FF] py-16 sm:py-20"
      aria-labelledby="featured-benefits-title"
    >
      <div className="container-page">
        {/* SWISS-ALPINE POSTER HEADER */}
        <header className="mb-10 flex flex-col items-start justify-between gap-5 border-b-2 border-[#041E42]/12 pb-7 lg:flex-row lg:items-end">
          <div>
            <span className="inline-flex items-center gap-2 rounded-full border-[1.5px] border-[#041E42] bg-[#FFF000] px-3.5 py-1 font-display text-xs font-black tracking-[0.12em] text-[#041E42] uppercase shadow-[2px_2px_0_#041E42]">
              <LuBookOpen className="size-3.5" aria-hidden />
              Tủ sách định hướng Trovio
            </span>
            <h2
              id="featured-benefits-title"
              className="mt-3.5 font-display text-[clamp(2.35rem,4.5vw,4.05rem)] leading-[1.14] font-black tracking-[-0.02em] text-[#041E42] uppercase"
            >
              Bốn cuốn cẩm nang,{" "}
              <span className="mt-1.5 inline-block rounded-lg border-2 border-[#041E42] bg-[#28A0FA] px-3.5 pt-3 pb-1.5 leading-[1.02] text-[#FFF000] shadow-[3px_3px_0_#041E42]">
                ấn để lật mở
              </span>
            </h2>
          </div>

          <div className="flex flex-col items-start gap-2 lg:items-end">
            <p className="max-w-md text-sm font-semibold leading-relaxed text-[#354B6B] lg:text-right">
              Chạm vào từng cuốn sách để lật mở bìa 3D và khám phá bộ công cụ tra cứu, so sánh và định hướng ngành học bên trong.
            </p>
            {openIndex !== null && (
              <button
                type="button"
                onClick={() => setOpenIndex(null)}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border-[1.5px] border-[#041E42] bg-white px-3 py-1 font-display text-xs font-black tracking-wider text-[#041E42] uppercase shadow-[2px_2px_0_#041E42] transition-colors hover:bg-[#FFF000]"
              >
                <LuX className="size-3.5" aria-hidden />
                Gập tất cả sách lại
              </button>
            )}
          </div>
        </header>

        {/* 4 INTERACTIVE 3D FLIP-OPEN HARDCOVER BOOKS */}
        <div
          className={styles.shelf}
          data-has-open={openIndex !== null ? "true" : "false"}
        >
          {HANDBOOKS.map((book, idx) => {
            const isOpen = openIndex === idx;
            const Icon = book.icon;
            const nextIdx = (idx + 1) % HANDBOOKS.length;

            return (
              <article
                key={book.id}
                className={styles.bookSlot}
                data-open={isOpen ? "true" : "false"}
              >
                <div className={styles.bookSpread}>
                  <div className={styles.bookCore}>
                    <div className={styles.spineCrease} aria-hidden="true" />
                    <div className={styles.ribbon} aria-hidden="true" />

                    {/* 1. FRONT HARDCOVER LEAF (Front = Closed Cover Poster | Back = Inside Left Page when flipped -180deg) */}
                    <div className={styles.coverLeaf}>
                      {/* === OUTER FRONT HARDCOVER === */}
                      <button
                        type="button"
                        onClick={() => toggleBook(idx)}
                        aria-expanded={isOpen}
                        aria-label={`Lật mở sách ${book.coverLine1} ${book.coverLine2}`}
                        className={cn(
                          styles.coverFront,
                          "p-5 pl-8 sm:p-6 sm:pl-9",
                          book.theme === "sky" && "bg-[#28A0FA] text-white",
                          book.theme === "yellow" && "bg-[#FFF000] text-[#041E42]",
                          book.theme === "navy" && "bg-[#041E42] text-white",
                          book.theme === "snow" && "bg-white text-[#041E42]",
                        )}
                      >
                        {/* ALTAVAL Swiss-Alpine Diagonal Slope & Cable Motif on every Book Cover */}
                        <CoverPosterArtwork theme={book.theme} />

                        {/* Top Row: Volume Edition Pill + Spine Icon */}
                        <div className="relative z-10 flex w-full items-center justify-between gap-2">
                          <span
                            className={cn(
                              styles.coverEditionPill,
                              "inline-flex items-center gap-1.5 rounded-full border-[1.5px] border-[#041E42] px-2.5 py-0.5 font-display text-[11px] font-black tracking-[0.08em] whitespace-nowrap uppercase",
                              book.theme === "yellow"
                                ? "bg-[#041E42] text-[#FFF000]"
                                : "bg-[#FFF000] text-[#041E42]",
                            )}
                          >
                            {book.editionTag}
                          </span>
                          <span
                            className={cn(
                              styles.coverIconBadge,
                              "flex size-9 shrink-0 items-center justify-center rounded-xl border-[1.5px] border-[#041E42] shadow-[2px_2px_0_#041E42]",
                              book.theme === "navy"
                                ? "bg-[#28A0FA] text-white"
                                : book.theme === "yellow"
                                  ? "bg-white text-[#041E42]"
                                  : "bg-[#FFF000] text-[#041E42]",
                            )}
                          >
                            <Icon className="size-4.5" aria-hidden />
                          </span>
                        </div>

                        {/* Middle Row: Monumental Condensed Poster Cover Title */}
                        <div className="relative z-10 my-auto py-3">
                          <span
                            className={cn(
                              "block font-display text-xs font-black tracking-[0.16em] uppercase",
                              (book.theme === "sky" || book.theme === "navy") ? "text-white/90" : "text-[#041E42]/80",
                            )}
                          >
                            CUỐN {book.volume}
                          </span>
                          <h3
                            className={cn(
                              styles.coverTitle,
                              "mt-1 font-display text-[2.4rem] leading-[0.9] font-black tracking-[-0.025em] uppercase sm:text-[2.7rem]",
                            )}
                          >
                            <span
                              className={cn(
                                "block",
                                book.theme === "sky" && "text-[#FFF000]",
                                book.theme === "yellow" && "text-[#041E42]",
                                book.theme === "navy" && "text-[#FFF000]",
                                book.theme === "snow" && "text-[#041E42]",
                              )}
                            >
                              {book.coverLine1}
                            </span>
                            <span
                              className={cn(
                                "block",
                                book.theme === "sky" && "text-white",
                                book.theme === "yellow" && "text-[#041E42]",
                                book.theme === "navy" && "text-white",
                                book.theme === "snow" && "text-[#28A0FA]",
                              )}
                            >
                              {book.coverLine2}
                            </span>
                          </h3>
                          <p
                            className={cn(
                              styles.coverSubtitle,
                              "mt-3 max-w-[225px] text-xs font-semibold leading-relaxed sm:text-[13px]",
                              book.theme === "sky" && "text-white",
                              book.theme === "yellow" && "text-[#041E42]/90",
                              book.theme === "navy" && "text-[#E2F0FF]",
                              book.theme === "snow" && "text-[#2B4263]",
                            )}
                          >
                            {book.coverSubtitle}
                          </p>
                        </div>

                        {/* Bottom Row: Iconic Circular Stamp "LẬT SÁCH" */}
                        <div className="relative z-10 flex w-full items-end justify-between gap-2 pt-2">
                          <span
                            className={cn(
                              styles.coverOpenHint,
                              "font-display text-xs font-black tracking-wider uppercase underline underline-offset-4",
                              (book.theme === "sky" || book.theme === "navy") ? "text-white" : "text-[#041E42]",
                            )}
                          >
                            Ấn để mở sách →
                          </span>
                          <span
                            className={cn(
                              styles.coverStamp,
                              "ml-auto flex size-16 shrink-0 flex-col items-center justify-center rounded-full border-2 border-[#041E42] text-center font-display text-[11px] leading-[0.95] font-black uppercase shadow-[3px_3px_0_#041E42]",
                              book.theme === "yellow"
                                ? "bg-[#041E42] text-[#FFF000]"
                                : "bg-[#FFF000] text-[#041E42]",
                            )}
                          >
                            <span>Lật</span>
                            <span>sách</span>
                          </span>
                        </div>
                      </button>

                      {/* === INSIDE LEFT PAGE (Revealed when cover flips -180deg!) === */}
                      <div
                        className={cn(
                          styles.coverInsideLeft,
                          "p-5 sm:p-6",
                          book.theme === "navy"
                            ? "bg-[#041E42] text-white"
                            : book.theme === "yellow"
                              ? "bg-[#FFF000] text-[#041E42]"
                              : "bg-[#28A0FA] text-white",
                        )}
                      >
                        <InsideLeftArtwork theme={book.theme} />

                        <div className="relative z-10 flex items-center justify-between gap-2">
                          <span
                            className={cn(
                              "inline-flex items-center gap-1.5 rounded-full border-[1.5px] border-[#041E42] px-3 py-0.5 font-display text-xs font-black tracking-wider uppercase",
                              book.theme === "yellow"
                                ? "bg-white text-[#041E42]"
                                : "bg-[#FFF000] text-[#041E42]",
                            )}
                          >
                            CUỐN {book.volume} / 04
                          </span>
                          <button
                            type="button"
                            onClick={() => setOpenIndex(null)}
                            className="inline-flex cursor-pointer items-center gap-1 rounded-full border-[1.5px] border-[#041E42] bg-white px-2.5 py-1 font-display text-xs font-black tracking-wider text-[#041E42] uppercase shadow-[2px_2px_0_#041E42] transition-colors hover:bg-[#FFF000]"
                          >
                            <LuX className="size-3.5" aria-hidden />
                            Đóng bìa
                          </button>
                        </div>

                        <div className="relative z-10 my-auto py-3">
                          <div className="inline-flex size-11 items-center justify-center rounded-2xl border-2 border-[#041E42] bg-white text-[#041E42] shadow-[3px_3px_0_#041E42]">
                            <Icon className="size-5.5" aria-hidden />
                          </div>
                          <p
                            className={cn(
                              "mt-3 font-display text-4xl leading-[0.88] font-black tracking-[-0.03em] uppercase sm:text-[2.65rem]",
                              book.theme === "yellow" ? "text-[#041E42]" : "text-[#FFF000]",
                            )}
                          >
                            {book.coverLine1}
                            <br />
                            <span className={book.theme === "yellow" ? "text-[#041E42]" : "text-white"}>
                              {book.coverLine2}
                            </span>
                          </p>

                          {/* Topic / Combo Tag Chips on Left Spread */}
                          <div className="mt-4 flex flex-wrap gap-1.5">
                            {book.chips.map((chip) => (
                              <span
                                key={chip}
                                className="rounded-md border-[1.5px] border-[#041E42] bg-white px-2 py-0.5 font-display text-[11px] font-black tracking-wide text-[#041E42] uppercase"
                              >
                                {chip}
                              </span>
                            ))}
                          </div>
                        </div>

                        <div className="relative z-10 flex items-center justify-between border-t border-current/20 pt-2.5 text-[11px] font-bold">
                          <span>TRANG TRÁI · {book.volume}A</span>
                          <button
                            type="button"
                            onClick={() => toggleBook(nextIdx)}
                            className="cursor-pointer font-display text-xs font-black tracking-wider uppercase underline underline-offset-4"
                          >
                            Lật cuốn {HANDBOOKS[nextIdx].volume} →
                          </button>
                        </div>
                      </div>
                    </div>

                    {/* 2. INSIDE RIGHT PAGE (Editorial Content Page uncovered when Front Cover flips left) */}
                    <div
                      className={cn(
                        styles.rightPageShell,
                        "justify-between p-5 pr-6 sm:p-6 sm:pr-7",
                      )}
                      aria-hidden={!isOpen}
                    >
                      <div className="min-h-0">
                        <div className="flex items-center justify-between gap-2 border-b border-[#041E42]/12 pb-2">
                          <span className="font-display text-xs font-black tracking-[0.1em] text-[#1582E6] uppercase">
                            {book.insideKicker}
                          </span>
                          <span className="font-mono text-[11px] font-bold text-slate-400">
                            TR.{book.volume}B
                          </span>
                        </div>

                        <h4 className="mt-2.5 font-display text-[1.45rem] leading-[0.98] font-black tracking-[-0.02em] text-[#041E42] uppercase sm:text-[1.65rem]">
                          {book.insideTitle}
                        </h4>
                        <p className="mt-1.5 text-xs font-medium leading-relaxed text-[#354B6B] sm:text-[12.5px]">
                          {book.insideLead}
                        </p>

                        <ul className="mt-2.5 space-y-1.5">
                          {book.highlights.map((item) => (
                            <li
                              key={item}
                              className="flex items-start gap-2 rounded-xl border border-[#041E42]/12 bg-[#F3F8FF] px-2.5 py-1.5 text-[11.5px] font-semibold leading-snug text-[#041E42] sm:text-xs"
                            >
                              <span className="mt-0.5 flex size-4 shrink-0 items-center justify-center rounded-full border border-[#041E42] bg-[#FFF000] text-[#041E42]">
                                <LuCheck className="size-2.5" aria-hidden />
                              </span>
                              <span>{item}</span>
                            </li>
                          ))}
                        </ul>
                      </div>

                      {/* Inside Right Page Action Footer */}
                      <div className="mt-3 flex shrink-0 flex-wrap items-center justify-between gap-2 border-t border-[#041E42]/12 pt-2.5">
                        <Link
                          href={book.primaryAction.href}
                          tabIndex={isOpen ? 0 : -1}
                          className="inline-flex items-center gap-1.5 rounded-full border-2 border-[#041E42] bg-[#FFF000] px-3.5 py-1.5 font-display text-[13px] font-black tracking-wider text-[#041E42] uppercase shadow-[3px_3px_0_#041E42] transition-all hover:-translate-y-0.5 hover:bg-[#28A0FA] hover:text-white"
                        >
                          <span>{book.primaryAction.label}</span>
                          <LuArrowUpRight className="size-3.5" aria-hidden />
                        </Link>

                        {book.secondaryAction && (
                          <Link
                            href={book.secondaryAction.href}
                            tabIndex={isOpen ? 0 : -1}
                            className="inline-flex items-center gap-1 font-display text-xs font-black tracking-wider text-[#041E42] uppercase hover:text-[#1582E6] hover:underline"
                          >
                            <span>{book.secondaryAction.label}</span>
                            <LuArrowRight className="size-3.5" aria-hidden />
                          </Link>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}

/** Họa tiết cắt chéo dốc tuyết & cáp treo ALTAVAL riêng cho bìa ngoài từng cuốn sách (đặt gọn góc phải để không bao giờ cắt ngang chữ) */
function CoverPosterArtwork({ theme }: { theme: HandbookSpec["theme"] }) {
  const upperSlopeColor =
    theme === "sky"
      ? "#FFFFFF"
      : theme === "yellow"
        ? "#FFFFFF"
        : theme === "navy"
          ? "#28A0FA"
          : "#E5F2FF";
  const lowerRidgeColor =
    theme === "sky"
      ? "#FFFFFF"
      : theme === "yellow"
        ? "#28A0FA"
        : theme === "navy"
          ? "#28A0FA"
          : "#28A0FA";

  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 300 440"
      preserveAspectRatio="none"
      className="pointer-events-none absolute inset-0 z-0 h-full w-full"
    >
      {/* Upper-Right Solid Diagonal Alpine Snow Cutout (clear of center title & subtitle) */}
      <path d="M 206 0 L 300 0 L 300 138 Z" fill={upperSlopeColor} />
      {/* Lower-Right Solid Alpine Ridge framing the circular "LẬT SÁCH" stamp */}
      <path d="M 188 440 L 248 352 L 300 334 L 300 440 Z" fill={lowerRidgeColor} />
      {/* Diagonal Steel Cable & Mini Yellow Gondola tucked cleanly in upper-right sky zone */}
      <line
        x1="128"
        y1="0"
        x2="300"
        y2="124"
        stroke={theme === "navy" ? "#FFFFFF" : "#041E42"}
        strokeWidth="2.4"
      />
      <line
        x1="244"
        y1="84"
        x2="244"
        y2="100"
        stroke={theme === "navy" ? "#FFFFFF" : "#041E42"}
        strokeWidth="2"
      />
      <rect
        x="231"
        y="100"
        width="26"
        height="17"
        rx="4.5"
        fill="#FFF000"
        stroke={theme === "navy" ? "#FFFFFF" : "#041E42"}
        strokeWidth="2"
      />
    </svg>
  );
}

/** Họa tiết trang bìa trong bên trái khi sách lật mở */
function InsideLeftArtwork({ theme }: { theme: HandbookSpec["theme"] }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 300 440"
      preserveAspectRatio="none"
      className="pointer-events-none absolute inset-0 z-0 h-full w-full"
    >
      <path
        d="M 205 0 L 300 0 L 300 170 Z"
        fill={theme === "yellow" ? "#FFFFFF" : theme === "navy" ? "#28A0FA" : "#FFFFFF"}
        fillOpacity="0.22"
      />
      <line x1="0" y1="78" x2="300" y2="215" stroke="#041E42" strokeOpacity="0.24" strokeWidth="2" />
    </svg>
  );
}
