/**
 * DOMAIN LAYER
 * Kiểu dữ liệu thuần (entity, value object). Không phụ thuộc framework, không import từ lớp khác.
 */

import type {
  AssessmentHistoryRecord,
  FavoriteEntityRecord,
  GradeLevel,
  SavedComparisonRecord,
  UserPrivacySettings,
} from "./profile-hub";

export type Region = "bac" | "trung" | "nam";
export type SchoolType = "cong-lap" | "tu-thuc" | "quoc-te";
export type RiasecType = "R" | "I" | "A" | "S" | "E" | "C";
export type Competition = "Cao" | "Trung bình" | "Thấp";
export type FitLevel = "an-toan" | "vua-suc" | "thu-suc";

/** Phương thức xét tuyển có điểm chuẩn để so sánh (THPT, Học bạ). */
export type AdmissionMethodKey = "thpt" | "hocba";
export type AltMethodKey = Exclude<AdmissionMethodKey, "thpt">;

export interface Subject {
  id: string;
  name: string;
  short: string;
}

export interface Combo {
  code: string;
  subjects: [string, string, string]; // subject ids
}

export interface School {
  id: string;
  slug: string;
  code: string;
  name: string;
  shortName: string;
  type: SchoolType;
  region: Region;
  city: string;
  campuses: string[];
  highlight: string;
  website: string;
  /** Ảnh bìa trường đã được kiểm duyệt; null khi chưa có. */
  coverUrl?: string | null;
  /** Logo chính thức hoặc nguồn logo đã được kiểm duyệt; null khi chưa có. */
  logoUrl: string | null;
  description: string;
  scholarships: string;
  /** Quản trị viên tạm ẩn (không hiện cho học sinh). */
  hidden?: boolean;
  /** Bản ghi do quản trị viên thêm (không có trong dữ liệu gốc). */
  custom?: boolean;
  /** Điểm phổ biến suy giảm theo thời gian (Recency-Weighted Popularity) tính từ lượt tìm/xem/lưu thực tế. */
  popularityScore?: number;
  /** Tổng lượt tìm kiếm / xem / lưu thực tế của trường từ bảng thống kê sử dụng. */
  searchCount?: number;
}

export interface MajorGroup {
  id: string;
  slug: string;
  name: string;
  icon: string; // key trong bảng icon của lớp UI
  /** Mô tả ngắn giúp học sinh hiểu phạm vi của nhóm trước khi mở danh sách ngành. */
  description?: string;
  /** Thứ tự biên tập trên các bề mặt danh mục. */
  position?: number;
  /** Ưu tiên xuất hiện ở khu khám phá; không đồng nghĩa với quảng cáo. */
  featured?: boolean;
  tone: "primary" | "accent" | "success" | "danger" | "pink" | "teal" | "violet" | "slate"; // palette key
}

export interface Major {
  id: string;
  slug: string;
  code: string;
  name: string;
  groupId: string;
  riasec: RiasecType[];
  summary: string;
  description: string;
  hidden?: boolean;
  custom?: boolean;
}

export interface CutoffScore {
  year: number;
  score: number;
  estimated?: boolean;
}

export interface MethodCutoff {
  method: AltMethodKey;
  year: number;
  score: number;
  /** true = số ƯỚC TÍNH (suy ra từ điểm thi THPT), chưa phải điểm trường công bố. Quản trị viên nhập số thật → false. */
  estimated?: boolean;
}

export interface AdmissionMethod {
  /** Gắn với phương thức có điểm chuẩn → phần "Yêu cầu" được tính từ dữ liệu điểm chuẩn hiện hành. */
  key?: AdmissionMethodKey;
  name: string;
  desc: string;
  requirement: string;
  tag: string;
}

