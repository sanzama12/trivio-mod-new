"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import {
  LuBrain,
  LuChevronDown,
  LuClipboardCheck,
  LuDownload,
  LuExternalLink,
  LuRotateCcw,
  LuTrash2,
  PhCompassRose,
} from "@/components/ui/icons";
import type { ResolvedAssessmentResult } from "@/domain/profile-hub";
import { RIASEC_INFO, RIASEC_ORDER } from "@/domain/riasec";
import {
  BIGFIVE_TRAIT_META,
  MANDATORY_BIGFIVE_DISCLAIMER,
  OCEAN_ORDER,
} from "@/domain/bigfive";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { IconMedallion } from "@/components/ui/icon-medallion";
import { useToast } from "@/components/ui/toast";
import { cn } from "@/lib/cn";
import {
  ProfileCard,
  ProfileEmptyBlock,
  ProfileSectionHead,
  ProfileSegmentedTabs,
} from "./profile-ui";

const MANDATORY_HOLLAND_DISCLAIMER =
  "Kết quả Holland phản ánh sở thích nghề nghiệp và mang tính hỗ trợ định hướng. Khi lựa chọn ngành học, bạn nên cân nhắc thêm năng lực học tập, điều kiện tài chính, mục tiêu cá nhân và yêu cầu của ngành.";

function formatDateTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  const time = d.toLocaleTimeString("vi-VN", {
    hour: "2-digit",
    minute: "2-digit",
  });
  const date = d.toLocaleDateString("vi-VN", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
  return `${time} · ${date}`;
}

function formatAxisDisplay(item: ResolvedAssessmentResult, code: (typeof RIASEC_ORDER)[number]) {
  if (item.scores && item.maxScore) {
    const val = item.scores[code];
    const pct = item.maxScore > 0 ? Math.min(100, Math.max(0, (val / item.maxScore) * 100)) : 0;
    return {
      text: `${Number.isInteger(val) ? val : val.toLocaleString("vi-VN", { maximumFractionDigits: 1 })}/${item.maxScore}`,
      widthPct: pct,
    };
  }
  const pct = Math.min(100, Math.max(0, item.percents[code] ?? 0));
  return {
    text: `${pct}%`,
    widthPct: pct,
  };
}

function formatCompactSubtitle(item: ResolvedAssessmentResult): string {
  if (item.kind === "bigfive" && item.oceanRaw) {
    const r = item.oceanRaw;
    return `O ${r.O} · C ${r.C} · E ${r.E} · A ${r.A} · N ${r.N} (thang 50)`;
  }
  if (item.status === "INVALID_PROFILE") {
    return "6 nhóm điểm bằng nhau — khuyến nghị làm lại";
  }
  return item.code.map((c) => RIASEC_INFO[c].label).join(" · ");
}

