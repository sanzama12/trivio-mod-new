/**
 * Các bảng bổ sung 100% tiếng Việt: sở thích, liên kết ngành, thông tin nghề nghiệp,
 * dữ liệu tuyển sinh theo năm, nguồn thông tin cho AI và lượt quan tâm ẩn danh.
 */
import { query, withTransaction } from "@database/client";
import { USAGE_KINDS, type AdmissionStatus, type AiSource, type Interest, type MajorCareerInfo, type ProgramYearData, type SubjectMajorLink, type UsageKind } from "@/domain/types";

const toNumber = (value: unknown): number | null => (value == null ? null : Number(value));

/* ───────────── Thông tin nghề nghiệp của ngành ───────────── */
export const postgresMajorCareerRepository = {
  async getMany(majorIds?: string[]): Promise<MajorCareerInfo[]> {
    const rows = await query<{ majorId: string; knowledge: string; careerOrientation: string; careers: string[] }>(
      `SELECT ma_nganh_id AS "majorId", kien_thuc_dao_tao AS knowledge,
              dinh_huong_nghe_nghiep AS "careerOrientation", vi_tri_viec_lam AS careers
       FROM trovio.thong_tin_nghe_nghiep_nganh ${majorIds ? "WHERE ma_nganh_id = ANY($1::text[])" : ""}`,
      majorIds ? [majorIds] : [],
    );
    return rows;
  },
  async get(majorId: string): Promise<MajorCareerInfo | null> {
    return (await this.getMany([majorId]))[0] ?? null;
  },
  async upsert(info: MajorCareerInfo): Promise<void> {
    await query(
      `INSERT INTO trovio.thong_tin_nghe_nghiep_nganh (ma_nganh_id, kien_thuc_dao_tao, dinh_huong_nghe_nghiep, vi_tri_viec_lam)
       VALUES ($1, $2, $3, $4::text[])
       ON CONFLICT (ma_nganh_id) DO UPDATE SET kien_thuc_dao_tao = EXCLUDED.kien_thuc_dao_tao,
         dinh_huong_nghe_nghiep = EXCLUDED.dinh_huong_nghe_nghiep, vi_tri_viec_lam = EXCLUDED.vi_tri_viec_lam`,
      [info.majorId, info.knowledge, info.careerOrientation, info.careers],
    );
  },
};

/* ───────────── Sở thích và liên kết ngành ───────────── */
export const postgresInterestRepository = {
  async list(includeHidden = true): Promise<Interest[]> {
    const rows = await query<Omit<Interest, "majorIds"> & { majorIds: string[] | null }>(
      `SELECT i.ma AS id, i.ten AS name, i.loai AS kind, i.mo_ta AS description, i.da_an AS hidden, i.vi_tri AS position,
              COALESCE(array_agg(im.ma_nganh_id ORDER BY im.ma_nganh_id) FILTER (WHERE im.ma_nganh_id IS NOT NULL), '{}') AS "majorIds"
       FROM trovio.so_thich i LEFT JOIN trovio.so_thich_nganh im ON im.ma_so_thich = i.ma
       ${includeHidden ? "" : "WHERE NOT i.da_an"}
       GROUP BY i.ma ORDER BY i.loai, i.vi_tri, i.ten`,
    );
    return rows.map((row) => ({ ...row, majorIds: row.majorIds ?? [] }));
  },
  async upsert(input: Omit<Interest, "majorIds">, majorIds: string[]): Promise<void> {
    await withTransaction(async () => {
      await query(
        `INSERT INTO trovio.so_thich (ma, ten, loai, mo_ta, da_an, vi_tri)
         VALUES ($1, $2, $3, $4, $5, $6)
         ON CONFLICT (ma) DO UPDATE SET ten = EXCLUDED.ten, loai = EXCLUDED.loai,
           mo_ta = EXCLUDED.mo_ta, da_an = EXCLUDED.da_an, vi_tri = EXCLUDED.vi_tri`,
        [input.id, input.name, input.kind, input.description, input.hidden, input.position],
      );
      await query("DELETE FROM trovio.so_thich_nganh WHERE ma_so_thich = $1", [input.id]);
      if (majorIds.length) {
        await query(
          `INSERT INTO trovio.so_thich_nganh (ma_so_thich, ma_nganh_id)
           SELECT $1, m.ma FROM trovio.nganh_dao_tao m WHERE m.ma = ANY($2::text[]) ON CONFLICT DO NOTHING`,
          [input.id, majorIds],
        );
      }
    });
  },
  async remove(id: string): Promise<boolean> {
    const rows = await query("DELETE FROM trovio.so_thich WHERE ma = $1 RETURNING ma", [id]);
    return rows.length > 0;
  },
  async listSubjectLinks(): Promise<SubjectMajorLink[]> {
    return query<SubjectMajorLink>(
      `SELECT ma_mon_hoc AS "subjectId", array_agg(ma_nganh_id ORDER BY ma_nganh_id) AS "majorIds"
       FROM trovio.mon_hoc_nganh GROUP BY ma_mon_hoc ORDER BY ma_mon_hoc`,
    );
  },
  async setSubjectLinks(subjectId: string, majorIds: string[]): Promise<void> {
    await withTransaction(async () => {
      await query("DELETE FROM trovio.mon_hoc_nganh WHERE ma_mon_hoc = $1", [subjectId]);
      if (majorIds.length) {
        await query(
          `INSERT INTO trovio.mon_hoc_nganh (ma_mon_hoc, ma_nganh_id)
           SELECT $1, m.ma FROM trovio.nganh_dao_tao m WHERE m.ma = ANY($2::text[]) ON CONFLICT DO NOTHING`,
          [subjectId, majorIds],
        );
      }
    });
  },
};

