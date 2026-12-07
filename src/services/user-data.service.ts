/**
 * SERVICE LAYER — dữ liệu cá nhân đồng bộ theo tài khoản (trường/ngành yêu thích, so sánh đã lưu, hồ sơ điểm, kết quả trắc nghiệm).
 */
import type { AcademicPerformance, Goal, RecommendationPreferences, Region, RiasecResult, RiasecType, StoredProfile, UserData } from "../domain/types";
import {
  DEFAULT_PRIVACY_SETTINGS,
  isGradeLevel,
  MAX_ASSESSMENT_HISTORY,
  MAX_FAVORITE_MAJORS,
  MAX_FAVORITE_SCHOOLS,
  MAX_MAJOR_COMPARE_ITEMS,
  MAX_SAVED_COMPARISONS,
  MAX_SCHOOL_COMPARE_ITEMS,
  normalizeVnPhone,
  type AssessmentHistoryRecord,
  type FavoriteEntityRecord,
  type SavedComparisonRecord,
  type UserPrivacySettings,
} from "../domain/profile-hub";
import { RIASEC_INFO, RIASEC_ORDER } from "../domain/riasec";
import { repositories } from "@database/repositories";
import { ADMISSION_METHODS, isMethodKey, isValidSubjectScore, computeAdmissionScore, transcriptScores } from "./scoring.service";
import { sanitizeRiasecResult } from "./riasec.service";

const ID_RE = /^[a-z0-9][a-z0-9-]{0,99}$/;
const RECORD_ID_RE = /^[a-zA-Z0-9_-]{4,80}$/;

function validIso(value: unknown, fallback: string): string {
  if (typeof value === "string" && !Number.isNaN(Date.parse(value))) {
    return new Date(Date.parse(value)).toISOString();
  }
  return fallback;
}

function sanitizeFavorites(input: unknown, max: number): FavoriteEntityRecord[] {
  if (!Array.isArray(input)) return [];
  const now = new Date().toISOString();
  const seen = new Set<string>();
  const out: FavoriteEntityRecord[] = [];
  for (const item of input) {
    const id = typeof item === "string" ? item : isObj(item) && typeof item.id === "string" ? item.id : null;
    if (!id || !ID_RE.test(id) || seen.has(id)) continue;
    seen.add(id);
    const savedAt = isObj(item) ? validIso(item.savedAt, now) : now;
    out.push({ id, savedAt });
    if (out.length >= max) break;
  }
  return out;
}

export function buildAssessmentRecordFromRiasec(riasec: RiasecResult, recommendedMajorIds: string[] = []): AssessmentHistoryRecord {
  const isInvalid = riasec.status === "INVALID_PROFILE" || riasec.isFlatProfile;
  const topNames = riasec.code.map((c) => `${c} (${RIASEC_INFO[c].label})`).join(" · ");
  const isMiniIp = (riasec.maxScore ?? 0) === 20 || riasec.questionCount === 30;
  return {
    id: riasec.resultId || `riasec-${Date.parse(riasec.completedAt) || Date.now()}`,
    kind: "riasec",
    title: isMiniIp ? "Trắc nghiệm Holland Mini-IP (30 câu)" : "Trắc nghiệm hướng nghiệp Holland RIASEC (60 câu)",
    completedAt: riasec.completedAt,
    assessmentVersion: riasec.assessmentVersion,
    scoringModelVersion: riasec.scoringModelVersion,
    ...(riasec.onetDataVersion ? { onetDataVersion: riasec.onetDataVersion } : {}),
    ...(riasec.mappingVersion ? { mappingVersion: riasec.mappingVersion } : {}),
    code: riasec.code,
    ...(riasec.scores ? { scores: riasec.scores } : {}),
    ...(riasec.maxScore ? { maxScore: riasec.maxScore } : {}),
    ...(riasec.status ? { status: riasec.status } : {}),
    ...(riasec.invalidReason !== undefined ? { invalidReason: riasec.invalidReason } : {}),
    percents: riasec.percents,
    ranking: riasec.ranking,
    summary: isInvalid
      ? "Hồ sơ chưa đủ khả năng phân biệt sở thích (6 nhóm điểm bằng nhau). Khuyến nghị làm lại."
      : `Mã tham khảo ${riasec.code.join("")}: ${topNames}.`,
    recommendedMajorIds: isInvalid ? [] : recommendedMajorIds.filter((id) => ID_RE.test(id)).slice(0, 6),
  };
}

