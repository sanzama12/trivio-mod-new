/**
 * SERVICE LAYER — Trung tâm Quản lý Hồ sơ Cá nhân (Personal Profile Management).
 *
 * Nguyên tắc kiến trúc:
 * - Bảo mật: mọi thao tác đều nhận `userId` đã xác thực từ phiên server (không tin user_id client).
 * - Không sao chép dữ liệu trường/ngành vào hồ sơ người dùng: chỉ lưu ID + metadata tối thiểu,
 *   khi hiển thị luôn truy xuất dữ liệu mới nhất từ danh mục gốc.
 * - Không tạo số liệu thống kê giả: mọi bộ đếm và hoạt động gần đây tính trực tiếp từ dữ liệu thật.
 */
import { randomUUID } from "node:crypto";
import { repositories } from "@database/repositories";
import {
  DEFAULT_PRIVACY_SETTINGS,
  isGradeLevel,
  MAX_FAVORITE_MAJORS,
  MAX_FAVORITE_SCHOOLS,
  MAX_MAJOR_COMPARE_ITEMS,
  MAX_PERSONAL_CHOICES,
  MAX_SAVED_COMPARISONS,
  MAX_SCHOOL_COMPARE_ITEMS,
  normalizeVnPhone,
  type ChoiceCatalogOption,
  type GradeLevel,
  type PersonalChoiceRecord,
  type ProfileHubPayload,
  type ProfileRecentActivity,
  type ResolvedAssessmentResult,
  type ResolvedFavoriteMajor,
  type ResolvedFavoriteSchool,
  type ResolvedPersonalChoice,
  type ResolvedSavedComparison,
  type SavedComparisonKind,
  type SavedComparisonRecord,
  type UserPrivacySettings,
} from "../domain/profile-hub";
import { authService, toPublicUser } from "./auth.service";
import { donationService } from "./donation.service";
import { buildAssessmentRecordFromRiasec, userDataService } from "./user-data.service";
import { assessmentRecordToRiasecResult } from "./riasec-assessment.service";
import { getRiasecMajorSuggestions } from "./riasec-major-suggestion.service";
import { matchMajor } from "./riasec.service";
import { isAuthenticMajorRecord } from "./major-onet-crosswalk";
import { bigFiveRecordToResult } from "./bigfive.service";

type ActionFail = { ok: false; field?: string; message: string };

