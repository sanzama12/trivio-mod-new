/**
 * PostgreSQL repositories cho các aggregate có cấu trúc thay đổi theo workflow.
 * Dữ liệu được lưu trong bảng tiếng Việt `trovio.tai_lieu_ung_dung`; không đọc/ghi filesystem và
 * không tự sinh dữ liệu mẫu. Các danh mục tuyển sinh lõi dùng các bảng quan hệ tiếng Việt.
 */
import { randomUUID, timingSafeEqual } from "node:crypto";
import { query, withTransaction } from "@database/client";
import { FUNNEL_EVENTS } from "@/domain/types";
import type {
  AnalyticsRepository,
  AuditRepository,
  ChatAliasRepository,
  ChatLogRepository,
  ChatQuotaRepository,
  ChatHistoryRepository,
  ChatHistoryUserRow,
  EmailChangeRepository,
  ImportBatchRepository,
  NotificationRepository,
  PasswordResetCodeRepository,
  QaRepository,
  BigFiveDraftDocument,
  BigFiveDraftRepository,
  RiasecDraftDocument,
  RiasecDraftRepository,
  SurveyRepository,
  SupplementaryRepository,
  UserDataRepository,
} from "./types";
import type {
  AdminNotificationBatch,
  AppNotification,
  AuditEntry,
  ChatAlias,
  ChatLog,
  FunnelEvent,
  ImportBatch,
  QaQuestion,
  SusResponse,
  SupplementaryRound,
  UserData,
} from "@/domain/types";
import type { EmailChangeRecord } from "@/domain/profile-hub";
import type { ChatConversation } from "@/domain/chat";
import type { ChatQuotaRecord } from "@/domain/chat-quota";

export const postgresChatQuotaRepository: ChatQuotaRepository = {
  async get(subject, kind) {
    const rows = await query<DocumentRow<ChatQuotaRecord>>(
      "SELECT noi_dung AS payload FROM trovio.tai_lieu_ung_dung WHERE bo_suu_tap = 'chat-quota' AND ma = $1",
      [`${subject}:${kind}`],
    );
    return rows[0]?.payload ?? null;
  },
  async take(subject, kind, limit, resetsAt, now) {
    const rows = await query<DocumentRow<ChatQuotaRecord>>(
      `INSERT INTO trovio.tai_lieu_ung_dung AS current (bo_suu_tap, ma, noi_dung)
       VALUES ('chat-quota', $1, jsonb_build_object('used', 1, 'resetsAt', $2::text))
       ON CONFLICT (bo_suu_tap, ma) DO UPDATE SET
         noi_dung = CASE
           WHEN (current.noi_dung->>'resetsAt')::timestamptz <= $3::timestamptz
             OR (current.noi_dung->>'used')::int = 0 THEN EXCLUDED.noi_dung
           ELSE jsonb_set(current.noi_dung, '{used}', to_jsonb((current.noi_dung->>'used')::int + 1))
         END,
         ngay_cap_nhat = now()
       WHERE (current.noi_dung->>'resetsAt')::timestamptz <= $3::timestamptz
          OR (current.noi_dung->>'used')::int < $4::int
       RETURNING noi_dung AS payload`,
      [`${subject}:${kind}`, resetsAt, now, limit],
    );
    return rows[0]?.payload ?? null;
  },
  async refund(subject, kind, resetsAt) {
    await query(
      `UPDATE trovio.tai_lieu_ung_dung
       SET noi_dung = jsonb_set(noi_dung, '{used}', to_jsonb(GREATEST(0, (noi_dung->>'used')::int - 1))), ngay_cap_nhat = now()
       WHERE bo_suu_tap = 'chat-quota' AND ma = $1 AND noi_dung->>'resetsAt' = $2 AND (noi_dung->>'used')::int > 0`,
      [`${subject}:${kind}`, resetsAt],
    );
  },
};

interface DocumentRow<T> {
  payload: T;
}

interface DocumentIndex {
  ownerId?: string | null;
  parentId?: string | null;
  status?: string | null;
}