function sanitizeAssessmentHistory(input: unknown, latestRiasec: RiasecResult | null): AssessmentHistoryRecord[] {
  const out: AssessmentHistoryRecord[] = [];
  const seenByKey = new Set<string>();
  if (Array.isArray(input)) {
    for (const item of input) {
      if (!isObj(item) || item.kind !== "riasec" || typeof item.completedAt !== "string" || Number.isNaN(Date.parse(item.completedAt))) continue;
      if (!Array.isArray(item.code) || item.code.length !== 3 || !item.code.every((c) => RIASEC_ORDER.includes(c as RiasecType))) continue;
      if (!isObj(item.percents)) continue;
      const completedAt = new Date(Date.parse(item.completedAt)).toISOString();
      const id = typeof item.id === "string" && RECORD_ID_RE.test(item.id) ? item.id : `riasec-${Date.parse(completedAt)}`;
      const dedupeKey = `${id}|${completedAt}`;
      if (seenByKey.has(dedupeKey) || seenByKey.has(completedAt)) continue;
      seenByKey.add(dedupeKey);
      seenByKey.add(completedAt);
      const percents = Object.fromEntries(
        RIASEC_ORDER.map((t) => {
          const val = Number((item.percents as Record<string, unknown>)[t]);
          return [t, Number.isFinite(val) ? Math.max(0, Math.min(100, Math.round(val))) : 0];
        }),
      ) as AssessmentHistoryRecord["percents"];
      const maxScore = item.maxScore === 20 || item.maxScore === 40 ? item.maxScore : undefined;
      let scores: Record<RiasecType, number> | undefined;
      if (isObj(item.scores)) {
        const cap = maxScore ?? 40;
        const ok = RIASEC_ORDER.every((t) => {
          const v = (item.scores as Record<string, unknown>)[t];
          return typeof v === "number" && Number.isFinite(v) && v >= 0 && v <= cap;
        });
        if (ok) {
          scores = Object.fromEntries(
            RIASEC_ORDER.map((t) => [t, Number((item.scores as Record<string, unknown>)[t])]),
          ) as Record<RiasecType, number>;
        }
      }
      const ranking = Array.isArray(item.ranking) && item.ranking.length === 6 && item.ranking.every((c) => RIASEC_ORDER.includes(c as RiasecType))
        ? (item.ranking as AssessmentHistoryRecord["ranking"])
        : [...RIASEC_ORDER].sort((a, b) => percents[b] - percents[a]);
      const code = item.code as AssessmentHistoryRecord["code"];
      const status = item.status === "INVALID_PROFILE" || item.status === "VALID" ? item.status : undefined;
      const invalidReason =
        item.invalidReason === "ALL_SAME_ANSWERS" || item.invalidReason === "FLAT_PROFILE"
          ? item.invalidReason
          : null;
      out.push({
        id,
        kind: "riasec",
        title: typeof item.title === "string" && item.title.trim().length >= 3 ? item.title.trim().slice(0, 120) : "Trắc nghiệm hướng nghiệp Holland RIASEC",
        completedAt,
        assessmentVersion: typeof item.assessmentVersion === "string" ? item.assessmentVersion.slice(0, 80) : "riasec-v1",
        scoringModelVersion: typeof item.scoringModelVersion === "string" ? item.scoringModelVersion.slice(0, 80) : "riasec-score-v1",
        ...(typeof item.onetDataVersion === "string" ? { onetDataVersion: item.onetDataVersion.slice(0, 60) } : {}),
        ...(typeof item.mappingVersion === "string" ? { mappingVersion: item.mappingVersion.slice(0, 60) } : {}),
        code,
        ...(scores ? { scores } : {}),
        ...(maxScore ? { maxScore } : {}),
        ...(status ? { status } : {}),
        ...(status ? { invalidReason } : {}),
        percents,
        ranking,
        summary: typeof item.summary === "string" && item.summary.trim() ? item.summary.trim().slice(0, 300) : `Mã tham khảo ${code.join("")}`,
        recommendedMajorIds: Array.isArray(item.recommendedMajorIds)
          ? Array.from(new Set(item.recommendedMajorIds.filter((mid): mid is string => typeof mid === "string" && ID_RE.test(mid)))).slice(0, 6)
          : [],
      });
    }
  }
  // Tự động bảo toàn kết quả mới nhất vào lịch sử nếu chưa có (không ghi đè lịch sử cũ).
  if (latestRiasec && !seenByKey.has(latestRiasec.completedAt)) {
    out.push(buildAssessmentRecordFromRiasec(latestRiasec));
  }
  return out
    .sort((a, b) => Date.parse(b.completedAt) - Date.parse(a.completedAt))
    .slice(0, MAX_ASSESSMENT_HISTORY);
}

