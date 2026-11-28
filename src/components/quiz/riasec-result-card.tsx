"use client";

import { useState } from "react";
import { LuArrowDown, LuAward, LuDownload, LuPrinter, LuSparkles } from "react-icons/lu";
import { RIASEC_INFO, RIASEC_ORDER } from "@/domain/riasec";
import type { RiasecResult, RiasecType } from "@/domain/types";
import { cn } from "@/lib/cn";

const ACTIVITY_TAGLINE: Record<RiasecType, string> = {
  R: "Thực hành kỹ thuật & vận hành trực tiếp",
  I: "Tìm tòi, nghiên cứu & phân tích chuyên sâu",
  A: "Sáng tạo ý tưởng, thẩm mỹ & biểu đạt",
  S: "Kết nối, hỗ trợ & phát triển con người",
  E: "Khởi xướng, thuyết phục & dẫn dắt mục tiêu",
  C: "Tổ chức hệ thống, số liệu & quy trình chuẩn",
};

function wrapCanvasText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
): string[] {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let line = "";
  for (const word of words) {
    const candidate = line ? `${line} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxWidth) {
      line = candidate;
    } else {
      if (line) lines.push(line);
      line = word;
    }
  }
  if (line) lines.push(line);
  return lines;
}

function downloadPaperCardPng(result: RiasecResult, holderName: string) {
  const width = 1280;
  const height = 740;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  // Background & stacked backing sheet
  ctx.fillStyle = "#f1f5f9";
  ctx.fillRect(0, 0, width, height);

  ctx.save();
  ctx.translate(width / 2, height / 2);
  ctx.rotate(-0.012);
  ctx.fillStyle = "#f4ede0";
  ctx.strokeStyle = "#ded3bc";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(-580, -312, 1160, 624, 24);
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // Main warm ivory cotton paper card
  ctx.save();
  ctx.shadowColor = "rgba(15, 23, 42, 0.16)";
  ctx.shadowBlur = 34;
  ctx.shadowOffsetY = 14;
  ctx.fillStyle = "#fffdf7";
  ctx.beginPath();
  ctx.roundRect(64, 58, 1152, 624, 24);
  ctx.fill();
  ctx.restore();

  // Outer & inner embossed borders
  ctx.strokeStyle = "#d8ccb2";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(64, 58, 1152, 624, 24);
  ctx.stroke();

  ctx.strokeStyle = "#ebe2ce";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(80, 74, 1120, 592, 18);
  ctx.stroke();

  // Subtle paper micro-grain dots
  ctx.fillStyle = "rgba(161, 138, 92, 0.09)";
  for (let x = 104; x < 1180; x += 28) {
    for (let y = 98; y < 650; y += 28) {
      ctx.fillRect(x, y, 1.5, 1.5);
    }
  }

  // Top-right embossed stamp seal
  ctx.save();
  ctx.translate(1110, 152);
  ctx.strokeStyle = "rgba(29, 78, 216, 0.32)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, 0, 44, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([4, 4]);
  ctx.beginPath();
  ctx.arc(0, 0, 35, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = "#1d4ed8";
  ctx.font = "700 12px Georgia, serif";
  ctx.textAlign = "center";
  ctx.fillText("TRIOVO", 0, -4);
  ctx.fillStyle = "#b45309";
  ctx.font = "700 10px sans-serif";
  ctx.fillText("RIASEC 60", 0, 14);
  ctx.restore();

  // Header & holder info
  const dateText = new Date(result.completedAt).toLocaleDateString("vi-VN");
  ctx.fillStyle = "#b45309";
  ctx.font = "700 13px sans-serif";
  ctx.fillText("DANH THIẾP HỒ SƠ SỞ THÍCH · HOLLAND RIASEC", 116, 126);

  ctx.fillStyle = "#0f172a";
  ctx.font = "700 30px Georgia, serif";
  ctx.fillText(holderName || "Học sinh định hướng TriOVO", 116, 174);

  const codeLine = result.isFlatProfile
    ? "Hồ sơ cân bằng (6 nhóm tương đồng)"
    : result.code.map((type) => `${type} · ${RIASEC_INFO[type].label}`).join("   |   ");
  ctx.fillStyle = "#1d4ed8";
  ctx.font = "700 22px sans-serif";
  ctx.fillText(codeLine, 116, 224);

  // Accent gold & blue divider
  const grad = ctx.createLinearGradient(116, 0, 720, 0);
  grad.addColorStop(0, "#1d4ed8");
  grad.addColorStop(0.6, "#eab308");
  grad.addColorStop(1, "rgba(234, 179, 8, 0)");
  ctx.fillStyle = grad;
  ctx.fillRect(116, 248, 600, 3);

  // Overview summary
  const [first, second, third] = result.ranking;
  const overview = result.isFlatProfile
    ? "Điểm 6 nhóm sở thích phân bổ khá đồng đều. Bạn có thể linh hoạt khám phá nhiều nhóm ngành và đối chiếu thêm với môn học thế mạnh cùng trải nghiệm thực tế."
    : `Nổi bật nhất ở nhóm ${RIASEC_INFO[first].label} (${result.percents[first]}/100) và ${RIASEC_INFO[second].label} (${result.percents[second]}/100), tiếp theo là ${RIASEC_INFO[third].label} (${result.percents[third]}/100). Xu hướng nổi trội: ${ACTIVITY_TAGLINE[first].toLowerCase()}.`;

  ctx.fillStyle = "#334155";
  ctx.font = "400 18px sans-serif";
  const lines = wrapCanvasText(ctx, overview, 600);
  lines.slice(0, 5).forEach((line, idx) => {
    ctx.fillText(line, 116, 294 + idx * 30);
  });

  // Top 3 pills on card
  if (!result.isFlatProfile) {
    let pillX = 116;
    const pillY = 472;
    result.code.forEach((type, idx) => {
      const label = `#${idx + 1} ${type} · ${RIASEC_INFO[type].label} (${result.percents[type]})`;
      ctx.font = "700 14px sans-serif";
      const w = ctx.measureText(label).width + 28;
      ctx.fillStyle = idx === 0 ? "#eff6ff" : "#fefce8";
      ctx.strokeStyle = idx === 0 ? "#93c5fd" : "#fde047";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(pillX, pillY, w, 38, 10);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = idx === 0 ? "#1e40af" : "#854d0e";
      ctx.fillText(label, pillX + 14, pillY + 24);
      pillX += w + 12;
    });
  }

  // Footer inside paper card
  ctx.strokeStyle = "#e7dec8";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(116, 566);
  ctx.lineTo(724, 566);
  ctx.stroke();

  ctx.fillStyle = "#64748b";
  ctx.font = "600 14px monospace";
  ctx.fillText(`MÃ HỒ SƠ: TV-${result.code.join("")}   ·   CẤP NGÀY ${dateText}`, 116, 606);
  ctx.fillStyle = "#94a3b8";
  ctx.font = "400 13px sans-serif";
  ctx.fillText("Đối chiếu chuẩn trọng số 3:2:1 theo danh mục ngành đào tạo TriOVO", 116, 632);

  // Right-side 6-axis ledger panel
  ctx.fillStyle = "#faf6ec";
  ctx.strokeStyle = "#e6dcc5";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(764, 212, 396, 420, 16);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = "#475569";
  ctx.font = "700 13px sans-serif";
  ctx.fillText("CHỈ SỐ 6 NHÓM SỞ THÍCH (/100)", 792, 248);

  const topSet = new Set(result.code);
  RIASEC_ORDER.forEach((type, idx) => {
    const rowY = 282 + idx * 56;
    const score = result.percents[type];
    const isTop = !result.isFlatProfile && topSet.has(type);

    ctx.fillStyle = "#0f172a";
    ctx.font = "700 15px sans-serif";
    ctx.textAlign = "left";
    ctx.fillText(`${type} · ${RIASEC_INFO[type].label}`, 792, rowY);

    ctx.fillStyle = isTop ? "#1d4ed8" : "#64748b";
    ctx.font = "700 15px monospace";
    ctx.textAlign = "right";
    ctx.fillText(`${score}`, 1132, rowY);

    ctx.textAlign = "left";
    ctx.fillStyle = "#e2e8f0";
    ctx.beginPath();
    ctx.roundRect(792, rowY + 12, 340, 10, 5);
    ctx.fill();

    ctx.fillStyle = isTop ? "#2563eb" : "#94a3b8";
    ctx.beginPath();
    ctx.roundRect(792, rowY + 12, Math.max(8, (340 * score) / 100), 10, 5);
    ctx.fill();
  });

  const url = canvas.toDataURL("image/png");
  const link = document.createElement("a");
  link.href = url;
  link.download = `danh-thiep-riasec-${result.code.join("").toLowerCase()}.png`;
  link.click();
}