export interface Program {
  id: string;
  slug: string;
  schoolId: string;
  majorId: string;
  name: string;
  admissionCode: string;
  trainingType: "Chính quy" | "Chất lượng cao" | "Tiên tiến" | "Quốc tế";
  campus: string;
  combos: string[];
  /** Điểm chuẩn phương thức điểm thi THPT, thang 30. Rỗng nếu trường không xét điểm thi. */
  cutoffs: CutoffScore[];
  /** Điểm chuẩn gần nhất của các phương thức khác (học bạ thang 30). */
  altCutoffs: MethodCutoff[];
  /** Học phí trung bình (triệu đồng/năm). 0 = chưa công bố học phí. */
  tuitionAvg: number;
  durationYears: number;
  quota: number;
  competition: Competition;
  methods: AdmissionMethod[];
  overview: string;
  updatedAt: string; // YYYY-MM
  source: string;
  /** Ngày (YYYY-MM-DD) xác nhận số liệu từ phía trường; hết hiệu lực sau 12 tháng. */
  schoolVerifiedAt?: string | null;
  /** Ghi chú xác nhận (ai xác nhận, theo văn bản nào). */
  schoolVerifiedNote?: string | null;
  /** Ngày xác nhận từng nhóm số liệu của chương trình. */
  verifiedFields?: Partial<Record<VerifyField, string>>;
  /** Nguồn tham chiếu chính thức (https) + ngày kiểm tra + ghi chú đối soát của quản trị viên. */
  sourceUrl?: string | null;
  sourceCheckedAt?: string | null;
  sourceNote?: string | null;
  /** Ngày quản trị viên xác minh số liệu với nguồn. */
  adminVerifiedAt?: string | null;
  hidden?: boolean;
  custom?: boolean;
}

/** Nhóm số liệu đã xác minh trên chương trình đào tạo. */
export type VerifyField = "cutoff" | "tuition" | "quota" | "combos";

export type UserRole = "user" | "admin";

/**
 * Tài khoản người dùng. Một người có thể đăng nhập bằng mật khẩu, bằng Google hoặc cả hai
 * (liên kết theo cùng email). Không thu thập SĐT, ngày sinh, CCCD.
 */
export interface User {
  id: string;
  name: string;
  email: string;
  avatarUrl: string | null;
  /** scrypt hash; null nếu tài khoản chỉ đăng nhập bằng Google. */
  passwordHash: string | null;
  /** `sub` do Google cấp; null nếu chưa liên kết Google. */
  googleId: string | null;
  createdAt: string;
  verified: boolean;
  locked: boolean;
  /** Thời điểm tự mở khoá khi bị khoá tạm thời do đăng nhập sai nhiều lần liên tiếp. */
  lockUntil?: string | null;
  failedAttempts: number;
  /** Quản trị viên dữ liệu (xem /quan-tri). */
  admin?: boolean;
  /** Tăng lên khi đổi/đặt lại mật khẩu hoặc "đăng xuất mọi thiết bị" → mọi phiên cũ mất hiệu lực. */
  sessionVersion?: number;
  /** Mã xác thực email đã băm và hạn dùng. */
  emailOtpHash?: string | null;
  emailOtpExpires?: string | null;
  /** Quyền từ database; không phải trường tự chọn trong hồ sơ. */
  role: UserRole;
  gradYear: number | null;
  province: string | null;
  /** Người dùng dưới 16 tuổi cần phụ huynh đồng ý (Nghị định 13/2023/NĐ-CP). */
  under16: boolean;
  parentConsent: boolean;
  onboarded: boolean;
  /** Bị quản trị viên khoá: không đăng nhập được (kể cả Google, đặt lại mật khẩu) và mọi phiên mất hiệu lực. */
  disabled?: boolean;
  /** Lần đăng nhập gần nhất (thống kê quản trị). */
  lastLoginAt?: string | null;
}

/** Dữ liệu an toàn để gửi ra client (không có hash mật khẩu, id Google). */
export type PublicUser = Omit<User, "passwordHash" | "googleId" | "failedAttempts" | "sessionVersion" | "emailOtpHash" | "emailOtpExpires" | "admin"> & {
  hasPassword: boolean;
  hasGoogle: boolean;
  admin: boolean;
};

