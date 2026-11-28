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
} from "react-icons/lu";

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
      className="border-y border-blue-200/80 bg-gradient-to-b from-sky-50/75 via-blue-50/40 to-white py-14 sm:py-20"
    >
      <div className="container-page">
        <div className="flex flex-col justify-between gap-7 lg:flex-row lg:items-end">
          <div className="max-w-xl">
            <span className="inline-flex items-center gap-2 rounded-full border border-yellow-300 bg-yellow-50 px-3.5 py-1 text-xs font-bold tracking-wide text-slate-900 shadow-xs">
              <LuUsers className="h-3.5 w-3.5 text-yellow-600" aria-hidden />
              Minh bạch cộng đồng
            </span>
            <h2
              id="donor-ledger-title"
              className="mt-3 text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl lg:text-4xl"
            >
              Lịch sử những người đã ủng hộ
            </h2>
            <p className="mt-2.5 text-sm leading-relaxed text-slate-600 sm:text-base">
              Toàn bộ{" "}
              <span className="font-bold text-blue-700 tabular-nums">
                {totalCount.toLocaleString("vi-VN")} lượt
              </span>{" "}
              đóng góp đã xác nhận thành công. Tên hiển thị được che một phần để bảo vệ quyền riêng tư cá nhân.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:w-[540px]">
            <div className="col-span-2 rounded-2xl border border-blue-200/90 bg-white p-4 shadow-xs transition-all duration-300 hover:-translate-y-0.5 hover:border-blue-400 hover:shadow-md sm:col-span-1">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500">
                <LuCoins className="h-3.5 w-3.5 text-yellow-500" aria-hidden />
                Tổng đã nhận
              </span>
              <strong className="mt-1.5 block text-lg font-extrabold whitespace-nowrap text-blue-700 tabular-nums sm:text-xl">
                {money(summary.totalAmount)}
              </strong>
            </div>

            <div className="rounded-2xl border border-blue-200/90 bg-white p-4 shadow-xs transition-all duration-300 hover:-translate-y-0.5 hover:border-blue-400 hover:shadow-md">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500">
                <LuUsers className="h-3.5 w-3.5 text-blue-500" aria-hidden />
                Lượt đồng hành
              </span>
              <strong className="mt-1.5 block text-lg font-extrabold whitespace-nowrap text-slate-900 tabular-nums sm:text-xl">
                {totalCount.toLocaleString("vi-VN")} lượt
              </strong>
            </div>

            <div className="rounded-2xl border border-blue-200/90 bg-white p-4 shadow-xs transition-all duration-300 hover:-translate-y-0.5 hover:border-blue-400 hover:shadow-md">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500">
                <LuCalendarDays className="h-3.5 w-3.5 text-sky-500" aria-hidden />
                Trong tháng
              </span>
              <strong className="mt-1.5 block text-lg font-extrabold whitespace-nowrap text-slate-900 tabular-nums sm:text-xl">
                {money(summary.thisMonthAmount)}
              </strong>
            </div>
          </div>
        </div>

        <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
          <label className="flex min-h-[44px] w-full items-center gap-2.5 rounded-xl border border-blue-200 bg-white px-3.5 shadow-xs transition-all duration-200 focus-within:border-blue-500 focus-within:ring-4 focus-within:ring-blue-400/20 sm:w-80">
            <LuSearch className="h-4 w-4 shrink-0 text-blue-400" aria-hidden />
            <input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Tìm theo tên hiển thị..."
              aria-label="Tìm theo tên người ủng hộ"
              className="w-full min-w-0 bg-transparent text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none"
            />
          </label>

          <div className="flex flex-wrap items-center justify-between gap-3 sm:justify-end">
            <div
              role="group"
              aria-label="Sắp xếp danh sách"
              className="inline-flex rounded-xl border border-blue-200 bg-white p-1 shadow-xs"
            >
              <button
                type="button"
                aria-pressed={sortBy === "recent"}
                onClick={() => setSortBy("recent")}
                className={`inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 rounded-lg px-3 text-xs font-semibold transition-all duration-200 sm:text-sm ${
                  sortBy === "recent"
                    ? "bg-blue-50 font-bold text-blue-700 ring-1 ring-blue-200"
                    : "text-slate-600 hover:bg-sky-50 hover:text-slate-900"
                }`}
              >
                <LuArrowDownUp className="h-3.5 w-3.5" aria-hidden /> Mới nhất
              </button>
              <button
                type="button"
                aria-pressed={sortBy === "highest"}
                onClick={() => setSortBy("highest")}
                className={`inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 rounded-lg px-3 text-xs font-semibold transition-all duration-200 sm:text-sm ${
                  sortBy === "highest"
                    ? "bg-blue-50 font-bold text-blue-700 ring-1 ring-blue-200"
                    : "text-slate-600 hover:bg-sky-50 hover:text-slate-900"
                }`}
              >
                Mức cao nhất
              </button>
            </div>

            <Link
              href="/ung-ho/lich-su"
              className="group inline-flex min-h-[46px] items-center gap-2 rounded-xl border border-yellow-500/60 bg-gradient-to-r from-yellow-400 via-amber-300 to-yellow-400 px-5 text-sm font-extrabold text-slate-950 shadow-[0_8px_22px_rgba(250,204,21,0.42)] transition-all duration-200 hover:-translate-y-0.5 hover:from-yellow-300 hover:to-amber-300 hover:shadow-[0_12px_28px_rgba(234,179,8,0.55)] active:translate-y-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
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
          <div className="mt-4 overflow-hidden rounded-2xl border border-blue-200/80 bg-white shadow-[0_16px_40px_rgba(37,99,235,0.06)]">
            <table aria-label="Danh sách tất cả người ủng hộ đã xác nhận" className="w-full border-collapse text-left">
              <thead>
                <tr className="border-b border-blue-100 bg-sky-50/75 text-xs font-bold text-slate-600">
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
                  <th scope="col" className="px-4 py-3.5 text-right sm:px-5">
                    Đóng góp
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-blue-50">
                {visible.map((donor, idx) => (
                  <tr
                    key={donor.id}
                    className="group transition-colors duration-150 hover:bg-sky-50/60"
                  >
                    <td className="hidden px-5 py-4 text-xs font-semibold text-slate-400 tabular-nums sm:table-cell">
                      {String(idx + 1).padStart(2, "0")}
                    </td>
                    <td className="px-4 py-3.5 sm:px-5 sm:py-4">
                      <span className="flex min-w-0 items-center gap-3">
                        <span
                          aria-hidden
                          className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-sky-100 to-blue-100 text-sm font-extrabold text-blue-700 ring-1 ring-blue-200 transition-transform duration-200 group-hover:scale-105 group-hover:from-yellow-100 group-hover:to-amber-100 group-hover:text-slate-900 group-hover:ring-yellow-300"
                        >
                          {donor.name.charAt(0).toLocaleUpperCase("vi-VN")}
                        </span>
                        <span className="block min-w-0">
                          <strong className="block text-sm font-bold break-words text-slate-900">
                            {donor.name}
                          </strong>
                          <small className="mt-0.5 block text-xs text-slate-500 sm:hidden">
                            {formatDate(donor.paidAt)}
                          </small>
                        </span>
                      </span>
                    </td>
                    <td className="hidden px-5 py-4 md:table-cell">
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-yellow-50 px-2.5 py-1 text-xs font-bold whitespace-nowrap text-slate-900 ring-1 ring-yellow-300/90">
                        <LuBadgeCheck className="h-3.5 w-3.5 text-blue-600" aria-hidden /> Đã xác nhận
                      </span>
                    </td>
                    <td className="hidden px-5 py-4 text-xs whitespace-nowrap text-slate-500 tabular-nums sm:table-cell">
                      {formatDate(donor.paidAt)}
                    </td>
                    <td className="px-4 py-3.5 text-right text-sm font-extrabold whitespace-nowrap text-blue-700 tabular-nums sm:px-5 sm:text-[15px]">
                      {money(donor.amount)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            {filtered.length > INITIAL_VISIBLE && query.trim().length === 0 && (
              <div className="flex justify-center border-t border-blue-100 bg-sky-50/50 px-5 py-4">
                <button
                  type="button"
                  onClick={() => setExpanded((prev) => !prev)}
                  className="min-h-[44px] cursor-pointer rounded-xl bg-gradient-to-r from-blue-500 to-sky-500 px-6 text-sm font-bold text-white shadow-md shadow-blue-500/25 transition-all duration-200 hover:-translate-y-0.5 hover:from-blue-600 hover:to-sky-600 hover:shadow-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
                >
                  {expanded
                    ? "Thu gọn danh sách"
                    : `Xem tất cả ${filtered.length.toLocaleString("vi-VN")} lượt ủng hộ`}
                </button>
              </div>
            )}
          </div>
        ) : (
          <div className="mt-5 rounded-2xl border border-dashed border-blue-200 bg-white px-6 py-10 text-center text-sm text-slate-500">
            {query.trim()
              ? `Không tìm thấy người ủng hộ nào khớp với "${query.trim()}".`
              : "Chưa có khoản đóng góp hoàn tất để hiển thị."}
          </div>
        )}
      </div>
    </section>
  );
}
