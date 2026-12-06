/**
 * SERVICE LAYER — Bộ đối chiếu chuẩn Ngành đào tạo Việt Nam (MOET Đại học 7xx & Cao đẳng 6xx/5xx)
 * <-> Nghề nghiệp O*NET-SOC 31.0 (923 nghề Scale ID = OI) + Hồ sơ RIASEC & So sánh ngành.
 *
 * Nguyên tắc:
 * 1. Phân biệt rõ bậc Đại học (Job Zone 4–5) và bậc Cao đẳng / Kỹ thuật thực hành (Job Zone 2–3).
 * 2. Loại trừ các dòng ghi chú hành chính không phải ngành đào tạo (VD: "Tuyển sinh theo đề án riêng...").
 * 3. Mọi mã O*NET-SOC đều thuộc tập 923 nghề chuẩn trong `trovio.nghe_nghiep_onet`.
 * 4. Hoàn toàn tất định (deterministic), không dùng AI sinh ngẫu nhiên hay suy đoán thiếu căn cứ.
 */
import type { Major, RiasecType } from "@/domain/types";
import type { MajorOccupationMappingRecord } from "@/domain/onet-riasec";
import { normalizeVi } from "@/lib/text";
import { VN_MAJOR_MAPPING_VERSION } from "@/domain/riasec-questions";

export type MajorEducationTier = "dai-hoc" | "cao-dang";

export interface MajorCrosswalkProfile {
  familyKey: string;
  familyLabel: string;
  riasec: [RiasecType, RiasecType, RiasecType];
  cipRefs: string[];
  universityDirect: string[];
  collegeDirect: string[];
  extended: string[];
  pros: string[];
  cons: string[];
  specialAdmissionNotes?: string;
}

interface CrosswalkRule extends MajorCrosswalkProfile {
  /** Khớp theo cụm từ đã khử dấu, viết thường trong tên ngành */
  keywords?: readonly string[];
  /** Khớp theo 4 chữ số ngành cấp III Bộ GD&ĐT (bỏ chữ số bậc 7/6/5 ở đầu) */
  sector4?: readonly string[];
  /** Khớp theo 2 chữ số lĩnh vực Bộ GD&ĐT */
  sector2?: readonly string[];
}

const NON_MAJOR_PATTERNS = [
  "tuyen sinh theo de an rieng",
  "chua phan nganh",
  "chuong trinh chung",
  "xet tuyen chung",
  "nhom nganh chung",
];

