/**
 * DATA ACCESS LAYER — PostgreSQL Repositories cho hệ thống Holland Mini-IP + O*NET 31.0.
 *
 * - `postgresOnetOccupationRepository`: đọc 923 nghề O*NET 31.0 (chỉ Scale ID = OI), cache RAM 5 phút.
 * - `postgresMajorOccupationRepository`: đọc liên kết nhiều-nhiều ngành Việt Nam <-> nghề O*NET.
 * - `postgresAssessmentResultRepository`: lưu bất biến lịch sử làm bài (không ghi đè cũ), kiểm soát quyền sở hữu nghiêm ngặt.
 */
import { query } from "@database/client";
import type { RiasecType } from "@/domain/types";
import type {
  AssessmentInvalidReason,
  AssessmentProfileStatus,
  AssessmentResultRecord,
  MajorOccupationMappingRecord,
  MajorOccupationRelationType,
  MappingVerificationStatus,
  OnetOccupationRecord,
} from "@/domain/onet-riasec";
import type {
  AssessmentResultRepository,
  MajorOccupationRepository,
  OnetOccupationRepository,
} from "./types";

const REFERENCE_CACHE_TTL_MS = 5 * 60 * 1000;

let cachedOccupations: { loadedAt: number; items: OnetOccupationRecord[] } | null = null;
let cachedMappings: { loadedAt: number; items: MajorOccupationMappingRecord[] } | null = null;
let occupationsLoadPromise: Promise<OnetOccupationRecord[]> | null = null;
let mappingsLoadPromise: Promise<MajorOccupationMappingRecord[]> | null = null;

export function invalidateOnetRiasecCache(): void {
  cachedOccupations = null;
  cachedMappings = null;
  occupationsLoadPromise = null;
  mappingsLoadPromise = null;
}

interface OccupationRow {
  ma_onet_soc: string;
  ten_tieng_anh: string;
  ten_tieng_viet: string | null;
  mo_ta_tieng_anh: string;
  mo_ta_tieng_viet: string | null;
  cong_viec_thuong_lam: string[] | null;
  diem_r: string | number;
  diem_i: string | number;
  diem_a: string | number;
  diem_s: string | number;
  diem_e: string | number;
  diem_c: string | number;
  job_zone: number | null;
  high_point_codes: string[] | null;
  phien_ban_du_lieu: string;
  ngay_cap_nhat_goc: string | null;
}

interface MappingRow {
  ma_nganh_id: string;
  ma_onet_soc: string;
  loai_lien_ket: MajorOccupationRelationType;
  nguon_chung_minh: string;
  ma_cip_tham_khao: string[] | null;
  trang_thai_xac_minh: MappingVerificationStatus;
  phien_ban_mapping: string;
  ghi_chu: string | null;
}

interface AssessmentRow {
  ma: string;
  ma_nguoi_dung: string | null;
  ma_chu_the: string;
  diem_r: number;
  diem_i: number;
  diem_a: number;
  diem_s: number;
  diem_e: number;
  diem_c: number;
  diem_toi_da: number;
  so_cau_tra_loi: number;
  trang_thai: AssessmentProfileStatus;
  ly_do_trang_thai: AssessmentInvalidReason | null;
  cau_tra_loi: Record<string, number> | null;
  phien_ban_cau_hoi: string;
  phien_ban_thuat_toan: string;
  phien_ban_du_lieu_onet: string;
  phien_ban_mapping: string;
  tom_tat_ket_qua: AssessmentResultRecord["summarySnapshot"];
  ngay_hoan_thanh: Date | string;
}

const VALID_RIASEC = new Set<RiasecType>(["R", "I", "A", "S", "E", "C"]);

function mapOccupationRow(row: OccupationRow): OnetOccupationRecord {
  const highPoints = (row.high_point_codes ?? []).filter((c): c is RiasecType => VALID_RIASEC.has(c as RiasecType));
  const tasksVi = Array.isArray(row.cong_viec_thuong_lam)
    ? row.cong_viec_thuong_lam.filter((t): t is string => typeof t === "string" && t.trim().length > 0)
    : [];
  return {
    code: row.ma_onet_soc,
    titleEn: row.ten_tieng_anh,
    titleVi: row.ten_tieng_viet?.trim() || null,
    descriptionEn: row.mo_ta_tieng_anh ?? "",
    descriptionVi: row.mo_ta_tieng_viet?.trim() || null,
    tasksVi,
    scores: {
      R: Number(row.diem_r),
      I: Number(row.diem_i),
      A: Number(row.diem_a),
      S: Number(row.diem_s),
      E: Number(row.diem_e),
      C: Number(row.diem_c),
    },
    jobZone: row.job_zone === null ? null : Number(row.job_zone),
    highPointCodes: highPoints,
    dataVersion: row.phien_ban_du_lieu,
    sourceUpdatedAt: row.ngay_cap_nhat_goc,
  };
}