export type AcademicPerformance = "xuat-sac" | "gioi" | "kha" | "trung-binh";

export const ACADEMIC_PERFORMANCE_LABELS: Record<AcademicPerformance, { label: string; desc: string }> = {
  "xuat-sac": { label: "Xuất sắc", desc: "Điểm trung bình ≥ 9.0" },
  gioi: { label: "Giỏi", desc: "Điểm trung bình 8.0 – 8.9" },
  kha: { label: "Khá", desc: "Điểm trung bình 6.5 – 7.9" },
  "trung-binh": { label: "Trung bình", desc: "Điểm trung bình 5.0 – 6.4" },
};

export interface RiasecResult {
  /** Điểm gốc 6 nhóm theo chuẩn O*NET Mini-IP (0–20) hoặc legacy 60 câu (0–40). */
  scores?: Record<RiasecType, number>;
  /** Điểm tối đa mỗi nhóm (20 cho Mini-IP 30 câu, 40 cho bản 60 câu). */
  maxScore?: number;
  /** Quy đổi tương ứng sang thang 0–100 cho tương thích hiển thị. */
  percents: Record<RiasecType, number>;
  ranking: RiasecType[];
  code: [RiasecType, RiasecType, RiasecType];
  completedAt: string;
  answered: number;
  /** Phiên bản bộ câu hỏi đã dùng để có thể tái lập kết quả. */
  assessmentVersion: string;
  /** Phiên bản thuật toán chấm điểm. */
  scoringModelVersion: string;
  /** Tổng số câu của phiên bản bài đánh giá. */
  questionCount: number;
  /** Trạng thái hợp lệ theo báo cáo O*NET Career Returns 2025. */
  status?: "VALID" | "INVALID_PROFILE";
  /** Lý do không hợp lệ khi tất cả đáp án giống nhau hoặc 6 nhóm điểm bằng nhau. */
  invalidReason?: "ALL_SAME_ANSWERS" | "FLAT_PROFILE" | null;
  /** Ghi chú diễn giải khi các nhóm điểm gần nhau (không loại bỏ hồ sơ khỏi Pearson). */
  lowDifferentiationNote?: boolean;
  /** Các nhóm điểm bằng nhau tuyệt đối (không ám chỉ nhóm nào vượt trội hơn nhóm nào). */
  tiedGroups?: RiasecType[][];
  /** ID bản ghi lịch sử lưu trong bảng `trovio.ket_qua_trac_nghiem`. */
  resultId?: string;
  /** Phiên bản dữ liệu nghề nghiệp O*NET dùng để đối chiếu. */
  onetDataVersion?: string;
  /** Phiên bản bảng liên kết ngành Việt Nam – nghề O*NET. */
  mappingVersion?: string;
  /** Độ phân hóa của kết quả (độ lệch chuẩn giữa 6 nhóm). */
  differentiation?: number;
  /** Đánh dấu hồ sơ phẳng (tất cả 6 nhóm bằng nhau -> không tính được tương quan Pearson). */
  isFlatProfile?: boolean;
  /** Các nhóm đồng điểm ở vị trí dẫn đầu. */
  tiedDimensions?: RiasecType[];
  /** Ghi chú khoa học: công cụ định hướng tham khảo, không cấu thành chẩn đoán tâm lý lâm sàng */
  caveat?: string;
  confidenceScore?: number;
}

export interface FaqItem {
  q: string;
  a: string;
}

export interface FaqGroup {
  title: string;
  items: FaqItem[];
}