export function ProfileAssessmentsSection({
  assessments,
  onRefresh,
}: {
  assessments: ResolvedAssessmentResult[];
  onRefresh: () => Promise<void> | void;
}) {
  const toast = useToast();
  const [filter, setFilter] = useState<"all" | "riasec" | "bigfive">("all");
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ResolvedAssessmentResult | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const riasecCount = useMemo(
    () => assessments.filter((a) => a.kind !== "bigfive").length,
    [assessments],
  );
  const bigFiveCount = useMemo(
    () => assessments.filter((a) => a.kind === "bigfive").length,
    [assessments],
  );
  const filteredAssessments = useMemo(() => {
    if (filter === "riasec") return assessments.filter((a) => a.kind !== "bigfive");
    if (filter === "bigfive") return assessments.filter((a) => a.kind === "bigfive");
    return assessments;
  }, [assessments, filter]);

  const latestOverallId = assessments[0]?.id ?? null;

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setBusyId(deleteTarget.id);
    try {
      const res = await fetch("/api/account/profile-hub", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "delete-assessment", id: deleteTarget.id }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.ok) {
        toast(data?.message ?? "Không xoá được kết quả trắc nghiệm.", "error");
        return;
      }
      toast("Đã xoá kết quả trắc nghiệm khỏi lịch sử", "info");
      if (expandedId === deleteTarget.id) setExpandedId(null);
      setDeleteTarget(null);
      await onRefresh();
    } catch {
      toast("Lỗi kết nối mạng. Vui lòng thử lại.", "error");
    } finally {
      setBusyId(null);
    }
  };

  const handleDownloadReport = (item: ResolvedAssessmentResult) => {
    let lines: string;
    let fileName: string;

    if (item.kind === "bigfive" && item.oceanRaw && item.oceanNormalized) {
      lines = [
        `BÁO CÁO KẾT QUẢ TRẮC NGHIỆM BIG FIVE OCEAN (IPIP-BFM-50) — TROVIO`,
        `Bài trắc nghiệm: ${item.title}`,
        `Ngày hoàn thành: ${formatDateTime(item.completedAt)}`,
        `Phiên bản: ${item.assessmentVersion} (${item.scoringModelVersion})`,
        ``,
        `ĐIỂM 5 CHIỀU TÍNH CÁCH (Thang thô 10–50 · Điểm chuẩn hóa hiển thị 0–100, không phải phân vị dân số):`,
        ...OCEAN_ORDER.map((trait) => {
          const meta = BIGFIVE_TRAIT_META[trait];
          return `- ${trait} — ${meta.label} (${meta.ipipOriginalScale}): ${item.oceanRaw![trait]}/50 (${item.oceanNormalized![trait]}/100)`;
        }),
        ...(item.bigFiveRaw ? [`  (Điểm gốc IPIP Emotional Stability: ${item.bigFiveRaw.ES}/50 -> N = 60 - ES = ${item.oceanRaw.N}/50)`] : []),
        ``,
        `Lưu ý: ${MANDATORY_BIGFIVE_DISCLAIMER}`,
      ].join("\n");
      fileName = `trovio-bigfive-${item.id}.txt`;
    } else {
      const isInvalid = item.status === "INVALID_PROFILE";
      lines = [
        `BÁO CÁO KẾT QUẢ TRẮC NGHIỆM HOLLAND RIASEC — TROVIO`,
        `Bài trắc nghiệm: ${item.title}`,
        `Ngày hoàn thành: ${formatDateTime(item.completedAt)}`,
        `Phiên bản: ${item.assessmentVersion} (${item.scoringModelVersion})`,
        ...(item.onetDataVersion ? [`Dữ liệu đối chiếu: ${item.onetDataVersion} / Mapping: ${item.mappingVersion ?? "n/a"}`] : []),
        `Trạng thái: ${isInvalid ? "Hồ sơ chưa đủ khả năng phân biệt sở thích" : `Mã tham khảo ${item.code.join("")}`}`,
        `Tóm tắt: ${item.summary}`,
        ``,
        `ĐIỂM THEO 6 NHÓM HOLLAND RIASEC:`,
        ...RIASEC_ORDER.map((t) => {
          const display = formatAxisDisplay(item, t);
          return `- ${t} (${RIASEC_INFO[t].label}): ${display.text} — ${RIASEC_INFO[t].desc}`;
        }),
        ``,
        `NGÀNH HỌC GỢI Ý ĐÃ XÁC MINH LIÊN KẾT:`,
        ...(isInvalid
          ? ["- Chưa thể đề xuất do 6 nhóm điểm bằng nhau."]
          : item.recommendedMajors.length
            ? item.recommendedMajors.map((m) => `- ${m.name}`)
            : ["- Xem chi tiết trên trang Trắc nghiệm của Trovio"]),
        ``,
        `Lưu ý: ${MANDATORY_HOLLAND_DISCLAIMER}`,
      ].join("\n");
      fileName = `trovio-holland-${isInvalid ? "chua-phan-hoa" : item.code.join("").toLowerCase()}.txt`;
    }

    const blob = new Blob([lines], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = fileName;
    a.click();
    URL.revokeObjectURL(url);
    toast("Đã tải xuống báo cáo kết quả trắc nghiệm", "success");
  };

  return (
    <div className="space-y-5">
      <ProfileCard>
        <ProfileSectionHead
          icon={LuClipboardCheck}
          tone="emerald"
          title="Lịch sử kết quả trắc nghiệm"
          description="Lưu trữ các lượt làm bài Holland RIASEC và Big Five OCEAN của bạn theo trình tự thời gian."
          actions={
            <Link
              href={filter === "bigfive" ? "/trac-nghiem/big-five" : "/trac-nghiem"}
              className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-[#073A3B] px-4 text-xs font-bold text-white shadow-xs transition-colors hover:bg-[#0F4F50]"
            >
              <LuRotateCcw className="size-3.5 text-[#96D962]" aria-hidden />
              <span>{filter === "bigfive" ? "Làm Big Five mới" : "Làm bài mới"}</span>
            </Link>
          }
        />

        {assessments.length > 0 && (
          <div className="mt-4">
            <ProfileSegmentedTabs
              value={filter}
              onChange={setFilter}
              items={[
                { key: "all", label: "Tất cả", count: assessments.length },
                { key: "riasec", label: "Holland RIASEC", count: riasecCount, icon: PhCompassRose },
                { key: "bigfive", label: "Big Five OCEAN", count: bigFiveCount, icon: LuBrain },
              ]}
            />
          </div>
        )}

        {filteredAssessments.length === 0 ? (
          <ProfileEmptyBlock
            icon={filter === "bigfive" ? LuBrain : PhCompassRose}
            tone={filter === "bigfive" ? "violet" : "emerald"}
            title={
              filter === "bigfive"
                ? "Chưa có kết quả Big Five OCEAN nào"
                : filter === "riasec"
                  ? "Chưa có kết quả Holland RIASEC nào"
                  : "Chưa có kết quả trắc nghiệm nào được lưu"
            }
            description="Hoàn thành bài trắc nghiệm để hệ thống lưu báo cáo đối chiếu và gợi ý ngành học vào hồ sơ của bạn."
            actions={
              <>
                {filter !== "bigfive" && (
                  <Link
                    href="/trac-nghiem"
                    className="inline-flex h-10 items-center rounded-xl bg-[#073A3B] px-4 text-xs font-bold text-white hover:bg-[#0F4F50]"
                  >
                    Làm Holland RIASEC
                  </Link>
                )}
                {filter !== "riasec" && (
                  <Link
                    href="/trac-nghiem/big-five"
                    className={cn(
                      "inline-flex h-10 items-center rounded-xl px-4 text-xs font-bold",
                      filter === "bigfive"
                        ? "bg-[#073A3B] text-white hover:bg-[#0F4F50]"
                        : "border border-[#CFDFE2] bg-white text-[#073A3B] hover:border-[#57D061]",
                    )}
                  >
                    Làm Big Five OCEAN
                  </Link>
                )}
              </>
            }
          />
        ) : (
          <div className="mt-4 space-y-2.5">
            {filteredAssessments.map((item) => {
              const open = expandedId === item.id;
              const isBigFive = item.kind === "bigfive";
              const isInvalid = !isBigFive && item.status === "INVALID_PROFILE";
              const topCodes = new Set(isBigFive || isInvalid ? [] : item.code);

              return (
                <article
                  key={item.id}
                  className={cn(
                    "overflow-hidden rounded-2xl border bg-white transition-all",
                    open
                      ? "border-[#8CC992] shadow-xs"
                      : "border-[#DCEAEB] hover:border-[#9AD3CE]",
                  )}
                >
                  <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3.5">
                    <button
                      type="button"
                      onClick={() => setExpandedId(open ? null : item.id)}
                      aria-expanded={open}
                      className="flex min-w-0 flex-1 cursor-pointer items-center gap-3.5 text-left"
                    >
                      <IconMedallion
                        icon={isBigFive ? LuBrain : PhCompassRose}
                        tone={isBigFive ? "violet" : "emerald"}
                        size="md"
                        interactive={false}
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          {isBigFive ? (
                            <span className="rounded-md border border-violet-200 bg-violet-50 px-2 py-0.5 font-mono text-xs font-extrabold text-violet-800">
                              OCEAN
                            </span>
                          ) : isInvalid ? (
                            <span className="rounded-md border border-amber-200 bg-amber-50 px-2 py-0.5 text-xs font-bold text-amber-900">
                              Chưa phân hóa
                            </span>
                          ) : (
                            <span className="rounded-md border border-[#8CE093] bg-[#E8FAE8] px-2 py-0.5 font-mono text-xs font-extrabold text-[#1D6320]">
                              {item.code.join("")}
                            </span>
                          )}
                          <h3 className="truncate text-sm font-extrabold text-[#073A3B]">{item.title}</h3>
                          {item.id === latestOverallId && (
                            <span className="rounded-full bg-[#EAF6F5] px-2 py-0.5 text-[11px] font-bold text-[#0F4F50]">
                              Mới nhất
                            </span>
                          )}
                        </div>
                        <p className="mt-0.5 truncate text-xs text-[#526E70]">
                          <span className="font-semibold text-[#355658] tabular-nums">
                            {formatDateTime(item.completedAt)}
                          </span>
                          {" · "}
                          <span>{formatCompactSubtitle(item)}</span>
                        </p>
                      </div>
                    </button>

                    <div className="flex shrink-0 flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setExpandedId(open ? null : item.id)}
                        aria-expanded={open}
                        className="inline-flex h-9 cursor-pointer items-center gap-1 rounded-xl border border-[#CFDFE2] bg-white px-3 text-xs font-bold text-[#355658] transition-colors hover:border-[#0F4F50] hover:bg-[#F3F9FA] hover:text-[#073A3B]"
                      >
                        <span>{open ? "Thu gọn" : "Điểm chi tiết"}</span>
                        <LuChevronDown
                          className={cn("size-3.5 transition-transform duration-200", open && "rotate-180")}
                          aria-hidden
                        />
                      </button>

                      <Link
                        href={item.detailHref}
                        className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-[#073A3B] px-3 text-xs font-bold text-white transition-colors hover:bg-[#0F4F50]"
                      >
                        <span>Báo cáo</span>
                        <LuExternalLink className="size-3.5 text-[#96D962]" aria-hidden />
                      </Link>

                      <button
                        type="button"
                        onClick={() => handleDownloadReport(item)}
                        title="Tải báo cáo (.txt)"
                        aria-label="Tải xuống báo cáo trắc nghiệm"
                        className="inline-flex size-9 cursor-pointer items-center justify-center rounded-xl border border-[#CFDFE2] bg-white text-[#355658] transition-colors hover:border-[#0F4F50] hover:bg-[#F3F9FA] hover:text-[#073A3B]"
                      >
                        <LuDownload className="size-3.5" aria-hidden />
                      </button>

                      <button
                        type="button"
                        disabled={busyId === item.id}
                        onClick={() => setDeleteTarget(item)}
                        title="Xoá kết quả"
                        aria-label="Xoá kết quả trắc nghiệm"
                        className="inline-flex size-9 cursor-pointer items-center justify-center rounded-xl border border-[#CFDFE2] bg-white text-slate-500 transition-colors hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600"
                      >
                        <LuTrash2 className="size-3.5" aria-hidden />
                      </button>
                    </div>
                  </div>

                  {open && (
                    <div className="space-y-3 border-t border-[#E8F1F2] bg-[#F8FCFC] px-4 py-3.5 sm:px-5">
                      {isBigFive && item.oceanRaw && item.oceanNormalized ? (
                        <div className="grid grid-cols-1 gap-x-6 gap-y-2 sm:grid-cols-2">
                          {OCEAN_ORDER.map((trait) => {
                            const meta = BIGFIVE_TRAIT_META[trait];
                            const rawVal = item.oceanRaw![trait];
                            const normVal = item.oceanNormalized![trait];
                            return (
                              <div key={trait} className="flex items-center gap-3 py-0.5 text-xs">
                                <span className="w-40 shrink-0 truncate font-bold text-[#073A3B]">
                                  {trait} · {meta.label}
                                </span>
                                <div className="h-2 flex-1 overflow-hidden rounded-full bg-[#E3EEF0]">
                                  <div
                                    className="h-full rounded-full bg-gradient-to-r from-[#0F4F50] to-[#3B8C78]"
                                    style={{ width: `${Math.min(100, Math.max(0, normVal))}%` }}
                                  />
                                </div>
                                <span className="w-11 shrink-0 text-right font-mono font-bold text-[#0F4F50] tabular-nums">
                                  {rawVal}/50
                                </span>
                              </div>
                            );
                          })}
                        </div>
                      ) : (
                        <>
                          <div className="grid grid-cols-1 gap-x-6 gap-y-2 sm:grid-cols-2">
                            {RIASEC_ORDER.map((code) => {
                              const axis = formatAxisDisplay(item, code);
                              const isTop = topCodes.has(code);
                              return (
                                <div key={code} className="flex items-center gap-3 py-0.5 text-xs">
                                  <span
                                    className={cn(
                                      "w-44 shrink-0 truncate",
                                      isTop ? "font-extrabold text-[#073A3B]" : "font-medium text-[#4A686A]",
                                    )}
                                  >
                                    {code} · {RIASEC_INFO[code].label}
                                  </span>
                                  <div className="h-2 flex-1 overflow-hidden rounded-full bg-[#E3EEF0]">
                                    <div
                                      className={cn(
                                        "h-full rounded-full",
                                        isTop
                                          ? "bg-gradient-to-r from-[#0F4F50] to-[#57D061]"
                                          : "bg-[#8AB0B3]",
                                      )}
                                      style={{ width: `${axis.widthPct}%` }}
                                    />
                                  </div>
                                  <span
                                    className={cn(
                                      "w-12 shrink-0 text-right font-mono tabular-nums",
                                      isTop ? "font-extrabold text-[#1D6320]" : "font-semibold text-[#526E70]",
                                    )}
                                  >
                                    {axis.text}
                                  </span>
                                </div>
                              );
                            })}
                          </div>

                          {!isInvalid && item.recommendedMajors.length > 0 && (
                            <div className="flex flex-wrap items-center gap-1.5 border-t border-[#E6F0F1] pt-2.5">
                              <span className="mr-1 text-[11px] font-bold text-[#526E70]">Ngành gợi ý:</span>
                              {item.recommendedMajors.slice(0, 5).map((m) => (
                                <Link
                                  key={m.id}
                                  href={`/nganh/${m.slug}`}
                                  className="inline-flex items-center gap-1 rounded-lg border border-[#CFDFE2] bg-white px-2.5 py-1 text-xs font-bold text-[#073A3B] transition-colors hover:border-[#57D061] hover:bg-[#F3FCF2]"
                                >
                                  <span>{m.name}</span>
                                  <LuExternalLink className="size-3 text-[#287E29]" aria-hidden />
                                </Link>
                              ))}
                            </div>
                          )}
                        </>
                      )}
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}

        <p className="mt-5 border-t border-[#EAF2F3] pt-3.5 text-[11.5px] leading-relaxed text-[#5C7A7C]">
          Kết quả Holland (sở thích) và Big Five (tính cách tự đánh giá) được bảo mật riêng tư trong tài khoản và mang tính định hướng tham khảo, không phải chẩn đoán tâm lý.
        </p>
      </ProfileCard>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        tone="danger"
        title="Xoá kết quả trắc nghiệm?"
        confirmLabel="Xoá kết quả"
        cancelLabel="Huỷ"
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => void handleDelete()}
      >
        Kết quả <strong>{deleteTarget?.title}</strong> sẽ bị xoá khỏi lịch sử cá nhân và không thể khôi phục.
      </ConfirmDialog>
    </div>
  );
}
