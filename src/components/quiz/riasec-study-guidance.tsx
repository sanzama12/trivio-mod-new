import Link from "next/link";
import { LuArrowUpRight, LuExternalLink } from "@/components/ui/icons";
import { RIASEC_INFO } from "@/domain/riasec";
import { rankRiasecStudyGroups, type RiasecStudyGroup } from "@/domain/riasec-guidance";
import { RIASEC_SOURCE_URL } from "@/domain/riasec-questions";
import type { RiasecResult } from "@/domain/types";

const MAJOR_CATALOG_SOURCE = "https://vanban.chinhphu.vn/?pageid=27160&docid=205986";

export function RiasecStudyGuidance({
  result,
  groups,
}: {
  result: RiasecResult;
  groups: RiasecStudyGroup[];
}) {
  const ranked = rankRiasecStudyGroups(result, groups);

  return (
    <section
      className="rounded-[24px] border border-[#CFDFE2] bg-white/95 p-5 shadow-[0_12px_34px_rgba(7,58,59,0.06)] backdrop-blur-md sm:p-7"
      aria-labelledby="study-groups-title"
    >
      <div className="flex flex-wrap items-end justify-between gap-3 border-b border-[#E9F3F4] pb-4">
        <div>
          <h2 id="study-groups-title" className="text-lg font-extrabold tracking-tight text-[#073A3B] sm:text-xl">
            Nhóm ngành nên tìm hiểu trước
          </h2>
          <p className="mt-1 max-w-[72ch] text-sm leading-relaxed text-slate-600">
            Xếp theo điểm đối chiếu trọng số 3 : 2 : 1 giữa 6 trục sở thích của bạn và 3 nhãn RIASEC chuẩn của từng khối ngành.
          </p>
        </div>
        <Link
          href="/nganh"
          className="inline-flex items-center gap-1 text-xs font-extrabold text-[#287E29] hover:text-[#073A3B] hover:underline sm:text-sm"
        >
          <span>Tất cả nhóm ngành</span>
          <LuArrowUpRight className="size-4" aria-hidden />
        </Link>
      </div>

      {ranked.length > 0 ? (
        <ol className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-3">
          {ranked.map((group, index) => (
            <li
              key={group.id}
              className="flex flex-col justify-between rounded-2xl border border-[#DCE8EA] bg-[#F8FBFC] p-4 transition-colors hover:border-[#57D061] hover:bg-white sm:p-5"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center rounded-lg bg-[#073A3B] px-2.5 py-0.5 font-mono text-xs font-extrabold text-[#96D962] tabular-nums">
                    Nhóm #{index + 1}
                  </span>
                  <span className="font-mono text-sm font-extrabold text-[#287E29] tabular-nums">
                    {group.score.toLocaleString("vi-VN")}/100
                  </span>
                </div>

                <h3 className="mt-2.5 text-base font-extrabold text-[#073A3B]">{group.name}</h3>

                {(group.majorCount !== undefined || group.schoolCount !== undefined) && (
                  <p className="mt-1 text-xs font-medium text-slate-500 tabular-nums">
                    {group.majorCount !== undefined ? `${group.majorCount} ngành` : ""}
                    {group.schoolCount !== undefined ? ` · ${group.schoolCount} trường` : ""}
                    {group.programCount !== undefined ? ` · ${group.programCount} CTĐT` : ""}
                  </p>
                )}

                <div className="mt-3 flex flex-wrap gap-1.5">
                  {group.riasec.map((type, idx) => (
                    <span
                      key={type}
                      className="rounded-lg border border-[#DCE8EA] bg-white px-2 py-1 text-[11px] font-semibold text-slate-700 tabular-nums"
                    >
                      ×{3 - idx} {type}·{RIASEC_INFO[type].label} ({result.percents[type].toLocaleString("vi-VN")})
                    </span>
                  ))}
                </div>
              </div>

              <div className="mt-4 border-t border-[#E9F3F4] pt-3">
                <Link
                  href={`/nganh?group=${encodeURIComponent(group.id)}`}
                  className="inline-flex items-center gap-1 text-xs font-extrabold text-[#073A3B] hover:text-[#287E29] hover:underline"
                >
                  <span>Xem các ngành thuộc nhóm</span>
                  <LuArrowUpRight className="size-3.5" aria-hidden />
                </Link>
              </div>
            </li>
          ))}
        </ol>
      ) : (
        <p className="mt-5 rounded-2xl border border-amber-200 bg-amber-50/80 px-4 py-4 text-sm leading-relaxed text-amber-950">
          Điểm sáu nhóm gần nhau nên chưa có cơ sở xếp nhóm ngành ưu tiên. Bạn có thể xem toàn bộ nhóm ngành và đối chiếu thêm môn học thế mạnh, học phí và điểm chuẩn.
        </p>
      )}

      <div className="mt-5 grid grid-cols-1 gap-3 border-t border-[#E9F3F4] pt-4 text-xs leading-relaxed text-slate-600 md:grid-cols-2">
        <p>
          <strong className="text-[#073A3B]">Cơ sở phương pháp:</strong>{" "}
          <a
            href={RIASEC_SOURCE_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 font-bold text-[#287E29] hover:underline"
          >
            O*NET Interest Profiler Manual <LuExternalLink className="size-3" aria-hidden />
          </a>{" "}
          mô tả mô hình sáu nhóm sở thích trong khám phá nghề nghiệp.
        </p>
        <p>
          <strong className="text-[#073A3B]">Cơ sở danh mục:</strong>{" "}
          <a
            href={MAJOR_CATALOG_SOURCE}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 font-bold text-[#287E29] hover:underline"
          >
            Thông tư 09/2022/TT-BGDĐT <LuExternalLink className="size-3" aria-hidden />
          </a>{" "}
          quy định danh mục ngành đào tạo đại học chuẩn quốc gia.
        </p>
      </div>
    </section>
  );
}
