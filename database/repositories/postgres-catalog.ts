import { query, withTransaction, afterCommit } from "@database/client";
import { normalizeVi } from "@/lib/text";
import { resolveMajorEnglishName } from "@/lib/major-compare-utils";
import { RIASEC_INFO } from "@/domain/riasec";
import {
  buildVerifiedMappingsForMajor,
  inferCuratedMajorRiasec,
  resolveMajorCrosswalkProfile,
  resolveMajorEducationTier,
} from "@/services/major-onet-crosswalk";
import { loadProgramsBatched, invalidatePostgresCache, postgresMajorRepository, postgresProgramRepository, postgresSchoolRepository } from "./postgres";
import { invalidateOnetRiasecCache } from "./postgres-onet-riasec";
import { invalidateChatbotKbCache } from "./postgres-chatbot-kb";
import type { CatalogAdminRepository, CatalogRepository, ClearCatalogScope } from "./types";
import type { Combo, FaqGroup, FinancialAidConfig, GuidanceProgram, Major, MajorGroup, PlanningProgram, Program, School, Subject } from "@/domain/types";

type DiscoveryStats = Awaited<ReturnType<CatalogRepository["findDiscoveryStats"]>>;
type DiscoveryCatalog = Awaited<ReturnType<CatalogRepository["findDiscoveryCatalog"]>>;
let discoveryEpoch = 0;
let discoveryStatsCache: DiscoveryStats | null = null;
let discoveryStatsLoadedAt = 0;
let discoveryStatsLoad: Promise<DiscoveryStats> | null = null;
let discoveryCatalogCache: DiscoveryCatalog | null = null;
let discoveryCatalogLoadedAt = 0;
let discoveryCatalogLoad: Promise<DiscoveryCatalog> | null = null;
let planningProgramsCache: PlanningProgram[] | null = null;
let planningProgramsLoadedAt = 0;
let planningProgramsLoad: Promise<PlanningProgram[]> | null = null;
const guidanceProgramsCache = new Map<string, { loadedAt: number; items: GuidanceProgram[] }>();
const guidanceProgramsLoads = new Map<string, Promise<GuidanceProgram[]>>();
type SchoolSearchRow = { schoolId: string; programName: string; majorId: string; majorName: string; majorCode: string };
let schoolSearchRowsCache: SchoolSearchRow[] | null = null;
let schoolSearchRowsLoadedAt = 0;
let schoolSearchRowsLoad: Promise<SchoolSearchRow[]> | null = null;
const scopedSearchRowsCache = new Map<string, { loadedAt: number; rows: SchoolSearchRow[] }>();
const scopedSearchRowsLoads = new Map<string, Promise<SchoolSearchRow[]>>();
const VI_ACCENT_FROM = "àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ";
const VI_ACCENT_TO = "aaaaaaaaaaaaaaaaaeeeeeeeeeeeiiiiiooooooooooooooooouuuuuuuuuuuyyyyyd";
const DISCOVERY_STATS_TTL_MS = 2 * 60 * 1000;

type ReferenceData = { subjects: Subject[]; combos: Combo[] };
let referenceCache: ReferenceData | null = null;
let referenceLoadedAt = 0;
let referenceLoad: Promise<ReferenceData> | null = null;

async function findReferenceData(): Promise<ReferenceData> {
  if (referenceCache && Date.now() - referenceLoadedAt < DISCOVERY_STATS_TTL_MS) return referenceCache;
  const epoch = discoveryEpoch;
  referenceLoad ??= query<ReferenceData>(`
    SELECT
      COALESCE((SELECT json_agg(s ORDER BY s.name) FROM (
        SELECT ma AS id, ten AS name, ten_ngan AS short FROM trovio.mon_hoc
      ) s), '[]'::json) AS subjects,
      COALESCE((SELECT json_agg(c ORDER BY c.code) FROM (
        SELECT c.ma AS code, array_agg(cs.ma_mon_hoc ORDER BY cs.vi_tri) AS subjects
        FROM trovio.to_hop_mon c JOIN trovio.to_hop_mon_chi_tiet cs ON cs.ma_to_hop = c.ma
        GROUP BY c.ma HAVING COUNT(*) = 3
      ) c), '[]'::json) AS combos
  `).then((rows) => {
    const value = rows[0] ?? { subjects: [], combos: [] };
    if (epoch === discoveryEpoch) {
      referenceCache = value;
      referenceLoadedAt = Date.now();
    }
    return value;
  }).finally(() => { if (epoch === discoveryEpoch) referenceLoad = null; });
  return referenceLoad;
}

export function invalidateDiscoveryStats(): void {
  discoveryEpoch++;
  referenceCache = null;
  referenceLoadedAt = 0;
  referenceLoad = null;
  discoveryStatsCache = null;
  discoveryStatsLoadedAt = 0;
  discoveryStatsLoad = null;
  discoveryCatalogCache = null;
  discoveryCatalogLoadedAt = 0;
  discoveryCatalogLoad = null;
  planningProgramsCache = null;
  planningProgramsLoadedAt = 0;
  planningProgramsLoad = null;
  schoolSearchRowsCache = null;
  schoolSearchRowsLoadedAt = 0;
  schoolSearchRowsLoad = null;
  scopedSearchRowsCache.clear();
  scopedSearchRowsLoads.clear();
  guidanceProgramsCache.clear();
  guidanceProgramsLoads.clear();
}

async function findGuidancePrograms(majorId: string): Promise<GuidanceProgram[]> {
  const epoch = discoveryEpoch;
  const hit = guidanceProgramsCache.get(majorId);
  if (hit && Date.now() - hit.loadedAt < DISCOVERY_STATS_TTL_MS) return hit.items;
  const running = guidanceProgramsLoads.get(majorId);
  if (running) return running;

  const load = query<any>(`
    SELECT
      p.ma AS id, p.duong_dan_tinh AS slug,
      p.ten AS name,
      p.ma_nganh_id AS "majorId", m.ma_nhom_nganh AS "groupId",
      p.ma_truong_id AS "schoolId", s.ten AS "schoolName", s.ma_truong AS "schoolCode",
      s.tinh_thanh AS city, s.ma_khu_vuc AS region,
      p.he_dao_tao AS "trainingType",
      COALESCE((
        SELECT jsonb_agg(pc.ma_to_hop ORDER BY pc.ma_to_hop)
        FROM trovio.chuong_trinh_to_hop pc WHERE pc.ma_chuong_trinh = p.ma
      ), '[]'::jsonb) AS combos,
      COALESCE((
        SELECT jsonb_agg(jsonb_build_object(
          'year', c.nam, 'score', c.diem, 'estimated', c.la_uoc_tinh
        ) ORDER BY c.nam DESC)
        FROM trovio.diem_chuan c
        WHERE c.ma_chuong_trinh = p.ma AND c.ma_phuong_thuc = 'thpt' AND NOT c.la_uoc_tinh
      ), '[]'::jsonb) AS cutoffs,
      COALESCE((
        SELECT jsonb_agg(jsonb_build_object(
          'method', c.ma_phuong_thuc, 'year', c.nam, 'score', c.diem, 'estimated', c.la_uoc_tinh
        ) ORDER BY c.nam DESC)
        FROM trovio.diem_chuan c
        WHERE c.ma_chuong_trinh = p.ma AND c.ma_phuong_thuc <> 'thpt' AND NOT c.la_uoc_tinh
      ), '[]'::jsonb) AS "altCutoffs",
      p.hoc_phi_toi_thieu AS "tuitionMin",
      p.hoc_phi_toi_da AS "tuitionMax"
    FROM trovio.v_chuong_trinh_cong_khai p
    JOIN trovio.truong_dai_hoc s ON s.ma = p.ma_truong_id AND NOT s.da_an
    JOIN trovio.nganh_dao_tao m ON m.ma = p.ma_nganh_id AND NOT m.da_an
    WHERE NOT p.da_an
      AND p.ma_nganh_id = $1
     
    ORDER BY p.ten, s.ten
  `, [majorId]).then((rows) => rows.map((row) => ({
    ...row,
    combos: Array.isArray(row.combos) ? row.combos : [],
    cutoffs: Array.isArray(row.cutoffs) ? row.cutoffs.map((item: any) => ({ ...item, year: Number(item.year), score: Number(item.score) })) : [],
    altCutoffs: Array.isArray(row.altCutoffs) ? row.altCutoffs.map((item: any) => ({ ...item, year: Number(item.year), score: Number(item.score) })) : [],
    tuitionMin: Number(row.tuitionMin) || 0,
    tuitionMax: Number(row.tuitionMax) || 0,
  })) as GuidanceProgram[]).then((items) => {
    if (epoch === discoveryEpoch) guidanceProgramsCache.set(majorId, { loadedAt: Date.now(), items });
    return items;
  }).finally(() => { if (guidanceProgramsLoads.get(majorId) === load) guidanceProgramsLoads.delete(majorId); });

  guidanceProgramsLoads.set(majorId, load);
  return load;
}

