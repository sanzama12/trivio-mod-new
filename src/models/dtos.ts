/**
 * MODEL LAYER — DATA TRANSFER OBJECTS (DTOs) & VIEW MODELS
 * Chứa các cấu trúc dữ liệu truyền tải giữa Service, Controller và View.
 * Độc lập với framework, UI rendering và database implementation.
 */

import type {
  AdmissionMethodKey,
  Combo,
  FitLevel,
  Major,
  MajorGroup,
  Program,
  Region,
  School,
  SchoolType,
} from "../domain/types";
import type { CuratedAssessment } from "../domain/curated-assessments";
import type { ProgramFilters } from "../services/program.filters";

// ==========================================
// 1. CATALOG & EXPLORATION DTOs
// ==========================================

export interface MajorListItem {
  major: Major;
  group: MajorGroup;
  programCount: number;
  schoolCount: number;
}

export interface MajorGroupSummary {
  group: MajorGroup;
  majorCount: number;
  programCount: number;
  schoolCount: number;
}

export interface SchoolCompareItem {
  school: School;
  unverifiedProgramCount?: number;
  tuitionMin: number;
  tuitionMax: number;
  cutoffMin: number | null;
  cutoffMax: number | null;
  hocbaMin: number | null;
  hocbaMax: number | null;
  topCombos: string[];
  trainingTypes: string[];
  durationMin: number | null;
  durationMax: number | null;
  totalQuota: number;
  programCount: number;
  majors: { id: string; name: string; code: string; latestCutoff: number | null }[];
  methods: { name: string; tag: string }[];
  cutoffsByYear: { year: number; avgScore: number; minScore: number; maxScore: number; count: number }[];
  programs: {
    id: string;
    name: string;
    admissionCode: string;
    sourceUrl?: string | null;
    sourceCheckedAt?: string | null;
    majorId: string;
    majorName: string;
    tuitionMin: number;
    tuitionMax: number;
    combos: string[];
    methods: { name: string; tag: string }[];
    cutoffs: { year: number; score: number }[];
  }[];
}

export interface MajorCompareItem {
  major: Major;
  group: MajorGroup;
  programCount: number;
  schoolCount: number;
  publicSchoolCount: number;
  regionCounts: Record<Region, number>;
  tuitionMin: number;
  tuitionMax: number;
  cutoffMin: number | null;
  cutoffMax: number | null;
  hocbaMin: number | null;
  hocbaMax: number | null;
  combos: string[];
  methods: string[];
  trainingTypes: string[];
  durationMin: number | null;
  durationMax: number | null;
  totalQuota: number;
  careers: string[];
  knowledge: string;
  careerOrientation: string;
  cutoffsByYear: { year: number; avgScore: number; minScore: number; maxScore: number; count: number }[];
  schools: {
    id: string;
    slug: string;
    name: string;
    shortName: string;
    code: string;
    region: Region;
    type: SchoolType;
    latestCutoff: number | null;
    tuitionMin: number;
    tuitionMax: number;
  }[];
}

// ==========================================
// 2. PROGRAM & SEARCH DTOs
// ==========================================

export interface FitInfo {
  level: FitLevel;
  label: string;
  diff: number;
  hint: string;
}

export type FitResult =
  | { fit: FitInfo; reason: null }
  | { fit: null; reason: "combo" | "method" };

export interface ProgramView {
  program: Program;
  school: School;
  major: Major;
  latestCutoff: number | null;
  cutoffMethod: AdmissionMethodKey;
  cutoffCombo?: string;
  fit: FitInfo | null;
}

export interface SearchSuggestion {
  label: string;
  patch: Partial<ProgramFilters>;
  count: number;
}

export interface ProgramSearchResult {
  items: ProgramView[];
  total: number;
  page: number;
  pageCount: number;
  pageSize: number;
  suggestions: SearchSuggestion[];
}

export interface SchoolSearchSummary {
  programCount: number;
  tuitionMin: number | null;
  tuitionMax: number | null;
  cutoffMin: number | null;
  cutoffMax: number | null;
  method: AdmissionMethodKey;
}

// ==========================================
// 3. RECOMMENDATION DTOs
// ==========================================

export interface MajorRecommendation {
  major: Major;
  group: MajorGroup;
  score: number;
  reasons: string[];
  knowledge: string;
  careerOrientation: string;
  /** Vị trí nghề nghiệp tiêu biểu do quản trị viên nhập. */
  careers: string[];
  schoolCount: number;
  programCount: number;
}

export interface MajorRecommendationFilter {
  groupIds?: string[];
  strongSubjectIds?: string[];
  interestMajorIds?: string[];
  interestIds?: string[];
  limit?: number;
}

// ==========================================
// 4. SCORING & ADMISSION EVALUATION DTOs
// ==========================================

export interface TieBreakerCriteria {
  mainSubject?: string;
  minMainScore?: number;
  preferredWishOrder?: number;
}

export interface ComboRank {
  code: string;
  raw: number;
}

// ==========================================
// 5. ADMIN & NOTIFICATION / DONATION DTOs
// ==========================================

export interface NotificationRecipient {
  id: string;
  name: string;
  email: string;
  verified: boolean;
  disabled: boolean;
}

export interface DonationRecord {
  id: string;
  donorName: string;
  donorEmail: string | null;
  amount: number;
  message: string | null;
  orderInfo: string;
  vnpTxnRef: string;
  vnpTransactionNo: string | null;
  vnpBankCode: string | null;
  vnpCardType: string | null;
  vnpPayDate: string | null;
  vnpResponseCode: string | null;
  status: "pending" | "success" | "failed" | "cancelled";
  ipAddress: string | null;
  createdAt: string;
  updatedAt: string;
  paidAt: string | null;
  userId?: string | null;
}

export interface ExpiredDonationRecord {
  id: string;
  donorName: string;
  donorEmail: string | null;
  amount: number;
  message: string | null;
  orderInfo: string;
  vnpTxnRef: string;
  ipAddress: string | null;
  userId: string | null;
  createdAt: string;
  expiredAt: string;
}

export interface DonationStats {
  totalRevenue: number;
  thisMonthRevenue: number;
  todayRevenue: number;
  totalCount: number;
  successCount: number;
  pendingCount: number;
  failedCount: number;
  avgAmount: number;
  maxAmount: number;
}

export interface DonationRangeReport {
  amount: number;
  successful: number;
  pending: number;
  average: number;
  daily: { day: string; amount: number; count: number }[];
}

// ==========================================
// 6. QUIZ & CAREER ASSESSMENT DTOs
// ==========================================

export interface CatalogSchoolBrief {
  id: string;
  slug: string;
  code: string;
  name: string;
  shortName?: string;
  region: Region;
  city: string;
  type: SchoolType;
}

export interface CatalogMajorBrief {
  id: string;
  slug: string;
  code: string;
  name: string;
  groupId: string;
  groupName: string;
  programCount: number;
  schoolCount: number;
}

export interface CuratedAssessmentPageData {
  assessment: CuratedAssessment;
  groups: MajorGroup[];
  schools: CatalogSchoolBrief[];
  majors: CatalogMajorBrief[];
  schoolIdsByGroup: Record<string, string[]>;
}
