import type { RiasecType } from "./types";

/**
 * O*NET® Interest Profiler™ Short Form — 60 câu hỏi (10 câu / mỗi nhóm RIASEC).
 * Nguồn gốc câu hỏi tiếng Anh: "O*NET Interest Profiler Short Form Psychometric Characteristics:
 * Summary" (Rounds, Su, Lewis, & Rivkin, 2010), National Center for O*NET Development, USDOL/ETA.
 *
 * Bản dịch tiếng Việt được biên tập rõ ràng, gần gũi với học sinh THPT Việt Nam theo O*NET Tools Developer License.
 * Sắp xếp đan xen 10 vòng chuẩn R → I → A → S → E → C (60 câu = 10 trang × 6 câu).
 */
export const RIASEC_ASSESSMENT_VERSION = "onet-ip-60-vi-v1";
export const RIASEC_SCORING_VERSION = "onet-ip-60-sum-0-40-v1";
export const RIASEC_MATCHING_VERSION = "onet-ip-pearson-2025-v1";
export const ONET_DATA_VERSION = "onet-31.0";
export const VN_MAJOR_MAPPING_VERSION = "vn-onet-31.0-v1";

export const RIASEC_ITEMS_PER_GROUP = 10;
export const RIASEC_MAX_GROUP_SCORE = 40;
export const RIASEC_QUESTION_COUNT = 60;

/** Alias giữ tương thích với các module hiện hữu. */
export const RIASEC_MINI_IP_ITEMS_PER_GROUP = RIASEC_ITEMS_PER_GROUP;
export const RIASEC_MINI_IP_MAX_GROUP_SCORE = RIASEC_MAX_GROUP_SCORE;
export const RIASEC_MINI_IP_QUESTION_COUNT = RIASEC_QUESTION_COUNT;

export const RIASEC_SOURCE_URL = "https://www.onetcenter.org/reports/IPSF_Psychometric.html";
export const RIASEC_MANUAL_URL = "https://www.onetcenter.org/reports/IP_Manual.html";
export const RIASEC_CAREER_RETURNS_URL = "https://www.onetcenter.org/reports/IP_Career_Returns.html";
export const ONET_DATABASE_URL = "https://www.onetcenter.org/database.html";
export const ONET_TOOLS_LICENSE_URL = "https://www.onetcenter.org/license_tools.html";
export const ONET_DB_LICENSE_URL = "https://www.onetcenter.org/license_db.html";
export const CC_BY_4_URL = "https://creativecommons.org/licenses/by/4.0/";

export interface MiniIpQuestionItem {
  /** ID ổn định gắn cứng với câu hỏi (IP60-01 .. IP60-60). */
  readonly id: string;
  /** Số thứ tự hiển thị (1..60). */
  readonly order: number;
  /** Nhóm RIASEC chính thức của câu hỏi. */
  readonly type: RiasecType;
  /** Nội dung hoạt động tiếng Việt rõ nghĩa, dễ hiểu. */
  readonly text: string;
  /** Nguyên văn tiếng Anh từ O*NET Interest Profiler Short Form (60 câu). */
  readonly englishText: string;
}

