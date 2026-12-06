/**
 * REPOSITORY LAYER — hợp đồng truy cập dữ liệu.
 * Lớp service chỉ phụ thuộc vào các interface này. Muốn chuyển sang database (Prisma, Postgres…)
 * chỉ cần viết implementation mới và đổi trong `repositories/index.ts`.
 */
import type { EmailChangeRecord } from "@/domain/profile-hub";
import type {
  ImportBatch,
  AppNotification,
  QaQuestion,
  ChatAlias,
  FunnelEvent,
  SusResponse,
  AuditEntry,
  ChatLog,
  Combo,
  FaqGroup,
  FinancialAidConfig,
  GuidanceProgram,
  Major,
  MajorGroup,
  Program,
  PlanningProgram,
  ProgramPatch,
  School,
  Share,
  ShareComment,
  Subject,
  SupplementaryRound,
  User,
  UserData,
} from "@/domain/types";
import type { ChatConversation } from "@/domain/chat";
import type { ChatQuotaKind, ChatQuotaRecord } from "@/domain/chat-quota";
import type {
  AssessmentResultRecord,
  MajorOccupationMappingRecord,
  OnetOccupationRecord,
} from "@/domain/onet-riasec";
import type { BigFiveResultRecord } from "@/domain/bigfive";

export interface SchoolRepository {
  findAll(): Promise<School[]>;
  findById(id: string): Promise<School | null>;
  findBySlug(slug: string): Promise<School | null>;
}

export interface MajorRepository {
  findAll(): Promise<Major[]>;
  findById(id: string): Promise<Major | null>;
  findBySlug(slug: string): Promise<Major | null>;
  findGroups(): Promise<MajorGroup[]>;
}

export interface ProgramRepository {
  findAll(): Promise<Program[]>;
  findById(id: string): Promise<Program | null>;
  findBySlug(slug: string): Promise<Program | null>;
  findByIds(ids: string[]): Promise<Program[]>;
  findBySchool(schoolId: string): Promise<Program[]>;
  findByMajor(majorId: string): Promise<Program[]>;
}

export interface CatalogRepository {
  findSchoolSearchRows(majorId?: string, textFilter?: string): Promise<Array<{
    schoolId: string;
    programName: string;
    majorId: string;
    majorName: string;
    majorCode: string;
  }>>;
  findSubjects(): Promise<Subject[]>;
  findCombos(): Promise<Combo[]>;
  findFaq(): Promise<FaqGroup[]>;
  findFinancialAid(): Promise<FinancialAidConfig | null>;
  findGuidancePrograms(majorId: string): Promise<GuidanceProgram[]>;
  findPlanningPrograms(): Promise<PlanningProgram[]>;
  findDiscoveryStats(): Promise<{
    programCountByMajor: Record<string, number>;
    schoolCountByMajor?: Record<string, number>;
    programCountByGroup: Record<string, number>;
    schoolCountByGroup: Record<string, number>;
    totalPrograms: number;
    totalSchools: number;
  }>;
  findDiscoveryCatalog(): Promise<{
    groups: MajorGroup[];
    majors: Major[];
    schools: School[];
    stats: {
      programCountByMajor: Record<string, number>;
      schoolCountByMajor?: Record<string, number>;
      programCountByGroup: Record<string, number>;
      schoolCountByGroup: Record<string, number>;
      totalPrograms: number;
      totalSchools: number;
    };
  }>;
}

export interface UserRepository {
  listPage(filter: { q: string; role: string; status: string; since: string; page: number }): Promise<{
    rows: User[]; total: number; stats: { total: number; active30: number; newThisMonth: number; locked: number };
  }>;
  findByEmail(email: string): Promise<User | null>;
  findById(id: string): Promise<User | null>;
  findByGoogleId(googleId: string): Promise<User | null>;
  /** Toàn bộ tài khoản (dùng cho tác vụ nền như gửi nhắc hạn). */
  list(): Promise<User[]>;
  create(input: Omit<User, "id" | "createdAt">): Promise<User>;
  update(id: string, patch: Partial<Omit<User, "id">>): Promise<User | null>;
  recordFailedLogin(id: string): Promise<{ failedAttempts: number; locked: boolean; lockUntil: string | null } | null>;
  clearFailedLogin(id: string): Promise<User | null>;
  delete(id: string): Promise<boolean>;
}

