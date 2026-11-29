"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useState } from "react";
import { LuArrowRight, LuBrainCircuit, LuCompass, LuShieldCheck, LuSparkles } from "react-icons/lu";

const About3DScene = dynamic(() => import("./about-3d-scene").then((m) => m.About3DScene), {
  ssr: false,
  loading: () => (
    <div className="flex h-full w-full items-center justify-center">
      <div className="h-1.5 w-40 overflow-hidden rounded-full bg-blue-900/60">
        <div className="animate-donate-bar h-full w-1/2 rounded-full bg-gradient-to-r from-sky-400 via-blue-400 to-yellow-400" />
      </div>
    </div>
  ),
});

const RIASEC_NODES = [
  {
    code: "R",
    name: "Thực tế (Realistic)",
    psychology: "Thích thao tác trực tiếp, kỹ thuật, công nghệ ứng dụng và thấy kết quả hữu hình.",
    trovioAction: "Ưu tiên lọc ngành có thực hành cao, kỹ thuật – công nghệ và gợi ý tổ hợp A00/A01 phù hợp.",
  },
  {
    code: "I",
    name: "Nghiên cứu (Investigative)",
    psychology: "Ưa phân tích bản chất, giải quyết bài toán phức tạp và tìm tòi dữ liệu gốc.",
    trovioAction: "Hiển thị rõ tỷ trọng 45% RIASEC, biểu đồ xu hướng điểm chuẩn 3 năm và nguồn đề án để tự kiểm chứng.",
  },
  {
    code: "A",
    name: "Nghệ thuật (Artistic)",
    psychology: "Đề cao cá tính sáng tạo, ngại khuôn mẫu rập khuôn và cần không gian biểu đạt riêng.",
    trovioAction: "Phát hiện hồ sơ có nhiều điểm đồng hạng, không ép vào một ngành duy nhất khi điểm còn ngang nhau.",
  },
  {
    code: "S",
    name: "Xã hội (Social)",
    psychology: "Muốn kết nối, giúp đỡ cộng đồng, giảng dạy hoặc tham vấn con người.",
    trovioAction: "Cảnh báo quy tắc riêng cho ngành Sư phạm (ưu tiên NV1–NV5) và kết nối hỏi đáp sinh viên thật.",
  },
  {
    code: "E",
    name: "Quản lý (Enterprising)",
    psychology: "Nhạy bén mục tiêu, thích dẫn dắt đội nhóm, kinh doanh và ra quyết định chiến lược.",
    trovioAction: "Cung cấp Ma trận quyết định đa tiêu chí (SAW) cân đối giữa cơ hội đỗ, học phí và khu vực.",
  },
  {
    code: "C",
    name: "Nghiệp vụ (Conventional)",
    psychology: "Chuộng sự chỉn chu, cấu trúc rõ ràng, quy trình minh bạch và an toàn tính toán.",
    trovioAction: "Phân tầng An toàn / Vừa sức / Thử sức kèm thanh kéo ±2 điểm để giảm lo âu trước giờ khóa cổng.",
  },
] as const;

