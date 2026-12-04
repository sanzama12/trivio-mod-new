/**
 * DOMAIN LAYER — Smart Major Comparison System
 *
 * Kiểu dữ liệu thuần TypeScript (không phụ thuộc framework/DB/UI), hoạt động độc lập
 * với nghiệp vụ So sánh trường đại học (tái sử dụng hệ thống 8 trạng thái xác minh dữ liệu).
 */

import type { Region, RiasecType, SchoolType } from "./types";
import type {
  CellEvaluation,
  ComparisonCell,
  DataVerificationStatus,
} from "./school-comparison";

export type { CellEvaluation, ComparisonCell, DataVerificationStatus };

// ============================================================================
// 1. CẤU HÌNH 4 NHÓM TIÊU CHÍ NGÀNH HỌC (HỌC PHÍ & THỜI GIAN, XÉT TUYỂN, ƯU & HẠN CHẾ, TRƯỜNG ĐÀO TẠO)
// ============================================================================

export type MajorComparisonGroupId =
  | "tuition_duration"
  | "admission_info"
  | "pros_cons"
  | "training_schools";

export interface MajorComparisonGroupConfig {
  id: MajorComparisonGroupId;
  step: string;
  title: string;
  shortTitle: string;
  description: string;
  defaultPriority: number;
  defaultExpanded: boolean;
}

/**
 * 4 nhóm tiêu chí cốt lõi được giữ lại:
 * 01. Học phí & Thời gian -> 02. Xét tuyển -> 03. Ưu & Hạn chế -> 04. Trường đào tạo.
 */
export const MAJOR_COMPARISON_GROUPS: readonly MajorComparisonGroupConfig[] = [
  {
    id: "tuition_duration",
    step: "01",
    title: "Học phí & Thời gian đào tạo",
    shortTitle: "Học phí & Thời gian",
    description: "Khoảng học phí tham khảo từ các trường đào tạo thực tế (VNĐ/năm), thời gian học và tổng chi phí dự kiến.",
    defaultPriority: 1,
    defaultExpanded: true,
  },
  {
    id: "admission_info",
    step: "02",
    title: "Thông tin xét tuyển tham khảo",
    shortTitle: "Xét tuyển",
    description: "Tổ hợp xét tuyển phổ biến và yêu cầu đặc thù theo đề án tuyển sinh từng năm.",
    defaultPriority: 2,
    defaultExpanded: true,
  },
  {
    id: "pros_cons",
    step: "03",
    title: "Ưu điểm & Hạn chế của ngành",
    shortTitle: "Ưu & Hạn chế",
    description: "Lợi thế nổi bật và những điểm học sinh nên cân nhắc kỹ trước khi chọn.",
    defaultPriority: 3,
    defaultExpanded: true,
  },
  {
    id: "training_schools",
    step: "04",
    title: "Các trường đại học đào tạo ngành này",
    shortTitle: "Trường đào tạo",
    description: "Số lượng và phân bố khu vực các trường mở ngành (trung lập, không xếp hạng trường).",
    defaultPriority: 4,
    defaultExpanded: true,
  },
] as const;

export type MajorCriterionDataType =
  | "text"
  | "list"
  | "currency_range"
  | "number_range"
  | "number";

export type MajorCriterionComparisonMode =
  | "neutral"
  | "qualitative"
  | "preference"
  | "range_reference"
  | "list_coverage";

export interface MajorComparisonCriterionConfig {
  code: string;
  label: string;
  groupId: MajorComparisonGroupId;
  dataType: MajorCriterionDataType;
  unit: string | null;
  displayOrder: number;
  priority: "high" | "medium" | "low";
  comparisonMode: MajorCriterionComparisonMode;
  tooltip: string;
}