function sanitizeSavedComparisons(input: unknown): SavedComparisonRecord[] {
  if (!Array.isArray(input)) return [];
  const now = new Date().toISOString();
  const seen = new Set<string>();
  const out: SavedComparisonRecord[] = [];
  for (const item of input) {
    if (!isObj(item) || (item.kind !== "school" && item.kind !== "major") || !Array.isArray(item.itemIds)) continue;
    const cap = item.kind === "school" ? MAX_SCHOOL_COMPARE_ITEMS : MAX_MAJOR_COMPARE_ITEMS;
    const itemIds = Array.from(
      new Set(item.itemIds.filter((x): x is string => typeof x === "string" && ID_RE.test(x))),
    ).slice(0, cap);
    if (itemIds.length < 2) continue;
    const id = typeof item.id === "string" && RECORD_ID_RE.test(item.id)
      ? item.id
      : `${item.kind}-${itemIds.join("_").slice(0, 60)}`;
    if (seen.has(id)) continue;
    seen.add(id);
    const savedAt = validIso(item.savedAt, now);
    out.push({
      id,
      kind: item.kind,
      name: typeof item.name === "string" && item.name.trim() ? item.name.trim().slice(0, 120) : `So sánh ${item.kind === "school" ? "trường" : "ngành"} (${itemIds.length})`,
      itemIds,
      savedAt,
      updatedAt: validIso(item.updatedAt, savedAt),
    });
    if (out.length >= MAX_SAVED_COMPARISONS) break;
  }
  return out.sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt));
}

function sanitizePrivacySettings(input: unknown): UserPrivacySettings {
  if (!isObj(input)) return { ...DEFAULT_PRIVACY_SETTINGS };
  return {
    notificationsEnabled: typeof input.notificationsEnabled === "boolean" ? input.notificationsEnabled : true,
    admissionAlertsEnabled: typeof input.admissionAlertsEnabled === "boolean" ? input.admissionAlertsEnabled : true,
    aiPersonalizationEnabled: typeof input.aiPersonalizationEnabled === "boolean" ? input.aiPersonalizationEnabled : false,
    updatedAt: validIso(input.updatedAt, DEFAULT_PRIVACY_SETTINGS.updatedAt),
  };
}

export type UserDataInput = Omit<UserData, "updatedAt">;

export const emptyUserData = (): UserData => ({
  profile: null,
  goal: null,
  preferences: null,
  updatedAt: new Date(0).toISOString(),
});

const REGIONS: Region[] = ["bac", "trung", "nam"];
const COMBO_RE = /^[A-Z]\d{2}$/;