export interface PasswordResetCodeRepository {
  save(userId: string, hash: string, expiresAt: string): Promise<boolean>;
  consume(userId: string, candidateHash: string): Promise<boolean>;
  revoke(userId: string, expectedHash?: string): Promise<void>;
}

export interface EmailChangeRepository {
  get(userId: string): Promise<EmailChangeRecord | null>;
  save(userId: string, record: EmailChangeRecord): Promise<void>;
  delete(userId: string): Promise<void>;
}

/** Dữ liệu cá nhân đồng bộ theo tài khoản: đã lưu, nguyện vọng và hồ sơ điểm. */
export interface UserDataRepository {
  compareAndSwap(userId: string, data: UserData, expectedUpdatedAt: string): Promise<UserData | null>;
  get(userId: string): Promise<UserData | null>;
  put(userId: string, data: UserData): Promise<UserData>;
  delete(userId: string): Promise<void>;
}

/** Link chia sẻ chỉ xem cho phụ huynh. */
export interface ShareRepository {
  create(share: Share): Promise<Share>;
  findById(id: string): Promise<Share | null>;
  listByUser(userId: string): Promise<Share[]>;
  update(id: string, patch: Partial<Omit<Share, "id" | "userId">>): Promise<Share | null>;
}

export interface CommentRepository {
  add(comment: ShareComment): Promise<ShareComment>;
  listByOwner(ownerId: string): Promise<ShareComment[]>;
  countByShare(shareId: string): Promise<number>;
  delete(id: string, ownerId: string): Promise<boolean>;
  markAllRead(ownerId: string): Promise<void>;
}

/** Ghi trực tiếp bảng chương trình/bảng con, giữ bản gốc phục vụ reset + nhật ký thay đổi. */
export interface ProgramAdminRepository {
  /** Có bản gốc để khôi phục hay không. */
  hasEdits(programId: string): Promise<boolean>;
  listEditedIds(): Promise<string[]>;
  patchProgram(programId: string, patch: ProgramPatch | null, audit: AuditEntry): Promise<void>;
  /** Ghi các bản cập nhật và nhật ký tương ứng trong một transaction/query duy nhất. */
  patchProgramsBatch(entries: { programId: string; patch: ProgramPatch; audit: AuditEntry }[]): Promise<void>;
  listAudit(limit?: number): Promise<AuditEntry[]>;
}

/** Nhật ký thay đổi dùng chung cho dữ liệu và nội dung quản trị. */
export interface AuditRepository {
  append(entry: AuditEntry): Promise<void>;
  list(limit?: number, filter?: { targetType?: AuditEntry["targetType"]; targetId?: string }): Promise<AuditEntry[]>;
}

export interface ChatLogRepository {
  add(log: ChatLog): Promise<void>;
  setHelpful(id: string, helpful: boolean): Promise<boolean>;
  list(limit?: number): Promise<ChatLog[]>;
}

export interface ChatQuotaRepository {
  get(subject: string, kind: ChatQuotaKind): Promise<ChatQuotaRecord | null>;
  take(subject: string, kind: ChatQuotaKind, limit: number, resetsAt: string, now: string): Promise<ChatQuotaRecord | null>;
  refund(subject: string, kind: ChatQuotaKind, resetsAt: string): Promise<void>;
}

export interface ChatHistoryRepository {
  append(conversation: ChatConversation): Promise<ChatConversation>;
  summarizeUser(userId: string): Promise<ChatHistorySummary>;
  findById(id: string, userId: string): Promise<ChatConversation | null>;
  listByUser(userId: string, limit?: number, offset?: number): Promise<ChatConversation[]>;
  listUsers(query?: string, limit?: number, offset?: number): Promise<{ rows: ChatHistoryUserRow[]; total: number }>;
  put(conversation: ChatConversation): Promise<ChatConversation>;
  rename(id: string, userId: string, title: string): Promise<ChatConversation | null>;
  delete(id: string, userId: string): Promise<boolean>;
  deleteAllByUser(userId: string): Promise<number>;
}

