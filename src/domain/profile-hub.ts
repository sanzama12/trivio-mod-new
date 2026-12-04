/**
 * DOMAIN LAYER — Hồ sơ cá nhân & Trung tâm quản lý tài khoản (Personal Profile Management).
 * Thuần kiểu dữ liệu và quy tắc xác thực cơ bản; không truy cập cơ sở dữ liệu hay trình duyệt.
 */
import type { Region, RiasecType, SchoolType } from "./types";
import type { AssessmentInvalidReason, AssessmentProfileStatus } from "./onet-riasec";
import type { BigFiveRawScores, BigFiveResultStatus, OceanNormalizedScores, OceanRawScores } from "./bigfive";

export const MAX_FAVORITE_SCHOOLS = 100;
export const MAX_FAVORITE_MAJORS = 100;
export const MAX_SAVED_COMPARISONS = 24;
export const MAX_SCHOOL_COMPARE_ITEMS = 3;
export const MAX_MAJOR_COMPARE_ITEMS = 3;
export const MAX_PERSONAL_CHOICES = 15;
export const MAX_ASSESSMENT_HISTORY = 30;
export const MAX_AVATAR_BYTES = 2 * 1024 * 1024; // 2 MB

export type GradeLevel = "lop-10" | "lop-11" | "lop-12" | "thi-sinh-tu-do" | "sinh-vien";

export const GRADE_LEVELS: readonly GradeLevel[] = [
  "lop-10",
  "lop-11",
  "lop-12",
  "thi-sinh-tu-do",
  "sinh-vien",
] as const;

export const GRADE_LEVEL_LABELS: Record<GradeLevel, string> = {
  "lop-10": "Lớp 10",
  "lop-11": "Lớp 11",
  "lop-12": "Lớp 12",
  "thi-sinh-tu-do": "Thí sinh tự do",
  "sinh-vien": "Sinh viên đại học",
};

export function isGradeLevel(value: unknown): value is GradeLevel {
  return typeof value === "string" && (GRADE_LEVELS as readonly string[]).includes(value);
}

/** Chuẩn hoá số điện thoại Việt Nam (tuỳ chọn). Hợp lệ: 10 chữ số bắt đầu 0 hoặc +84 theo sau 9 số. */
export function normalizeVnPhone(raw: unknown): { ok: true; value: string | null } | { ok: false; message: string } {
  if (raw == null) return { ok: true, value: null };
  if (typeof raw !== "string") return { ok: false, message: "Số điện thoại không hợp lệ." };
  const stripped = raw.trim().replace(/[\s.-]+/g, "");
  if (!stripped) return { ok: true, value: null };
  const normalized = stripped.startsWith("+84") ? `0${stripped.slice(3)}` : stripped;
  if (!/^0[35789]\d{8}$/.test(normalized)) {
    return { ok: false, message: "Số điện thoại Việt Nam cần gồm 10 chữ số hợp lệ (VD: 0912345678)." };
  }
  return { ok: true, value: normalized };
}

/** Lưu chỉ ID đối tượng và thời điểm lưu (không sao chép thông tin trường/ngành). */
export interface FavoriteEntityRecord {
  id: string;
  savedAt: string;
}

export type SavedComparisonKind = "school" | "major";

export interface SavedComparisonRecord {
  id: string;
  kind: SavedComparisonKind;
  name: string;
  itemIds: string[];
  savedAt: string;
  updatedAt: string;
}

/** Nguyện vọng cá nhân tham khảo — không phải đăng ký xét tuyển chính thức. */
export interface PersonalChoiceRecord {
  id: string;
  schoolId: string;
  majorId: string;
  programId: string | null;
  priority: number;
  admissionYear: number;
  note: string;
  createdAt: string;
  updatedAt: string;
}

/** Bản ghi lịch sử kết quả trắc nghiệm (dùng chung Holland RIASEC & Big Five OCEAN, không ghi đè lần làm trước). */
export interface AssessmentHistoryRecord {
  id: string;
  kind: "riasec" | "bigfive";
  title: string;
  completedAt: string;
  assessmentVersion: string;
  scoringModelVersion: string;
  onetDataVersion?: string;
  mappingVersion?: string;
  /** Mã 3 ký tự tham khảo (chỉ áp dụng cho Holland RIASEC). */
  code: [RiasecType, RiasecType, RiasecType];
  /** Điểm thực tế từng nhóm RIASEC (0–20 cho O*NET Mini-IP 30 câu; 0–40 cho bản cũ 60 câu). */
  scores?: Record<RiasecType, number>;
  maxScore?: number;
  status?: AssessmentProfileStatus;
  invalidReason?: AssessmentInvalidReason | null;
  percents: Record<RiasecType, number>;
  ranking: RiasecType[];
  /** Dữ liệu Big Five IPIP-BFM-50 (chỉ có khi `kind === "bigfive"`). */
  bigFiveRaw?: BigFiveRawScores;
  oceanRaw?: OceanRawScores;
  oceanNormalized?: OceanNormalizedScores;
  bigFiveStatus?: BigFiveResultStatus;
  summary: string;
  recommendedMajorIds: string[];
}