async function getDocument<T>(collection: string, id: string): Promise<T | null> {
  const rows = await query<DocumentRow<T>>(
    `SELECT noi_dung AS payload FROM trovio.tai_lieu_ung_dung WHERE bo_suu_tap = $1 AND ma = $2`,
    [collection, id],
  );
  return rows[0]?.payload ?? null;
}

async function listDocuments<T>(collection: string, where?: DocumentIndex, limit?: number): Promise<T[]> {
  const clauses = ["bo_suu_tap = $1"];
  const params: unknown[] = [collection];
  for (const [column, value] of [
    ["ma_chu_so_huu", where?.ownerId],
    ["ma_cha", where?.parentId],
    ["trang_thai", where?.status],
  ] as const) {
    if (value === undefined) continue;
    params.push(value);
    clauses.push(value === null ? `${column} IS NULL` : `${column} = $${params.length}`);
    if (value === null) params.pop();
  }
  const safeLimit = limit == null ? 10_000 : Math.max(1, Math.min(10_000, Math.trunc(limit)));
  params.push(safeLimit);
  const rows = await query<DocumentRow<T>>(
    `SELECT noi_dung AS payload FROM trovio.tai_lieu_ung_dung
     WHERE ${clauses.join(" AND ")}
     ORDER BY ngay_cap_nhat DESC
     LIMIT $${params.length}`,
    params,
  );
  return rows.map((row) => row.payload);
}

async function putDocument<T extends object>(collection: string, id: string, payload: T, index: DocumentIndex = {}): Promise<T> {
  await query(
    `INSERT INTO trovio.tai_lieu_ung_dung (bo_suu_tap, ma, ma_chu_so_huu, ma_cha, trang_thai, noi_dung)
     VALUES ($1, $2, $3, $4, $5, $6::jsonb)
     ON CONFLICT (bo_suu_tap, ma) DO UPDATE SET
       ma_chu_so_huu = EXCLUDED.ma_chu_so_huu,
       ma_cha = EXCLUDED.ma_cha,
       trang_thai = EXCLUDED.trang_thai,
       noi_dung = EXCLUDED.noi_dung,
       ngay_cap_nhat = now()`,
    [collection, id, index.ownerId ?? null, index.parentId ?? null, index.status ?? null, JSON.stringify(payload)],
  );
  return structuredClone(payload);
}

async function deleteDocument(collection: string, id: string): Promise<boolean> {
  const rows = await query<{ ma: string }>(
    `DELETE FROM trovio.tai_lieu_ung_dung WHERE bo_suu_tap = $1 AND ma = $2 RETURNING ma`,
    [collection, id],
  );
  return rows.length > 0;
}

async function updateDocument<T extends object>(
  collection: string,
  id: string,
  patch: Partial<T> | ((current: T) => T),
  indexOf: (value: T) => DocumentIndex = () => ({}),
): Promise<T | null> {
  return withTransaction(async () => {
    const [row] = await query<DocumentRow<T>>(
      "SELECT noi_dung AS payload FROM trovio.tai_lieu_ung_dung WHERE bo_suu_tap=$1 AND ma=$2 FOR UPDATE",
      [collection, id],
    );
    if (!row) return null;
    const next = typeof patch === "function" ? patch(structuredClone(row.payload)) : { ...row.payload, ...patch };
    return putDocument(collection, id, next, indexOf(next));
  });
}

export const postgresEmailChangeRepository: EmailChangeRepository = {
  get: (userId) => getDocument<EmailChangeRecord>("email-change", userId),
  async save(userId, record) {
    await putDocument("email-change", userId, record, { ownerId: userId, status: "pending" });
  },
  async delete(userId) {
    await deleteDocument("email-change", userId);
  },
};

let retiredWishlistPurgePromise: Promise<void> | null = null;

/**
 * Tự động dọn sạch dữ liệu cũ của chức năng Đã lưu & Nguyện vọng (saved, wishlist, myChoices, share, share-comment, lien_ket_chia_se)
 * ngay khi kết nối PostgreSQL hoạt động, chạy đúng 1 lần duy nhất mỗi tiến trình và an toàn tuyệt đối (idempotent).
 */