/** Kiểm tra xem bản ghi có phải là tên ngành đào tạo thực sự hay chỉ là ghi chú tuyển sinh chung. */
export function isAuthenticMajorRecord(major: Pick<Major, "name" | "code">): boolean {
  const norm = normalizeVi(major.name || "")
    .toLowerCase()
    .replace(/[^a-z0-9\s]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (!norm || norm.length < 2 || /^\d+$/.test(norm)) return false;
  return !NON_MAJOR_PATTERNS.some((pat) => norm.includes(pat));
}

/** Xác định bậc đào tạo của ngành dựa trên mã ngành chuẩn (7xx vs 6xx/5xx), tên ngành và tập trường đào tạo. */
export function resolveMajorEducationTier(
  major: Pick<Major, "code" | "name">,
  options?: { onlyCollegeSchools?: boolean },
): MajorEducationTier {
  const digits = String(major.code ?? "").trim().replace(/\D/g, "");
  if (/^[56]\d{6}$/.test(digits)) return "cao-dang";
  if (/^7\d{6}$/.test(digits)) return "dai-hoc";
  const normName = normalizeVi(major.name || "").toLowerCase();
  if (/\b(cao dang|trung cap|nghe)\b/.test(normName)) return "cao-dang";
  if (options?.onlyCollegeSchools) return "cao-dang";
  return "dai-hoc";
}

const SPECIFIC_RULES: readonly CrosswalkRule[] = [
  // ==================== 1. MÁY TÍNH, DỮ LIỆU, AI, AN NINH MẠNG & VI MẠCH ====================
  {
    familyKey: "ai-data-science",
    familyLabel: "Trí tuệ nhân tạo & Khoa học dữ liệu",
    keywords: [
      "tri tue nhan tao",
      "khoa hoc du lieu",
      "phan tich du lieu",
      "ky thuat du lieu",
      "hoc may",
      "data science",
      "artificial intelligence",
      "big data",
    ],
    sector4: ["480107"],
    riasec: ["I", "C", "R"],
    cipRefs: ["11.0102", "30.7001"],
    universityDirect: ["15-2051.00", "15-1221.00", "15-2051.01", "15-1243.00"],
    collegeDirect: ["15-2051.01", "15-1242.00", "15-1251.00"],
    extended: ["15-1252.00", "15-2031.00", "15-2041.00"],
    pros: [
      "Nhu cầu nhân lực phân tích dữ liệu, AI và tự động hóa tăng mạnh trong tài chính, thương mại và sản xuất.",
      "Lộ trình phát triển chuyên sâu rõ ràng: Data Analyst, Data Engineer, Machine Learning Engineer, AI Researcher.",
      "Khả năng làm việc từ xa và tham gia các dự án công nghệ toàn cầu thuận lợi nếu tốt ngoại ngữ.",
    ],
    cons: [
      "Đòi hỏi nền tảng Toán cao cấp (Xác suất thống kê, Đại số tuyến tính, Giải tích) và tư duy thuật toán vững.",
      "Công nghệ cập nhật liên tục, yêu cầu tự học và thực hành dự án dữ liệu thực tế xuyên suốt quá trình học.",
    ],
  },
  {
    familyKey: "cyber-security",
    familyLabel: "An toàn thông tin & An ninh mạng",
    keywords: [
      "an toan thong tin",
      "an ninh mang",
      "an toan khong gian mang",
      "an toan khong gian so",
      "an toan du lieu",
      "cyber security",
    ],
    sector4: ["480202"],
    riasec: ["I", "C", "R"],
    cipRefs: ["11.1003"],
    universityDirect: ["15-1212.00", "15-1299.05", "15-1299.04", "15-1299.06"],
    collegeDirect: ["15-1212.00", "15-1244.00", "15-1231.00"],
    extended: ["15-1241.00", "11-3021.00"],
    pros: [
      "Lĩnh vực trọng yếu bảo vệ hạ tầng số ngân hàng, chính phủ điện tử, viễn thông và doanh nghiệp công nghệ.",
      "Đầu ra chuyên biệt với các vị trí SOC Analyst, Pentester, Kỹ sư bảo mật hệ thống và Điều tra số.",
      "Hệ thống chứng chỉ nghề nghiệp quốc tế rõ ràng giúp khẳng định năng lực chuyên môn.",
    ],
    cons: [
      "Áp lực trách nhiệm cao khi giám sát, ứng cứu sự cố bảo mật hệ thống trực tuyến.",
      "Cần nắm chắc đồng thời kiến trúc mạng, hệ điều hành, lập trình hệ thống và mật mã học.",
    ],
  },
  {
    familyKey: "semiconductor-computer-eng",
    familyLabel: "Vi mạch bán dẫn, Kỹ thuật máy tính & IoT",
    keywords: [
      "vi mach",
      "ban dan",
      "ky thuat may tinh",
      "he thong nhung",
      "iot",
      "internet van vat",
      "phan cung may tinh",
    ],
    riasec: ["R", "I", "C"],
    cipRefs: ["14.0901", "14.1001"],
    universityDirect: ["17-2061.00", "17-2072.00", "17-2199.06", "15-1299.08"],
    collegeDirect: ["51-9141.00", "17-3023.00", "49-2011.00"],
    extended: ["15-1252.00", "17-2199.09"],
    pros: [
      "Đón đầu chiến lược phát triển công nghiệp vi mạch bán dẫn, thiết bị thông minh và phần cứng nhúng tại Việt Nam.",
      "Kết hợp vững chắc giữa tư duy phần cứng điện tử và lập trình hệ thống cấp thấp.",
      "Cơ hội làm việc tại các tập đoàn R&D thiết kế chip, sản xuất điện tử công nghệ cao trong và ngoài nước.",
    ],
    cons: [
      "Khối lượng kiến thức vật lý bán dẫn, mạch số, vi xử lý và ngôn ngữ mô tả phần cứng khá nặng.",
      "Phụ thuộc nhiều vào phòng thí nghiệm thực hành, công cụ EDA chuyên dụng và tiếng Anh kỹ thuật.",
    ],
  },
  {
    familyKey: "software-cs-it",
    familyLabel: "Công nghệ thông tin, Kỹ thuật phần mềm & Khoa học máy tính",
    keywords: [
      "cong nghe thong tin",
      "ky thuat phan mem",
      "khoa hoc may tinh",
      "he thong thong tin",
      "mang may tinh",
      "truyen thong du lieu",
      "tin hoc ung dung",
      "ung dung phan mem",
      "lap trinh",
      "phat trien phan mem",
      "thiet ke web",
      "game",
      "cntt",
    ],
    sector4: ["4801", "4802"],
    sector2: ["48"],
    riasec: ["I", "C", "R"],
    cipRefs: ["11.0701", "11.0101", "11.0801"],
    universityDirect: [
      "15-1252.00",
      "15-1211.00",
      "15-1221.00",
      "15-1241.00",
      "15-1253.00",
      "15-1254.00",
      "15-1255.00",
      "15-1242.00",
    ],
    collegeDirect: [
      "15-1251.00",
      "15-1254.00",
      "15-1232.00",
      "15-1231.00",
      "15-1244.00",
      "15-1253.00",
      "15-1299.01",
    ],
    extended: ["11-3021.00", "15-1299.09", "15-1299.08", "15-1255.01"],
    pros: [
      "Phạm vi ứng dụng rộng khắp ở hầu hết các ngành kinh tế: phát triển phần mềm, web/mobile, hệ thống doanh nghiệp, kiểm thử QA.",
      "Nhiều trường Đại học và Cao đẳng trên cả nước đào tạo với đa dạng mức điểm chuẩn và học phí để lựa chọn.",
      "Dễ dàng xây dựng hồ sơ năng lực thực tế (portfolio, dự án mã nguồn) ngay từ khi còn ngồi trên ghế nhà trường.",
    ],
    cons: [
      "Mức độ cạnh tranh ở nhóm sinh viên mới ra trường cao, đòi hỏi kỹ năng thực hành code thực tế và ngoại ngữ tốt.",
      "Thời gian làm việc với máy tính kéo dài, cần khả năng tự giải quyết lỗi kỹ thuật và cập nhật công nghệ liên tục.",
    ],
  },

  // ==================== 2. TOÁN HỌC & THỐNG KÊ ====================
  {
    familyKey: "math-statistics",
    familyLabel: "Toán học, Toán ứng dụng & Thống kê",
    keywords: ["toan ung dung", "toan tin", "toan hoc", "toan kinh te", "thong ke", " dinh phi bao hiem", "actuary"],
    sector4: ["4601", "4602"],
    sector2: ["46"],
    riasec: ["I", "C", "R"],
    cipRefs: ["27.0101", "27.0501"],
    universityDirect: ["15-2021.00", "15-2041.00", "15-2031.00", "15-2011.00"],
    collegeDirect: ["43-9111.00", "15-2041.00"],
    extended: ["15-2051.00", "13-2099.01", "25-1022.00"],
    pros: [
      "Rèn luyện tư duy định lượng, mô hình hóa tối ưu và xác suất thống kê — nền tảng quý cho dữ liệu, tài chính định lượng và nghiên cứu.",
      "Khả năng chuyển đổi linh hoạt sang Khoa học dữ liệu, Phân tích rủi ro tài chính – bảo hiểm (Actuary) hoặc giảng dạy.",
    ],
    cons: [
      "Chương trình học mang tính trừu tượng cao, yêu cầu sự kiên trì và nền tảng Toán phổ thông thật sự vững.",
      "Cần chủ động trang bị thêm kỹ năng lập trình (Python, R, SQL) và kiến thức nghiệp vụ để mở rộng cơ hội doanh nghiệp.",
    ],
  },

  // ==================== 3. KINH TẾ, QUẢN TRỊ, TÀI CHÍNH, KẾ TOÁN, MARKETING, LOGISTICS ====================
  {
    familyKey: "accounting-auditing",
    familyLabel: "Kế toán, Kiểm toán & Thuế",
    keywords: ["ke toan", "kiem toan", "thue"],
    sector4: ["3403"],
    riasec: ["C", "E", "I"],
    cipRefs: ["52.0301"],
    universityDirect: ["13-2011.00", "13-2061.00", "13-2081.00", "13-2031.00", "13-2099.04"],
    collegeDirect: ["43-3031.00", "43-3051.00", "43-3021.00", "13-2082.00"],
    extended: ["11-3031.01", "13-1041.00"],
    pros: [
      "Bất kỳ doanh nghiệp, tổ chức hay cơ quan nhà nước nào cũng cần bộ phận kế toán – tài chính vận hành ổn định.",
      "Lộ trình nghề nghiệp và chứng chỉ chuyên môn (CPA, ACCA, đại lý thuế) minh bạch, càng nhiều kinh nghiệm càng có giá trị.",
      "Phù hợp cao với người cẩn thận, làm việc có quy trình, yêu thích số liệu chuẩn xác và tính tuân thủ.",
    ],
    cons: [
      "Áp lực tiến độ lớn vào các kỳ quyết toán quý, cuối năm tài chính và mùa kiểm toán.",
      "Cần thường xuyên cập nhật chuẩn mực kế toán, luật thuế mới và làm chủ phần mềm kế toán – ERP hiện đại.",
    ],
  },
  {
    familyKey: "finance-banking-insurance",
    familyLabel: "Tài chính, Ngân hàng, Đầu tư & Bảo hiểm",
    keywords: [
      "tai chinh",
      "ngan hang",
      "chung khoan",
      "dau tu",
      "bao hiem",
      "fintech",
      "cong nghe tai chinh",
      "tham dinh gia",
    ],
    sector4: ["3402"],
    riasec: ["C", "E", "I"],
    cipRefs: ["52.0801"],
    universityDirect: [
      "13-2051.00",
      "13-2041.00",
      "13-2072.00",
      "11-3031.00",
      "13-2054.00",
      "13-2053.00",
      "41-3031.00",
    ],
    collegeDirect: ["43-3071.00", "43-4131.00", "43-4011.00", "43-9041.00", "41-3021.00"],
    extended: ["11-3031.03", "13-2052.00", "13-2099.01"],
    pros: [
      "Cơ hội làm việc rộng tại ngân hàng thương mại, công ty chứng khoán, quỹ đầu tư, bảo hiểm và bộ phận tài chính doanh nghiệp.",
      "Môi trường làm việc chuyên nghiệp, chế độ đãi ngộ gắn liền hiệu quả phân tích và phát triển khách hàng.",
      "Xu hướng Fintech và ngân hàng số mở thêm nhiều vị trí giao thoa giữa tài chính và dữ liệu.",
    ],
    cons: [
      "Chịu áp lực chỉ tiêu kinh doanh (KPI) ở mảng tín dụng/quan hệ khách hàng hoặc áp lực biến động thị trường ở mảng đầu tư.",
      "Yêu cầu cao về đạo đức nghề nghiệp, kiểm soát rủi ro và kiến thức kinh tế vĩ mô.",
    ],
  },
  {
    familyKey: "marketing-ecommerce",
    familyLabel: "Marketing, Thương mại điện tử & Quảng cáo",
    keywords: [
      "marketing",
      "thuong mai dien tu",
      "quang cao",
      "thuong hieu",
      "kinh doanh so",
      "digital business",
      "ban hang",
      "thuong mai",
    ],
    riasec: ["E", "C", "A"],
    cipRefs: ["52.1401", "52.0208"],
    universityDirect: ["13-1161.00", "13-1161.01", "11-2021.00", "13-1199.06", "11-2011.00"],
    collegeDirect: ["13-1199.06", "41-3011.00", "41-1011.00", "41-2031.00", "43-4151.00"],
    extended: ["11-2022.00", "27-3031.00", "27-1026.00"],
    pros: [
      "Môi trường năng động, kết hợp hài hòa giữa sự sáng tạo nội dung, thấu hiểu tâm lý khách hàng và phân tích dữ liệu số.",
      "Thương mại điện tử và kinh tế số tăng trưởng nhanh giúp nhu cầu tuyển dụng rộng từ doanh nghiệp vừa và nhỏ tới tập đoàn lớn.",
      "Kết quả công việc đo lường trực quan, cơ hội thăng tiến nhanh theo năng lực triển khai chiến dịch thực tế.",
    ],
    cons: [
      "Xu hướng nền tảng số, thuật toán quảng cáo và thị hiếu người tiêu dùng thay đổi rất nhanh.",
      "Thường xuyên chịu áp lực về doanh số chuyển đổi (ROI/KPI) và tiến độ chiến dịch.",
    ],
  },
  {
    familyKey: "logistics-supply-chain-customs",
    familyLabel: "Logistics, Quản lý chuỗi cung ứng & Hải quan",
    keywords: [
      "logistics",
      "chuoi cung ung",
      "hai quan",
      "xuat nhap khau",
      "giao nhan",
      "kho hang",
      "cang",
      "kinh te van tai",
    ],
    sector4: ["5106"],
    riasec: ["C", "E", "I"],
    cipRefs: ["52.0203"],
    universityDirect: ["13-1081.00", "13-1081.01", "13-1081.02", "11-3071.04", "13-1041.08", "13-1023.00"],
    collegeDirect: ["43-5011.01", "43-5011.00", "13-1041.08", "43-5071.00", "43-5061.00", "11-3071.00"],
    extended: ["53-1043.00", "43-3061.00"],
    pros: [
      "Gắn liền với kim ngạch xuất nhập khẩu, sản xuất công nghiệp và mạng lưới phân phối thương mại điện tử của Việt Nam.",
      "Nhiều vị trí nghiệp vụ rõ ràng: Mua hàng (Purchasing), Xuất nhập khẩu, Khai báo hải quan, Điều phối kho vận, Chuỗi cung ứng.",
    ],
    cons: [
      "Công việc thực tế đòi hỏi xử lý chứng từ tỉ mỉ, phối hợp đa múi giờ với hãng tàu, cảng bãi và đối tác quốc tế.",
      "Cần ngoại ngữ thương mại tốt và khả năng giải quyết nhanh các sự cố chậm chuyến, thông quan hàng hóa.",
    ],
  },
  {
    familyKey: "hr-office-public-admin",
    familyLabel: "Quản trị nhân lực, Hành chính văn phòng & Quản lý công",
    keywords: [
      "quan tri nhan luc",
      "nhan su",
      "quan he lao dong",
      "quan tri van phong",
      "hanh chinh",
      "van thu",
      "luu tru",
      "quan ly nha nuoc",
      "quan ly cong",
      "chinh sach cong",
    ],
    sector4: ["3404", "3203"],
    riasec: ["E", "C", "S"],
    cipRefs: ["52.1001", "44.0401"],
    universityDirect: ["13-1071.00", "11-3121.00", "13-1151.00", "13-1141.00", "13-1075.00", "11-3012.00"],
    collegeDirect: ["43-4161.00", "43-6014.00", "43-6011.00", "43-1011.00", "43-4071.00", "43-9061.00"],
    extended: ["13-1111.00", "25-4011.00"],
    pros: [
      "Đóng vai trò nòng cốt trong xây dựng đội ngũ, văn hóa tổ chức, chế độ đãi ngộ và vận hành hành chính mọi cơ quan, doanh nghiệp.",
      "Phù hợp với người có kỹ năng lắng nghe, giao tiếp khéo léo, tổ chức hồ sơ ngăn nắp và nắm vững luật lao động.",
    ],
    cons: [
      "Thường đứng ở vị trí dung hòa lợi ích giữa người lao động và ban lãnh đạo tổ chức.",
      "Đòi hỏi sự chuẩn xác cao về quy định pháp lý lao động, bảo hiểm xã hội và bảo mật thông tin nhân sự.",
    ],
  },
  {
    familyKey: "tourism-hospitality-culinary",
    familyLabel: "Du lịch, Khách sạn, Nhà hàng & Nghệ thuật ẩm thực",
    keywords: [
      "du lich",
      "lu hanh",
      "huong dan du lich",
      "khach san",
      "nha hang",
      "am thuc",
      "che bien mon an",
      "lam banh",
      "pha che",
      "buong phong",
      "le tan",
      "su kien",
      "giai tri",
    ],
    sector4: ["8101", "8102"],
    sector2: ["81"],
    riasec: ["E", "S", "C"],
    cipRefs: ["52.0901", "12.0503"],
    universityDirect: ["11-9081.00", "11-9051.00", "13-1121.00", "41-3041.00", "11-9072.00"],
    collegeDirect: [
      "39-7011.00",
      "43-4081.00",
      "35-1011.00",
      "35-2014.00",
      "41-3041.00",
      "39-6012.00",
      "43-4181.00",
      "51-3011.00",
    ],
    extended: ["35-1012.00", "37-1011.00", "43-4051.00"],
    pros: [
      "Ngành kinh tế dịch vụ giàu trải nghiệm thực tế, giao lưu văn hóa rộng mở tại các trung tâm du lịch – nghỉ dưỡng.",
      "Chú trọng kỹ năng thực hành nghề nghiệp sớm, sinh viên có nhiều cơ hội thực tập hưởng lương tại hệ thống khách sạn, lữ hành.",
    ],
    cons: [
      "Đặc thù làm việc theo ca, thường bận rộn nhất vào dịp lễ, Tết và mùa cao điểm du lịch.",
      "Yêu cầu cao về ngoại ngữ giao tiếp, tác phong dịch vụ chuẩn mực và sức bền thể chất.",
    ],
  },
  {
    familyKey: "economics-international-business",
    familyLabel: "Quản trị kinh doanh, Kinh doanh quốc tế & Kinh tế học",
    keywords: [
      "quan tri kinh doanh",
      "kinh doanh quoc te",
      "kinh te doi ngoai",
      "thuong mai quoc te",
      "kinh te hoc",
      "kinh te phat trien",
      "kinh te dau tu",
      "kinh te chinh tri",
      "kinh te so",
      "bat dong san",
      "khoi nghiep",
      "quan ly du an",
      "kinh doanh",
      "kinh te",
    ],
    sector4: ["3401", "3101"],
    sector2: ["34"],
    riasec: ["E", "C", "I"],
    cipRefs: ["52.0201", "52.1101", "45.0601"],
    universityDirect: [
      "13-1111.00",
      "11-1021.00",
      "13-1082.00",
      "19-3011.00",
      "11-2022.00",
      "11-9141.00",
      "41-9022.00",
    ],
    collegeDirect: [
      "41-1012.00",
      "13-1022.00",
      "43-4051.00",
      "41-3091.00",
      "41-9022.00",
      "43-4151.00",
    ],
    extended: ["11-1011.00", "13-1161.00", "13-2051.00"],
    pros: [
      "Cung cấp bức tranh toàn diện về vận hành doanh nghiệp, chiến lược thị trường, thương mại quốc tế và phân tích kinh tế.",
      "Linh hoạt lựa chọn hướng chuyên sâu sau khi vào học: Phát triển kinh doanh, Tư vấn quản trị, Xuất nhập khẩu, Quản lý dự án, Bất động sản.",
    ],
    cons: [
      "Kiến thức nền rộng nên sinh viên cần chủ động chọn một mảng chuyên môn sâu (Sales, Marketing, Tài chính, Chuỗi cung ứng...) để tránh dàn trải.",
      "Số lượng cử nhân tốt nghiệp hàng năm lớn, lợi thế thuộc về người có ngoại ngữ tốt và kinh nghiệm thực tập sớm.",
    ],
  },

  // ==================== 4. Y DƯỢC & CHĂM SÓC SỨC KHỎE ====================
  {
    familyKey: "dentistry",
    familyLabel: "Răng – Hàm – Mặt & Kỹ thuật phục hình răng",
    keywords: ["rang ham mat", "nha khoa", "phuc hinh rang"],
    sector4: ["7205"],
    riasec: ["I", "R", "S"],
    cipRefs: ["51.0401", "51.0603"],
    universityDirect: ["29-1021.00", "29-1022.00", "29-1023.00", "29-1024.00"],
    collegeDirect: ["51-9081.00", "29-1292.00", "31-9091.00"],
    extended: ["29-1215.00"],
    pros: [
      "Chuyên ngành y khoa kết hợp tinh tế giữa chẩn đoán lâm sàng, kỹ năng thủ thuật khéo léo và thẩm mỹ nha khoa.",
      "Nhu cầu chăm sóc, chỉnh nha và phục hình răng miệng tăng đều ở cả hệ thống bệnh viện lẫn phòng khám chuyên khoa.",
    ],
    cons: [
      "Thời gian đào tạo bác sĩ Răng – Hàm – Mặt dài (thường 6 năm), điểm chuẩn và học phí thuộc nhóm cao.",
      "Đòi hỏi độ tỉ mỉ, chính xác tay nghề rất cao và tuân thủ nghiêm ngặt quy trình kiểm soát nhiễm khuẩn.",
    ],
    specialAdmissionNotes: "Áp dụng ngưỡng đảm bảo chất lượng đầu vào khối ngành Sức khỏe của Bộ GD&ĐT.",
  },
  {
    familyKey: "pharmacy",
    familyLabel: "Dược học & Kỹ thuật dược",
    keywords: ["duoc hoc", "duoc si", "hoa duoc", "ky thuat duoc", "duoc"],
    sector4: ["7202"],
    riasec: ["I", "C", "S"],
    cipRefs: ["51.2001", "51.0805"],
    universityDirect: ["29-1051.00", "19-1042.00", "19-2031.00", "13-1041.07"],
    collegeDirect: ["29-2052.00", "31-9095.00", "19-4031.00", "19-4099.01"],
    extended: ["11-9121.01", "41-4011.00"],
    pros: [
      "Đầu ra đa dạng: Dược lâm sàng bệnh viện, nghiên cứu – kiểm nghiệm thuốc (QA/QC), sản xuất dược phẩm, đăng ký thuốc (RA) và hệ thống nhà thuốc.",
      "Môi trường làm việc sạch sẽ, chuẩn mực, phù hợp với người cẩn trọng và yêu thích Hóa – Sinh.",
    ],
    cons: [
      "Khối lượng kiến thức Hóa hữu cơ, Hóa dược, Dược lý và Kiểm nghiệm dày, đòi hỏi trí nhớ hệ thống và thực hành phòng thí nghiệm chuẩn xác.",
      "Hoạt động hành nghề chịu sự quản lý chặt chẽ của quy chế chuyên môn ngành Y tế.",
    ],
    specialAdmissionNotes: "Áp dụng ngưỡng đảm bảo chất lượng đầu vào khối ngành Sức khỏe theo quy định Bộ GD&ĐT.",
  },
  {
    familyKey: "nursing-midwifery",
    familyLabel: "Điều dưỡng, Hộ sinh & Chăm sóc sức khỏe",
    keywords: ["dieu duong", "ho sinh", "cham soc suc khoe", "cham soc sac dep", "tham my"],
    sector4: ["7203"],
    riasec: ["S", "I", "C"],
    cipRefs: ["51.3801", "51.3901"],
    universityDirect: ["29-1141.00", "29-1141.01", "29-1141.03", "29-1161.00", "29-1171.00"],
    collegeDirect: ["29-2061.00", "29-1141.00", "29-9099.01", "31-1131.00", "31-9092.00", "39-5094.00"],
    extended: ["11-9111.00", "21-1094.00"],
    pros: [
      "Nhu cầu tuyển dụng rất lớn và ổn định tại hệ thống bệnh viện công – tư, trung tâm y tế và chương trình hợp tác điều dưỡng quốc tế.",
      "Giá trị nhân văn sâu sắc, trực tiếp theo dõi và đồng hành phục hồi sức khỏe cho người bệnh mỗi ngày.",
    ],
    cons: [
      "Công việc vất vả, thường có lịch trực đêm theo ca kíp và đòi hỏi sự kiên nhẫn, đồng cảm cao với bệnh nhân.",
      "Cần rèn luyện thể lực bền bỉ và kỹ năng xử lý tình huống lâm sàng bình tĩnh, chuẩn quy trình.",
    ],
    specialAdmissionNotes: "Áp dụng ngưỡng đảm bảo chất lượng đầu vào đối với các ngành cấp chứng chỉ hành nghề khám chữa bệnh.",
  },
  {
    familyKey: "medical-tech-rehab-nutrition",
    familyLabel: "Kỹ thuật xét nghiệm, Hình ảnh y học, Phục hồi chức năng & Dinh dưỡng",
    keywords: [
      "xet nghiem y hoc",
      "hinh anh y hoc",
      "phuc hoi chuc nang",
      "vat ly tri lieu",
      "hoat dong tri lieu",
      "am ngu tri lieu",
      "khuc xa nhan khoa",
      "dinh duong",
      "y te cong cong",
      "quan ly benh vien",
      "y sinh",
    ],
    sector4: ["7204", "7206", "7207"],
    riasec: ["I", "S", "R"],
    cipRefs: ["51.1005", "51.0911", "51.2308"],
    universityDirect: [
      "29-2011.00",
      "29-2034.00",
      "29-1123.00",
      "29-1122.00",
      "29-1031.00",
      "19-1041.00",
      "11-9111.00",
      "17-2031.00",
    ],
    collegeDirect: [
      "29-2012.00",
      "29-2034.00",
      "31-2021.00",
      "31-2011.00",
      "29-2051.00",
      "29-2081.00",
      "49-9062.00",
    ],
    extended: ["29-1041.00", "21-1091.00", "29-9021.00"],
    pros: [
      "Trụ cột cận lâm sàng và phục hồi chức năng hiện đại giúp chẩn đoán chính xác và nâng cao chất lượng sống cho người bệnh.",
      "Thời gian đào tạo gọn hơn bác sĩ đa khoa (4 năm bậc Đại học, 3 năm bậc Cao đẳng), tiếp cận thiết bị y sinh công nghệ cao.",
    ],
    cons: [
      "Yêu cầu tuân thủ tuyệt đối an toàn sinh học, an toàn bức xạ và độ chính xác của quy trình kỹ thuật.",
    ],
    specialAdmissionNotes: "Một số ngành thuộc nhóm Sức khỏe áp dụng ngưỡng điểm sàn theo quy định hằng năm của Bộ GD&ĐT.",
  },
  {
    familyKey: "medicine-clinical",
    familyLabel: "Y khoa, Y học cổ truyền & Y học dự phòng",
    keywords: ["y khoa", "y da khoa", "y hoc co truyen", "y hoc du phong", "bac si", "y si"],
    sector4: ["7201"],
    sector2: ["72"],
    riasec: ["I", "S", "R"],
    cipRefs: ["51.1201"],
    universityDirect: [
      "29-1215.00",
      "29-1216.00",
      "29-1221.00",
      "29-1214.00",
      "29-1229.05",
      "29-1291.00",
    ],
    collegeDirect: ["29-1291.00", "29-2042.00", "31-9092.00", "31-9011.00"],
    extended: ["29-1218.00", "29-1212.00", "19-1042.00"],
    pros: [
      "Nghề nghiệp cao quý, được xã hội tin cậy và có vai trò trực tiếp cứu chữa, bảo vệ sức khỏe cộng đồng.",
      "Nền tảng chuyên môn sâu chắc, cơ hội phát triển dài hạn thành bác sĩ chuyên khoa, giảng viên hoặc nhà nghiên cứu y học.",
    ],
    cons: [
      "Lộ trình học tập và thực hành bệnh viện dài nhất (6 năm đại học + thực hành cấp chứng chỉ/nội trú), chi phí và cường độ học rất cao.",
      "Áp lực trách nhiệm sinh mạng, lịch trực bệnh viện dày đòi hỏi bản lĩnh tâm lý vững vàng và lòng yêu nghề thực sự.",
    ],
    specialAdmissionNotes: "Áp dụng ngưỡng đảm bảo chất lượng đầu vào cao của Bộ GD&ĐT cho khối ngành Sức khỏe.",
  },

  // ==================== 5. GIÁO DỤC & SƯ PHẠM ====================
  {
    familyKey: "early-elementary-edu",
    familyLabel: "Giáo dục Mầm non, Giáo dục Tiểu học & Giáo dục Đặc biệt",
    keywords: ["mam non", "tieu hoc", "giao duc dac biet"],
    sector4: ["140201", "140202", "140203"],
    riasec: ["S", "A", "C"],
    cipRefs: ["13.1202", "13.1210"],
    universityDirect: ["25-2011.00", "25-2012.00", "25-2021.00", "25-2056.00", "11-9031.00"],
    collegeDirect: ["25-2011.00", "25-2012.00", "25-9042.00", "25-2051.00"],
    extended: ["21-1012.00", "25-9031.00"],
    pros: [
      "Nhu cầu tuyển dụng giáo viên mầm non và tiểu học luôn ở mức cao tại cả trường công lập, tư thục và song ngữ quốc tế.",
      "Chính sách hỗ trợ học phí và sinh hoạt phí cho sinh viên sư phạm theo quy định hiện hành của Nhà nước.",
    ],
    cons: [
      "Đòi hỏi tình yêu thương trẻ nhỏ, sự kiên nhẫn cao, kỹ năng tổ chức hoạt động sư phạm và năng khiếu đàn, hát, mỹ thuật cơ bản.",
    ],
    specialAdmissionNotes: "Áp dụng ngưỡng điểm sàn khối ngành Đào tạo giáo viên; ngành Giáo dục Mầm non thường kết hợp thi năng khiếu.",
  },
  {
    familyKey: "teacher-education",
    familyLabel: "Sư phạm bộ môn, Quản lý giáo dục & Công nghệ giáo dục",
    keywords: ["su pham", "giao duc", "giang day", "huan luyen the thao"],
    sector4: ["1401", "1402"],
    sector2: ["14"],
    riasec: ["S", "I", "A"],
    cipRefs: ["13.1205", "13.0401"],
    universityDirect: [
      "25-2031.00",
      "25-2022.00",
      "25-9031.00",
      "11-9032.00",
      "21-1012.00",
      "25-3011.00",
    ],
    collegeDirect: ["25-2032.00", "25-9042.00", "25-3021.00", "27-2022.00"],
    extended: ["25-1081.00", "11-9033.00", "25-3041.00"],
    pros: [
      "Môi trường làm việc văn minh, ổn định, gắn bó với tri thức và truyền cảm hứng phát triển cho thế hệ trẻ.",
      "Mở rộng cơ hội sang công nghệ giáo dục (EdTech), thiết kế chương trình đào tạo, tư vấn học đường và trung tâm bồi dưỡng.",
    ],
    cons: [
      "Chỉ tiêu biên chế công lập phân bổ theo từng địa phương và từng môn học theo giai đoạn.",
      "Yêu cầu năng lực diễn đạt mạch lạc, nghiệp vụ sư phạm vững và liên tục đổi mới phương pháp giảng dạy.",
    ],
    specialAdmissionNotes: "Áp dụng ngưỡng đảm bảo chất lượng đầu vào riêng của Bộ GD&ĐT đối với nhóm ngành Đào tạo giáo viên.",
  },

  // ==================== 6. KỸ THUẬT, CƠ KHÍ, Ô TÔ, ĐIỆN – ĐIỆN TỬ, XÂY DỰNG, KIẾN TRÚC ====================
  {
    familyKey: "automotive-transport-mech",
    familyLabel: "Công nghệ kỹ thuật Ô tô, Cơ khí động lực, Tàu thủy & Hàng không",
    keywords: [
      "o to",
      "co khi dong luc",
      "tau thuy",
      "hang hai",
      "hang khong",
      "khai thac van tai",
      "dieu khien tau bien",
      "duong sat",
      "metro",
    ],
    sector4: ["510205", "520116", "520120", "8401"],
    sector2: ["84"],
    riasec: ["R", "I", "C"],
    cipRefs: ["15.0803", "47.0604"],
    universityDirect: ["17-2141.02", "17-2141.00", "17-2011.00", "17-2121.00", "53-2011.00"],
    collegeDirect: [
      "49-3023.00",
      "17-3027.01",
      "49-2096.00",
      "49-3021.00",
      "49-3031.00",
      "49-3011.00",
      "53-5031.00",
    ],
    extended: ["53-5021.00", "53-2021.00", "41-9031.00"],
    pros: [
      "Thị trường ô tô (đặc biệt xe điện, xe hybrid), bảo dưỡng kỹ thuật, hàng hải và hạ tầng giao thông phát triển sôi động.",
      "Kỹ năng nghề thực tế rõ ràng: chẩn đoán điện – điện tử ô tô, thiết kế hệ thống truyền động, đăng kiểm, quản lý dịch vụ kỹ thuật.",
    ],
    cons: [
      "Thường xuyên làm việc trực tiếp với máy móc, xưởng dịch vụ kỹ thuật và tiêu chuẩn an toàn vận hành nghiêm ngặt.",
      "Công nghệ xe điện, pin và điều khiển tự hành thay đổi nhanh, đòi hỏi đọc hiểu tốt tài liệu kỹ thuật tiếng Anh.",
    ],
  },
  {
    familyKey: "electrical-automation-mechatronics",
    familyLabel: "Điện – Điện tử, Tự động hóa, Cơ điện tử & Điện lạnh",
    keywords: [
      "dien cong nghiep",
      "dien tu",
      "vien thong",
      "tu dong hoa",
      "dieu khien",
      "co dien tu",
      "robot",
      "may lanh",
      "dieu hoa khong khi",
      "ky thuat nhiet",
      "nang luong tai tao",
      "thuy dien",
      "dien mặt troi",
      "ky thuat dien",
    ],
    sector4: ["5103", "5202"],
    riasec: ["R", "I", "C"],
    cipRefs: ["14.1001", "15.0406"],
    universityDirect: [
      "17-2071.00",
      "17-2072.00",
      "17-2199.05",
      "17-2199.08",
      "17-2199.03",
      "17-2199.11",
    ],
    collegeDirect: [
      "17-3023.00",
      "17-3024.00",
      "49-2094.00",
      "49-9021.00",
      "47-2111.00",
      "49-2022.00",
      "17-3024.01",
      "49-2095.00",
    ],
    extended: ["51-8012.00", "51-8013.00", "11-9041.00"],
    pros: [
      "Xương sống của mọi nhà máy sản xuất thông minh, khu công nghiệp FDI, hệ thống điện quốc gia, tòa nhà và viễn thông.",
      "Tỷ lệ có việc làm ngay sau tốt nghiệp ở cả bậc Kỹ sư Đại học lẫn Kỹ thuật viên Cao đẳng luôn thuộc nhóm dẫn đầu.",
    ],
    cons: [
      "Yêu cầu tư duy logic kỹ thuật chặt chẽ, tuân thủ tuyệt đối quy chuẩn an toàn điện và an toàn công nghiệp.",
    ],
  },
  {
    familyKey: "mechanical-manufacturing-welding",
    familyLabel: "Cơ khí, Chế tạo máy, Gia công CNC, Hàn & Kỹ thuật công nghiệp",
    keywords: [
      "co khi",
      "che tao may",
      "cat got kim loai",
      "cnc",
      "khuon mau",
      "han",
      "ky thuat cong nghiep",
      "quan ly cong nghiep",
      "bao tri he thong",
      "det may",
      "cong nghe may",
      "da giay",
    ],
    sector4: ["5102", "5201", "5402"],
    riasec: ["R", "I", "C"],
    cipRefs: ["14.1901", "48.0501"],
    universityDirect: [
      "17-2141.00",
      "17-2112.00",
      "17-2112.03",
      "11-3051.00",
      "17-2131.00",
    ],
    collegeDirect: [
      "17-3027.00",
      "49-9041.00",
      "51-9162.00",
      "51-9161.00",
      "51-4041.00",
      "51-4121.00",
      "51-4111.00",
      "17-3013.00",
      "51-6092.00",
    ],
    extended: ["11-3051.01", "51-1011.00", "17-3026.00"],
    pros: [
      "Nền tảng thiết yếu của ngành công nghiệp chế biến – chế tạo, gia công chính xác, khuôn mẫu và quản lý sản xuất.",
      "Cơ hội việc làm rộng tại các tập đoàn sản xuất công nghiệp trong nước, khu công nghiệp FDI và chương trình kỹ sư/kỹ thuật viên quốc tế.",
    ],
    cons: [
      "Cần làm chủ các phần mềm thiết kế mô phỏng CAD/CAM/CAE, đọc bản vẽ kỹ thuật và thực hành xưởng nghiêm túc.",
    ],
  },
  {
    familyKey: "architecture-civil-construction",
    familyLabel: "Kiến trúc, Kỹ thuật Xây dựng, Giao thông & Quản lý đô thị",
    keywords: [
      "kien truc",
      "quy hoach",
      "xay dung",
      "cau duong",
      "cong trinh",
      "cap thoat nuoc",
      "ha tang do thi",
      "kinh te xay dung",
      "quan ly xay dung",
      "trac dia",
      "ban do",
    ],
    sector4: ["5801", "5802", "5803", "5101"],
    sector2: ["58"],
    riasec: ["R", "I", "A"],
    cipRefs: ["04.0201", "14.0801"],
    universityDirect: [
      "17-1011.00",
      "17-2051.00",
      "17-2051.01",
      "11-9021.00",
      "13-1051.00",
      "19-3051.00",
      "17-1012.00",
      "17-1022.00",
    ],
    collegeDirect: [
      "17-3011.00",
      "17-3022.00",
      "47-1011.00",
      "47-4011.00",
      "17-3031.00",
      "13-1051.00",
    ],
    extended: ["17-2051.02", "27-1025.00"],
    pros: [
      "Gắn liền trực tiếp với phát triển hạ tầng giao thông, đô thị hóa, khu công nghiệp và không gian kiến trúc bền vững.",
      "Lựa chọn linh hoạt giữa mảng Thiết kế – Quy hoạch (BIM/CAD), Quản lý dự án – Dự toán chi phí hoặc Giám sát thi công hiện trường.",
    ],
    cons: [
      "Nhóm kỹ sư hiện trường đôi khi cần đi công tác theo dự án; nhóm kiến trúc đòi hỏi cả tư duy thẩm mỹ lẫn kết cấu kỹ thuật.",
    ],
  },
  {
    familyKey: "chemical-food-materials-mining",
    familyLabel: "Công nghệ Thực phẩm, Kỹ thuật Hóa học, Vật liệu, Dầu khí & Vật lý",
    keywords: [
      "cong nghe thuc pham",
      "dam bao chat luong va an toan thuc pham",
      "che bien thuy san",
      "hoa hoc",
      "ky thuat hoa",
      "vat lieu",
      "dau khi",
      "dia chat",
      "ky thuat mo",
      "hat nhan",
      "vat ly",
      "thien van",
      "khi tuong",
      "thuy van",
    ],
    sector4: ["5401", "4401", "4402", "5203", "5204", "5206", "5104", "5105"],
    sector2: ["44", "54"],
    riasec: ["I", "R", "C"],
    cipRefs: ["01.1001", "14.0701", "40.0501"],
    universityDirect: [
      "19-1012.00",
      "17-2041.00",
      "19-2031.00",
      "19-2032.00",
      "17-2131.00",
      "17-2171.00",
      "19-2042.00",
      "19-2012.00",
    ],
    collegeDirect: [
      "19-4013.00",
      "19-4031.00",
      "19-4099.01",
      "51-8091.00",
      "51-8093.00",
      "19-4043.00",
    ],
    extended: ["11-3051.01", "11-9121.00", "17-2151.00"],
    pros: [
      "Ứng dụng trực tiếp trong ngành chế biến thực phẩm – đồ uống, hóa mỹ phẩm, vật liệu mới, năng lượng và kiểm định chất lượng (QA/QC, R&D).",
      "Phù hợp với học sinh yêu thích thực nghiệm phòng thí nghiệm, nghiên cứu công thức sản phẩm và tiêu chuẩn chất lượng quốc tế.",
    ],
    cons: [
      "Cần nền tảng Hóa học – Sinh học – Vật lý vững và tuân thủ nghiêm ngặt quy trình an toàn hóa chất, vệ sinh thực phẩm.",
    ],
  },

  // ==================== 7. NGHỆ THUẬT, THIẾT KẾ, BÁO CHÍ & TRUYỀN THÔNG ====================
  {
    familyKey: "design-fine-arts-performing",
    familyLabel: "Thiết kế Đồ họa, Thời trang, Nội thất, Mỹ thuật & Nghệ thuật biểu diễn",
    keywords: [
      "thiet ke do hoa",
      "thiet ke thoi trang",
      "thiet ke noi that",
      "thiet ke cong nghiep",
      "my thuat",
      "hoi hoa",
      "dieu khac",
      "gom",
      "am nhac",
      "thanh nhac",
      "nhac cu",
      "dien anh",
      "san khau",
      "dao dien",
      "dien vien",
      "quay phim",
      "nhiep anh",
      "bien dao mua",
      "nghe thuat",
    ],
    sector4: ["2101", "2102", "2103", "2104"],
    sector2: ["21"],
    riasec: ["A", "E", "R"],
    cipRefs: ["50.0409", "50.0407", "50.0701"],
    universityDirect: [
      "27-1024.00",
      "27-1014.00",
      "27-1025.00",
      "27-1022.00",
      "27-1021.00",
      "27-1011.00",
      "27-1013.00",
      "27-2012.00",
      "27-2041.00",
    ],
    collegeDirect: [
      "27-1024.00",
      "27-1022.00",
      "27-1025.00",
      "27-4032.00",
      "27-4021.00",
      "27-4011.00",
      "27-2011.00",
      "27-2042.00",
    ],
    extended: ["15-1255.00", "15-1255.01", "27-1027.00"],
    pros: [
      "Phát huy tối đa cá tính sáng tạo, tư duy thị giác và thẩm mỹ trong kỷ nguyên truyền thông số, giải trí, game và thương hiệu.",
      "Cơ hội nghề nghiệp linh hoạt tại agency sáng tạo, studio thiết kế, công ty công nghệ hoặc làm việc tự do (freelance) toàn cầu.",
    ],
    cons: [
      "Đầu vào nhiều trường yêu cầu thi môn năng khiếu (Vẽ, Bố cục màu, Thanh nhạc, Biểu diễn...).",
      "Đòi hỏi bản lĩnh đón nhận phản hồi khách hàng, liên tục làm mới ý tưởng và thành thạo bộ công cụ thiết kế số.",
    ],
    specialAdmissionNotes: "Nhiều trường tổ chức thi tuyển kết hợp môn năng khiếu (khối H, V, N, S) theo đề án riêng.",
  },
  {
    familyKey: "journalism-media-pr",
    familyLabel: "Báo chí, Truyền thông đa phương tiện & Quan hệ công chúng (PR)",
    keywords: [
      "bao chi",
      "truyen thong",
      "quan he cong chung",
      "xuat ban",
      "bien tap",
      "san xuat chuong trinh",
    ],
    sector4: ["3201", "3202", "3204"],
    sector2: ["32"],
    riasec: ["A", "E", "S"],
    cipRefs: ["09.0401", "09.0902", "09.0702"],
    universityDirect: [
      "27-3031.00",
      "27-3023.00",
      "27-3041.00",
      "11-2032.00",
      "27-2012.03",
      "27-3043.00",
    ],
    collegeDirect: [
      "27-3031.00",
      "27-4032.00",
      "27-4011.00",
      "27-4012.00",
      "27-3011.00",
      "43-9031.00",
    ],
    extended: ["13-1161.00", "27-1024.00", "13-1121.00"],
    pros: [
      "Môi trường sôi nổi, kết nối rộng, làm chủ kỹ năng kể chuyện đa nền tảng (viết, video, podcast, sự kiện, truyền thông thương hiệu).",
      "Nhu cầu nhân sự truyền thông nội bộ, PR và sản xuất nội dung số hiện diện ở mọi tập đoàn, cơ quan báo chí và tổ chức.",
    ],
    cons: [
      "Nhịp độ công việc nhanh, đòi hỏi sự nhạy bén thông tin, bản lĩnh xử lý khủng hoảng truyền thông và đạo đức nghề nghiệp.",
    ],
  },

  // ==================== 8. LUẬT, NGÔN NGỮ, XÃ HỘI, TÂM LÝ & AN NINH ====================
  {
    familyKey: "law-legal-services",
    familyLabel: "Luật học, Luật Kinh tế, Luật Quốc tế & Dịch vụ pháp lý",
    keywords: ["luat", "phap ly", "phap luat", "kiem sat", "toa an"],
    sector4: ["3801", "3802"],
    sector2: ["38"],
    riasec: ["E", "C", "I"],
    cipRefs: ["22.0101", "22.0302"],
    universityDirect: [
      "23-1011.00",
      "23-1022.00",
      "13-1041.00",
      "23-1012.00",
      "23-1023.00",
      "11-9199.02",
    ],
    collegeDirect: ["23-2011.00", "43-6012.00", "43-4031.00", "23-2093.00"],
    extended: ["13-1041.07", "25-1112.00"],
    pros: [
      "Hành lang pháp lý ngày càng chặt chẽ giúp nhu cầu chuyên viên pháp chế doanh nghiệp, luật sư tư vấn, công chứng và cơ quan tư pháp luôn bền vững.",
      "Rèn luyện tư duy lập luận sắc bén, phân tích hợp đồng và bảo vệ quyền lợi hợp pháp trong giao dịch thương mại – dân sự.",
    ],
    cons: [
      "Khối lượng văn bản quy phạm pháp luật, án lệ lớn; muốn hành nghề luật sư/công chứng viên cần hoàn thành thêm khóa đào tạo nghề và tập sự.",
    ],
  },
  {
    familyKey: "foreign-languages-literature",
    familyLabel: "Ngôn ngữ nước ngoài, Biên – Phiên dịch & Văn học – Văn hóa",
    keywords: [
      "ngon ngu",
      "tieng anh",
      "tieng trung",
      "tieng nhat",
      "tieng han",
      "tieng phap",
      "tieng nga",
      "tieng duc",
      "bien phien dich",
      "van hoc",
      "han nom",
      "van hoa hoc",
      "dong phuong hoc",
      "viet nam hoc",
      "quoc te hoc",
      "quan he quoc te",
      "khu vuc hoc",
    ],
    sector4: ["2201", "2202", "2290", "3102", "3106"],
    sector2: ["22"],
    riasec: ["A", "S", "E"],
    cipRefs: ["16.0103", "45.0901"],
    universityDirect: [
      "27-3091.00",
      "25-1123.00",
      "25-1124.00",
      "25-3011.00",
      "19-3094.00",
      "27-3041.00",
    ],
    collegeDirect: [
      "27-3091.00",
      "39-7011.00",
      "43-6011.00",
      "43-4051.00",
      "25-3011.00",
    ],
    extended: ["11-2032.00", "27-3031.00", "13-1121.00"],
    pros: [
      "Cầu nối trực tiếp trong hội nhập quốc tế, doanh nghiệp FDI, ngoại giao, biên – phiên dịch, du lịch quốc tế và giảng dạy ngoại ngữ.",
      "Dễ dàng kết hợp thêm một kỹ năng thứ hai (Thương mại quốc tế, Nhân sự, Truyền thông, Du lịch) để nhân đôi lợi thế cạnh tranh.",
    ],
    cons: [
      "Chỉ giỏi ngoại ngữ đơn thuần dễ chịu cạnh tranh từ công cụ dịch thuật AI — cần trau dồi sâu văn hóa bản địa và kiến thức chuyên ngành đi kèm.",
    ],
  },
  {
    familyKey: "psychology-social-work-humanities",
    familyLabel: "Tâm lý học, Công tác xã hội, Xã hội học, Lịch sử & Triết học",
    keywords: [
      "tam ly",
      "cong tac xa hoi",
      "xa hoi hoc",
      "nhan hoc",
      "lich su",
      "triet hoc",
      "chinh tri hoc",
      "ton giao",
      "thu vien",
      "bao tang",
    ],
    sector4: ["3103", "3104", "3105", "7601"],
    sector2: ["31", "76"],
    riasec: ["S", "I", "A"],
    cipRefs: ["42.0101", "44.0701", "45.1101"],
    universityDirect: [
      "19-3033.00",
      "19-3034.00",
      "19-3032.00",
      "21-1014.00",
      "21-1021.00",
      "19-3041.00",
      "19-3093.00",
      "25-4022.00",
    ],
    collegeDirect: ["21-1093.00", "25-4031.00", "21-1094.00", "43-4061.00"],
    extended: ["21-1012.00", "11-9151.00", "19-4061.00"],
    pros: [
      "Nhu cầu tham vấn tâm lý học đường, chăm sóc sức khỏe tinh thần, tâm lý tổ chức – nhân sự và phát triển cộng đồng ngày càng được coi trọng.",
      "Rèn luyện khả năng thấu cảm, nghiên cứu hành vi con người và phân tích các vấn đề xã hội sâu sắc.",
    ],
    cons: [
      "Mảng tâm lý trị liệu/lâm sàng đòi hỏi quá trình học tập chuyên sâu, thực hành giám sát dài hạn và khả năng cân bằng cảm xúc cá nhân.",
    ],
  },
  {
    familyKey: "security-defense-fire",
    familyLabel: "An ninh, Cảnh sát, Quân sự & Phòng cháy chữa cháy",
    keywords: [
      "an ninh",
      "canh sat",
      "bien phong",
      "quan su",
      "chi huy",
      "hau can",
      "phong chay chua chay",
      "cuu nan",
      "trinh sat",
      "dieu tra hinh su",
    ],
    sector4: ["8601", "8602"],
    sector2: ["86"],
    riasec: ["R", "C", "E"],
    cipRefs: ["43.0107", "43.0203"],
    universityDirect: [
      "33-3021.00",
      "33-3021.06",
      "17-2111.02",
      "33-1012.00",
      "11-3013.01",
      "33-3051.04",
    ],
    collegeDirect: [
      "33-3051.00",
      "33-2011.00",
      "33-2021.00",
      "33-1021.00",
      "49-2098.00",
    ],
    extended: ["11-9161.00", "13-1199.07"],
    pros: [
      "Đào tạo bài bản bản lĩnh chính trị, kỷ luật, nghiệp vụ bảo vệ an ninh quốc gia, trật tự an toàn xã hội và phòng cháy chữa cháy.",
      "Chế độ đãi ngộ, học phí và phân công công tác thực hiện theo quy định riêng của khối trường Công an, Quân đội.",
    ],
    cons: [
      "Tiêu chuẩn sơ tuyển lý lịch, sức khỏe, thể lực rất khắt khe; môi trường rèn luyện kỷ luật nghiêm ngặt.",
    ],
    specialAdmissionNotes: "Yêu cầu qua vòng sơ tuyển sức khỏe, chính trị và bài thi đánh giá riêng của Bộ Công an / Bộ Quốc phòng.",
  },

  // ==================== 9. NÔNG LÂM, THỦY SẢN, THÚ Y, SINH HỌC & MÔI TRƯỜNG ====================
  {
    familyKey: "veterinary-animal-science",
    familyLabel: "Thú y, Chăn nuôi & Thú cưng",
    keywords: ["thu y", "chan nuoi", "benh hoc thuy san"],
    sector4: ["6401", "620105"],
    sector2: ["64"],
    riasec: ["I", "R", "S"],
    cipRefs: ["01.8001", "01.0901"],
    universityDirect: ["29-1131.00", "19-1011.00", "19-1023.00", "11-9013.00"],
    collegeDirect: ["29-2056.00", "31-9096.00", "45-2021.00", "39-2021.00"],
    extended: ["45-2011.00", "19-4012.00"],
    pros: [
      "Nhu cầu bác sĩ và kỹ thuật viên thú y tăng rất mạnh ở cả hai mảng: chăn nuôi công nghệ cao quy mô lớn và phòng khám thú cưng đô thị.",
      "Cơ hội làm việc rộng tại các tập đoàn thức ăn chăn nuôi, thuốc thú y đa quốc gia, trang trại chuẩn quốc tế hoặc mở phòng khám riêng.",
    ],
    cons: [
      "Thường tiếp xúc trực tiếp với vật nuôi, môi trường trang trại hoặc ca trực cấp cứu thú y; cần lòng yêu động vật và sức khỏe tốt.",
    ],
  },
  {
    familyKey: "biotech-biology",
    familyLabel: "Công nghệ sinh học & Sinh học ứng dụng",
    keywords: ["cong nghe sinh hoc", "sinh hoc", "vi sinh", "di truyen", "tin sinh hoc"],
    sector4: ["4201", "4202"],
    sector2: ["42"],
    riasec: ["I", "R", "C"],
    cipRefs: ["26.1201", "26.0101"],
    universityDirect: [
      "19-1029.02",
      "19-1022.00",
      "19-1021.00",
      "19-1029.01",
      "19-1029.04",
      "19-1029.03",
    ],
    collegeDirect: ["19-4021.00", "15-2099.01", "19-4099.01", "51-8099.01"],
    extended: ["17-2031.00", "19-1012.00", "29-2011.00"],
    pros: [
      "Ngành khoa học mũi nhọn ứng dụng trong y dược (vắc-xin, chẩn đoán phân tử), giống cây trồng – vật nuôi, thực phẩm lên men và môi trường.",
      "Thuận lợi tiếp cận các học bổng nghiên cứu sau đại học quốc tế nếu có nền tảng ngoại ngữ và công bố khoa học tốt.",
    ],
    cons: [
      "Đòi hỏi thời gian làm việc tỉ mỉ trong phòng thí nghiệm vô trùng và kiên trì theo đuổi các quy trình thực nghiệm.",
    ],
  },
  {
    familyKey: "agriculture-forestry-fisheries-env",
    familyLabel: "Nông nghiệp công nghệ cao, Lâm nghiệp, Thủy sản, Môi trường & Quản lý đất đai",
    keywords: [
      "nong nghiep",
      "nong hoc",
      "bao ve thuc vat",
      "khoa hoc cay trong",
      "khuyen nong",
      "lam nghiep",
      "quan ly tai nguyen",
      "moi truong",
      "quan ly dat dai",
      "thuy san",
      "nuoi trong thuy san",
      "bien doi khi hau",
      "phat trien nong thon",
      "kinh te nong nghiep",
    ],
    sector4: ["6201", "6202", "6203", "8501", "8502"],
    sector2: ["62", "85"],
    riasec: ["R", "I", "C"],
    cipRefs: ["01.1101", "03.0104", "03.0501"],
    universityDirect: [
      "19-1013.00",
      "19-2041.00",
      "17-2081.00",
      "19-1031.00",
      "19-1032.00",
      "17-2021.00",
      "11-9013.00",
      "19-3011.01",
    ],
    collegeDirect: [
      "19-4012.00",
      "19-4012.01",
      "19-4042.00",
      "19-4071.00",
      "45-2011.00",
      "45-1011.00",
      "51-8031.00",
    ],
    extended: ["13-1199.05", "11-9121.02", "25-9021.00"],
    pros: [
      "Chuyển dịch mạnh mẽ sang nông nghiệp thông minh, kinh tế tuần hoàn, tín chỉ carbon (ESG) và quản lý bền vững tài nguyên – đất đai.",
      "Mức học phí tại các trường công lập rất hợp lý, nhiều chương trình học bổng khuyến khích nguồn nhân lực chất lượng cao.",
    ],
    cons: [
      "Một số vị trí kỹ thuật cần khảo sát thực địa, nông trại, vùng nuôi trồng hoặc khu công nghiệp xử lý môi trường.",
    ],
  },
];

export const ALL_CROSSWALK_PROFILES: readonly MajorCrosswalkProfile[] = SPECIFIC_RULES;

/**
 * Phân loại bất kỳ mã nghề O*NET-SOC 31.0 nào (trong 923 nghề chuẩn) về đúng nhóm ngành đào tạo
 * tương ứng tại Việt Nam để liên kết chiều ngược O*NET -> Ngành đại diện theo đúng Job Zone.
 */
export function classifyOnetOccupationToFamily(code: string): {
  familyKey: string;
  relationType: "direct" | "extended";
} {
  const c = code.trim();
  const p2 = c.slice(0, 2);
  const p4 = c.slice(0, 5);
  const p6 = c.slice(0, 7);

  // Kiểm tra ưu tiên nếu mã nghề đã nằm trong danh sách tuyển chọn trực tiếp của rule cụ thể
  for (const rule of SPECIFIC_RULES) {
    if (rule.universityDirect.includes(c) || rule.collegeDirect.includes(c)) {
      return { familyKey: rule.familyKey, relationType: "direct" };
    }
  }

  // SOC 11: Management
  if (p2 === "11") {
    if (c === "11-1011.03" || c === "11-9013.00" || c === "11-9121.02" || c === "11-9199.11") {
      return { familyKey: "agriculture-forestry-fisheries-env", relationType: "extended" };
    }
    if (c === "11-2032.00") return { familyKey: "journalism-media-pr", relationType: "direct" };
    if (p4 === "11-20") return { familyKey: "marketing-ecommerce", relationType: "direct" };
    if (c === "11-3021.00") return { familyKey: "software-cs-it", relationType: "extended" };
    if (c === "11-3031.01") return { familyKey: "accounting-auditing", relationType: "extended" };
    if (p6 === "11-3031") return { familyKey: "finance-banking-insurance", relationType: "direct" };
    if (c === "11-3051.02" || c === "11-3051.06" || c === "11-9199.09" || c === "11-9199.10") {
      return { familyKey: "electrical-automation-mechatronics", relationType: "extended" };
    }
    if (c === "11-3051.03" || c === "11-3051.04" || c === "11-9041.01") {
      return { familyKey: "chemical-food-materials-mining", relationType: "extended" };
    }
    if (p6 === "11-3051") return { familyKey: "mechanical-manufacturing-welding", relationType: "extended" };
    if (p6 === "11-3061" || p6 === "11-3071") return { familyKey: "logistics-supply-chain-customs", relationType: "direct" };
    if (p4 === "11-31" || p6 === "11-3012" || p6 === "11-3013" || c === "11-9131.00") {
      return c === "11-3013.01"
        ? { familyKey: "security-defense-fire", relationType: "extended" }
        : { familyKey: "hr-office-public-admin", relationType: "direct" };
    }
    if (c === "11-9021.00" || c === "11-9041.00") return { familyKey: "architecture-civil-construction", relationType: "extended" };
    if (c === "11-9031.00") return { familyKey: "early-elementary-edu", relationType: "extended" };
    if (c === "11-9032.00" || c === "11-9033.00") return { familyKey: "teacher-education", relationType: "extended" };
    if (c === "11-9051.00" || c === "11-9071.00" || c === "11-9072.00" || c === "11-9081.00" || c === "11-9179.02") {
      return { familyKey: "tourism-hospitality-culinary", relationType: "direct" };
    }
    if (c === "11-9111.00" || c === "11-9179.01") return { familyKey: "medical-tech-rehab-nutrition", relationType: "extended" };
    if (p6 === "11-9121") return { familyKey: "biotech-biology", relationType: "extended" };
    if (c === "11-9151.00") return { familyKey: "psychology-social-work-humanities", relationType: "extended" };
    if (c === "11-9161.00" || c === "11-9199.08") return { familyKey: "security-defense-fire", relationType: "extended" };
    if (c === "11-1031.00" || c === "11-9199.01" || c === "11-9199.02") {
      return { familyKey: "law-legal-services", relationType: "extended" };
    }
    return { familyKey: "economics-international-business", relationType: "direct" };
  }

  // SOC 13: Business and Financial Operations
  if (p2 === "13") {
    if (p6 === "13-1021" || p6 === "13-1022" || p6 === "13-1023" || p6 === "13-1081" || c === "13-1041.08") {
      return { familyKey: "logistics-supply-chain-customs", relationType: "direct" };
    }
    if (p6 === "13-1031" || p6 === "13-1032") return { familyKey: "finance-banking-insurance", relationType: "extended" };
    if (c === "13-1041.01" || c === "13-1199.05") {
      return { familyKey: "agriculture-forestry-fisheries-env", relationType: "extended" };
    }
    if (p6 === "13-1041") return { familyKey: "law-legal-services", relationType: "extended" };
    if (c === "13-1051.00") return { familyKey: "architecture-civil-construction", relationType: "direct" };
    if (p6 === "13-1071" || p6 === "13-1074" || p6 === "13-1075" || p6 === "13-1141" || p6 === "13-1151") {
      return { familyKey: "hr-office-public-admin", relationType: "direct" };
    }
    if (c === "13-1121.00") return { familyKey: "tourism-hospitality-culinary", relationType: "direct" };
    if (p6 === "13-1161" || c === "13-1199.06") return { familyKey: "marketing-ecommerce", relationType: "direct" };
    if (c === "13-1199.07") return { familyKey: "security-defense-fire", relationType: "extended" };
    if (c === "13-2011.00" || c === "13-2031.00" || c === "13-2061.00" || p6 === "13-2081" || p6 === "13-2082") {
      return { familyKey: "accounting-auditing", relationType: "direct" };
    }
    if (p4 === "13-20") return { familyKey: "finance-banking-insurance", relationType: "direct" };
    return { familyKey: "economics-international-business", relationType: "direct" };
  }

  // SOC 15: Computer and Mathematical
  if (p2 === "15") {
    if (c === "15-1212.00" || c === "15-1299.04" || c === "15-1299.05" || c === "15-1299.06") {
      return { familyKey: "cyber-security", relationType: "direct" };
    }
    if (c === "15-1221.00" || c === "15-1243.00" || c === "15-1243.01" || p6 === "15-2051") {
      return { familyKey: "ai-data-science", relationType: "direct" };
    }
    if (c === "15-1299.08") return { familyKey: "semiconductor-computer-eng", relationType: "direct" };
    if (c === "15-2099.01") return { familyKey: "biotech-biology", relationType: "direct" };
    if (p4 === "15-20") return { familyKey: "math-statistics", relationType: "direct" };
    return { familyKey: "software-cs-it", relationType: "direct" };
  }

  // SOC 17: Architecture and Engineering
  if (p2 === "17") {
    if (p4 === "17-10" || p6 === "17-2051" || c === "17-3011.00" || c === "17-3022.00" || c === "17-3031.00") {
      return { familyKey: "architecture-civil-construction", relationType: "direct" };
    }
    if (c === "17-2011.00" || c === "17-2121.00" || c === "17-2141.02" || c === "17-3021.00" || c === "17-3027.01") {
      return { familyKey: "automotive-transport-mech", relationType: "direct" };
    }
    if (c === "17-2021.00" || c === "17-2081.00" || c === "17-3025.00") {
      return { familyKey: "agriculture-forestry-fisheries-env", relationType: "direct" };
    }
    if (c === "17-2031.00") return { familyKey: "medical-tech-rehab-nutrition", relationType: "direct" };
    if (
      c === "17-2041.00" ||
      c === "17-2131.00" ||
      c === "17-2151.00" ||
      c === "17-2161.00" ||
      c === "17-2171.00" ||
      c === "17-2199.09"
    ) {
      return { familyKey: "chemical-food-materials-mining", relationType: "direct" };
    }
    if (c === "17-2061.00" || c === "17-2199.06") {
      return { familyKey: "semiconductor-computer-eng", relationType: "direct" };
    }
    if (c === "17-2111.02") return { familyKey: "security-defense-fire", relationType: "direct" };
    if (
      p6 === "17-2071" ||
      p6 === "17-2072" ||
      c === "17-2199.03" ||
      c === "17-2199.05" ||
      c === "17-2199.08" ||
      c === "17-2199.10" ||
      c === "17-2199.11" ||
      c === "17-3012.00" ||
      c === "17-3023.00" ||
      p6 === "17-3024"
    ) {
      return { familyKey: "electrical-automation-mechatronics", relationType: "direct" };
    }
    return { familyKey: "mechanical-manufacturing-welding", relationType: "direct" };
  }

  // SOC 19: Life, Physical, and Social Science
  if (p2 === "19") {
    if (c === "19-1011.00") return { familyKey: "veterinary-animal-science", relationType: "direct" };
    if (p6 === "19-1021" || p6 === "19-1022" || p6 === "19-1023" || p6 === "19-1029" || c === "19-4021.00") {
      return { familyKey: "biotech-biology", relationType: "direct" };
    }
    if (
      c === "19-1013.00" ||
      p6 === "19-1031" ||
      p6 === "19-1032" ||
      p6 === "19-2041" ||
      c === "19-2042.00" ||
      c === "19-2043.00" ||
      p6 === "19-4012" ||
      c === "19-4042.00" ||
      c === "19-4071.00"
    ) {
      return { familyKey: "agriculture-forestry-fisheries-env", relationType: "direct" };
    }
    if (c === "19-1041.00" || c === "19-1042.00" || p4 === "19-50") {
      return { familyKey: "medical-tech-rehab-nutrition", relationType: "direct" };
    }
    if (p6 === "19-3011") return { familyKey: "economics-international-business", relationType: "direct" };
    if (c === "19-3022.00") return { familyKey: "marketing-ecommerce", relationType: "direct" };
    if (c === "19-3051.00") return { familyKey: "architecture-civil-construction", relationType: "direct" };
    if (c === "19-3094.00") return { familyKey: "foreign-languages-literature", relationType: "direct" };
    if (p4 === "19-30" || c === "19-4061.00") {
      return { familyKey: "psychology-social-work-humanities", relationType: "direct" };
    }
    return { familyKey: "chemical-food-materials-mining", relationType: "direct" };
  }

  // SOC 21: Community and Social Service
  if (p2 === "21") {
    if (c === "21-1091.00" || c === "21-1094.00") {
      return { familyKey: "medical-tech-rehab-nutrition", relationType: "extended" };
    }
    return { familyKey: "psychology-social-work-humanities", relationType: "direct" };
  }

  // SOC 23: Legal
  if (p2 === "23") return { familyKey: "law-legal-services", relationType: "direct" };

  // SOC 25: Educational Instruction and Library
  if (p2 === "25") {
    if (c === "25-1011.00" || c === "25-1063.00") {
      return { familyKey: "economics-international-business", relationType: "extended" };
    }
    if (c === "25-1021.00") return { familyKey: "software-cs-it", relationType: "extended" };
    if (c === "25-1022.00") return { familyKey: "math-statistics", relationType: "extended" };
    if (c === "25-1031.00") return { familyKey: "architecture-civil-construction", relationType: "extended" };
    if (c === "25-1032.00") return { familyKey: "electrical-automation-mechatronics", relationType: "extended" };
    if (c === "25-1041.00" || c === "25-1043.00") {
      return { familyKey: "agriculture-forestry-fisheries-env", relationType: "extended" };
    }
    if (c === "25-1042.00") return { familyKey: "biotech-biology", relationType: "extended" };
    if (p6 === "25-1051" || p6 === "25-1052" || p6 === "25-1053" || p6 === "25-1054") {
      return { familyKey: "chemical-food-materials-mining", relationType: "extended" };
    }
    if (c === "25-1071.00") return { familyKey: "medicine-clinical", relationType: "extended" };
    if (c === "25-1072.00") return { familyKey: "nursing-midwifery", relationType: "extended" };
    if (c === "25-1111.00") return { familyKey: "security-defense-fire", relationType: "extended" };
    if (c === "25-1112.00") return { familyKey: "law-legal-services", relationType: "extended" };
    if (c === "25-1121.00") return { familyKey: "design-fine-arts-performing", relationType: "extended" };
    if (c === "25-1122.00") return { familyKey: "journalism-media-pr", relationType: "extended" };
    if (c === "25-1123.00" || c === "25-1124.00") {
      return { familyKey: "foreign-languages-literature", relationType: "extended" };
    }
    if (
      c === "25-2011.00" ||
      c === "25-2012.00" ||
      c === "25-2021.00" ||
      c === "25-2051.00" ||
      c === "25-2055.00" ||
      c === "25-2056.00"
    ) {
      return { familyKey: "early-elementary-edu", relationType: "direct" };
    }
    if (p4 === "25-40") return { familyKey: "psychology-social-work-humanities", relationType: "extended" };
    return { familyKey: "teacher-education", relationType: "direct" };
  }

  // SOC 27: Arts, Design, Entertainment, Sports, and Media
  if (p2 === "27") {
    if (c === "27-3091.00" || c === "27-3092.00") {
      return { familyKey: "foreign-languages-literature", relationType: "direct" };
    }
    if (p6 === "27-2021" || p6 === "27-2022" || p6 === "27-2023") {
      return { familyKey: "teacher-education", relationType: "extended" };
    }
    if (p4 === "27-30" || p6 === "27-4011" || p6 === "27-4012" || p6 === "27-4031" || p6 === "27-4032") {
      return { familyKey: "journalism-media-pr", relationType: "direct" };
    }
    return { familyKey: "design-fine-arts-performing", relationType: "direct" };
  }

  // SOC 29 & 31: Healthcare Practitioners, Technical & Support
  if (p2 === "29" || p2 === "31") {
    if (p6 === "29-1021" || p6 === "29-1022" || p6 === "29-1023" || p6 === "29-1024" || c === "29-1292.00" || c === "31-9091.00") {
      return { familyKey: "dentistry", relationType: "direct" };
    }
    if (c === "29-1051.00" || c === "29-2052.00" || c === "31-9095.00") {
      return { familyKey: "pharmacy", relationType: "direct" };
    }
    if (c === "29-1131.00" || c === "29-2056.00" || c === "31-9096.00") {
      return { familyKey: "veterinary-animal-science", relationType: "direct" };
    }
    if (
      p6 === "29-1141" ||
      c === "29-1151.00" ||
      c === "29-1161.00" ||
      c === "29-1171.00" ||
      c === "29-2061.00" ||
      p4 === "31-11"
    ) {
      return { familyKey: "nursing-midwifery", relationType: "direct" };
    }
    if (p4 === "29-12" || c === "29-1071.00") {
      return { familyKey: "medicine-clinical", relationType: "direct" };
    }
    return { familyKey: "medical-tech-rehab-nutrition", relationType: "direct" };
  }

  // SOC 33: Protective Service
  if (p2 === "33") return { familyKey: "security-defense-fire", relationType: "direct" };

  // SOC 35, 37, 39: Food Prep, Grounds/Hospitality, Personal Care & Service
  if (p2 === "35") return { familyKey: "tourism-hospitality-culinary", relationType: "direct" };
  if (p2 === "37") {
    if (p4 === "37-30") return { familyKey: "agriculture-forestry-fisheries-env", relationType: "extended" };
    return { familyKey: "tourism-hospitality-culinary", relationType: "extended" };
  }
  if (p2 === "39") {
    if (p4 === "39-20") return { familyKey: "veterinary-animal-science", relationType: "extended" };
    if (p4 === "39-50") return { familyKey: "nursing-midwifery", relationType: "extended" };
    if (c === "39-9011.00" || c === "39-9011.01") return { familyKey: "early-elementary-edu", relationType: "extended" };
    if (p4 === "39-40") return { familyKey: "psychology-social-work-humanities", relationType: "extended" };
    return { familyKey: "tourism-hospitality-culinary", relationType: "direct" };
  }

  // SOC 41: Sales and Related
  if (p2 === "41") {
    if (c === "41-3021.00" || c === "41-3031.00") return { familyKey: "finance-banking-insurance", relationType: "direct" };
    if (c === "41-3041.00") return { familyKey: "tourism-hospitality-culinary", relationType: "direct" };
    if (c === "41-9031.00") return { familyKey: "electrical-automation-mechatronics", relationType: "extended" };
    if (c === "41-9021.00" || c === "41-9022.00") return { familyKey: "economics-international-business", relationType: "direct" };
    return { familyKey: "marketing-ecommerce", relationType: "direct" };
  }

  // SOC 43: Office and Administrative Support
  if (p2 === "43") {
    if (c === "43-3071.00" || c === "43-4011.00" || c === "43-4131.00" || c === "43-9041.00") {
      return { familyKey: "finance-banking-insurance", relationType: "direct" };
    }
    if (p4 === "43-30") return { familyKey: "accounting-auditing", relationType: "direct" };
    if (c === "43-4031.00" || c === "43-6012.00") return { familyKey: "law-legal-services", relationType: "direct" };
    if (c === "43-4081.00" || c === "43-4181.00") return { familyKey: "tourism-hospitality-culinary", relationType: "direct" };
    if (c === "43-4121.00") return { familyKey: "psychology-social-work-humanities", relationType: "extended" };
    if (p4 === "43-50" || p4 === "43-51") return { familyKey: "logistics-supply-chain-customs", relationType: "direct" };
    if (c === "43-6013.00") return { familyKey: "medical-tech-rehab-nutrition", relationType: "extended" };
    if (c === "43-9021.00" || c === "43-9011.00") return { familyKey: "software-cs-it", relationType: "extended" };
    if (c === "43-9031.00" || c === "43-9081.00") return { familyKey: "journalism-media-pr", relationType: "extended" };
    if (c === "43-9111.00") return { familyKey: "math-statistics", relationType: "direct" };
    return { familyKey: "hr-office-public-admin", relationType: "direct" };
  }

  // SOC 45: Farming, Fishing, and Forestry
  if (p2 === "45") {
    if (c === "45-2021.00") return { familyKey: "veterinary-animal-science", relationType: "direct" };
    return { familyKey: "agriculture-forestry-fisheries-env", relationType: "direct" };
  }

  // SOC 47: Construction and Extraction
  if (p2 === "47") {
    if (c === "47-2111.00" || c === "47-2152.04" || c === "47-2231.00" || c === "47-4021.00") {
      return { familyKey: "electrical-automation-mechatronics", relationType: "direct" };
    }
    if (p4 === "47-50") return { familyKey: "chemical-food-materials-mining", relationType: "direct" };
    return { familyKey: "architecture-civil-construction", relationType: "direct" };
  }

  // SOC 49: Installation, Maintenance, and Repair
  if (p2 === "49") {
    if (c === "49-2011.00") return { familyKey: "semiconductor-computer-eng", relationType: "direct" };
    if (c === "49-2096.00" || p4 === "49-30") return { familyKey: "automotive-transport-mech", relationType: "direct" };
    if (c === "49-2098.00") return { familyKey: "security-defense-fire", relationType: "extended" };
    if (c === "49-9062.00") return { familyKey: "medical-tech-rehab-nutrition", relationType: "direct" };
    if (p4 === "49-20" || c === "49-9021.00" || p6 === "49-9051" || p6 === "49-9052" || c === "49-9081.00") {
      return { familyKey: "electrical-automation-mechatronics", relationType: "direct" };
    }
    return { familyKey: "mechanical-manufacturing-welding", relationType: "direct" };
  }

  // SOC 51: Production
  if (p2 === "51") {
    if (c === "51-3011.00" || c === "51-3021.00" || c === "51-3092.00") {
      return { familyKey: "tourism-hospitality-culinary", relationType: "direct" };
    }
    if (p4 === "51-30" || p6 === "51-8091" || p6 === "51-8092" || p6 === "51-8093" || p6 === "51-9011" || c === "51-9061.00") {
      return { familyKey: "chemical-food-materials-mining", relationType: "direct" };
    }
    if (p4 === "51-51") return { familyKey: "design-fine-arts-performing", relationType: "extended" };
    if (c === "51-8031.00") return { familyKey: "agriculture-forestry-fisheries-env", relationType: "direct" };
    if (p4 === "51-80") return { familyKey: "electrical-automation-mechatronics", relationType: "direct" };
    if (c === "51-9081.00" || c === "51-9083.00") return { familyKey: "dentistry", relationType: "direct" };
    if (c === "51-9082.00") return { familyKey: "medical-tech-rehab-nutrition", relationType: "extended" };
    if (c === "51-9141.00") return { familyKey: "semiconductor-computer-eng", relationType: "direct" };
    return { familyKey: "mechanical-manufacturing-welding", relationType: "direct" };
  }

  // SOC 53: Transportation and Material Moving
  if (p2 === "53") {
    if (p4 === "53-10" || p4 === "53-70" || p4 === "53-71") {
      return { familyKey: "logistics-supply-chain-customs", relationType: "extended" };
    }
    return { familyKey: "automotive-transport-mech", relationType: "direct" };
  }

  return { familyKey: "economics-international-business", relationType: "extended" };
}

const GROUP_FALLBACK_PROFILES: Record<string, MajorCrosswalkProfile> = {
  cntt: SPECIFIC_RULES.find((r) => r.familyKey === "software-cs-it")!,
  "kinh-te": SPECIFIC_RULES.find((r) => r.familyKey === "economics-international-business")!,
  "y-duoc": SPECIFIC_RULES.find((r) => r.familyKey === "medical-tech-rehab-nutrition")!,
  "ky-thuat": SPECIFIC_RULES.find((r) => r.familyKey === "mechanical-manufacturing-welding")!,
  "xa-hoi": SPECIFIC_RULES.find((r) => r.familyKey === "foreign-languages-literature")!,
  "nghe-thuat": SPECIFIC_RULES.find((r) => r.familyKey === "design-fine-arts-performing")!,
  "giao-duc": SPECIFIC_RULES.find((r) => r.familyKey === "teacher-education")!,
  "nong-lam": SPECIFIC_RULES.find((r) => r.familyKey === "agriculture-forestry-fisheries-env")!,
};

function hasWordPhrase(haystack: string, needle: string): boolean {
  const cleanNeedle = needle.trim();
  if (!cleanNeedle) return false;
  return ` ${haystack} `.includes(` ${cleanNeedle} `);
}

/**
 * Phân tích ngành đào tạo Việt Nam (theo tên chuẩn hóa + mã ngành 7/6/5 số + nhóm ngành)
 * để trả về hồ sơ đối chiếu O*NET-SOC 31.0, 3 nhãn RIASEC và dữ liệu so sánh ngành.
 */
export function resolveMajorCrosswalkProfile(
  major: Pick<Major, "name" | "code" | "groupId">,
): MajorCrosswalkProfile | null {
  if (!isAuthenticMajorRecord(major)) return null;

  const normName = normalizeVi(major.name || "")
    .toLowerCase()
    .replace(/[^a-z0-9\s]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  const digits = String(major.code ?? "").trim().replace(/\D/g, "");
  const code6 = /^[567]\d{6}$/.test(digits) ? digits.slice(1) : /^\d{6}$/.test(digits) ? digits : "";
  const sector4 = code6 ? code6.slice(0, 4) : "";
  const sector2 = code6 ? code6.slice(0, 2) : "";

  // Ưu tiên tuyệt đối: nếu tên ngành có "sư phạm" hoặc "giảng dạy" -> nhóm Giáo dục
  if (hasWordPhrase(normName, "mam non") || hasWordPhrase(normName, "tieu hoc") || hasWordPhrase(normName, "giao duc dac biet")) {
    return SPECIFIC_RULES.find((r) => r.familyKey === "early-elementary-edu")!;
  }
  if (hasWordPhrase(normName, "su pham") || hasWordPhrase(normName, "dao tao giao vien")) {
    return SPECIFIC_RULES.find((r) => r.familyKey === "teacher-education")!;
  }

  // 1. Khớp theo mã ngành 6 số / 4 số cụ thể kết hợp từ khóa chuyên sâu (chấm điểm độ khớp dài nhất)
  let bestKeywordRule: { rule: CrosswalkRule; score: number } | null = null;
  for (const rule of SPECIFIC_RULES) {
    let score = 0;
    if (code6 && rule.sector4?.includes(code6)) score += 60;
    if (sector4 && rule.sector4?.includes(sector4)) score += 35;
    if (rule.keywords) {
      for (const kw of rule.keywords) {
        if (hasWordPhrase(normName, kw)) {
          score = Math.max(score, 20 + kw.length);
        }
      }
    }
    if (score > 0 && (!bestKeywordRule || score > bestKeywordRule.score)) {
      bestKeywordRule = { rule, score };
    }
  }
  if (bestKeywordRule) return bestKeywordRule.rule;

  // 2. Khớp theo lĩnh vực 2 chữ số của Bộ GD&ĐT
  if (sector2) {
    const bySector2 = SPECIFIC_RULES.find((r) => r.sector2?.includes(sector2));
    if (bySector2) return bySector2;
  }

  // 3. Fallback theo nhóm ngành chuẩn của hệ thống
  return GROUP_FALLBACK_PROFILES[major.groupId] ?? GROUP_FALLBACK_PROFILES.cntt;
}

/** Suy luận chuẩn 3 chữ cái RIASEC cho một ngành học bất kỳ (ưu tiên dữ liệu DB nếu đã có đủ). */
export function inferCuratedMajorRiasec(
  major: Pick<Major, "name" | "code" | "groupId"> & { riasec?: readonly RiasecType[] | null },
): [RiasecType, RiasecType, RiasecType] {
  if (Array.isArray(major.riasec) && major.riasec.length >= 3) {
    return [major.riasec[0], major.riasec[1], major.riasec[2]];
  }
  const profile = resolveMajorCrosswalkProfile(major);
  return profile?.riasec ?? ["I", "R", "C"];
}

/**
 * Sinh danh sách liên kết Ngành Việt Nam <-> Nghề O*NET-SOC đã kiểm chứng cho một ngành.
 * Chỉ giữ các mã O*NET-SOC có mặt trong `validOnetCodes` (khi được truyền vào).
 */
export function buildVerifiedMappingsForMajor(
  major: Pick<Major, "id" | "name" | "code" | "groupId">,
  options?: {
    onlyCollegeSchools?: boolean;
    validOnetCodes?: ReadonlySet<string>;
  },
): MajorOccupationMappingRecord[] {
  const profile = resolveMajorCrosswalkProfile(major);
  if (!profile) return [];

  const tier = resolveMajorEducationTier(major, { onlyCollegeSchools: options?.onlyCollegeSchools });
  const directCodes = tier === "cao-dang" ? profile.collegeDirect : profile.universityDirect;
  const validSet = options?.validOnetCodes;

  const seen = new Set<string>();
  const records: MajorOccupationMappingRecord[] = [];

  const pushCodes = (codes: readonly string[], relationType: "direct" | "extended") => {
    for (const code of codes) {
      if (seen.has(code)) continue;
      if (validSet && !validSet.has(code)) continue;
      seen.add(code);
      records.push({
        majorId: major.id,
        onetSocCode: code,
        relationType,
        evidence:
          tier === "cao-dang"
            ? `Đối chiếu chuẩn đầu ra bậc Cao đẳng / Kỹ thuật thực hành nhóm ${profile.familyLabel} (${major.code || "danh mục đào tạo"}) với O*NET-SOC ${code}.`
            : `Đối chiếu chuẩn đầu ra bậc Đại học nhóm ${profile.familyLabel} (${major.code || "danh mục đào tạo"}) với O*NET-SOC ${code}.`,
        cipRefs: profile.cipRefs,
        verificationStatus: "verified",
        mappingVersion: VN_MAJOR_MAPPING_VERSION,
        note: `${profile.familyKey}:${tier}`,
      });
    }
  };

  pushCodes(directCodes, "direct");
  pushCodes(profile.extended, "extended");

  return records;
}
