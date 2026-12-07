export function formatScore(n: number | null | undefined, digits = 2): string {
  if (n == null || !Number.isFinite(n)) return "—";
  return n.toFixed(digits);
}

/**
 * Dữ liệu dùng 0 hoặc null để biểu diễn "chưa có dữ liệu học phí".
 * Không được suy diễn 0 thành miễn học phí nếu chưa có trạng thái/nguồn xác nhận riêng.
 */
export function hasTuitionData(tuitionAvg: number | null | undefined): tuitionAvg is number {
  return typeof tuitionAvg === "number" && Number.isFinite(tuitionAvg) && tuitionAvg > 0;
}

/**
 * Thuật toán tính Học phí trung bình chuẩn (đơn vị: triệu đồng/năm):
 * 1) Chỉ xét các chương trình công khai (!hidden) đã công bố học phí hợp lệ (tuitionAvg > 0).
 * 2) Nếu tất cả chương trình hợp lệ đều công bố chỉ tiêu tuyển sinh (quota > 0) -> Trung bình gia quyền theo chỉ tiêu:
 *      T_avg = ROUND(SUM(tuitionAvg_i * quota_i) / SUM(quota_i), 2)
 * 3) Nếu chưa đủ chỉ tiêu cho mọi chương trình -> Trung bình cộng số học chuẩn trên tập chương trình hợp lệ:
 *      T_avg = ROUND(SUM(tuitionAvg_i) / N, 2)
 */
export function computeAverageTuition(
  items: readonly { tuitionAvg: number | null | undefined; quota?: number | null; hidden?: boolean }[],
): number | null {
  const valid = items.filter((item) => !item.hidden && hasTuitionData(item.tuitionAvg));
  if (valid.length === 0) return null;

  const allHaveQuota = valid.every((item) => typeof item.quota === "number" && Number.isFinite(item.quota) && item.quota > 0);
  if (allHaveQuota) {
    let weightedSum = 0;
    let totalQuota = 0;
    for (const item of valid) {
      const q = item.quota as number;
      weightedSum += (item.tuitionAvg as number) * q;
      totalQuota += q;
    }
    if (totalQuota > 0) {
      return Math.round((weightedSum / totalQuota) * 100) / 100;
    }
  }

  const sum = valid.reduce((acc, item) => acc + (item.tuitionAvg as number), 0);
  return Math.round((sum / valid.length) * 100) / 100;
}

function formatMillionNumber(value: number): string {
  return String(Math.round(value * 100) / 100);
}

export function formatTuition(tuitionAvg: number | null | undefined): string {
  if (!hasTuitionData(tuitionAvg)) return "Chưa có dữ liệu học phí";
  return `${formatMillionNumber(tuitionAvg)} triệu/năm`;
}

export function formatTuitionShort(tuitionAvg: number | null | undefined): string {
  if (!hasTuitionData(tuitionAvg)) return "Chưa có dữ liệu";
  return `${formatMillionNumber(tuitionAvg)}tr/năm`;
}

export function formatNumber(n: number): string {
  return new Intl.NumberFormat("vi-VN").format(n);
}

export function formatDateVi(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString("vi-VN", { day: "2-digit", month: "2-digit", year: "numeric" });
}

export function formatMonthVi(ym: string): string {
  const [y, m] = ym.split("-");
  return m && y ? `${m}/${y}` : ym;
}
