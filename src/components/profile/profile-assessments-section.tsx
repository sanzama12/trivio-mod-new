"use client";

import Link from "next/link";
import { useState } from "react";
import {
  LuClipboardCheck,
  LuDownload,
  LuExternalLink,
  LuInfo,
  LuRotateCcw,
  LuTrash2,
} from "@/components/ui/icons";
import type { ResolvedAssessmentResult } from "@/domain/profile-hub";
import { RIASEC_INFO, RIASEC_ORDER } from "@/domain/riasec";
import {
  BIGFIVE_TRAIT_META,
  MANDATORY_BIGFIVE_DISCLAIMER,
  OCEAN_ORDER,
} from "@/domain/bigfive";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { useToast } from "@/components/ui/toast";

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
        `BÁO CÁO KẾT QUẢ TRẮC NGHIỆM BIG FIVE OCEAN (IPIP-BFM-50) — TRIOVO`,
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
        `BÁO CÁO KẾT QUẢ TRẮC NGHIỆM HOLLAND RIASEC — TRIOVO`,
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
            : ["- Xem chi tiết trên trang Trắc nghiệm của TriOVO"]),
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
      <section className="rounded-xl border border-slate-200/85 bg-white p-6 shadow-2xs">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-slate-900">Hồ sơ kết quả trắc nghiệm</h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Lưu chung lịch sử Holland RIASEC (sở thích) và Big Five OCEAN (tính cách) theo thời gian mới nhất — không ghi đè kết quả cũ.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Link
              href="/trac-nghiem"
              className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-[#073A3B] px-3.5 text-xs font-bold text-white transition-colors hover:bg-[#0F4F50] sm:text-sm"
            >
              <LuRotateCcw className="size-4" aria-hidden />
              <span>Holland RIASEC</span>
            </Link>
            <Link
              href="/trac-nghiem/big-five"
              className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-[#073A3B] bg-white px-3.5 text-xs font-bold text-[#073A3B] transition-colors hover:bg-[#F3F9FA] sm:text-sm"
            >
              <LuRotateCcw className="size-4" aria-hidden />
              <span>Big Five OCEAN</span>
            </Link>
          </div>
        </div>

        <div className="mt-4 flex items-start gap-2.5 rounded-lg border border-[#BFEBF8] bg-[#DCF6FD] px-4 py-3 text-xs leading-relaxed text-[#0369A1]">
          <LuInfo className="mt-0.5 size-4 shrink-0" aria-hidden />
          <span>
            Kết quả trắc nghiệm được bảo mật riêng tư trong tài khoản của bạn. Holland phản ánh sở thích nghề nghiệp; Big Five phản ánh đặc điểm tính cách tự đánh giá — cả hai chỉ mang tính hỗ trợ định hướng tham khảo, không phải chẩn đoán tâm lý hay kết luận năng lực.
          </span>
        </div>

        {assessments.length === 0 ? (
          <div className="mt-6 rounded-xl border border-dashed border-slate-200 bg-[#F8FAFC] p-8 text-center">
            <LuClipboardCheck className="mx-auto size-9 text-slate-300" aria-hidden />
            <p className="mt-3 text-sm font-semibold text-slate-800">Chưa có kết quả trắc nghiệm nào</p>
            <p className="mt-1 text-xs text-slate-500">
              Hoàn thành Holland RIASEC (60 câu) hoặc Big Five OCEAN (50 câu) để hệ thống lưu báo cáo chi tiết vào hồ sơ của bạn.
            </p>
            <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
              <Link
                href="/trac-nghiem"
                className="inline-flex h-10 items-center rounded-lg bg-[#073A3B] px-4 text-xs font-bold text-white hover:bg-[#0F4F50]"
              >
                Làm Holland RIASEC (60 câu)
              </Link>
              <Link
                href="/trac-nghiem/big-five"
                className="inline-flex h-10 items-center rounded-lg border border-[#073A3B] bg-white px-4 text-xs font-bold text-[#073A3B] hover:bg-[#F3F9FA]"
              >
                Làm Big Five OCEAN (50 câu)
              </Link>
            </div>
          </div>
        ) : (
          <div className="mt-5 space-y-3">
            {assessments.map((item, idx) => {
              const open = expandedId === item.id;
              const isBigFive = item.kind === "bigfive";
              const isInvalid = !isBigFive && item.status === "INVALID_PROFILE";
              return (
                <article
                  key={item.id}
                  className="overflow-hidden rounded-xl border border-slate-200 bg-white transition-colors hover:border-slate-300"
                >
                  <div className="flex flex-wrap items-center justify-between gap-3 p-4 sm:px-5">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        {isBigFive ? (
                          <span className="rounded-md bg-[#EEF4F6] px-2 py-0.5 font-mono text-xs font-extrabold text-[#073A3B]">
                            OCEAN
                          </span>
                        ) : isInvalid ? (
                          <span className="rounded-md bg-amber-100 px-2 py-0.5 text-xs font-bold text-amber-900">
                            Chưa phân hóa
                          </span>
                        ) : (
                          <span className="rounded-md bg-[#E8FAE8] px-2 py-0.5 font-mono text-xs font-extrabold text-[#1D6320]">
                            {item.code.join("")}
                          </span>
                        )}
                        <h3 className="text-sm font-bold text-slate-900">{item.title}</h3>
                        {idx === 0 && (
                          <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-600">
                            Mới nhất
                          </span>
                        )}
                      </div>
                      <p className="mt-1 text-xs text-slate-500">
                        Hoàn thành: {formatDateTime(item.completedAt)} · Phiên bản {item.assessmentVersion}
                      </p>
                      <p className="mt-1.5 text-sm text-slate-700">{item.summary}</p>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setExpandedId(open ? null : item.id)}
                        className="inline-flex h-9 cursor-pointer items-center rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                      >
                        {open ? "Thu gọn" : "Xem chi tiết"}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDownloadReport(item)}
                        title="Tải báo cáo"
                        className="inline-flex size-9 cursor-pointer items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                        aria-label="Tải xuống báo cáo trắc nghiệm"
                      >
                        <LuDownload className="size-4" aria-hidden />
                      </button>
                      <button
                        type="button"
                        disabled={busyId === item.id}
                        onClick={() => setDeleteTarget(item)}
                        title="Xoá kết quả"
                        className="inline-flex size-9 cursor-pointer items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-500 hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600"
                        aria-label="Xoá kết quả trắc nghiệm"
                      >
                        <LuTrash2 className="size-4" aria-hidden />
                      </button>
                    </div>
                  </div>

                  {open && (
                    <div className="space-y-4 border-t border-slate-100 bg-[#F8FAFC] p-4 sm:px-5">
                      {isBigFive && item.oceanRaw && item.oceanNormalized ? (
                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                          {OCEAN_ORDER.map((trait) => {
                            const meta = BIGFIVE_TRAIT_META[trait];
                            const rawVal = item.oceanRaw![trait];
                            const normVal = item.oceanNormalized![trait];
                            return (
                              <div key={trait} className="rounded-lg border border-slate-200/80 bg-white p-3">
                                <div className="flex items-center justify-between text-xs font-bold text-slate-800">
                                  <span>
                                    {trait} — {meta.label}
                                  </span>
                                  <span className="font-mono tabular-nums text-[#0F4F50]">
                                    {rawVal}/50 · {normVal}/100
                                  </span>
                                </div>
                                <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-slate-100">
                                  <div
                                    className="h-full rounded-full bg-[#336570]"
                                    style={{ width: `${Math.min(100, Math.max(0, normVal))}%` }}
                                  />
                                </div>
                                <p className="mt-1.5 text-[11.5px] leading-snug text-slate-500">{meta.meaning}</p>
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
                                <div key={code} className="rounded-lg border border-slate-200/80 bg-white p-3">
                                  <div className="flex items-center justify-between text-xs font-bold text-slate-800">
                                    <span>
                                      {code} — {RIASEC_INFO[code].label}
                                    </span>
                                    <span className="font-mono tabular-nums text-[#0F4F50]">{axis.text}</span>
                                  </div>
                                  <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-slate-100">
                                    <div
                                      className="h-full rounded-full bg-[#0F4F50]"
                                      style={{ width: `${axis.widthPct}%` }}
                                    />
                                  </div>
                                  <p className="mt-1.5 text-[11.5px] leading-snug text-slate-500">{RIASEC_INFO[code].desc}</p>
                                </div>
                              );
                            })}
                          </div>

                          {!isInvalid && item.recommendedMajors.length > 0 && (
                            <div>
                              <p className="text-xs font-bold text-slate-600">Các ngành học gợi ý đã xác minh liên kết</p>
                              <div className="mt-2 flex flex-wrap gap-2">
                                {item.recommendedMajors.map((m) => (
                                  <Link
                                    key={m.id}
                                    href={`/nganh/${m.slug}`}
                                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 hover:border-[#0F4F50] hover:text-[#073A3B]"
                                  >
                                    <span>{m.name}</span>
                                    <LuExternalLink className="size-3 text-slate-400" aria-hidden />
                                  </Link>
                                ))}
                              </div>
                            </div>
                          )}
                        </>
                      )}

                      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200/70 pt-3">
                        <Link
                          href={item.detailHref}
                          className="inline-flex items-center gap-1 text-xs font-bold text-[#0F4F50] hover:underline"
                        >
                          Mở trang báo cáo đầy đủ <LuExternalLink className="size-3.5" aria-hidden />
                        </Link>
                        <Link
                          href={isBigFive ? "/trac-nghiem/big-five" : "/trac-nghiem"}
                          className="text-xs font-semibold text-slate-600 hover:text-slate-900 hover:underline"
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
      </section>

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