export const MAJOR_CRITERIA_REGISTRY: readonly MajorComparisonCriterionConfig[] = [
  // --- 01. HỌC PHÍ & THỜI GIAN ĐÀO TẠO ---
  {
    code: "tuition_annual_reference",
    label: "Học phí tham khảo / năm",
    groupId: "tuition_duration",
    dataType: "currency_range",
    unit: "VNĐ/năm",
    displayOrder: 101,
    priority: "high",
    comparisonMode: "range_reference",
    tooltip: "Tổng hợp từ khoảng học phí thực tế các chương trình đang đào tạo ngành này trên hệ thống (VNĐ/năm). Học phí thấp hơn không đồng nghĩa ngành tốt hơn.",
  },
  {
    code: "training_duration_years",
    label: "Thời gian đào tạo phổ biến",
    groupId: "tuition_duration",
    dataType: "number_range",
    unit: "năm",
    displayOrder: 102,
    priority: "high",
    comparisonMode: "neutral",
    tooltip: "Thời gian đào tạo chuẩn bậc đại học (năm). Thời gian ngắn hơn không đồng nghĩa ngành tốt hơn.",
  },
  {
    code: "tuition_total_course_estimate",
    label: "Tổng học phí dự kiến toàn khoá",
    groupId: "tuition_duration",
    dataType: "currency_range",
    unit: "VNĐ/khoá",
    displayOrder: 103,
    priority: "medium",
    comparisonMode: "range_reference",
    tooltip: "Ước tính = Khoảng học phí/năm × Thời gian đào tạo phổ biến (chưa gồm lộ trình tăng học phí hằng năm hay chi phí sinh hoạt).",
  },

  // --- 02. THÔNG TIN XÉT TUYỂN ---
  {
    code: "admission_common_combos",
    label: "Các tổ hợp xét tuyển phổ biến",
    groupId: "admission_info",
    dataType: "list",
    unit: null,
    displayOrder: 201,
    priority: "high",
    comparisonMode: "neutral",
    tooltip: "Tổng hợp tổ hợp xét tuyển phổ biến từ các trường đào tạo ngành này (có thể thay đổi tuỳ trường và từng năm).",
  },
  {
    code: "admission_special_requirements",
    label: "Yêu cầu đặc thù, Năng khiếu & Lưu ý tuyển sinh",
    groupId: "admission_info",
    dataType: "text",
    unit: null,
    displayOrder: 202,
    priority: "medium",
    comparisonMode: "neutral",
    tooltip: "Điều kiện thi năng khiếu, ngưỡng đảm bảo chất lượng (Y Dược, Sư phạm) hoặc tiêu chuẩn riêng theo đề án trường.",
  },

  // --- 03. ƯU ĐIỂM & HẠN CHẾ ---
  {
    code: "major_advantages",
    label: "Lợi thế nổi bật & Cơ hội phát triển",
    groupId: "pros_cons",
    dataType: "list",
    unit: null,
    displayOrder: 301,
    priority: "high",
    comparisonMode: "qualitative",
    tooltip: "Tóm tắt các điểm mạnh đáng chú ý của ngành dựa trên hồ sơ đào tạo và thị trường việc làm.",
  },
  {
    code: "major_limitations_considerations",
    label: "Hạn chế, Yêu cầu đặc thù & Yếu tố cần cân nhắc",
    groupId: "pros_cons",
    dataType: "list",
    unit: null,
    displayOrder: 302,
    priority: "high",
    comparisonMode: "qualitative",
    tooltip: "Những điểm học sinh và phụ huynh cần cân nhắc kỹ trước khi lựa chọn ngành.",
  },

  // --- 04. CÁC TRƯỜNG ĐÀO TẠO ---
  {
    code: "training_schools_count_regions",
    label: "Số lượng & Phân bố trường đào tạo",
    groupId: "training_schools",
    dataType: "text",
    unit: "trường",
    displayOrder: 401,
    priority: "medium",
    comparisonMode: "neutral",
    tooltip: "Số lượng cơ sở giáo dục đại học đang đào tạo ngành này trên Trovio theo khu vực (chỉ giới thiệu thông tin trung lập, không xếp hạng trường).",
  },
] as const;

// ============================================================================
// 2. HỒ SƠ MỞ RỘNG CẤP NGÀNH (DB: trovio.major_comparison_profiles)
// ============================================================================

