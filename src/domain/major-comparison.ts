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
// 1. CẤU HÌNH 11 NHÓM TIÊU CHÍ NGÀNH HỌC (SẮP THEO THỨ TỰ ƯU TIÊN MỤC 10)
// ============================================================================

export type MajorComparisonGroupId =
  | "overview"
  | "learning_content"
  | "career_opportunities"
  | "salary_income"
  | "aptitude_fit"
  | "tuition_duration"
  | "market_demand"
  | "admission_info"
  | "study_challenges"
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
 * Thứ tự ưu tiên hiển thị mặc định theo Mục 10 của đặc tả:
 * 1. Tổng quan -> 2. Nội dung học tập -> 3. Cơ hội việc làm -> 4. Mức lương tham khảo ->
 * 5. Tố chất phù hợp -> 6. Học phí & Thời gian -> 7. Nhu cầu & Triển vọng ->
 * 8. Thông tin xét tuyển -> 9. Yêu cầu & Khó khăn -> 10. Ưu điểm & Hạn chế -> 11. Các trường đào tạo.
 */
export const MAJOR_COMPARISON_GROUPS: readonly MajorComparisonGroupConfig[] = [
  {
    id: "overview",
    step: "01",
    title: "Tổng quan ngành học",
    shortTitle: "Tổng quan",
    description: "Tên tiếng Việt, tên tiếng Anh, mã ngành 7 chữ số Bộ GD&ĐT, nhóm ngành và mục tiêu đào tạo.",
    defaultPriority: 1,
    defaultExpanded: true,
  },
  {
    id: "learning_content",
    step: "02",
    title: "Nội dung học tập",
    shortTitle: "Nội dung học",
    description: "Kiến thức nền tảng – chuyên môn, môn học tiêu biểu, kỹ năng đào tạo và đặc điểm lý thuyết/thực hành.",
    defaultPriority: 2,
    defaultExpanded: true,
  },
  {
    id: "career_opportunities",
    step: "03",
    title: "Cơ hội việc làm sau tốt nghiệp",
    shortTitle: "Việc làm",
    description: "Các vị trí công việc phổ biến, lĩnh vực, môi trường làm việc và khả năng phát triển mở rộng.",
    defaultPriority: 3,
    defaultExpanded: true,
  },
  {
    id: "salary_income",
    step: "04",
    title: "Mức lương & Thu nhập tham khảo",
    shortTitle: "Mức lương",
    description: "Khung thu nhập tham khảo theo kinh nghiệm, khu vực và nguồn khảo sát — không cam kết thu nhập.",
    defaultPriority: 4,
    defaultExpanded: true,
  },
  {
    id: "aptitude_fit",
    step: "05",
    title: "Tố chất & Năng lực phù hợp",
    shortTitle: "Tố chất phù hợp",
    description: "Tư duy, kỹ năng nền tảng và đặc điểm sở thích phù hợp; không gắn định kiến cá nhân.",
    defaultPriority: 5,
    defaultExpanded: true,
  },
  {
    id: "tuition_duration",
    step: "06",
    title: "Học phí & Thời gian đào tạo",
    shortTitle: "Học phí & Thời gian",
    description: "Khoảng học phí tham khảo từ các trường đào tạo thực tế (VNĐ/năm), thời gian học và tổng học phí dự kiến.",
    defaultPriority: 6,
    defaultExpanded: true,
  },
  {
    id: "market_demand",
    step: "07",
    title: "Nhu cầu nhân lực & Triển vọng nghề nghiệp",
    shortTitle: "Nhu cầu & Triển vọng",
    description: "Nhu cầu tuyển dụng, xu hướng phát triển và chuyển dịch thị trường lao động có căn cứ.",
    defaultPriority: 7,
    defaultExpanded: false,
  },
  {
    id: "admission_info",
    step: "08",
    title: "Thông tin xét tuyển tham khảo",
    shortTitle: "Xét tuyển",
    description: "Tổ hợp xét tuyển phổ biến, yêu cầu năng khiếu/đặc thù (có thể thay đổi tuỳ trường và từng năm).",
    defaultPriority: 8,
    defaultExpanded: false,
  },
  {
    id: "study_challenges",
    step: "09",
    title: "Yêu cầu & Khó khăn khi học",
    shortTitle: "Khó khăn khi học",
    description: "Kiến thức nền, yêu cầu tự học – thực hành và thách thức thường gặp (không chấm điểm độ khó chủ quan).",
    defaultPriority: 9,
    defaultExpanded: false,
  },
  {
    id: "pros_cons",
    step: "10",
    title: "Ưu điểm & Hạn chế của ngành",
    shortTitle: "Ưu & Hạn chế",
    description: "Lợi thế nổi bật, hạn chế cần lưu ý và các yếu tố học sinh nên cân nhắc trước khi chọn.",
    defaultPriority: 10,
    defaultExpanded: false,
  },
  {
    id: "training_schools",
    step: "11",
    title: "Các trường đại học đào tạo ngành này",
    shortTitle: "Trường đào tạo",
    description: "Danh sách trường có mở đào tạo ngành (chỉ giới thiệu thông tin trung lập, không xếp hạng trường).",
    defaultPriority: 11,
    defaultExpanded: false,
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
  // --- 01. TỔNG QUAN NGÀNH ---
  {
    code: "major_identity",
    label: "Tên ngành, Tên tiếng Anh & Mã ngành",
    groupId: "overview",
    dataType: "text",
    unit: null,
    displayOrder: 101,
    priority: "high",
    comparisonMode: "neutral",
    tooltip: "Tên chính thức tiếng Việt, tên tiếng Anh tương đương (nếu có) và mã ngành 7 chữ số theo Danh mục Bộ GD&ĐT.",
  },
  {
    code: "major_group",
    label: "Nhóm ngành đào tạo",
    groupId: "overview",
    dataType: "text",
    unit: null,
    displayOrder: 102,
    priority: "high",
    comparisonMode: "neutral",
    tooltip: "Lĩnh vực đào tạo chung giúp phân biệt các ngành gần tên nhau nhưng khác nhóm chuyên môn.",
  },
  {
    code: "major_intro_objective",
    label: "Giới thiệu & Mục tiêu đào tạo",
    groupId: "overview",
    dataType: "text",
    unit: null,
    displayOrder: 103,
    priority: "high",
    comparisonMode: "qualitative",
    tooltip: "Bản chất ngành học và mục tiêu năng lực đầu ra dành cho học sinh THPT dễ hình dung.",
  },

  // --- 02. NỘI DUNG HỌC TẬP ---
  {
    code: "learning_foundation_core",
    label: "Kiến thức nền tảng & Chuyên môn",
    groupId: "learning_content",
    dataType: "text",
    unit: null,
    displayOrder: 201,
    priority: "high",
    comparisonMode: "qualitative",
    tooltip: "Khối kiến thức trọng tâm học sinh sẽ học ở bậc đại học, trình bày ngắn gọn, không liệt kê toàn bộ giáo trình.",
  },
  {
    code: "learning_subjects_skills",
    label: "Môn học tiêu biểu & Kỹ năng được đào tạo",
    groupId: "learning_content",
    dataType: "list",
    unit: null,
    displayOrder: 202,
    priority: "high",
    comparisonMode: "qualitative",
    tooltip: "Một số học phần tiêu biểu và kỹ năng cốt lõi người học được rèn luyện trong quá trình học.",
  },
  {
    code: "learning_theory_practice",
    label: "Đặc điểm lý thuyết – thực hành",
    groupId: "learning_content",
    dataType: "text",
    unit: null,
    displayOrder: 203,
    priority: "medium",
    comparisonMode: "qualitative",
    tooltip: "Tỷ trọng đặc trưng giữa học lý thuyết, thực hành phòng lab/đồ án và thực tập doanh nghiệp.",
  },

  // --- 03. CƠ HỘI VIỆC LÀM ---
  {
    code: "career_positions",
    label: "Các vị trí công việc phổ biến",
    groupId: "career_opportunities",
    dataType: "list",
    unit: null,
    displayOrder: 301,
    priority: "high",
    comparisonMode: "qualitative",
    tooltip: "Các vị trí nghề nghiệp phổ biến sau tốt nghiệp. Một ngành học có thể mở ra nhiều hướng nghề khác nhau.",
  },
  {
    code: "career_environment_employers",
    label: "Lĩnh vực, Môi trường & Loại hình tuyển dụng",
    groupId: "career_opportunities",
    dataType: "text",
    unit: null,
    displayOrder: 302,
    priority: "high",
    comparisonMode: "qualitative",
    tooltip: "Môi trường làm việc đặc trưng, nhóm doanh nghiệp/tổ chức tuyển dụng và khả năng phát triển liên ngành.",
  },

  // --- 04. MỨC LƯƠNG & THU NHẬP THAM KHẢO ---
  {
    code: "salary_entry_level",
    label: "Mức lương tham khảo mới tốt nghiệp",
    groupId: "salary_income",
    dataType: "currency_range",
    unit: "VNĐ/tháng",
    displayOrder: 401,
    priority: "high",
    comparisonMode: "range_reference",
    tooltip: "Khoảng thu nhập tham khảo của sinh viên mới ra trường theo báo cáo thị trường lao động (kèm khu vực & năm khảo sát). Không cam kết mức thu nhập.",
  },
  {
    code: "salary_experienced",
    label: "Mức lương tham khảo khi có kinh nghiệm",
    groupId: "salary_income",
    dataType: "currency_range",
    unit: "VNĐ/tháng",
    displayOrder: 402,
    priority: "high",
    comparisonMode: "range_reference",
    tooltip: "Khoảng thu nhập tham khảo ở cấp độ có kinh nghiệm (3–5 năm+). Lương cao hơn không mặc định là ngành phù hợp nhất với mọi học sinh.",
  },
  {
    code: "salary_factors_survey",
    label: "Yếu tố ảnh hưởng thu nhập & Phạm vi khảo sát",
    groupId: "salary_income",
    dataType: "text",
    unit: null,
    displayOrder: 403,
    priority: "medium",
    comparisonMode: "neutral",
    tooltip: "Năng lực thực tế, ngoại ngữ, quy mô doanh nghiệp, vị trí địa lý và thời điểm khảo sát thị trường.",
  },

  // --- 05. TỐ CHẤT & NĂNG LỰC PHÙ HỢP ---
  {
    code: "aptitude_traits",
    label: "Tố chất & Năng lực nổi bật liên quan",
    groupId: "aptitude_fit",
    dataType: "list",
    unit: null,
    displayOrder: 501,
    priority: "high",
    comparisonMode: "preference",
    tooltip: "Các năng lực hỗ trợ học tốt ngành (logic, toán, ngoại ngữ, giao tiếp, sáng tạo, phân tích, công nghệ, làm việc nhóm, kiên nhẫn). Không áp đặt định kiến giới tính hay hoàn cảnh.",
  },
  {
    code: "aptitude_riasec_interests",
    label: "Nhóm sở thích & Phong cách phù hợp",
    groupId: "aptitude_fit",
    dataType: "list",
    unit: null,
    displayOrder: 502,
    priority: "high",
    comparisonMode: "preference",
    tooltip: "Nhóm xu hướng sở thích Holland RIASEC tương ứng để tham khảo thêm (không bắt buộc làm bài trắc nghiệm).",
  },

  // --- 06. HỌC PHÍ & THỜI GIAN ĐÀO TẠO ---
  {
    code: "tuition_annual_reference",
    label: "Khoảng học phí tham khảo / năm",
    groupId: "tuition_duration",
    dataType: "currency_range",
    unit: "VNĐ/năm",
    displayOrder: 601,
    priority: "high",
    comparisonMode: "range_reference",
    tooltip: "Tổng hợp từ khoảng học phí thực tế các chương trình đang đào tạo ngành này trên hệ thống (VNĐ/năm). Không phải một mức cố định chung của toàn ngành; học phí thấp hơn không đồng nghĩa ngành tốt hơn.",
  },
  {
    code: "training_duration_years",
    label: "Thời gian đào tạo phổ biến",
    groupId: "tuition_duration",
    dataType: "number_range",
    unit: "năm",
    displayOrder: 602,
    priority: "high",
    comparisonMode: "neutral",
    tooltip: "Thời gian đào tạo chuẩn bậc đại học (năm). Thời gian đào tạo ngắn hơn không đồng nghĩa ngành tốt hơn.",
  },
  {
    code: "tuition_total_course_estimate",
    label: "Tổng học phí dự kiến toàn khoá",
    groupId: "tuition_duration",
    dataType: "currency_range",
    unit: "VNĐ/khoá",
    displayOrder: 603,
    priority: "medium",
    comparisonMode: "range_reference",
    tooltip: "Ước tính bằng Khoảng học phí/năm × Thời gian đào tạo phổ biến (chưa bao gồm lộ trình tăng học phí hằng năm hay chi phí sinh hoạt).",
  },
  {
    code: "tuition_cost_factors",
    label: "Yếu tố ảnh hưởng đến chi phí học tập",
    groupId: "tuition_duration",
    dataType: "text",
    unit: null,
    displayOrder: 604,
    priority: "low",
    comparisonMode: "qualitative",
    tooltip: "Loại hình trường (công lập/tư thục/quốc tế), hệ đào tạo (chuẩn/CLC/tiên tiến), thiết bị thực hành hoặc chứng chỉ nghề đi kèm.",
  },

  // --- 07. NHU CẦU NHÂN LỰC & TRIỂN VỌNG ---
  {
    code: "market_demand_trends",
    label: "Nhu cầu tuyển dụng & Xu hướng phát triển",
    groupId: "market_demand",
    dataType: "text",
    unit: null,
    displayOrder: 701,
    priority: "high",
    comparisonMode: "qualitative",
    tooltip: "Ghi nhận nhu cầu tuyển dụng và xu hướng thị trường có nguồn đối chiếu; không tự chế % tăng trưởng.",
  },
  {
    code: "career_advancement_outlook",
    label: "Cơ hội thăng tiến & Biến động thị trường lao động",
    groupId: "market_demand",
    dataType: "text",
    unit: null,
    displayOrder: 702,
    priority: "medium",
    comparisonMode: "qualitative",
    tooltip: "Lộ trình phát triển dài hạn và các yếu tố công nghệ/thị trường tác động đến ngành.",
  },

  // --- 08. THÔNG TIN XÉT TUYỂN ---
  {
    code: "admission_common_combos",
    label: "Các tổ hợp xét tuyển phổ biến",
    groupId: "admission_info",
    dataType: "list",
    unit: null,
    displayOrder: 801,
    priority: "high",
    comparisonMode: "neutral",
    tooltip: "Tổng hợp tổ hợp xét tuyển phổ biến từ các trường đào tạo ngành này. Tổ hợp và điều kiện xét tuyển có thể thay đổi tuỳ trường và từng năm.",
  },
  {
    code: "admission_special_requirements",
    label: "Yêu cầu đặc thù, Năng khiếu & Lưu ý tuyển sinh",
    groupId: "admission_info",
    dataType: "text",
    unit: null,
    displayOrder: 802,
    priority: "medium",
    comparisonMode: "neutral",
    tooltip: "Điều kiện thi năng khiếu, môn chính nhân hệ số, ngưỡng đảm bảo chất lượng (Y Dược, Sư phạm) hoặc tiêu chuẩn ngoại ngữ (nếu có).",
  },

  // --- 09. YÊU CẦU & KHÓ KHĂN KHI HỌC ---
  {
    code: "study_prerequisites_challenges",
    label: "Kiến thức cần thiết & Môn học dễ gây thử thách",
    groupId: "study_challenges",
    dataType: "text",
    unit: null,
    displayOrder: 901,
    priority: "high",
    comparisonMode: "qualitative",
    tooltip: "Các môn nền tảng học sinh THPT nên chuẩn bị và những thử thách phổ biến (không chấm điểm độ khó hay khẳng định ngành khó nhất/dễ nhất).",
  },
  {
    code: "study_self_learning_practice",
    label: "Yêu cầu tự học, Thực hành & Thách thức phổ biến",
    groupId: "study_challenges",
    dataType: "text",
    unit: null,
    displayOrder: 902,
    priority: "medium",
    comparisonMode: "qualitative",
    tooltip: "Khối lượng tự học, đồ án/thực tập và kỹ năng thích nghi cần có trong quá trình học đại học.",
  },

  // --- 10. ƯU ĐIỂM & HẠN CHẾ ---
  {
    code: "major_advantages",
    label: "Lợi thế nổi bật & Cơ hội phát triển",
    groupId: "pros_cons",
    dataType: "list",
    unit: null,
    displayOrder: 1001,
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
    displayOrder: 1002,
    priority: "high",
    comparisonMode: "qualitative",
    tooltip: "Những điểm học sinh và phụ huynh cần cân nhắc kỹ trước khi quyết định lựa chọn ngành.",
  },

  // --- 11. CÁC TRƯỜNG ĐÀO TẠO ---
  {
    code: "training_schools_count_regions",
    label: "Số lượng & Phân bố trường đào tạo trên hệ thống",
    groupId: "training_schools",
    dataType: "text",
    unit: "trường",
    displayOrder: 1101,
    priority: "medium",
    comparisonMode: "neutral",
    tooltip: "Số lượng cơ sở giáo dục đại học đang đào tạo ngành này trên Trovio (chỉ giới thiệu thông tin, không xếp hạng trường).",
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
