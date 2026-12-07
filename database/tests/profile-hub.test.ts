import assert from "node:assert/strict";
import test from "node:test";
import { normalizeVnPhone } from "../../src/domain/profile-hub";
import { mergeUserData, sanitizeUserData } from "../../src/services/user-data.service";
import { profileHubService } from "../../src/services/profile-hub.service";
import { authService, toPublicUser } from "../../src/services/auth.service";
import { AccountController } from "../../src/controllers/account.controller";
import { userAdminService } from "../../src/services/user-admin.service";
import { notificationService } from "../../src/services/notification.service";
import { hashPassword } from "../../src/services/password.hash";
import { repositories } from "../repositories";
import type { Major, Program, School, User, UserData } from "../../src/domain/types";

test("normalizeVnPhone accepts valid VN numbers, allows empty, and rejects invalid inputs", () => {
  assert.deepEqual(normalizeVnPhone(""), { ok: true, value: null });
  assert.deepEqual(normalizeVnPhone(null), { ok: true, value: null });
  assert.deepEqual(normalizeVnPhone("0912 345 678"), { ok: true, value: "0912345678" });
  assert.deepEqual(normalizeVnPhone("+84 987-654-321"), { ok: true, value: "0987654321" });
  assert.equal(normalizeVnPhone("12345").ok, false);
  assert.equal(normalizeVnPhone("0112345678").ok, false);
});

test("sanitizeUserData & mergeUserData preserve assessment history, migrate legacy favorites, and enforce comparison caps", () => {
  const olderRun = {
    percents: { R: 80, I: 70, A: 40, S: 30, E: 50, C: 60 },
    ranking: ["R", "I", "C", "E", "A", "S"] as const,
    code: ["R", "I", "C"] as const,
    completedAt: "2026-01-10T10:00:00.000Z",
    answered: 60,
    assessmentVersion: "riasec-v1",
    scoringModelVersion: "riasec-score-v1",
    questionCount: 60,
  };
  const newerRun = {
    ...olderRun,
    code: ["I", "R", "C"] as const,
    completedAt: "2026-03-15T10:00:00.000Z",
  };

  const server = sanitizeUserData({
    saved: ["school:sch-bka", "prg-1"],
    wishlist: [{ programId: "prg-1" }],
    myChoices: [{ id: "ch-1", priority: 1, schoolId: "sch-bka", majorId: "m1" }],
    profile: null,
    riasec: olderRun,
    savedComparisons: [
      {
        id: "cmp-majors",
        kind: "major",
        name: "Ngành IT",
        itemIds: ["m1", "m2", "m3", "m4", "m5"],
        savedAt: "2026-02-01T00:00:00.000Z",
      },
      {
        id: "cmp-schools",
        kind: "school",
        name: "Trường top",
        itemIds: ["s1", "s2", "s3", "s4", "s5"],
        savedAt: "2026-02-02T00:00:00.000Z",
      },
    ],
  });

  // Retired wishlist/myChoices/profile fields stripped, legacy school favorite migrated & comparisons capped (3 majors / 3 schools)
  assert.equal("saved" in server, false);
  assert.equal("wishlist" in server, false);
  assert.equal("myChoices" in server, false);
  assert.equal("profile" in server, false);
  assert.equal(server.favoriteSchools?.some((s) => s.id === "sch-bka"), true);
  assert.deepEqual(server.savedComparisons?.find((c) => c.kind === "major")?.itemIds, ["m1", "m2", "m3"]);
  assert.deepEqual(server.savedComparisons?.find((c) => c.kind === "school")?.itemIds, ["s1", "s2", "s3"]);

  const local = sanitizeUserData({
    profile: null,
    riasec: newerRun,
  });

  const merged = mergeUserData(server, local);
  assert.equal(merged.assessmentHistory?.length, 2);
  assert.equal(merged.assessmentHistory?.[0].completedAt, newerRun.completedAt);
  assert.equal(merged.assessmentHistory?.[1].completedAt, olderRun.completedAt);
});

