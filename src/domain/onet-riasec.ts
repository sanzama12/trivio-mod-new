/**
 * DOMAIN LAYER — Thực thể O*NET 31.0, đối chiếu Pearson Mini-IP 2025,
 * liên kết ngành Việt Nam – nghề O*NET và lịch sử kết quả đánh giá.
 */
import type { Major, Region, RiasecType, SchoolType } from "./types";

export type MiniIpFitTier = "BEST" | "GOOD" | "OKAY" | "NO_MATCH" | "INVALID_PROFILE";
export type MatchedFitTier = "BEST" | "GOOD" | "OKAY";

export type AssessmentProfileStatus = "VALID" | "INVALID_PROFILE";
export type AssessmentInvalidReason = "ALL_SAME_ANSWERS" | "FLAT_PROFILE";

export type MajorOccupationRelationType = "direct" | "extended";
export type MappingVerificationStatus = "verified" | "draft" | "rejected";

/** Ngưỡng chính thức từ Bảng 2: Mini-IP Match Criteria and Display (O*NET Career Returns, 05/10/2025). */
export const MINI_IP_FIT_THRESHOLDS = {
  BEST: 0.729,
  GOOD: 0.608,
  OKAY: 0.426,
} as const;

export const MINI_IP_FIT_LABELS_VI: Record<MiniIpFitTier, string> = {
  BEST: "Tương đồng rất cao",
  GOOD: "Tương đồng cao",
  OKAY: "Tương đồng vừa phải",
  NO_MATCH: "Không đạt ngưỡng đề xuất",
  INVALID_PROFILE: "Chưa đủ cơ sở đánh giá",
};

export const MAJOR_SIMILARITY_LABELS_VI: Record<MatchedFitTier, string> = {
  BEST: "Có nghề liên quan tương đồng rất cao",
  GOOD: "Có nghề liên quan tương đồng cao",
  OKAY: "Có nghề liên quan tương đồng vừa phải",
};

export const JOB_ZONE_LABELS_VI: Record<number, { short: string; label: string; description: string }> = {
  1: {
    short: "Mức 1",
    label: "Mức chuẩn bị 1 — Ít hoặc không cần đào tạo trước",
    description: "Công việc cần ít kinh nghiệm hoặc đào tạo trước khi bắt đầu.",
  },
  2: {
    short: "Mức 1–2",
    label: "Mức chuẩn bị 1–2 — Cần đào tạo cơ bản",
    description: "Thường cần tốt nghiệp THPT và một ít kinh nghiệm hoặc đào tạo nghề ngắn hạn (O*NET 31.0 gộp Mức 1–2).",
  },
  3: {
    short: "Mức 3",
    label: "Mức chuẩn bị 3 — Cần đào tạo trung cấp / cao đẳng",
    description: "Thường yêu cầu đào tạo nghề chuyên môn, cao đẳng hoặc kinh nghiệm liên quan.",
  },
  4: {
    short: "Mức 4",
    label: "Mức chuẩn bị 4 — Cần trình độ đại học",
    description: "Hầu hết các nghề nghiệp nhóm này yêu cầu bằng cử nhân đại học.",
  },
  5: {
    short: "Mức 5",
    label: "Mức chuẩn bị 5 — Cần đào tạo chuyên sâu / sau đại học",
    description: "Thường yêu cầu bằng đại học chuyên ngành dài hạn, thạc sĩ, tiến sĩ hoặc chứng chỉ hành nghề.",
  },
};