/** Làm sạch mục tiêu (đặt qua hội thoại). Sai kiểu → bỏ trường đó, không làm hỏng cả mục tiêu. */
export function sanitizeGoal(input: unknown): Goal | null {
  if (!isObj(input) || typeof input.updatedAt !== "string" || Number.isNaN(Date.parse(input.updatedAt))) return null;
  const method = isMethodKey(input.method) ? input.method : "thpt";
  const max = ADMISSION_METHODS[method].max;
  const score = typeof input.targetScore === "number" && Number.isFinite(input.targetScore) && input.targetScore > 0 && input.targetScore <= max ? Math.round(input.targetScore * 100) / 100 : null;
  const budget = typeof input.budgetMax === "number" && Number.isFinite(input.budgetMax) && input.budgetMax > 0 && input.budgetMax < 10_000 ? Math.round(input.budgetMax) : null;
  return {
    majorId: typeof input.majorId === "string" && ID_RE.test(input.majorId) ? input.majorId : null,
    method,
    combo: ADMISSION_METHODS[method].needsCombo && typeof input.combo === "string" && COMBO_RE.test(input.combo) ? input.combo : null,
    targetScore: score,
    refProgramId: typeof input.refProgramId === "string" && ID_RE.test(input.refProgramId) ? input.refProgramId : null,
    regions: Array.isArray(input.regions) ? Array.from(new Set(input.regions.filter((r): r is Region => REGIONS.includes(r as Region)))) : [],
    budgetMax: budget,
    updatedAt: new Date(Date.parse(input.updatedAt)).toISOString(),
  };
}

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);

export function sanitizeRecommendationPreferences(input: unknown): RecommendationPreferences | null {
  if (!isObj(input) || typeof input.updatedAt !== "string" || Number.isNaN(Date.parse(input.updatedAt))) return null;
  const ids = (value: unknown, max: number) =>
    Array.isArray(value)
      ? Array.from(new Set(value.filter((id): id is string => typeof id === "string" && ID_RE.test(id)))).slice(0, max)
      : [];
  const perf =
    typeof input.academicPerformance === "string" && ["xuat-sac", "gioi", "kha", "trung-binh"].includes(input.academicPerformance)
      ? (input.academicPerformance as AcademicPerformance)
      : undefined;
  const estScore =
    typeof input.estimatedScore === "number" && Number.isFinite(input.estimatedScore) && input.estimatedScore >= 0 && input.estimatedScore <= 30
      ? Math.round(input.estimatedScore * 100) / 100
      : undefined;
  const estCombo = typeof input.estimatedCombo === "string" && COMBO_RE.test(input.estimatedCombo) ? input.estimatedCombo : undefined;
  const targetRegions = Array.isArray(input.targetRegions)
    ? Array.from(new Set(input.targetRegions.filter((r): r is Region => REGIONS.includes(r as Region))))
    : undefined;
  const budget =
    typeof input.budgetMax === "number" && Number.isFinite(input.budgetMax) && input.budgetMax > 0 && input.budgetMax < 10_000
      ? Math.round(input.budgetMax)
      : undefined;

  const res: RecommendationPreferences = {
    groupIds: ids(input.groupIds, 12),
    interestMajorIds: ids(input.interestMajorIds, 20),
    strongSubjectIds: ids(input.strongSubjectIds, 12),
    useSavedBehavior: input.useSavedBehavior === true,
    updatedAt: new Date(Date.parse(input.updatedAt)).toISOString(),
  };

  const interestIds = ids(input.interestIds, 20);
  if (interestIds.length) res.interestIds = interestIds;
  if (perf) res.academicPerformance = perf;
  if (estScore != null) res.estimatedScore = estScore;
  if (estCombo) res.estimatedCombo = estCombo;
  if (targetRegions?.length) res.targetRegions = targetRegions;
  if (budget != null) res.budgetMax = budget;

  return res;
}