async function findPlanningPrograms(): Promise<PlanningProgram[]> {
  const epoch = discoveryEpoch;
  if (planningProgramsCache && Date.now() - planningProgramsLoadedAt < DISCOVERY_STATS_TTL_MS) return planningProgramsCache;
  planningProgramsLoad ??= query<PlanningProgram>(`
    WITH planning_rows AS (
      SELECT p.ma AS id, p.ma_nganh_id AS "majorId",
        COALESCE((
          SELECT jsonb_agg(pc.ma_to_hop ORDER BY pc.ma_to_hop)
          FROM trovio.chuong_trinh_to_hop pc WHERE pc.ma_chuong_trinh = p.ma
        ), '[]'::jsonb) AS combos
      FROM trovio.v_chuong_trinh_cong_khai p
      JOIN trovio.truong_dai_hoc s ON s.ma = p.ma_truong_id AND NOT s.da_an
      JOIN trovio.nganh_dao_tao m ON m.ma = p.ma_nganh_id AND NOT m.da_an
      WHERE NOT p.da_an
    )
    SELECT MIN(id) AS id, "majorId", combos, COUNT(*)::int AS count
    FROM planning_rows
    GROUP BY "majorId", combos
    ORDER BY "majorId", id
  `).then((items) => {
    if (epoch !== discoveryEpoch) return items;
    planningProgramsCache = items;
    planningProgramsLoadedAt = Date.now();
    return items;
  }).finally(() => {
    if (epoch === discoveryEpoch) planningProgramsLoad = null;
  });
  return planningProgramsLoad;
}

async function findDiscoveryStats(): Promise<DiscoveryStats> {
  const epoch = discoveryEpoch;
  if (discoveryStatsCache && Date.now() - discoveryStatsLoadedAt < DISCOVERY_STATS_TTL_MS) {
    return discoveryStatsCache;
  }
  discoveryStatsLoad ??= query<DiscoveryStats>(`
    WITH visible_programs AS MATERIALIZED (
      SELECT p.ma_nganh_id, p.ma_truong_id, p.da_an
      FROM trovio.v_chuong_trinh_cong_khai p WHERE NOT p.da_an
    )
    SELECT
      (
        SELECT COALESCE(jsonb_object_agg(counts.ma_nganh_id, counts.program_count), '{}'::jsonb)
        FROM (
          SELECT p.ma_nganh_id, COUNT(*)::int AS program_count
          FROM visible_programs p
          WHERE NOT p.da_an
          GROUP BY p.ma_nganh_id
        ) counts
      ) AS "programCountByMajor",
      (
        SELECT COALESCE(jsonb_object_agg(counts.ma_nganh_id, counts.school_count), '{}'::jsonb)
        FROM (
          SELECT p.ma_nganh_id, COUNT(DISTINCT p.ma_truong_id)::int AS school_count
          FROM visible_programs p
          WHERE NOT p.da_an
          GROUP BY p.ma_nganh_id
        ) counts
      ) AS "schoolCountByMajor",
      (
        SELECT COALESCE(jsonb_object_agg(counts.ma_nhom_nganh, counts.program_count), '{}'::jsonb)
        FROM (
          SELECT m.ma_nhom_nganh, COUNT(*)::int AS program_count
          FROM visible_programs p
          JOIN trovio.nganh_dao_tao m ON m.ma = p.ma_nganh_id AND NOT m.da_an
          WHERE NOT p.da_an
          GROUP BY m.ma_nhom_nganh
        ) counts
      ) AS "programCountByGroup",
      (
        SELECT COALESCE(jsonb_object_agg(counts.ma_nhom_nganh, counts.school_count), '{}'::jsonb)
        FROM (
          SELECT m.ma_nhom_nganh, COUNT(DISTINCT p.ma_truong_id)::int AS school_count
          FROM visible_programs p
          JOIN trovio.nganh_dao_tao m ON m.ma = p.ma_nganh_id AND NOT m.da_an
          WHERE NOT p.da_an
          GROUP BY m.ma_nhom_nganh
        ) counts
      ) AS "schoolCountByGroup",
      (SELECT COUNT(*)::int FROM visible_programs p WHERE NOT p.da_an) AS "totalPrograms",
      (SELECT COUNT(*)::int FROM trovio.truong_dai_hoc s WHERE NOT s.da_an) AS "totalSchools"
  `).then((rows) => {
    const value = rows[0] ?? {
      programCountByMajor: {},
      schoolCountByMajor: {},
      programCountByGroup: {},
      schoolCountByGroup: {},
      totalPrograms: 0,
      totalSchools: 0,
    };
    if (epoch !== discoveryEpoch) return value;
    discoveryStatsCache = value;
    discoveryStatsLoadedAt = Date.now();
    return value;
  }).finally(() => {
    if (epoch === discoveryEpoch) discoveryStatsLoad = null;
  });
  return discoveryStatsLoad;
}

async function findDiscoveryCatalog(): Promise<DiscoveryCatalog> {
  const epoch = discoveryEpoch;
  if (discoveryCatalogCache && Date.now() - discoveryCatalogLoadedAt < DISCOVERY_STATS_TTL_MS) {
    return discoveryCatalogCache;
  }
  discoveryCatalogLoad ??= Promise.all([
    postgresMajorRepository.findGroups(),
    postgresMajorRepository.findAll(),
    postgresSchoolRepository.findAll(),
    findDiscoveryStats(),
  ]).then(([groups, majors, schools, stats]) => {
    const value: DiscoveryCatalog = { groups, majors, schools, stats };
    if (epoch !== discoveryEpoch) return value;
    discoveryCatalogCache = value;
    discoveryCatalogLoadedAt = Date.now();
    return value;
  }).finally(() => {
    if (epoch === discoveryEpoch) discoveryCatalogLoad = null;
  });
  return discoveryCatalogLoad;
}