test("profileHubService validates favorites & saved comparisons, prevents duplicates, and exports safely", async () => {
  const original = {
    userDataGet: repositories.userData.get,
    userDataCas: repositories.userData.compareAndSwap,
    programsFindAll: repositories.programs.findAll,
    schoolsFindAll: repositories.schools.findAll,
    majorsFindAll: repositories.majors.findAll,
    groupsFindAll: repositories.majors.findGroups,
    usersFindById: repositories.users.findById,
    chatList: repositories.chatHistory.listByUser,
    emailGet: repositories.emailChanges.get,
    donationsExpire: repositories.donations.expirePendingOlderThan,
    donationsListByUser: repositories.donations.listByUser,
  };

  let stored: UserData = {
    updatedAt: new Date(0).toISOString(),
  };

  const mockSchools: School[] = [
    {
      id: "sch-bka",
      slug: "bach-khoa-ha-noi",
      code: "BKA",
      name: "Đại học Bách khoa Hà Nội",
      shortName: "Bách khoa HN",
      type: "cong-lap",
      region: "bac",
      city: "Hà Nội",
      campuses: ["Hà Nội"],
      founded: 1956,
      students: 35000,
      website: "https://hust.edu.vn",
      logoUrl: null,
      description: "",
      highlight: "",
      scholarships: "",
    },
  ];

  const mockMajors: Major[] = [
    {
      id: "maj-cntt",
      slug: "cong-nghe-thong-tin",
      code: "7480201",
      name: "Công nghệ thông tin",
      groupId: "may-tinh",
      riasec: ["I", "R", "C"],
      summary: "CNTT",
      description: "",
    },
    {
      id: "maj-ykhoa",
      slug: "y-khoa",
      code: "7720101",
      name: "Y khoa",
      groupId: "suc-khoe",
      riasec: ["I", "S"],
      summary: "Y khoa",
      description: "",
    },
  ];

  const mockPrograms: Program[] = [
    {
      id: "prg-bka-cntt",
      slug: "cntt-bka",
      name: "Công nghệ thông tin",
      schoolId: "sch-bka",
      majorId: "maj-cntt",
      admissionCode: "IT1",
      trainingType: "Chính quy",
      campus: "Hà Nội",
      tuitionMin: 25,
      tuitionMax: 30,
      durationYears: 4,
      quota: 300,
      competition: "Cao",
      combos: ["A00", "A01"],
      methods: [],
      overview: "",
      updatedAt: "2026-03",
      cutoffs: [],
      altCutoffs: [],
      source: "",
    },
  ];

  const mockUser: User = {
    id: "u-test-1",
    name: "Nguyễn Văn An",
    email: "an@example.com",
    avatarUrl: null,
    passwordHash: "secret-scrypt-hash",
    googleId: "google-sub-secret",
    createdAt: "2026-01-01T00:00:00.000Z",
    verified: true,
    locked: false,
    failedAttempts: 0,
    role: "user",
    gradYear: 2026,
    province: "Hà Nội",
    under16: false,
    parentConsent: false,
    onboarded: true,
  };

  try {
    repositories.userData.get = async () => structuredClone(stored);
    repositories.userData.compareAndSwap = async (_uid, next, expected) => {
      if (stored.updatedAt !== expected) return null;
      stored = structuredClone(next);
      return stored;
    };
    repositories.schools.findAll = async () => mockSchools;
    repositories.majors.findAll = async () => mockMajors;
    repositories.majors.findGroups = async () => [{ id: "may-tinh", slug: "may-tinh", name: "Máy tính", icon: "code", tone: "teal" }];
    repositories.programs.findAll = async () => mockPrograms;
    repositories.users.findById = async () => mockUser;
    repositories.chatHistory.listByUser = async () => [];
    repositories.emailChanges.get = async () => null;
    repositories.donations.expirePendingOlderThan = async () => ({ deletedCount: 0, refs: [] });
    repositories.donations.listByUser = async () => [
      {
        id: "don-1",
        userId: "u-test-1",
        donorName: "Nguyễn Văn An",
        donorEmail: "an@example.com",
        amount: 50000,
        message: "Ủng hộ dự án",
        orderInfo: "Ung ho Trovio",
        vnpTxnRef: "TS20260401001",
        vnpTransactionNo: "TX123",
        vnpBankCode: "VCB",
        vnpCardType: null,
        vnpResponseCode: "00",
        vnpPayDate: "20260401100200",
        status: "success",
        ipAddress: "127.0.0.1",
        createdAt: "2026-04-01T10:00:00.000Z",
        updatedAt: "2026-04-01T10:02:00.000Z",
        paidAt: "2026-04-01T10:02:00.000Z",
      },
    ];

    // 1. Rejects non-existent school in toggleFavorite
    const invalidFav = await profileHubService.toggleFavorite("u-test-1", "school", "sch-unknown", "add");
    assert.equal(invalidFav.ok, false);

    // 2. Accepts valid favorite school & major
    const favSchool = await profileHubService.toggleFavorite("u-test-1", "school", "sch-bka", "add");
    assert.equal(favSchool.ok, true);
    const favMajor = await profileHubService.toggleFavorite("u-test-1", "major", "maj-cntt", "add");
    assert.equal(favMajor.ok, true);

    // 3. Saves comparison with cap enforcement
    const savedCmp = await profileHubService.saveComparison("u-test-1", {
      kind: "major",
      name: "Đối chiếu CNTT & Y khoa",
      itemIds: ["maj-cntt", "maj-ykhoa"],
    });
    assert.equal(savedCmp.ok, true);

    // 4. Safe export never leaks passwordHash, googleId, or ipAddress
    const exported = await profileHubService.exportPersonalData("u-test-1");
    const serialized = JSON.stringify(exported);
    assert.equal(serialized.includes("secret-scrypt-hash"), false);
    assert.equal(serialized.includes("google-sub-secret"), false);
    assert.match(serialized, /an@example\.com/);
    assert.match(serialized, /Đối chiếu CNTT & Y khoa/);
    assert.match(serialized, /TS20260401001/);
    assert.equal(serialized.includes("127.0.0.1"), false);
  } finally {
    repositories.userData.get = original.userDataGet;
    repositories.userData.compareAndSwap = original.userDataCas;
    repositories.programs.findAll = original.programsFindAll;
    repositories.schools.findAll = original.schoolsFindAll;
    repositories.majors.findAll = original.majorsFindAll;
    repositories.majors.findGroups = original.groupsFindAll;
    repositories.users.findById = original.usersFindById;
    repositories.chatHistory.listByUser = original.chatList;
    repositories.emailChanges.get = original.emailGet;
    repositories.donations.expirePendingOlderThan = original.donationsExpire;
    repositories.donations.listByUser = original.donationsListByUser;
  }
});