function sanitizeProfile(input: unknown): StoredProfile | null {
  if (
    !isObj(input) ||
    typeof input.combo !== "string" ||
    !isObj(input.scores) ||
    !isObj(input.admission) ||
    typeof input.admission.total !== "number" ||
    typeof input.admission.rawTotal !== "number" ||
    typeof input.updatedAt !== "string" ||
    (input.method !== undefined && !isMethodKey(input.method))
  ) {
    return null;
  }
  if (!Number.isFinite(input.admission.rawTotal) || input.admission.rawTotal < 0 || input.admission.rawTotal > 30 ||
      !["KV1", "KV2-NT", "KV2", "KV3"].includes(input.priorityRegion as string) ||
      !["none", "UT1", "UT2"].includes(input.priorityGroup as string) ||
      (input.admissionSeason !== undefined && input.admissionSeason !== 2026) ||
      (input.graduationYear !== undefined && (typeof input.graduationYear !== "number" || !Number.isInteger(input.graduationYear) || input.graduationYear < 1900 || input.graduationYear > 2026))) return null;
  const scores: Record<string, number> = {};
  for (const [key, value] of Object.entries(input.scores)) {
    if (typeof key === "string" && key.length <= 20 && isValidSubjectScore(value)) scores[key] = value;
  }
  const scoresByMethod: StoredProfile["scoresByMethod"] = {};
  const combosByMethod: StoredProfile["combosByMethod"] = {};
  for (const method of ["thpt", "hocba"] as const) {
    const source = isObj(input.scoresByMethod) ? input.scoresByMethod[method] : undefined;
    if (isObj(source)) scoresByMethod[method] = Object.fromEntries(Object.entries(source).filter(([id, value]) => id.length <= 20 && isValidSubjectScore(value))) as Record<string, number>;
    const combo = isObj(input.combosByMethod) ? input.combosByMethod[method] : undefined;
    if (typeof combo === "string" && /^[A-Z]\d{2}$/.test(combo)) combosByMethod[method] = combo;
  }
  const annual: NonNullable<StoredProfile["transcriptAnnualScores"]> = {};
  if (isObj(input.transcriptAnnualScores)) {
    for (const [id, values] of Object.entries(input.transcriptAnnualScores)) {
      if (id.length <= 20 && Array.isArray(values) && values.length === 3 && values.every(isValidSubjectScore)) annual[id] = values as [number, number, number];
    }
    scoresByMethod.hocba = transcriptScores(annual);
  }
  const methods = Array.isArray(input.methods) ? Array.from(new Set(input.methods.filter(isMethodKey))) : undefined;
  const interestMajorIds = Array.isArray(input.interestMajorIds)
    ? Array.from(new Set(input.interestMajorIds.filter((id): id is string => typeof id === "string" && ID_RE.test(id)))).slice(0, 20)
    : undefined;
  const perf =
    typeof input.academicPerformance === "string" && ["xuat-sac", "gioi", "kha", "trung-binh"].includes(input.academicPerformance)
      ? (input.academicPerformance as AcademicPerformance)
      : undefined;
  const estScore =
    typeof input.estimatedScore === "number" && Number.isFinite(input.estimatedScore) && input.estimatedScore >= 0 && input.estimatedScore <= 30
      ? Math.round(input.estimatedScore * 100) / 100
      : undefined;

  const profile = input as unknown as StoredProfile;
  return {
    ...profile,
    combo: input.combo.slice(0, 5),
    scores,
    scoresByMethod: Object.keys(scoresByMethod).length ? scoresByMethod : undefined,
    combosByMethod: Object.keys(combosByMethod).length ? combosByMethod : undefined,
    transcriptAnnualScores: isObj(input.transcriptAnnualScores) ? annual : undefined,
    admission: computeAdmissionScore(input.admission.rawTotal, profile.priorityRegion, profile.priorityGroup, profile.method ?? "thpt", profile),
    methods: methods?.length ? methods : undefined,
    interestMajorIds: interestMajorIds?.length ? interestMajorIds : undefined,
    ...(perf ? { academicPerformance: perf } : {}),
    ...(estScore != null ? { estimatedScore: estScore } : {}),
  };
}
const uniq = <T>(arr: T[], key: (x: T) => string) => {
  const seen = new Set<string>();
  return arr.filter((x) => (seen.has(key(x)) ? false : (seen.add(key(x)), true)));
};

