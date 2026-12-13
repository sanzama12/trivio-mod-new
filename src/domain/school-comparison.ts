/**
 * DOMAIN LAYER — University Comparison System (7 tiêu chí cốt lõi)
 *
 * Kiểu dữ liệu thuần TypeScript phục vụ:
 * - 8 trạng thái kiểm chứng dữ liệu (DataVerificationStatus) dùng chung cho so sánh ngành & trường
 * - Phân loại loại hình cơ sở đào tạo (Đại học, Cao đẳng, Học viện, Phân hiệu, Cơ sở đào tạo)
 * - Báo cáo so sánh cấp trường tinh gọn trên 7 tiêu chí cốt lõi:
 *   1. Khu vực · 2. Loại hình · 3. Học phí trung bình/năm · 4. Khoảng điểm chuẩn THPT
 *   5. Ngành đào tạo tiêu biểu · 6. Phương thức xét tuyển · 7. Số ngành đào tạo.
 */

import type { Region, School, SchoolType } from "./types";
import type { McdmDecisionAnalysis } from "@/services/comparison-mcdm.engine";

export type DataVerificationStatus =
  | "verified"
  | "unverified"
  | "estimated"
  | "projected"
  | "needs_update"
  | "unpublished"
  | "no_data"
  | "not_applicable";

export const DATA_STATUS_META: Record<
  DataVerificationStatus,
  { label: string; shortLabel: string; tone: "emerald" | "amber" | "sky" | "slate" | "rose"; description: string }
> = {
  verified: {
    label: "Đã xác minh",
    shortLabel: "Đã xác minh",
    tone: "emerald",
    description: "Số liệu đối chiếu trực tiếp từ nguồn chính thức của trường hoặc cơ quan quản lý.",
  },
  unverified: {
    label: "Chưa xác minh",
    shortLabel: "Chưa xác minh",
    tone: "amber",
    description: "Thông tin ghi nhận từ hồ sơ tham khảo, cần đối chiếu lại với đề án chính thức của trường.",
  },
  estimated: {
    label: "Dữ liệu ước tính",
    shortLabel: "Ước tính",
    tone: "sky",
    description: "Số liệu tham khảo ước tính và có công khai giả định tính toán.",
  },
  projected: {
    label: "Dữ liệu dự kiến",
    shortLabel: "Dự kiến",
    tone: "sky",
    description: "Thông tin dự kiến theo kế hoạch của trường, có thể điều chỉnh khi ban hành chính thức.",
  },
  needs_update: {
    label: "Dữ liệu cần cập nhật",
    shortLabel: "Cần cập nhật",
    tone: "amber",
    description: "Số liệu thuộc chu kỳ cũ hơn năm hiện hành, nên kiểm tra thông báo mới nhất.",
  },
  unpublished: {
    label: "Chưa công bố",
    shortLabel: "Chưa công bố",
    tone: "slate",
    description: "Trường chưa công bố chính thức thông số này cho chu kỳ hiện tại.",
  },
  no_data: {
    label: "Chưa có dữ liệu",
    shortLabel: "Chưa có dữ liệu",
    tone: "slate",
    description: "Hệ thống chưa có đủ dữ liệu xác thực; không đánh giá thấp hơn các đơn vị khác.",
  },
  not_applicable: {
    label: "Không áp dụng",
    shortLabel: "Không áp dụng",
    tone: "slate",
    description: "Tiêu chí này không áp dụng với mô hình của đơn vị.",
  },
};

export type InstitutionKind =
  | "truong-dai-hoc"
  | "truong-cao-dang"
  | "hoc-vien"
  | "phan-hieu"
  | "co-so"
  | "khoa-truc-thuoc";

export const INSTITUTION_KIND_LABELS: Record<InstitutionKind, string> = {
  "truong-dai-hoc": "Trường Đại học",
  "truong-cao-dang": "Trường Cao đẳng",
  "hoc-vien": "Học viện",
  "phan-hieu": "Phân hiệu",
  "co-so": "Cơ sở đào tạo",
  "khoa-truc-thuoc": "Khoa / Viện trực thuộc",
};

export type CellEvaluation = "advantage" | "disadvantage" | "equivalent" | "overlapping" | "neutral" | "missing";

export interface ComparisonCell {
  schoolId: string;
  displayValue: string;
  subText?: string | null;
  numericMin?: number | null;
  numericMax?: number | null;
  listItems?: string[];
  linkUrl?: string | null;
  linkLabel?: string | null;
  status: DataVerificationStatus;
  evaluation: CellEvaluation;
  evaluationLabel?: string | null;
  dataYear?: number | null;
  updatedAt?: string | null;
  sourceLabel?: string | null;
  sourceUrl?: string | null;
  assumption?: string | null;
}

export interface ComparisonFeaturedProgram {
  id: string;
  slug: string;
  name: string;
  admissionCode: string;
  latestScore: number | null;
  latestYear: number | null;
  combos: string[];
}

export interface ComparisonUniversityColumn {
  id: string;
  slug: string;
  code: string;
  name: string;
  shortName: string;
  logoUrl: string | null;
  type: SchoolType;
  region: Region;
  city: string;
  institutionKind: InstitutionKind;
  institutionKindLabel: string;
  website: string | null;
  campuses: string[];
  latestAdmissionYear: number | null;
  updatedAt: string | null;
  sourceUrl: string | null;
  sourceLabel: string | null;
  /** 7 thông số cốt lõi hiển thị trên bảng so sánh trường đại học. */
  tuitionAvgMillion: number | null;
  thptCutoffYear: number | null;
  thptCutoffMin: number | null;
  thptCutoffMax: number | null;
  admissionMethodTags: string[];
  programCount: number;
  majorCount: number;
  featuredPrograms: ComparisonFeaturedProgram[];
}

export interface ComparisonSummaryFact {
  key: string;
  title: string;
  headline: string;
  detail: string;
  tone: "emerald" | "sky" | "amber" | "slate";
  schoolId?: string | null;
  status: DataVerificationStatus;
}

export interface UniversityComparisonReport {
  engineVersion: string;
  generatedAt: string;
  requestedIds: string[];
  missingIds: string[];
  schools: ComparisonUniversityColumn[];
  highlights: ComparisonSummaryFact[];
  /** Phân tích đa tiêu chí TOPSIS + Shannon Entropy + Biên Pareto (tính sẵn ở backend khi >= 2 trường). */
  decisionAnalysis?: McdmDecisionAnalysis;
}

export interface SchoolCompareSearchInput {
  school: School;
  institutionKind: InstitutionKind;
  institutionKindLabel: string;
}
