import { query, withTransaction } from "@database/client";
import type { DonationRangeReport, DonationRecord, DonationStats, ExpiredDonationRecord } from "@/models/dtos";
export type { DonationRangeReport, DonationRecord, DonationStats, ExpiredDonationRecord };

let ensuredExpiredTable = false;

async function ensureExpiredDonationsTable(
  exec: { query: (sql: string, params?: unknown[]) => Promise<unknown> } = { query: (sql, params) => query(sql, params) },
): Promise<void> {
  if (ensuredExpiredTable) return;
  await exec.query(`
    CREATE TABLE IF NOT EXISTS trovio.ung_ho_het_han (
      ma UUID PRIMARY KEY,
      ten_nguoi_ung_ho TEXT NOT NULL,
      email_nguoi_ung_ho TEXT,
      so_tien NUMERIC(12, 2) NOT NULL,
      loi_nhan TEXT,
      thong_tin_don_hang TEXT NOT NULL,
      ma_giao_dich_tham_chieu TEXT NOT NULL UNIQUE,
      dia_chi_ip TEXT,
      ma_nguoi_dung TEXT,
      ngay_tao TIMESTAMPTZ NOT NULL,
      thoi_gian_het_han TIMESTAMPTZ NOT NULL DEFAULT now()
    )
  `);
  ensuredExpiredTable = true;
}

const expiredCols = `
  ma AS id,
  ten_nguoi_ung_ho AS "donorName",
  email_nguoi_ung_ho AS "donorEmail",
  so_tien::float8 AS amount,
  loi_nhan AS message,
  thong_tin_don_hang AS "orderInfo",
  ma_giao_dich_tham_chieu AS "vnpTxnRef",
  dia_chi_ip AS "ipAddress",
  ma_nguoi_dung AS "userId",
  ngay_tao::text AS "createdAt",
  thoi_gian_het_han::text AS "expiredAt"
`;

const cols = `
  ma AS id,
  ten_nguoi_ung_ho AS "donorName",
  email_nguoi_ung_ho AS "donorEmail",
  so_tien::float8 AS amount,
  loi_nhan AS message,
  thong_tin_don_hang AS "orderInfo",
  ma_giao_dich_tham_chieu AS "vnpTxnRef",
  ma_giao_dich_ngan_hang AS "vnpTransactionNo",
  ma_ngan_hang AS "vnpBankCode",
  loai_the AS "vnpCardType",
  thoi_gian_thanh_toan_vnp::text AS "vnpPayDate",
  ma_phan_hoi_vnp AS "vnpResponseCode",
  trang_thai AS status,
  dia_chi_ip AS "ipAddress",
  ma_nguoi_dung AS "userId",
  ngay_tao::text AS "createdAt",
  ngay_cap_nhat::text AS "updatedAt",
  thoi_gian_thanh_toan::text AS "paidAt"
`;