function mapMappingRow(row: MappingRow): MajorOccupationMappingRecord {
  return {
    majorId: row.ma_nganh_id,
    onetSocCode: row.ma_onet_soc,
    relationType: row.loai_lien_ket,
    evidence: row.nguon_chung_minh,
    cipRefs: Array.isArray(row.ma_cip_tham_khao) ? row.ma_cip_tham_khao : [],
    verificationStatus: row.trang_thai_xac_minh,
    mappingVersion: row.phien_ban_mapping,
    note: row.ghi_chu ?? "",
  };
}

function mapAssessmentRow(row: AssessmentRow): AssessmentResultRecord {
  return {
    id: row.ma,
    userId: row.ma_nguoi_dung,
    subject: row.ma_chu_the,
    scores: {
      R: Number(row.diem_r),
      I: Number(row.diem_i),
      A: Number(row.diem_a),
      S: Number(row.diem_s),
      E: Number(row.diem_e),
      C: Number(row.diem_c),
    },
    maxScore: Number(row.diem_toi_da),
    answered: Number(row.so_cau_tra_loi),
    status: row.trang_thai,
    invalidReason: row.ly_do_trang_thai,
    answers: row.cau_tra_loi ?? null,
    assessmentVersion: row.phien_ban_cau_hoi,
    scoringModelVersion: row.phien_ban_thuat_toan,
    onetDataVersion: row.phien_ban_du_lieu_onet,
    mappingVersion: row.phien_ban_mapping,
    summarySnapshot: row.tom_tat_ket_qua ?? null,
    completedAt: row.ngay_hoan_thanh instanceof Date
      ? row.ngay_hoan_thanh.toISOString()
      : new Date(row.ngay_hoan_thanh).toISOString(),
  };
}

export const postgresOnetOccupationRepository: OnetOccupationRepository = {
  async findAll(): Promise<OnetOccupationRecord[]> {
    if (cachedOccupations && Date.now() - cachedOccupations.loadedAt < REFERENCE_CACHE_TTL_MS) {
      return cachedOccupations.items;
    }
    occupationsLoadPromise ??= query<OccupationRow>(
      `SELECT ma_onet_soc, ten_tieng_anh, ten_tieng_viet, mo_ta_tieng_anh, mo_ta_tieng_viet, cong_viec_thuong_lam,
              diem_r, diem_i, diem_a, diem_s, diem_e, diem_c,
              job_zone, high_point_codes, phien_ban_du_lieu, ngay_cap_nhat_goc
       FROM trovio.nghe_nghiep_onet
       ORDER BY ma_onet_soc`,
    )
      .then((rows) => {
        const items = rows.map(mapOccupationRow);
        cachedOccupations = { loadedAt: Date.now(), items };
        return items;
      })
      .finally(() => {
        occupationsLoadPromise = null;
      });
    return occupationsLoadPromise;
  },
};

export const postgresMajorOccupationRepository: MajorOccupationRepository = {
  async findAll(): Promise<MajorOccupationMappingRecord[]> {
    if (cachedMappings && Date.now() - cachedMappings.loadedAt < REFERENCE_CACHE_TTL_MS) {
      return cachedMappings.items;
    }
    mappingsLoadPromise ??= query<MappingRow>(
      `SELECT ma_nganh_id, ma_onet_soc, loai_lien_ket, nguon_chung_minh,
              ma_cip_tham_khao, trang_thai_xac_minh, phien_ban_mapping, ghi_chu
       FROM trovio.lien_ket_nganh_nghe
       ORDER BY ma_nganh_id, ma_onet_soc`,
    )
      .then((rows) => {
        const items = rows.map(mapMappingRow);
        cachedMappings = { loadedAt: Date.now(), items };
        return items;
      })
      .finally(() => {
        mappingsLoadPromise = null;
      });
    return mappingsLoadPromise;
  },

  async findVerified(): Promise<MajorOccupationMappingRecord[]> {
    const all = await this.findAll();
    return all.filter((item) => item.verificationStatus === "verified");
  },
};