export const postgresReferenceCatalogRepository: CatalogRepository = {
  async findSchoolSearchRows(majorId?: string, textFilter?: string) {
    const epoch = discoveryEpoch;
    if (schoolSearchRowsCache && Date.now() - schoolSearchRowsLoadedAt < DISCOVERY_STATS_TTL_MS) {
      return majorId ? schoolSearchRowsCache.filter((row) => row.majorId === majorId) : schoolSearchRowsCache;
    }

    const tokens = textFilter
      ? normalizeVi(textFilter).split(/\s+/).filter(Boolean).slice(0, 6)
      : [];

    if (majorId || tokens.length > 0) {
      const cacheKey = `${majorId ?? ""}::${tokens.join(" ")}`;
      const hit = scopedSearchRowsCache.get(cacheKey);
      if (hit && Date.now() - hit.loadedAt < DISCOVERY_STATS_TTL_MS) return hit.rows;
      const running = scopedSearchRowsLoads.get(cacheKey);
      if (running) return running;

      const params: unknown[] = [];
      const clauses: string[] = ["NOT p.da_an"];
      if (majorId) {
        params.push(majorId);
        clauses.push(`p.ma_nganh_id = $${params.length}`);
      }
      if (tokens.length > 0) {
        const hayExpr = `translate(lower(concat_ws(' ', p.ten, m.ten, COALESCE(m.ma_nganh, ''))), '${VI_ACCENT_FROM}', '${VI_ACCENT_TO}')`;
        for (const token of tokens) {
          params.push(`%${token.replace(/[%_\\]/g, "\\$&")}%`);
          clauses.push(`${hayExpr} LIKE $${params.length} ESCAPE '\\'`);
        }
      }

      const load = query<SchoolSearchRow>(`
        SELECT p.ma_truong_id AS "schoolId", p.ten AS "programName",
          p.ma_nganh_id AS "majorId", m.ten AS "majorName", COALESCE(m.ma_nganh, '') AS "majorCode"
        FROM trovio.chuong_trinh_dao_tao p
        JOIN trovio.truong_dai_hoc s ON s.ma = p.ma_truong_id AND NOT s.da_an
        JOIN trovio.nganh_dao_tao m ON m.ma = p.ma_nganh_id AND NOT m.da_an
        JOIN trovio.nhom_nganh g ON g.ma = m.ma_nhom_nganh AND NOT g.da_an
        WHERE ${clauses.join(" AND ")}
      `, params).then((rows) => {
        if (epoch === discoveryEpoch) scopedSearchRowsCache.set(cacheKey, { loadedAt: Date.now(), rows });
        return rows;
      }).finally(() => {
        if (scopedSearchRowsLoads.get(cacheKey) === load) scopedSearchRowsLoads.delete(cacheKey);
      });

      scopedSearchRowsLoads.set(cacheKey, load);
      return load;
    }

    schoolSearchRowsLoad ??= query<SchoolSearchRow>(`
      SELECT p.ma_truong_id AS "schoolId", p.ten AS "programName",
        p.ma_nganh_id AS "majorId", m.ten AS "majorName", COALESCE(m.ma_nganh, '') AS "majorCode"
      FROM trovio.chuong_trinh_dao_tao p
      JOIN trovio.truong_dai_hoc s ON s.ma = p.ma_truong_id AND NOT s.da_an
      JOIN trovio.nganh_dao_tao m ON m.ma = p.ma_nganh_id AND NOT m.da_an
      JOIN trovio.nhom_nganh g ON g.ma = m.ma_nhom_nganh AND NOT g.da_an
      WHERE NOT p.da_an
    `).then((rows) => {
      if (epoch === discoveryEpoch) {
        schoolSearchRowsCache = rows;
        schoolSearchRowsLoadedAt = Date.now();
      }
      return rows;
    }).finally(() => {
      if (epoch === discoveryEpoch) schoolSearchRowsLoad = null;
    });
    return schoolSearchRowsLoad;
  },

  async findSubjects(): Promise<Subject[]> {
    return (await findReferenceData()).subjects;
  },

  async findCombos(): Promise<Combo[]> {
    return (await findReferenceData()).combos;
  },

  async findFaq(): Promise<FaqGroup[]> {
    const rows = await query<{ payload: FaqGroup }>(
      `SELECT noi_dung AS payload FROM trovio.tai_lieu_ung_dung WHERE bo_suu_tap = 'faq' ORDER BY ma`,
    );
    return rows.map((row) => row.payload);
  },

  async findFinancialAid(): Promise<FinancialAidConfig | null> {
    const rows = await query<{ payload: FinancialAidConfig }>(
      `SELECT noi_dung AS payload FROM trovio.tai_lieu_ung_dung WHERE bo_suu_tap = 'site-config' AND ma = 'financial-aid'`,
    );
    return rows[0]?.payload ?? null;
  },

  findGuidancePrograms,
  findPlanningPrograms,

  findDiscoveryStats,
  findDiscoveryCatalog,
};

async function saveSchool(school: School): Promise<void> {
  await withTransaction(async (client) => {
    await client.query(
      `INSERT INTO trovio.truong_dai_hoc (
         ma, duong_dan_tinh, ma_truong, ten, ten_viet_tat, loai_hinh, ma_khu_vuc, tinh_thanh, nam_thanh_lap,
         quy_mo_sinh_vien, diem_noi_bat, trang_web, anh_logo, anh_bia, mo_ta, hoc_bong, da_an, tu_tao
       ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18)
       ON CONFLICT (ma) DO UPDATE SET
         duong_dan_tinh=EXCLUDED.duong_dan_tinh, ma_truong=EXCLUDED.ma_truong, ten=EXCLUDED.ten,
         ten_viet_tat=EXCLUDED.ten_viet_tat, loai_hinh=EXCLUDED.loai_hinh,
         ma_khu_vuc=EXCLUDED.ma_khu_vuc, tinh_thanh=EXCLUDED.tinh_thanh,
         nam_thanh_lap=EXCLUDED.nam_thanh_lap, quy_mo_sinh_vien=EXCLUDED.quy_mo_sinh_vien,
         diem_noi_bat=EXCLUDED.diem_noi_bat, trang_web=EXCLUDED.trang_web, anh_logo=EXCLUDED.anh_logo, anh_bia=EXCLUDED.anh_bia,
         mo_ta=EXCLUDED.mo_ta, hoc_bong=EXCLUDED.hoc_bong,
         da_an=EXCLUDED.da_an, tu_tao=EXCLUDED.tu_tao`,
      [school.id, school.slug, school.code, school.name, school.shortName, school.type, school.region, school.city,
      school.founded && school.founded >= 1800 ? school.founded : null, school.students, school.highlight, school.website, school.logoUrl, school.coverUrl ?? null, school.description, school.scholarships,
      school.hidden ?? false, school.custom ?? false],
    );
    await client.query(`DELETE FROM trovio.co_so_dao_tao WHERE ma_truong_id = $1`, [school.id]);
    if (school.campuses.length > 0) {
      await client.query(
        `INSERT INTO trovio.co_so_dao_tao (ma_truong_id, vi_tri, ten_co_so)
         SELECT $1, (pos - 1)::smallint, name
         FROM unnest($2::text[]) WITH ORDINALITY AS t(name, pos)`,
        [school.id, school.campuses],
      );
    }
  });
  afterCommit(invalidatePostgresCache);
  afterCommit(invalidateDiscoveryStats);
}

/** Xoá hẳn một trường; từ chối nếu còn chương trình hoặc dữ liệu khác tham chiếu tới trường (khi đó chỉ nên ẩn). */
async function deleteSchool(id: string): Promise<{ ok: true } | { ok: false; programs: number; referenced: boolean }> {
  try {
    return await withTransaction(async (client) => {
      const programs = Number((await client.query(`SELECT count(*)::int AS n FROM trovio.chuong_trinh_dao_tao WHERE ma_truong_id = $1`, [id])).rows[0].n);
      if (programs > 0) return { ok: false as const, programs, referenced: false };
      await client.query(`DELETE FROM trovio.truong_dai_hoc WHERE ma = $1`, [id]);
      afterCommit(invalidatePostgresCache);
      afterCommit(invalidateDiscoveryStats);
      return { ok: true as const };
    });
  } catch (error) {
    // 23503 = foreign_key_violation: còn bảng khác trỏ tới trường này.
    if ((error as { code?: string }).code === "23503") return { ok: false, programs: 0, referenced: true };
    throw error;
  }
}