export function purgeRetiredWishlistDataOnce(): Promise<void> {
  if (!retiredWishlistPurgePromise) {
    retiredWishlistPurgePromise = (async () => {
      try {
        await query(
          `DELETE FROM trovio.tai_lieu_ung_dung WHERE bo_suu_tap IN ('share', 'share-comment')`,
        );
        await query(
          `UPDATE trovio.tai_lieu_ung_dung
           SET noi_dung = noi_dung - 'saved' - 'wishlist' - 'myChoices', ngay_cap_nhat = now()
           WHERE bo_suu_tap = 'user-data'
             AND (noi_dung ? 'saved' OR noi_dung ? 'wishlist' OR noi_dung ? 'myChoices')`,
        );
        await query(
          `DELETE FROM trovio.su_kien_su_dung WHERE loai IN ('program_save', 'wishlist_add')`,
        );
        await query(
          `DELETE FROM trovio.su_kien_phan_tich WHERE su_kien IN ('program_saved', 'wishlist_added', 'share_created')`,
        );
        await query(`DROP TABLE IF EXISTS trovio.lien_ket_chia_se CASCADE`);
      } catch {
        // Cho phép thử lại ở lần truy vấn kế tiếp nếu DB tạm thời chưa sẵn sàng
        retiredWishlistPurgePromise = null;
      }
    })();
  }
  return retiredWishlistPurgePromise;
}

export const postgresUserDataRepository: UserDataRepository = {
  async compareAndSwap(userId, data, expectedUpdatedAt) {
    return withTransaction(async () => {
      await query("SELECT pg_advisory_xact_lock(hashtext($1))", [`user-data:${userId}`]);
      const current = await getDocument<UserData>("user-data", userId);
      if ((current?.updatedAt ?? new Date(0).toISOString()) !== expectedUpdatedAt) return null;
      const updatedAt = new Date(Math.max(Date.now(), Date.parse(expectedUpdatedAt) + 1)).toISOString();
      return putDocument("user-data", userId, { ...data, updatedAt }, { ownerId: userId });
    });
  },
  get: (userId) => getDocument<UserData>("user-data", userId),
  put: (userId, data) => putDocument("user-data", userId, data, { ownerId: userId }),
  async delete(userId) {
    await deleteDocument("user-data", userId);
  },
};

interface PasswordResetCodeDocument {
  hash: string;
  expiresAt: string;
  attempts: number;
  issuedAt: string;
  windowStartedAt: string;
  issuedCount: number;
}

export const postgresPasswordResetCodeRepository: PasswordResetCodeRepository = {
  async save(userId, hash, expiresAt) {
    return withTransaction(async () => {
      await query(`SELECT pg_advisory_xact_lock(hashtext($1))`, [`password-reset-code:${userId}`]);
      const [row] = await query<DocumentRow<PasswordResetCodeDocument>>(
        `SELECT noi_dung AS payload FROM trovio.tai_lieu_ung_dung WHERE bo_suu_tap='password-reset-code' AND ma=$1 FOR UPDATE`,
        [userId],
      );
      const now = Date.now();
      const previous = row?.payload;
      if (previous && now - Date.parse(previous.issuedAt) < 60_000) return false;
      const inWindow = previous && now - Date.parse(previous.windowStartedAt) < 15 * 60_000;
      if (inWindow && previous.issuedCount >= 3) return false;
      const issuedAt = new Date(now).toISOString();
      await putDocument("password-reset-code", userId, {
        hash, expiresAt, attempts: 0, issuedAt,
        windowStartedAt: inWindow ? previous.windowStartedAt : issuedAt,
        issuedCount: inWindow ? previous.issuedCount + 1 : 1,
      }, { ownerId: userId });
      return true;
    });
  },
  async consume(userId, candidateHash) {
    return withTransaction(async () => {
      const [row] = await query<DocumentRow<PasswordResetCodeDocument>>(
        `SELECT noi_dung AS payload FROM trovio.tai_lieu_ung_dung WHERE bo_suu_tap='password-reset-code' AND ma=$1 FOR UPDATE`,
        [userId],
      );
      if (!row) return false;
      const current = row.payload;
      if (Date.parse(current.expiresAt) <= Date.now() || current.attempts >= 5 || !current.hash) return false;
      const expected = Buffer.from(current.hash);
      const actual = Buffer.from(candidateHash);
      if (expected.length === actual.length && timingSafeEqual(expected, actual)) {
        await putDocument("password-reset-code", userId, { ...current, hash: "", attempts: 5 }, { ownerId: userId });
        return true;
      }
      await putDocument("password-reset-code", userId, current.attempts + 1 >= 5
        ? { ...current, hash: "", attempts: 5 }
        : { ...current, attempts: current.attempts + 1 }, { ownerId: userId });
      return false;
    });
  },
  async revoke(userId, expectedHash) {
    if (expectedHash) {
      await query(
        `DELETE FROM trovio.tai_lieu_ung_dung WHERE bo_suu_tap='password-reset-code' AND ma=$1 AND noi_dung->>'hash'=$2`,
        [userId, expectedHash],
      );
    } else await deleteDocument("password-reset-code", userId);
  },
};

