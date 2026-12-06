/**
 * DOMAIN LAYER — Smart University Comparison System
 *
 * Định nghĩa thuần TypeScript (không phụ thuộc framework/DB/UI) cho:
 * - 8 trạng thái kiểm chứng dữ liệu (DataVerificationStatus)
 * - Phân loại loại hình cơ sở đào tạo (Đại học, Học viện, Phân hiệu, Cơ sở đào tạo)
 * - Cấu hình 10 nhóm tiêu chí so sánh cấp trường (mở rộng bằng cấu hình, không sửa logic lõi)
 * - Kiểu dữ liệu báo cáo so sánh xác định (Deterministic Comparison Report) và AI Insight.
 */

import type { Region, School, SchoolType } from "./types";

// ============================================================================
// 1. TRẠNG THÁI DỮ LIỆU & PHÂN LOẠI ĐƠN VỊ (MỤC 5 & 6)
// ============================================================================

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
    description: "Số liệu tham khảo ước tính theo mặt bằng khu vực và có công khai giả định tính toán.",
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
    description: "Hệ thống chưa có đủ dữ liệu xác thực; không đánh giá thấp hơn các trường khác.",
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

// ============================================================================
// 2. CẤU HÌNH 10 NHÓM TIÊU CHÍ (MỤC 4, 8 & 14 — THỨ TỰ ƯU TIÊN NHU CẦU)
// ============================================================================

export type ComparisonGroupId =
  | "tuition_costs"
  | "location_transport"
  | "admission"
  | "overview"
  | "quality_prestige"
  | "employment"
  | "scholarships"
  | "facilities"
  | "dormitory_life"
  | "student_environment";

export interface ComparisonGroupConfig {
  id: ComparisonGroupId;
  step: string;
  title: string;
  shortTitle: string;
  description: string;
  defaultPriority: number;
  defaultExpanded: boolean;
}

/**
 * Thứ tự ưu tiên mặc định theo Mục 14 (Nghiên cứu nhu cầu học sinh & phụ huynh):
 * Học phí & chi phí -> Vị trí -> Tuyển sinh -> Tổng quan -> Chất lượng -> Việc làm -> Học bổng -> CSVC -> KTX -> Môi trường.
 */
export const COMPARISON_GROUPS: readonly ComparisonGroupConfig[] = [
  {
    id: "tuition_costs",
    step: "01",
    title: "Học phí & Chi phí học tập – sinh hoạt",
    shortTitle: "Học phí & Chi phí",
    description: "Học phí chính thức theo khoảng VNĐ/năm, chính sách điều chỉnh và khung ước tính chi phí sinh hoạt minh bạch.",
    defaultPriority: 1,
    defaultExpanded: true,
  },
  {
    id: "location_transport",
    step: "02",
    title: "Vị trí địa lý & Giao thông",
    shortTitle: "Vị trí & Giao thông",
    description: "Tỉnh/thành phố, trụ sở chính, danh sách cơ sở đào tạo, bản đồ và tiện ích kết nối.",
    defaultPriority: 2,
    defaultExpanded: true,
  },
  {
    id: "admission",
    step: "03",
    title: "Thông tin tuyển sinh cấp trường",
    shortTitle: "Tuyển sinh",
    description: "Năm tuyển sinh, tổng chỉ tiêu, phương thức xét tuyển và khoảng điểm chuẩn toàn trường cùng năm – cùng thang điểm.",
    defaultPriority: 3,
    defaultExpanded: true,
  },
  {
    id: "overview",
    step: "04",
    title: "Thông tin tổng quan cấp trường",
    shortTitle: "Tổng quan",
    description: "Định danh, mã trường, loại hình quản trị, phân biệt trường/phân hiệu/cơ sở, năm thành lập và quy mô.",
    defaultPriority: 4,
    defaultExpanded: true,
  },
  {
    id: "quality_prestige",
    step: "05",
    title: "Uy tín & Chất lượng đào tạo",
    shortTitle: "Uy tín & Chất lượng",
    description: "Kiểm định chất lượng cấp trường, xếp hạng cùng hệ thống, đội ngũ giảng viên và hợp tác quốc tế.",
    defaultPriority: 5,
    defaultExpanded: false,
  },
  {
    id: "employment",
    step: "06",
    title: "Cơ hội việc làm cấp trường",
    shortTitle: "Việc làm",
    description: "Tỷ lệ việc làm sau tốt nghiệp (cùng phạm vi khảo sát), mạng lưới doanh nghiệp đối tác và hỗ trợ thực tập.",
    defaultPriority: 6,
    defaultExpanded: false,
  },
  {
    id: "scholarships",
    step: "07",
    title: "Học bổng & Hỗ trợ tài chính",
    shortTitle: "Học bổng",
    description: "Học bổng đầu vào, khuyến khích học tập, chính sách miễn giảm học phí và hỗ trợ sinh viên khó khăn.",
    defaultPriority: 7,
    defaultExpanded: false,
  },
  {
    id: "facilities",
    step: "08",
    title: "Cơ sở vật chất",
    shortTitle: "Cơ sở vật chất",
    description: "Khuôn viên, giảng đường, thư viện, phòng thí nghiệm, khu thể thao và hạ tầng học tập trực tuyến.",
    defaultPriority: 8,
    defaultExpanded: false,
  },
  {
    id: "dormitory_life",
    step: "09",
    title: "Ký túc xá & Đời sống sinh viên",
    shortTitle: "Ký túc xá & Đời sống",
    description: "Tình trạng ký túc xá, chi phí KTX/tháng, sức chứa, dịch vụ y tế, an ninh và hỗ trợ sinh viên.",
    defaultPriority: 9,
    defaultExpanded: false,
  },
  {
    id: "student_environment",
    step: "10",
    title: "Môi trường & Hoạt động sinh viên",
    shortTitle: "Môi trường SV",
    description: "Câu lạc bộ, ngoại khoá, tình nguyện, cuộc thi học thuật, khởi nghiệp và giao lưu quốc tế.",
    defaultPriority: 10,
    defaultExpanded: false,
  },
] as const;