async function saveSchoolsBatch(schools: School[]): Promise<void> {
  if (schools.length === 0) return;
  const schoolIds = schools.map((s) => s.id);
  const payload = JSON.stringify(schools.map((school) => ({
    id: school.id,
    slug: school.slug,
    code: school.code,
    name: school.name,
    shortName: school.shortName,
    type: school.type,
    region: school.region,
    city: school.city,
    founded: school.founded && school.founded >= 1800 ? school.founded : null,
    students: school.students,
    highlight: school.highlight,
    website: school.website,
    logoUrl: school.logoUrl ?? "",
    coverUrl: school.coverUrl ?? "",
    description: school.description,
    scholarships: school.scholarships,
    hidden: school.hidden ?? false,
    custom: school.custom ?? false,
  })));

  const campusSchoolIds: string[] = [];
  const campusPositions: number[] = [];
  const campusNames: string[] = [];
  for (const school of schools) {
    school.campuses.forEach((name, idx) => {
      campusSchoolIds.push(school.id);
      campusPositions.push(idx);
      campusNames.push(name);
    });
  }

  await withTransaction(async (client) => {
    await client.query(
      `INSERT INTO trovio.truong_dai_hoc (
         ma, duong_dan_tinh, ma_truong, ten, ten_viet_tat, loai_hinh, ma_khu_vuc, tinh_thanh, nam_thanh_lap,
         quy_mo_sinh_vien, diem_noi_bat, trang_web, anh_logo, anh_bia, mo_ta, hoc_bong, da_an, tu_tao
       )
       SELECT item->>'id', item->>'slug', item->>'code', item->>'name', item->>'shortName',
              item->>'type', item->>'region', item->>'city', (item->>'founded')::smallint,
              (item->>'students')::integer, item->>'highlight', item->>'website',
              NULLIF(item->>'logoUrl', ''), NULLIF(item->>'coverUrl', ''), item->>'description', item->>'scholarships', (item->>'hidden')::boolean,
              (item->>'custom')::boolean
       FROM jsonb_array_elements($1::jsonb) AS data(item)
       ON CONFLICT (ma) DO UPDATE SET
         duong_dan_tinh=EXCLUDED.duong_dan_tinh, ma_truong=EXCLUDED.ma_truong, ten=EXCLUDED.ten,
         ten_viet_tat=EXCLUDED.ten_viet_tat, loai_hinh=EXCLUDED.loai_hinh,
         ma_khu_vuc=EXCLUDED.ma_khu_vuc, tinh_thanh=EXCLUDED.tinh_thanh,
         nam_thanh_lap=EXCLUDED.nam_thanh_lap, quy_mo_sinh_vien=EXCLUDED.quy_mo_sinh_vien,
         diem_noi_bat=COALESCE(NULLIF(EXCLUDED.diem_noi_bat, ''), trovio.truong_dai_hoc.diem_noi_bat),
         trang_web=COALESCE(NULLIF(EXCLUDED.trang_web, ''), trovio.truong_dai_hoc.trang_web),
         anh_logo=COALESCE(EXCLUDED.anh_logo, trovio.truong_dai_hoc.anh_logo),
         anh_bia=COALESCE(EXCLUDED.anh_bia, trovio.truong_dai_hoc.anh_bia),
         mo_ta=EXCLUDED.mo_ta, hoc_bong=EXCLUDED.hoc_bong,
         da_an=EXCLUDED.da_an, tu_tao=EXCLUDED.tu_tao`,
      [payload],
    );
    await client.query(`DELETE FROM trovio.co_so_dao_tao WHERE ma_truong_id = ANY($1::text[])`, [schoolIds]);
    if (campusSchoolIds.length > 0) {
      await client.query(
        `INSERT INTO trovio.co_so_dao_tao (ma_truong_id, vi_tri, ten_co_so)
         SELECT * FROM unnest($1::text[], $2::smallint[], $3::text[])
         ON CONFLICT (ma_truong_id, ten_co_so) DO NOTHING`,
        [campusSchoolIds, campusPositions, campusNames],
      );
    }
  });
  afterCommit(invalidatePostgresCache);
  afterCommit(invalidateDiscoveryStats);
}

async function syncSavedMajorsCrosswalk(
  client: { query: <T = any>(sql: string, params?: unknown[]) => Promise<{ rows: T[]; rowCount: number | null }> },
  majors: readonly Major[],
): Promise<void> {
  if (majors.length === 0) return;
  await client.query(`SAVEPOINT sp_sync_major_cw`);
  try {
    const onetRows = await client.query<{ ma_onet_soc: string }>(`SELECT ma_onet_soc FROM trovio.nghe_nghiep_onet`);
    const validOnetCodes = new Set(onetRows.rows.map((r) => r.ma_onet_soc));

    const riasecBatch: Array<{ id: string; riasec: string[] }> = [];
    const mappingBatch: Array<ReturnType<typeof buildVerifiedMappingsForMajor>[number]> = [];
    const profileBatch: Array<{
      majorId: string;
      englishName: string | null;
      trainingObjective: string;
      theoryPracticeBalance: string;
      aptitudeTraits: string[];
      specialAdmissionNotes: string | null;
      pros: string[];
      cons: string[];
    }> = [];

    for (const major of majors) {
      const riasec = inferCuratedMajorRiasec(major);
      riasecBatch.push({ id: major.id, riasec });

      if (validOnetCodes.size > 0) {
        mappingBatch.push(...buildVerifiedMappingsForMajor(major, { validOnetCodes }));
      }

      const profile = resolveMajorCrosswalkProfile(major);
      if (profile) {
        const tier = resolveMajorEducationTier(major);
        profileBatch.push({
          majorId: major.id,
          englishName: resolveMajorEnglishName(major),
          trainingObjective:
            tier === "cao-dang"
              ? `Đào tạo kỹ năng nghề nghiệp thực hành chuyên sâu nhóm ${profile.familyLabel}.`
              : `Đào tạo nền tảng lý thuyết chuyên ngành kết hợp đồ án thực tiễn thuộc nhóm ${profile.familyLabel}.`,
          theoryPracticeBalance:
            tier === "cao-dang"
              ? "Thực hành nghề nghiệp chiếm khoảng 60% – 70% thời lượng đào tạo (Hệ Cao đẳng / Kỹ thuật)."
              : "Cân bằng giữa nền tảng học thuật, phương pháp luận và học phần đồ án / thực tập doanh nghiệp (Hệ Đại học).",
          aptitudeTraits: riasec.map((code) => `${RIASEC_INFO[code].label} (${code}): ${RIASEC_INFO[code].desc}`),
          specialAdmissionNotes: profile.specialAdmissionNotes ?? null,
          pros: profile.pros,
          cons: profile.cons,
        });
      }
    }

    await client.query(
      `UPDATE trovio.nganh_dao_tao m
       SET riasec = u.riasec
       FROM jsonb_to_recordset($1::jsonb) AS u(id text, riasec text[])
       WHERE m.ma = u.id`,
      [JSON.stringify(riasecBatch)],
    );

    if (mappingBatch.length > 0) {
      await client.query(
        `INSERT INTO trovio.lien_ket_nganh_nghe (
           ma_nganh_id, ma_onet_soc, loai_lien_ket, nguon_chung_minh,
           ma_cip_tham_khao, trang_thai_xac_minh, phien_ban_mapping, ghi_chu, ngay_cap_nhat
         )
         SELECT
           x."majorId", x."onetSocCode", x."relationType", x.evidence,
           COALESCE(x."cipRefs", '{}'::text[]), x."verificationStatus", x."mappingVersion", COALESCE(x.note, ''), now()
         FROM jsonb_to_recordset($1::jsonb) AS x(
           "majorId" text, "onetSocCode" text, "relationType" text, evidence text,
           "cipRefs" text[], "verificationStatus" text, "mappingVersion" text, note text
         )
         ON CONFLICT (ma_nganh_id, ma_onet_soc) DO UPDATE SET
           loai_lien_ket = EXCLUDED.loai_lien_ket,
           nguon_chung_minh = EXCLUDED.nguon_chung_minh,
           ma_cip_tham_khao = EXCLUDED.ma_cip_tham_khao,
           trang_thai_xac_minh = EXCLUDED.trang_thai_xac_minh,
           phien_ban_mapping = EXCLUDED.phien_ban_mapping,
           ghi_chu = EXCLUDED.ghi_chu,
           ngay_cap_nhat = now()`,
        [JSON.stringify(mappingBatch)],
      );
    }

    if (profileBatch.length > 0) {
      await client.query(
        `INSERT INTO trovio.ho_so_so_sanh_nganh (
           ma_nganh_id, ten_tieng_anh, muc_tieu_dao_tao, ty_trong_ly_thuyet_thuc_hanh,
           to_chat_phu_hop, luu_y_xet_tuyen_dac_thu, uu_diem, han_che,
           ten_nguon, trang_thai_xac_minh, ngay_cap_nhat
         )
         SELECT
           u."majorId", u."englishName", u."trainingObjective", u."theoryPracticeBalance",
           u."aptitudeTraits", u."specialAdmissionNotes", u.pros, u.cons,
           'Danh mục ngành Bộ GD&ĐT & Khung đối chiếu nghề nghiệp O*NET 31.0', 'verified', now()
         FROM jsonb_to_recordset($1::jsonb) AS u(
           "majorId" text, "englishName" text, "trainingObjective" text, "theoryPracticeBalance" text,
           "aptitudeTraits" text[], "specialAdmissionNotes" text, pros text[], cons text[]
         )
         ON CONFLICT (ma_nganh_id) DO NOTHING`,
        [JSON.stringify(profileBatch)],
      );
    }
  } catch {
    await client.query(`ROLLBACK TO SAVEPOINT sp_sync_major_cw`);
  }
}