/** Hồ sơ đầu vào cho luồng gợi ý ngành. */
export interface RecommendationPreferences {
  groupIds: string[];
  interestMajorIds: string[];
  strongSubjectIds: string[];
  /** Sở thích / lĩnh vực nghề nghiệp do quản trị viên quản lý (bảng so_thich). */
  interestIds?: string[];
  /** Chỉ dùng hành vi xem/lưu khi đã bật. */
  useSavedBehavior: boolean;
  /** Mức học lực tự đánh giá của học sinh. */
  academicPerformance?: AcademicPerformance | null;
  /** Điểm xét tuyển ước tính/dự kiến (thang 30). */
  estimatedScore?: number | null;
  /** Tổ hợp xét tuyển ước tính/dự kiến (VD: A00, D01...). */
  estimatedCombo?: string | null;
  /** Địa điểm mong muốn học tập (miền Bắc, Trung, Nam). */
  targetRegions?: Region[];
  /** Ngân sách học phí mong muốn tối đa (triệu/năm). */
  budgetMax?: number | null;
  updatedAt: string;
}

/** Dữ liệu cá nhân được đồng bộ theo tài khoản (đa thiết bị). */
export interface UserData {
  riasec?: RiasecResult | null;
  /** Sở thích và môn thế mạnh do học sinh chủ động cung cấp cho bộ gợi ý ngành. */
  preferences?: RecommendationPreferences | null;
  /** Thông tin học sinh tuỳ chọn trên trung tâm hồ sơ cá nhân. */
  phone?: string | null;
  gradeLevel?: GradeLevel | null;
  /** Trường đại học & ngành học yêu thích (chỉ lưu ID + thời gian lưu). */
  favoriteSchools?: FavoriteEntityRecord[];
  favoriteMajors?: FavoriteEntityRecord[];
  /** Lịch sử kết quả các bài trắc nghiệm (không ghi đè lần làm trước). */
  assessmentHistory?: AssessmentHistoryRecord[];
  /** Các bản so sánh trường/ngành người dùng chủ động lưu. */
  savedComparisons?: SavedComparisonRecord[];
  /** Cài đặt thông báo & quyền riêng tư cá nhân hoá AI. */
  privacySettings?: UserPrivacySettings;
  updatedAt: string;
}

/** Phần dữ liệu chương trình quản trị viên được phép chỉnh (lưu dạng ghi đè lên dữ liệu gốc). */
export type ProgramPatch = Partial<Pick<Program, "cutoffs" | "altCutoffs" | "methods" | "tuitionAvg" | "quota" | "source" | "updatedAt" | "schoolVerifiedAt" | "schoolVerifiedNote" | "verifiedFields" | "sourceUrl" | "sourceCheckedAt" | "sourceNote" | "adminVerifiedAt" | "hidden" | "combos" | "name" | "admissionCode" | "trainingType" | "campus" | "durationYears">>;

export interface AuditEntry {
  id: string;
  at: string;
  actorId: string;
  actorEmail: string;
  /** id đối tượng bị thay đổi (tên trường giữ nguyên để tương thích nhật ký cũ). */
  programId: string;
  /** Loại đối tượng; thiếu = chương trình. */
  targetType?: "program" | "chat-alias" | "school" | "major" | "import" | "user" | "school-submission" | "notification";
  action: "update" | "verify" | "reset" | "approve" | "reject" | "delete" | "create" | "read";
  changes: { field: string; before: string; after: string }[];
}

// ---------------------------------------------------------------------------
// Chatbot
// ---------------------------------------------------------------------------

export interface ChatLog {
  id: string;
  at: string;
  /** Câu hỏi đã che số điện thoại/email, cắt ≤ 300 ký tự. */
  question: string;
  intent: string;
  kind: "answer" | "refusal" | "clarify" | "unknown";
  helpful: boolean | null;
}

// ---------------------------------------------------------------------------
// Thông báo, từ khoá chatbot, thống kê, khảo sát
// ---------------------------------------------------------------------------

export type NotificationKind = "supplementary" | "school-submission" | "admin-announcement";

/** Thông báo trong web (chuông trên thanh menu). */
export interface AppNotification {
  id: string;
  userId: string;
  kind: NotificationKind;
  title: string;
  body: string;
  href: string | null;
  createdAt: string;
  read: boolean;
}