export type CriterionDataType =
  | "currency_range"
  | "currency"
  | "score_range"
  | "percent"
  | "number"
  | "year"
  | "boolean"
  | "list"
  | "text"
  | "url";

export type CriterionComparisonMode =
  | "lower_better"
  | "higher_better"
  | "range_lower_better"
  | "boolean_preferred"
  | "list_coverage"
  | "qualitative"
  | "preference"
  | "neutral";

export interface ComparisonCriterionConfig {
  code: string;
  label: string;
  groupId: ComparisonGroupId;
  dataType: CriterionDataType;
  unit: string | null;
  displayOrder: number;
  priority: "high" | "medium" | "low";
  comparisonMode: CriterionComparisonMode;
  tooltip: string;
  advantageCondition: string;
  disadvantageCondition: string;
  equivalenceCondition: string;
  missingDataRule: string;
  compatibilityRule: string;
}

/**
 * Bảng cấu hình tiêu chí độc lập — cho phép bổ sung tiêu chí mới bằng cấu hình
 * mà không cần viết lại lõi Comparison Engine.
 */
export const COMPARISON_CRITERIA_REGISTRY: readonly ComparisonCriterionConfig[] = [
  // --- 01. HỌC PHÍ & CHI PHÍ ---
  {
    code: "tuition_annual_range",
    label: "Khoảng học phí chính thức / năm",
    groupId: "tuition_costs",
    dataType: "currency_range",
    unit: "VNĐ/năm",
    displayOrder: 101,
    priority: "high",
    comparisonMode: "range_lower_better",
    tooltip: "Khoảng học phí thấp nhất – cao nhất toàn trường quy đổi về VNĐ/năm. Không tự lấy trung bình làm học phí thực tế.",
    advantageCondition: "Chỉ có lợi thế tài chính khi mức trần (max) thấp hơn hoàn toàn mức sàn (min) của trường còn lại.",
    disadvantageCondition: "Chỉ bất lợi khi mức sàn (min) cao hơn hoàn toàn mức trần (max) của trường thấp nhất.",
    equivalenceCondition: "Hai khoảng học phí chồng lấn nhau được xem là không thể khẳng định một trường luôn rẻ hơn.",
    missingDataRule: "Trường chưa công bố học phí hiển thị 'Chưa công bố', không quy về 0 VNĐ.",
    compatibilityRule: "Cùng đơn vị VNĐ/năm và cùng kỳ tính phí theo năm học.",
  },
  {
    code: "tuition_increase_policy",
    label: "Chính sách điều chỉnh học phí",
    groupId: "tuition_costs",
    dataType: "text",
    unit: null,
    displayOrder: 102,
    priority: "medium",
    comparisonMode: "qualitative",
    tooltip: "Lộ trình tăng học phí theo Nghị định 81/2021/NĐ-CP, 97/2023/NĐ-CP hoặc cam kết cố định học phí của trường.",
    advantageCondition: "Không gán lợi thế tự động; hiển thị để đối chiếu định tính.",
    disadvantageCondition: "Không áp dụng.",
    equivalenceCondition: "So sánh định tính theo văn bản công bố.",
    missingDataRule: "Hiển thị 'Chưa có dữ liệu' nếu trường chưa công bố lộ trình tăng.",
    compatibilityRule: "Đối chiếu theo văn bản công bố gần nhất.",
  },
  {
    code: "mandatory_other_fees",
    label: "Các khoản phí bắt buộc khác",
    groupId: "tuition_costs",
    dataType: "text",
    unit: "VNĐ",
    displayOrder: 103,
    priority: "medium",
    comparisonMode: "qualitative",
    tooltip: "Phí nhập học, bảo hiểm y tế sinh viên, lệ phí giáo dục quốc phòng/thể chất hoặc đồng phục (nếu có).",
    advantageCondition: "So sánh định tính.",
    disadvantageCondition: "Không áp dụng.",
    equivalenceCondition: "Tương đương khi phạm vi khoản phí giống nhau.",
    missingDataRule: "Hiển thị 'Chưa có dữ liệu' nếu chưa xác minh danh mục phí.",
    compatibilityRule: "Không tự cộng gộp vào học phí chính thức nếu khác danh mục.",
  },
  {
    code: "living_cost_monthly",
    label: "Chi phí sinh hoạt trung bình / tháng",
    groupId: "tuition_costs",
    dataType: "currency_range",
    unit: "VNĐ/tháng",
    displayOrder: 104,
    priority: "high",
    comparisonMode: "range_lower_better",
    tooltip: "Ước tính chi phí ăn uống, sinh hoạt cơ bản hằng tháng (CHƯA bao gồm tiền thuê trọ/KTX để tránh tính trùng).",
    advantageCondition: "Mức ước tính khu vực thấp hơn hoàn toàn (không chồng lấn).",
    disadvantageCondition: "Mức ước tính khu vực cao hơn hoàn toàn.",
    equivalenceCondition: "Cùng khung mặt bằng khu vực hoặc chồng lấn.",
    missingDataRule: "Hiển thị 'Chưa có dữ liệu' nếu không xác định tỉnh/thành phố.",
    compatibilityRule: "Cùng đơn vị VNĐ/tháng, tách riêng với tiền nhà ở và đi lại.",
  },
  {
    code: "housing_rent_monthly",
    label: "Chi phí thuê trọ tham khảo / tháng",
    groupId: "tuition_costs",
    dataType: "currency_range",
    unit: "VNĐ/tháng",
    displayOrder: 105,
    priority: "medium",
    comparisonMode: "range_lower_better",
    tooltip: "Khung giá phòng trọ sinh viên phổ biến quanh khu vực trường (ước tính tham khảo theo địa bàn).",
    advantageCondition: "Khoảng giá thuê trọ thấp hơn hoàn toàn (không chồng lấn).",
    disadvantageCondition: "Khoảng giá thuê trọ cao hơn hoàn toàn.",
    equivalenceCondition: "Khoảng giá chồng lấn.",
    missingDataRule: "Hiển thị 'Chưa có dữ liệu' nếu thiếu địa bàn.",
    compatibilityRule: "Cùng đơn vị VNĐ/tháng, chưa tính KTX để tránh tính trùng.",
  },
  {
    code: "commute_cost_monthly",
    label: "Chi phí đi lại tham khảo / tháng",
    groupId: "tuition_costs",
    dataType: "currency_range",
    unit: "VNĐ/tháng",
    displayOrder: 106,
    priority: "low",
    comparisonMode: "range_lower_better",
    tooltip: "Ước tính vé tháng xe buýt sinh viên / xăng xe di chuyển nội đô tại địa phương đặt cơ sở.",
    advantageCondition: "Mức chi phí thấp hơn hoàn toàn.",
    disadvantageCondition: "Mức chi phí cao hơn hoàn toàn.",
    equivalenceCondition: "Chồng lấn hoặc cùng mặt bằng.",
    missingDataRule: "Hiển thị 'Chưa có dữ liệu' nếu thiếu địa bàn.",
    compatibilityRule: "Cùng đơn vị VNĐ/tháng.",
  },
  {
    code: "total_estimated_annual_cost",
    label: "Tổng chi phí học tập & sinh hoạt dự kiến / năm",
    groupId: "tuition_costs",
    dataType: "currency_range",
    unit: "VNĐ/năm",
    displayOrder: 107,
    priority: "high",
    comparisonMode: "range_lower_better",
    tooltip: "Công thức minh bạch: Học phí chính thức (1 năm) + 10 tháng × (Sinh hoạt cơ bản + Thuê trọ tham khảo + Đi lại). Không tính trùng tiền trọ và KTX.",
    advantageCondition: "Chỉ ghi nhận lợi thế tài chính tổng thể khi mức trần (max) thấp hơn hoàn toàn mức sàn (min) của trường khác.",
    disadvantageCondition: "Chỉ bất lợi khi mức sàn cao hơn hoàn toàn mức trần của trường thấp nhất.",
    equivalenceCondition: "Các khoảng tổng chi phí chồng lấn nhau.",
    missingDataRule: "Không tính tổng chi phí nếu thiếu dữ liệu học phí chính thức (không thay học phí bằng 0).",
    compatibilityRule: "Cùng giả định 10 tháng học/năm, cùng đơn vị VNĐ/năm, tách bạch số liệu chính thức và ước tính.",
  },

  // --- 02. VỊ TRÍ ĐỊA LÝ & GIAO THÔNG ---
  {
    code: "location_city_region",
    label: "Tỉnh / Thành phố & Khu vực",
    groupId: "location_transport",
    dataType: "text",
    unit: null,
    displayOrder: 201,
    priority: "high",
    comparisonMode: "preference",
    tooltip: "Địa bàn hành chính và vùng miền đặt trụ sở đào tạo chính của trường.",
    advantageCondition: "Phụ thuộc nhu cầu và vị trí địa lý của từng học sinh (không gán lợi thế cứng).",
    disadvantageCondition: "Không áp dụng.",
    equivalenceCondition: "Cùng tỉnh/thành phố.",
    missingDataRule: "Hiển thị 'Chưa có dữ liệu' nếu thiếu thành phố.",
    compatibilityRule: "Chuẩn hóa tên tỉnh/thành phố Việt Nam.",
  },
  {
    code: "main_headquarters_address",
    label: "Địa chỉ trụ sở chính",
    groupId: "location_transport",
    dataType: "text",
    unit: null,
    displayOrder: 202,
    priority: "medium",
    comparisonMode: "neutral",
    tooltip: "Địa chỉ trụ sở hành chính/đào tạo chính thức của trường.",
    advantageCondition: "Tiêu chí trung lập.",
    disadvantageCondition: "Không áp dụng.",
    equivalenceCondition: "Hiển thị nguyên trạng.",
    missingDataRule: "Hiển thị 'Chưa có dữ liệu' nếu chưa xác minh số nhà/đường.",
    compatibilityRule: "Đối chiếu theo cổng thông tin của trường.",
  },
  {
    code: "campus_locations",
    label: "Danh sách cơ sở đào tạo & Bản đồ",
    groupId: "location_transport",
    dataType: "list",
    unit: "cơ sở",
    displayOrder: 203,
    priority: "medium",
    comparisonMode: "neutral",
    tooltip: "Các cơ sở học tập và liên kết tra cứu vị trí trực tiếp trên bản đồ.",
    advantageCondition: "Tiêu chí trung lập (nhiều cơ sở không mặc định tốt hơn).",
    disadvantageCondition: "Không áp dụng.",
    equivalenceCondition: "Hiển thị danh sách cơ sở.",
    missingDataRule: "Hiển thị theo tỉnh/thành phố trụ sở kèm liên kết bản đồ tìm kiếm chính xác.",
    compatibilityRule: "Phân biệt rõ trường chính, phân hiệu và cơ sở trực thuộc.",
  },
  {
    code: "public_transport_and_amenities",
    label: "Giao thông công cộng & Tiện ích xung quanh",
    groupId: "location_transport",
    dataType: "text",
    unit: null,
    displayOrder: 204,
    priority: "low",
    comparisonMode: "qualitative",
    tooltip: "Kết nối xe buýt/metro, khu nhà trọ, y tế, siêu thị quanh khuôn viên trường.",
    advantageCondition: "So sánh định tính theo nhu cầu di chuyển.",
    disadvantageCondition: "Không áp dụng.",
    equivalenceCondition: "So sánh định tính.",
    missingDataRule: "Hiển thị 'Chưa có dữ liệu' khi chưa khảo sát thực địa.",
    compatibilityRule: "Chỉ hiển thị khi có ghi nhận rõ ràng.",
  },

  // --- 03. THÔNG TIN TUYỂN SINH CẤP TRƯỜNG ---
  {
    code: "admission_latest_year",
    label: "Năm dữ liệu tuyển sinh gần nhất",
    groupId: "admission",
    dataType: "year",
    unit: "năm",
    displayOrder: 301,
    priority: "high",
    comparisonMode: "neutral",
    tooltip: "Mốc năm tuyển sinh gần nhất có số liệu chính thức trong hệ thống để đảm bảo so sánh cùng năm.",
    advantageCondition: "Tiêu chí trung lập kiểm soát tính tương thích năm.",
    disadvantageCondition: "Không áp dụng.",
    equivalenceCondition: "Cùng năm tuyển sinh cho phép so sánh trực tiếp khoảng điểm chuẩn.",
    missingDataRule: "Hiển thị 'Chưa có dữ liệu' nếu chưa có năm công bố.",
    compatibilityRule: "Bắt buộc cùng năm khi đối chiếu khoảng điểm chuẩn.",
  },
  {
    code: "admission_total_quota",
    label: "Tổng chỉ tiêu tuyển sinh cấp trường",
    groupId: "admission",
    dataType: "number",
    unit: "chỉ tiêu",
    displayOrder: 302,
    priority: "high",
    comparisonMode: "neutral",
    tooltip: "Tổng chỉ tiêu tuyển sinh ghi nhận ở cấp trường (chỉ tiêu lớn hơn không đồng nghĩa trường tốt hơn hoặc dễ trúng tuyển hơn).",
    advantageCondition: "Tiêu chí trung lập.",
    disadvantageCondition: "Không áp dụng.",
    equivalenceCondition: "Cùng năm công bố.",
    missingDataRule: "Không chuyển thiếu dữ liệu thành 0; hiển thị 'Chưa công bố'.",
    compatibilityRule: "Chỉ đối chiếu khi cùng năm tuyển sinh.",
  },
  {
    code: "admission_methods_list",
    label: "Các phương thức xét tuyển",
    groupId: "admission",
    dataType: "list",
    unit: "phương thức",
    displayOrder: 303,
    priority: "high",
    comparisonMode: "neutral",
    tooltip: "Các phương thức trường áp dụng (thi THPT, học bạ, ĐGNL, ĐGTD, xét tuyển thẳng...). Nhiều phương thức hơn không đồng nghĩa chất lượng tốt hơn.",
    advantageCondition: "Tiêu chí trung lập — chỉ mang ý nghĩa tham khảo độ linh hoạt đầu vào.",
    disadvantageCondition: "Không áp dụng.",
    equivalenceCondition: "Liệt kê theo đề án tuyển sinh.",
    missingDataRule: "Hiển thị 'Chưa công bố' nếu chưa có danh sách phương thức.",
    compatibilityRule: "Không trộn lẫn điểm chuẩn giữa các phương thức khác thang.",
  },
  {
    code: "admission_thpt_cutoff_range",
    label: "Khoảng điểm chuẩn THPT toàn trường (thang 30)",
    groupId: "admission",
    dataType: "score_range",
    unit: "điểm (thang 30)",
    displayOrder: 304,
    priority: "high",
    comparisonMode: "neutral",
    tooltip: "Biên độ điểm chuẩn thấp nhất – cao nhất toàn trường phương thức thi THPT (thang 30). KHÔNG dùng khoảng này để đánh giá chất lượng trường hay khẳng định khả năng trúng tuyển cá nhân.",
    advantageCondition: "Tiêu chí trung lập tuyệt đối (điểm chuẩn cao hơn không đồng nghĩa trường tốt hơn).",
    disadvantageCondition: "Không áp dụng.",
    equivalenceCondition: "Chỉ đối chiếu trực tiếp khi cùng năm, cùng phương thức THPT và cùng thang 30.",
    missingDataRule: "Hiển thị 'Chưa công bố' khi trường không xét hoặc chưa có dữ liệu chính thức.",
    compatibilityRule: "Bắt buộc cùng năm + cùng phương thức THPT + thang 30; lệch năm sẽ gắn nhãn 'Không thể so sánh trực tiếp'.",
  },
  {
    code: "admission_hocba_cutoff_range",
    label: "Khoảng điểm xét Học bạ toàn trường (thang 30)",
    groupId: "admission",
    dataType: "score_range",
    unit: "điểm (thang 30)",
    displayOrder: 305,
    priority: "medium",
    comparisonMode: "neutral",
    tooltip: "Biên độ điểm chuẩn học bạ chính thức ở cấp trường (chỉ so sánh khi cùng năm và cùng thang điểm 30).",
    advantageCondition: "Tiêu chí trung lập.",
    disadvantageCondition: "Không áp dụng.",
    equivalenceCondition: "Cùng năm và cùng phương thức xét học bạ.",
    missingDataRule: "Hiển thị 'Không áp dụng / Chưa công bố' nếu trường không xét học bạ.",
    compatibilityRule: "Không so sánh trực tiếp điểm học bạ với điểm thi THPT.",
  },
  {
    code: "admission_cutoff_trend",
    label: "Xu hướng biến động khoảng điểm chuẩn",
    groupId: "admission",
    dataType: "text",
    unit: "điểm",
    displayOrder: 306,
    priority: "medium",
    comparisonMode: "neutral",
    tooltip: "Quan sát biến động lịch sử khoảng điểm chuẩn toàn trường qua các năm đã công bố (chỉ mang tính lịch sử, không dự đoán tương lai).",
    advantageCondition: "Tiêu chí trung lập.",
    disadvantageCondition: "Không áp dụng.",
    equivalenceCondition: "Dựa trên dữ liệu từ 2 năm chính thức trở lên.",
    missingDataRule: "Hiển thị 'Chưa đủ dữ liệu nhiều năm' nếu chỉ có 0–1 năm.",
    compatibilityRule: "Chỉ tổng hợp trên cùng phương thức THPT thang 30.",
  },
  {
    code: "admission_official_portal",
    label: "Cổng thông tin tuyển sinh chính thức",
    groupId: "admission",
    dataType: "url",
    unit: null,
    displayOrder: 307,
    priority: "high",
    comparisonMode: "neutral",
    tooltip: "Đường dẫn trực tiếp tới website / đề án tuyển sinh chính thức để học sinh tự đối chiếu thông báo mới nhất.",
    advantageCondition: "Tiêu chí trung lập.",
    disadvantageCondition: "Không áp dụng.",
    equivalenceCondition: "Liên kết kiểm chứng chính thống.",
    missingDataRule: "Hiển thị 'Chưa có dữ liệu' nếu chưa xác minh tên miền chính thức.",
    compatibilityRule: "Chỉ chấp nhận liên kết https hợp lệ.",
  },

  // --- 04. THÔNG TIN TỔNG QUAN ---
  {
    code: "overview_identity",
    label: "Tên trường, Viết tắt & Mã trường",
    groupId: "overview",
    dataType: "text",
    unit: null,
    displayOrder: 401,
    priority: "high",
    comparisonMode: "neutral",
    tooltip: "Tên đầy đủ, tên viết tắt, mã tuyển sinh Bộ GD&ĐT và phân biệt rõ Trường đại học / Học viện / Phân hiệu / Cơ sở.",
    advantageCondition: "Tiêu chí định danh trung lập.",
    disadvantageCondition: "Không áp dụng.",
    equivalenceCondition: "Dùng ID duy nhất để phân biệt các trường trùng tên tương tự.",
    missingDataRule: "Hiển thị rõ mã nếu có.",
    compatibilityRule: "Chuẩn hóa theo mã tuyển sinh quốc gia.",
  },
  {
    code: "overview_type",
    label: "Loại hình quản trị trường",
    groupId: "overview",
    dataType: "text",
    unit: null,
    displayOrder: 402,
    priority: "high",
    comparisonMode: "preference",
    tooltip: "Công lập, Tư thục hoặc Quốc tế. Không mặc định trường công lập tốt hơn tư thục hay ngược lại.",
    advantageCondition: "Tiêu chí theo sở thích và điều kiện tài chính cá nhân.",
    disadvantageCondition: "Không áp dụng.",
    equivalenceCondition: "Cùng loại hình quản trị.",
    missingDataRule: "Hiển thị 'Chưa có dữ liệu' nếu chưa rõ loại hình.",
    compatibilityRule: "Phân loại chuẩn theo quy định Bộ GD&ĐT.",
  },
  {
    code: "overview_founded",
    label: "Năm thành lập",
    groupId: "overview",
    dataType: "year",
    unit: "năm",
    displayOrder: 403,
    priority: "medium",
    comparisonMode: "neutral",
    tooltip: "Năm thành lập chính thức của trường. Lịch sử thành lập lâu hơn KHÔNG đồng nghĩa chất lượng đào tạo cao hơn.",
    advantageCondition: "Tiêu chí trung lập tuyệt đối.",
    disadvantageCondition: "Không áp dụng.",
    equivalenceCondition: "Hiển thị năm thành lập.",
    missingDataRule: "Không hiển thị 0; hiển thị 'Chưa có dữ liệu' nếu chưa xác minh.",
    compatibilityRule: "Năm dương lịch 1800–2100.",
  },
  {
    code: "overview_students",
    label: "Quy mô sinh viên toàn trường",
    groupId: "overview",
    dataType: "number",
    unit: "sinh viên",
    displayOrder: 404,
    priority: "medium",
    comparisonMode: "neutral",
    tooltip: "Quy mô sinh viên đang theo học ở cấp trường. Quy mô lớn hơn KHÔNG đồng nghĩa trường tốt hơn.",
    advantageCondition: "Tiêu chí trung lập tuyệt đối.",
    disadvantageCondition: "Không áp dụng.",
    equivalenceCondition: "Hiển thị con số tham khảo.",
    missingDataRule: "Không chuyển thiếu thành 0; hiển thị 'Chưa có dữ liệu'.",
    compatibilityRule: "Quy mô cấp trường, không nhầm với quy mô 1 khoa/ngành.",
  },
  {
    code: "overview_campus_count",
    label: "Số lượng cơ sở đào tạo",
    groupId: "overview",
    dataType: "number",
    unit: "cơ sở",
    displayOrder: 405,
    priority: "low",
    comparisonMode: "neutral",
    tooltip: "Số lượng cơ sở/phân hiệu trực tiếp ghi nhận trong hồ sơ trường.",
    advantageCondition: "Tiêu chí trung lập.",
    disadvantageCondition: "Không áp dụng.",
    equivalenceCondition: "Đếm số cơ sở xác nhận.",
    missingDataRule: "Hiển thị 'Chưa có dữ liệu' nếu chưa ghi nhận cơ sở.",
    compatibilityRule: "Không gộp phân hiệu độc lập có mã trường riêng vào trường mẹ.",
  },
  {
    code: "overview_website",
    label: "Website chính thức",
    groupId: "overview",
    dataType: "url",
    unit: null,
    displayOrder: 406,
    priority: "medium",
    comparisonMode: "neutral",
    tooltip: "Trang thông tin điện tử chính thức của cơ sở giáo dục đại học.",
    advantageCondition: "Tiêu chí trung lập.",
    disadvantageCondition: "Không áp dụng.",
    equivalenceCondition: "Tên miền chính thức.",
    missingDataRule: "Hiển thị 'Chưa có dữ liệu' khi chưa xác minh.",
    compatibilityRule: "URL chuẩn https.",
  },

  // --- 05. UY TÍN & CHẤT LƯỢNG ĐÀO TẠO ---
  {
    code: "quality_accreditation",
    label: "Kiểm định chất lượng cấp trường & Thời hạn",
    groupId: "quality_prestige",
    dataType: "text",
    unit: null,
    displayOrder: 501,
    priority: "high",
    comparisonMode: "qualitative",
    tooltip: "Chứng nhận kiểm định chất lượng cơ sở giáo dục (Bộ GD&ĐT / AUN-QA / HCERES...) và thời hạn hiệu lực.",
    advantageCondition: "Ưu tiên xác nhận kiểm định còn hiệu lực khi cả các trường đều có hồ sơ xác minh.",
    disadvantageCondition: "Không gán bất lợi nếu trường chưa có dữ liệu kiểm định trong hệ thống.",
    equivalenceCondition: "Cùng đạt kiểm định cấp cơ sở giáo dục còn hiệu lực.",
    missingDataRule: "Hiển thị 'Chưa có dữ liệu' nếu hệ thống chưa lưu số chứng nhận & hạn hiệu lực.",
    compatibilityRule: "Chỉ đối chiếu chứng nhận kiểm định cấp trường, không nhầm với kiểm định từng chương trình.",
  },
  {
    code: "quality_rankings",
    label: "Xếp hạng trong nước & quốc tế",
    groupId: "quality_prestige",
    dataType: "text",
    unit: null,
    displayOrder: 502,
    priority: "medium",
    comparisonMode: "qualitative",
    tooltip: "Thứ hạng từ cùng một tổ chức xếp hạng (QS, THE, Webometrics, VNUR) và cùng năm công bố.",
    advantageCondition: "Chỉ so sánh lợi thế khi cùng tổ chức xếp hạng và cùng năm.",
    disadvantageCondition: "Không áp dụng nếu khác hệ thống xếp hạng.",
    equivalenceCondition: "Cùng tổ chức và cùng nhóm hạng.",
    missingDataRule: "Hiển thị 'Chưa có dữ liệu' nếu chưa có số liệu xếp hạng xác minh.",
    compatibilityRule: "Khác tổ chức hoặc khác năm xếp hạng sẽ ghi chú 'Không thể so sánh trực tiếp'.",
  },
  {
    code: "quality_faculty_phd",
    label: "Đội ngũ giảng viên & Tỷ lệ Tiến sĩ",
    groupId: "quality_prestige",
    dataType: "text",
    unit: "%",
    displayOrder: 503,
    priority: "medium",
    comparisonMode: "higher_better",
    tooltip: "Quy mô giảng viên cơ hữu và tỷ lệ giảng viên có học vị Tiến sĩ theo báo cáo 3 công khai của trường.",
    advantageCondition: "Tỷ lệ giảng viên trình độ Tiến sĩ cao hơn khi cùng năm báo cáo 3 công khai.",
    disadvantageCondition: "Chỉ đánh giá khi cả hai trường đều có số liệu xác minh cùng chu kỳ.",
    equivalenceCondition: "Chênh lệch dưới 2 điểm phần trăm.",
    missingDataRule: "Hiển thị 'Chưa có dữ liệu' — tuyệt đối không điền 0%.",
    compatibilityRule: "Cần cùng phạm vi giảng viên cơ hữu và năm báo cáo.",
  },
  {
    code: "quality_research_and_intl",
    label: "Thành tựu nổi bật, NCKH & Hợp tác quốc tế",
    groupId: "quality_prestige",
    dataType: "text",
    unit: null,
    displayOrder: 504,
    priority: "medium",
    comparisonMode: "qualitative",
    tooltip: "Thế mạnh định vị đào tạo, nghiên cứu khoa học và mạng lưới đối tác đại học quốc tế của trường.",
    advantageCondition: "So sánh định tính theo hồ sơ xác thực.",
    disadvantageCondition: "Không áp dụng.",
    equivalenceCondition: "Hiển thị điểm nổi bật của từng trường.",
    missingDataRule: "Hiển thị 'Chưa có dữ liệu' nếu chưa có mô tả xác thực.",
    compatibilityRule: "Ưu tiên nguồn hồ sơ trường công bố.",
  },

  // --- 06. CƠ HỘI VIỆC LÀM CẤP TRƯỜNG ---
  {
    code: "employment_rate",
    label: "Tỷ lệ có việc làm sau tốt nghiệp (cấp trường)",
    groupId: "employment",
    dataType: "percent",
    unit: "%",
    displayOrder: 601,
    priority: "high",
    comparisonMode: "higher_better",
    tooltip: "Tỷ lệ sinh viên có việc làm sau tốt nghiệp (thường sau 12 tháng) theo khảo sát công khai cấp trường, kèm năm và phạm vi khảo sát.",
    advantageCondition: "Chỉ xác định lợi thế khi các trường có dữ liệu cùng năm và phạm vi khảo sát tương đương.",
    disadvantageCondition: "Không đánh giá bất lợi nếu thiếu dữ liệu hoặc khác phương pháp khảo sát.",
    equivalenceCondition: "Chênh lệch dưới 2% trong cùng phạm vi khảo sát.",
    missingDataRule: "Hiển thị 'Chưa có dữ liệu' nếu chưa có báo cáo khảo sát xác minh.",
    compatibilityRule: "Khác năm hoặc khác phương pháp khảo sát sẽ ghi chú 'Không thể so sánh trực tiếp'.",
  },
  {
    code: "employment_partners_and_career_center",
    label: "Doanh nghiệp đối tác, Thực tập & Hỗ trợ nghề nghiệp",
    groupId: "employment",
    dataType: "text",
    unit: null,
    displayOrder: 602,
    priority: "medium",
    comparisonMode: "qualitative",
    tooltip: "Mạng lưới doanh nghiệp đối tác, ngày hội việc làm (Job Fair), trung tâm hỗ trợ nghề nghiệp và mạng lưới cựu sinh viên.",
    advantageCondition: "So sánh định tính.",
    disadvantageCondition: "Không áp dụng.",
    equivalenceCondition: "Hiển thị hoạt động hỗ trợ thực tế.",
    missingDataRule: "Hiển thị 'Chưa có dữ liệu' khi chưa xác minh.",
    compatibilityRule: "Cấp toàn trường.",
  },

  // --- 07. HỌC BỔNG & HỖ TRỢ TÀI CHÍNH ---
  {
    code: "scholarships_overview",
    label: "Học bổng đầu vào & Khuyến khích học tập",
    groupId: "scholarships",
    dataType: "text",
    unit: null,
    displayOrder: 701,
    priority: "high",
    comparisonMode: "qualitative",
    tooltip: "Chính sách học bổng đầu vào, học bổng khuyến khích học tập, giá trị và điều kiện nhận/duy trì.",
    advantageCondition: "So sánh định tính theo điều kiện và giá trị công bố.",
    disadvantageCondition: "Không áp dụng.",
    equivalenceCondition: "Đối chiếu chính sách công bố.",
    missingDataRule: "Hiển thị 'Chưa công bố' nếu trường chưa ghi nhận chi tiết học bổng.",
    compatibilityRule: "Dựa theo đề án tuyển sinh và quy chế học bổng hiện hành.",
  },
  {
    code: "financial_aid_policy",
    label: "Miễn giảm học phí & Hỗ trợ sinh viên khó khăn",
    groupId: "scholarships",
    dataType: "text",
    unit: null,
    displayOrder: 702,
    priority: "medium",
    comparisonMode: "qualitative",
    tooltip: "Chính sách miễn giảm theo quy định Nhà nước (Nghị định 81/116), hỗ trợ vay vốn học tập và quỹ học bổng doanh nghiệp.",
    advantageCondition: "So sánh định tính.",
    disadvantageCondition: "Không áp dụng.",
    equivalenceCondition: "Cùng áp dụng quy định chung đối với diện chính sách.",
    missingDataRule: "Hiển thị 'Chưa có dữ liệu' nếu chưa có thông tin chi tiết bổ sung.",
    compatibilityRule: "Phân biệt chính sách bắt buộc của Nhà nước và chính sách riêng của trường.",
  },

  // --- 08. CƠ SỞ VẬT CHẤT ---
  {
    code: "facilities_campus_and_labs",
    label: "Khuôn viên, Giảng đường, Thư viện & Phòng thực hành/Lab",
    groupId: "facilities",
    dataType: "text",
    unit: null,
    displayOrder: 801,
    priority: "medium",
    comparisonMode: "qualitative",
    tooltip: "Diện tích khuôn viên, hệ thống giảng đường, thư viện, phòng thí nghiệm và trang thiết bị học tập.",
    advantageCondition: "So sánh định tính theo mô tả xác thực.",
    disadvantageCondition: "Không áp dụng.",
    equivalenceCondition: "So sánh định tính.",
    missingDataRule: "Hiển thị 'Chưa có dữ liệu' khi chưa có thống kê diện tích/cơ sở vật chất xác minh.",
    compatibilityRule: "Không tự suy đoán diện tích hoặc số lượng phòng học.",
  },
  {
    code: "facilities_sports_lms_study",
    label: "Khu thể thao, Căn tin, LMS & Không gian tự học",
    groupId: "facilities",
    dataType: "text",
    unit: null,
    displayOrder: 802,
    priority: "low",
    comparisonMode: "qualitative",
    tooltip: "Hạ tầng thể thao, căn tin, hệ thống học tập trực tuyến (LMS) và không gian tự học nhóm.",
    advantageCondition: "So sánh định tính.",
    disadvantageCondition: "Không áp dụng.",
    equivalenceCondition: "So sánh định tính.",
    missingDataRule: "Hiển thị 'Chưa có dữ liệu' nếu chưa xác minh.",
    compatibilityRule: "Cấp cơ sở đào tạo.",
  },

  // --- 09. KÝ TÚC XÁ & ĐỜI SỐNG SINH VIÊN ---
  {
    code: "dormitory_availability_and_cost",
    label: "Ký túc xá, Chi phí/tháng & Sức chứa",
    groupId: "dormitory_life",
    dataType: "text",
    unit: "VNĐ/tháng",
    displayOrder: 901,
    priority: "high",
    comparisonMode: "qualitative",
    tooltip: "Tình trạng có/không có ký túc xá, mức phí KTX/tháng, sức chứa, tiện nghi và điều kiện đăng ký. Chi phí KTX thấp hơn chỉ là lợi thế khi điều kiện phòng ở tương đương.",
    advantageCondition: "Chỉ xác định lợi thế phí KTX khi điều kiện phòng ở tương đương và cùng đơn vị VNĐ/tháng.",
    disadvantageCondition: "Không gán bất lợi nếu chưa có dữ liệu KTX.",
    equivalenceCondition: "Tương đương khi điều kiện phòng và mức phí ngang nhau.",
    missingDataRule: "Hiển thị 'Chưa có dữ liệu' nếu chưa xác minh thông tin KTX của trường.",
    compatibilityRule: "Không tự động coi trường không có KTX nội khu là không có chỗ ở (nhiều trường dùng KTX ĐHQG/liên kết).",
  },
  {
    code: "campus_health_security_support",
    label: "Y tế, An ninh khuôn viên & Hỗ trợ sinh viên",
    groupId: "dormitory_life",
    dataType: "text",
    unit: null,
    displayOrder: 902,
    priority: "low",
    comparisonMode: "qualitative",
    tooltip: "Trạm y tế, hệ thống an ninh, phòng công tác sinh viên và hỗ trợ tâm lý học đường.",
    advantageCondition: "So sánh định tính.",
    disadvantageCondition: "Không áp dụng.",
    equivalenceCondition: "So sánh định tính.",
    missingDataRule: "Hiển thị 'Chưa có dữ liệu' khi chưa xác minh.",
    compatibilityRule: "Cấp trường.",
  },

  // --- 10. MÔI TRƯỜNG & HOẠT ĐỘNG SINH VIÊN ---
  {
    code: "student_clubs_and_activities",
    label: "Câu lạc bộ, Ngoại khoá, Tình nguyện & Cuộc thi học thuật",
    groupId: "student_environment",
    dataType: "text",
    unit: null,
    displayOrder: 1001,
    priority: "medium",
    comparisonMode: "qualitative",
    tooltip: "Hệ sinh thái câu lạc bộ sinh viên, hoạt động tình nguyện, học thuật, thể thao và văn hoá.",
    advantageCondition: "So sánh định tính theo sở thích môi trường học tập.",
    disadvantageCondition: "Không áp dụng.",
    equivalenceCondition: "So sánh định tính.",
    missingDataRule: "Hiển thị 'Chưa có dữ liệu' khi chưa xác minh số lượng CLB/hoạt động.",
    compatibilityRule: "Cấp trường.",
  },
  {
    code: "student_startup_exchange_satisfaction",
    label: "Khởi nghiệp, Giao lưu quốc tế & Mức độ hài lòng SV",
    groupId: "student_environment",
    dataType: "text",
    unit: null,
    displayOrder: 1002,
    priority: "low",
    comparisonMode: "qualitative",
    tooltip: "Hoạt động hỗ trợ khởi nghiệp, trao đổi sinh viên quốc tế và kết quả khảo sát hài lòng (chỉ hiển thị khi có khảo sát đáng tin cậy).",
    advantageCondition: "So sánh định tính; không tự chấm điểm hài lòng giả định.",
    disadvantageCondition: "Không áp dụng.",
    equivalenceCondition: "So sánh định tính.",
    missingDataRule: "Hiển thị 'Chưa có dữ liệu' khi chưa có khảo sát công bố chính thức.",
    compatibilityRule: "Phải đính kèm năm khảo sát nếu hiển thị tỷ lệ hài lòng.",
  },
] as const;