async function saveMajor(major: Major): Promise<void> {
  await withTransaction(async (client) => {
    await client.query(
      `INSERT INTO trovio.nganh_dao_tao (
         ma, duong_dan_tinh, ma_nganh, ten, ma_nhom_nganh, tom_tat, mo_ta, da_an, tu_tao
       ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)
       ON CONFLICT (ma) DO UPDATE SET
         duong_dan_tinh=EXCLUDED.duong_dan_tinh, ma_nganh=EXCLUDED.ma_nganh, ten=EXCLUDED.ten,
         ma_nhom_nganh=EXCLUDED.ma_nhom_nganh, tom_tat=EXCLUDED.tom_tat,
         mo_ta=EXCLUDED.mo_ta, da_an=EXCLUDED.da_an, tu_tao=EXCLUDED.tu_tao`,
      [major.id, major.slug, major.code || null, major.name, major.groupId, major.summary, major.description,
      major.hidden ?? false, major.custom ?? false],
    );
    await syncSavedMajorsCrosswalk(client, [major]);
  });
  afterCommit(invalidatePostgresCache);
  afterCommit(invalidateDiscoveryStats);
  afterCommit(invalidateOnetRiasecCache);
}

async function saveMajorsBatch(majors: Major[]): Promise<void> {
  if (majors.length === 0) return;
  const payload = JSON.stringify(majors.map((major) => ({
    ...major,
    hidden: major.hidden ?? false,
    custom: major.custom ?? false,
  })));
  await withTransaction(async (client) => {
    await client.query(
      `INSERT INTO trovio.nganh_dao_tao (
         ma, duong_dan_tinh, ma_nganh, ten, ma_nhom_nganh, tom_tat, mo_ta, da_an, tu_tao
       )
       SELECT item->>'id', item->>'slug', NULLIF(item->>'code',''), item->>'name', item->>'groupId',
              item->>'summary', item->>'description', (item->>'hidden')::boolean, (item->>'custom')::boolean
       FROM jsonb_array_elements($1::jsonb) AS data(item)
       ON CONFLICT (ma) DO UPDATE SET
         duong_dan_tinh=EXCLUDED.duong_dan_tinh, ma_nganh=EXCLUDED.ma_nganh, ten=EXCLUDED.ten,
         ma_nhom_nganh=EXCLUDED.ma_nhom_nganh, tom_tat=EXCLUDED.tom_tat,
         mo_ta=EXCLUDED.mo_ta, da_an=EXCLUDED.da_an, tu_tao=EXCLUDED.tu_tao`,
      [payload],
    );
    await syncSavedMajorsCrosswalk(client, majors);
  });
  afterCommit(invalidatePostgresCache);
  afterCommit(invalidateDiscoveryStats);
  afterCommit(invalidateOnetRiasecCache);
}

async function createProgram(program: Program): Promise<void> {
  await withTransaction(async (client) => {
    await client.query(
      `INSERT INTO trovio.chuong_trinh_dao_tao (
         ma, duong_dan_tinh, ma_truong_id, ma_nganh_id, ten, ma_xet_tuyen, he_dao_tao,
         co_so, hoc_phi_toi_thieu, hoc_phi_toi_da, so_nam_dao_tao, chi_tieu, muc_do_canh_tranh,
         tong_quan, ky_cap_nhat, nguon_du_lieu, duong_dan_nguon, da_an, tu_tao
       ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19)`,
      [program.id, program.slug, program.schoolId, program.majorId, program.name, program.admissionCode,
      program.trainingType, program.campus, program.tuitionMin, program.tuitionMax, program.durationYears,
      program.quota, program.competition, program.overview, program.updatedAt, program.source,
      program.sourceUrl ?? null, program.hidden ?? false, program.custom ?? true],
    );
    if (program.combos.length > 0) {
      await client.query(
        `INSERT INTO trovio.chuong_trinh_to_hop (ma_chuong_trinh, ma_to_hop)
         SELECT $1, combo_code
         FROM unnest($2::text[]) AS combo_code
         ON CONFLICT DO NOTHING`,
        [program.id, program.combos],
      );
    }
    if (program.methods.length > 0) {
      await client.query(
        `INSERT INTO trovio.chuong_trinh_phuong_thuc
           (ma_chuong_trinh, ma_phuong_thuc, ten, mo_ta, yeu_cau, nhan, vi_tri)
         SELECT $1, item->>'key', item->>'name', item->>'desc', item->>'requirement', item->>'tag', (pos - 1)::smallint
         FROM jsonb_array_elements($2::jsonb) WITH ORDINALITY AS t(item, pos)`,
        [
          program.id,
          JSON.stringify(
            program.methods.map((method) => ({
              key: method.key ?? null,
              name: method.name,
              desc: method.desc,
              requirement: method.requirement,
              tag: method.tag,
            })),
          ),
        ],
      );
    }
    const allCutoffs = [
      ...program.cutoffs.map((c) => ({ method: "thpt", year: c.year, score: c.score, estimated: false })),
      ...program.altCutoffs.map((c) => ({ method: c.method, year: c.year, score: c.score, estimated: c.estimated ?? false })),
    ];
    if (allCutoffs.length > 0) {
      await client.query(
        `INSERT INTO trovio.diem_chuan (ma_chuong_trinh, ma_phuong_thuc, nam, diem, la_uoc_tinh)
         SELECT $1, item->>'method', (item->>'year')::smallint, (item->>'score')::numeric, (item->>'estimated')::boolean
         FROM jsonb_array_elements($2::jsonb) AS item`,
        [program.id, JSON.stringify(allCutoffs)],
      );
    }
  });
  afterCommit(invalidatePostgresCache);
  afterCommit(invalidateDiscoveryStats);
}

