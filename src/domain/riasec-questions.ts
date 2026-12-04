import type { RiasecType } from "./types";

/**
 * O*NET® Mini Interest Profiler (Mini-IP) — 30 câu hỏi (5 câu / mỗi nhóm RIASEC).
 * Nguồn gốc câu hỏi tiếng Anh: Phụ lục A, "Development of an O*NET® Mini Interest Profiler
 * (Mini-IP) for Mobile Devices: Psychometric Characteristics" (Rounds et al., 2016),
 * National Center for O*NET Development, USDOL/ETA.
 *
 * Bản dịch tiếng Việt được TriOVO điều chỉnh cho học sinh THPT theo O*NET Tools Developer License.
 * USDOL/ETA không phê duyệt, xác nhận hay kiểm định bản dịch/điều chỉnh này.
 * Bản dịch tiếng Việt chưa qua kiểm định chuẩn hóa tâm lý học trên quần thể học sinh Việt Nam.
 */
export const RIASEC_ASSESSMENT_VERSION = "onet-mini-ip-30-vi-v1";
export const RIASEC_SCORING_VERSION = "onet-mini-ip-sum-0-20-v1";
export const RIASEC_MATCHING_VERSION = "onet-mini-ip-pearson-2025-v1";
export const ONET_DATA_VERSION = "onet-31.0";
export const VN_MAJOR_MAPPING_VERSION = "vn-onet-31.0-v1";

export const RIASEC_MINI_IP_ITEMS_PER_GROUP = 5;
export const RIASEC_MINI_IP_MAX_GROUP_SCORE = 20;
export const RIASEC_MINI_IP_QUESTION_COUNT = 30;

export const RIASEC_SOURCE_URL = "https://www.onetcenter.org/reports/Mini-IP.html";
export const RIASEC_MANUAL_URL = "https://www.onetcenter.org/reports/IP_Manual.html";
export const RIASEC_CAREER_RETURNS_URL = "https://www.onetcenter.org/reports/IP_Career_Returns.html";
export const ONET_DATABASE_URL = "https://www.onetcenter.org/database.html";
export const ONET_TOOLS_LICENSE_URL = "https://www.onetcenter.org/license_tools.html";
export const ONET_DB_LICENSE_URL = "https://www.onetcenter.org/license_db.html";
export const CC_BY_4_URL = "https://creativecommons.org/licenses/by/4.0/";

export interface MiniIpQuestionItem {
  /** ID ổn định gắn cứng với câu hỏi, không phụ thuộc vị trí hiển thị. */
  readonly id: string;
  /** Số thứ tự đề xuất theo Phụ lục A của O*NET Mini-IP (1..30). */
  readonly order: number;
  /** Nhóm RIASEC chính thức của câu hỏi. */
  readonly type: RiasecType;
  /** Nội dung hoạt động tiếng Việt trung tính cho học sinh THPT. */
  readonly text: string;
  /** Nguyên văn tiếng Anh từ O*NET Mini-IP (Rounds et al., 2016, Phụ lục A). */
  readonly englishText: string;
}