export const postgresAuditRepository: AuditRepository = {
  append: (entry) => putDocument("audit", entry.id, entry, { ownerId: entry.actorId, parentId: entry.programId, status: entry.targetType ?? "program" }).then(() => undefined),
  async list(limit = 50, filter) {
    const rows = await listDocuments<AuditEntry>("audit", { parentId: filter?.targetId, status: filter?.targetType }, limit);
    return rows;
  },
};

export const postgresChatLogRepository: ChatLogRepository = {
  add: (log) => putDocument("chat-log", log.id, log, { status: log.kind }).then(() => undefined),
  async setHelpful(id, helpful) {
    return !!(await updateDocument<ChatLog>("chat-log", id, { helpful }, (value) => ({ status: value.kind })));
  },
  list: (limit = 200) => listDocuments<ChatLog>("chat-log", undefined, limit),
};

export const postgresChatHistoryRepository: ChatHistoryRepository = {
  async append(conversation) {
    const rows = await query<DocumentRow<ChatConversation>>(`
      INSERT INTO trovio.tai_lieu_ung_dung(bo_suu_tap,ma,ma_chu_so_huu,noi_dung)
      VALUES ('chat-history',$1,$2,$3::jsonb)
      ON CONFLICT(bo_suu_tap,ma) DO UPDATE SET
        noi_dung=jsonb_set(jsonb_set(trovio.tai_lieu_ung_dung.noi_dung, '{messages}',
          coalesce(trovio.tai_lieu_ung_dung.noi_dung->'messages','[]'::jsonb) || (EXCLUDED.noi_dung->'messages')),
          '{updatedAt}',to_jsonb(GREATEST(trovio.tai_lieu_ung_dung.noi_dung->>'updatedAt',EXCLUDED.noi_dung->>'updatedAt'))),
        ngay_cap_nhat=now()
      WHERE trovio.tai_lieu_ung_dung.ma_chu_so_huu=EXCLUDED.ma_chu_so_huu
      RETURNING noi_dung AS payload`, [conversation.id, conversation.userId, JSON.stringify(conversation)]);
    if (!rows[0]) throw new Error("Conversation owner mismatch.");
    return rows[0].payload;
  },
  async summarizeUser(userId) {
    const rows = await query<{
      conversations: number; questions: number; answered: number; refused: number; unknown: number;
      lastActiveAt: string | null; byIntent: [string, number][];
    }>(`
      WITH conversations AS (
        SELECT noi_dung AS payload, ngay_cap_nhat AS updated_at FROM trovio.tai_lieu_ung_dung
        WHERE bo_suu_tap = 'chat-history' AND ma_chu_so_huu = $1
      ), messages AS (
        SELECT m FROM conversations,
        LATERAL jsonb_array_elements(CASE WHEN jsonb_typeof(payload->'messages') = 'array'
          THEN payload->'messages' ELSE '[]'::jsonb END) m
      ), topics AS (
        SELECT coalesce(nullif(m->'answer'->>'intent', ''), 'unknown') AS intent, count(*)::int AS n
        FROM messages WHERE m->>'role' = 'assistant' GROUP BY 1
      )
      SELECT (SELECT count(*)::int FROM conversations) AS conversations,
        (SELECT max(updated_at) FROM conversations) AS "lastActiveAt",
        count(*) FILTER (WHERE m->>'role' = 'user')::int AS questions,
        count(*) FILTER (WHERE m->>'role' = 'assistant' AND m->'answer'->>'kind' = 'answer')::int AS answered,
        count(*) FILTER (WHERE m->>'role' = 'assistant' AND m->'answer'->>'kind' = 'refusal')::int AS refused,
        count(*) FILTER (WHERE m->>'role' = 'assistant' AND m->'answer'->>'kind' IN ('unknown', 'clarify'))::int AS unknown,
        coalesce((SELECT jsonb_agg(jsonb_build_array(intent, n) ORDER BY n DESC, intent) FROM topics), '[]'::jsonb) AS "byIntent"
      FROM messages`, [userId]);
    const row = rows[0];
    return {
      conversationCount: row.conversations, questionCount: row.questions,
      answered: row.answered, refused: row.refused, unknown: row.unknown,
      lastActiveAt: row.lastActiveAt ? new Date(row.lastActiveAt).toISOString() : null,
      byIntent: row.byIntent,
    };
  },
  async findById(id, userId) {
    const conversation = await getDocument<ChatConversation>("chat-history", id);
    return conversation?.userId === userId ? conversation : null;
  },
  async listByUser(userId, limit = 20, offset = 0) {
    const rows = await query<DocumentRow<ChatConversation>>(
      `SELECT noi_dung AS payload FROM trovio.tai_lieu_ung_dung
       WHERE bo_suu_tap = 'chat-history' AND ma_chu_so_huu = $1
       ORDER BY ngay_cap_nhat DESC LIMIT $2 OFFSET $3`,
      [userId, Math.max(1, Math.min(100, Math.trunc(limit))), Math.max(0, Math.trunc(offset))],
    );
    return rows.map((row) => row.payload);
  },
  async listUsers(search = "", limit = 30, offset = 0) {
    const safeLimit = Math.max(1, Math.min(100, Math.trunc(limit)));
    const safeOffset = Math.max(0, Math.trunc(offset));
    const filter = search.trim().slice(0, 100);
    const rows = await query<ChatHistoryUserRow & { total: string; conversationCount: string; questionCount: string; lastActiveAt: Date }>(`
      WITH activity AS (
        SELECT ma_chu_so_huu AS "userId", count(*) AS "conversationCount",
               sum(CASE WHEN jsonb_typeof(noi_dung->'messages') = 'array'
                   THEN (SELECT count(*) FROM jsonb_array_elements(noi_dung->'messages') m WHERE m->>'role'='user') ELSE 0 END) AS "questionCount",
               max(ngay_cap_nhat) AS "lastActiveAt"
        FROM trovio.tai_lieu_ung_dung
        WHERE bo_suu_tap = 'chat-history' AND ma_chu_so_huu IS NOT NULL
        GROUP BY ma_chu_so_huu
      )
      SELECT a.*, u.ho_ten AS name, u.email, count(*) OVER () AS total
      FROM activity a JOIN trovio.nguoi_dung u ON u.ma = a."userId"
      WHERE $1 = '' OR u.ho_ten ILIKE '%' || $1 || '%' OR u.email ILIKE '%' || $1 || '%'
      ORDER BY a."lastActiveAt" DESC
      LIMIT $2 OFFSET $3`, [filter, safeLimit, safeOffset]);
    return {
      rows: rows.map((row) => ({
        userId: row.userId, name: row.name, email: row.email,
        conversationCount: Number(row.conversationCount), questionCount: Number(row.questionCount),
        lastActiveAt: new Date(row.lastActiveAt).toISOString(),
      })),
      total: rows.length ? Number(rows[0].total) : Number((await query<{ total: string }>(`
        SELECT count(DISTINCT u.ma)::text AS total FROM trovio.nguoi_dung u
        JOIN trovio.tai_lieu_ung_dung d ON d.ma_chu_so_huu=u.ma AND d.bo_suu_tap='chat-history'
        WHERE $1='' OR u.ho_ten ILIKE '%' || $1 || '%' OR u.email ILIKE '%' || $1 || '%'`, [filter]))[0].total),
    };
  },
  put: (conversation) => putDocument("chat-history", conversation.id, conversation, { ownerId: conversation.userId }),
  async rename(id, userId, title) {
    const cleanTitle = title.trim().slice(0, 80);
    if (cleanTitle.length < 2) return null;
    const conversation = await getDocument<ChatConversation>("chat-history", id);
    if (!conversation || conversation.userId !== userId) return null;
    const updated: ChatConversation = {
      ...conversation,
      title: cleanTitle,
      updatedAt: new Date().toISOString(),
    };
    return putDocument("chat-history", id, updated, { ownerId: userId });
  },
  async delete(id, userId) {
    const conversation = await getDocument<ChatConversation>("chat-history", id);
    return conversation?.userId === userId ? deleteDocument("chat-history", id) : false;
  },
  async deleteAllByUser(userId) {
    const rows = await query<{ ma: string }>(
      `DELETE FROM trovio.tai_lieu_ung_dung WHERE bo_suu_tap = 'chat-history' AND ma_chu_so_huu = $1 RETURNING ma`,
      [userId],
    );
    return rows.length;
  },
};