/* ───────────── Dữ liệu tuyển sinh theo năm ───────────── */
type YearRow = { programId: string; year: number; tuitionMin: string | null; tuitionMax: string | null; quota: number | null; status: AdmissionStatus; note: string };
const yearCols = `ma_chuong_trinh AS "programId", nam::int AS year, hoc_phi_toi_thieu::text AS "tuitionMin", hoc_phi_toi_da::text AS "tuitionMax", chi_tieu AS quota, trang_thai_tuyen_sinh AS status, ghi_chu AS note`;
const mapYear = (row: YearRow): ProgramYearData => ({ ...row, tuitionMin: toNumber(row.tuitionMin), tuitionMax: toNumber(row.tuitionMax) });

export const postgresProgramYearRepository = {
  async listByProgram(programId: string): Promise<ProgramYearData[]> {
    const rows = await query<YearRow>(`SELECT ${yearCols} FROM trovio.du_lieu_tuyen_sinh_theo_nam WHERE ma_chuong_trinh = $1 ORDER BY nam DESC`, [programId]);
    return rows.map(mapYear);
  },
  async listByPrograms(programIds: string[]): Promise<ProgramYearData[]> {
    if (!programIds.length) return [];
    const rows = await query<YearRow>(`SELECT ${yearCols} FROM trovio.du_lieu_tuyen_sinh_theo_nam WHERE ma_chuong_trinh = ANY($1::text[]) ORDER BY ma_chuong_trinh, nam DESC`, [programIds]);
    return rows.map(mapYear);
  },
  async upsertMany(rows: ProgramYearData[], actorId: string): Promise<void> {
    if (!rows.length) return;
    // Khử trùng theo khóa chính (ma_chuong_trinh, nam) trước khi bulk upsert để Postgres không báo lỗi ON CONFLICT DO UPDATE affect row twice
    const deduped = new Map<string, ProgramYearData>();
    for (const r of rows) {
      deduped.set(`${r.programId}::${r.year}`, r);
    }
    const payload = JSON.stringify([...deduped.values()]);
    await withTransaction(async () => {
      await query(
        `INSERT INTO trovio.du_lieu_tuyen_sinh_theo_nam (
           ma_chuong_trinh, nam, hoc_phi_toi_thieu, hoc_phi_toi_da, chi_tieu, trang_thai_tuyen_sinh, ghi_chu, nguoi_cap_nhat
         )
         SELECT
           item->>'programId',
           (item->>'year')::smallint,
           (item->>'tuitionMin')::numeric,
           (item->>'tuitionMax')::numeric,
           (item->>'quota')::integer,
           COALESCE(NULLIF(item->>'status', ''), 'chua-cong-bo'),
           COALESCE(item->>'note', ''),
           (SELECT ma FROM trovio.nguoi_dung WHERE ma = $2)
         FROM jsonb_array_elements($1::jsonb) AS t(item)
         ON CONFLICT (ma_chuong_trinh, nam) DO UPDATE SET
           hoc_phi_toi_thieu = EXCLUDED.hoc_phi_toi_thieu,
           hoc_phi_toi_da = EXCLUDED.hoc_phi_toi_da,
           chi_tieu = EXCLUDED.chi_tieu,
           trang_thai_tuyen_sinh = EXCLUDED.trang_thai_tuyen_sinh,
           ghi_chu = EXCLUDED.ghi_chu,
           nguoi_cap_nhat = EXCLUDED.nguoi_cap_nhat`,
        [payload, actorId],
      );
    });
  },
};

/* ───────────── Nguồn thông tin cho trợ lý AI ───────────── */
type AiRow = Omit<AiSource, "updatedAt"> & { updatedAt: string };
const aiCols = `ma::text AS id, tieu_de AS title, loai AS kind, tu_khoa AS keywords, noi_dung AS content, duong_dan AS url, kich_hoat AS enabled, luot_truy_cap AS hits, ngay_cap_nhat::text AS "updatedAt"`;

