/**
 * DATA ACCESS LAYER — PostgreSQL Repository cho Big Five OCEAN (IPIP-BFM-50)
 *
 * Tái sử dụng chung bảng `trovio.ket_qua_trac_nghiem` với Holland (`loai_trac_nghiem = 'bigfive'`).
 * Chỉ lưu 5 điểm gốc IPIP (E, A, C, ES, O — thang 10..50) trong `diem_goc_json`;
 * điểm N (60 − ES) và điểm chuẩn hóa 0–100 được tính lại động khi hiển thị.
 * Kiểm soát quyền sở hữu nghiêm ngặt trên mọi thao tác đọc và xóa.
 */
import { query } from "@database/client";
import type { BigFiveRawScores, BigFiveResultRecord, BigFiveResultStatus } from "@/domain/bigfive";
import type { BigFiveResultRepository } from "./types";

interface BigFiveRow {
  ma: string;
  ma_nguoi_dung: string | null;
  ma_chu_the: string;
  diem_goc_json: BigFiveRawScores;
  so_cau_tra_loi: number;
  trang_thai: BigFiveResultStatus;
  ly_do_trang_thai: string | null;
  cau_tra_loi: Record<string, number> | null;
  phien_ban_cau_hoi: string;
  phien_ban_thuat_toan: string;
  ngay_hoan_thanh: Date | string;
}

function mapBigFiveRow(row: BigFiveRow): BigFiveResultRecord {
  const raw = row.diem_goc_json;
  return {
    id: row.ma,
    userId: row.ma_nguoi_dung,
    subject: row.ma_chu_the,
    rawScores: {
      E: Number(raw.E),
      A: Number(raw.A),
      C: Number(raw.C),
      ES: Number(raw.ES),
      O: Number(raw.O),
    },
    answered: Number(row.so_cau_tra_loi),
    status: row.trang_thai === "REVIEW_RECOMMENDED" ? "REVIEW_RECOMMENDED" : "VALID",
    validityNote: row.ly_do_trang_thai ?? null,
    answers: row.cau_tra_loi ?? null,
    assessmentVersion: row.phien_ban_cau_hoi,
    scoringModelVersion: row.phien_ban_thuat_toan,
    completedAt:
      row.ngay_hoan_thanh instanceof Date
        ? row.ngay_hoan_thanh.toISOString()
        : new Date(row.ngay_hoan_thanh).toISOString(),
  };
}