export interface ChatHistorySummary {
  conversationCount: number;
  questionCount: number;
  answered: number;
  refused: number;
  unknown: number;
  lastActiveAt: string | null;
  byIntent: [string, number][];
}

export interface ChatHistoryUserRow {
  userId: string;
  name: string;
  email: string;
  conversationCount: number;
  questionCount: number;
  lastActiveAt: string;
}

import type { NotificationRecipient } from "@/models/dtos";
export type { NotificationRecipient };

export interface NotificationRepository {
  add(n: AppNotification): Promise<void>;
  addBatch?(items: AppNotification[]): Promise<void>;
  listByUser(userId: string, limit?: number): Promise<AppNotification[]>;
  /** Đánh dấu đã đọc: danh sách id, hoặc tất cả khi không truyền. */
  markRead(userId: string, ids?: string[]): Promise<number>;
  addAdminBatch?(batch: import("@/domain/types").AdminNotificationBatch): Promise<void>;
  listAdminBatches?(limit?: number): Promise<import("@/domain/types").AdminNotificationBatch[]>;
  listRecipients?(): Promise<NotificationRecipient[]>;
}

export interface ChatAliasRepository {
  list(): Promise<ChatAlias[]>;
  add(alias: ChatAlias): Promise<void>;
  delete(id: string): Promise<boolean>;
}

/** Đếm người dùng ẩn danh (không trùng lặp) theo ngày × sự kiện. */
export interface AnalyticsRepository {
  record(day: string, event: FunnelEvent, anonId: string): Promise<void>;
  /** Số mã ẩn danh khác nhau cho mỗi sự kiện trong khoảng ngày [from, to]. */
  summary(from: string, to: string): Promise<Record<FunnelEvent, number>>;
  /** Số lượt theo ngày (để vẽ xu hướng). */
  daily(from: string, to: string): Promise<{ day: string; counts: Record<FunnelEvent, number> }[]>;
}

export interface SurveyRepository {
  add(r: SusResponse): Promise<void>;
  list(): Promise<SusResponse[]>;
}

export interface SupplementaryRepository {
  list(): Promise<SupplementaryRound[]>;
}

/** Hỏi đáp với sinh viên đang học (câu hỏi + câu trả lời, đều qua kiểm duyệt). */
export interface QaRepository {
  create(q: QaQuestion): Promise<QaQuestion>;
  update(id: string, fn: (q: QaQuestion) => QaQuestion): Promise<QaQuestion | null>;
  findById(id: string): Promise<QaQuestion | null>;
  listByProgram(programId: string): Promise<QaQuestion[]>;
  list(): Promise<QaQuestion[]>;
}

/** Lớp của giáo viên chủ nhiệm. */

/** Xác minh danh tính giáo viên (quy trình kiểm duyệt). */
/** Quản trị danh mục (A02–A04): đọc cả bản ghi đang ẩn, thêm/sửa trường-ngành-chương trình. */
export type ClearCatalogScope = "programs" | "majors" | "schools" | "all";

export interface ProgramIdentity {
  id: string;
  slug: string;
  schoolId: string;
  majorId: string;
  name: string;
  admissionCode: string;
}

export interface ImportContextBundle {
  schools: School[];
  majors: Major[];
  programs: ProgramIdentity[];
  comboCodes: string[];
  groups: MajorGroup[];
}