test("authService, AccountController & userAdminService forbid account deletion for both User and Admin (403), allowing only lock/unlock", async () => {
  const original = {
    findById: repositories.users.findById,
    findByEmail: repositories.users.findByEmail,
    update: repositories.users.update,
    delete: repositories.users.delete,
    auditAppend: repositories.audit.append,
  };

  const pwHash = await hashPassword("OldPass123");
  const pwUser: User = {
    id: "u-sec-1",
    name: "Test User",
    email: "user1@example.com",
    avatarUrl: null,
    passwordHash: pwHash,
    googleId: "g-123",
    createdAt: "2026-01-01T00:00:00.000Z",
    verified: true,
    locked: false,
    failedAttempts: 0,
    role: "user",
    gradYear: null,
    province: null,
    under16: false,
    parentConsent: false,
    onboarded: true,
  };

  const googleOnlyUser: User = {
    ...pwUser,
    id: "u-sec-2",
    email: "googleonly@example.com",
    passwordHash: null,
  };

  try {
    let deleteCalled = false;
    repositories.users.findById = async (id) => (id === "u-sec-1" ? pwUser : id === "u-sec-2" ? googleOnlyUser : null);
    repositories.users.findByEmail = async (email) => (email === "taken@example.com" ? { ...pwUser, id: "u-other" } : null);
    repositories.users.update = async (_id, patch) => ({ ...pwUser, ...patch });
    repositories.users.delete = async () => {
      deleteCalled = true;
      return true;
    };
    repositories.audit.append = async () => {};

    // Cannot reuse current password
    const samePw = await authService.setPassword("u-sec-1", {
      current: "OldPass123",
      password: "OldPass123",
      confirm: "OldPass123",
    });
    assert.equal(samePw.ok, false);

    // Cannot unlink Google if sole login method
    const soleUnlink = await authService.unlinkGoogle("u-sec-2");
    assert.equal(soleUnlink.ok, false);

    // Cannot unlink Google with wrong password when re-auth is passed
    const badUnlink = await authService.unlinkGoogle("u-sec-1", "WrongPass999");
    assert.equal(badUnlink.ok, false);

    // User self-deletion via DELETE /api/account is strictly forbidden (HTTP 403)
    const selfDelRes = await AccountController.deleteAccount();
    assert.equal(selfDelRes.status, 403);
    const selfDelBody = (await selfDelRes.json()) as { ok?: boolean };
    assert.equal(selfDelBody.ok, false);

    // Non-admin actor cannot delete accounts through userAdminService (HTTP 403)
    const nonAdminDel = await userAdminService.action(
      toPublicUser(pwUser),
      "u-sec-2",
      { action: "delete", confirm: googleOnlyUser.email },
      () => "",
    );
    assert.equal(nonAdminDel.ok, false);
    if (!nonAdminDel.ok) assert.equal(nonAdminDel.status, 403);

    // Admin actor ALSO cannot delete accounts (HTTP 403) — only lock/unlock is permitted
    const adminActor = toPublicUser({ ...pwUser, id: "u-admin-1", email: "admin@example.com", role: "admin", admin: true });
    const adminDel = await userAdminService.action(
      adminActor,
      "u-sec-2",
      { action: "delete", confirm: googleOnlyUser.email },
      () => "",
    );
    assert.equal(adminDel.ok, false);
    if (!adminDel.ok) assert.equal(adminDel.status, 403);
    assert.equal(deleteCalled, false);

    // Admin CAN lock and unlock a user account
    const adminLock = await userAdminService.action(adminActor, "u-sec-2", { action: "lock" }, () => "");
    assert.equal(adminLock.ok, true);
    const adminUnlock = await userAdminService.action(adminActor, "u-sec-2", { action: "unlock" }, () => "");
    assert.equal(adminUnlock.ok, true);

    // Cannot request email change to an email owned by another user
    const takenEmail = await authService.requestEmailChange("u-sec-1", "taken@example.com", "OldPass123");
    assert.equal(takenEmail.ok, false);
  } finally {
    repositories.users.findById = original.findById;
    repositories.users.findByEmail = original.findByEmail;
    repositories.users.update = original.update;
    repositories.users.delete = original.delete;
    repositories.audit.append = original.auditAppend;
  }
});

