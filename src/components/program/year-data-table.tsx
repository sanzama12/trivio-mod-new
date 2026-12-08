import { ADMISSION_STATUS_LABELS, type AdmissionStatus, type ProgramYearData } from "@/domain/types";
import { cn } from "@/lib/cn";

const STATUS_STYLE: Record<AdmissionStatus, string> = {
  "dang-tuyen": "bg-[#FCEB92] text-[#041E42]",
  "tam-dung": "bg-amber-100 text-amber-900",
  "ngung-tuyen": "bg-rose-100 text-rose-800",
  "chua-cong-bo": "bg-[#E8F4FF] text-[#041E42]",
};

const tuition = (r: ProgramYearData) => {
  if (r.tuitionAvg == null || r.tuitionAvg <= 0) return "Chưa có dữ liệu";
  return `${r.tuitionAvg} triệu/năm`;
};

/** Trạng thái tuyển sinh, chỉ tiêu và học phí của chương trình theo từng năm. */
export function YearDataTable({ rows }: { rows: ProgramYearData[] }) {
  if (!rows.length) return null;
  return (
    <div className="mb-6 border-b-2 border-[#041E42]/12 pb-6">
      <h3 className="mb-3 font-display text-xl font-black text-[#041E42] uppercase">Tuyển sinh theo từng năm</h3>
      <div className="overflow-x-auto rounded-2xl border-2 border-[#041E42] bg-white shadow-[3px_3px_0_#041E42]">
        <table className="w-full min-w-[420px] text-left text-sm">
          <caption className="sr-only">Trạng thái tuyển sinh, chỉ tiêu và học phí theo năm</caption>
          <thead className="border-b-2 border-[#041E42] bg-[#E8F4FF] font-display text-xs font-black tracking-wider text-[#041E42] uppercase">
            <tr>
              <th scope="col" className="px-4 py-2.5">Năm</th>
              <th scope="col" className="px-4 py-2.5">Trạng thái</th>
              <th scope="col" className="px-4 py-2.5">Chỉ tiêu</th>
              <th scope="col" className="px-4 py-2.5">Học phí trung bình</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#041E42]/12">
            {rows.map((r) => (
              <tr key={r.year} className="hover:bg-[#F3F8FF]">
                <th scope="row" className="px-4 py-2.5 font-extrabold text-[#041E42] tabular-nums">{r.year}</th>
                <td className="px-4 py-2.5">
                  <span
                    className={cn(
                      "inline-flex rounded-full border border-[#041E42] px-2.5 py-0.5 font-display text-xs font-black tracking-wider uppercase",
                      STATUS_STYLE[r.status],
                    )}
                  >
                    {ADMISSION_STATUS_LABELS[r.status]}
                  </span>
                </td>
                <td className="px-4 py-2.5 font-bold text-[#041E42] tabular-nums">{r.quota ?? "Chưa có dữ liệu"}</td>
                <td className="px-4 py-2.5 font-semibold text-[#354B6B]">{tuition(r)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {rows.some((r) => r.note) && (
        <ul className="mt-2.5 space-y-1 text-xs font-semibold text-[#354B6B]">
          {rows.filter((r) => r.note).map((r) => (
            <li key={r.year}>• Năm {r.year}: {r.note}</li>
          ))}
        </ul>
      )}
    </div>
  );
}