export const RIASEC_QUESTIONS: readonly MiniIpQuestionItem[] = [
  // Vòng 1 (Câu 1–6)
  { id: "IP60-01", order: 1, type: "R", text: "Đóng tủ bếp hoặc đồ nội thất bằng gỗ", englishText: "Build kitchen cabinets" },
  { id: "IP60-02", order: 2, type: "I", text: "Nghiên cứu phát triển một loại thuốc mới", englishText: "Develop a new medicine" },
  { id: "IP60-03", order: 3, type: "A", text: "Viết sách, truyện hoặc kịch bản sân khấu", englishText: "Write books or plays" },
  { id: "IP60-04", order: 4, type: "S", text: "Giúp đỡ người khác vượt qua khó khăn cá nhân hoặc tâm lý", englishText: "Help people with personal or emotional problems" },
  { id: "IP60-05", order: 5, type: "E", text: "Mua bán cổ phiếu và trái phiếu đầu tư", englishText: "Buy and sell stocks and bonds" },
  { id: "IP60-06", order: 6, type: "C", text: "Thiết lập bảng tính quản lý dữ liệu bằng phần mềm máy tính", englishText: "Develop a spreadsheet using computer software" },

  // Vòng 2 (Câu 7–12)
  { id: "IP60-07", order: 7, type: "R", text: "Ốp lát gạch hoặc đá cho công trình xây dựng", englishText: "Lay brick or tile" },
  { id: "IP60-08", order: 8, type: "I", text: "Nghiên cứu các giải pháp giảm ô nhiễm nguồn nước", englishText: "Study ways to reduce water pollution" },
  { id: "IP60-09", order: 9, type: "A", text: "Chơi một loại nhạc cụ", englishText: "Play a musical instrument" },
  { id: "IP60-10", order: 10, type: "S", text: "Tư vấn và định hướng nghề nghiệp cho mọi người", englishText: "Give career guidance to people" },
  { id: "IP60-11", order: 11, type: "E", text: "Quản lý một cửa hàng bán lẻ", englishText: "Manage a retail store" },
  { id: "IP60-12", order: 12, type: "C", text: "Rà soát và kiểm tra lỗi trên hồ sơ, biểu mẫu", englishText: "Proofread records or forms" },

  // Vòng 3 (Câu 13–18)
  { id: "IP60-13", order: 13, type: "R", text: "Sửa chữa các thiết bị điện gia dụng trong nhà", englishText: "Repair household appliances" },
  { id: "IP60-14", order: 14, type: "I", text: "Thực hiện các thí nghiệm hóa học", englishText: "Conduct chemical experiments" },
  { id: "IP60-15", order: 15, type: "A", text: "Sáng tác hoặc hòa âm phối khí cho bản nhạc", englishText: "Compose or arrange music" },
  { id: "IP60-16", order: 16, type: "S", text: "Thực hiện trị liệu phục hồi chức năng cho người bệnh", englishText: "Perform rehabilitation therapy" },
  { id: "IP60-17", order: 17, type: "E", text: "Điều hành một tiệm làm đẹp hoặc cửa hàng dịch vụ", englishText: "Manage a beauty salon or barber shop" },
  { id: "IP60-18", order: 18, type: "C", text: "Cài đặt phần mềm cho hệ thống máy tính trong mạng nội bộ lớn", englishText: "Install software across computers on a large network" },

  // Vòng 4 (Câu 19–24)
  { id: "IP60-19", order: 19, type: "R", text: "Nuôi trồng và chăm sóc thủy sản tại trại giống", englishText: "Raise fish in a fish hatchery" },
  { id: "IP60-20", order: 20, type: "I", text: "Nghiên cứu sự chuyển động của các hành tinh trong vũ trụ", englishText: "Study the movement of planets" },
  { id: "IP60-21", order: 21, type: "A", text: "Vẽ tranh minh họa hoặc hội họa", englishText: "Draw pictures" },
  { id: "IP60-22", order: 22, type: "S", text: "Tham gia công việc tình nguyện tại tổ chức phi lợi nhuận", englishText: "Do volunteer work at a non-profit organization" },
  { id: "IP60-23", order: 23, type: "E", text: "Quản lý một phòng ban trong doanh nghiệp lớn", englishText: "Manage a department within a large company" },
  { id: "IP60-24", order: 24, type: "C", text: "Sử dụng máy tính để tính toán và đối chiếu số liệu", englishText: "Operate a calculator" },

  // Vòng 5 (Câu 25–30)
  { id: "IP60-25", order: 25, type: "R", text: "Lắp ráp các linh kiện điện tử", englishText: "Assemble electronic parts" },
  { id: "IP60-26", order: 26, type: "I", text: "Kiểm tra mẫu máu dưới kính hiển vi", englishText: "Examine blood samples using a microscope" },
  { id: "IP60-27", order: 27, type: "A", text: "Tạo hiệu ứng kỹ xảo đặc biệt cho phim ảnh", englishText: "Create special effects for movies" },
  { id: "IP60-28", order: 28, type: "S", text: "Dạy trẻ em cách chơi thể thao và rèn luyện thể chất", englishText: "Teach children how to play sports" },
  { id: "IP60-29", order: 29, type: "E", text: "Tự khởi nghiệp và vận hành công việc kinh doanh riêng", englishText: "Start your own business" },
  { id: "IP60-30", order: 30, type: "C", text: "Ghi chép và lưu giữ sổ sách xuất nhập hàng hóa", englishText: "Keep shipping and receiving records" },

  // Vòng 6 (Câu 31–36)
  { id: "IP60-31", order: 31, type: "R", text: "Lái xe tải vận chuyển hàng hóa đến văn phòng và hộ gia đình", englishText: "Drive a truck to deliver packages to offices and homes" },
  { id: "IP60-32", order: 32, type: "I", text: "Điều tra nguyên nhân gây ra một vụ hỏa hoạn", englishText: "Investigate the cause of a fire" },
  { id: "IP60-33", order: 33, type: "A", text: "Thiết kế và vẽ phông nền sân khấu cho vở diễn", englishText: "Paint sets for plays" },
  { id: "IP60-34", order: 34, type: "S", text: "Dạy ngôn ngữ ký hiệu cho người khiếm thính", englishText: "Teach sign language to people who are deaf or hard of hearing" },
  { id: "IP60-35", order: 35, type: "E", text: "Đàm phán và thương lượng các hợp đồng kinh doanh", englishText: "Negotiate business contracts" },
  { id: "IP60-36", order: 36, type: "C", text: "Tính toán tiền lương và chế độ cho nhân viên", englishText: "Calculate the wages of employees" },

  // Vòng 7 (Câu 37–42)
  { id: "IP60-37", order: 37, type: "R", text: "Kiểm tra chất lượng sản phẩm, linh kiện trước khi xuất xưởng", englishText: "Test the quality of parts before shipment" },
  { id: "IP60-38", order: 38, type: "I", text: "Nghiên cứu phương pháp dự báo thời tiết chính xác hơn", englishText: "Develop a way to better predict the weather" },
  { id: "IP60-39", order: 39, type: "A", text: "Viết kịch bản cho phim điện ảnh hoặc chương trình truyền hình", englishText: "Write scripts for movies or television shows" },
  { id: "IP60-40", order: 40, type: "S", text: "Hỗ trợ điều phối buổi sinh hoạt hoặc tư vấn tâm lý theo nhóm", englishText: "Help conduct a group therapy session" },
  { id: "IP60-41", order: 41, type: "E", text: "Đại diện bảo vệ quyền lợi cho khách hàng trong một vụ tranh chấp", englishText: "Represent a client in a lawsuit" },
  { id: "IP60-42", order: 42, type: "C", text: "Kiểm kê vật tư, hàng hóa bằng thiết bị chuyên dụng", englishText: "Inventory supplies using a hand-held computer" },

  // Vòng 8 (Câu 43–48)
  { id: "IP60-43", order: 43, type: "R", text: "Lắp đặt và sửa chữa các loại khóa cơ khí, khóa điện tử", englishText: "Repair and install locks" },
  { id: "IP60-44", order: 44, type: "I", text: "Làm việc nghiên cứu trong phòng thí nghiệm sinh học", englishText: "Work in a biology lab" },
  { id: "IP60-45", order: 45, type: "A", text: "Biểu diễn vũ đạo hoặc nhảy hiện đại trên sân khấu", englishText: "Perform jazz or tap dance" },
  { id: "IP60-46", order: 46, type: "S", text: "Chăm sóc và hướng dẫn trẻ nhỏ tại trường mầm non", englishText: "Take care of children at a day-care center" },
  { id: "IP60-47", order: 47, type: "E", text: "Tiếp thị và quảng bá một dòng sản phẩm thời trang mới", englishText: "Market a new line of clothing" },
  { id: "IP60-48", order: 48, type: "C", text: "Ghi nhận và theo dõi các khoản thanh toán định kỳ", englishText: "Record rent payments" },

  // Vòng 9 (Câu 49–54)
  { id: "IP60-49", order: 49, type: "R", text: "Thiết lập và vận hành máy móc để gia công sản phẩm", englishText: "Set up and operate machines to make products" },
  { id: "IP60-50", order: 50, type: "I", text: "Nghiên cứu tạo ra chất tạo ngọt lành mạnh thay thế đường", englishText: "Invent a replacement for sugar" },
  { id: "IP60-51", order: 51, type: "A", text: "Hát trong một ban nhạc hoặc nhóm biểu diễn", englishText: "Sing in a band" },
  { id: "IP60-52", order: 52, type: "S", text: "Giảng dạy một lớp học ở bậc trung học phổ thông", englishText: "Teach a high-school class" },
  { id: "IP60-53", order: 53, type: "E", text: "Tư vấn và bán sản phẩm tại trung tâm thương mại", englishText: "Sell merchandise at a department store" },
  { id: "IP60-54", order: 54, type: "C", text: "Quản lý và cập nhật hồ sơ tồn kho hàng hóa", englishText: "Keep inventory records" },

  // Vòng 10 (Câu 55–60)
  { id: "IP60-55", order: 55, type: "R", text: "Tham gia công tác phòng cháy chữa cháy và bảo vệ rừng", englishText: "Put out forest fires" },
  { id: "IP60-56", order: 56, type: "I", text: "Thực hiện xét nghiệm trong phòng thí nghiệm để chẩn đoán bệnh", englishText: "Do laboratory tests to identify diseases" },
  { id: "IP60-57", order: 57, type: "A", text: "Dựng phim và biên tập hậu kỳ video", englishText: "Edit movies" },
  { id: "IP60-58", order: 58, type: "S", text: "Hướng dẫn người khác tập luyện chế độ rèn luyện sức khỏe", englishText: "Teach an individual an exercise routine" },
  { id: "IP60-59", order: 59, type: "E", text: "Tổ chức và điều hành một chiến dịch truyền thông cộng đồng", englishText: "Operate a campaign" },
  { id: "IP60-60", order: 60, type: "C", text: "Phân loại, đóng dấu và điều phối văn thư cho một tổ chức", englishText: "Stamp, sort, and distribute mail for an organization" },
] as const;

export const RIASEC_QUESTION_BY_ID: ReadonlyMap<string, MiniIpQuestionItem> = new Map(
  RIASEC_QUESTIONS.map((item) => [item.id, item]),
);

/** Thang 5 mức điểm 0–4 theo tài liệu chấm điểm O*NET Interest Profiler (0..4 -> mỗi nhóm 0..40). */
export const RIASEC_ANSWERS = [
  { value: 0, label: "Rất không thích", englishLabel: "Strongly Dislike" },
  { value: 1, label: "Không thích", englishLabel: "Dislike" },
  { value: 2, label: "Phân vân", englishLabel: "Unsure" },
  { value: 3, label: "Thích", englishLabel: "Like" },
  { value: 4, label: "Rất thích", englishLabel: "Strongly Like" },
] as const;