export const postgresNotificationRepository: NotificationRepository = {
  add: (notification) => putDocument("notification", notification.id, notification, { ownerId: notification.userId, status: notification.read ? "read" : "unread" }).then(() => undefined),
  async addBatch(items) {
    if (!items.length) return;
    await query(
      `INSERT INTO trovio.tai_lieu_ung_dung (bo_suu_tap, ma, ma_chu_so_huu, trang_thai, noi_dung)
       SELECT 'notification', r.id, r."userId", CASE WHEN r.read THEN 'read' ELSE 'unread' END, to_jsonb(r)
       FROM jsonb_to_recordset($1::jsonb) AS r(
         id text,
         "userId" text,
         kind text,
         title text,
         body text,
         href text,
         "createdAt" text,
         read boolean
       )
       ON CONFLICT (bo_suu_tap, ma) DO UPDATE SET
         ma_chu_so_huu = EXCLUDED.ma_chu_so_huu,
         trang_thai = EXCLUDED.trang_thai,
         noi_dung = EXCLUDED.noi_dung,
         ngay_cap_nhat = now()`,
      [JSON.stringify(items)],
    );
  },
  listByUser: (userId, limit = 20) => listDocuments<AppNotification>("notification", { ownerId: userId }, limit),
  async markRead(userId, ids) {
    let changed = 0;
    for (const item of await listDocuments<AppNotification>("notification", { ownerId: userId }, 50)) {
      if (!item.read && (!ids || ids.includes(item.id))) {
        await putDocument("notification", item.id, { ...item, read: true }, { ownerId: userId, status: "read" });
        changed++;
      }
    }
    return changed;
  },
  addAdminBatch: (batch) =>
    putDocument("admin-notification-batch", batch.id, batch, {
      ownerId: batch.createdBy,
      status: batch.target,
    }).then(() => undefined),
  listAdminBatches: (limit = 30) => listDocuments<AdminNotificationBatch>("admin-notification-batch", undefined, limit),
  listRecipients: () =>
    query<{ id: string; name: string; email: string; verified: boolean; disabled: boolean }>(
      `SELECT ma AS id, ho_ten AS name, email, da_xac_thuc AS verified, vo_hieu_hoa AS disabled
       FROM trovio.nguoi_dung
       WHERE NOT vo_hieu_hoa
       ORDER BY ngay_tao DESC
       LIMIT 5000`,
    ),
};