/** Phân nhóm lĩnh vực nghề nghiệp chuẩn O*NET-SOC 2 chữ số đầu bằng tiếng Việt. */
export const ONET_SOC_SECTOR_VI: Record<string, string> = {
  "11": "Quản lý và điều hành",
  "13": "Kinh doanh và hoạt động tài chính",
  "15": "Máy tính và toán học",
  "17": "Kiến trúc và kỹ thuật",
  "19": "Khoa học đời sống, tự nhiên và xã hội",
  "21": "Dịch vụ cộng đồng và xã hội",
  "23": "Pháp lý và tư pháp",
  "25": "Giáo dục, đào tạo và thư viện",
  "27": "Nghệ thuật, thiết kế, giải trí và truyền thông",
  "29": "Chăm sóc sức khỏe và y tế chuyên môn",
  "31": "Hỗ trợ chăm sóc sức khỏe",
  "33": "Dịch vụ bảo vệ và an toàn",
  "35": "Chế biến và phục vụ ẩm thực",
  "37": "Vệ sinh, bảo dưỡng tòa nhà và cảnh quan",
  "39": "Chăm sóc và dịch vụ cá nhân",
  "41": "Bán hàng và thương mại",
  "43": "Văn phòng và hỗ trợ hành chính",
  "45": "Nông nghiệp, lâm nghiệp và thủy sản",
  "47": "Xây dựng và khai thác",
  "49": "Lắp đặt, bảo trì và sửa chữa kỹ thuật",
  "51": "Sản xuất và gia công chế tạo",
  "53": "Vận tải và di chuyển vật liệu",
  "55": "An ninh – Quốc phòng",
};

export function getOnetSectorVi(code: string): string {
  const prefix = code.trim().slice(0, 2);
  return ONET_SOC_SECTOR_VI[prefix] ?? "Đa lĩnh vực nghề nghiệp";
}

/** Bản ghi nghề nghiệp O*NET chính thức lưu trong database nội bộ (chỉ lấy điểm Scale ID = OI). */
export interface OnetOccupationRecord {
  code: string;
  titleEn: string;
  titleVi: string | null;
  descriptionEn: string;
  descriptionVi: string | null;
  tasksVi?: string[];
  scores: Record<RiasecType, number>;
  jobZone: number | null;
  /** Lưu tách biệt từ Scale ID = IH để hỗ trợ khám phá theo nhóm nổi trội; KHÔNG dùng tính Pearson. */
  highPointCodes: RiasecType[];
  dataVersion: string;
  sourceUpdatedAt: string | null;
}

/** Bản ghi liên kết nhiều-nhiều Ngành Việt Nam <-> Nghề O*NET-SOC. */
export interface MajorOccupationMappingRecord {
  majorId: string;
  onetSocCode: string;
  relationType: MajorOccupationRelationType;
  evidence: string;
  cipRefs: string[];
  verificationStatus: MappingVerificationStatus;
  mappingVersion: string;
  note?: string;
}

/** Một nghề nghiệp đạt ngưỡng sau khi đối chiếu Pearson Correlation. */
export interface MatchedOccupation {
  code: string;
  titleEn: string;
  titleVi: string | null;
  descriptionEn: string;
  descriptionVi: string | null;
  tasksVi?: string[];
  jobZone: number | null;
  /** Điểm 6 chiều RIASEC chính thức của nghề từ O*NET (thang 1..7) để vẽ biểu đồ so sánh. */
  scores?: Record<RiasecType, number>;
  /** Các nhóm sở thích nổi trội nhất của nghề theo O*NET (High-Point Codes). */
  highPointCodes?: RiasecType[];
  /** Hệ số tương quan Pearson r gốc chưa làm tròn trước khi phân loại. */
  correlation: number;
  tier: MatchedFitTier;
  tierLabelVi: string;
  /** Nghề này đã có ít nhất 1 liên kết ngành Việt Nam được xác minh hay chưa. */
  hasVerifiedMajorMapping?: boolean;
}

export interface SuggestedMajorSchoolBrief {
  id: string;
  slug: string;
  code: string;
  name: string;
  shortName?: string;
  region: Region;
  type: SchoolType;
}

export interface MajorBasisOccupation {
  code: string;
  titleEn: string;
  titleVi: string | null;
  relationType: MajorOccupationRelationType;
  tier: MatchedFitTier;
  tierLabelVi: string;
  correlation: number;
  evidence: string;
  cipRefs: string[];
  jobZone: number | null;
}

