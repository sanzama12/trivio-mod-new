/**
 * Barrel CHỈ dùng ở server (page server component, route handler).
 * Client component import trực tiếp các module thuần: scoring.service, program.filters, password.rules.
 */
export { programService } from "./program.service";
export type { ProgramView, ProgramSearchResult, SearchSuggestion } from "./program.service";
export * from "./program.filters";
export { catalogService } from "./catalog.service";
export type { MajorListItem } from "./catalog.service";
export { authService, MAX_LOGIN_ATTEMPTS } from "./auth.service";
export type { LoginResult, RegisterResult, GoogleProfile, ProfilePatch } from "./auth.service";
export { userDataService, mergeUserData, sanitizeUserData } from "./user-data.service";
export { buildGoogleAuthUrl, fetchGoogleProfile, isGoogleConfigured, GoogleOAuthError } from "./google-oauth.service";
export * from "./password.rules";
export * from "./scoring.service";
export { recommendationService, FOCUS_WEIGHTS } from "./recommendation.service";
export type { Recommendation, RecommendInput, RecommendFocus } from "./recommendation.service";
export { majorRecommendationService } from "./major-recommendation.service";
export type { MajorRecommendation, MajorRecommendationInput } from "./major-recommendation.service";
export { shareService, SHARE_DAYS, MAX_COMMENTS_PER_SHARE } from "./share.service";
export type { SharedView } from "./share.service";
export { adminService, validateProgramEdit } from "./admin.service";
export type { ProgramEditInput } from "./admin.service";

export { programYearService, validateYearRows } from "./program-year.service";
export { interestService, validateInterest, validateCareerInfo, slugifyInterest } from "./interest.service";
export { aiSourceService, matchAiSource, validateAiSource } from "./ai-source.service";
export { trendService } from "./trend.service";
export type { ProgramTrendRow, MajorTrendRow } from "./trend.service";
export { quizPageService } from "./quiz-page.service";
export { getRiasecMajorSuggestions } from "./riasec-major-suggestion.service";
export { notificationService } from "./notification.service";
export { donationService } from "./donation.service";
export { schoolComparisonService, sanitizeSchoolCompareIds, invalidateSchoolComparisonCache } from "./school-comparison.service";
export { schoolComparisonAiService, buildDeterministicFallbackInsight } from "./school-comparison-ai.service";
export { buildUniversityComparisonReport, COMPARISON_ENGINE_VERSION } from "./school-comparison.engine";
export { majorComparisonService, sanitizeMajorCompareIds, invalidateMajorComparisonCache } from "./major-comparison.service";
export { majorComparisonAiService, buildDeterministicMajorFallbackInsight } from "./major-comparison-ai.service";
export { buildMajorComparisonReport, MAJOR_COMPARISON_ENGINE_VERSION } from "./major-comparison.engine";
export { profileHubService } from "./profile-hub.service";