// ============================================================================
// 3. HỒ SƠ MỞ RỘNG CẤP TRƯỜNG (DB: trovio.school_comparison_profiles)
// ============================================================================

export interface SchoolComparisonProfileRecord {
  schoolId: string;
  dataYear: number | null;
  headquartersAddress: string | null;
  tuitionIncreasePolicy: string | null;
  mandatoryOtherFees: string | null;
  accreditationStatus: string | null;
  accreditationValidUntil: string | null;
  rankingsSummary: string | null;
  rankingSystem: string | null;
  rankingYear: number | null;
  facultyCount: number | null;
  phdRatioPercent: number | null;
  facultyReportYear: number | null;
  researchHighlights: string | null;
  internationalCooperation: string | null;
  employmentRatePercent: number | null;
  employmentSurveyYear: number | null;
  employmentSurveyScope: string | null;
  enterprisePartnersSummary: string | null;
  internshipSupportSummary: string | null;
  campusAreaDesc: string | null;
  facilitiesSummary: string | null;
  sportsLmsSummary: string | null;
  scholarshipPolicyDetail: string | null;
  financialAidSummary: string | null;
  hasDormitory: boolean | null;
  dormitoryCostMinVnd: number | null;
  dormitoryCostMaxVnd: number | null;
  dormitoryCapacity: number | null;
  dormitoryDetails: string | null;
  campusServicesSummary: string | null;
  studentClubsSummary: string | null;
  startupExchangeSummary: string | null;
  studentSatisfactionSummary: string | null;
  publicTransportSummary: string | null;
  admissionPortalUrl: string | null;
  sourceLabel: string | null;
  sourceUrl: string | null;
  verificationStatus: DataVerificationStatus;
  updatedAt: string | null;
}

