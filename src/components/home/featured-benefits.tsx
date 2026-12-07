import Link from "next/link";
import {
  LuArrowUpRight,
  LuBot,
  LuBuilding2,
  LuChartSpline,
  LuGraduationCap,
  LuScale,
  PhCompassRose,
} from "@/components/ui/icons";

const COMBO_TAGS = ["A00", "A01", "D01", "B00", "D07"] as const;

const AI_PROMPTS = [
  "25 điểm tổ hợp A01 hợp trường nào tại TP.HCM?",
  "Ngành Công nghệ thông tin học phí TB dưới 30 triệu?",
] as const;

export function FeaturedBenefits() {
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
              <span className="size-1.5 rounded-full bg-[#041E42]" aria-hidden="true" />
              Hệ sinh thái Trovio
            </span>
            <h2
              id="featured-benefits-title"
              className="mt-3.5 font-display text-[clamp(2.5rem,4.9vw,4.35rem)] leading-[0.94] font-black tracking-[-0.025em] text-[#041E42] uppercase"
            >
              Một điểm chạm,{" "}
              <span className="inline-block bg-[#28A0FA] px-2.5 py-0.5 text-[#FFF000]">
                mở nhiều hướng đi
              </span>
            </h2>
          </div>

          <p className="max-w-md text-sm font-semibold leading-relaxed text-[#354B6B] lg:text-right">
            Sáu trạm công cụ miễn phí kết nối liền mạch từ khám phá bản thân, tra cứu điểm chuẩn – học phí đến đối chiếu nguyện vọng đại học.
          </p>
        </header>

        {/* ASYMMETRIC 12-COLUMN ALTAVAL POSTER BENTO MOSAIC */}
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          {/* 1. HERO POSTER TILE (7 COLS): HOLLAND RIASEC — SKY BLUE #28A0FA + SOLID WHITE DIAGONAL SLOPE */}
          <Link
            href="/trac-nghiem"
            className="group relative isolate flex min-h-[310px] flex-col justify-between overflow-hidden rounded-[26px] border-[2.5px] border-[#041E42] bg-[#28A0FA] p-6 shadow-[6px_6px_0_#041E42] transition-all duration-200 hover:-translate-x-0.5 hover:-translate-y-0.5 hover:shadow-[9px_9px_0_#041E42] sm:p-8 lg:col-span-7"
          >
            {/* Solid White Diagonal Alpine Mountain Cut & Cable Vector (kept cleanly to the right of body copy) */}
            <svg
              aria-hidden="true"
              viewBox="0 0 760 360"
              preserveAspectRatio="none"
              className="pointer-events-none absolute inset-0 -z-10 hidden h-full w-full sm:block"
            >
              <path
                d="M 565 0 L 760 0 L 760 215 C 675 215 600 265 520 360 L 430 360 Z"
                fill="#FFFFFF"
              />
              <line x1="340" y1="0" x2="760" y2="225" stroke="#041E42" strokeWidth="3" />
              <line x1="635" y1="158" x2="635" y2="180" stroke="#041E42" strokeWidth="2.5" />
              <rect x="615" y="180" width="40" height="25" rx="7" fill="#FFF000" stroke="#041E42" strokeWidth="2" />
              <rect x="620" y="184" width="30" height="11" rx="3" fill="#28A0FA" stroke="#041E42" strokeWidth="1.2" />
            </svg>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className="inline-flex items-center gap-1.5 rounded-full border-[1.5px] border-[#041E42] bg-[#FFF000] px-3 py-1 font-display text-xs font-black tracking-[0.1em] text-[#041E42] uppercase">
                <PhCompassRose className="size-3.5" aria-hidden />
                Trắc nghiệm 60 câu chuẩn O*NET
              </span>

              {/* Architectural 6-Axis Holland Hexagon Emblem */}
              <div
                aria-hidden="true"
                className="hidden items-center gap-1.5 rounded-full border-[1.5px] border-[#041E42] bg-white px-3 py-1 font-display text-xs font-black tracking-wider text-[#041E42] shadow-[2px_2px_0_#041E42] sm:inline-flex"
              >
                <span>R</span>
                <span className="text-[#28A0FA]">·</span>
                <span>I</span>
                <span className="text-[#28A0FA]">·</span>
                <span>A</span>
                <span className="text-[#28A0FA]">·</span>
                <span>S</span>
                <span className="text-[#28A0FA]">·</span>
                <span>E</span>
                <span className="text-[#28A0FA]">·</span>
                <span>C</span>
              </div>
            </div>

            {/* Split Poster Display Typography: Yellow on Sky Blue | Deep Navy on Solid White */}
            <div className="my-5">
              <div aria-hidden="true" className="flex flex-wrap items-baseline gap-x-3 select-none">
                <span className="font-display text-5xl leading-[0.88] font-black tracking-[-0.03em] text-[#FFF000] uppercase sm:text-7xl">
                  HOLLAND
                </span>
                <span className="font-display text-5xl leading-[0.88] font-black tracking-[-0.03em] text-[#041E42] uppercase drop-shadow-[0_1px_0_#ffffff] sm:text-7xl">
                  RIASEC
                </span>
              </div>
              <h3 className="mt-3 max-w-[21rem] text-xl font-extrabold tracking-tight text-white sm:max-w-[22rem] sm:text-2xl">
                Hiểu sở thích nghề nghiệp
              </h3>
              <p className="mt-1.5 max-w-[21rem] text-sm font-semibold leading-relaxed text-white sm:max-w-[22.5rem]">
                Làm trắc nghiệm Holland RIASEC 60 câu để xem Bản đồ Holland 6 chiều, chân dung nghề nghiệp và ngành đại học phù hợp.
              </p>
            </div>

            <div className="flex items-end justify-between gap-4">
              <span className="inline-flex items-center gap-1.5 rounded-full border-[1.5px] border-[#041E42] bg-white px-3.5 py-1.5 font-display text-xs font-black tracking-wider text-[#041E42] uppercase">
                Miễn phí · Lưu kết quả trực tuyến
              </span>

              {/* Iconic Solid Circular #FFF000 Stamp CTA */}
              <span className="flex size-22 shrink-0 flex-col items-center justify-center rounded-full border-2 border-[#041E42] bg-[#FFF000] text-center font-display text-sm leading-[0.96] font-black text-[#041E42] uppercase shadow-[4px_4px_0_#041E42] transition-transform duration-200 group-hover:scale-105 group-hover:-rotate-6 sm:size-24 sm:text-base">
                <span>Làm</span>
                <span>trắc nghiệm</span>
                <LuArrowUpRight className="mt-0.5 size-4" aria-hidden />
              </span>
            </div>
          </Link>

          {/* 2. DEEP MIDNIGHT NAVY CONTRAST POSTER (5 COLS): SO SÁNH TRƯỜNG & NGÀNH */}
          <Link
            href="/so-sanh"
            className="group relative isolate flex min-h-[310px] flex-col justify-between overflow-hidden rounded-[26px] border-[2.5px] border-[#041E42] bg-[#041E42] p-6 text-white shadow-[6px_6px_0_#28A0FA] transition-all duration-200 hover:-translate-x-0.5 hover:-translate-y-0.5 hover:shadow-[9px_9px_0_#28A0FA] sm:p-8 lg:col-span-5"
          >
            {/* Crisp Sky-Blue Top-Right Geometric Wedge */}
            <svg
              aria-hidden="true"
              viewBox="0 0 520 360"
              preserveAspectRatio="none"
              className="pointer-events-none absolute inset-0 -z-10 h-full w-full"
            >
              <path d="M 365 0 L 520 0 L 520 145 Z" fill="#28A0FA" />
            </svg>

            <div className="flex items-center justify-between gap-3">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-white/25 bg-white/10 px-3 py-1 font-display text-xs font-black tracking-[0.1em] text-[#FFF000] uppercase">
                <LuScale className="size-3.5" aria-hidden />
                Bàn cân trực quan
              </span>
            </div>

            <div className="my-4">
              <h3 className="font-display text-4xl leading-[0.94] font-black tracking-[-0.02em] text-[#FFF000] uppercase sm:text-5xl">
                So sánh
                <br />
                <span className="text-white">trường &amp; ngành</span>
              </h3>
              <p className="mt-2.5 text-sm font-medium leading-relaxed text-[#D8EAFF]">
                Đặt cạnh nhau các lựa chọn để đối chiếu học phí trung bình, chỉ tiêu, tổ hợp xét tuyển và xu hướng điểm chuẩn.
              </p>

              {/* Mini Side-by-Side Telemetry Bars */}
              <div
                aria-hidden="true"
                className="mt-4 space-y-2 rounded-2xl border border-white/15 bg-white/[0.06] p-3.5"
              >
                <div className="flex items-center gap-2.5 text-xs font-bold">
                  <span className="w-16 shrink-0 font-display tracking-wider text-[#FFF000] uppercase">Lựa chọn A</span>
                  <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-white/15">
                    <div className="h-full w-[84%] rounded-full bg-[#FFF000]" />
                  </div>
                  <span className="font-mono text-[11px] text-white tabular-nums">27.8đ</span>
                </div>
                <div className="flex items-center gap-2.5 text-xs font-bold">
                  <span className="w-16 shrink-0 font-display tracking-wider text-[#7CC7FF] uppercase">Lựa chọn B</span>
                  <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-white/15">
                    <div className="h-full w-[68%] rounded-full bg-[#28A0FA]" />
                  </div>
                  <span className="font-mono text-[11px] text-white tabular-nums">25.4đ</span>
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between pt-1">
              <span className="inline-flex items-center gap-2 rounded-full border-2 border-[#041E42] bg-[#FFF000] px-4 py-2 font-display text-sm font-black tracking-wider text-[#041E42] uppercase transition-colors group-hover:bg-white">
                So sánh ngay
                <LuArrowUpRight className="size-4" aria-hidden />
              </span>
            </div>
          </Link>

          {/* 3. SOLAR YELLOW TICKET POSTER (4 COLS): TRA CỨU TRƯỜNG ĐẠI HỌC */}
          <Link
            href="/truong"
            className="group relative flex flex-col justify-between overflow-hidden rounded-[24px] border-[2.5px] border-[#041E42] bg-[#FFF000] p-6 text-[#041E42] shadow-[5px_5px_0_#041E42] transition-all duration-200 hover:-translate-x-0.5 hover:-translate-y-0.5 hover:shadow-[8px_8px_0_#041E42] lg:col-span-4"
          >
            <div className="flex items-center justify-between gap-3">
              <span className="inline-flex size-11 items-center justify-center rounded-xl border-2 border-[#041E42] bg-white text-[#041E42] shadow-[2px_2px_0_#041E42]">
                <LuBuilding2 className="size-5" aria-hidden />
              </span>
              <span className="rounded-full border-[1.5px] border-[#041E42] bg-white px-3 py-0.5 font-display text-xs font-black tracking-wider uppercase">
                Công lập · Tư thục · Quốc tế
              </span>
            </div>

            <div className="my-5">
              <h3 className="font-display text-3xl leading-[0.96] font-black tracking-[-0.02em] text-[#041E42] uppercase sm:text-[34px]">
                Tra cứu trường đại học
              </h3>
              <p className="mt-2.5 text-sm font-semibold leading-relaxed text-[#041E42]/85">
                Xem thông tin tổng quan, cơ sở đào tạo, học phí trung bình theo quy tắc chuẩn và ngưỡng điểm chuẩn nhiều năm.
              </p>
            </div>

            <div>
              <span className="inline-flex items-center gap-2 rounded-full border-2 border-[#041E42] bg-[#041E42] px-4 py-2 font-display text-sm font-black tracking-wider text-[#FFF000] uppercase transition-colors group-hover:bg-white group-hover:text-[#041E42]">
                Tìm trường
                <LuArrowUpRight className="size-4" aria-hidden />
              </span>
            </div>
          </Link>

          {/* 4. CRISP SNOW-WHITE COMBO EXPLORER CARD (4 COLS): KHÁM PHÁ & LỌC NGÀNH HỌC */}
          <Link
            href="/nganh"
            className="group relative flex flex-col justify-between overflow-hidden rounded-[24px] border-[2.5px] border-[#041E42] bg-white p-6 text-[#041E42] shadow-[5px_5px_0_#041E42] transition-all duration-200 hover:-translate-x-0.5 hover:-translate-y-0.5 hover:shadow-[8px_8px_0_#041E42] lg:col-span-4"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex size-11 items-center justify-center rounded-xl border-2 border-[#041E42] bg-[#28A0FA] text-white shadow-[2px_2px_0_#041E42]">
                <LuGraduationCap className="size-5" aria-hidden />
              </span>
              <div aria-hidden="true" className="flex flex-wrap justify-end gap-1">
                {COMBO_TAGS.map((code, i) => (
                  <span
                    key={code}
                    className={
                      i === 0
                        ? "rounded-md border-[1.5px] border-[#041E42] bg-[#FFF000] px-2 py-0.5 font-mono text-[11px] font-black text-[#041E42]"
                        : "rounded-md border border-[#041E42]/25 bg-[#F3F8FF] px-2 py-0.5 font-mono text-[11px] font-bold text-[#041E42]"
                    }
                  >
                    {code}
                  </span>
                ))}
              </div>
            </div>

            <div className="my-5">
              <h3 className="font-display text-3xl leading-[0.96] font-black tracking-[-0.02em] text-[#041E42] uppercase sm:text-[34px]">
                Khám phá &amp; lọc ngành học
              </h3>
              <p className="mt-2.5 text-sm font-medium leading-relaxed text-[#354B6B]">
                Lọc nhanh ngành đào tạo theo mã ngành 7 chữ số, điểm chuẩn, tổ hợp môn, khu vực và mức học phí.
              </p>
            </div>

            <div>
              <span className="inline-flex items-center gap-2 rounded-full border-2 border-[#041E42] bg-[#28A0FA] px-4 py-2 font-display text-sm font-black tracking-wider text-white uppercase shadow-[2px_2px_0_#041E42] transition-colors group-hover:bg-[#FFF000] group-hover:text-[#041E42]">
                Tìm ngành
                <LuArrowUpRight className="size-4" aria-hidden />
              </span>
            </div>
          </Link>

          {/* 5. CRISP SNOW-WHITE SPARKLINE CHART CARD (4 COLS): XU HƯỚNG ĐIỂM CHUẨN */}
          <Link
            href="/xu-huong-diem-chuan"
            className="group relative flex flex-col justify-between overflow-hidden rounded-[24px] border-[2.5px] border-[#041E42] bg-white p-6 text-[#041E42] shadow-[5px_5px_0_#041E42] transition-all duration-200 hover:-translate-x-0.5 hover:-translate-y-0.5 hover:shadow-[8px_8px_0_#041E42] lg:col-span-4"
          >
            <div className="flex items-center justify-between gap-3">
              <span className="inline-flex size-11 items-center justify-center rounded-xl border-2 border-[#041E42] bg-[#FFF000] text-[#041E42] shadow-[2px_2px_0_#041E42]">
                <LuChartSpline className="size-5" aria-hidden />
              </span>

              {/* Crisp Multi-Year Cutoff Sparkline SVG */}
              <svg
                aria-hidden="true"
                viewBox="0 0 132 42"
                className="h-10 w-32 overflow-visible"
              >
                <path
                  d="M 6 34 L 44 26 L 84 29 L 124 10 L 124 38 L 6 38 Z"
                  fill="#28A0FA"
                  fillOpacity="0.16"
                />
                <path
                  d="M 6 34 L 44 26 L 84 29 L 124 10"
                  fill="none"
                  stroke="#041E42"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <circle cx="44" cy="26" r="3.5" fill="#FFFFFF" stroke="#041E42" strokeWidth="2" />
                <circle cx="84" cy="29" r="3.5" fill="#FFFFFF" stroke="#041E42" strokeWidth="2" />
                <circle cx="124" cy="10" r="5" fill="#FFF000" stroke="#041E42" strokeWidth="2" />
              </svg>
            </div>

            <div className="my-5">
              <h3 className="font-display text-3xl leading-[0.96] font-black tracking-[-0.02em] text-[#041E42] uppercase sm:text-[34px]">
                Xu hướng điểm chuẩn
              </h3>
              <p className="mt-2.5 text-sm font-medium leading-relaxed text-[#354B6B]">
                Theo dõi biến động điểm chuẩn nhiều năm theo từng trường, ngành và phương thức xét tuyển trên thang 30.
              </p>
            </div>

            <div>
              <span className="inline-flex items-center gap-2 rounded-full border-2 border-[#041E42] bg-white px-4 py-2 font-display text-sm font-black tracking-wider text-[#041E42] uppercase shadow-[2px_2px_0_#041E42] transition-colors group-hover:bg-[#FFF000]">
                Xem xu hướng
                <LuArrowUpRight className="size-4" aria-hidden />
              </span>
            </div>
          </Link>

          {/* 6. PANORAMIC ALPINE CABLE-STATION BAR (12 COLS): TRỢ LÝ AI TƯ VẤN 24/7 */}
          <Link
            href="/tro-ly"
            className="group relative isolate flex flex-col justify-between gap-6 overflow-hidden rounded-[26px] border-[2.5px] border-[#041E42] bg-[#28A0FA] p-6 text-white shadow-[6px_6px_0_#041E42] transition-all duration-200 hover:-translate-x-0.5 hover:-translate-y-0.5 hover:shadow-[9px_9px_0_#041E42] sm:p-7 lg:col-span-12 lg:flex-row lg:items-center"
          >
            {/* Solid White Diagonal Right Slope */}
            <svg
              aria-hidden="true"
              viewBox="0 0 1200 180"
              preserveAspectRatio="none"
              className="pointer-events-none absolute inset-0 -z-10 hidden h-full w-full lg:block"
            >
              <path d="M 885 0 L 1200 0 L 1200 180 L 765 180 Z" fill="#FFFFFF" />
              <line x1="720" y1="0" x2="1120" y2="180" stroke="#041E42" strokeWidth="3" />
            </svg>

            <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
              <span className="inline-flex size-14 shrink-0 items-center justify-center rounded-2xl border-2 border-[#041E42] bg-[#FFF000] text-[#041E42] shadow-[3px_3px_0_#041E42]">
                <LuBot className="size-7" aria-hidden />
              </span>
              <div>
                <div className="flex flex-wrap items-center gap-2.5">
                  <h3 className="font-display text-3xl leading-none font-black tracking-[-0.02em] text-[#FFF000] uppercase sm:text-4xl">
                    Trợ lý AI tư vấn 24/7
                  </h3>
                  <span className="rounded-full border-[1.5px] border-[#041E42] bg-white px-2.5 py-0.5 font-display text-xs font-black tracking-wider text-[#041E42] uppercase">
                    Phản hồi tức thì
                  </span>
                </div>
                <p className="mt-1.5 max-w-2xl text-sm font-semibold leading-relaxed text-white">
                  Hỏi đáp nhanh về quy chế tuyển sinh, chọn tổ hợp môn, học phí trung bình và gợi ý ngành đào tạo sát hồ sơ.
                </p>
                <div aria-hidden="true" className="mt-3 flex flex-wrap gap-2">
                  {AI_PROMPTS.map((prompt) => (
                    <span
                      key={prompt}
                      className="rounded-full border border-white/35 bg-[#041E42]/25 px-3 py-1 text-xs font-semibold text-white"
                    >
                      &ldquo;{prompt}&rdquo;
                    </span>
                  ))}
                </div>
              </div>
            </div>

            <div className="shrink-0 lg:pl-4">
              <span className="inline-flex items-center gap-2 rounded-full border-2 border-[#041E42] bg-[#FFF000] px-6 py-3 font-display text-base font-black tracking-wider text-[#041E42] uppercase shadow-[4px_4px_0_#041E42] transition-transform duration-200 group-hover:scale-105">
                Hỏi trợ lý AI
                <LuArrowUpRight className="size-5" aria-hidden />
              </span>
            </div>
          </Link>
        </div>
      </div>
    </section>
  );
}