/** Kiểm tra & làm sạch dữ liệu client gửi lên (không tin client, tự loại bỏ các trường đã ngừng hỗ trợ). */
export function sanitizeUserData(input: unknown): UserDataInput {
  const src = isObj(input) ? input : {};
  // Hỗ trợ chuyển tiếp các mục legacy dạng "school:<id>" sang `favoriteSchools`.
  const legacySchoolFavs: FavoriteEntityRecord[] = [];
  const rawSaved = Array.isArray(src.saved) ? src.saved : [];
  for (const entry of rawSaved) {
    if (typeof entry === "string" && entry.startsWith("school:")) {
      const sid = entry.slice("school:".length);
      if (ID_RE.test(sid)) legacySchoolFavs.push({ id: sid, savedAt: new Date().toISOString() });
    }
  }
  const profile = sanitizeProfile(src.profile);
  const riasec = sanitizeRiasecResult(src.riasec);
  const preferences = sanitizeRecommendationPreferences(src.preferences);
  const phoneChecked = normalizeVnPhone(src.phone);
  const favoriteSchools = uniq(
    [...sanitizeFavorites(src.favoriteSchools, MAX_FAVORITE_SCHOOLS), ...legacySchoolFavs],
    (x) => x.id,
  ).slice(0, MAX_FAVORITE_SCHOOLS);
  const prefMajorFavs: FavoriteEntityRecord[] = (preferences?.interestMajorIds ?? []).map((id) => ({
    id,
    savedAt: preferences?.updatedAt ?? new Date().toISOString(),
  }));
  const favoriteMajors = uniq(
    [...sanitizeFavorites(src.favoriteMajors, MAX_FAVORITE_MAJORS), ...prefMajorFavs],
    (x) => x.id,
  ).slice(0, MAX_FAVORITE_MAJORS);
  const assessmentHistory = sanitizeAssessmentHistory(src.assessmentHistory, riasec);
  const savedComparisons = sanitizeSavedComparisons(src.savedComparisons);
  const privacySettings = src.privacySettings !== undefined ? sanitizePrivacySettings(src.privacySettings) : undefined;

  const base: UserDataInput = { profile, riasec, goal: sanitizeGoal(src.goal), preferences };
  if (phoneChecked.ok && phoneChecked.value) base.phone = phoneChecked.value;
  if (isGradeLevel(src.gradeLevel)) base.gradeLevel = src.gradeLevel;
  if (favoriteSchools.length) base.favoriteSchools = favoriteSchools;
  if (favoriteMajors.length) base.favoriteMajors = favoriteMajors;
  if (assessmentHistory.length) base.assessmentHistory = assessmentHistory;
  if (savedComparisons.length) base.savedComparisons = savedComparisons;
  if (privacySettings) base.privacySettings = privacySettings;
  return base;
}

const newer = <T>(a: T | null, b: T | null, at: (x: T) => string): T | null => {
  if (!a) return b;
  if (!b) return a;
  return at(b) > at(a) ? b : a;
};

/**
 * Gộp dữ liệu trên máy (khách) vào dữ liệu tài khoản:
 * - Hồ sơ điểm, kết quả trắc nghiệm, trường/ngành yêu thích và so sánh đã lưu: hợp nhất không trùng lặp.
 */
export function mergeUserData(server: UserDataInput, local: UserDataInput): UserDataInput {
  const profile = newer(server.profile, local.profile, (x) => x.updatedAt);
  const goal = newer(server.goal ?? null, local.goal ?? null, (x) => x.updatedAt);
  const preferences = newer(server.preferences ?? null, local.preferences ?? null, (x) => x.updatedAt);
  const riasec = newer(server.riasec ?? null, local.riasec ?? null, (x) => x.completedAt);

  const favoriteSchools = uniq([...(server.favoriteSchools ?? []), ...(local.favoriteSchools ?? [])], (x) => x.id).slice(0, MAX_FAVORITE_SCHOOLS);
  const favoriteMajors = uniq([...(server.favoriteMajors ?? []), ...(local.favoriteMajors ?? [])], (x) => x.id).slice(0, MAX_FAVORITE_MAJORS);
  const assessmentHistory = uniq(
    [...(server.assessmentHistory ?? []), ...(local.assessmentHistory ?? [])].sort((a, b) => Date.parse(b.completedAt) - Date.parse(a.completedAt)),
    (x) => x.completedAt,
  ).slice(0, MAX_ASSESSMENT_HISTORY);
  const savedComparisons = uniq(
    [...(server.savedComparisons ?? []), ...(local.savedComparisons ?? [])],
    (x) => `${x.kind}:${x.itemIds.join(",")}`,
  ).slice(0, MAX_SAVED_COMPARISONS);
  const privacySettings = newer(server.privacySettings ?? null, local.privacySettings ?? null, (x) => x.updatedAt) ?? undefined;

  const out: UserDataInput = { profile, riasec, goal, preferences };
  if (server.phone ?? local.phone) out.phone = server.phone ?? local.phone;
  if (server.gradeLevel ?? local.gradeLevel) out.gradeLevel = server.gradeLevel ?? local.gradeLevel;
  if (favoriteSchools.length) out.favoriteSchools = favoriteSchools;
  if (favoriteMajors.length) out.favoriteMajors = favoriteMajors;
  if (assessmentHistory.length) out.assessmentHistory = assessmentHistory;
  if (savedComparisons.length) out.savedComparisons = savedComparisons;
  if (privacySettings) out.privacySettings = privacySettings;
  return out;
}