export interface AdminNotificationBatch {
  id: string;
  title: string;
  body: string;
  href: string | null;
  target: "all" | "user" | "donors" | "manual";
  recipientCount: number;
  recipientLabels: string[];
  sendEmail: boolean;
  kind?: "announcement" | "congratulation";
  emailProvider?: "nodemailer" | "resend" | "log";
  emailSentCount?: number;
  emailFailedCount?: number;
  createdAt: string;
  createdBy: string;
  createdByName: string;
}

/** Từ khoá/cách gọi khác do quản trị viên thêm để chatbot nhận ra ngành/trường. */
export interface ChatAlias {
  id: string;
  /** Dạng đã chuẩn hoá (bỏ dấu, chữ thường). */
  alias: string;
  /** Cách viết gốc để hiển thị. */
  label: string;
  kind: "major" | "school";
  targetId: string;
  createdAt: string;
  createdBy: string;
}

/** Sự kiện đo phễu hành vi (ẩn danh, không gắn tài khoản). */
export const FUNNEL_EVENTS = ["visit", "chat_asked"] as const;
export type FunnelEvent = (typeof FUNNEL_EVENTS)[number];

/** Phiếu khảo sát mức độ dễ dùng SUS (System Usability Scale, 10 câu, thang 1–5). */
export interface SusResponse {
  id: string;
  at: string;
  answers: number[];
  /** 0–100 theo công thức SUS chuẩn. */
  score: number;
  role: string | null;
  comment: string | null;
}

// ---------------------------------------------------------------------------
// Quản trị nâng cao (A01–A09)
// ---------------------------------------------------------------------------

/** Một lượt nhập dữ liệu hàng loạt (A07). */
export interface ImportBatch {
  id: string;
  fileName: string;
  byId: string;
  byName: string;
  at: string;
  valid: number;
  errors: number;
  warnings: number;
  created: number;
  updated: number;
}

/** Sở thích hoặc lĩnh vực nghề nghiệp do quản trị viên quản lý, dùng để gợi ý ngành. */
export interface Interest {
  id: string;
  name: string;
  kind: "interest" | "field";
  description: string;
  hidden: boolean;
  position: number;
  /** Ngành liên quan đã được liên kết. */
  majorIds: string[];
}

/** Liên kết môn học thế mạnh với các ngành liên quan. */
export interface SubjectMajorLink {
  subjectId: string;
  majorIds: string[];
}

/** Thông tin học thuật và nghề nghiệp của một ngành. */
export interface MajorCareerInfo {
  majorId: string;
  knowledge: string;
  careerOrientation: string;
  careers: string[];
}

export const ADMISSION_STATUSES = ["dang-tuyen", "tam-dung", "ngung-tuyen", "chua-cong-bo"] as const;
export type AdmissionStatus = (typeof ADMISSION_STATUSES)[number];
export const ADMISSION_STATUS_LABELS: Record<AdmissionStatus, string> = {
  "dang-tuyen": "Đang tuyển sinh",
  "tam-dung": "Tạm dừng tuyển sinh",
  "ngung-tuyen": "Ngừng tuyển sinh",
  "chua-cong-bo": "Chưa công bố",
};

/** Dữ liệu tuyển sinh của một chương trình trong một năm (học phí trung bình, chỉ tiêu, trạng thái). */
export interface ProgramYearData {
  programId: string;
  year: number;
  tuitionAvg: number | null;
  quota: number | null;
  status: AdmissionStatus;
  note: string;
}

/** Nguồn thông tin bổ sung cho trợ lý AI. */
export interface AiSource {
  id: string;
  title: string;
  kind: "faq" | "note" | "link";
  keywords: string;
  content: string;
  url: string | null;
  enabled: boolean;
  hits: number;
  updatedAt: string;
}

export const USAGE_KINDS = ["school_view", "major_view", "program_view", "search", "school_save", "major_save"] as const;
export type UsageKind = (typeof USAGE_KINDS)[number];