// ============================================================================
// 4. KẾT QUẢ COMPARISON ENGINE (DETERMINISTIC OUTPUT)
// ============================================================================

export type CellEvaluation = "advantage" | "disadvantage" | "equivalent" | "overlapping" | "neutral" | "missing";

export interface ComparisonCell {
  schoolId: string;
  displayValue: string;
  subText?: string | null;
  /** Giá trị số chuẩn hoá (VNĐ, điểm, %, năm) — null nếu không có dữ liệu (KHÔNG BAO GIỜ là 0 cho dữ liệu thiếu). */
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

export interface ComparisonCriterionRow {
  config: ComparisonCriterionConfig;
  cells: ComparisonCell[];
  hasDifference: boolean;
  comparable: boolean;
  incompatibilityReason?: string | null;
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
  admissionPortalUrl: string | null;
  campuses: string[];
  founded: number | null;
  students: number | null;
  latestAdmissionYear: number | null;
  updatedAt: string | null;
  sourceUrl: string | null;
  sourceLabel: string | null;
  dataCompletenessPercent: number;
  verifiedCriteriaCount: number;
  totalCriteriaCount: number;
  /** Thông số tóm tắt gọn cho bảng so sánh đơn giản 7 tiêu chí. */
  tuitionMinMillion?: number | null;
  tuitionMaxMillion?: number | null;
  thptCutoffYear?: number | null;
  thptCutoffMin?: number | null;
  thptCutoffMax?: number | null;
  admissionMethodTags?: string[];
  programCount?: number;
  majorCount?: number;
  featuredPrograms?: ComparisonFeaturedProgram[];
}

export interface TuitionChartSeries {
  schoolId: string;
  shortName: string;
  minVnd: number;
  maxVnd: number;
  status: DataVerificationStatus;
  hasStrictAdvantage: boolean;
}

export interface AnnualCostChartSeries {
  schoolId: string;
  shortName: string;
  tuitionMinVnd: number;
  tuitionMaxVnd: number;
  livingMinVnd: number;
  livingMaxVnd: number;
  housingMinVnd: number;
  housingMaxVnd: number;
  commuteMinVnd: number;
  commuteMaxVnd: number;
  totalMinVnd: number;
  totalMaxVnd: number;
  assumption: string;
}

export interface CutoffTrendYearPoint {
  year: number;
  minScore: number;
  maxScore: number;
  programCount: number;
}

export interface CutoffTrendSeries {
  schoolId: string;
  shortName: string;
  points: CutoffTrendYearPoint[];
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
  groups: readonly ComparisonGroupConfig[];
  rows: ComparisonCriterionRow[];
  highlights: ComparisonSummaryFact[];
  charts: {
    tuitionRanges: TuitionChartSeries[];
    tuitionOverlapNote: string | null;
    annualEstimatedCosts: AnnualCostChartSeries[];
    annualCostAssumption: string;
    cutoffTrends: CutoffTrendSeries[];
    cutoffTrendYears: number[];
    cutoffTrendComparable: boolean;
    cutoffTrendNote: string;
  };
  missingDataSummary: Array<{
    schoolId: string;
    schoolName: string;
    missingLabels: string[];
  }>;
}

export interface SchoolComparisonAiInsight {
  overview: string;
  notableDifferences: string[];
  schoolBreakdowns: Array<{
    schoolId: string;
    schoolName: string;
    strengths: string[];
    limitations: string[];
  }>;
  financialAdvantage: string;
  environmentAndSupport: string;
  missingDataToVerify: string[];
  factorsToConsider: string[];
  conclusion: string;
  generatedBy: "ai" | "deterministic-fallback";
  disclaimer: string;
}

export interface SchoolCompareSearchInput {
  school: School;
  institutionKind: InstitutionKind;
  institutionKindLabel: string;
}