export const userDataService = {
  async get(userId: string): Promise<UserData> {
    const data = await repositories.userData.get(userId);
    return data ? { ...sanitizeUserData(data), updatedAt: data.updatedAt } : emptyUserData();
  },

  async replace(userId: string, input: unknown, expectedUpdatedAt: string): Promise<UserData | null> {
    const raw = isObj(input) ? input : {};
    const server = await this.get(userId);
    const clean = sanitizeUserData(input);
    // Bảo toàn các trường Trung tâm Hồ sơ Cá nhân nếu client sync payload không gửi kèm (tránh ghi đè mất dữ liệu).
    const preservedHistory = sanitizeAssessmentHistory(
      [...(server.assessmentHistory ?? []), ...(clean.assessmentHistory ?? [])],
      clean.riasec ?? null,
    );
    const mergedClean: UserDataInput = {
      ...clean,
      ...(raw.phone === undefined && server.phone ? { phone: server.phone } : {}),
      ...(raw.gradeLevel === undefined && server.gradeLevel ? { gradeLevel: server.gradeLevel } : {}),
      ...(raw.favoriteSchools === undefined && server.favoriteSchools?.length && !clean.favoriteSchools?.length
        ? { favoriteSchools: server.favoriteSchools }
        : {}),
      ...(raw.favoriteMajors === undefined && server.favoriteMajors?.length && !clean.favoriteMajors?.length
        ? { favoriteMajors: server.favoriteMajors }
        : {}),
      ...(preservedHistory.length ? { assessmentHistory: preservedHistory } : {}),
      ...(raw.savedComparisons === undefined && server.savedComparisons?.length
        ? { savedComparisons: server.savedComparisons }
        : {}),
      ...(raw.privacySettings === undefined && server.privacySettings
        ? { privacySettings: server.privacySettings }
        : {}),
    };
    return repositories.userData.compareAndSwap(userId, { ...mergedClean, updatedAt: new Date().toISOString() }, expectedUpdatedAt);
  },

  /** Cập nhật nguyên tử một phần UserData trực tiếp trên server (chống ghi đè đồng thời). */
  async mutate(userId: string, updater: (current: UserData) => UserDataInput): Promise<UserData> {
    for (let attempt = 0; attempt < 5; attempt++) {
      const server = await this.get(userId);
      const next = sanitizeUserData(updater(server));
      const updated = await repositories.userData.compareAndSwap(
        userId,
        { ...next, updatedAt: new Date().toISOString() },
        server.updatedAt,
      );
      if (updated) return updated;
    }
    throw new Error("Concurrent profile updates; please retry.");
  },

  /** Gọi ngay sau khi đăng nhập: gộp dữ liệu khách vào tài khoản, trả về bản đã gộp. */
  async mergeLocal(userId: string, local: unknown): Promise<{ data: UserData; added: number }> {
    for (let attempt = 0; attempt < 5; attempt++) {
      const server = await this.get(userId);
      const merged = mergeUserData(server, sanitizeUserData(local));
      const added =
        (merged.favoriteSchools ?? []).filter((f) => !(server.favoriteSchools ?? []).some((s) => s.id === f.id)).length +
        (merged.favoriteMajors ?? []).filter((f) => !(server.favoriteMajors ?? []).some((s) => s.id === f.id)).length;
      const data = await repositories.userData.compareAndSwap(userId, { ...merged, updatedAt: new Date().toISOString() }, server.updatedAt);
      if (data) return { data, added };
    }
    throw new Error("Concurrent account updates; retry synchronization.");
  },
};
