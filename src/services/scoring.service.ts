/**
 * SERVICE LAYER — định dạng điểm chuẩn & đối chiếu ngưỡng điểm chuẩn theo phương thức xét tuyển.
 * Hàm thuần, không phụ thuộc framework.
 */
import type {
  AdmissionMethodKey,
  FitLevel,
  Program,
} from "../domain/types";

/** Cấu hình từng phương thức xét tuyển hiển thị trên danh mục điểm chuẩn. */
export const ADMISSION_METHODS: Record<
  AdmissionMethodKey,
  { label: string; short: string; max: number; factor: number; decimals: number; needsCombo: boolean; inputHint: string }
> = {
  thpt: { label: "Điểm thi tốt nghiệp THPT", short: "Điểm thi THPT", max: 30, factor: 1, decimals: 2, needsCombo: true, inputHint: "Thang điểm 30" },
  hocba: { label: "Xét học bạ THPT", short: "Học bạ", max: 30, factor: 1, decimals: 2, needsCombo: true, inputHint: "Thang điểm 30" },
};

export const METHOD_KEYS = Object.keys(ADMISSION_METHODS) as AdmissionMethodKey[];
export const isMethodKey = (v: unknown): v is AdmissionMethodKey => typeof v === "string" && Object.hasOwn(ADMISSION_METHODS, v);

/** Định dạng điểm chuẩn theo thang của phương thức (thang 30). */
export function formatMethodScore(n: number | null | undefined, method: AdmissionMethodKey = "thpt"): string {
  if (n == null || !Number.isFinite(n)) return "—";
  return n.toFixed(ADMISSION_METHODS[method]?.decimals ?? 2);
}

const round2 = (n: number) => Math.round(n * 100) / 100;

export type MethodScore = { method: AdmissionMethodKey; total: number; combo: string };

export interface FitInfo {
  level: FitLevel;
  label: string;
  diff: number;
  hint: string;
}

export const FIT_LABELS: Record<FitLevel, string> = {
  "an-toan": "An toàn",
  "vua-suc": "Vừa sức",
  "thu-suc": "Thử sức",
};

type CutoffSource = Pick<Program, "cutoffs"> & Partial<Pick<Program, "altCutoffs">>;

/** Điểm chuẩn gần nhất của chương trình theo phương thức (null nếu không xét phương thức đó). */
export function cutoffFor(program: CutoffSource, method: AdmissionMethodKey = "thpt"): { year: number; score: number } | null {
  if (method === "thpt") {
    const cutoff = program.cutoffs.find((item) => !item.estimated);
    return cutoff ? { year: cutoff.year, score: cutoff.score } : null;
  }
  const cutoff = program.altCutoffs?.find((item) => item.method === method && !item.estimated);
  return cutoff ? { year: cutoff.year, score: cutoff.score } : null;
}

export const acceptsMethod = (program: CutoffSource, method: AdmissionMethodKey) => cutoffFor(program, method) != null;

/** Ngưỡng (theo thang 30): ≥ +1 an toàn, ≥ −0.5 vừa sức, còn lại thử sức. */
export const FIT_THRESHOLDS = { safe: 1, reach: -0.5 } as const;

export function fitLevelOf(diff: number, method: AdmissionMethodKey = "thpt"): FitLevel {
  const f = ADMISSION_METHODS[method].factor;
  return diff >= FIT_THRESHOLDS.safe * f ? "an-toan" : diff >= FIT_THRESHOLDS.reach * f ? "vua-suc" : "thu-suc";
}

/** Đối chiếu mức điểm tham khảo với điểm chuẩn gần nhất của chương trình. */
export function computeFit(userScore: number | null | undefined, program: CutoffSource, method: AdmissionMethodKey = "thpt"): FitInfo | null {
  if (userScore == null || !Number.isFinite(userScore)) return null;
  const cut = cutoffFor(program, method);
  if (!cut) return null;
  const d = ADMISSION_METHODS[method].decimals;
  const diff = round2(userScore - cut.score);
  const level = fitLevelOf(diff, method);
  const unit = ADMISSION_METHODS[method].short;
  const hint =
    level === "an-toan"
      ? `Cao hơn điểm chuẩn ${cut.year} ${diff.toFixed(d)} điểm (${unit}).`
      : level === "vua-suc"
        ? `Sát điểm chuẩn ${cut.year} (${diff >= 0 ? "+" : ""}${diff.toFixed(d)} điểm, ${unit}).`
        : `Thấp hơn điểm chuẩn ${cut.year} ${Math.abs(diff).toFixed(d)} điểm (${unit}).`;
  return { level, label: FIT_LABELS[level], diff, hint };
}