export const postgresDonationsRepository = {
  async rangeReport(from: string, to: string): Promise<DonationRangeReport> {
    const [summaryRows, dailyRows] = await Promise.all([
      query<{ amount: number; successful: number; pending: number; average: number }>(`
        SELECT
          COALESCE(SUM(so_tien) FILTER (WHERE trang_thai = 'success' AND (thoi_gian_thanh_toan AT TIME ZONE 'Asia/Ho_Chi_Minh')::date BETWEEN $1::date AND $2::date), 0)::float8 AS amount,
          COUNT(*) FILTER (WHERE trang_thai = 'success' AND (thoi_gian_thanh_toan AT TIME ZONE 'Asia/Ho_Chi_Minh')::date BETWEEN $1::date AND $2::date)::int AS successful,
          COUNT(*) FILTER (WHERE trang_thai = 'pending' AND (ngay_tao AT TIME ZONE 'Asia/Ho_Chi_Minh')::date BETWEEN $1::date AND $2::date)::int AS pending,
          COALESCE(AVG(so_tien) FILTER (WHERE trang_thai = 'success' AND (thoi_gian_thanh_toan AT TIME ZONE 'Asia/Ho_Chi_Minh')::date BETWEEN $1::date AND $2::date), 0)::float8 AS average
        FROM trovio.ung_ho`, [from, to]),
      query<{ day: string; amount: number; count: number }>(`
        SELECT (thoi_gian_thanh_toan AT TIME ZONE 'Asia/Ho_Chi_Minh')::date::text AS day,
               SUM(so_tien)::float8 AS amount, COUNT(*)::int AS count
        FROM trovio.ung_ho
        WHERE trang_thai = 'success' AND (thoi_gian_thanh_toan AT TIME ZONE 'Asia/Ho_Chi_Minh')::date BETWEEN $1::date AND $2::date
        GROUP BY day ORDER BY day`, [from, to]),
    ]);
    return { ...summaryRows[0], daily: dailyRows };
  },

  async confirmBankTransfer(txnRef: string, amount: number, transactionNo: string, bankCode: string, truncatedReference?: string): Promise<DonationRecord | null> {
    return withTransaction(async (client) => {
      await client.query("SELECT pg_advisory_xact_lock(hashtext($1))", [transactionNo]);
      const result = await client.query<DonationRecord>(`UPDATE trovio.ung_ho
        SET trang_thai = 'success', ma_giao_dich_ngan_hang = $3, ma_ngan_hang = $4,
            ma_phan_hoi_vnp = '00', thoi_gian_thanh_toan = now()
        WHERE ma_giao_dich_tham_chieu = $1 AND so_tien = $2 AND trang_thai = 'pending'
          AND NOT EXISTS (SELECT 1 FROM trovio.ung_ho WHERE ma_giao_dich_ngan_hang = $3)
          AND ($5::text IS NULL OR NOT EXISTS (
            SELECT 1 FROM trovio.ung_ho other_donation
            WHERE other_donation.ma_giao_dich_tham_chieu LIKE $5 || '%'
              AND other_donation.ma_giao_dich_tham_chieu <> $1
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
      `INSERT INTO trovio.ung_ho (
        ten_nguoi_ung_ho, email_nguoi_ung_ho, so_tien, loi_nhan, thong_tin_don_hang, ma_giao_dich_tham_chieu, dia_chi_ip, ma_nguoi_dung, trang_thai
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
      ],
    );
    return rows[0];
  },

  async getByTxnRef(vnpTxnRef: string): Promise<DonationRecord | null> {
    const rows = await query<DonationRecord>(
      `SELECT ${cols} FROM trovio.ung_ho WHERE ma_giao_dich_tham_chieu = $1 LIMIT 1`,
      [vnpTxnRef],
    );
    return rows[0] ?? null;
  },

  async listByUser(userId: string, limit = 50): Promise<DonationRecord[]> {
    return query<DonationRecord>(
      `SELECT ${cols} FROM trovio.ung_ho WHERE ma_nguoi_dung = $1 ORDER BY ngay_tao DESC LIMIT $2`,
      [userId, Math.max(1, Math.min(Math.floor(limit), 100))],
    );
  },

  async getById(id: string): Promise<DonationRecord | null> {
    const rows = await query<DonationRecord>(
      `SELECT ${cols} FROM trovio.ung_ho WHERE ma = $1 LIMIT 1`,
      [id],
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
    },
  ): Promise<DonationRecord | null> {
    const rows = await query<DonationRecord>(
      `UPDATE trovio.ung_ho
       SET trang_thai = $1,
           ma_giao_dich_ngan_hang = COALESCE($2, ma_giao_dich_ngan_hang),
           ma_ngan_hang = COALESCE($3, ma_ngan_hang),
           loai_the = COALESCE($4, loai_the),
           thoi_gian_thanh_toan_vnp = CASE WHEN $5 IS NOT NULL THEN TO_TIMESTAMP($5, 'YYYYMMDDHH24MISS') ELSE thoi_gian_thanh_toan_vnp END,
           ma_phan_hoi_vnp = COALESCE($6, ma_phan_hoi_vnp),
           thoi_gian_thanh_toan = CASE WHEN $1 = 'success' THEN COALESCE(thoi_gian_thanh_toan, now()) ELSE thoi_gian_thanh_toan END
       WHERE ma_giao_dich_tham_chieu = $7 AND trang_thai = 'pending'
       RETURNING ${cols}`,
      [
        result.status,
        result.transactionNo ?? null,
        result.bankCode ?? null,
        result.cardType ?? null,
        result.payDate ?? null,
        result.responseCode ?? null,
        vnpTxnRef,
      ],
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
        COALESCE(SUM(CASE WHEN trang_thai = 'success' THEN so_tien ELSE 0 END), 0)::float8 AS "totalRevenue",
        COALESCE(SUM(CASE WHEN trang_thai = 'success' AND DATE_TRUNC('month', ngay_tao) = DATE_TRUNC('month', now()) THEN so_tien ELSE 0 END), 0)::float8 AS "thisMonthRevenue",
        COALESCE(SUM(CASE WHEN trang_thai = 'success' AND DATE_TRUNC('day', ngay_tao) = DATE_TRUNC('day', now()) THEN so_tien ELSE 0 END), 0)::float8 AS "todayRevenue",
        COUNT(*)::int AS "totalCount",
        COUNT(CASE WHEN trang_thai = 'success' THEN 1 END)::int AS "successCount",
        COUNT(CASE WHEN trang_thai = 'pending' THEN 1 END)::int AS "pendingCount",
        COUNT(CASE WHEN trang_thai IN ('failed', 'cancelled') THEN 1 END)::int AS "failedCount",
        COALESCE(AVG(CASE WHEN trang_thai = 'success' THEN so_tien END), 0)::float8 AS "avgAmount",
        COALESCE(MAX(CASE WHEN trang_thai = 'success' THEN so_tien END), 0)::float8 AS "maxAmount"
      FROM trovio.ung_ho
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
      conditions.push(`trang_thai = $${queryParams.length}`);
    }

    if (params?.search && params.search.trim()) {
      queryParams.push(`%${params.search.trim().toLowerCase()}%`);
      const idx = queryParams.length;
      conditions.push(`(
        LOWER(ten_nguoi_ung_ho) LIKE $${idx} OR
        LOWER(COALESCE(email_nguoi_ung_ho, '')) LIKE $${idx} OR
        LOWER(ma_giao_dich_tham_chieu) LIKE $${idx} OR
        LOWER(COALESCE(ma_giao_dich_ngan_hang, '')) LIKE $${idx}
      )`);
    }

    const whereClause = conditions.join(" AND ");

    const [countRow] = await query<{ total: number }>(
      `SELECT COUNT(*)::int AS total FROM trovio.ung_ho WHERE ${whereClause}`,
      queryParams,
    );

    queryParams.push(limit, offset);
    const items = await query<DonationRecord>(
      `SELECT ${cols}
       FROM trovio.ung_ho
       WHERE ${whereClause}
       ORDER BY ngay_tao DESC
       LIMIT $${queryParams.length - 1} OFFSET $${queryParams.length}`,
      queryParams,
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
        COALESCE(SUM(so_tien), 0)::float8 AS "totalAmount",
        COUNT(*)::int AS "donorCount",
        COALESCE(SUM(CASE WHEN DATE_TRUNC('month', COALESCE(thoi_gian_thanh_toan, ngay_tao)) = DATE_TRUNC('month', now()) THEN so_tien ELSE 0 END), 0)::float8 AS "thisMonthAmount",
        MAX(thoi_gian_thanh_toan)::text AS "latestPaidAt"
      FROM trovio.ung_ho
      WHERE trang_thai = 'success'
    `);
    return row ?? { totalAmount: 0, donorCount: 0, thisMonthAmount: 0, latestPaidAt: null };
  },

  async getRecentSuccess(
    limit = 8,
  ): Promise<Array<Pick<DonationRecord, "id" | "donorName" | "amount" | "message" | "paidAt">>> {
    return query<Pick<DonationRecord, "id" | "donorName" | "amount" | "message" | "paidAt">>(
      `SELECT ma AS id, ten_nguoi_ung_ho AS "donorName", so_tien::float8 AS amount, loi_nhan AS message, thoi_gian_thanh_toan::text AS "paidAt"
       FROM trovio.ung_ho
       WHERE trang_thai = 'success'
       ORDER BY thoi_gian_thanh_toan DESC NULLS LAST, ngay_tao DESC
       LIMIT $1`,
      [Number.isFinite(limit) ? Math.max(1, Math.min(Math.floor(limit), 500)) : 8],
    );
  },

  /** Dọn toàn bộ đơn pending quá hạn (mặc định 60 phút): chuyển thông tin dự phòng sang ung_ho_het_han rồi XÓA khỏi trovio.ung_ho. */
  async expirePendingOlderThan(minutes = 60): Promise<{ deletedCount: number; refs: string[] }> {
    const safeMinutes = Math.max(1, Math.floor(minutes));
    return withTransaction(async (client) => {
      await ensureExpiredDonationsTable(client);
      const stale = await client.query<{ id: string; vnpTxnRef: string }>(
        `SELECT ma AS id, ma_giao_dich_tham_chieu AS "vnpTxnRef"
         FROM trovio.ung_ho
         WHERE trang_thai = 'pending'
           AND ngay_tao <= now() - ($1::int * interval '1 minute')
         FOR UPDATE SKIP LOCKED`,
        [safeMinutes],
      );
      if (stale.rows.length === 0) return { deletedCount: 0, refs: [] };
      const ids = stale.rows.map((r) => r.id);
      await client.query(
        `INSERT INTO trovio.ung_ho_het_han (
           ma, ten_nguoi_ung_ho, email_nguoi_ung_ho, so_tien, loi_nhan, thong_tin_don_hang, ma_giao_dich_tham_chieu, dia_chi_ip, ma_nguoi_dung, ngay_tao
         )
         SELECT ma, ten_nguoi_ung_ho, email_nguoi_ung_ho, so_tien, loi_nhan, thong_tin_don_hang, ma_giao_dich_tham_chieu, dia_chi_ip, ma_nguoi_dung, ngay_tao
         FROM trovio.ung_ho
         WHERE ma = ANY($1::uuid[]) AND trang_thai = 'pending'
         ON CONFLICT (ma_giao_dich_tham_chieu) DO NOTHING`,
        [ids],
      );
      const del = await client.query<{ vnpTxnRef: string }>(
        `DELETE FROM trovio.ung_ho
         WHERE ma = ANY($1::uuid[]) AND trang_thai = 'pending'
         RETURNING ma_giao_dich_tham_chieu AS "vnpTxnRef"`,
        [ids],
      );
      return {
        deletedCount: del.rows.length,
        refs: del.rows.map((r) => r.vnpTxnRef),
      };
    });
  },

  /** Chuyển 1 đơn pending cụ thể quá hạn sang ung_ho_het_han rồi XÓA khỏi trovio.ung_ho. */
  async expireSingleIfStale(vnpTxnRef: string, minutes = 60): Promise<ExpiredDonationRecord | null> {
    const safeMinutes = Math.max(1, Math.floor(minutes));
    return withTransaction(async (client) => {
      await ensureExpiredDonationsTable(client);
      const row = await client.query<DonationRecord>(
        `SELECT ${cols}
         FROM trovio.ung_ho
         WHERE ma_giao_dich_tham_chieu = $1
           AND trang_thai = 'pending'
           AND ngay_tao <= now() - ($2::int * interval '1 minute')
         FOR UPDATE`,
        [vnpTxnRef, safeMinutes],
      );
      const pending = row.rows[0];
      if (!pending) return null;

      await client.query(
        `INSERT INTO trovio.ung_ho_het_han (
           ma, ten_nguoi_ung_ho, email_nguoi_ung_ho, so_tien, loi_nhan, thong_tin_don_hang, ma_giao_dich_tham_chieu, dia_chi_ip, ma_nguoi_dung, ngay_tao
         ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10::timestamptz)
         ON CONFLICT (ma_giao_dich_tham_chieu) DO NOTHING`,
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

      await client.query(`DELETE FROM trovio.ung_ho WHERE ma = $1 AND trang_thai = 'pending'`, [pending.id]);

      const exp = await client.query<ExpiredDonationRecord>(
        `SELECT ${expiredCols} FROM trovio.ung_ho_het_han WHERE ma_giao_dich_tham_chieu = $1 LIMIT 1`,
        [vnpTxnRef],
      );
      return exp.rows[0] ?? null;
    });
  },

  async getExpiredByTxnRef(vnpTxnRef: string): Promise<ExpiredDonationRecord | null> {
    await ensureExpiredDonationsTable();
    const rows = await query<ExpiredDonationRecord>(
      `SELECT ${expiredCols} FROM trovio.ung_ho_het_han WHERE ma_giao_dich_tham_chieu = $1 LIMIT 1`,
      [vnpTxnRef],
    );
    return rows[0] ?? null;
  },

  /** Khôi phục một đơn đã hết hạn (>60p) về trovio.ung_ho với trang_thai = 'success' khi nhận được chuyển khoản muộn. */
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
        `SELECT ${cols} FROM trovio.ung_ho WHERE ma_giao_dich_tham_chieu = $1 LIMIT 1`,
        [txnRef],
      );
      if (existingSuccess.rows[0]) {
        return existingSuccess.rows[0].status === "success" ? existingSuccess.rows[0] : null;
      }

      const expRow = await client.query<ExpiredDonationRecord>(
        `SELECT ${expiredCols} FROM trovio.ung_ho_het_han WHERE ma_giao_dich_tham_chieu = $1 AND so_tien = $2 FOR UPDATE`,
        [txnRef, amount],
      );
      const expired = expRow.rows[0];
      if (!expired) return null;

      const dupTxn = await client.query(
        `SELECT 1 FROM trovio.ung_ho WHERE ma_giao_dich_ngan_hang = $1 LIMIT 1`,
        [transactionNo],
      );
      if (dupTxn.rows.length > 0) return null;

      if (truncatedReference) {
        const dupPrefix = await client.query(
          `SELECT 1 FROM trovio.ung_ho WHERE ma_giao_dich_tham_chieu LIKE $1 || '%' AND ma_giao_dich_tham_chieu <> $2 LIMIT 1`,
          [truncatedReference, txnRef],
        );
        if (dupPrefix.rows.length > 0) return null;
      }

      const inserted = await client.query<DonationRecord>(
        `INSERT INTO trovio.ung_ho (
           ma, ten_nguoi_ung_ho, email_nguoi_ung_ho, so_tien, loi_nhan, thong_tin_don_hang, ma_giao_dich_tham_chieu,
           ma_giao_dich_ngan_hang, ma_ngan_hang, ma_phan_hoi_vnp, trang_thai, dia_chi_ip, ma_nguoi_dung, ngay_tao, thoi_gian_thanh_toan
         ) VALUES (
           $1, $2, $3, $4, $5, $6, $7,
           $8, $9, '00', 'success', $10, $11, $12::timestamptz, now()
         )
         ON CONFLICT (ma_giao_dich_tham_chieu) DO UPDATE
           SET trang_thai = 'success',
               ma_giao_dich_ngan_hang = EXCLUDED.ma_giao_dich_ngan_hang,
               ma_ngan_hang = EXCLUDED.ma_ngan_hang,
               ma_phan_hoi_vnp = '00',
               thoi_gian_thanh_toan = COALESCE(trovio.ung_ho.thoi_gian_thanh_toan, now())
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

      await client.query(`DELETE FROM trovio.ung_ho_het_han WHERE ma_giao_dich_tham_chieu = $1`, [txnRef]);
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
        `SELECT ${expiredCols} FROM trovio.ung_ho_het_han WHERE ma_giao_dich_tham_chieu = $1 FOR UPDATE`,
        [vnpTxnRef],
      );
      const expired = expRow.rows[0];
      if (!expired) return null;

      const inserted = await client.query<DonationRecord>(
        `INSERT INTO trovio.ung_ho (
           ma, ten_nguoi_ung_ho, email_nguoi_ung_ho, so_tien, loi_nhan, thong_tin_don_hang, ma_giao_dich_tham_chieu,
           ma_giao_dich_ngan_hang, ma_ngan_hang, loai_the, thoi_gian_thanh_toan_vnp, ma_phan_hoi_vnp,
           trang_thai, dia_chi_ip, ma_nguoi_dung, ngay_tao, thoi_gian_thanh_toan
         ) VALUES (
           $1, $2, $3, $4, $5, $6, $7,
           $8, $9, $10, CASE WHEN $11 IS NOT NULL THEN TO_TIMESTAMP($11, 'YYYYMMDDHH24MISS') ELSE NULL END, $12,
           'success', $13, $14, $15::timestamptz, now()
         )
         ON CONFLICT (ma_giao_dich_tham_chieu) DO UPDATE
           SET trang_thai = 'success',
               ma_giao_dich_ngan_hang = COALESCE(EXCLUDED.ma_giao_dich_ngan_hang, trovio.ung_ho.ma_giao_dich_ngan_hang),
               ma_ngan_hang = COALESCE(EXCLUDED.ma_ngan_hang, trovio.ung_ho.ma_ngan_hang),
               loai_the = COALESCE(EXCLUDED.loai_the, trovio.ung_ho.loai_the),
               thoi_gian_thanh_toan_vnp = COALESCE(EXCLUDED.thoi_gian_thanh_toan_vnp, trovio.ung_ho.thoi_gian_thanh_toan_vnp),
               ma_phan_hoi_vnp = COALESCE(EXCLUDED.ma_phan_hoi_vnp, trovio.ung_ho.ma_phan_hoi_vnp),
               thoi_gian_thanh_toan = COALESCE(trovio.ung_ho.thoi_gian_thanh_toan, now())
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

      await client.query(`DELETE FROM trovio.ung_ho_het_han WHERE ma_giao_dich_tham_chieu = $1`, [vnpTxnRef]);
      return inserted.rows[0] ?? null;
    });
  },
};