export interface MajorComparisonProfileRecord {
  majorId: string;
  englishName: string | null;
  trainingObjective: string | null;
  typicalSubjects: string[];
  trainedSkills: string[];
  theoryPracticeBalance: string | null;
  aptitudeTraits: string[];
  studyPrerequisites: string | null;
  challengingSubjects: string | null;
  selfStudyPracticeDemand: string | null;
  tuitionCostFactors: string | null;
  specialAdmissionNotes: string | null;
  workDomains: string | null;
  workEnvironment: string | null;
  employerTypes: string | null;
  entrySalaryMinVnd: number | null;
  entrySalaryMaxVnd: number | null;
  expSalaryMinVnd: number | null;
  expSalaryMaxVnd: number | null;
  salaryFactors: string | null;
  salarySurveyRegion: string | null;
  salarySurveyYear: number | null;
  marketDemandSummary: string | null;
  careerTrendsSummary: string | null;
  prosSummary: string[];
  consSummary: string[];
  sourceLabel: string | null;
  sourceUrl: string | null;
  verificationStatus: DataVerificationStatus;
  updatedAt: string | null;
}

// ============================================================================
// 3. KẾT QUẢ MAJOR COMPARISON ENGINE (DETERMINISTIC OUTPUT)
// ============================================================================

export interface MajorComparisonRow {
  config: MajorComparisonCriterionConfig;
  cells: ComparisonCell[];
  hasDifference: boolean;
  comparable: boolean;
  incompatibilityReason?: string | null;
}

export interface MajorTrainingSchoolRef {
  id: string;
  slug: string;
  name: string;
  shortName: string;
  code: string;
  logoUrl: string | null;
  region: Region;
  city: string;
  type: SchoolType;
  admissionUrl: string | null;
}

export interface MajorComparisonColumn {
  id: string;
  slug: string;
  code: string;
  name: string;
  englishName: string | null;
  groupId: string;
  groupName: string;
  groupIcon: string;
  groupTone: "primary" | "accent" | "success" | "danger" | "pink" | "teal" | "violet" | "slate";
  riasec: RiasecType[];
  trainingSchools: MajorTrainingSchoolRef[];
  trainingSchoolCount: number;
  dataCompletenessPercent: number;
  updatedAt: string | null;
  sourceLabel: string | null;
  sourceUrl: string | null;
}

export interface MajorTuitionChartItem {
  majorId: string;
  name: string;
  minVnd: number;
  maxVnd: number;
  programCount: number;
  status: DataVerificationStatus;
}

export interface MajorDurationChartItem {
  majorId: string;
  name: string;
  minYears: number;
  maxYears: number;
}

export interface MajorSalaryChartItem {
  majorId: string;
  name: string;
  entryMinVnd: number | null;
  entryMaxVnd: number | null;
  expMinVnd: number | null;
  expMaxVnd: number | null;
  surveyYear: number | null;
  surveyRegion: string | null;
}

export interface MajorComparisonHighlight {
  key: string;
  title: string;
  headline: string;
  detail: string;
  tone: "emerald" | "sky" | "amber" | "slate";
  status: DataVerificationStatus;
}

export interface MajorComparisonReport {
  engineVersion: string;
  generatedAt: string;
  requestedIds: string[];
  missingIds: string[];
  majors: MajorComparisonColumn[];
  groups: readonly MajorComparisonGroupConfig[];
  rows: MajorComparisonRow[];
  highlights: MajorComparisonHighlight[];
  charts: {
    tuitionRanges: MajorTuitionChartItem[];
    tuitionNote: string;
    durations: MajorDurationChartItem[];
    salaries: MajorSalaryChartItem[];
    salaryComparable: boolean;
    salaryNote: string;
  };
  missingDataSummary: Array<{
    majorId: string;
    majorName: string;
    missingLabels: string[];
  }>;
}

export interface MajorComparisonAiInsight {
  overview: string;
  keyDifferences: string[];
  majorBreakdowns: Array<{
    majorId: string;
    majorName: string;
    strengths: string[];
    limitations: string[];
    bestFitProfile: string;
  }>;
  learningAndAptitudeDiff: string;
  careerAndFinanceDiff: string;
  missingDataToVerify: string[];
  factorsToConsider: string[];
  conclusion: string;
  generatedBy: "ai" | "deterministic-fallback";
  disclaimer: string;
}
