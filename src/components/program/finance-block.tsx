import { LuAward } from "@/components/ui/icons";
import type { School } from "@/domain/types";

/** Chỉ hiển thị hỗ trợ tài chính khi trường đã có dữ liệu riêng; không dùng chính sách chung làm fallback. */
export function FinanceBlock({ school }: { school: Pick<School, "scholarships"> }) {
  const scholarships = school.scholarships.trim();
  if (!scholarships) return null;

  return (
    <section aria-labelledby="tai-chinh" className="mt-6 rounded-2xl border-2 border-[#041E42] bg-[#FFFCE0] p-5 shadow-[3px_3px_0_#041E42]">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 id="tai-chinh" className="flex items-center gap-2 font-display text-lg font-black text-[#041E42] uppercase">
          <LuAward className="size-5 text-[#041E42]" aria-hidden /> Học bổng của trường
        </h3>
        <span className="rounded-full border border-[#041E42] bg-[#FFF000] px-2.5 py-0.5 font-display text-xs font-black tracking-wider text-[#041E42] uppercase">
          Dữ liệu theo trường
        </span>
      </div>
      <p className="mt-2.5 max-w-prose text-sm font-medium leading-relaxed text-[#041E42]">{scholarships}</p>
      <p className="mt-2.5 text-xs font-semibold text-[#354B6B]">
        Trovio không tự suy diễn miễn giảm học phí, vay vốn hoặc ký túc xá khi chưa có dữ liệu riêng của trường.
      </p>
    </section>
  );
}