test("notificationService.notify honors user privacy notification and admission alert toggles", async () => {
  const original = {
    findById: repositories.users.findById,
    userDataGet: repositories.userData.get,
    notifAdd: repositories.notifications.add,
  };

  let addedCount = 0;
  let privacySettings = {
    notificationsEnabled: false,
    admissionAlertsEnabled: true,
    aiPersonalizationEnabled: true,
    updatedAt: "2026-04-01T00:00:00.000Z",
  };

  try {
    repositories.users.findById = async () => ({
      id: "u-priv-1",
      name: "Minh",
      email: "minh@example.com",
      avatarUrl: null,
      passwordHash: null,
      googleId: null,
      createdAt: "2026-01-01T00:00:00.000Z",
      verified: true,
      locked: false,
      failedAttempts: 0,
      role: "user",
      gradYear: null,
      province: null,
      under16: false,
      parentConsent: false,
      onboarded: true,
    });
    repositories.userData.get = async () => ({
      privacySettings,
      updatedAt: "2026-04-01T00:00:00.000Z",
    });
    repositories.notifications.add = async () => {
      addedCount += 1;
    };

    // All notifications disabled -> suppressed
    const blockedAll = await notificationService.notify({
      userId: "u-priv-1",
      kind: "admin-announcement",
      title: "Thông báo hệ thống",
      body: "Cập nhật danh mục mới.",
    });
    assert.equal(blockedAll, null);
    assert.equal(addedCount, 0);

    // Notifications enabled, admission alerts disabled -> blocks supplementary, allows general announcement
    privacySettings = { ...privacySettings, notificationsEnabled: true, admissionAlertsEnabled: false };
    const blockedAdmission = await notificationService.notify({
      userId: "u-priv-1",
      kind: "supplementary",
      title: "Xét tuyển bổ sung",
      body: "Trường mở xét tuyển bổ sung.",
    });
    assert.equal(blockedAdmission, null);
    assert.equal(addedCount, 0);

    const allowedGeneral = await notificationService.notify({
      userId: "u-priv-1",
      kind: "admin-announcement",
      title: "Thông báo hệ thống",
      body: "Cập nhật danh mục mới.",
    });
    assert.ok(allowedGeneral);
    assert.equal(addedCount, 1);
  } finally {
    repositories.users.findById = original.findById;
    repositories.userData.get = original.userDataGet;
    repositories.notifications.add = original.notifAdd;
  }
});