export function About3DCompass() {
  const [active, setActive] = useState(2); // Mặc định sáng nút A (Vàng Bee) nổi bật
  const current = RIASEC_NODES[active];

  return (
    <section
      aria-labelledby="about-3d-title"
      className="relative overflow-hidden rounded-[2rem] border border-[#96D962]/35 bg-gradient-to-br from-[#073A3B] via-[#0F4F50] to-[#145D51] p-6 text-white shadow-[0_28px_70px_rgba(7,58,59,0.28)] sm:p-10"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-24 -left-20 h-72 w-72 rounded-full bg-[#57D061]/22 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-20 -bottom-24 h-80 w-80 rounded-full bg-[#FF6531]/20 blur-3xl"
      />

      <div className="relative grid items-center gap-8 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)] lg:gap-10">
        {/* Left: Interactive 3D WebGL Viewport */}
        <div className="relative flex flex-col">
          <div className="relative h-[320px] w-full overflow-hidden rounded-2xl border border-white/15 bg-slate-950/45 backdrop-blur-sm sm:h-[390px]">
            <About3DScene activeIndex={active} />

            {/* Top HUD pill */}
            <div className="pointer-events-none absolute top-3.5 left-3.5 flex items-center gap-2 rounded-full border border-white/20 bg-slate-950/65 px-3 py-1.5 text-[11px] font-bold text-sky-200 backdrop-blur-md">
              <span className="h-2 w-2 animate-pulse rounded-full bg-yellow-400" />
              <span>Không gian 3D RIASEC · Di chuột để xoay</span>
            </div>

            {/* Bottom active node glass readout */}
            <div className="pointer-events-none absolute inset-x-3.5 bottom-3.5 rounded-xl border border-yellow-300/35 bg-slate-950/75 p-3.5 backdrop-blur-md">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-yellow-300">
                  <LuSparkles className="h-3.5 w-3.5" aria-hidden /> Nhóm {current.code} — {current.name}
                </span>
                <span className="rounded-md bg-sky-400/20 px-2 py-0.5 text-[10px] font-bold text-sky-200">
                  WebGL 60 FPS
                </span>
              </div>
              <p className="mt-1.5 text-xs leading-relaxed text-sky-100/90">{current.trovioAction}</p>
            </div>
          </div>

          {/* Interactive 6 RIASEC Node Selector */}
          <div className="mt-4 grid grid-cols-3 gap-2 sm:grid-cols-6" role="tablist" aria-label="Chọn nhóm tâm lý RIASEC">
            {RIASEC_NODES.map((node, index) => {
              const selected = index === active;
              return (
                <button
                  key={node.code}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  onClick={() => setActive(index)}
                  className={`min-h-[44px] cursor-pointer rounded-xl border px-2.5 py-2 text-center transition-all duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-yellow-300 ${
                    selected
                      ? "border-yellow-400 bg-gradient-to-r from-yellow-400 to-amber-300 text-slate-950 shadow-[0_6px_20px_rgba(250,204,21,0.4)]"
                      : "border-white/15 bg-white/5 text-sky-100 hover:border-sky-300/50 hover:bg-white/10"
                  }`}
                >
                  <strong className="block text-sm font-black">{node.code}</strong>
                  <span className={`block truncate text-[10px] font-semibold ${selected ? "text-slate-900" : "text-sky-200/80"}`}>
                    {node.name.split(" (")[0]}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Right: Deep Psychology & Project Architecture Copy */}
        <div className="space-y-5">
          <span className="inline-flex items-center gap-2 rounded-full border border-yellow-300/45 bg-yellow-400/15 px-3.5 py-1 text-xs font-bold text-yellow-200">
            <LuBrainCircuit className="h-3.5 w-3.5 text-yellow-300" aria-hidden />
            Tâm lý chọn ngành & Thiết kế lấy người học làm trung tâm
          </span>

          <h2 id="about-3d-title" className="text-2xl leading-tight font-extrabold text-white sm:text-3xl">
            Chọn ngành không phải là trò đoán may rủi — mà là quá trình thấu hiểu bản thân.
          </h2>

          <p className="text-sm leading-relaxed text-sky-100/90 sm:text-[15px]">
            Tâm lý chung của học sinh lớp 12 khi đứng trước ngưỡng cửa đại học thường vướng vào 3 rào cản lớn:{" "}
            <strong className="text-white">nhiễu loạn thang điểm</strong> giữa các phương thức xét tuyển,{" "}
            <strong className="text-white">áp lực hiệu ứng đám đông</strong> (chọn theo bạn bè hoặc ngành hot) và{" "}
            <strong className="text-white">nỗi sợ trượt</strong> dẫn đến đặt ngược thứ tự nguyện vọng.
          </p>

          <div className="rounded-2xl border border-white/15 bg-white/[0.06] p-4 backdrop-blur-md">
            <div className="flex items-start gap-3">
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-sky-400/20 text-sky-200 ring-1 ring-sky-300/30">
                <LuCompass className="h-5 w-5" aria-hidden />
              </span>
              <div>
                <strong className="block text-sm font-bold text-yellow-300">
                  Tâm lý nhóm {current.code} · {current.name}
                </strong>
                <p className="mt-1 text-xs leading-relaxed text-sky-100/90 sm:text-[13px]">{current.psychology}</p>
              </div>
            </div>
          </div>

          <ul className="space-y-2.5 text-xs text-sky-100/90 sm:text-sm">
            <li className="flex items-start gap-2.5">
              <LuShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-yellow-300" aria-hidden />
              <span>
                <strong className="text-white">Chống gán nhãn gượng gạo:</strong> Trắc nghiệm 60 câu Holland RIASEC phát
                hiện <em>hồ sơ phẳng</em> khi sở thích chưa phân hóa rõ, tuyệt đối không dùng ngày sinh hay cung hoàng đạo.
              </span>
            </li>
            <li className="flex items-start gap-2.5">
              <LuShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-yellow-300" aria-hidden />
              <span>
                <strong className="text-white">Bảo vệ tâm lý an toàn:</strong> Không đòi hỏi số điện thoại hay thông tin
                riêng tư dư thừa; cho phép chia sẻ chỉ xem tới phụ huynh để giảm xung đột giao tiếp trong gia đình.
              </span>
            </li>
          </ul>

          <div className="flex flex-wrap gap-3 pt-1">
            <Link
              href="/trac-nghiem"
              className="inline-flex min-h-[46px] items-center gap-2 rounded-xl border border-yellow-500/60 bg-gradient-to-r from-yellow-400 via-amber-300 to-yellow-400 px-5 text-sm font-extrabold text-slate-950 shadow-[0_8px_24px_rgba(250,204,21,0.4)] transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_12px_30px_rgba(234,179,8,0.55)]"
            >
              <span>Làm trắc nghiệm RIASEC</span>
              <LuArrowRight className="h-4 w-4" aria-hidden />
            </Link>
            <Link
              href="/cach-goi-y"
              className="inline-flex min-h-[46px] items-center gap-2 rounded-xl border border-white/25 bg-white/10 px-5 text-sm font-bold text-white transition-all duration-200 hover:border-white/50 hover:bg-white/15"
            >
              Xem công thức gợi ý
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