export const postgresSupplementaryRepository: SupplementaryRepository = {
  list: () => listDocuments<SupplementaryRound>("supplementary-round"),
};

export const postgresChatAliasRepository: ChatAliasRepository = {
  list: () => listDocuments<ChatAlias>("chat-alias"),
  add: (alias) => putDocument("chat-alias", alias.id, alias, { ownerId: alias.createdBy, parentId: alias.targetId, status: alias.kind }).then(() => undefined),
  delete: (id) => deleteDocument("chat-alias", id),
};

const emptyFunnel = (): Record<FunnelEvent, number> =>
  Object.fromEntries(FUNNEL_EVENTS.map((event) => [event, 0])) as Record<FunnelEvent, number>;

export const postgresAnalyticsRepository: AnalyticsRepository = {
  async record(day, event, anonId) {
    await query(
      `INSERT INTO trovio.su_kien_phan_tich (ngay, su_kien, ma_an_danh)
       VALUES ($1::date, $2, $3) ON CONFLICT DO NOTHING`,
      [day, event, anonId],
    );
    if (Math.random() < 0.01) await query("DELETE FROM trovio.su_kien_phan_tich WHERE ngay < (now() AT TIME ZONE 'Asia/Ho_Chi_Minh')::date - 364");
  },
  async summary(from, to) {
    const result = emptyFunnel();
    const rows = await query<{ event: FunnelEvent; count: string }>(
      `SELECT su_kien AS event, count(DISTINCT ma_an_danh)::text AS count
       FROM trovio.su_kien_phan_tich WHERE ngay BETWEEN $1::date AND $2::date GROUP BY su_kien`,
      [from, to],
    );
    for (const row of rows) {
      if (row.event in result) result[row.event] = Number(row.count);
    }
    return result;
  },
  async daily(from, to) {
    const rows = await query<{ day: string; event: FunnelEvent; count: string }>(
      `SELECT ngay::text AS day, su_kien AS event, count(*)::text AS count
       FROM trovio.su_kien_phan_tich WHERE ngay BETWEEN $1::date AND $2::date
       GROUP BY ngay, su_kien ORDER BY ngay`,
      [from, to],
    );
    const days = new Map<string, Record<FunnelEvent, number>>();
    for (const row of rows) {
      const counts = days.get(row.day) ?? emptyFunnel();
      if (row.event in counts) counts[row.event] = Number(row.count);
      days.set(row.day, counts);
    }
    return [...days].map(([day, counts]) => ({ day, counts }));
  },
};

