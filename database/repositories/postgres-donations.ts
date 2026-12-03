import { query, withTransaction } from "@database/client";
import type { DonationRangeReport, DonationRecord, DonationStats, ExpiredDonationRecord } from "@/models/dtos";
export type { DonationRangeReport, DonationRecord, DonationStats, ExpiredDonationRecord };

let ensuredExpiredTable = false;

async function ensureExpiredDonationsTable(
  exec: { query: (sql: string, params?: unknown[]) => Promise<unknown> } = { query: (sql, params) => query(sql, params) },
): Promise<void> {
  if (ensuredExpiredTable) return;
  await exec.query(`
    CREATE TABLE IF NOT EXISTS trovio.expired_donations (
      id UUID PRIMARY KEY,
      donor_name TEXT NOT NULL,
      donor_email TEXT,
      amount NUMERIC(12, 2) NOT NULL,
      message TEXT,
      order_info TEXT NOT NULL,
      vnp_txn_ref TEXT NOT NULL UNIQUE,
      ip_address TEXT,
      user_id TEXT,
      created_at TIMESTAMPTZ NOT NULL,
      expired_at TIMESTAMPTZ NOT NULL DEFAULT now()
    )
  `);
  await exec.query(`
    DO $$
    BEGIN
      IF EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_schema = 'trovio'
          AND table_name = 'expired_donations'
          AND column_name = 'user_id'
          AND data_type <> 'text'
      ) THEN
        ALTER TABLE trovio.expired_donations
          ALTER COLUMN user_id TYPE TEXT USING user_id::text;
      END IF;
    END $$;
  `);
  await exec.query(`
    DO $$
    BEGIN
      IF EXISTS (
        SELECT 1 FROM pg_constraint
        WHERE conname = 'donations_amount_check'
          AND conrelid = 'trovio.donations'::regclass
      ) THEN
        ALTER TABLE trovio.donations DROP CONSTRAINT donations_amount_check;
      END IF;
      ALTER TABLE trovio.donations ADD CONSTRAINT donations_amount_check CHECK (amount >= 5000);
    EXCEPTION WHEN duplicate_object THEN
      NULL;
    END $$;
  `);
  ensuredExpiredTable = true;
}

const expiredCols = `
  id,
  donor_name AS "donorName",
  donor_email AS "donorEmail",
  amount::float8 AS amount,
  message,
  order_info AS "orderInfo",
  vnp_txn_ref AS "vnpTxnRef",
  ip_address AS "ipAddress",
  user_id AS "userId",
  created_at::text AS "createdAt",
  expired_at::text AS "expiredAt"
`;

const cols = `
  id,
  donor_name AS "donorName",
  donor_email AS "donorEmail",
  amount::float8 AS amount,
  message,
  order_info AS "orderInfo",
  vnp_txn_ref AS "vnpTxnRef",
  vnp_transaction_no AS "vnpTransactionNo",
  vnp_bank_code AS "vnpBankCode",
  vnp_card_type AS "vnpCardType",
  vnp_pay_date::text AS "vnpPayDate",
  vnp_response_code AS "vnpResponseCode",
  status,
  ip_address AS "ipAddress",
  user_id AS "userId",
  created_at::text AS "createdAt",
  updated_at::text AS "updatedAt",
  paid_at::text AS "paidAt"
`;

