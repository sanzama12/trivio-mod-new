import { LuMinus, LuTrendingDown, LuTrendingUp } from "@/components/ui/icons";
import type { CutoffScore } from "@/domain/types";
import { cutoffTrend } from "@/lib/trend";
import { cn } from "@/lib/cn";

const fmt = (n: number) => n.toLocaleString("vi-VN", { maximumFractionDigits: 2 });
const signed = (n: number) => (n > 0 ? `+${fmt(n)}` : n < 0 ? `−${fmt(Math.abs(n))}` : "0");

/** Xu hướng điểm chuẩn qua các năm: đường biểu diễn, mức tăng giảm từng năm và nhận xét tóm tắt. */
export function CutoffTrend({ cutoffs }: { cutoffs: CutoffScore[] }) {
  const trend = cutoffTrend(cutoffs);
  if (trend.points.length < 2) return null;
  const { points } = trend;
  const w = 320;
  const h = 128;
  const pad = 26;
  const min = Math.min(...points.map((p) => p.score));
  const max = Math.max(...points.map((p) => p.score));
  const span = Math.max(max - min, 0.5);
  const x = (i: number) => pad + (i * (w - pad * 2)) / (points.length - 1);
  const y = (v: number) => h - pad - ((v - min) / span) * (h - pad * 2);
  const path = points.map((p, i) => `${i === 0 ? "M" : "L"}${x(i).toFixed(1)},${y(p.score).toFixed(1)}`).join(" ");
  const Icon = trend.direction === "tang" ? LuTrendingUp : trend.direction === "giam" ? LuTrendingDown : LuMinus;
  const tone =
    trend.direction === "tang"
      ? "bg-rose-50 text-rose-800"
      : trend.direction === "giam"
        ? "bg-[#E8F4FF] text-[#041E42]"
        : "bg-[#F3F8FF] text-[#041E42]";

  return (
    <div className="mb-6 border-b-2 border-[#041E42]/12 pb-6">
      <h3 className="mb-2 font-display text-xl font-black text-[#041E42] uppercase">Biến động điểm chuẩn qua các năm</h3>
      <p className={cn("mb-4 inline-flex items-start gap-2 rounded-xl border-[1.5px] border-[#041E42] px-3.5 py-2 text-xs font-bold shadow-[2px_2px_0_#041E42] sm:text-sm", tone)}>
        <Icon className="mt-0.5 size-4 shrink-0" aria-hidden />
        <span>{trend.summary}</span>
      </p>
      <div className="grid gap-4 sm:grid-cols-[320px_1fr] sm:items-center">
        <div className="rounded-2xl border-2 border-[#041E42] bg-[#F3F8FF] p-2.5 shadow-[3px_3px_0_#041E42]">
          <svg
            viewBox={`0 0 ${w} ${h}`}
            className="h-32 w-full"
            role="img"
            aria-label={`Biến động điểm chuẩn qua các năm: ${points.map((p) => `${p.year} ${fmt(p.score)}`).join(", ")}`}
          >
            <path d={path} fill="none" stroke="#6AB7EC" strokeWidth={3.5} strokeLinejoin="round" strokeLinecap="round" />
            {points.map((p, i) => (
              <g key={p.year}>
                <circle cx={x(i)} cy={y(p.score)} r={5.5} fill="#FCEB92" stroke="#041E42" strokeWidth={2.2} />
                <text x={x(i)} y={y(p.score) - 10} textAnchor="middle" className="fill-[#041E42] text-xs font-black">
                  {fmt(p.score)}
                </text>
                <text x={x(i)} y={h - 4} textAnchor="middle" className="fill-[#354B6B] text-xs font-bold">
                  {p.year}
                </text>
              </g>
            ))}
          </svg>
        </div>

        <div className="overflow-hidden rounded-2xl border-2 border-[#041E42] bg-white shadow-[3px_3px_0_#041E42]">
          <table className="w-full text-left text-sm">
            <caption className="sr-only">Điểm chuẩn và mức thay đổi so với năm trước</caption>
            <thead className="border-b-2 border-[#041E42] bg-[#E8F4FF] font-display text-xs font-black tracking-wider text-[#041E42] uppercase">
              <tr>
                <th scope="col" className="px-3.5 py-2">Năm</th>
                <th scope="col" className="px-3.5 py-2">Điểm chuẩn</th>
                <th scope="col" className="px-3.5 py-2">So với năm trước</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#041E42]/12">
              {[...points].reverse().map((p) => (
                <tr key={p.year} className="hover:bg-[#F3F8FF]">
                  <th scope="row" className="px-3.5 py-2 font-extrabold text-[#041E42] tabular-nums">{p.year}</th>
                  <td className="px-3.5 py-2 font-black text-[#041E42] tabular-nums">{fmt(p.score)}</td>
                  <td
                    className={cn(
                      "px-3.5 py-2 font-extrabold tabular-nums",
                      p.delta == null
                        ? "text-slate-400"
                        : p.delta > 0
                          ? "text-rose-700"
                          : p.delta < 0
                            ? "text-[#4898D6]"
                            : "text-[#354B6B]",
                    )}
                  >
                    {p.delta == null ? "—" : signed(p.delta)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
      <p className="mt-2.5 text-xs font-semibold text-[#354B6B]">
        Đỏ: điểm chuẩn tăng. Xanh: giảm. Đây là biến động thực tế đã xảy ra, không phải dự đoán cho năm sau.
      </p>
    </div>
  );
}