export const postgresBigFiveResultRepository: BigFiveResultRepository = {
  async create(record: BigFiveResultRecord): Promise<BigFiveResultRecord> {
    const rows = await query<BigFiveRow>(
      `INSERT INTO trovio.ket_qua_trac_nghiem (
         ma, ma_nguoi_dung, ma_chu_the, loai_trac_nghiem,
         diem_goc_json, diem_toi_da, so_cau_tra_loi,
         trang_thai, ly_do_trang_thai, cau_tra_loi,
         phien_ban_cau_hoi, phien_ban_thuat_toan, ngay_hoan_thanh
       )
       VALUES (
         $1, $2, $3, 'bigfive',
         $4::jsonb, 50, $5,
         $6, $7, $8::jsonb,
         $9, $10, $11::timestamptz
       )
       RETURNING ma, ma_nguoi_dung, ma_chu_the, diem_goc_json, so_cau_tra_loi,
                 trang_thai, ly_do_trang_thai, cau_tra_loi,
                 phien_ban_cau_hoi, phien_ban_thuat_toan, ngay_hoan_thanh`,
      [
        record.id,
        record.userId,
        record.subject,
        JSON.stringify(record.rawScores),
        record.answered,
        record.status,
        record.validityNote,
        record.answers ? JSON.stringify(record.answers) : null,
        record.assessmentVersion,
        record.scoringModelVersion,
        record.completedAt,
      ],
    );
    return mapBigFiveRow(rows[0]);
  },

  async listByOwner(owner: { userId?: string | null; subject: string }, limit = 30): Promise<BigFiveResultRecord[]> {
    const safeLimit = Math.max(1, Math.min(100, Math.trunc(limit)));
    if (owner.userId) {
      const rows = await query<BigFiveRow>(
        `SELECT ma, ma_nguoi_dung, ma_chu_the, diem_goc_json, so_cau_tra_loi,
                trang_thai, ly_do_trang_thai, cau_tra_loi,
                phien_ban_cau_hoi, phien_ban_thuat_toan, ngay_hoan_thanh
         FROM trovio.ket_qua_trac_nghiem
         WHERE loai_trac_nghiem = 'bigfive' AND (ma_nguoi_dung = $1 OR ma_chu_the = $2)
         ORDER BY ngay_hoan_thanh DESC
         LIMIT $3`,
        [owner.userId, owner.subject, safeLimit],
      );
      return rows.map(mapBigFiveRow);
    }
    const rows = await query<BigFiveRow>(
      `SELECT ma, ma_nguoi_dung, ma_chu_the, diem_goc_json, so_cau_tra_loi,
              trang_thai, ly_do_trang_thai, cau_tra_loi,
              phien_ban_cau_hoi, phien_ban_thuat_toan, ngay_hoan_thanh
       FROM trovio.ket_qua_trac_nghiem
       WHERE loai_trac_nghiem = 'bigfive' AND ma_nguoi_dung IS NULL AND ma_chu_the = $1
       ORDER BY ngay_hoan_thanh DESC
       LIMIT $2`,
      [owner.subject, safeLimit],
    );
    return rows.map(mapBigFiveRow);
  },

  async findByIdForOwner(
    id: string,
    owner: { userId?: string | null; subject: string },
  ): Promise<BigFiveResultRecord | null> {
    if (owner.userId) {
      const rows = await query<BigFiveRow>(
        `SELECT ma, ma_nguoi_dung, ma_chu_the, diem_goc_json, so_cau_tra_loi,
                trang_thai, ly_do_trang_thai, cau_tra_loi,
                phien_ban_cau_hoi, phien_ban_thuat_toan, ngay_hoan_thanh
         FROM trovio.ket_qua_trac_nghiem
         WHERE ma = $1 AND loai_trac_nghiem = 'bigfive' AND (ma_nguoi_dung = $2 OR ma_chu_the = $3)`,
        [id, owner.userId, owner.subject],
      );
      return rows[0] ? mapBigFiveRow(rows[0]) : null;
    }
    const rows = await query<BigFiveRow>(
      `SELECT ma, ma_nguoi_dung, ma_chu_the, diem_goc_json, so_cau_tra_loi,
              trang_thai, ly_do_trang_thai, cau_tra_loi,
              phien_ban_cau_hoi, phien_ban_thuat_toan, ngay_hoan_thanh
       FROM trovio.ket_qua_trac_nghiem
       WHERE ma = $1 AND loai_trac_nghiem = 'bigfive' AND ma_nguoi_dung IS NULL AND ma_chu_the = $2`,
      [id, owner.subject],
    );
    return rows[0] ? mapBigFiveRow(rows[0]) : null;
  },

  async deleteForOwner(
    id: string,
    owner: { userId?: string | null; subject: string },
  ): Promise<boolean> {
    if (owner.userId) {
      const rows = await query<{ ma: string }>(
        `DELETE FROM trovio.ket_qua_trac_nghiem
         WHERE ma = $1 AND loai_trac_nghiem = 'bigfive' AND (ma_nguoi_dung = $2 OR ma_chu_the = $3)
         RETURNING ma`,
        [id, owner.userId, owner.subject],
      );
      return rows.length > 0;
    }
    const rows = await query<{ ma: string }>(
      `DELETE FROM trovio.ket_qua_trac_nghiem
       WHERE ma = $1 AND loai_trac_nghiem = 'bigfive' AND ma_nguoi_dung IS NULL AND ma_chu_the = $2
       RETURNING ma`,
      [id, owner.subject],
    );
    return rows.length > 0;
  },

  async claimGuestResults(guestSubject: string, userId: string): Promise<number> {
    if (!guestSubject || !userId) return 0;
    const rows = await query<{ ma: string }>(
      `UPDATE trovio.ket_qua_trac_nghiem
       SET ma_nguoi_dung = $1, ma_chu_the = $2
       WHERE loai_trac_nghiem = 'bigfive' AND ma_nguoi_dung IS NULL AND ma_chu_the = $3
       RETURNING ma`,
      [userId, `user:${userId}`, guestSubject],
    );
    return rows.length;
  },
};