export const postgresSurveyRepository: SurveyRepository = {
  add: (response) => putDocument("sus-response", response.id, response, { status: response.role }).then(() => undefined),
  list: () => listDocuments<SusResponse>("sus-response"),
};

export const postgresQaRepository: QaRepository = {
  create: (question) => putDocument("qa-question", question.id, question, { ownerId: question.userId, parentId: question.programId, status: question.status }),
  update: (id, transform) => updateDocument<QaQuestion>("qa-question", id, transform, (value) => ({ ownerId: value.userId, parentId: value.programId, status: value.status })),
  findById: (id) => getDocument<QaQuestion>("qa-question", id),
  listByProgram: (programId) => listDocuments<QaQuestion>("qa-question", { parentId: programId }),
  list: () => listDocuments<QaQuestion>("qa-question"),
};

export const postgresImportBatchRepository: ImportBatchRepository = {
  add: (item) => putDocument("import-batch", item.id, item, { ownerId: item.byId }).then(() => undefined),
  list: (limit = 20) => listDocuments<ImportBatch>("import-batch", undefined, limit),
};

export const postgresRiasecDraftRepository: RiasecDraftRepository = {
  get: (subject) => getDocument<RiasecDraftDocument>("riasec-draft", subject),
  put: (subject, doc) =>
    putDocument("riasec-draft", subject, doc, {
      ownerId: subject.startsWith("user:") ? subject.slice(5) : null,
    }),
  delete: (subject) => deleteDocument("riasec-draft", subject),
};

export const postgresBigFiveDraftRepository: BigFiveDraftRepository = {
  get: (subject) => getDocument<BigFiveDraftDocument>("bigfive-draft", subject),
  put: (subject, doc) =>
    putDocument("bigfive-draft", subject, doc, {
      ownerId: subject.startsWith("user:") ? subject.slice(5) : null,
    }),
  delete: (subject) => deleteDocument("bigfive-draft", subject),
};

export function newDocumentId(prefix: string): string {
  return `${prefix}-${randomUUID()}`;
}