/** Một ngành đào tạo Việt Nam được gợi ý từ nghề nghiệp O*NET đạt ngưỡng thông qua mapping đã xác minh. */
export interface VerifiedMajorRecommendation {
  major: Pick<Major, "id" | "slug" | "code" | "name" | "groupId" | "summary">;
  groupName: string;
  /** Mức tương đồng định tính dựa trên nghề liên quan trực tiếp (hoặc mở rộng nếu chỉ có liên kết mở rộng). */
  similarityTier: MatchedFitTier;
  similarityLabelVi: string;
  /** True nếu ngành chỉ khớp qua nghề liên quan trực tiếp; false nếu chỉ có liên kết mở rộng. */
  hasDirectMatch: boolean;
  /** Hệ số tương quan cao nhất của nghề liên quan trực tiếp làm căn cứ xếp hạng (null nếu chỉ có mở rộng). */
  topDirectCorrelation: number | null;
  /** Hệ số tương quan cao nhất trong các nghề liên quan đã khớp. */
  topCorrelation: number;
  /** Các nghề O*NET đạt ngưỡng là căn cứ đưa ngành này vào danh sách. */
  basisOccupations: MajorBasisOccupation[];
  /** Câu giải thích rõ nghề nào là căn cứ đưa ngành vào danh sách (không khẳng định cả ngành đồng nhất). */
  reasonSummary: string;
  programCount: number;
  schoolCount: number;
  schools: SuggestedMajorSchoolBrief[];
}

/** Tổng hợp toàn bộ kết quả đối chiếu nghề & gợi ý ngành trả về từ backend. */
export interface RiasecRecommendationReport {
  status: AssessmentProfileStatus;
  invalidReason: AssessmentInvalidReason | null;
  lowDifferentiationNote: boolean;
  occupations: MatchedOccupation[];
  /** Tổng số nghề đạt ngưỡng (>= 0.426) trong phạm vi lọc Job Zone trước khi áp dụng quy tắc rút gọn > 200 nghề. */
  totalMatchedOccupations: number;
  /** Các mức bị ẩn tự động theo quy tắc Mini-IP khi danh sách ban đầu > 200 nghề. */
  autoHiddenTiers: MatchedFitTier[];
  /** Các nghề đạt ngưỡng cao nhưng hiện chưa có liên kết ngành Việt Nam đã xác minh. */
  unmappedOccupations: MatchedOccupation[];
  /** Danh sách ngành học Việt Nam được gợi ý từ mapping đã xác minh. */
  majors: VerifiedMajorRecommendation[];
  /** Thống kê minh bạch về độ phủ dữ liệu thực tế trong hệ thống. */
  coverage: {
    totalOnetOccupations: number;
    verifiedMajorCount: number;
    totalVisibleMajorCount: number;
    unmappedMajorCount: number;
    onetDataVersion: string;
    mappingVersion: string;
    matchingAlgorithmVersion: string;
  };
  appliedFilters: {
    jobZones: number[];
    override200Cap: boolean;
  };
}

/** Bản ghi lưu trữ bất biến một lần hoàn thành trắc nghiệm Holland trong PostgreSQL. */
export interface AssessmentResultRecord {
  id: string;
  userId: string | null;
  subject: string;
  scores: Record<RiasecType, number>;
  maxScore: number;
  answered: number;
  status: AssessmentProfileStatus;
  invalidReason: AssessmentInvalidReason | null;
  answers: Record<string, number> | null;
  assessmentVersion: string;
  scoringModelVersion: string;
  onetDataVersion: string;
  mappingVersion: string;
  summarySnapshot: {
    code: [RiasecType, RiasecType, RiasecType];
    ranking: RiasecType[];
    topOccupationCodes: string[];
    topMajorIds: string[];
    topMajorNames: string[];
  } | null;
  completedAt: string;
}
