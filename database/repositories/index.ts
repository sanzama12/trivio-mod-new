/**
 * Điểm "cắm" repository duy nhất của ứng dụng (composition root cho lớp dữ liệu).
 * Thay implementation tại đây mà không phải sửa service hay UI.
 *
 * PostgreSQL là storage runtime duy nhất. Composition root không có fallback
 * filesystem/memory để lỗi cấu hình không bị che thành dữ liệu rỗng.
 */
import {
  postgresAnalyticsRepository,
  postgresAuditRepository,
  postgresChatAliasRepository,
  postgresChatLogRepository,
  postgresChatQuotaRepository,
  postgresChatHistoryRepository,
  postgresEmailChangeRepository,
  postgresImportBatchRepository,
  postgresNotificationRepository,
  postgresPasswordResetCodeRepository,
  postgresBigFiveDraftRepository,
  postgresQaRepository,
  postgresRiasecDraftRepository,
  postgresSurveyRepository,
  postgresSupplementaryRepository,
  postgresUserDataRepository,
} from "./postgres-documents";
import { postgresCatalogAdminRepository, postgresReferenceCatalogRepository } from "./postgres-catalog";
import { postgresMajorRepository, postgresProgramRepository, postgresSchoolRepository, postgresUserRepository } from "./postgres";
import { postgresAdminDashboardRepository } from "./postgres-admin-dashboard";

import { postgresProgramAdminRepository } from "./postgres-program-admin";
import { postgresDonationsRepository } from "./postgres-donations";
import { postgresChatbotKbRepository } from "./postgres-chatbot-kb";
import { postgresSchoolComparisonProfileRepository } from "./postgres-school-comparison";
import { postgresMajorComparisonProfileRepository } from "./postgres-major-comparison";
import {
  postgresAiSourceRepository,
  postgresInterestRepository,
  postgresMajorCareerRepository,
  postgresProgramYearRepository,
  postgresUsageRepository,
} from "./postgres-extras";
import {
  postgresAssessmentResultRepository,
  postgresMajorOccupationRepository,
  postgresOnetOccupationRepository,
} from "./postgres-onet-riasec";
import { postgresBigFiveResultRepository } from "./postgres-bigfive";

export const repositories = {
  donations: postgresDonationsRepository,
  chatbotKb: postgresChatbotKbRepository,
  schoolComparisonProfiles: postgresSchoolComparisonProfileRepository,
  majorComparisonProfiles: postgresMajorComparisonProfileRepository,
  aiSources: postgresAiSourceRepository,
  interests: postgresInterestRepository,
  majorCareers: postgresMajorCareerRepository,
  programYears: postgresProgramYearRepository,
  usage: postgresUsageRepository,
  adminDashboard: postgresAdminDashboardRepository,
  schools: postgresSchoolRepository,
  majors: postgresMajorRepository,
  programs: postgresProgramRepository,
  catalog: postgresReferenceCatalogRepository,
  /** Quản trị danh mục */
  programAdmin: postgresProgramAdminRepository,
  catalogAdmin: postgresCatalogAdminRepository,
  importBatches: postgresImportBatchRepository,
  users: postgresUserRepository,
  passwordResetCodes: postgresPasswordResetCodeRepository,
  emailChanges: postgresEmailChangeRepository,
  userData: postgresUserDataRepository,
  audit: postgresAuditRepository,
  chatLogs: postgresChatLogRepository,
  chatQuota: postgresChatQuotaRepository,
  chatHistory: postgresChatHistoryRepository,
  notifications: postgresNotificationRepository,
  chatAliases: postgresChatAliasRepository,
  analytics: postgresAnalyticsRepository,
  surveys: postgresSurveyRepository,
  supplementary: postgresSupplementaryRepository,
  qa: postgresQaRepository,
  riasecDrafts: postgresRiasecDraftRepository,
  bigFiveDrafts: postgresBigFiveDraftRepository,
  onetOccupations: postgresOnetOccupationRepository,
  majorOccupations: postgresMajorOccupationRepository,
  assessmentResults: postgresAssessmentResultRepository,
  bigFiveResults: postgresBigFiveResultRepository,
};

export { purgeRetiredWishlistDataOnce } from "./postgres-documents";
export { invalidateOnetRiasecCache } from "./postgres-onet-riasec";
export { invalidateChatbotKbCache } from "./postgres-chatbot-kb";
export type Repositories = typeof repositories;
export type { DonationRecord, DonationStats, ExpiredDonationRecord } from "./postgres-donations";
export type { ChatbotDbStats, ChatbotKbRecord, ChatbotLexiconEntry } from "./postgres-chatbot-kb";
export type {
  AssessmentResultRepository,
  AuditRepository,
  BigFiveDraftRepository,
  BigFiveResultRepository,
  CatalogRepository,
  ChatLogRepository,
  ChatHistoryRepository,
  MajorOccupationRepository,
  MajorRepository,
  OnetOccupationRepository,
  ProgramAdminRepository,
  ProgramRepository,
  SchoolRepository,
  UserDataRepository,
  UserRepository,
} from "./types";
