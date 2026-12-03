"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  LuArrowLeftRight,
  LuArrowUpRight,
  LuBuilding2,
  LuCheck,
  LuRotateCcw,
} from "react-icons/lu";
import type { RiasecMajorSuggestion } from "@/domain/riasec-guidance";
import type { RiasecResult } from "@/domain/types";
import { useTrovio } from "@/stores/trovio-store";
import { useToast } from "@/components/ui/toast";
import { cn } from "@/lib/cn";

export function RiasecMajorSuggestions({ result }: { result: RiasecResult }) {
  const { inMajorCompare, toggleMajorCompare, hydrated } = useTrovio();
  const toast = useToast();
  const [items, setItems] = useState<RiasecMajorSuggestion[]>([]);
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (result.isFlatProfile) return;
    const controller = new AbortController();
    fetch("/api/v1/quiz/major-suggestions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ result }),
      cache: "no-store",
      signal: controller.signal,
    })
      .then(async (response) => {
        if (!response.ok) throw new Error("suggestions unavailable");
        const data = (await response.json()) as { data?: RiasecMajorSuggestion[] };
        if (!Array.isArray(data.data)) throw new Error("invalid suggestions");
        setItems(data.data);
        setStatus("ready");
      })
      .catch(() => {
        if (!controller.signal.aborted) setStatus("error");
      });
    return () => controller.abort();
  }, [result, attempt]);

  if (result.isFlatProfile) return null;

  const handleToggleCompare = (majorId: string, majorName: string) => {
    const outcome = toggleMajorCompare(majorId);
    if (outcome === "added") toast(`Đã thêm "${majorName}" vào so sánh ngành`, "success");
    else if (outcome === "removed") toast(`Đã bỏ "${majorName}" khỏi so sánh ngành`, "info");
    else toast("Chỉ so sánh tối đa 4 ngành cùng lúc", "warning");
  };

  return (
    <section
      className="rounded-[24px] border border-[#CFDFE2] bg-white/95 p-5 shadow-[0_12px_34px_rgba(7,58,59,0.06)] backdrop-blur-md sm:p-7"
      aria-labelledby="quiz-major-title"
    >
      <div className="flex flex-wrap items-end justify-between gap-3 border-b border-[#E9F3F4] pb-4">
        <div>
          <h2 id="quiz-major-title" className="text-lg font-extrabold tracking-tight text-[#073A3B] sm:text-xl">
            Ngành đào tạo &amp; trường đại học nên tìm hiểu
          </h2>
          <p className="mt-1 max-w-[72ch] text-sm leading-relaxed text-slate-600">
            Đối chiếu trực tiếp từ danh mục ngành và các trường đại học đang mở chương trình tuyển sinh thực tế trong hệ thống TriOVO.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/so-sanh?tab=nganh"
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#CFDFE2] bg-[#F3F9FA] px-3.5 py-2 text-xs font-bold text-[#073A3B] transition-colors hover:border-[#57D061] hover:bg-[#F4FFF4]"
          >
            <LuArrowLeftRight className="size-3.5 text-[#287E29]" aria-hidden />
            <span>So sánh ngành</span>
          </Link>
          <Link
            href="/nganh"
            className="inline-flex items-center gap-1 rounded-xl bg-[#073A3B] px-3.5 py-2 text-xs font-bold text-white transition-colors hover:bg-[#0F4F50]"
          >
            <span>Tất cả ngành</span>
            <LuArrowUpRight className="size-3.5 text-[#96D962]" aria-hidden />
          </Link>
        </div>
      </div>

      {status === "loading" && (
        <div role="status" className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2">
          {[0, 1, 2, 3].map((idx) => (
            <div key={idx} className="h-40 animate-pulse rounded-2xl border border-[#E9F3F4] bg-[#F8FBFC]" />
          ))}
        </div>
      )}

      {status === "error" && (
        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3.5 text-sm text-amber-950">
          <span>Chưa tải được gợi ý ngành và trường đào tạo.</span>
          <button
            type="button"
            onClick={() => {
              setStatus("loading");
              setAttempt((value) => value + 1);
            }}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-amber-300 bg-white px-3 py-1.5 text-xs font-bold text-amber-900 hover:bg-amber-100"
          >
            <LuRotateCcw className="size-3.5" aria-hidden />
            Thử lại
          </button>
        </div>
      )}

      {status === "ready" &&
        (items.length > 0 ? (
          <ol className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2">
            {items.map((item, index) => {
              const inCompare = hydrated && inMajorCompare(item.major.id);
              const schools = item.schools ?? [];

              return (
                <li
                  key={item.major.id}
                  className="flex flex-col justify-between rounded-2xl border border-[#DCE8EA] bg-white p-4 transition-all hover:border-[#57D061] hover:shadow-sm sm:p-5"
                >
                  <div>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="inline-flex size-6 items-center justify-center rounded-lg bg-[#073A3B] font-mono text-xs font-extrabold text-[#96D962] tabular-nums">
                          {index + 1}
                        </span>
                        <span className="rounded-lg bg-[#F3F9FA] px-2.5 py-0.5 text-xs font-semibold text-[#0F4F50]">
                          {item.group.name}
                        </span>
                        {item.major.code && (
                          <span className="rounded-lg border border-[#CFDFE2] bg-white px-2 py-0.5 font-mono text-xs font-bold text-[#073A3B] tabular-nums">
                            Mã {item.major.code}
                          </span>
                        )}
                      </div>

                      <span className="rounded-full border border-[#C9F7CE] bg-[#F4FFF4] px-2.5 py-0.5 font-mono text-xs font-extrabold text-[#287E29] tabular-nums">
                        {item.basis === "major"
                          ? `${Math.round(item.interestIndex)}/100`
                          : item.group.riasec.join("-")}
                      </span>
                    </div>

                    <h3 className="mt-2.5 text-base font-extrabold text-[#073A3B]">
                      <Link href={`/nganh/${item.major.slug}`} className="hover:text-[#287E29] hover:underline">
                        {item.major.name}
                      </Link>
                    </h3>

                    <p className="mt-1 text-xs leading-relaxed text-slate-500">
                      {item.basis === "major"
                        ? "Đối chiếu theo nhãn sở thích riêng của ngành."
                        : `Đối chiếu theo nhãn của nhóm ${item.group.name}.`}
                    </p>

                    <div className="mt-3 rounded-xl border border-[#E9F3F4] bg-[#F8FBFC] p-3">
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="inline-flex items-center gap-1.5 font-bold text-[#073A3B] tabular-nums">
                          <LuBuilding2 className="size-3.5 text-[#287E29]" aria-hidden />
                          {item.schoolCount > 0
                            ? `${item.schoolCount.toLocaleString("vi-VN")} trường · ${item.programCount.toLocaleString("vi-VN")} CTĐT`
                            : `${item.programCount.toLocaleString("vi-VN")} chương trình`}
                        </span>
                        <Link
                          href={`/truong?major=${encodeURIComponent(item.major.id)}`}
                          className="font-bold text-[#287E29] hover:text-[#073A3B] hover:underline"
                        >
                          Xem trường mở ngành
                        </Link>
                      </div>

                      {schools.length > 0 && (
                        <div className="mt-2 flex flex-wrap gap-1.5">
                          {schools.map((school) => (
                            <Link
                              key={school.id}
                              href={`/truong/${school.slug}`}
                              title={school.name}
                              className="inline-flex items-center gap-1 rounded-lg border border-[#DCE8EA] bg-white px-2 py-1 text-[11px] font-semibold text-slate-700 transition-colors hover:border-[#57D061] hover:bg-[#F4FFF4] hover:text-[#073A3B]"
                            >
                              <span className="font-mono font-bold text-[#0F4F50]">{school.code}</span>
                              <span className="max-w-[160px] truncate">{school.shortName || school.name}</span>
                            </Link>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="mt-3.5 flex items-center justify-between gap-2 border-t border-[#E9F3F4] pt-3">
                    <Link
                      href={`/nganh/${item.major.slug}`}
                      className="inline-flex items-center gap-1 text-xs font-bold text-[#073A3B] hover:text-[#287E29] hover:underline"
                    >
                      <span>Chi tiết điểm chuẩn &amp; học phí</span>
                      <LuArrowUpRight className="size-3.5" aria-hidden />
                    </Link>

                    <button
                      type="button"
                      onClick={() => handleToggleCompare(item.major.id, item.major.name)}
                      className={cn(
                        "inline-flex min-h-8 cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-bold transition-colors",
                        inCompare
                          ? "border-[#41A336] bg-[#E8FAE8] text-[#073A3B]"
                          : "border-[#DCE8EA] bg-white text-slate-600 hover:border-[#57D061] hover:text-[#073A3B]",
                      )}
                    >
                      {inCompare ? <LuCheck className="size-3.5 text-[#287E29]" aria-hidden /> : <LuArrowLeftRight className="size-3.5" aria-hidden />}
                      <span>{inCompare ? "Đã chọn" : "So sánh"}</span>
                    </button>
                  </div>
                </li>
              );
            })}
          </ol>
        ) : (
          <p className="mt-5 rounded-2xl border border-[#E9F3F4] bg-[#F8FBFC] p-5 text-sm text-slate-600">
            Chưa đủ dữ liệu để ưu tiên ngành cụ thể từ kết quả này. Bạn hãy mở danh mục ngành để lọc theo môn học và điểm chuẩn.
          </p>
        ))}
    </section>
  );
}