export const postgresDonationsRepository = {
  async rangeReport(from: string, to: string): Promise<DonationRangeReport> {
    const [summaryRows, dailyRows] = await Promise.all([
      query<{ amount: number; successful: number; pending: number; average: number }>(`
        SELECT
          COALESCE(SUM(amount) FILTER (WHERE status = 'success' AND (paid_at AT TIME ZONE 'Asia/Ho_Chi_Minh')::date BETWEEN $1::date AND $2::date), 0)::float8 AS amount,
          COUNT(*) FILTER (WHERE status = 'success' AND (paid_at AT TIME ZONE 'Asia/Ho_Chi_Minh')::date BETWEEN $1::date AND $2::date)::int AS successful,
          COUNT(*) FILTER (WHERE status = 'pending' AND (created_at AT TIME ZONE 'Asia/Ho_Chi_Minh')::date BETWEEN $1::date AND $2::date)::int AS pending,
          COALESCE(AVG(amount) FILTER (WHERE status = 'success' AND (paid_at AT TIME ZONE 'Asia/Ho_Chi_Minh')::date BETWEEN $1::date AND $2::date), 0)::float8 AS average
        FROM trovio.donations`, [from, to]),
      query<{ day: string; amount: number; count: number }>(`
        SELECT (paid_at AT TIME ZONE 'Asia/Ho_Chi_Minh')::date::text AS day,
               SUM(amount)::float8 AS amount, COUNT(*)::int AS count
        FROM trovio.donations
        WHERE status = 'success' AND (paid_at AT TIME ZONE 'Asia/Ho_Chi_Minh')::date BETWEEN $1::date AND $2::date
        GROUP BY day ORDER BY day`, [from, to]),
    ]);
    return { ...summaryRows[0], daily: dailyRows };
  },

  async confirmBankTransfer(txnRef: string, amount: number, transactionNo: string, bankCode: string, truncatedReference?: string): Promise<DonationRecord | null> {
    return withTransaction(async (client) => {
      // Serialize retries of the same provider transaction before checking for reuse.
      await client.query("SELECT pg_advisory_xact_lock(hashtext($1))", [transactionNo]);
      const result = await client.query<DonationRecord>(`UPDATE trovio.donations
        SET status = 'success', vnp_transaction_no = $3, vnp_bank_code = $4,
            vnp_response_code = '00', paid_at = now()
        WHERE vnp_txn_ref = $1 AND amount = $2 AND status = 'pending'
          AND NOT EXISTS (SELECT 1 FROM trovio.donations WHERE vnp_transaction_no = $3)
          AND ($5::text IS NULL OR NOT EXISTS (
            SELECT 1 FROM trovio.donations other_donation
            WHERE other_donation.vnp_txn_ref LIKE $5 || '%'
              AND other_donation.vnp_txn_ref <> $1
          ))
        RETURNING ${cols}`, [txnRef, amount, transactionNo, bankCode, truncatedReference ?? null]);
      return result.rows[0] ?? null;
    });
  },

  async create(data: {
    donorName: string;
    donorEmail?: string | null;
    amount: number;
    message?: string | null;
    orderInfo: string;
    vnpTxnRef: string;
    ipAddress?: string | null;
    userId?: string | null;
  }): Promise<DonationRecord> {
    await ensureExpiredDonationsTable();
    const rows = await query<DonationRecord>(
      `INSERT INTO trovio.donations (
        donor_name, donor_email, amount, message, order_info, vnp_txn_ref, ip_address, user_id, status
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 'pending')
      RETURNING ${cols}`,
      [
        data.donorName,
        data.donorEmail ?? null,
        data.amount,
        data.message ?? null,
        data.orderInfo,
        data.vnpTxnRef,
        data.ipAddress ?? null,
        data.userId ?? null,
      ]
    );
    return rows[0];
  },

  async getByTxnRef(vnpTxnRef: string): Promise<DonationRecord | null> {
    const rows = await query<DonationRecord>(
      `SELECT ${cols} FROM trovio.donations WHERE vnp_txn_ref = $1 LIMIT 1`,
      [vnpTxnRef]
    );
    return rows[0] ?? null;
  },

  async listByUser(userId: string, limit = 50): Promise<DonationRecord[]> {
    return query<DonationRecord>(
      `SELECT ${cols} FROM trovio.donations WHERE user_id = $1 ORDER BY created_at DESC LIMIT $2`,
      [userId, Math.max(1, Math.min(Math.floor(limit), 100))]
    );
  },

  async getById(id: string): Promise<DonationRecord | null> {
    const rows = await query<DonationRecord>(
      `SELECT ${cols} FROM trovio.donations WHERE id = $1 LIMIT 1`,
      [id]
    );
    return rows[0] ?? null;
  },

  async updatePaymentResult(
    vnpTxnRef: string,
    result: {
      status: "success" | "failed" | "cancelled";
      transactionNo?: string | null;
      bankCode?: string | null;
      cardType?: string | null;
      payDate?: string | null;
      responseCode?: string | null;
    }
  ): Promise<DonationRecord | null> {
    const rows = await query<DonationRecord>(
      `UPDATE trovio.donations
       SET status = $1,
           vnp_transaction_no = COALESCE($2, vnp_transaction_no),
           vnp_bank_code = COALESCE($3, vnp_bank_code),
           vnp_card_type = COALESCE($4, vnp_card_type),
           vnp_pay_date = CASE WHEN $5 IS NOT NULL THEN TO_TIMESTAMP($5, 'YYYYMMDDHH24MISS') ELSE vnp_pay_date END,
           vnp_response_code = COALESCE($6, vnp_response_code),
           paid_at = CASE WHEN $1 = 'success' THEN COALESCE(paid_at, now()) ELSE paid_at END
       WHERE vnp_txn_ref = $7 AND status = 'pending'
       RETURNING ${cols}`,
      [
        result.status,
        result.transactionNo ?? null,
        result.bankCode ?? null,
        result.cardType ?? null,
        result.payDate ?? null,
        result.responseCode ?? null,
        vnpTxnRef,
      ]
    );
    return rows[0] ?? null;
  },

  async getStats(): Promise<DonationStats> {
    const [row] = await query<{
      totalRevenue: number;
      thisMonthRevenue: number;
      todayRevenue: number;
      totalCount: number;
      successCount: number;
      pendingCount: number;
      failedCount: number;
      avgAmount: number;
      maxAmount: number;
    }>(`
      SELECT
        COALESCE(SUM(CASE WHEN status = 'success' THEN amount ELSE 0 END), 0)::float8 AS "totalRevenue",
        COALESCE(SUM(CASE WHEN status = 'success' AND DATE_TRUNC('month', created_at) = DATE_TRUNC('month', now()) THEN amount ELSE 0 END), 0)::float8 AS "thisMonthRevenue",
        COALESCE(SUM(CASE WHEN status = 'success' AND DATE_TRUNC('day', created_at) = DATE_TRUNC('day', now()) THEN amount ELSE 0 END), 0)::float8 AS "todayRevenue",
        COUNT(*)::int AS "totalCount",
        COUNT(CASE WHEN status = 'success' THEN 1 END)::int AS "successCount",
        COUNT(CASE WHEN status = 'pending' THEN 1 END)::int AS "pendingCount",
        COUNT(CASE WHEN status IN ('failed', 'cancelled') THEN 1 END)::int AS "failedCount",
        COALESCE(AVG(CASE WHEN status = 'success' THEN amount END), 0)::float8 AS "avgAmount",
        COALESCE(MAX(CASE WHEN status = 'success' THEN amount END), 0)::float8 AS "maxAmount"
      FROM trovio.donations
    `);

    return (
      row ?? {
        totalRevenue: 0,
        thisMonthRevenue: 0,
        todayRevenue: 0,
        totalCount: 0,
        successCount: 0,
        pendingCount: 0,
        failedCount: 0,
        avgAmount: 0,
        maxAmount: 0,
      }
    );
  },

  async list(params?: {
    status?: string;
    search?: string;
    page?: number;
    limit?: number;
  }): Promise<{ items: DonationRecord[]; total: number }> {
    const page = Math.max(1, params?.page ?? 1);
    const limit = Math.min(100, Math.max(1, params?.limit ?? 20));
    const offset = (page - 1) * limit;

    const conditions: string[] = ["1=1"];
    const queryParams: unknown[] = [];

    if (params?.status && params.status !== "all") {
      queryParams.push(params.status);
      conditions.push(`status = $${queryParams.length}`);
    }

    if (params?.search && params.search.trim()) {
      queryParams.push(`%${params.search.trim().toLowerCase()}%`);
      const idx = queryParams.length;
      conditions.push(`(
        LOWER(donor_name) LIKE $${idx} OR
        LOWER(COALESCE(donor_email, '')) LIKE $${idx} OR
        LOWER(vnp_txn_ref) LIKE $${idx} OR
        LOWER(COALESCE(vnp_transaction_no, '')) LIKE $${idx}
      )`);
    }

    const whereClause = conditions.join(" AND ");

    const [countRow] = await query<{ total: number }>(
      `SELECT COUNT(*)::int AS total FROM trovio.donations WHERE ${whereClause}`,
      queryParams
    );

    queryParams.push(limit, offset);
    const items = await query<DonationRecord>(
      `SELECT ${cols}
       FROM trovio.donations
       WHERE ${whereClause}
       ORDER BY created_at DESC
       LIMIT $${queryParams.length - 1} OFFSET $${queryParams.length}`,
      queryParams
    );

    return {
      items,
      total: countRow?.total ?? 0,
    };
  },

  async getPublicSummary(): Promise<{
    totalAmount: number;
    donorCount: number;
    thisMonthAmount: number;
    latestPaidAt: string | null;
  }> {
    const [row] = await query<{
      totalAmount: number;
      donorCount: number;
      thisMonthAmount: number;
      latestPaidAt: string | null;
    }>(`
      SELECT
        COALESCE(SUM(amount), 0)::float8 AS "totalAmount",
        COUNT(*)::int AS "donorCount",
        COALESCE(SUM(CASE WHEN DATE_TRUNC('month', COALESCE(paid_at, created_at)) = DATE_TRUNC('month', now()) THEN amount ELSE 0 END), 0)::float8 AS "thisMonthAmount",
        MAX(paid_at)::text AS "latestPaidAt"
      FROM trovio.donations
      WHERE status = 'success'
    `);
    return row ?? { totalAmount: 0, donorCount: 0, thisMonthAmount: 0, latestPaidAt: null };
  },

  async getRecentSuccess(
    limit = 8
  ): Promise<Array<Pick<DonationRecord, "id" | "donorName" | "amount" | "message" | "paidAt">>> {
    return query<Pick<DonationRecord, "id" | "donorName" | "amount" | "message" | "paidAt">>(
      `SELECT id, donor_name AS "donorName", amount::float8 AS amount, message, paid_at::text AS "paidAt"
       FROM trovio.donations
       WHERE status = 'success'
       ORDER BY paid_at DESC NULLS LAST, created_at DESC
       LIMIT $1`,
      [Number.isFinite(limit) ? Math.max(1, Math.min(Math.floor(limit), 500)) : 8]
    );
  },

  /** Dọn toàn bộ đơn pending quá hạn (mặc định 60 phút): chuyển thông tin dự phòng sang expired_donations rồi XÓA khỏi trovio.donations. */
  async expirePendingOlderThan(minutes = 60): Promise<{ deletedCount: number; refs: string[] }> {
    const safeMinutes = Math.max(1, Math.floor(minutes));
    return withTransaction(async (client) => {
      await ensureExpiredDonationsTable(client);
      const stale = await client.query<{ id: string; vnpTxnRef: string }>(
        `SELECT id, vnp_txn_ref AS "vnpTxnRef"
         FROM trovio.donations
         WHERE status = 'pending'
           AND created_at <= now() - ($1::int * interval '1 minute')
         FOR UPDATE SKIP LOCKED`,
        [safeMinutes],
      );
      if (stale.rows.length === 0) return { deletedCount: 0, refs: [] };
      const ids = stale.rows.map((r) => r.id);
      await client.query(
        `INSERT INTO trovio.expired_donations (
           id, donor_name, donor_email, amount, message, order_info, vnp_txn_ref, ip_address, user_id, created_at
         )
         SELECT id, donor_name, donor_email, amount, message, order_info, vnp_txn_ref, ip_address, user_id, created_at
         FROM trovio.donations
         WHERE id = ANY($1::uuid[]) AND status = 'pending'
         ON CONFLICT (vnp_txn_ref) DO NOTHING`,
        [ids],
      );
      const del = await client.query<{ vnpTxnRef: string }>(
        `DELETE FROM trovio.donations
         WHERE id = ANY($1::uuid[]) AND status = 'pending'
         RETURNING vnp_txn_ref AS "vnpTxnRef"`,
        [ids],
      );
      return {
        deletedCount: del.rows.length,
        refs: del.rows.map((r) => r.vnpTxnRef),
      };
    });
  },

  /** Chuyển 1 đơn pending cụ thể quá hạn sang expired_donations rồi XÓA khỏi trovio.donations. */
  async expireSingleIfStale(vnpTxnRef: string, minutes = 60): Promise<ExpiredDonationRecord | null> {
    const safeMinutes = Math.max(1, Math.floor(minutes));
    return withTransaction(async (client) => {
      await ensureExpiredDonationsTable(client);
      const row = await client.query<DonationRecord>(
        `SELECT ${cols}
         FROM trovio.donations
         WHERE vnp_txn_ref = $1
           AND status = 'pending'
           AND created_at <= now() - ($2::int * interval '1 minute')
         FOR UPDATE`,
        [vnpTxnRef, safeMinutes],
      );
      const pending = row.rows[0];
      if (!pending) return null;

      await client.query(
        `INSERT INTO trovio.expired_donations (
           id, donor_name, donor_email, amount, message, order_info, vnp_txn_ref, ip_address, user_id, created_at
         ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10::timestamptz)
         ON CONFLICT (vnp_txn_ref) DO NOTHING`,
        [
          pending.id,
          pending.donorName,
          pending.donorEmail ?? null,
          pending.amount,
          pending.message ?? null,
          pending.orderInfo,
          pending.vnpTxnRef,
          pending.ipAddress ?? null,
          pending.userId ?? null,
          pending.createdAt,
        ],
      );

      await client.query(`DELETE FROM trovio.donations WHERE id = $1 AND status = 'pending'`, [pending.id]);

      const exp = await client.query<ExpiredDonationRecord>(
        `SELECT ${expiredCols} FROM trovio.expired_donations WHERE vnp_txn_ref = $1 LIMIT 1`,
        [vnpTxnRef],
      );
      return exp.rows[0] ?? null;
    });
  },

  async getExpiredByTxnRef(vnpTxnRef: string): Promise<ExpiredDonationRecord | null> {
    await ensureExpiredDonationsTable();
    const rows = await query<ExpiredDonationRecord>(
      `SELECT ${expiredCols} FROM trovio.expired_donations WHERE vnp_txn_ref = $1 LIMIT 1`,
      [vnpTxnRef],
    );
    return rows[0] ?? null;
  },

  /** Khôi phục một đơn đã hết hạn (>60p) về trovio.donations với status = 'success' khi nhận được chuyển khoản muộn (VD: phút 61+). */
  async restoreAndConfirmLateTransfer(
    txnRef: string,
    amount: number,
    transactionNo: string,
    bankCode: string,
    truncatedReference?: string,
  ): Promise<DonationRecord | null> {
    return withTransaction(async (client) => {
      await ensureExpiredDonationsTable(client);
      await client.query("SELECT pg_advisory_xact_lock(hashtext($1))", [transactionNo]);

      const existingSuccess = await client.query<DonationRecord>(
        `SELECT ${cols} FROM trovio.donations WHERE vnp_txn_ref = $1 LIMIT 1`,
        [txnRef],
      );
      if (existingSuccess.rows[0]) {
        return existingSuccess.rows[0].status === "success" ? existingSuccess.rows[0] : null;
      }

      const expRow = await client.query<ExpiredDonationRecord>(
        `SELECT ${expiredCols} FROM trovio.expired_donations WHERE vnp_txn_ref = $1 AND amount = $2 FOR UPDATE`,
        [txnRef, amount],
      );
      const expired = expRow.rows[0];
      if (!expired) return null;

      // Chống dùng lại mã giao dịch ngân hàng hoặc trùng prefix rút gọn với đơn khác
      const dupTxn = await client.query(
        `SELECT 1 FROM trovio.donations WHERE vnp_transaction_no = $1 LIMIT 1`,
        [transactionNo],
      );
      if (dupTxn.rows.length > 0) return null;

      if (truncatedReference) {
        const dupPrefix = await client.query(
          `SELECT 1 FROM trovio.donations WHERE vnp_txn_ref LIKE $1 || '%' AND vnp_txn_ref <> $2 LIMIT 1`,
          [truncatedReference, txnRef],
        );
        if (dupPrefix.rows.length > 0) return null;
      }

      const inserted = await client.query<DonationRecord>(
        `INSERT INTO trovio.donations (
           id, donor_name, donor_email, amount, message, order_info, vnp_txn_ref,
           vnp_transaction_no, vnp_bank_code, vnp_response_code, status, ip_address, user_id, created_at, paid_at
         ) VALUES (
           $1, $2, $3, $4, $5, $6, $7,
           $8, $9, '00', 'success', $10, $11, $12::timestamptz, now()
         )
         ON CONFLICT (vnp_txn_ref) DO UPDATE
           SET status = 'success',
               vnp_transaction_no = EXCLUDED.vnp_transaction_no,
               vnp_bank_code = EXCLUDED.vnp_bank_code,
               vnp_response_code = '00',
               paid_at = COALESCE(trovio.donations.paid_at, now())
         RETURNING ${cols}`,
        [
          expired.id,
          expired.donorName,
          expired.donorEmail ?? null,
          expired.amount,
          expired.message ?? null,
          expired.orderInfo,
          expired.vnpTxnRef,
          transactionNo,
          bankCode,
          expired.ipAddress ?? null,
          expired.userId ?? null,
          expired.createdAt,
        ],
      );

      await client.query(`DELETE FROM trovio.expired_donations WHERE vnp_txn_ref = $1`, [txnRef]);
      return inserted.rows[0] ?? null;
    });
  },

  /** Khôi phục một đơn VNPay đã hết hạn (>60p) về success nếu IPN/Return xác thực thanh toán thành công muộn. */
  async restoreAndUpdateLateVnpay(
    vnpTxnRef: string,
    result: {
      transactionNo?: string | null;
      bankCode?: string | null;
      cardType?: string | null;
      payDate?: string | null;
      responseCode?: string | null;
    },
  ): Promise<DonationRecord | null> {
    return withTransaction(async (client) => {
      await ensureExpiredDonationsTable(client);
      const expRow = await client.query<ExpiredDonationRecord>(
        `SELECT ${expiredCols} FROM trovio.expired_donations WHERE vnp_txn_ref = $1 FOR UPDATE`,
        [vnpTxnRef],
      );
      const expired = expRow.rows[0];
      if (!expired) return null;

      const inserted = await client.query<DonationRecord>(
        `INSERT INTO trovio.donations (
           id, donor_name, donor_email, amount, message, order_info, vnp_txn_ref,
           vnp_transaction_no, vnp_bank_code, vnp_card_type, vnp_pay_date, vnp_response_code,
           status, ip_address, user_id, created_at, paid_at
         ) VALUES (
           $1, $2, $3, $4, $5, $6, $7,
           $8, $9, $10, CASE WHEN $11 IS NOT NULL THEN TO_TIMESTAMP($11, 'YYYYMMDDHH24MISS') ELSE NULL END, $12,
           'success', $13, $14, $15::timestamptz, now()
         )
         ON CONFLICT (vnp_txn_ref) DO UPDATE
           SET status = 'success',
               vnp_transaction_no = COALESCE(EXCLUDED.vnp_transaction_no, trovio.donations.vnp_transaction_no),
               vnp_bank_code = COALESCE(EXCLUDED.vnp_bank_code, trovio.donations.vnp_bank_code),
               vnp_card_type = COALESCE(EXCLUDED.vnp_card_type, trovio.donations.vnp_card_type),
               vnp_pay_date = COALESCE(EXCLUDED.vnp_pay_date, trovio.donations.vnp_pay_date),
               vnp_response_code = COALESCE(EXCLUDED.vnp_response_code, trovio.donations.vnp_response_code),
               paid_at = COALESCE(trovio.donations.paid_at, now())
         RETURNING ${cols}`,
        [
          expired.id,
          expired.donorName,
          expired.donorEmail ?? null,
          expired.amount,
          expired.message ?? null,
          expired.orderInfo,
          expired.vnpTxnRef,
          result.transactionNo ?? null,
          result.bankCode ?? null,
          result.cardType ?? null,
          result.payDate ?? null,
          result.responseCode ?? "00",
          expired.ipAddress ?? null,
          expired.userId ?? null,
          expired.createdAt,
        ],
      );

      await client.query(`DELETE FROM trovio.expired_donations WHERE vnp_txn_ref = $1`, [vnpTxnRef]);
      return inserted.rows[0] ?? null;
    });
  },
};

