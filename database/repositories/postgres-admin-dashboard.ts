import type { Program } from "@/domain/types";
import { query } from "@database/client";

export interface AdminDashboardProgram { program: Program; schoolName: string; majorName: string }
type DashboardRow = {
  id: string; slug: string; schoolId: string; majorId: string; name: string;
  admissionCode: string; source: string; sourceUrl: string | null;
  schoolVerifiedAt: string | null; adminVerifiedAt: string | null; hidden: boolean;
  schoolName: string; majorName: string; schoolCount: string | number;
  cutoffs: Program["cutoffs"]; altCutoffs: Program["altCutoffs"];
};

export const postgresAdminDashboardRepository = {
  async overviewCatalog(): Promise<{ programs: AdminDashboardProgram[]; schoolCount: number }> {
    const rows = await query<DashboardRow>(`
      WITH cutoff_agg AS (
        SELECT ma_chuong_trinh,
          COALESCE(jsonb_agg(jsonb_build_object('year', nam, 'score', diem) ORDER BY nam DESC)
            FILTER (WHERE ma_phuong_thuc = 'thpt'), '[]'::jsonb) AS cutoffs,
          COALESCE(jsonb_agg(jsonb_build_object('method', ma_phuong_thuc, 'year', nam, 'score', diem, 'estimated', la_uoc_tinh) ORDER BY nam DESC)
            FILTER (WHERE ma_phuong_thuc <> 'thpt'), '[]'::jsonb) AS alt_cutoffs
        FROM trovio.diem_chuan
        GROUP BY ma_chuong_trinh
      ),
      school_stats AS (
        SELECT count(*) AS school_count FROM trovio.truong_dai_hoc WHERE NOT da_an
      )
      SELECT p.ma AS id, p.duong_dan_tinh AS slug, p.ma_truong_id AS "schoolId", p.ma_nganh_id AS "majorId",
        p.ten AS name,
        p.ma_xet_tuyen AS "admissionCode",
        p.nguon_du_lieu AS source,
        p.duong_dan_nguon AS "sourceUrl",
        p.ngay_truong_xac_minh::text AS "schoolVerifiedAt",
        p.ngay_admin_xac_minh::text AS "adminVerifiedAt",
        p.da_an AS hidden,
        s.ten_viet_tat AS "schoolName", m.ten AS "majorName",
        stats.school_count AS "schoolCount",
        COALESCE(cutoffs.cutoffs, '[]'::jsonb) AS cutoffs,
        COALESCE(cutoffs.alt_cutoffs, '[]'::jsonb) AS "altCutoffs"
      FROM trovio.chuong_trinh_dao_tao p
      JOIN trovio.truong_dai_hoc s ON s.ma = p.ma_truong_id
      JOIN trovio.nganh_dao_tao m ON m.ma = p.ma_nganh_id
      CROSS JOIN school_stats stats
      LEFT JOIN cutoff_agg cutoffs ON cutoffs.ma_chuong_trinh = p.ma
      ORDER BY p.ma
    `);
    const programs = rows.map((r) => {
      const base: Program = {
        id: r.id, slug: r.slug, schoolId: r.schoolId, majorId: r.majorId,
        name: r.name, admissionCode: r.admissionCode, trainingType: "Chính quy",
        campus: "", combos: [],
        cutoffs: (r.cutoffs ?? []).map((c) => ({ year: Number(c.year), score: Number(c.score) })),
        altCutoffs: (r.altCutoffs ?? []).map((c) => ({ ...c, year: Number(c.year), score: Number(c.score) })),
        tuitionMin: 0, tuitionMax: 0, durationYears: 4, quota: 0,
        competition: "Trung bình", methods: [], overview: "", updatedAt: "",
        source: r.source || "", sourceUrl: r.sourceUrl,
        schoolVerifiedAt: r.schoolVerifiedAt, adminVerifiedAt: r.adminVerifiedAt, hidden: !!r.hidden,
      };
      return { program: base, schoolName: r.schoolName, majorName: r.majorName };
    });
    return { programs, schoolCount: Number(rows[0]?.schoolCount ?? 0) };
  },
  async badges() {
    const [row] = await query<{ qa: string | number; overview: string | number; users: string | number }>(`
      SELECT
        (SELECT COALESCE(sum(CASE WHEN noi_dung->>'status' = 'pending' THEN 1 ELSE 0 END
          + COALESCE((SELECT count(*) FROM jsonb_array_elements(COALESCE(noi_dung->'answers', '[]'::jsonb)) a WHERE a->>'status' = 'pending'), 0)), 0)
          FROM trovio.tai_lieu_ung_dung WHERE bo_suu_tap = 'qa-question') AS qa,
        0 AS overview,
        0 AS users
    `);
    return {
      qa: Number(row?.qa ?? 0),
      overview: Number(row?.overview ?? 0),
      users: Number(row?.users ?? 0),
    };
  },
};