async function createProgramsBatch(programs: Program[]): Promise<void> {
  if (programs.length === 0) return;
  const programIds = programs.map((p) => p.id);
  const corePayload = JSON.stringify(programs.map((program) => ({
    id: program.id,
    slug: program.slug,
    schoolId: program.schoolId,
    majorId: program.majorId,
    name: program.name,
    admissionCode: program.admissionCode,
    trainingType: program.trainingType,
    campus: program.campus,
    tuitionMin: program.tuitionMin,
    tuitionMax: program.tuitionMax,
    durationYears: program.durationYears,
    quota: program.quota,
    competition: program.competition,
    overview: program.overview,
    updatedAt: program.updatedAt,
    source: program.source,
    sourceUrl: program.sourceUrl ?? "",
    hidden: program.hidden ?? false,
    custom: program.custom ?? true,
  })));

  const comboProgIds: string[] = [];
  const comboCodes: string[] = [];
  const methodProgIds: string[] = [];
  const methodKeys: (string | null)[] = [];
  const methodNames: string[] = [];
  const methodDescs: string[] = [];
  const methodReqs: string[] = [];
  const methodTags: string[] = [];
  const methodPositions: number[] = [];
  const cutoffProgIds: string[] = [];
  const cutoffMethods: string[] = [];
  const cutoffYears: number[] = [];
  const cutoffScores: number[] = [];
  const cutoffEsts: boolean[] = [];

  for (const program of programs) {
    for (const c of program.combos) {
      comboProgIds.push(program.id);
      comboCodes.push(c);
    }
    program.methods.forEach((m, pos) => {
      methodProgIds.push(program.id);
      methodKeys.push(m.key ?? null);
      methodNames.push(m.name);
      methodDescs.push(m.desc ?? "");
      methodReqs.push(m.requirement ?? "");
      methodTags.push(m.tag ?? "");
      methodPositions.push(pos);
    });
    for (const c of program.cutoffs) {
      cutoffProgIds.push(program.id);
      cutoffMethods.push("thpt");
      cutoffYears.push(c.year);
      cutoffScores.push(c.score);
      cutoffEsts.push(false);
    }
    for (const c of program.altCutoffs) {
      cutoffProgIds.push(program.id);
      cutoffMethods.push(c.method);
      cutoffYears.push(c.year);
      cutoffScores.push(c.score);
      cutoffEsts.push(c.estimated ?? false);
    }
  }

  await withTransaction(async (client) => {
    // 1. Ghi bảng chương trình gốc (chỉ gửi các cột scalar gọn nhẹ 1 lần duy nhất)
    await client.query(
      `INSERT INTO trovio.chuong_trinh_dao_tao (
         ma, duong_dan_tinh, ma_truong_id, ma_nganh_id, ten, ma_xet_tuyen, he_dao_tao,
         co_so, hoc_phi_toi_thieu, hoc_phi_toi_da, so_nam_dao_tao, chi_tieu, muc_do_canh_tranh,
         tong_quan, ky_cap_nhat, nguon_du_lieu, duong_dan_nguon, da_an, tu_tao
       )
       SELECT item->>'id', item->>'slug', item->>'schoolId', item->>'majorId', item->>'name',
              item->>'admissionCode', item->>'trainingType', item->>'campus',
              (item->>'tuitionMin')::numeric, (item->>'tuitionMax')::numeric,
              (item->>'durationYears')::numeric, (item->>'quota')::integer,
              item->>'competition', item->>'overview', item->>'updatedAt', item->>'source',
              NULLIF(item->>'sourceUrl', ''), (item->>'hidden')::boolean, (item->>'custom')::boolean
       FROM jsonb_array_elements($1::jsonb) AS data(item)
       ON CONFLICT (ma) DO UPDATE SET
         duong_dan_tinh=EXCLUDED.duong_dan_tinh, ma_truong_id=EXCLUDED.ma_truong_id, ma_nganh_id=EXCLUDED.ma_nganh_id,
         ten=EXCLUDED.ten, ma_xet_tuyen=EXCLUDED.ma_xet_tuyen,
         he_dao_tao=EXCLUDED.he_dao_tao, co_so=EXCLUDED.co_so,
         hoc_phi_toi_thieu=EXCLUDED.hoc_phi_toi_thieu, hoc_phi_toi_da=EXCLUDED.hoc_phi_toi_da,
         so_nam_dao_tao=EXCLUDED.so_nam_dao_tao, chi_tieu=EXCLUDED.chi_tieu,
         muc_do_canh_tranh=EXCLUDED.muc_do_canh_tranh, tong_quan=EXCLUDED.tong_quan,
         ky_cap_nhat=EXCLUDED.ky_cap_nhat, nguon_du_lieu=EXCLUDED.nguon_du_lieu,
         duong_dan_nguon=EXCLUDED.duong_dan_nguon, da_an=EXCLUDED.da_an, tu_tao=EXCLUDED.tu_tao`,
      [corePayload],
    );

    // 2. Dọn sạch bảng con trong 1 CTE duy nhất bằng mảng ID nhỏ gọn (~15 KB)
    await client.query(
      `WITH del_combos AS (
         DELETE FROM trovio.chuong_trinh_to_hop WHERE ma_chuong_trinh = ANY($1::text[])
       ),
       del_methods AS (
         DELETE FROM trovio.chuong_trinh_phuong_thuc WHERE ma_chuong_trinh = ANY($1::text[])
       )
       DELETE FROM trovio.diem_chuan WHERE ma_chuong_trinh = ANY($1::text[])`,
      [programIds],
    );

    // 3. Ghi hàng loạt 3 bảng con bằng UNNEST tốc độ cao
    if (comboProgIds.length > 0) {
      await client.query(
        `INSERT INTO trovio.chuong_trinh_to_hop (ma_chuong_trinh, ma_to_hop)
         SELECT * FROM unnest($1::text[], $2::text[])
         ON CONFLICT DO NOTHING`,
        [comboProgIds, comboCodes],
      );
    }
    if (methodProgIds.length > 0) {
      await client.query(
        `INSERT INTO trovio.chuong_trinh_phuong_thuc
           (ma_chuong_trinh, ma_phuong_thuc, ten, mo_ta, yeu_cau, nhan, vi_tri)
         SELECT * FROM unnest($1::text[], $2::text[], $3::text[], $4::text[], $5::text[], $6::text[], $7::smallint[])`,
        [methodProgIds, methodKeys, methodNames, methodDescs, methodReqs, methodTags, methodPositions],
      );
    }
    if (cutoffProgIds.length > 0) {
      await client.query(
        `INSERT INTO trovio.diem_chuan (ma_chuong_trinh, ma_phuong_thuc, nam, diem, la_uoc_tinh)
         SELECT * FROM unnest($1::text[], $2::text[], $3::smallint[], $4::numeric[], $5::boolean[])
         ON CONFLICT (ma_chuong_trinh, ma_phuong_thuc, nam) DO UPDATE SET
           diem = EXCLUDED.diem, la_uoc_tinh = EXCLUDED.la_uoc_tinh`,
        [cutoffProgIds, cutoffMethods, cutoffYears, cutoffScores, cutoffEsts],
      );
    }
  });
  afterCommit(invalidatePostgresCache);
  afterCommit(invalidateDiscoveryStats);
}

async function listAllSchoolsAdmin(): Promise<School[]> {
  const rows = await query<any>(`
    SELECT 
      s.ma AS id, s.duong_dan_tinh AS slug, s.ma_truong AS code, s.ten AS name, s.ten_viet_tat AS "shortName",
      s.loai_hinh AS type, s.ma_khu_vuc AS "region", s.tinh_thanh AS city, s.nam_thanh_lap AS founded,
      s.quy_mo_sinh_vien AS students, s.diem_noi_bat AS highlight, s.trang_web AS website,
      NULLIF(to_jsonb(s)->>'anh_logo', '') AS "logoUrl", NULLIF(to_jsonb(s)->>'anh_bia', '') AS "coverUrl", s.mo_ta AS description,
      s.hoc_bong AS scholarships, s.da_an AS hidden, s.tu_tao AS "custom",
      COALESCE(ARRAY_AGG(c.ten_co_so ORDER BY c.vi_tri) FILTER (WHERE c.ten_co_so IS NOT NULL), '{}') AS campuses
    FROM trovio.truong_dai_hoc s
    LEFT JOIN trovio.co_so_dao_tao c ON c.ma_truong_id = s.ma
    GROUP BY s.ma
    ORDER BY s.ten
  `);
  return rows;
}

async function listAllMajorsAdmin(): Promise<Major[]> {
  const rows = await query<any>(`
    SELECT 
      m.ma AS id, m.duong_dan_tinh AS slug, COALESCE(m.ma_nganh, '') AS code, m.ten AS name, m.ma_nhom_nganh AS "groupId",
      m.tom_tat AS summary, m.mo_ta AS description, m.da_an AS hidden,
      m.tu_tao AS "custom",
      COALESCE(to_jsonb(m)->'riasec', '[]'::jsonb) AS riasec
    FROM trovio.nganh_dao_tao m
    ORDER BY m.ten
  `);
  return rows.map((r: any) => ({ ...r, riasec: inferCuratedMajorRiasec(r) }));
}