export const postgresAssessmentResultRepository: AssessmentResultRepository = {
  async create(record: AssessmentResultRecord): Promise<AssessmentResultRecord> {
    const rows = await query<AssessmentRow>(
      `INSERT INTO trovio.ket_qua_trac_nghiem (
         ma, ma_nguoi_dung, ma_chu_the, loai_trac_nghiem,
         diem_r, diem_i, diem_a, diem_s, diem_e, diem_c,
         diem_toi_da, so_cau_tra_loi, trang_thai, ly_do_trang_thai,
         cau_tra_loi, phien_ban_cau_hoi, phien_ban_thuat_toan,
         phien_ban_du_lieu_onet, phien_ban_mapping, tom_tat_ket_qua, ngay_hoan_thanh
       )
       VALUES (
         $1, $2, $3, 'riasec',
         $4, $5, $6, $7, $8, $9,
         $10, $11, $12, $13,
         $14::jsonb, $15, $16,
         $17, $18, $19::jsonb, $20::timestamptz
       )
       RETURNING *`,
      [
        record.id,
        record.userId,
        record.subject,
        record.scores.R,
        record.scores.I,
        record.scores.A,
        record.scores.S,
        record.scores.E,
        record.scores.C,
        record.maxScore,
        record.answered,
        record.status,
        record.invalidReason,
        record.answers ? JSON.stringify(record.answers) : null,
        record.assessmentVersion,
        record.scoringModelVersion,
        record.onetDataVersion,
        record.mappingVersion,
        record.summarySnapshot ? JSON.stringify(record.summarySnapshot) : null,
        record.completedAt,
      ],
    );
    return mapAssessmentRow(rows[0]);
  },

  async listByOwner(owner: { userId?: string | null; subject: string }, limit = 30): Promise<AssessmentResultRecord[]> {
    const safeLimit = Math.max(1, Math.min(100, Math.trunc(limit)));
    if (owner.userId) {
      const rows = await query<AssessmentRow>(
        `SELECT * FROM trovio.ket_qua_trac_nghiem
         WHERE loai_trac_nghiem = 'riasec' AND (ma_nguoi_dung = $1 OR ma_chu_the = $2)
         ORDER BY ngay_hoan_thanh DESC
         LIMIT $3`,
        [owner.userId, owner.subject, safeLimit],
      );
      return rows.map(mapAssessmentRow);
    }
    const rows = await query<AssessmentRow>(
      `SELECT * FROM trovio.ket_qua_trac_nghiem
       WHERE loai_trac_nghiem = 'riasec' AND ma_nguoi_dung IS NULL AND ma_chu_the = $1
       ORDER BY ngay_hoan_thanh DESC
       LIMIT $2`,
      [owner.subject, safeLimit],
    );
    return rows.map(mapAssessmentRow);
  },

  async findByIdForOwner(
    id: string,
    owner: { userId?: string | null; subject: string },
  ): Promise<AssessmentResultRecord | null> {
    if (owner.userId) {
      const rows = await query<AssessmentRow>(
        `SELECT * FROM trovio.ket_qua_trac_nghiem
         WHERE ma = $1 AND loai_trac_nghiem = 'riasec' AND (ma_nguoi_dung = $2 OR ma_chu_the = $3)`,
        [id, owner.userId, owner.subject],
      );
      return rows[0] ? mapAssessmentRow(rows[0]) : null;
    }
    const rows = await query<AssessmentRow>(
      `SELECT * FROM trovio.ket_qua_trac_nghiem
       WHERE ma = $1 AND loai_trac_nghiem = 'riasec' AND ma_nguoi_dung IS NULL AND ma_chu_the = $2`,
      [id, owner.subject],
    );
    return rows[0] ? mapAssessmentRow(rows[0]) : null;
  },

  async deleteForOwner(
    id: string,
    owner: { userId?: string | null; subject: string },
  ): Promise<boolean> {
    if (owner.userId) {
      const rows = await query<{ ma: string }>(
        `DELETE FROM trovio.ket_qua_trac_nghiem
         WHERE ma = $1 AND loai_trac_nghiem = 'riasec' AND (ma_nguoi_dung = $2 OR ma_chu_the = $3)
         RETURNING ma`,
        [id, owner.userId, owner.subject],
      );
      return rows.length > 0;
    }
    const rows = await query<{ ma: string }>(
      `DELETE FROM trovio.ket_qua_trac_nghiem
       WHERE ma = $1 AND loai_trac_nghiem = 'riasec' AND ma_nguoi_dung IS NULL AND ma_chu_the = $2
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
       WHERE loai_trac_nghiem = 'riasec' AND ma_nguoi_dung IS NULL AND ma_chu_the = $3
       RETURNING ma`,
      [userId, `user:${userId}`, guestSubject],
    );
    return rows.length;
  },
};