export interface CatalogAdminRepository {
  listSchools(): Promise<School[]>;
  saveSchool(school: School): Promise<void>;
  deleteSchool(id: string): Promise<{ ok: true } | { ok: false; programs: number; referenced: boolean }>;
  deleteSchoolsCascade(ids: string[]): Promise<{ deletedSchools: number; deletedPrograms: number }>;
  saveSchoolsBatch(schools: School[]): Promise<void>;
  listMajors(): Promise<Major[]>;
  saveMajor(major: Major): Promise<void>;
  deleteMajorsCascade(ids: string[]): Promise<{ deletedMajors: number; deletedPrograms: number }>;
  saveMajorsBatch(majors: Major[]): Promise<void>;
  /** Toàn bộ chương trình (kể cả đang ẩn), đã áp phần ghi đè. */
  listPrograms(): Promise<Program[]>;
  /** Chỉ lấy khóa định danh chương trình siêu nhẹ cho kiểm duyệt / batch import lớn. */
  listProgramIdentities?(): Promise<ProgramIdentity[]>;
  getImportContextBundle?(): Promise<ImportContextBundle>;
  getProgramsByIds?(ids: string[]): Promise<Program[]>;
  getProgram(id: string): Promise<Program | null>;
  createProgram(program: Program): Promise<void>;
  deleteProgramsCascade(ids: string[]): Promise<{ deletedPrograms: number }>;
  createProgramsBatch(programs: Program[]): Promise<void>;
  ensureComboCodes(codes: string[]): Promise<void>;
  clearCatalog(scope: ClearCatalogScope): Promise<{
    deletedSchools: number;
    deletedMajors: number;
    deletedPrograms: number;
  }>;
}

export interface RiasecDraftDocument {
  version: string;
  draft: {
    answers: Record<string, number>;
    page: number;
    updatedAt: number;
  } | null;
  submitted: {
    answers: Record<string, number>;
    updatedAt: number;
  } | null;
  result?: import("@/domain/types").RiasecResult | null;
  updatedAt: string;
}

export interface RiasecDraftRepository {
  get(subject: string): Promise<RiasecDraftDocument | null>;
  put(subject: string, doc: RiasecDraftDocument): Promise<RiasecDraftDocument>;
  delete(subject: string): Promise<boolean>;
}

export interface ImportBatchRepository {
  add(b: ImportBatch): Promise<void>;
  list(limit?: number): Promise<ImportBatch[]>;
}

/** Dữ liệu nghề nghiệp O*NET chính thức lưu nội bộ (chỉ sử dụng Scale ID = OI cho Pearson). */
export interface OnetOccupationRepository {
  findAll(): Promise<OnetOccupationRecord[]>;
}

/** Bảng liên kết nhiều-nhiều Ngành đào tạo Việt Nam <-> Nghề O*NET-SOC. */
export interface MajorOccupationRepository {
  findAll(): Promise<MajorOccupationMappingRecord[]>;
  findVerified(): Promise<MajorOccupationMappingRecord[]>;
}

/** Lịch sử bất biến các lần hoàn thành trắc nghiệm Holland RIASEC, có kiểm soát quyền sở hữu. */
export interface AssessmentResultRepository {
  create(record: AssessmentResultRecord): Promise<AssessmentResultRecord>;
  listByOwner(owner: { userId?: string | null; subject: string }, limit?: number): Promise<AssessmentResultRecord[]>;
  findByIdForOwner(id: string, owner: { userId?: string | null; subject: string }): Promise<AssessmentResultRecord | null>;
  deleteForOwner(id: string, owner: { userId?: string | null; subject: string }): Promise<boolean>;
  claimGuestResults(guestSubject: string, userId: string): Promise<number>;
}

export interface BigFiveDraftDocument {
  version: string;
  draft: {
    answers: Record<string, number>;
    page: number;
    updatedAt: number;
  } | null;
  updatedAt: string;
}

export interface BigFiveDraftRepository {
  get(subject: string): Promise<BigFiveDraftDocument | null>;
  put(subject: string, doc: BigFiveDraftDocument): Promise<BigFiveDraftDocument>;
  delete(subject: string): Promise<boolean>;
}

/** Lịch sử bất biến các lần hoàn thành Big Five OCEAN (IPIP-BFM-50) dùng chung bảng `ket_qua_trac_nghiem`. */
export interface BigFiveResultRepository {
  create(record: BigFiveResultRecord): Promise<BigFiveResultRecord>;
  listByOwner(owner: { userId?: string | null; subject: string }, limit?: number): Promise<BigFiveResultRecord[]>;
  findByIdForOwner(id: string, owner: { userId?: string | null; subject: string }): Promise<BigFiveResultRecord | null>;
  deleteForOwner(id: string, owner: { userId?: string | null; subject: string }): Promise<boolean>;
  claimGuestResults(guestSubject: string, userId: string): Promise<number>;
}
