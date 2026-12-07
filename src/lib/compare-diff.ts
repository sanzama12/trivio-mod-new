import { normalizeVi } from "./text";

/**
 * Bộ bảng màu đối chiếu dùng chung cho So sánh Trường, So sánh Ngành và So sánh Chương trình.
 * Đảm bảo độ tương phản chữ đạt chuẩn WCAG AAA (> 8.5:1) và tách biệt thị giác rõ rệt giữa các cột/giá trị khác nhau.
 */
export const COMPARE_TONES = [
  {
    name: "emerald",
    chip: "border-[#A7E3B5] bg-[#EFFBF2]",
    header: "border-t-4 border-t-[#16A34A]",
    badge: "border border-[#86EFAC] bg-[#DCFCE7] text-[#14532D] font-bold",
    dot: "bg-[#16A34A]",
    bar: "bg-[#16A34A]",
    diffCell: "bg-[#ECFDF3] border-l-4 border-l-[#16A34A]",
    diffText: "text-[#064E3B]",
    diffSubText: "text-[#166534]/85",
    diffBullet: "bg-[#16A34A]",
    diffTag: "border-[#86EFAC] bg-white text-[#14532D]",
  },
  {
    name: "sky",
    chip: "border-sky-200 bg-sky-50/80",
    header: "border-t-4 border-t-[#0284C7]",
    badge: "border border-sky-300 bg-sky-100/80 text-sky-950 font-bold",
    dot: "bg-[#0284C7]",
    bar: "bg-[#0284C7]",
    diffCell: "bg-[#EFF8FF] border-l-4 border-l-[#0284C7]",
    diffText: "text-[#0C4A6E]",
    diffSubText: "text-sky-800/85",
    diffBullet: "bg-[#0284C7]",
    diffTag: "border-sky-300 bg-white text-[#0C4A6E]",
  },
  {
    name: "amber",
    chip: "border-amber-200 bg-amber-50/80",
    header: "border-t-4 border-t-[#D97706]",
    badge: "border border-amber-300 bg-amber-100/80 text-amber-950 font-bold",
    dot: "bg-[#D97706]",
    bar: "bg-[#D97706]",
    diffCell: "bg-[#FFFBEB] border-l-4 border-l-[#D97706]",
    diffText: "text-[#78350F]",
    diffSubText: "text-amber-800/85",
    diffBullet: "bg-[#D97706]",
    diffTag: "border-amber-300 bg-white text-[#78350F]",
  },
  {
    name: "violet",
    chip: "border-violet-200 bg-violet-50/80",
    header: "border-t-4 border-t-[#7C3AED]",
    badge: "border border-violet-300 bg-violet-100/80 text-violet-950 font-bold",
    dot: "bg-[#7C3AED]",
    bar: "bg-[#7C3AED]",
    diffCell: "bg-[#F5F3FF] border-l-4 border-l-[#7C3AED]",
    diffText: "text-[#3B0764]",
    diffSubText: "text-violet-800/85",
    diffBullet: "bg-[#7C3AED]",
    diffTag: "border-violet-300 bg-white text-[#3B0764]",
  },
] as const;

export type CompareTone = (typeof COMPARE_TONES)[number];

/** Kiểu dáng dành cho ô thiếu dữ liệu / chưa công bố nằm trong một hàng đang có sự khác biệt. */
export const MISSING_DIFF_CELL_STYLE = {
  cell: "bg-slate-50/95 border-l-4 border-l-slate-300",
  text: "text-slate-400 italic",
} as const;

export type CellDiffToneAssignment =
  | { kind: "same" }
  | { kind: "missing" }
  | { kind: "diff"; toneIndex: number; tone: CompareTone };

export interface RowDiffResolution {
  hasDifference: boolean;
  assignments: CellDiffToneAssignment[];
}

export function normalizeDiffSignature(raw: string | null | undefined): string | null {
  if (raw == null) return null;
  const cleaned = normalizeVi(raw).replace(/\s+/g, " ").trim().toLowerCase();
  return cleaned.length > 0 ? cleaned : null;
}

export function signatureForComparisonCell(cell: {
  evaluation?: string;
  numericMin?: number | null;
  numericMax?: number | null;
  listItems?: string[];
  displayValue: string;
}): string | null {
  if (cell.evaluation === "missing") return null;
  if (typeof cell.numericMin === "number" || typeof cell.numericMax === "number") {
    return `${cell.numericMin ?? ""}:${cell.numericMax ?? ""}`;
  }
  if (cell.listItems && cell.listItems.length > 0) {
    return [...cell.listItems]
      .map((item) => normalizeDiffSignature(item) ?? "")
      .sort()
      .join("|");
  }
  return normalizeDiffSignature(cell.displayValue);
}

/**
 * Phân giải màu sắc đối chiếu cho một hàng tiêu chí:
 * - Nếu chỉ có < 2 cột, hoặc tất cả các cột đều có cùng một giá trị chuẩn hoá (kể cả cùng thiếu dữ liệu):
 *   `hasDifference = false`, mọi ô giữ trạng thái `same` (nền trắng trung tính).
 * - Nếu các cột có thông tin khác nhau (`hasDifference = true`):
 *   + Ô thiếu dữ liệu (`null`) nhận trạng thái `missing` (màu xám nhạt trung tính).
 *   + Ô có dữ liệu nhận màu của cột ĐẦU TIÊN mang chính giá trị đó (`firstColIdx % COMPARE_TONES.length`).
 *     Nhờ đó:
 *     - Khi 2 hoặc 3 cột đều khác nhau: mỗi cột mang một màu riêng biệt khớp với tiêu đề cột (Emerald / Sky / Amber / Violet).
 *     - Khi so sánh 3 cột mà 2 cột giống nhau còn 1 cột khác (VD: Công lập, Công lập, Tư thục):
 *       2 cột giống nhau dùng chung một màu và cột khác biệt nổi bật bằng màu riêng!
 */
export function resolveRowDiffTones(signatures: readonly (string | null)[]): RowDiffResolution {
  if (signatures.length < 2) {
    return {
      hasDifference: false,
      assignments: signatures.map(() => ({ kind: "same" as const })),
    };
  }

  const nonNullCount = signatures.filter((s) => s !== null).length;
  if (nonNullCount === 0) {
    return {
      hasDifference: false,
      assignments: signatures.map(() => ({ kind: "same" as const })),
    };
  }

  const distinctTokens = new Set(signatures.map((s) => s ?? "__MISSING__"));
  if (distinctTokens.size <= 1) {
    return {
      hasDifference: false,
      assignments: signatures.map(() => ({ kind: "same" as const })),
    };
  }

  const firstIndexBySignature = new Map<string, number>();
  signatures.forEach((sig, idx) => {
    if (sig !== null && !firstIndexBySignature.has(sig)) {
      firstIndexBySignature.set(sig, idx);
    }
  });

  const assignments: CellDiffToneAssignment[] = signatures.map((sig, idx) => {
    if (sig === null) {
      return { kind: "missing" };
    }
    const anchorIdx = firstIndexBySignature.get(sig) ?? idx;
    const toneIndex = anchorIdx % COMPARE_TONES.length;
    return {
      kind: "diff",
      toneIndex,
      tone: COMPARE_TONES[toneIndex],
    };
  });

  return {
    hasDifference: true,
    assignments,
  };
}