async function deleteProgramIdsInternal(
  client: { query: <T = unknown>(sql: string, params?: unknown[]) => Promise<{ rows: T[]; rowCount: number | null }> },
  ids: string[],
): Promise<number> {
  if (ids.length === 0) return 0;
  await client.query(`DELETE FROM trovio.diem_chuan WHERE ma_chuong_trinh = ANY($1::text[])`, [ids]);
  await client.query(`DELETE FROM trovio.chuong_trinh_to_hop WHERE ma_chuong_trinh = ANY($1::text[])`, [ids]);
  await client.query(`DELETE FROM trovio.chuong_trinh_phuong_thuc WHERE ma_chuong_trinh = ANY($1::text[])`, [ids]);
  await client.query(`DELETE FROM trovio.ban_goc_chuong_trinh WHERE ma_chuong_trinh = ANY($1::text[])`, [ids]);
  await client.query(`DELETE FROM trovio.du_lieu_tuyen_sinh_theo_nam WHERE ma_chuong_trinh = ANY($1::text[])`, [ids]);
  await client.query(`DELETE FROM trovio.xac_minh_truong_du_lieu WHERE ma_chuong_trinh = ANY($1::text[])`, [ids]);
  const res = await client.query(`DELETE FROM trovio.chuong_trinh_dao_tao WHERE ma = ANY($1::text[])`, [ids]);
  return res.rowCount ?? 0;
}

async function deleteProgramsCascade(ids: string[]): Promise<{ deletedPrograms: number }> {
  const cleanIds = [...new Set(ids.map((s) => s.trim()).filter(Boolean))];
  if (cleanIds.length === 0) return { deletedPrograms: 0 };
  const deletedPrograms = await withTransaction(async (client) => deleteProgramIdsInternal(client, cleanIds));
  afterCommit(invalidatePostgresCache);
  afterCommit(invalidateDiscoveryStats);
  return { deletedPrograms };
}

async function deleteMajorsCascade(ids: string[]): Promise<{ deletedMajors: number; deletedPrograms: number }> {
  const cleanIds = [...new Set(ids.map((s) => s.trim()).filter(Boolean))];
  if (cleanIds.length === 0) return { deletedMajors: 0, deletedPrograms: 0 };
  const out = await withTransaction(async (client) => {
    const progRows = await client.query<{ ma: string }>(
      `SELECT ma FROM trovio.chuong_trinh_dao_tao WHERE ma_nganh_id = ANY($1::text[])`,
      [cleanIds],
    );
    const progIds = progRows.rows.map((r) => r.ma);
    const deletedPrograms = await deleteProgramIdsInternal(client, progIds);
    await client.query(`DELETE FROM trovio.lien_ket_nganh_nghe WHERE ma_nganh_id = ANY($1::text[])`, [cleanIds]);
    await client.query(`DELETE FROM trovio.ho_so_so_sanh_nganh WHERE ma_nganh_id = ANY($1::text[])`, [cleanIds]);
    await client.query(`DELETE FROM trovio.thong_tin_nghe_nghiep_nganh WHERE ma_nganh_id = ANY($1::text[])`, [cleanIds]);
    await client.query(`DELETE FROM trovio.mon_hoc_nganh WHERE ma_nganh_id = ANY($1::text[])`, [cleanIds]);
    await client.query(`DELETE FROM trovio.so_thich_nganh WHERE ma_nganh_id = ANY($1::text[])`, [cleanIds]);
    await client.query(`DELETE FROM trovio.ra_soat_ma_nganh WHERE ma_nganh_id = ANY($1::text[])`, [cleanIds]);
    const majRes = await client.query(`DELETE FROM trovio.nganh_dao_tao WHERE ma = ANY($1::text[])`, [cleanIds]);
    await client.query(`SAVEPOINT sp_chatbot_maj`);
    try {
      await client.query(`DELETE FROM trovio_chatbot.kho_tri_thuc WHERE loai_thuc_the = 'major' AND ma_thuc_the = ANY($1::text[])`, [cleanIds]);
      await client.query(`DELETE FROM trovio_chatbot.tu_dien_thuc_the WHERE loai_thuc_the = 'major' AND ma_thuc_the = ANY($1::text[])`, [cleanIds]);
      await client.query(`DELETE FROM trovio_chatbot.bo_nho_dem_ai WHERE ma_nganh_id = ANY($1::text[])`, [cleanIds]);
    } catch {
      await client.query(`ROLLBACK TO SAVEPOINT sp_chatbot_maj`);
    }
    return { deletedMajors: majRes.rowCount ?? 0, deletedPrograms };
  });
  afterCommit(invalidatePostgresCache);
  afterCommit(invalidateDiscoveryStats);
  afterCommit(invalidateOnetRiasecCache);
  afterCommit(invalidateChatbotKbCache);
  return out;
}

async function deleteSchoolsCascade(ids: string[]): Promise<{ deletedSchools: number; deletedPrograms: number }> {
  const cleanIds = [...new Set(ids.map((s) => s.trim()).filter(Boolean))];
  if (cleanIds.length === 0) return { deletedSchools: 0, deletedPrograms: 0 };
  const out = await withTransaction(async (client) => {
    const progRows = await client.query<{ ma: string }>(
      `SELECT ma FROM trovio.chuong_trinh_dao_tao WHERE ma_truong_id = ANY($1::text[])`,
      [cleanIds],
    );
    const progIds = progRows.rows.map((r) => r.ma);
    const deletedPrograms = await deleteProgramIdsInternal(client, progIds);
    await client.query(`DELETE FROM trovio.co_so_dao_tao WHERE ma_truong_id = ANY($1::text[])`, [cleanIds]);
    await client.query(`DELETE FROM trovio.ho_so_so_sanh_truong WHERE ma_truong = ANY($1::text[])`, [cleanIds]);
    const schRes = await client.query(`DELETE FROM trovio.truong_dai_hoc WHERE ma = ANY($1::text[])`, [cleanIds]);
    await client.query(`SAVEPOINT sp_chatbot_sch`);
    try {
      await client.query(`DELETE FROM trovio_chatbot.kho_tri_thuc WHERE loai_thuc_the = 'school' AND ma_thuc_the = ANY($1::text[])`, [cleanIds]);
      await client.query(`DELETE FROM trovio_chatbot.tu_dien_thuc_the WHERE loai_thuc_the = 'school' AND ma_thuc_the = ANY($1::text[])`, [cleanIds]);
      await client.query(`DELETE FROM trovio_chatbot.bo_nho_dem_ai WHERE ma_truong_id = ANY($1::text[])`, [cleanIds]);
    } catch {
      await client.query(`ROLLBACK TO SAVEPOINT sp_chatbot_sch`);
    }
    return { deletedSchools: schRes.rowCount ?? 0, deletedPrograms };
  });
  afterCommit(invalidatePostgresCache);
  afterCommit(invalidateDiscoveryStats);
  afterCommit(invalidateChatbotKbCache);
  return out;
}