export const postgresAiSourceRepository = {
  async list(onlyEnabled = false): Promise<AiSource[]> {
    return query<AiRow>(`SELECT ${aiCols} FROM trovio.nguon_du_lieu_ai ${onlyEnabled ? "WHERE kich_hoat" : ""} ORDER BY kich_hoat DESC, ngay_cap_nhat DESC`);
  },
  async upsert(input: { id?: string; title: string; kind: AiSource["kind"]; keywords: string; content: string; url: string | null; enabled: boolean }, actorId: string): Promise<AiSource> {
    const rows = input.id
      ? await query<AiRow>(
          `UPDATE trovio.nguon_du_lieu_ai SET tieu_de=$2, loai=$3, tu_khoa=$4, noi_dung=$5, duong_dan=$6, kich_hoat=$7
           WHERE ma=$1 RETURNING ${aiCols}`,
          [input.id, input.title, input.kind, input.keywords, input.content, input.url, input.enabled],
        )
      : await query<AiRow>(
          `INSERT INTO trovio.nguon_du_lieu_ai (tieu_de, loai, tu_khoa, noi_dung, duong_dan, kich_hoat, nguoi_tao)
           VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING ${aiCols}`,
          [input.title, input.kind, input.keywords, input.content, input.url, input.enabled, actorId],
        );
    return rows[0];
  },
  async remove(id: string): Promise<boolean> {
    return (await query("DELETE FROM trovio.nguon_du_lieu_ai WHERE ma = $1 RETURNING ma", [id])).length > 0;
  },
  async addHit(id: string): Promise<void> {
    await query("UPDATE trovio.nguon_du_lieu_ai SET luot_truy_cap = luot_truy_cap + 1 WHERE ma = $1", [id]);
  },
};

/* ───────────── Lượt quan tâm và tìm kiếm ẩn danh ───────────── */
export const postgresUsageRepository = {
  async names(kind: "schools" | "majors" | "programs", ids: string[]): Promise<{ id: string; name: string }[]> {
    if (!ids.length) return [];
    const table = {
      schools: "truong_dai_hoc",
      majors: "nganh_dao_tao",
      programs: "chuong_trinh_dao_tao",
    }[kind];
    return query(`SELECT ma AS id, ten AS name FROM trovio.${table} WHERE ma = ANY($1::text[])`, [ids]);
  },
  async record(day: string, kind: UsageKind, entityId: string, anonId: string): Promise<void> {
    await query(
      `INSERT INTO trovio.su_kien_su_dung (ngay, loai, ma_doi_tuong, ma_an_danh) VALUES ($1::date, $2, $3, $4)
       ON CONFLICT (ngay, loai, ma_doi_tuong, ma_an_danh) DO UPDATE SET so_luot = LEAST(trovio.su_kien_su_dung.so_luot + 1, 1000)`,
      [day, kind, entityId, anonId],
    );
    // Giữ tối đa 365 ngày lịch cho báo cáo năm.
    if (Math.random() < 0.01) await query("DELETE FROM trovio.su_kien_su_dung WHERE ngay < (now() AT TIME ZONE 'Asia/Ho_Chi_Minh')::date - 364");
  },
  /** Xếp hạng theo số trình duyệt khác nhau có ít nhất một sự kiện thuộc các loại được chọn (xem hoặc lưu). */
  async top(kinds: UsageKind[], from: string, to: string, limit: number): Promise<{ entityId: string; people: number; hits: number }[]> {
    const rows = await query<{ entityId: string; people: string; hits: string }>(
      `SELECT ma_doi_tuong AS "entityId", count(DISTINCT ma_an_danh)::text AS people, sum(so_luot)::text AS hits
       FROM trovio.su_kien_su_dung WHERE loai = ANY($1::text[]) AND ngay BETWEEN $2::date AND $3::date AND ma_doi_tuong <> ''
       GROUP BY ma_doi_tuong ORDER BY count(DISTINCT ma_an_danh) DESC, sum(so_luot) DESC LIMIT $4`,
      [kinds, from, to, limit],
    );
    return rows.map((r) => ({ entityId: r.entityId, people: Number(r.people), hits: Number(r.hits) }));
  },
  async totals(from: string, to: string): Promise<Record<UsageKind, { people: number; hits: number }>> {
    const rows = await query<{ kind: UsageKind; people: string; hits: string }>(
      `SELECT loai AS kind, count(DISTINCT ma_an_danh)::text AS people, sum(so_luot)::text AS hits
       FROM trovio.su_kien_su_dung WHERE ngay BETWEEN $1::date AND $2::date GROUP BY loai`,
      [from, to],
    );
    const result = Object.fromEntries(USAGE_KINDS.map((k) => [k, { people: 0, hits: 0 }])) as Record<UsageKind, { people: number; hits: number }>;
    for (const r of rows) {
      if (r.kind in result) result[r.kind] = { people: Number(r.people), hits: Number(r.hits) };
    }
    return result;
  },
};
