"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  LuArrowDownUp,
  LuArrowUpRight,
  LuBadgeCheck,
  LuCalendarDays,
  LuCoins,
  LuSearch,
  LuUsers,
} from "@/components/ui/icons";

export interface PublicDonorItem {
  id: string;
  name: string;
  amount: number;
  paidAt: string | null;
}

export interface PublicDonationSummary {
  totalAmount: number;
  donorCount: number;
  thisMonthAmount: number;
  latestPaidAt: string | null;
}

const INITIAL_VISIBLE = 16;
const money = (amount: number) => `${amount.toLocaleString("vi-VN")} ₫`;

function formatDate(iso: string | null): string {
  if (!iso) return "Đã xác nhận";
  return new Date(iso).toLocaleString("vi-VN", {
    hour: "2-digit",
    minute: "2-digit",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    timeZone: "Asia/Ho_Chi_Minh",
  });
}

export function PublicDonorLedger({
  donors,
  summary,
}: {
  donors: PublicDonorItem[];
  summary: PublicDonationSummary;
}) {
  const [query, setQuery] = useState("");
  const [sortBy, setSortBy] = useState<"recent" | "highest">("recent");
  const [expanded, setExpanded] = useState(false);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const base = q ? donors.filter((d) => d.name.toLowerCase().includes(q)) : donors;
    if (sortBy === "highest") {
      return [...base].sort((a, b) => b.amount - a.amount);
    }
    return base;
  }, [donors, query, sortBy]);

  const showAll = expanded || query.trim().length > 0 || filtered.length <= INITIAL_VISIBLE;
  const visible = showAll ? filtered : filtered.slice(0, INITIAL_VISIBLE);
  const totalCount = Math.max(summary.donorCount, donors.length);

  return (
    <section
      id="lich-su-ung-ho"
      aria-labelledby="donor-ledger-title"
      className="border-y-2 border-[#041E42] bg-[#E8F3FF] py-14 sm:py-20"
    >
      <div className="container-page">
        <div className="flex flex-col justify-between gap-7 lg:flex-row lg:items-end">
          <div className="max-w-xl">
            <span className="inline-flex items-center gap-2 rounded-full border-[1.5px] border-[#041E42] bg-[#FFF000] px-3.5 py-1 font-display text-xs font-black tracking-[0.12em] text-[#041E42] uppercase shadow-[2px_2px_0_#041E42]">
              <LuUsers className="h-3.5 w-3.5 text-[#041E42]" aria-hidden />
              Minh bạch cộng đồng
            </span>
            <h2
              id="donor-ledger-title"
              className="mt-3 font-display text-3xl font-black tracking-tight text-[#041E42] uppercase sm:text-4xl"
            >
              Lịch sử những người đã ủng hộ
            </h2>
            <p className="mt-2.5 text-sm leading-relaxed text-[#354B6B] sm:text-base">
              Toàn bộ{" "}
              <span className="font-extrabold text-[#1582E6] tabular-nums">
                {totalCount.toLocaleString("vi-VN")} lượt
              </span>{" "}
              đóng góp đã xác nhận thành công. Tên hiển thị được che một phần để bảo vệ quyền riêng tư cá nhân.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:w-[540px]">
            <div className="col-span-2 rounded-[20px] border-2 border-[#041E42] bg-white p-4 shadow-[3px_3px_0_#041E42] sm:col-span-1">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#354B6B]">
                <LuCoins className="h-3.5 w-3.5 text-[#1582E6]" aria-hidden />
                Tổng đã nhận
              </span>
              <strong className="mt-1.5 block font-display text-xl font-black whitespace-nowrap text-[#1582E6] tabular-nums sm:text-2xl">
                {money(summary.totalAmount)}
              </strong>
            </div>

            <div className="rounded-[20px] border-2 border-[#041E42] bg-white p-4 shadow-[3px_3px_0_#041E42]">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#354B6B]">
                <LuUsers className="h-3.5 w-3.5 text-[#041E42]" aria-hidden />
                Lượt đồng hành
              </span>
              <strong className="mt-1.5 block font-display text-xl font-black whitespace-nowrap text-[#041E42] tabular-nums sm:text-2xl">
                {totalCount.toLocaleString("vi-VN")} lượt
              </strong>
            </div>

            <div className="rounded-[20px] border-2 border-[#041E42] bg-white p-4 shadow-[3px_3px_0_#041E42]">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#354B6B]">
                <LuCalendarDays className="h-3.5 w-3.5 text-[#041E42]" aria-hidden />
                Trong tháng
              </span>
              <strong className="mt-1.5 block font-display text-xl font-black whitespace-nowrap text-[#041E42] tabular-nums sm:text-2xl">
                {money(summary.thisMonthAmount)}
              </strong>
            </div>
          </div>
        </div>

        <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
          <label className="flex min-h-[44px] w-full items-center gap-2.5 rounded-xl border-2 border-[#041E42] bg-white px-3.5 shadow-[2px_2px_0_#041E42] focus-within:border-[#28A0FA] sm:w-80">
            <LuSearch className="h-4 w-4 shrink-0 text-[#041E42]" aria-hidden />
            <input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Tìm theo tên hiển thị..."
              aria-label="Tìm theo tên người ủng hộ"
              className="w-full min-w-0 bg-transparent text-sm font-semibold text-[#041E42] placeholder:text-slate-400 focus:outline-none"
            />
          </label>

          <div className="flex flex-wrap items-center justify-between gap-3 sm:justify-end">
            <div
              role="group"
              aria-label="Sắp xếp danh sách"
              className="inline-flex rounded-xl border-2 border-[#041E42] bg-white p-1 shadow-[2px_2px_0_#041E42]"
            >
              <button
                type="button"
                aria-pressed={sortBy === "recent"}
                onClick={() => setSortBy("recent")}
                className={`inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 rounded-lg px-3 font-display text-xs font-black tracking-wider uppercase transition-all duration-200 sm:text-sm ${
                  sortBy === "recent"
                    ? "bg-[#041E42] text-[#FFF000]"
                    : "text-[#041E42] hover:bg-[#F3F8FF]"
                }`}
              >
                <LuArrowDownUp className="h-3.5 w-3.5" aria-hidden /> Mới nhất
              </button>
              <button
                type="button"
                aria-pressed={sortBy === "highest"}
                onClick={() => setSortBy("highest")}
                className={`inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 rounded-lg px-3 font-display text-xs font-black tracking-wider uppercase transition-all duration-200 sm:text-sm ${
                  sortBy === "highest"
                    ? "bg-[#041E42] text-[#FFF000]"
                    : "text-[#041E42] hover:bg-[#F3F8FF]"
                }`}
              >
                Mức cao nhất
              </button>
            </div>

            <Link
              href="/ung-ho/lich-su"
              className="group inline-flex min-h-[46px] items-center gap-2 rounded-xl border-2 border-[#041E42] bg-[#FFF000] px-5 font-display text-sm font-black tracking-wider text-[#041E42] uppercase shadow-[3px_3px_0_#041E42] transition-all duration-200 hover:-translate-y-0.5 hover:bg-[#041E42] hover:text-[#FFF000]"
            >
              <span>Tra cứu giao dịch của bạn</span>
              <LuArrowUpRight
                className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                aria-hidden
              />
            </Link>
          </div>
        </div>

        {visible.length > 0 ? (
          <div className="mt-5 overflow-hidden rounded-[22px] border-2 border-[#041E42] bg-white shadow-[5px_5px_0_#041E42]">
            <table aria-label="Danh sách tất cả người ủng hộ đã xác nhận" className="w-full border-collapse text-left">
              <thead>
                <tr className="border-b-2 border-[#041E42] bg-[#041E42] font-display text-xs font-black tracking-wider text-white uppercase">
                  <th scope="col" className="hidden w-16 px-5 py-3.5 sm:table-cell">
                    #
                  </th>
                  <th scope="col" className="px-4 py-3.5 sm:px-5">
                    Người đồng hành
                  </th>
                  <th scope="col" className="hidden px-5 py-3.5 md:table-cell">
                    Trạng thái
                  </th>
                  <th scope="col" className="hidden px-5 py-3.5 sm:table-cell">
                    Thời gian
                  </th>
                  <th scope="col" className="px-4 py-3.5 text-right text-[#FFF000] sm:px-5">
                    Đóng góp
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#041E42]/12">
                {visible.map((donor, idx) => (
                  <tr
                    key={donor.id}
                    className="group transition-colors duration-150 hover:bg-[#F3F8FF]"
                  >
                    <td className="hidden px-5 py-4 text-xs font-bold text-[#354B6B] tabular-nums sm:table-cell">
                      {String(idx + 1).padStart(2, "0")}
                    </td>
                    <td className="px-4 py-3.5 sm:px-5 sm:py-4">
                      <span className="flex min-w-0 items-center gap-3">
                        <span
                          aria-hidden
                          className="grid h-10 w-10 shrink-0 place-items-center rounded-xl border-[1.5px] border-[#041E42] bg-[#FFF000] font-display text-sm font-black text-[#041E42] transition-transform duration-200 group-hover:scale-105 group-hover:bg-[#28A0FA] group-hover:text-white"
                        >
                          {donor.name.charAt(0).toLocaleUpperCase("vi-VN")}
                        </span>
                        <span className="block min-w-0">
                          <strong className="block text-sm font-extrabold break-words text-[#041E42]">
                            {donor.name}
                          </strong>
                          <small className="mt-0.5 block text-xs text-[#354B6B] sm:hidden">
                            {formatDate(donor.paidAt)}
                          </small>
                        </span>
                      </span>
                    </td>
                    <td className="hidden px-5 py-4 md:table-cell">
                      <span className="inline-flex items-center gap-1.5 rounded-full border border-[#041E42] bg-[#E8F4FF] px-2.5 py-1 text-xs font-extrabold whitespace-nowrap text-[#041E42]">
                        <LuBadgeCheck className="h-3.5 w-3.5 text-[#1582E6]" aria-hidden /> Đã xác nhận
                      </span>
                    </td>
                    <td className="hidden px-5 py-4 text-xs font-medium whitespace-nowrap text-[#354B6B] tabular-nums sm:table-cell">
                      {formatDate(donor.paidAt)}
                    </td>
                    <td className="px-4 py-3.5 text-right font-display text-base font-black whitespace-nowrap text-[#1582E6] tabular-nums sm:px-5 sm:text-lg">
                      {money(donor.amount)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            {filtered.length > INITIAL_VISIBLE && query.trim().length === 0 && (
              <div className="flex justify-center border-t-2 border-[#041E42]/12 bg-[#F3F8FF] px-5 py-4">
                <button
                  type="button"
                  onClick={() => setExpanded((prev) => !prev)}
                  className="min-h-[44px] cursor-pointer rounded-xl border-2 border-[#041E42] bg-[#041E42] px-6 font-display text-sm font-black tracking-wider text-[#FFF000] uppercase shadow-[2px_2px_0_#28A0FA] transition-all duration-200 hover:-translate-y-0.5 hover:bg-[#28A0FA] hover:text-white"
                >
                  {expanded
                    ? "Thu gọn danh sách"
                    : `Xem tất cả ${filtered.length.toLocaleString("vi-VN")} lượt ủng hộ`}
                </button>
              </div>
            )}
          </div>
        ) : (
          <div className="mt-5 rounded-[20px] border-2 border-dashed border-[#041E42]/30 bg-white px-6 py-10 text-center text-sm font-medium text-[#354B6B]">
            {query.trim()
              ? `Không tìm thấy người ủng hộ nào khớp với "${query.trim()}".`
              : "Chưa có khoản đóng góp hoàn tất để hiển thị."}
          </div>
        )}
      </div>
    </section>
  );
}