async function clearCatalog(scope: ClearCatalogScope): Promise<{
  deletedSchools: number;
  deletedMajors: number;
  deletedPrograms: number;
}> {
  const out = await withTransaction(async (client) => {
    await client.query(`DELETE FROM trovio.diem_chuan`);
    await client.query(`DELETE FROM trovio.chuong_trinh_to_hop`);
    await client.query(`DELETE FROM trovio.chuong_trinh_phuong_thuc`);
    await client.query(`DELETE FROM trovio.ban_goc_chuong_trinh`);
    await client.query(`DELETE FROM trovio.du_lieu_tuyen_sinh_theo_nam`);
    await client.query(`DELETE FROM trovio.xac_minh_truong_du_lieu`);
    const progRes = await client.query(`DELETE FROM trovio.chuong_trinh_dao_tao`);
    const deletedPrograms = progRes.rowCount ?? 0;

    let deletedMajors = 0;
    if (scope === "majors" || scope === "all") {
      await client.query(`DELETE FROM trovio.lien_ket_nganh_nghe`);
      await client.query(`DELETE FROM trovio.ho_so_so_sanh_nganh`);
      await client.query(`DELETE FROM trovio.thong_tin_nghe_nghiep_nganh`);
      await client.query(`DELETE FROM trovio.mon_hoc_nganh`);
      await client.query(`DELETE FROM trovio.so_thich_nganh`);
      await client.query(`DELETE FROM trovio.ra_soat_ma_nganh`);
      const majRes = await client.query(`DELETE FROM trovio.nganh_dao_tao`);
      deletedMajors = majRes.rowCount ?? 0;
    }

    let deletedSchools = 0;
    if (scope === "schools" || scope === "all") {
      await client.query(`DELETE FROM trovio.co_so_dao_tao`);
      await client.query(`DELETE FROM trovio.ho_so_so_sanh_truong`);
      const schRes = await client.query(`DELETE FROM trovio.truong_dai_hoc`);
      deletedSchools = schRes.rowCount ?? 0;
    }

    await client.query(`SAVEPOINT sp_chatbot_clear`);
    try {
      if (scope === "majors" || scope === "all") {
        await client.query(`DELETE FROM trovio_chatbot.kho_tri_thuc WHERE danh_muc = 'major_profile' OR loai_thuc_the = 'major'`);
        await client.query(`DELETE FROM trovio_chatbot.tu_dien_thuc_the WHERE loai_thuc_the = 'major'`);
      }
      if (scope === "schools" || scope === "all") {
        await client.query(`DELETE FROM trovio_chatbot.kho_tri_thuc WHERE danh_muc = 'school_profile' OR loai_thuc_the = 'school'`);
        await client.query(`DELETE FROM trovio_chatbot.tu_dien_thuc_the WHERE loai_thuc_the = 'school'`);
      }
      await client.query(`DELETE FROM trovio_chatbot.bo_nho_dem_ai`);
    } catch {
      await client.query(`ROLLBACK TO SAVEPOINT sp_chatbot_clear`);
    }

    return { deletedSchools, deletedMajors, deletedPrograms };
  });
  afterCommit(invalidatePostgresCache);
  afterCommit(invalidateDiscoveryStats);
  afterCommit(invalidateOnetRiasecCache);
  afterCommit(invalidateChatbotKbCache);
  return out;
}

async function ensureComboCodes(codes: string[]): Promise<void> {
  const valid = [...new Set(codes.map((c) => c.trim().toUpperCase()).filter((c) => /^[A-Z][0-9]{2}$/.test(c)))];
  if (valid.length === 0) return;
  await query(
    `INSERT INTO trovio.to_hop_mon (ma)
     SELECT unnest($1::text[])
     ON CONFLICT (ma) DO NOTHING`,
    [valid],
  );
}

async function listProgramIdentities() {
  return query<{
    id: string;
    slug: string;
    schoolId: string;
    majorId: string;
    name: string;
    admissionCode: string;
  }>(`
    SELECT ma AS id, duong_dan_tinh AS slug, ma_truong_id AS "schoolId", ma_nganh_id AS "majorId",
           ten AS name, ma_xet_tuyen AS "admissionCode"
    FROM trovio.chuong_trinh_dao_tao
  `);
}

async function getImportContextBundle() {
  const [row] = await query<{
    schools: School[];
    majors: Major[];
    programs: Array<{
      id: string;
      slug: string;
      schoolId: string;
      majorId: string;
      name: string;
      admissionCode: string;
    }>;
    comboCodes: string[];
    groups: MajorGroup[];
  }>(`
    SELECT
      COALESCE((
        SELECT json_agg(row_to_json(s)) FROM (
          SELECT
            s.ma AS id, s.duong_dan_tinh AS slug, s.ma_truong AS code, s.ten AS name, s.ten_viet_tat AS "shortName",
            s.loai_hinh AS type, s.ma_khu_vuc AS "region", s.tinh_thanh AS city, s.nam_thanh_lap AS founded,
            s.quy_mo_sinh_vien AS students, s.diem_noi_bat AS highlight, s.trang_web AS website,
            NULLIF(s.anh_logo, '') AS "logoUrl", NULLIF(s.anh_bia, '') AS "coverUrl", s.mo_ta AS description,
            s.hoc_bong AS scholarships, s.da_an AS hidden, s.tu_tao AS "custom",
            COALESCE(ARRAY_AGG(c.ten_co_so ORDER BY c.vi_tri) FILTER (WHERE c.ten_co_so IS NOT NULL), '{}') AS campuses
          FROM trovio.truong_dai_hoc s
          LEFT JOIN trovio.co_so_dao_tao c ON c.ma_truong_id = s.ma
          GROUP BY s.ma
        ) s
      ), '[]'::json) AS schools,
      COALESCE((
        SELECT json_agg(json_build_object(
          'id', m.ma, 'slug', m.duong_dan_tinh, 'code', COALESCE(m.ma_nganh, ''), 'name', m.ten,
          'groupId', m.ma_nhom_nganh, 'summary', m.tom_tat, 'description', m.mo_ta,
          'hidden', m.da_an, 'custom', m.tu_tao, 'riasec', '[]'::json
        )) FROM trovio.nganh_dao_tao m
      ), '[]'::json) AS majors,
      COALESCE((
        SELECT json_agg(json_build_object(
          'id', p.ma, 'slug', p.duong_dan_tinh, 'schoolId', p.ma_truong_id,
          'majorId', p.ma_nganh_id, 'name', p.ten, 'admissionCode', p.ma_xet_tuyen
        )) FROM trovio.chuong_trinh_dao_tao p
      ), '[]'::json) AS programs,
      COALESCE((SELECT array_agg(ma) FROM trovio.to_hop_mon), '{}') AS "comboCodes",
      COALESCE((
        SELECT json_agg(json_build_object(
          'id', g.ma, 'slug', g.duong_dan_tinh, 'name', g.ten, 'icon', g.bieu_tuong, 'tone', g.tong_mau
        ) ORDER BY g.vi_tri, g.ten)
        FROM trovio.nhom_nganh g WHERE NOT g.da_an
      ), '[]'::json) AS groups
  `);
  const majorsRaw = await query<any>(`
    SELECT
      m.ma AS id, m.duong_dan_tinh AS slug, COALESCE(m.ma_nganh, '') AS code, m.ten AS name,
      m.ma_nhom_nganh AS "groupId", '' AS summary, '' AS description,
      m.da_an AS hidden, m.tu_tao AS "custom",
      COALESCE(to_jsonb(m)->'riasec', '[]'::jsonb) AS riasec
    FROM trovio.nganh_dao_tao m
  `);
  const majors: Major[] = majorsRaw.map((m) => ({
    ...m,
    riasec: inferCuratedMajorRiasec(m),
  }));
  const programs = await listProgramIdentities();
  const comboRows = await query<{ code: string }>(`SELECT ma AS code FROM trovio.to_hop_mon`);
  const groups = await query<MajorGroup>(`
    SELECT ma AS id, duong_dan_tinh AS slug, ten AS name, bieu_tuong AS icon, tong_mau AS tone
    FROM trovio.nhom_nganh
    WHERE NOT da_an
    ORDER BY vi_tri, ten
  `);
  return {
    schools: row?.schools ?? [],
    majors: row?.majors ?? [],
    programs: row?.programs ?? [],
    comboCodes: row?.comboCodes ?? [],
    groups: row?.groups ?? [],
  };
}

export const postgresCatalogAdminRepository: CatalogAdminRepository = {
  listSchools: listAllSchoolsAdmin,
  saveSchool,
  deleteSchool,
  deleteSchoolsCascade,
  saveSchoolsBatch,
  listMajors: listAllMajorsAdmin,
  saveMajor,
  deleteMajorsCascade,
  saveMajorsBatch,
  listPrograms: () => loadProgramsBatched({ kind: "all" }, true),
  listProgramIdentities,
  getImportContextBundle,
  getProgramsByIds: (ids: string[]) => (ids.length ? loadProgramsBatched({ kind: "ids", values: ids }, true) : Promise.resolve([])),
  getProgram: async (id) => (await loadProgramsBatched({ kind: "id", value: id }, true))[0] ?? null,
  createProgram,
  deleteProgramsCascade,
  createProgramsBatch,
  ensureComboCodes,
  clearCatalog,
};