export const RIASEC_QUESTIONS: readonly MiniIpQuestionItem[] = [
  {
    id: "MIP-01",
    order: 1,
    type: "R",
    text: "Đóng tủ bếp bằng gỗ",
    englishText: "Build kitchen cabinets",
  },
  {
    id: "MIP-02",
    order: 2,
    type: "I",
    text: "Nghiên cứu phát triển một loại thuốc mới",
    englishText: "Develop a new medicine",
  },
  {
    id: "MIP-03",
    order: 3,
    type: "A",
    text: "Viết sách hoặc viết kịch bản sân khấu",
    englishText: "Write books or plays",
  },
  {
    id: "MIP-04",
    order: 4,
    type: "S",
    text: "Giúp đỡ người khác vượt qua khó khăn cá nhân hoặc tâm lý",
    englishText: "Help people with personal or emotional problems",
  },
  {
    id: "MIP-05",
    order: 5,
    type: "E",
    text: "Quản lý một phòng ban trong một công ty lớn",
    englishText: "Manage a department within a large company",
  },
  {
    id: "MIP-06",
    order: 6,
    type: "C",
    text: "Cài đặt phần mềm cho hệ thống máy tính trong một mạng lớn",
    englishText: "Install software across computers on a large network",
  },
  {
    id: "MIP-07",
    order: 7,
    type: "R",
    text: "Sửa chữa các thiết bị điện gia dụng",
    englishText: "Repair household appliances",
  },
  {
    id: "MIP-08",
    order: 8,
    type: "I",
    text: "Nghiên cứu các giải pháp giảm ô nhiễm nguồn nước",
    englishText: "Study ways to reduce water pollution",
  },
  {
    id: "MIP-09",
    order: 9,
    type: "A",
    text: "Sáng tác hoặc hòa âm phối khí âm nhạc",
    englishText: "Compose or arrange music",
  },
  {
    id: "MIP-10",
    order: 10,
    type: "S",
    text: "Tư vấn và định hướng nghề nghiệp cho người khác",
    englishText: "Give career guidance to people",
  },
  {
    id: "MIP-11",
    order: 11,
    type: "E",
    text: "Tự khởi nghiệp và xây dựng doanh nghiệp riêng",
    englishText: "Start your own business",
  },
  {
    id: "MIP-12",
    order: 12,
    type: "C",
    text: "Sử dụng máy tính cầm tay để tính toán số liệu",
    englishText: "Operate a calculator",
  },
  {
    id: "MIP-13",
    order: 13,
    type: "R",
    text: "Lắp ráp các linh kiện điện tử",
    englishText: "Assemble electronic parts",
  },
  {
    id: "MIP-14",
    order: 14,
    type: "I",
    text: "Thực hiện các thí nghiệm hóa học",
    englishText: "Conduct chemical experiments",
  },
  {
    id: "MIP-15",
    order: 15,
    type: "A",
    text: "Tạo hiệu ứng đặc biệt (kỹ xảo) cho phim ảnh",
    englishText: "Create special effects for movies",
  },
  {
    id: "MIP-16",
    order: 16,
    type: "S",
    text: "Thực hiện trị liệu phục hồi chức năng cho người bệnh",
    englishText: "Perform rehabilitation therapy",
  },
  {
    id: "MIP-17",
    order: 17,
    type: "E",
    text: "Đàm phán các hợp đồng kinh doanh",
    englishText: "Negotiate business contracts",
  },
  {
    id: "MIP-18",
    order: 18,
    type: "C",
    text: "Ghi chép và lưu giữ sổ sách xuất nhập hàng hóa",
    englishText: "Keep shipping and receiving records",
  },
  {
    id: "MIP-19",
    order: 19,
    type: "R",
    text: "Lái xe tải giao bưu kiện đến văn phòng và nhà dân",
    englishText: "Drive a truck to deliver packages to offices and homes",
  },
  {
    id: "MIP-20",
    order: 20,
    type: "I",
    text: "Kiểm tra mẫu máu dưới kính hiển vi",
    englishText: "Examine blood samples using a microscope",
  },
  {
    id: "MIP-21",
    order: 21,
    type: "A",
    text: "Vẽ và trang trí phông nền sân khấu cho vở kịch",
    englishText: "Paint sets for plays",
  },
  {
    id: "MIP-22",
    order: 22,
    type: "S",
    text: "Tham gia công việc tình nguyện tại tổ chức phi lợi nhuận",
    englishText: "Do volunteer work at a non-profit organization",
  },
  {
    id: "MIP-23",
    order: 23,
    type: "E",
    text: "Tiếp thị và quảng bá một dòng sản phẩm thời trang mới",
    englishText: "Market a new line of clothing",
  },
  {
    id: "MIP-24",
    order: 24,
    type: "C",
    text: "Kiểm kê vật tư, hàng hóa bằng máy tính cầm tay",
    englishText: "Inventory supplies using a hand-held computer",
  },
  {
    id: "MIP-25",
    order: 25,
    type: "R",
    text: "Kiểm tra chất lượng linh kiện trước khi xuất xưởng",
    englishText: "Test the quality of parts before shipment",
  },
  {
    id: "MIP-26",
    order: 26,
    type: "I",
    text: "Nghiên cứu phương pháp dự báo thời tiết chính xác hơn",
    englishText: "Develop a way to better predict the weather",
  },
  {
    id: "MIP-27",
    order: 27,
    type: "A",
    text: "Viết kịch bản cho phim ảnh hoặc chương trình truyền hình",
    englishText: "Write scripts for movies or television shows",
  },
  {
    id: "MIP-28",
    order: 28,
    type: "S",
    text: "Giảng dạy một lớp học bậc trung học phổ thông",
    englishText: "Teach a high-school class",
  },
  {
    id: "MIP-29",
    order: 29,
    type: "E",
    text: "Bán hàng hóa tại cửa hàng bách hóa hoặc trung tâm thương mại",
    englishText: "Sell merchandise at a department store",
  },
  {
    id: "MIP-30",
    order: 30,
    type: "C",
    text: "Đóng dấu, phân loại và chuyển phát thư từ cho một tổ chức",
    englishText: "Stamp, sort, and distribute mail for an organization",
  },
] as const;

export const RIASEC_QUESTION_BY_ID: ReadonlyMap<string, MiniIpQuestionItem> = new Map(
  RIASEC_QUESTIONS.map((item) => [item.id, item]),
);

/** Thang 5 mức điểm 0–4 theo tài liệu chấm điểm O*NET Mini-IP (Rounds et al., 2016, tr. 13). */
export const RIASEC_ANSWERS = [
  { value: 0, label: "Rất không thích", englishLabel: "Strongly Dislike" },
  { value: 1, label: "Không thích", englishLabel: "Dislike" },
  { value: 2, label: "Phân vân", englishLabel: "Unsure" },
  { value: 3, label: "Thích", englishLabel: "Like" },
  { value: 4, label: "Rất thích", englishLabel: "Strongly Like" },
] as const;
