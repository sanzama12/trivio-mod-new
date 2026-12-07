"use client";

import Link from "next/link";
import { useState } from "react";
import {
  LuBrain,
  LuClipboardCheck,
  LuDownload,
  LuExternalLink,
  LuInfo,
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
import { ProfileCallout, ProfileCard, ProfileEmptyBlock, ProfileSectionHead } from "./profile-ui";

const MANDATORY_HOLLAND_DISCLAIMER =
  "Kết quả Holland phản ánh sở thích nghề nghiệp và mang tính hỗ trợ định hướng. Khi lựa chọn ngành học, bạn nên cân nhắc thêm năng lực học tập, điều kiện tài chính, mục tiêu cá nhân và yêu cầu của ngành.";

function formatDateTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleString("vi-VN", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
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

export function ProfileAssessmentsSection({
  assessments,
  onRefresh,
}: {
  assessments: ResolvedAssessmentResult[];
  onRefresh: () => Promise<void> | void;
}) {
  const toast = useToast();
  const [expandedId, setExpandedId] = useState<string | null>(assessments[0]?.id ?? null);
  const [deleteTarget, setDeleteTarget] = useState<ResolvedAssessmentResult | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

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
          title="Lịch sử kết quả trắc nghiệm định hướng"
          description="Lưu trữ đầy đủ các lượt làm bài Holland RIASEC (sở thích) và Big Five OCEAN (tính cách) theo trình tự thời gian."
          actions={
            <>
              <Link
                href="/trac-nghiem"
                className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-[#073A3B] px-3.5 text-xs font-bold text-white transition-colors hover:bg-[#0F4F50]"
              >
                <LuRotateCcw className="size-3.5 text-[#96D962]" aria-hidden />
                <span>Holland RIASEC</span>
              </Link>
              <Link
                href="/trac-nghiem/big-five"
                className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[#CFDFE2] bg-white px-3.5 text-xs font-bold text-[#073A3B] transition-colors hover:border-[#57D061] hover:bg-[#F3FCF2]"
              >
                <LuRotateCcw className="size-3.5 text-[#0F4F50]" aria-hidden />
                <span>Big Five OCEAN</span>
              </Link>
            </>
          }
        />

        <ProfileCallout icon={LuInfo} tone="forest" className="mt-4">
          Kết quả trắc nghiệm được bảo mật riêng tư trong tài khoản của bạn. Holland phản ánh sở thích nghề nghiệp; Big Five phản ánh đặc điểm tính cách tự đánh giá — cả hai đóng vai trò định hướng tham khảo, không phải chẩn đoán tâm lý hay kết luận năng lực.
        </ProfileCallout>

        {assessments.length === 0 ? (
          <ProfileEmptyBlock
            icon={PhCompassRose}
            tone="emerald"
            title="Chưa có kết quả trắc nghiệm nào được lưu"
            description="Hoàn thành Holland RIASEC (60 câu) hoặc Big Five OCEAN (50 câu) để hệ thống lưu báo cáo đối chiếu O*NET và gợi ý ngành vào hồ sơ của bạn."
            actions={
              <>
                <Link
                  href="/trac-nghiem"
                  className="inline-flex h-10 items-center rounded-xl bg-[#073A3B] px-4 text-xs font-bold text-white hover:bg-[#0F4F50]"
                >
                  Làm Holland RIASEC (60 câu)
                </Link>
                <Link
                  href="/trac-nghiem/big-five"
                  className="inline-flex h-10 items-center rounded-xl border border-[#CFDFE2] bg-white px-4 text-xs font-bold text-[#073A3B] hover:border-[#57D061]"
                >
                  Làm Big Five OCEAN (50 câu)
                </Link>
              </>
            }
          />
        ) : (
          <div className="mt-5 space-y-3.5">
            {assessments.map((item, idx) => {
              const open = expandedId === item.id;
              const isBigFive = item.kind === "bigfive";
              const isInvalid = !isBigFive && item.status === "INVALID_PROFILE";
              return (
                <article
                  key={item.id}
                  className="overflow-hidden rounded-2xl border border-[#CFDFE2] bg-white transition-all hover:border-[#8CC992]"
                >
                  <div className="flex flex-wrap items-center justify-between gap-3 p-4 sm:px-5">
                    <div className="flex min-w-0 flex-1 items-start gap-3.5">
                      <IconMedallion
                        icon={isBigFive ? LuBrain : PhCompassRose}
                        tone={isBigFive ? "violet" : "emerald"}
                        size="md"
                        interactive={false}
                        className="mt-0.5"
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
                          <h3 className="text-sm font-extrabold text-[#073A3B] sm:text-[15px]">{item.title}</h3>
                          {idx === 0 && (
                            <span className="rounded-full bg-[#EAF6F5] px-2.5 py-0.5 text-[11px] font-bold text-[#0F4F50]">
                              Mới nhất
                            </span>
                          )}
                        </div>
                        <p className="mt-1 text-xs text-[#547274]">
                          Hoàn thành: {formatDateTime(item.completedAt)} · Phiên bản {item.assessmentVersion}
                        </p>
                        <p className="mt-1 text-xs leading-relaxed text-[#365456] sm:text-sm">{item.summary}</p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setExpandedId(open ? null : item.id)}
                        className="inline-flex h-9 cursor-pointer items-center rounded-xl border border-[#CFDFE2] bg-[#F7FBFB] px-3.5 text-xs font-bold text-[#073A3B] transition-colors hover:border-[#57D061] hover:bg-white"
                      >
                        {open ? "Thu gọn" : "Xem chi tiết"}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDownloadReport(item)}
                        title="Tải báo cáo (.txt)"
                        className="inline-flex size-9 cursor-pointer items-center justify-center rounded-xl border border-[#CFDFE2] bg-white text-[#0F4F50] transition-colors hover:border-[#57D061] hover:bg-[#F3FCF2]"
                        aria-label="Tải xuống báo cáo trắc nghiệm"
                      >
                        <LuDownload className="size-4" aria-hidden />
                      </button>
                      <button
                        type="button"
                        disabled={busyId === item.id}
                        onClick={() => setDeleteTarget(item)}
                        title="Xoá kết quả"
                        className="inline-flex size-9 cursor-pointer items-center justify-center rounded-xl border border-[#CFDFE2] bg-white text-slate-500 transition-colors hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600"
                        aria-label="Xoá kết quả trắc nghiệm"
                      >
                        <LuTrash2 className="size-4" aria-hidden />
                      </button>
                    </div>
                  </div>

                  {open && (
                    <div className="space-y-4 border-t border-[#E8F1F2] bg-[#F7FBFB] p-4 sm:px-5">
                      {isBigFive && item.oceanRaw && item.oceanNormalized ? (
                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                          {OCEAN_ORDER.map((trait) => {
                            const meta = BIGFIVE_TRAIT_META[trait];
                            const rawVal = item.oceanRaw![trait];
                            const normVal = item.oceanNormalized![trait];
                            return (
                              <div key={trait} className="rounded-xl border border-[#D7E7E9] bg-white p-3.5">
                                <div className="flex items-center justify-between text-xs font-bold text-[#073A3B]">
                                  <span>
                                    {trait} — {meta.label}
                                  </span>
                                  <span className="font-mono tabular-nums text-[#0F4F50]">
                                    {rawVal}/50 · {normVal}/100
                                  </span>
                                </div>
                                <div className="mt-2 h-2 overflow-hidden rounded-full bg-[#EAF2F3]">
                                  <div
                                    className="h-full rounded-full bg-gradient-to-r from-[#0F4F50] to-[#3B8C78]"
                                    style={{ width: `${Math.min(100, Math.max(0, normVal))}%` }}
                                  />
                                </div>
                                <p className="mt-1.5 text-[11.5px] leading-snug text-[#547274]">{meta.meaning}</p>
                              </div>
                            );
                          })}
                        </div>
                      ) : (
                        <>
                          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                            {RIASEC_ORDER.map((code) => {
                              const axis = formatAxisDisplay(item, code);
                              return (
                                <div key={code} className="rounded-xl border border-[#D7E7E9] bg-white p-3.5">
                                  <div className="flex items-center justify-between text-xs font-bold text-[#073A3B]">
                                    <span>
                                      {code} — {RIASEC_INFO[code].label}
                                    </span>
                                    <span className="font-mono tabular-nums text-[#0F4F50]">{axis.text}</span>
                                  </div>
                                  <div className="mt-2 h-2 overflow-hidden rounded-full bg-[#EAF2F3]">
                                    <div
                                      className="h-full rounded-full bg-gradient-to-r from-[#0F4F50] to-[#57D061]"
                                      style={{ width: `${axis.widthPct}%` }}
                                    />
                                  </div>
                                  <p className="mt-1.5 text-[11.5px] leading-snug text-[#547274]">{RIASEC_INFO[code].desc}</p>
                                </div>
                              );
                            })}
                          </div>

                          {!isInvalid && item.recommendedMajors.length > 0 && (
                            <div>
                              <p className="text-xs font-extrabold tracking-wide text-[#335658] uppercase">
                                Các ngành đào tạo gợi ý đã xác minh liên kết
                              </p>
                              <div className="mt-2 flex flex-wrap gap-2">
                                {item.recommendedMajors.map((m) => (
                                  <Link
                                    key={m.id}
                                    href={`/nganh/${m.slug}`}
                                    className="inline-flex items-center gap-1.5 rounded-xl border border-[#CFDFE2] bg-white px-3 py-1.5 text-xs font-bold text-[#073A3B] transition-colors hover:border-[#57D061] hover:bg-[#F3FCF2]"
                                  >
                                    <span>{m.name}</span>
                                    <LuExternalLink className="size-3 text-[#287E29]" aria-hidden />
                                  </Link>
                                ))}
                              </div>
                            </div>
                          )}
                        </>
                      )}

                      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E2EEF0] pt-3">
                        <Link
                          href={item.detailHref}
                          className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#0F4F50] hover:text-[#287E29] hover:underline"
                        >
                          <span>Mở trang báo cáo đầy đủ</span>
                          <LuExternalLink className="size-3.5" aria-hidden />
                        </Link>
                        <Link
                          href={isBigFive ? "/trac-nghiem/big-five" : "/trac-nghiem"}
                          className="text-xs font-bold text-[#547274] hover:text-[#073A3B] hover:underline"
                        >
                          Làm lại bài trắc nghiệm
                        </Link>
                      </div>
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}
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