export interface UserPrivacySettings {
  notificationsEnabled: boolean;
  admissionAlertsEnabled: boolean;
  aiPersonalizationEnabled: boolean;
  updatedAt: string;
}

export const DEFAULT_PRIVACY_SETTINGS: UserPrivacySettings = {
  notificationsEnabled: true,
  admissionAlertsEnabled: true,
  aiPersonalizationEnabled: false,
  updatedAt: "2026-01-01T00:00:00.000Z",
};

export interface EmailChangeRecord {
  userId: string;
  newEmail: string;
  otpHash: string;
  expiresAt: string;
  attempts: number;
  issuedAt: string;
  windowStartedAt: string;
  issuedCount: number;
}

/* ───────────── Read models trả về cho Trung tâm Hồ sơ cá nhân ───────────── */

export interface ResolvedFavoriteSchool {
  id: string;
  savedAt: string;
  available: boolean;
  slug?: string;
  code?: string;
  name: string;
  shortName?: string;
  city?: string;
  region?: Region;
  type?: SchoolType;
  logoUrl?: string | null;
}

export interface ResolvedFavoriteMajor {
  id: string;
  savedAt: string;
  available: boolean;
  slug?: string;
  code?: string;
  name: string;
  groupName?: string;
  schoolCount?: number;
}

export interface ResolvedComparisonItem {
  id: string;
  name: string;
  slug?: string;
  available: boolean;
}

export interface ResolvedSavedComparison {
  id: string;
  kind: SavedComparisonKind;
  name: string;
  itemIds: string[];
  items: ResolvedComparisonItem[];
  savedAt: string;
  updatedAt: string;
  hasUnavailableItems: boolean;
  openHref: string;
}

export interface ResolvedPersonalChoice {
  id: string;
  priority: number;
  admissionYear: number;
  note: string;
  createdAt: string;
  updatedAt: string;
  schoolId: string;
  schoolName: string;
  schoolShortName: string;
  schoolSlug?: string;
  schoolAvailable: boolean;
  majorId: string;
  majorName: string;
  majorCode?: string;
  majorSlug?: string;
  majorAvailable: boolean;
  programId: string | null;
  programSlug?: string;
  programAvailable: boolean;
}

export interface ResolvedAssessmentResult extends AssessmentHistoryRecord {
  recommendedMajors: Array<{ id: string; slug: string; name: string }>;
  detailHref: string;
}

export interface ProfileDonationItem {
  id: string;
  vnpTxnRef: string;
  amount: number;
  message: string | null;
  status: "pending" | "success" | "failed" | "cancelled";
  createdAt: string;
  paidAt: string | null;
  vnpBankCode?: string | null;
  vnpTransactionNo?: string | null;
}

export interface ProfileRecentActivity {
  id: string;
  kind: "assessment" | "favorite-school" | "favorite-major" | "comparison" | "choice" | "chat" | "donation";
  title: string;
  subtitle: string;
  at: string;
  href?: string;
}

export interface ProfileHubOverview {
  savedSchoolsCount: number;
  savedMajorsCount: number;
  completedAssessmentsCount: number;
  savedComparisonsCount: number;
  choicesCount: number;
  chatConversationsCount: number;
  donationsCount: number;
  latestAssessment: ResolvedAssessmentResult | null;
  recentActivities: ProfileRecentActivity[];
}

export interface ChoiceCatalogOption {
  schoolId: string;
  schoolName: string;
  schoolShortName: string;
  schoolCode: string;
  majors: Array<{
    majorId: string;
    majorName: string;
    majorCode: string;
    programId: string;
  }>;
}

export interface ProfileHubPayload {
  personal: {
    phone: string | null;
    gradeLevel: GradeLevel | null;
    pendingEmail: string | null;
  };
  overview: ProfileHubOverview;
  assessments: ResolvedAssessmentResult[];
  favoriteSchools: ResolvedFavoriteSchool[];
  favoriteMajors: ResolvedFavoriteMajor[];
  savedComparisons: ResolvedSavedComparison[];
  choices: ResolvedPersonalChoice[];
  donations: ProfileDonationItem[];
  privacy: UserPrivacySettings;
  choiceCatalog: ChoiceCatalogOption[];
}