export const profileHubService = {
  /** Tổng hợp toàn bộ dữ liệu thực tế cho Trung tâm Hồ sơ Cá nhân của `userId`. */
  async getHub(userId: string): Promise<ProfileHubPayload> {
    const [data, pendingEmailRec, chatConversations, donations, dbAssessments, dbBigFive, schools, majors, groups, programs] = await Promise.all([
      userDataService.get(userId),
      repositories.emailChanges.get(userId).catch(() => null),
      repositories.chatHistory.listByUser(userId, 20).catch(() => []),
      donationService.listForUser(userId).catch(() => []),
      repositories.assessmentResults.listByOwner({ userId, subject: `user:${userId}` }, 30).catch(() => []),
      repositories.bigFiveResults.listByOwner({ userId, subject: `user:${userId}` }, 30).catch(() => []),
      repositories.schools.findAll(),
      repositories.majors.findAll(),
      repositories.majors.findGroups(),
      repositories.programs.findAll(),
    ]);

    const visibleSchools = schools.filter((s) => !s.hidden);
    const visibleMajors = majors.filter((m) => !m.hidden);
    const visiblePrograms = programs.filter((p) => !p.hidden);

    const schoolMap = new Map(visibleSchools.map((s) => [s.id, s]));
    const majorMap = new Map(visibleMajors.map((m) => [m.id, m]));
    const groupMap = new Map(groups.map((g) => [g.id, g]));
    const programMap = new Map(visiblePrograms.map((p) => [p.id, p]));

    // Đếm số trường đào tạo mỗi ngành (tính trực tiếp từ danh mục thật)
    const schoolSetByMajor = new Map<string, Set<string>>();
    const majorsBySchool = new Map<string, Map<string, string>>(); // schoolId -> (majorId -> programId)
    for (const p of visiblePrograms) {
      if (!schoolMap.has(p.schoolId) || !majorMap.has(p.majorId)) continue;
      let sSet = schoolSetByMajor.get(p.majorId);
      if (!sSet) {
        sSet = new Set<string>();
        schoolSetByMajor.set(p.majorId, sSet);
      }
      sSet.add(p.schoolId);

      let mMap = majorsBySchool.get(p.schoolId);
      if (!mMap) {
        mMap = new Map<string, string>();
        majorsBySchool.set(p.schoolId, mMap);
      }
      if (!mMap.has(p.majorId)) mMap.set(p.majorId, p.id);
    }

    // 1. Trường yêu thích (hydrating từ danh mục gốc, xử lý gracefully trường đã bị xoá/ẩn)
    const favoriteSchools: ResolvedFavoriteSchool[] = (data.favoriteSchools ?? [])
      .map((fav) => {
        const s = schoolMap.get(fav.id);
        if (!s) {
          return {
            id: fav.id,
            savedAt: fav.savedAt,
            available: false,
            name: "Trường không còn hiển thị trong hệ thống",
          };
        }
        return {
          id: s.id,
          savedAt: fav.savedAt,
          available: true,
          slug: s.slug,
          code: s.code,
          name: s.name,
          shortName: s.shortName,
          city: s.city,
          region: s.region,
          type: s.type,
          logoUrl: s.logoUrl ?? null,
        };
      })
      .sort((a, b) => Date.parse(b.savedAt) - Date.parse(a.savedAt));

    // 2. Ngành yêu thích
    const favoriteMajors: ResolvedFavoriteMajor[] = (data.favoriteMajors ?? [])
      .map((fav) => {
        const m = majorMap.get(fav.id);
        if (!m) {
          return {
            id: fav.id,
            savedAt: fav.savedAt,
            available: false,
            name: "Ngành học không còn hiển thị trong hệ thống",
          };
        }
        return {
          id: m.id,
          savedAt: fav.savedAt,
          available: true,
          slug: m.slug,
          code: m.code,
          name: m.name,
          groupName: groupMap.get(m.groupId)?.name ?? m.groupId,
          schoolCount: schoolSetByMajor.get(m.id)?.size ?? 0,
        };
      })
      .sort((a, b) => Date.parse(b.savedAt) - Date.parse(a.savedAt));

    // 3. Hồ sơ kết quả trắc nghiệm (hợp nhất Holland RIASEC + Big Five OCEAN dùng chung 1 khu vực lịch sử)
    const dbHistoryRecords = dbAssessments.map((row) =>
      buildAssessmentRecordFromRiasec(
        assessmentRecordToRiasecResult(row),
        row.summarySnapshot?.topMajorIds ?? [],
      ),
    );
    const bigFiveHistoryRecords: ResolvedAssessmentResult[] = dbBigFive.map((row) => {
      const bf = bigFiveRecordToResult(row);
      return {
        id: row.id,
        kind: "bigfive",
        title: "Trắc nghiệm tính cách Big Five OCEAN (IPIP-BFM-50)",
        completedAt: row.completedAt,
        assessmentVersion: row.assessmentVersion,
        scoringModelVersion: row.scoringModelVersion,
        code: ["R", "I", "A"],
        percents: { R: 0, I: 0, A: 0, S: 0, E: 0, C: 0 },
        ranking: ["R", "I", "A", "S", "E", "C"],
        bigFiveRaw: bf.rawScores,
        oceanRaw: bf.oceanRaw,
        oceanNormalized: bf.oceanNormalized,
        bigFiveStatus: bf.validity.status,
        summary: `O ${bf.oceanRaw.O}/50 · C ${bf.oceanRaw.C}/50 · E ${bf.oceanRaw.E}/50 · A ${bf.oceanRaw.A}/50 · N ${bf.oceanRaw.N}/50 (tự đánh giá 5 chiều liên tục).`,
        recommendedMajorIds: [],
        recommendedMajors: [],
        detailHref: `/trac-nghiem/big-five?resultId=${encodeURIComponent(row.id)}`,
      };
    });
    const dbIds = new Set(dbHistoryRecords.map((item) => item.id));
    const dbTimestamps = new Set(dbHistoryRecords.map((item) => item.completedAt));
    const legacyAssessments = data.assessmentHistory?.length
      ? data.assessmentHistory
      : data.riasec
        ? [buildAssessmentRecordFromRiasec(data.riasec)]
        : [];
    const mergedRiasecAssessments = [
      ...dbHistoryRecords,
      ...legacyAssessments.filter((rec) => !dbIds.has(rec.id) && !dbTimestamps.has(rec.completedAt)),
    ];

    const authenticCatalogMajors = majors.filter((m) => !m.hidden && isAuthenticMajorRecord(m));
    const resolvedRiasecAssessments: ResolvedAssessmentResult[] = await Promise.all(
      mergedRiasecAssessments.map(async (rec) => {
        const isDbRecord = dbIds.has(rec.id);
        let recommendedMajors = (rec.recommendedMajorIds ?? [])
          .map((id) => majorMap.get(id))
          .filter((m): m is NonNullable<typeof m> => Boolean(m))
          .map((m) => ({ id: m.id, slug: m.slug, name: m.name }));

        if (recommendedMajors.length === 0 && rec.status !== "INVALID_PROFILE") {
          const synthResult = {
            scores: rec.scores,
            maxScore: rec.maxScore ?? 40,
            percents: rec.percents,
            ranking: rec.ranking,
            code: rec.code,
            status: "VALID" as const,
            isFlatProfile: false,
            completedAt: rec.completedAt,
            answered: 60,
            questionCount: 60,
            assessmentVersion: rec.assessmentVersion,
            scoringModelVersion: rec.scoringModelVersion,
          };
          const dynamicSuggested = await getRiasecMajorSuggestions(synthResult).catch(() => []);
          if (dynamicSuggested.length > 0) {
            recommendedMajors = dynamicSuggested.slice(0, 6).map((s) => ({
              id: s.major.id,
              slug: s.major.slug,
              name: s.major.name,
            }));
          } else if (authenticCatalogMajors.length > 0) {
            recommendedMajors = [...authenticCatalogMajors]
              .map((m) => ({ m, pct: matchMajor(synthResult, m), prog: schoolSetByMajor.get(m.id)?.size ?? 0 }))
              .sort((a, b) => b.pct - a.pct || b.prog - a.prog || a.m.name.localeCompare(b.m.name, "vi"))
              .slice(0, 6)
              .map(({ m }) => ({ id: m.id, slug: m.slug, name: m.name }));
          }
        }

        return {
          ...rec,
          recommendedMajors,
          detailHref: isDbRecord ? `/trac-nghiem?resultId=${encodeURIComponent(rec.id)}` : "/trac-nghiem",
        };
      }),
    );

    const assessments: ResolvedAssessmentResult[] = [
      ...resolvedRiasecAssessments,
      ...bigFiveHistoryRecords,
    ].sort((a, b) => Date.parse(b.completedAt) - Date.parse(a.completedAt));

    // 4. Kết quả so sánh đã lưu
    const savedComparisons: ResolvedSavedComparison[] = (data.savedComparisons ?? [])
      .map((comp) => {
        const items = comp.itemIds.map((id) => {
          if (comp.kind === "school") {
            const s = schoolMap.get(id);
            return s
              ? { id: s.id, name: s.shortName || s.name, slug: s.slug, available: true }
              : { id, name: "Trường không còn tồn tại", available: false };
          }
          const m = majorMap.get(id);
          return m
            ? { id: m.id, name: m.name, slug: m.slug, available: true }
            : { id, name: "Ngành không còn tồn tại", available: false };
        });
        const validIds = items.filter((i) => i.available).map((i) => i.id);
        const paramKey = comp.kind === "school" ? "schools" : "majors";
        const tabKey = comp.kind === "school" ? "truong" : "nganh";
        return {
          ...comp,
          items,
          hasUnavailableItems: items.some((i) => !i.available),
          openHref: `/so-sanh?tab=${tabKey}${validIds.length ? `&${paramKey}=${validIds.map(encodeURIComponent).join(",")}` : ""}`,
        };
      })
      .sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt));

    // 5. Nguyện vọng cá nhân (ưu tiên dữ liệu mới nhất từ danh mục gốc)
    const choices: ResolvedPersonalChoice[] = (data.myChoices ?? [])
      .slice()
      .sort((a, b) => a.priority - b.priority)
      .map((choice, idx) => {
        const s = schoolMap.get(choice.schoolId);
        const m = majorMap.get(choice.majorId);
        const matchedProgramId = choice.programId ?? majorsBySchool.get(choice.schoolId)?.get(choice.majorId) ?? null;
        const p = matchedProgramId ? programMap.get(matchedProgramId) : undefined;
        return {
          ...choice,
          priority: idx + 1,
          schoolName: s?.name ?? "Trường không còn hiển thị",
          schoolShortName: s?.shortName ?? s?.name ?? choice.schoolId,
          schoolSlug: s?.slug,
          schoolAvailable: Boolean(s),
          majorName: m?.name ?? "Ngành không còn hiển thị",
          majorCode: m?.code,
          majorSlug: m?.slug,
          majorAvailable: Boolean(m),
          programId: p?.id ?? null,
          programSlug: p?.slug,
          programAvailable: Boolean(p),
        };
      });

    // 6. Hoạt động gần đây (tổng hợp thực tế từ dữ liệu thật, không tạo giả)
    const recentActivities: ProfileRecentActivity[] = [
      ...assessments.slice(0, 3).map((a) => ({
        id: `act-assess-${a.id}`,
        kind: "assessment" as const,
        title: `Hoàn thành ${a.title}`,
        subtitle:
          a.kind === "bigfive"
            ? "Hồ sơ 5 chiều OCEAN (IPIP-BFM-50)"
            : a.status === "INVALID_PROFILE"
              ? "Hồ sơ chưa phân hóa"
              : `Mã tham khảo ${a.code.join("")}`,
        at: a.completedAt,
        href: a.detailHref,
      })),
      ...favoriteSchools.slice(0, 3).map((s) => ({
        id: `act-fav-s-${s.id}`,
        kind: "favorite-school" as const,
        title: `Đã lưu trường ${s.shortName ?? s.name}`,
        subtitle: s.city ?? "Trường đại học yêu thích",
        at: s.savedAt,
        href: s.slug ? `/truong/${s.slug}` : undefined,
      })),
      ...favoriteMajors.slice(0, 3).map((m) => ({
        id: `act-fav-m-${m.id}`,
        kind: "favorite-major" as const,
        title: `Đã lưu ngành ${m.name}`,
        subtitle: m.groupName ?? "Ngành học yêu thích",
        at: m.savedAt,
        href: m.slug ? `/nganh/${m.slug}` : undefined,
      })),
      ...savedComparisons.slice(0, 2).map((c) => ({
        id: `act-cmp-${c.id}`,
        kind: "comparison" as const,
        title: `Lưu bản so sánh: ${c.name}`,
        subtitle: `${c.items.length} ${c.kind === "school" ? "trường" : "ngành"}`,
        at: c.updatedAt,
        href: c.openHref,
      })),
      ...choices.slice(0, 2).map((ch) => ({
        id: `act-ch-${ch.id}`,
        kind: "choice" as const,
        title: `Nguyện vọng #${ch.priority}: ${ch.majorName}`,
        subtitle: `${ch.schoolShortName} · Năm ${ch.admissionYear}`,
        at: ch.updatedAt,
        href: ch.programSlug ? `/chuong-trinh/${ch.programSlug}` : undefined,
      })),
      ...chatConversations.slice(0, 2).map((conv) => ({
        id: `act-chat-${conv.id}`,
        kind: "chat" as const,
        title: `Tư vấn AI: ${conv.title}`,
        subtitle: `${Math.max(1, Math.ceil(conv.messages.length / 2))} lượt hỏi đáp`,
        at: conv.updatedAt,
        href: `/tro-ly?c=${encodeURIComponent(conv.id)}`,
      })),
      ...donations
        .filter((d) => d.status === "success")
        .slice(0, 2)
        .map((d) => ({
          id: `act-don-${d.id}`,
          kind: "donation" as const,
          title: `Đóng góp ${d.amount.toLocaleString("vi-VN")} ₫`,
          subtitle: `Mã ${d.vnpTxnRef} · Đã xác nhận`,
          at: d.paidAt ?? d.createdAt,
          href: "/ho-so?tab=donations",
        })),
    ]
      .sort((a, b) => Date.parse(b.at) - Date.parse(a.at))
      .slice(0, 8);

    // 7. Danh mục Trường → Ngành thực tế đào tạo tại trường đó (cho modal thêm nguyện vọng)
    const choiceCatalog: ChoiceCatalogOption[] = visibleSchools
      .filter((s) => (majorsBySchool.get(s.id)?.size ?? 0) > 0)
      .sort((a, b) => a.name.localeCompare(b.name, "vi"))
      .map((s) => {
        const mMap = majorsBySchool.get(s.id)!;
        const mList = [...mMap.entries()]
          .map(([majorId, programId]) => {
            const m = majorMap.get(majorId)!;
            return { majorId: m.id, majorName: m.name, majorCode: m.code ?? "", programId };
          })
          .sort((a, b) => a.majorName.localeCompare(b.majorName, "vi"));
        return {
          schoolId: s.id,
          schoolName: s.name,
          schoolShortName: s.shortName || s.name,
          schoolCode: s.code,
          majors: mList,
        };
      });

    const pendingEmailValid =
      pendingEmailRec && Date.parse(pendingEmailRec.expiresAt) > Date.now()
        ? pendingEmailRec.newEmail
        : null;

    return {
      personal: {
        phone: data.phone ?? null,
        gradeLevel: data.gradeLevel ?? null,
        pendingEmail: pendingEmailValid,
      },
      overview: {
        savedSchoolsCount: favoriteSchools.length,
        savedMajorsCount: favoriteMajors.length,
        completedAssessmentsCount: assessments.length,
        savedComparisonsCount: savedComparisons.length,
        choicesCount: choices.length,
        chatConversationsCount: chatConversations.length,
        donationsCount: donations.length,
        latestAssessment: assessments[0] ?? null,
        recentActivities,
      },
      assessments,
      favoriteSchools,
      favoriteMajors,
      savedComparisons,
      choices,
      donations,
      privacy: data.privacySettings ?? { ...DEFAULT_PRIVACY_SETTINGS },
      choiceCatalog,
    };
  },

  /** Cập nhật thông tin cá nhân cốt lõi (tên, tỉnh/thành, năm dự kiến, SĐT tuỳ chọn, khối lớp tuỳ chọn). */
  async updatePersonalInfo(
    userId: string,
    input: {
      name?: unknown;
      province?: unknown;
      gradYear?: unknown;
      phone?: unknown;
      gradeLevel?: unknown;
    },
  ): Promise<{ ok: true } | ActionFail> {
    const phoneRes = normalizeVnPhone(input.phone);
    if (!phoneRes.ok) return { ok: false, field: "phone", message: phoneRes.message };

    let gradeLevel: GradeLevel | null = null;
    if (input.gradeLevel !== undefined && input.gradeLevel !== null && input.gradeLevel !== "") {
      if (!isGradeLevel(input.gradeLevel)) {
        return { ok: false, field: "gradeLevel", message: "Khối lớp không hợp lệ." };
      }
      gradeLevel = input.gradeLevel;
    }

    const gradYearRaw =
      input.gradYear === null || input.gradYear === "" || input.gradYear === undefined
        ? null
        : Number(input.gradYear);
    if (gradYearRaw !== null && (!Number.isInteger(gradYearRaw) || gradYearRaw < 2024 || gradYearRaw > 2035)) {
      return { ok: false, field: "gradYear", message: "Năm dự kiến tuyển sinh phải từ 2024 đến 2035." };
    }

    const profileRes = await authService.updateProfile(userId, {
      ...(typeof input.name === "string" ? { name: input.name } : {}),
      province: typeof input.province === "string" && input.province.trim() ? input.province.trim() : null,
      gradYear: gradYearRaw,
    });
    if (!profileRes.ok) return profileRes;

    await userDataService.mutate(userId, (current) => ({
      ...current,
      phone: phoneRes.value,
      gradeLevel,
    }));
    return { ok: true };
  },

  /** Xoá một kết quả trắc nghiệm (Holland hoặc Big Five) trong lịch sử cá nhân. */
  async deleteAssessment(userId: string, assessmentId: string): Promise<{ ok: true } | ActionFail> {
    if (!assessmentId.trim()) return { ok: false, message: "Thiếu mã kết quả trắc nghiệm." };
    const [deletedRiasec, deletedBigFive] = await Promise.all([
      repositories.assessmentResults
        .deleteForOwner(assessmentId, { userId, subject: `user:${userId}` })
        .catch(() => false),
      repositories.bigFiveResults
        .deleteForOwner(assessmentId, { userId, subject: `user:${userId}` })
        .catch(() => false),
    ]);
    const deletedFromDb = deletedRiasec || deletedBigFive;
    let foundInUserData = false;
    await userDataService.mutate(userId, (current) => {
      const existing = current.assessmentHistory?.length
        ? current.assessmentHistory
        : current.riasec
          ? [buildAssessmentRecordFromRiasec(current.riasec)]
          : [];
      const nextHistory = existing.filter((item) => {
        if (item.id === assessmentId) {
          foundInUserData = true;
          return false;
        }
        return true;
      });
      const latest = nextHistory[0] ?? null;
      const latestAnswered = latest?.maxScore === 20 ? 30 : 60;
      const nextRiasec =
        current.riasec && current.riasec.completedAt === latest?.completedAt
          ? current.riasec
          : latest
            ? {
                ...(latest.scores ? { scores: latest.scores } : {}),
                ...(latest.maxScore ? { maxScore: latest.maxScore } : {}),
                percents: latest.percents,
                ranking: latest.ranking,
                code: latest.code,
                completedAt: latest.completedAt,
                answered: latestAnswered,
                assessmentVersion: latest.assessmentVersion,
                scoringModelVersion: latest.scoringModelVersion,
                questionCount: latestAnswered,
              }
            : null;
      return {
        ...current,
        riasec: nextRiasec,
        assessmentHistory: nextHistory,
      };
    });
    return deletedFromDb || foundInUserData
      ? { ok: true }
      : { ok: false, message: "Không tìm thấy kết quả trắc nghiệm cần xoá." };
  },

  /** Lưu hoặc bỏ lưu trường / ngành yêu thích (chống trùng, chỉ lưu ID + thời gian). */
  async toggleFavorite(
    userId: string,
    kind: "school" | "major",
    entityId: string,
    action: "add" | "remove",
  ): Promise<{ ok: true } | ActionFail> {
    const id = entityId.trim();
    if (!id) return { ok: false, message: "Mã đối tượng không hợp lệ." };
    if (action === "add") {
      if (kind === "school") {
        const exists = (await repositories.schools.findAll()).some((s) => s.id === id && !s.hidden);
        if (!exists) return { ok: false, message: "Trường đại học không tồn tại trong hệ thống." };
      } else {
        const exists = (await repositories.majors.findAll()).some((m) => m.id === id && !m.hidden);
        if (!exists) return { ok: false, message: "Ngành học không tồn tại trong hệ thống." };
      }
    }
    const now = new Date().toISOString();
    await userDataService.mutate(userId, (current) => {
      if (kind === "school") {
        const list = current.favoriteSchools ?? [];
        const next =
          action === "remove"
            ? list.filter((x) => x.id !== id)
            : list.some((x) => x.id === id)
              ? list
              : [{ id, savedAt: now }, ...list].slice(0, MAX_FAVORITE_SCHOOLS);
        return { ...current, favoriteSchools: next };
      }
      const list = current.favoriteMajors ?? [];
      const next =
        action === "remove"
          ? list.filter((x) => x.id !== id)
          : list.some((x) => x.id === id)
            ? list
            : [{ id, savedAt: now }, ...list].slice(0, MAX_FAVORITE_MAJORS);
      const nextPrefs = current.preferences
        ? { ...current.preferences, interestMajorIds: next.map((x) => x.id).slice(0, 20), updatedAt: now }
        : current.preferences;
      return { ...current, favoriteMajors: next, preferences: nextPrefs };
    });
    return { ok: true };
  },

  /** Lưu một bản so sánh mới (chỉ khi người dùng chủ động lưu, tuân thủ giới hạn 3 trường / 3 ngành). */
  async saveComparison(
    userId: string,
    input: { kind: SavedComparisonKind; name: string; itemIds: string[] },
  ): Promise<{ ok: true; record: SavedComparisonRecord } | ActionFail> {
    const cap = input.kind === "school" ? MAX_SCHOOL_COMPARE_ITEMS : MAX_MAJOR_COMPARE_ITEMS;
    const cleanIds = Array.from(new Set(input.itemIds.map((x) => x.trim()).filter(Boolean))).slice(0, cap);
    if (cleanIds.length < 2) {
      return { ok: false, message: `Cần ít nhất 2 ${input.kind === "school" ? "trường" : "ngành"} để lưu bản so sánh.` };
    }
    const name = input.name.trim().slice(0, 120);
    if (name.length < 2) return { ok: false, field: "name", message: "Tên bản so sánh cần ít nhất 2 ký tự." };
    const now = new Date().toISOString();
    const record: SavedComparisonRecord = {
      id: `cmp-${randomUUID().slice(0, 12)}`,
      kind: input.kind,
      name,
      itemIds: cleanIds,
      savedAt: now,
      updatedAt: now,
    };
    await userDataService.mutate(userId, (current) => ({
      ...current,
      savedComparisons: [record, ...(current.savedComparisons ?? [])].slice(0, MAX_SAVED_COMPARISONS),
    }));
    return { ok: true, record };
  },

  /** Đổi tên bản so sánh đã lưu. */
  async renameComparison(userId: string, comparisonId: string, rawName: string): Promise<{ ok: true } | ActionFail> {
    const name = rawName.trim().slice(0, 120);
    if (name.length < 2) return { ok: false, field: "name", message: "Tên bản so sánh cần từ 2 đến 120 ký tự." };
    let found = false;
    const now = new Date().toISOString();
    await userDataService.mutate(userId, (current) => ({
      ...current,
      savedComparisons: (current.savedComparisons ?? []).map((item) => {
        if (item.id !== comparisonId) return item;
        found = true;
        return { ...item, name, updatedAt: now };
      }),
    }));
    return found ? { ok: true } : { ok: false, message: "Không tìm thấy bản so sánh." };
  },

  /** Xoá bản so sánh đã lưu. */
  async deleteComparison(userId: string, comparisonId: string): Promise<{ ok: true } | ActionFail> {
    let found = false;
    await userDataService.mutate(userId, (current) => ({
      ...current,
      savedComparisons: (current.savedComparisons ?? []).filter((item) => {
        if (item.id === comparisonId) {
          found = true;
          return false;
        }
        return true;
      }),
    }));
    return found ? { ok: true } : { ok: false, message: "Không tìm thấy bản so sánh cần xoá." };
  },

  /** Thêm nguyện vọng cá nhân (kiểm tra trường có thực sự đào tạo ngành này + chống trùng). */
  async addChoice(
    userId: string,
    input: { schoolId: string; majorId: string; admissionYear: number; note?: string },
  ): Promise<{ ok: true; choice: PersonalChoiceRecord } | ActionFail> {
    const schoolId = input.schoolId.trim();
    const majorId = input.majorId.trim();
    const year = Number(input.admissionYear);
    if (!schoolId || !majorId) return { ok: false, message: "Vui lòng chọn đầy đủ trường đại học và ngành học." };
    if (!Number.isInteger(year) || year < 2024 || year > 2035) {
      return { ok: false, field: "admissionYear", message: "Năm tuyển sinh phải từ 2024 đến 2035." };
    }

    const programs = await repositories.programs.findAll();
    const matchingProgram = programs.find((p) => !p.hidden && p.schoolId === schoolId && p.majorId === majorId);
    if (!matchingProgram) {
      return {
        ok: false,
        field: "majorId",
        message: "Ngành này hiện không có trong danh mục đào tạo của trường đã chọn trên Trovio.",
      };
    }

    const currentData = await userDataService.get(userId);
    const existing = currentData.myChoices ?? [];
    if (existing.length >= MAX_PERSONAL_CHOICES) {
      return { ok: false, message: `Bạn chỉ có thể tạo tối đa ${MAX_PERSONAL_CHOICES} nguyện vọng cá nhân.` };
    }
    if (existing.some((c) => c.schoolId === schoolId && c.majorId === majorId)) {
      return { ok: false, message: "Trường và ngành này đã có trong danh sách nguyện vọng của bạn." };
    }

    const now = new Date().toISOString();
    const created: PersonalChoiceRecord = {
      id: `ch-${randomUUID().slice(0, 12)}`,
      schoolId,
      majorId,
      programId: matchingProgram.id,
      priority: existing.length + 1,
      admissionYear: year,
      note: (input.note ?? "").trim().slice(0, 300),
      createdAt: now,
      updatedAt: now,
    };

    await userDataService.mutate(userId, (current) => ({
      ...current,
      myChoices: [...(current.myChoices ?? []), created].map((c, idx) => ({ ...c, priority: idx + 1 })),
    }));
    return { ok: true, choice: created };
  },

  /** Cập nhật năm tuyển sinh / ghi chú cá nhân của một nguyện vọng. */
  async updateChoice(
    userId: string,
    choiceId: string,
    input: { admissionYear?: number; note?: string },
  ): Promise<{ ok: true } | ActionFail> {
    const year = input.admissionYear !== undefined ? Number(input.admissionYear) : undefined;
    if (year !== undefined && (!Number.isInteger(year) || year < 2024 || year > 2035)) {
      return { ok: false, field: "admissionYear", message: "Năm tuyển sinh phải từ 2024 đến 2035." };
    }
    let found = false;
    const now = new Date().toISOString();
    await userDataService.mutate(userId, (current) => ({
      ...current,
      myChoices: (current.myChoices ?? []).map((item) => {
        if (item.id !== choiceId) return item;
        found = true;
        return {
          ...item,
          ...(year !== undefined ? { admissionYear: year } : {}),
          ...(input.note !== undefined ? { note: input.note.trim().slice(0, 300) } : {}),
          updatedAt: now,
        };
      }),
    }));
    return found ? { ok: true } : { ok: false, message: "Không tìm thấy nguyện vọng cần sửa." };
  },

  /** Sắp xếp lại thứ tự ưu tiên nguyện vọng (tự động đánh số lại 1..N). */
  async reorderChoices(userId: string, orderedIds: string[]): Promise<{ ok: true } | ActionFail> {
    if (!orderedIds.length) return { ok: false, message: "Danh sách sắp xếp không hợp lệ." };
    const now = new Date().toISOString();
    await userDataService.mutate(userId, (current) => {
      const list = current.myChoices ?? [];
      const byId = new Map(list.map((c) => [c.id, c]));
      const next: PersonalChoiceRecord[] = [];
      for (const id of orderedIds) {
        const hit = byId.get(id);
        if (hit) {
          next.push(hit);
          byId.delete(id);
        }
      }
      for (const rest of byId.values()) next.push(rest);
      return {
        ...current,
        myChoices: next.map((c, idx) => ({ ...c, priority: idx + 1, updatedAt: now })),
      };
    });
    return { ok: true };
  },

  /** Xoá một nguyện vọng và tự động dồn thứ tự ưu tiên. */
  async deleteChoice(userId: string, choiceId: string): Promise<{ ok: true } | ActionFail> {
    let found = false;
    await userDataService.mutate(userId, (current) => ({
      ...current,
      myChoices: (current.myChoices ?? [])
        .filter((c) => {
          if (c.id === choiceId) {
            found = true;
            return false;
          }
          return true;
        })
        .map((c, idx) => ({ ...c, priority: idx + 1 })),
    }));
    return found ? { ok: true } : { ok: false, message: "Không tìm thấy nguyện vọng cần xoá." };
  },

  /** Cập nhật cài đặt thông báo và quyền riêng tư cá nhân hoá AI. */
  async updatePrivacySettings(
    userId: string,
    patch: Partial<Pick<UserPrivacySettings, "notificationsEnabled" | "admissionAlertsEnabled" | "aiPersonalizationEnabled">>,
  ): Promise<{ ok: true; settings: UserPrivacySettings }> {
    const now = new Date().toISOString();
    const updated = await userDataService.mutate(userId, (current) => {
      const prev = current.privacySettings ?? DEFAULT_PRIVACY_SETTINGS;
      const next: UserPrivacySettings = {
        notificationsEnabled:
          typeof patch.notificationsEnabled === "boolean" ? patch.notificationsEnabled : prev.notificationsEnabled,
        admissionAlertsEnabled:
          typeof patch.admissionAlertsEnabled === "boolean" ? patch.admissionAlertsEnabled : prev.admissionAlertsEnabled,
        aiPersonalizationEnabled:
          typeof patch.aiPersonalizationEnabled === "boolean"
            ? patch.aiPersonalizationEnabled
            : prev.aiPersonalizationEnabled,
        updatedAt: now,
      };
      return { ...current, privacySettings: next };
    });
    return { ok: true, settings: updated.privacySettings ?? { ...DEFAULT_PRIVACY_SETTINGS, updatedAt: now } };
  },

  /** Xuất toàn bộ dữ liệu cá nhân ở định dạng JSON an toàn (tuyệt đối không kèm mật khẩu, hash, token). */
  async exportPersonalData(userId: string): Promise<Record<string, unknown> | null> {
    const [rawUser, hub, chatHistory] = await Promise.all([
      repositories.users.findById(userId),
      profileHubService.getHub(userId),
      repositories.chatHistory.listByUser(userId, 50).catch(() => []),
    ]);
    if (!rawUser) return null;
    const user = toPublicUser(rawUser);
    return {
      exportedAt: new Date().toISOString(),
      platform: "TriOVO — Cổng định hướng đại học & nghề nghiệp",
      account: {
        name: user.name,
        email: user.email,
        verified: user.verified,
        hasGoogleLinked: user.hasGoogle,
        hasPassword: user.hasPassword,
        province: user.province,
        expectedAdmissionYear: user.gradYear,
        phone: hub.personal.phone,
        gradeLevel: hub.personal.gradeLevel,
        createdAt: user.createdAt,
      },
      privacySettings: hub.privacy,
      assessments: hub.assessments.map((a) =>
        a.kind === "bigfive"
          ? {
              id: a.id,
              kind: "bigfive",
              title: a.title,
              completedAt: a.completedAt,
              version: a.assessmentVersion,
              scoringModelVersion: a.scoringModelVersion,
              status: a.bigFiveStatus ?? "VALID",
              ipipRawScores: a.bigFiveRaw ?? null,
              oceanRaw: a.oceanRaw ?? null,
              oceanNormalized: a.oceanNormalized ?? null,
              summary: a.summary,
            }
          : {
              id: a.id,
              kind: "riasec",
              title: a.title,
              completedAt: a.completedAt,
              version: a.assessmentVersion,
              scoringModelVersion: a.scoringModelVersion,
              onetDataVersion: a.onetDataVersion ?? null,
              mappingVersion: a.mappingVersion ?? null,
              status: a.status ?? "VALID",
              code: a.code.join(""),
              scores: a.scores ?? null,
              maxScore: a.maxScore ?? null,
              percents: a.percents,
              summary: a.summary,
              recommendedMajors: a.recommendedMajors.map((m) => m.name),
            },
      ),
      favoriteSchools: hub.favoriteSchools.map((s) => ({
        id: s.id,
        name: s.name,
        code: s.code ?? null,
        savedAt: s.savedAt,
      })),
      favoriteMajors: hub.favoriteMajors.map((m) => ({
        id: m.id,
        name: m.name,
        code: m.code ?? null,
        savedAt: m.savedAt,
      })),
      savedComparisons: hub.savedComparisons.map((c) => ({
        kind: c.kind,
        name: c.name,
        items: c.items.map((i) => i.name),
        savedAt: c.savedAt,
      })),
      personalChoices: hub.choices.map((ch) => ({
        priority: ch.priority,
        school: ch.schoolName,
        major: ch.majorName,
        admissionYear: ch.admissionYear,
        note: ch.note,
      })),
      aiChatHistory: chatHistory.map((conv) => ({
        title: conv.title,
        createdAt: conv.createdAt,
        updatedAt: conv.updatedAt,
        messageCount: conv.messages.length,
      })),
      donations: hub.donations.map((d) => ({
        txnRef: d.vnpTxnRef,
        amount: d.amount,
        status: d.status,
        createdAt: d.createdAt,
        paidAt: d.paidAt,
      })),
    };
  },
};