export function RiasecResultCard({
  result,
  holderName,
}: {
  result: RiasecResult;
  holderName?: string | null;
}) {
  const [downloaded, setDownloaded] = useState(false);
  const [first, second, third] = result.ranking;
  const topSet = new Set(result.code);
  const dateLabel = new Date(result.completedAt).toLocaleDateString("vi-VN");
  const cardSerial = `TV-${result.code.join("")}-${new Date(result.completedAt).getFullYear()}`;

  const handleDownload = () => {
    downloadPaperCardPng(result, holderName?.trim() || "Học sinh định hướng TriOVO");
    setDownloaded(true);
    window.setTimeout(() => setDownloaded(false), 2600);
  };

  return (
    <div className="mb-6">
      <div className="relative mx-auto">
        {/* Stacked cotton paper sheet underneath for tactile depth */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 translate-x-1.5 translate-y-2 -rotate-[0.65deg] rounded-2xl border border-[#dfd3ba] bg-[#f5efe1] shadow-sm sm:translate-x-2 sm:translate-y-2.5"
        />

        {/* Main tactile ivory paper business card */}
        <article
          aria-label="Danh thiếp tổng quan kết quả trắc nghiệm RIASEC"
          className="relative overflow-hidden rounded-2xl border border-[#d9ccb0] bg-[#fffdf7] p-6 text-slate-900 shadow-[0_20px_50px_rgba(15,23,42,0.10),0_4px_14px_rgba(146,112,56,0.08)] ring-1 ring-inset ring-[#ede3cc] [background-image:radial-gradient(rgba(161,138,92,0.11)_1px,transparent_1px)] [background-size:18px_18px] sm:p-8"
        >
          {/* Subtle top-right folded corner / embossed ink seal */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute top-4 right-4 hidden h-20 w-20 flex-col items-center justify-center rounded-full border-2 border-blue-700/25 bg-[#fffdf7]/90 text-center ring-1 ring-inset ring-amber-500/30 sm:flex"
          >
            <span className="font-serif text-[11px] font-black tracking-[0.16em] text-blue-700">TRIOVO</span>
            <span className="mt-0.5 text-[9px] font-bold tracking-widest text-amber-700 uppercase">RIASEC</span>
          </div>

          <div className="grid grid-cols-1 items-stretch gap-6 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,0.85fr)] lg:gap-8">
            {/* Left face of paper card: Identity, 3-letter Code, Overview */}
            <div className="flex flex-col justify-between">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-300/80 bg-amber-50 px-3 py-1 text-[11px] font-extrabold tracking-[0.12em] text-amber-900 uppercase">
                    <LuAward className="size-3.5 text-amber-700" aria-hidden />
                    Danh thiếp hồ sơ sở thích
                  </span>
                  <span className="font-mono text-xs font-semibold text-slate-500">#{cardSerial}</span>
                </div>

                <h3 className="mt-4 font-serif text-2xl font-bold tracking-tight text-slate-950 sm:text-[28px]">
                  {holderName?.trim() || "Học sinh định hướng TriOVO"}
                </h3>

                {result.isFlatProfile ? (
                  <p className="mt-2 inline-flex items-center gap-2 rounded-lg border border-amber-300 bg-amber-50/90 px-3 py-1.5 text-sm font-bold text-amber-900">
                    Hồ sơ cân bằng · Điểm 6 nhóm sở thích tương đồng
                  </p>
                ) : (
                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    {result.code.map((type, idx) => (
                      <span
                        key={type}
                        className={cn(
                          "inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-sm font-bold",
                          idx === 0
                            ? "border-blue-300 bg-blue-50 text-blue-900"
                            : "border-amber-300/90 bg-amber-50/90 text-amber-950",
                        )}
                      >
                        <span className="font-mono text-xs opacity-70">#{idx + 1}</span>
                        <span>{type} · {RIASEC_INFO[type].label}</span>
                        <span className="font-mono text-xs">({result.percents[type]})</span>
                      </span>
                    ))}
                  </div>
                )}

                <div className="my-4 h-0.5 w-3/4 bg-gradient-to-r from-blue-600 via-amber-400 to-transparent opacity-70" />

                <p className="text-sm leading-relaxed text-slate-700">
                  {result.isFlatProfile
                    ? "Các chỉ số hứng thú của bạn phân bổ khá đồng đều giữa cả 6 nhóm nghề nghiệp. Bạn phù hợp tìm hiểu đa ngành và đối chiếu thêm với tổ hợp môn thế mạnh."
                    : `Xu hướng nổi trội nhất thuộc nhóm ${RIASEC_INFO[first].label} (${result.percents[first]}/100) và ${RIASEC_INFO[second].label} (${result.percents[second]}/100), kết hợp cùng ${RIASEC_INFO[third].label} (${result.percents[third]}/100). Hoạt động tạo hứng thú chính: ${ACTIVITY_TAGLINE[first].toLowerCase()}.`}
                </p>
              </div>

              <div className="mt-6 flex flex-wrap items-center justify-between gap-2 border-t border-[#e8dec9] pt-3.5 text-xs text-slate-500">
                <span className="font-mono font-semibold text-slate-600">
                  Cấp ngày {dateLabel} · Độ phân hóa {result.differentiation}
                </span>
                <span>Dựa trên 60 hoạt động Holland RIASEC</span>
              </div>
            </div>

            {/* Right face of paper card: Compact 6-axis ledger */}
            <div className="rounded-xl border border-[#e5dac2] bg-[#faf6ec]/90 p-4 sm:p-5">
              <div className="flex items-center justify-between gap-2 border-b border-[#e5dac2] pb-2.5">
                <span className="text-xs font-extrabold tracking-wider text-slate-700 uppercase">
                  Bảng điểm 6 nhóm (/100)
                </span>
                <LuSparkles className="size-4 text-amber-600" aria-hidden />
              </div>
              <div className="mt-3 space-y-2.5">
                {RIASEC_ORDER.map((type) => {
                  const score = result.percents[type];
                  const isTop = !result.isFlatProfile && topSet.has(type);
                  return (
                    <div key={type}>
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className={cn("font-semibold", isTop ? "text-slate-950" : "text-slate-600")}>
                          <span className={cn("mr-1 inline-block w-4 font-mono font-bold", isTop ? "text-blue-700" : "text-slate-400")}>
                            {type}
                          </span>
                          {RIASEC_INFO[type].label}
                        </span>
                        <span className={cn("font-mono font-bold tabular-nums", isTop ? "text-blue-700" : "text-slate-500")}>
                          {score}
                        </span>
                      </div>
                      <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-[#ebe2ce]">
                        <div
                          className={cn(
                            "h-full rounded-full transition-all",
                            isTop ? "bg-gradient-to-r from-blue-600 to-sky-500" : "bg-slate-400/70",
                          )}
                          style={{ width: `${Math.max(4, score)}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </article>
      </div>

      {/* Action strip under the paper business card */}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleDownload}
            className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-amber-400/80 bg-gradient-to-r from-yellow-400 to-amber-300 px-4 py-2 text-xs font-extrabold text-slate-950 shadow-xs transition hover:-translate-y-0.5 hover:from-yellow-300 hover:to-amber-200 sm:text-sm"
          >
            <LuDownload className="size-4" aria-hidden />
            {downloaded ? "Đã tải ảnh danh thiếp!" : "Tải danh thiếp (PNG)"}
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 transition hover:border-blue-300 hover:text-blue-700 sm:text-sm"
          >
            <LuPrinter className="size-4" aria-hidden />
            In danh thiếp
          </button>
        </div>

        <a
          href="#quiz-basis-section"
          className="inline-flex items-center gap-1.5 text-xs font-bold text-blue-700 hover:underline sm:text-sm"
        >
          <span>Xem cơ sở đối chiếu &amp; ngành học phù hợp</span>
          <LuArrowDown className="size-4" aria-hidden />
        </a>
      </div>
    </div>
  );
}
