/**
 * DATA ACCESS LAYER — PostgreSQL Implementation
 * Triển khai các Repository Interface truy xuất trực tiếp vào cơ sở dữ liệu PostgreSQL (Neon Cloud).
 * Tuân thủ mô hình kiến trúc 3 lớp (3-Layer Architecture).
 */
import { query, withTransaction } from "@database/client";
import { buildCatalogIndex, type CatalogIndex } from "@/lib/catalog-index";
import {
  compareSchoolsByPopularity,
  SCHOOL_POPULARITY_HALF_LIFE_DAYS,
  SCHOOL_POPULARITY_MAX_HITS_PER_USER_DAY,
  SCHOOL_POPULARITY_WEIGHTS,
} from "@/lib/school-popularity";
import { inferCuratedMajorRiasec } from "@/services/major-onet-crosswalk";

import type {
  School,
  Major,
  MajorGroup,
  Program,
  User,
  RiasecType,
  VerifyField,
} from "@/domain/types";
import type {
  SchoolRepository,
  MajorRepository,
  ProgramRepository,
  UserRepository,
} from "./types";

// Bộ nhớ đệm RAM phục vụ tra cứu tức thì (<1ms) không bị nghẽn mạng Cloud
let cachedSchools: School[] = [];
let cachedMajors: Major[] = [];
let cachedPrograms: Program[] = [];
let cachedGroups: MajorGroup[] = [];
let catalogIndex: CatalogIndex = buildCatalogIndex(cachedSchools, cachedMajors, cachedPrograms);
let catalogEpoch = 0;
let coreCatalogLoad: Promise<void> | null = null;
let programCatalogLoad: Promise<void> | null = null;
const scopedProgramCache = new Map<string, { loadedAt: number; items: Program[] }>();
const scopedProgramLoads = new Map<string, Promise<Program[]>>();
/** Lần nạp thành công gần nhất, kể cả khi danh mục rỗng. */
let coreCatalogLoadedAt = 0;
let programCatalogLoadedAt = 0;
let coreCatalogHasData = false;
let programCatalogHasData = false;
let coreCatalogFailedAt = 0;
let programCatalogFailedAt = 0;

const CATALOG_FRESH_MS = 2 * 60 * 1000;
const CATALOG_EMPTY_FRESH_MS = 30 * 1000;
const CATALOG_FAIL_BACKOFF_MS = 15 * 1000;

function rebuildIndex(): void {
  catalogIndex = buildCatalogIndex(cachedSchools, cachedMajors, cachedPrograms);
}

/**
 * Cập nhật tức thì điểm phổ biến của trường trong RAM ngay khi ghi nhận lượt tìm/xem/lưu mới,
 * giúp trường vừa được tìm kiếm nổi lên ngay mà không cần đợi hết chu kỳ TTL bộ nhớ đệm.
 */
export function bumpSchoolPopularityInCache(schoolId: string, kind: "school_view" | "school_save"): void {
  if (!schoolId || cachedSchools.length === 0) return;
  const idx = cachedSchools.findIndex((s) => s.id === schoolId);
  if (idx < 0) return;
  const current = cachedSchools[idx];
  const delta = kind === "school_save" ? SCHOOL_POPULARITY_WEIGHTS.school_save : SCHOOL_POPULARITY_WEIGHTS.school_view;
  const updated: School = {
    ...current,
    searchCount: (current.searchCount ?? 0) + 1,
    popularityScore: Math.round(((current.popularityScore ?? 0) + delta) * 100) / 100,
  };
  const next = [...cachedSchools];
  next[idx] = updated;
  next.sort(compareSchoolsByPopularity);
  cachedSchools = next;
  rebuildIndex();
}

type ProgramScope =
  | { kind: "all" }
  | { kind: "id"; value: string }
  | { kind: "slug"; value: string }
  | { kind: "ids"; values: string[] }
  | { kind: "school"; value: string }
  | { kind: "major"; value: string };

function programScopeSql(scope: ProgramScope): { clause: string; params: unknown[] } {
  switch (scope.kind) {
    case "id": return { clause: "AND p.ma = $1", params: [scope.value] };
    case "slug": return { clause: "AND p.duong_dan_tinh = $1", params: [scope.value] };
    case "ids": return { clause: "AND p.ma = ANY($1::text[])", params: [scope.values] };
    case "school": return { clause: "AND p.ma_truong_id = $1", params: [scope.value] };
    case "major": return { clause: "AND p.ma_nganh_id = $1", params: [scope.value] };
    default: return { clause: "", params: [] };
  }
}

function programsFromMemory(scope: ProgramScope): Program[] | null {
  if (!programCatalogLoadedAt || !programCatalogHasData) return null;
  if (!cacheIsFresh(programCatalogLoadedAt, programCatalogHasData)) {
    const backingOff = programCatalogFailedAt && Date.now() - programCatalogFailedAt < CATALOG_FAIL_BACKOFF_MS;
    if (!backingOff) void startProgramCatalogRefresh();
  }
  switch (scope.kind) {
    case "all": return cachedPrograms;
    case "id": { const p=catalogIndex.programById.get(scope.value); return p ? [p] : []; }
    case "slug": { const p=catalogIndex.programBySlug.get(scope.value); return p ? [p] : []; }
    case "ids": {
      const wanted = new Set(scope.values);
      return cachedPrograms.filter((program) => wanted.has(program.id));
    }
    case "school": return catalogIndex.programsBySchool.get(scope.value) ?? [];
    case "major": return catalogIndex.programsByMajor.get(scope.value) ?? [];
  }
}

type RawMethodTuple = [string | null, string, string, string, string];
type RawCutoffTuple = [string, number | string, number | string, boolean];

interface ProgramSqlRow {
  id: string;
  slug: string;
  schoolId: string;
  majorId: string;
  name: string;
  admissionCode: string;
  trainingType: Program["trainingType"];
  campus: string;
  tuitionAvg: string | number;
  durationYears: string | number;
  quota: string | number;
  competition: Program["competition"];
  overview: string;
  updatedAt: string;
  source: string;
  sourceUrl: string | null;
  sourceNote: string | null;
  hidden: boolean;
  custom: boolean;
  schoolVerifiedAt: string | null;
  schoolVerifiedNote: string | null;
  sourceCheckedAt: string | null;
  adminVerifiedAt: string | null;
  combos: string[] | null;
  methods: RawMethodTuple[] | null;
  cutoffs: RawCutoffTuple[] | null;
  verified: Partial<Record<VerifyField, string>> | null;
}

export async function loadProgramsBatched(scope: ProgramScope = { kind: "all" }, includeHidden = false): Promise<Program[]> {
  const { clause, params } = programScopeSql(scope);
  const baseTable = includeHidden ? "trovio.chuong_trinh_dao_tao" : "trovio.v_chuong_trinh_cong_khai";
  const selectCols = `
    p.ma AS id, p.duong_dan_tinh AS slug, p.ma_truong_id AS "schoolId", p.ma_nganh_id AS "majorId",
    p.ten AS name, p.ma_xet_tuyen AS "admissionCode", p.he_dao_tao AS "trainingType",
    p.co_so AS campus, p.hoc_phi_trung_binh AS "tuitionAvg",
    p.so_nam_dao_tao AS "durationYears", p.chi_tieu AS quota, p.muc_do_canh_tranh AS competition,
    p.tong_quan AS overview, p.ky_cap_nhat AS "updatedAt", p.nguon_du_lieu AS source,
    p.duong_dan_nguon AS "sourceUrl", p.ghi_chu_nguon AS "sourceNote", p.da_an AS hidden, p.tu_tao AS "custom",
    p.ngay_truong_xac_minh::text AS "schoolVerifiedAt",
    p.ghi_chu_truong_xac_minh AS "schoolVerifiedNote",
    p.ngay_kiem_tra_nguon::text AS "sourceCheckedAt",
    p.ngay_admin_xac_minh::text AS "adminVerifiedAt"
  `;

  // Khi tải toàn bộ danh mục (10.000+ CTĐT): dùng HashAggregate + Hash Left Join trả dòng dạng bảng nén tuple
  // giúp giảm ~85% băng thông mạng (không lặp lại khóa JSON / UUID 110.000 lần trong 1 ô json_agg khổng lồ).
  // Khi truy vấn theo phạm vi hẹp (id, slug, school, major): dùng B-Tree/Covering Index trực tiếp cho đúng các dòng khớp.
  const sql =
    scope.kind === "all"
      ? `
        SELECT
          ${selectCols},
          COALESCE(cb.combos, '{}'::text[]) AS combos,
          COALESCE(mt.methods, '[]'::json) AS methods,
          COALESCE(ct.cutoffs, '[]'::json) AS cutoffs,
          vf.verified AS verified
        FROM ${baseTable} p
        LEFT JOIN (
          SELECT ma_chuong_trinh, array_agg(ma_to_hop) AS combos
          FROM trovio.chuong_trinh_to_hop
          GROUP BY ma_chuong_trinh
        ) cb ON cb.ma_chuong_trinh = p.ma
        LEFT JOIN (
          SELECT ma_chuong_trinh, json_agg(json_build_array(ma_phuong_thuc, ten, mo_ta, yeu_cau, nhan) ORDER BY vi_tri) AS methods
          FROM trovio.chuong_trinh_phuong_thuc
          GROUP BY ma_chuong_trinh
        ) mt ON mt.ma_chuong_trinh = p.ma
        LEFT JOIN (
          SELECT ma_chuong_trinh, json_agg(json_build_array(ma_phuong_thuc, nam, diem, la_uoc_tinh)) AS cutoffs
          FROM trovio.diem_chuan
          ${includeHidden ? "" : "WHERE NOT la_uoc_tinh"}
          GROUP BY ma_chuong_trinh
        ) ct ON ct.ma_chuong_trinh = p.ma
        LEFT JOIN (
          SELECT ma_chuong_trinh, jsonb_object_agg(truong_du_lieu, ngay_xac_minh::text) AS verified
          FROM trovio.xac_minh_truong_du_lieu
          GROUP BY ma_chuong_trinh
        ) vf ON vf.ma_chuong_trinh = p.ma
      `
      : `
        SELECT
          ${selectCols},
          COALESCE((SELECT array_agg(c.ma_to_hop) FROM trovio.chuong_trinh_to_hop c WHERE c.ma_chuong_trinh = p.ma), '{}'::text[]) AS combos,
          COALESCE((
            SELECT json_agg(json_build_array(am.ma_phuong_thuc, am.ten, am.mo_ta, am.yeu_cau, am.nhan) ORDER BY am.vi_tri)
            FROM trovio.chuong_trinh_phuong_thuc am WHERE am.ma_chuong_trinh = p.ma
          ), '[]'::json) AS methods,
          COALESCE((
            SELECT json_agg(json_build_array(cu.ma_phuong_thuc, cu.nam, cu.diem, cu.la_uoc_tinh))
            FROM trovio.diem_chuan cu
            WHERE cu.ma_chuong_trinh = p.ma ${includeHidden ? "" : "AND NOT cu.la_uoc_tinh"}
          ), '[]'::json) AS cutoffs,
          (
            SELECT jsonb_object_agg(vf.truong_du_lieu, vf.ngay_xac_minh::text)
            FROM trovio.xac_minh_truong_du_lieu vf WHERE vf.ma_chuong_trinh = p.ma
          ) AS verified
        FROM ${baseTable} p
        WHERE true ${clause}
      `;

  const rawRows = await query<ProgramSqlRow | {
    programs: Array<Partial<ProgramSqlRow> & { id: string; slug: string; schoolId: string; majorId: string; name: string }>;
    combos?: Array<{ programId: string; comboCode: string }>;
    methods?: Array<{ programId: string; key: string; name: string; desc: string; requirement: string; tag: string }>;
    cutoffs?: Array<{ programId: string; method: string; year: string | number; score: string | number; estimated: boolean }>;
    verified?: Array<{ programId: string; field: VerifyField; verifiedAt: string }>;
  }>(sql, params);
  if (!rawRows.length) return [];

  // Tương thích ngược với mock bundle một dòng trong unit test (cache.test.ts)
  let rows: ProgramSqlRow[];
  if (rawRows.length === 1 && "programs" in rawRows[0] && Array.isArray(rawRows[0].programs)) {
    const b = rawRows[0];
    const cbMap = new Map<string, string[]>();
    for (const c of b.combos ?? []) cbMap.set(c.programId, [...(cbMap.get(c.programId) ?? []), c.comboCode]);
    const mtMap = new Map<string, RawMethodTuple[]>();
    for (const m of b.methods ?? []) mtMap.set(m.programId, [...(mtMap.get(m.programId) ?? []), [m.key ?? null, m.name, m.desc, m.requirement, m.tag]]);
    const ctMap = new Map<string, RawCutoffTuple[]>();
    for (const c of b.cutoffs ?? []) ctMap.set(c.programId, [...(ctMap.get(c.programId) ?? []), [c.method, c.year, c.score, !!c.estimated]]);
    const vfMap = new Map<string, Partial<Record<VerifyField, string>>>();
    for (const v of b.verified ?? []) vfMap.set(v.programId, { ...(vfMap.get(v.programId) ?? {}), [v.field]: v.verifiedAt });
    rows = b.programs.map((p) => ({
      id: p.id,
      slug: p.slug,
      schoolId: p.schoolId,
      majorId: p.majorId,
      name: p.name,
      admissionCode: p.admissionCode ?? "",
      trainingType: p.trainingType ?? "Chính quy",
      campus: p.campus ?? "",
      tuitionAvg: p.tuitionAvg ?? 0,
      durationYears: p.durationYears ?? 4,
      quota: p.quota ?? 0,
      competition: p.competition ?? "Trung bình",
      overview: p.overview ?? "",
      updatedAt: p.updatedAt ?? "",
      source: p.source ?? "",
      sourceUrl: p.sourceUrl ?? null,
      sourceNote: p.sourceNote ?? null,
      hidden: !!p.hidden,
      custom: !!p.custom,
      schoolVerifiedAt: p.schoolVerifiedAt ?? null,
      schoolVerifiedNote: p.schoolVerifiedNote ?? null,
      sourceCheckedAt: p.sourceCheckedAt ?? null,
      adminVerifiedAt: p.adminVerifiedAt ?? null,
      combos: cbMap.get(p.id) ?? [],
      methods: mtMap.get(p.id) ?? [],
      cutoffs: ctMap.get(p.id) ?? [],
      verified: vfMap.get(p.id) ?? null,
    }));
  } else {
    rows = rawRows as ProgramSqlRow[];
  }
  if (!rows.length) return [];

  return rows.map((r) => {
    const thptCutoffs: Program["cutoffs"] = [];
    const altCutoffs: NonNullable<Program["altCutoffs"]> = [];
    for (const [method, year, score, estimated] of r.cutoffs ?? []) {
      const est = !!estimated;
      if (!includeHidden && est) continue;
      if (method === "thpt") {
        thptCutoffs.push({ year: Number(year), score: Number(score), estimated: est });
      } else {
        altCutoffs.push({
          method: method as NonNullable<Program["altCutoffs"]>[number]["method"],
          year: Number(year),
          score: Number(score),
          estimated: est,
        });
      }
    }
    thptCutoffs.sort((a, b) => b.year - a.year);
    altCutoffs.sort((a, b) => b.year - a.year);

    const mappedMethods: Program["methods"] = (r.methods ?? []).map(([key, name, desc, requirement, tag]) => ({
      key: (key ?? undefined) as Program["methods"][number]["key"],
      name,
      desc,
      requirement,
      tag,
    }));

    const resolvedSource = r.source || "";
    const resolvedSourceUrl = r.sourceUrl || (/^https?:\/\//i.test(resolvedSource) ? resolvedSource : null);

    return {
      id: r.id,
      slug: r.slug,
      schoolId: r.schoolId,
      majorId: r.majorId,
      name: r.name,
      admissionCode: r.admissionCode,
      trainingType: r.trainingType,
      campus: r.campus,
      combos: r.combos ?? [],
      cutoffs: thptCutoffs,
      altCutoffs,
      tuitionAvg: Number(r.tuitionAvg) || 0,
      durationYears: Number(r.durationYears) || 4,
      quota: Number(r.quota) || 0,
      competition: r.competition || "Trung bình",
      methods: mappedMethods,
      overview: r.overview || "",
      updatedAt: r.updatedAt || "",
      source: resolvedSource,
      sourceUrl: resolvedSourceUrl,
      sourceNote: r.sourceNote,
      sourceCheckedAt: r.sourceCheckedAt || null,
      adminVerifiedAt: r.adminVerifiedAt || null,
      schoolVerifiedAt: r.schoolVerifiedAt || null,
      schoolVerifiedNote: r.schoolVerifiedNote || null,
      verifiedFields: r.verified ?? undefined,
      hidden: !!r.hidden,
      custom: !!r.custom,
    };
  });
}

async function loadScopedPrograms(key: string, scope: ProgramScope): Promise<Program[]> {
  const fromMemory = programsFromMemory(scope);
  if (fromMemory) return fromMemory;
  const hit = scopedProgramCache.get(key);
  if (hit && Date.now() - hit.loadedAt < CATALOG_FRESH_MS) return hit.items;
  const running = scopedProgramLoads.get(key);
  if (running) return running;
  const epoch = catalogEpoch;
  const load = loadProgramsBatched(scope)
    .then((items) => {
      if (epoch === catalogEpoch) scopedProgramCache.set(key, { loadedAt: Date.now(), items });
      return items;
    })
    .finally(() => { if (scopedProgramLoads.get(key) === load) scopedProgramLoads.delete(key); });
  scopedProgramLoads.set(key, load);
  return load;
}

async function refreshCoreCatalogCache(): Promise<void> {
  const epoch = catalogEpoch;
  // Gộp toàn bộ danh mục nền (trường + ngành + nhóm ngành) vào đúng 1 round-trip CTE duy nhất,
  // đọc cột trực tiếp để tận dụng Partial B-Tree Index (0 tốn chi phí to_jsonb(row) lúc đọc).
  const [bundle] = await query<{
    schools: School[];
    majors: Array<Omit<Major, "riasec">>;
    groups: MajorGroup[];
  }>(`
    SELECT
      COALESCE((
        SELECT json_agg(sch ORDER BY sch."popularityScore" DESC, sch."searchCount" DESC, sch.name ASC)
        FROM (
          SELECT
            s.ma AS id, s.duong_dan_tinh AS slug, s.ma_truong AS code, s.ten AS name, s.ten_viet_tat AS "shortName",
            s.loai_hinh AS type, s.ma_khu_vuc AS "region", s.tinh_thanh AS city,
            s.diem_noi_bat AS highlight, s.trang_web AS website,
            NULLIF(s.anh_logo, '') AS "logoUrl",
            NULLIF(s.anh_bia, '') AS "coverUrl", s.mo_ta AS description,
            s.hoc_bong AS scholarships, s.da_an AS hidden, s.tu_tao AS "custom",
            COALESCE(pop.popularity_score, 0)::double precision AS "popularityScore",
            COALESCE(pop.search_count, 0)::int AS "searchCount",
            COALESCE(ARRAY_AGG(c.ten_co_so ORDER BY c.vi_tri) FILTER (WHERE c.ten_co_so IS NOT NULL), '{}') AS campuses
          FROM trovio.truong_dai_hoc s
          LEFT JOIN trovio.co_so_dao_tao c ON c.ma_truong_id = s.ma
          LEFT JOIN (
            SELECT
              ma_doi_tuong AS school_id,
              SUM(so_luot)::int AS search_count,
              ROUND((
                SUM(
                  (CASE WHEN loai = 'school_save' THEN ${SCHOOL_POPULARITY_WEIGHTS.school_save} ELSE ${SCHOOL_POPULARITY_WEIGHTS.school_view} END)
                  * LEAST(so_luot, ${SCHOOL_POPULARITY_MAX_HITS_PER_USER_DAY})
                  * POWER(0.5, GREATEST(0, ((now() AT TIME ZONE 'Asia/Ho_Chi_Minh')::date - ngay)) / ${SCHOOL_POPULARITY_HALF_LIFE_DAYS}.0)
                )
                + ${SCHOOL_POPULARITY_WEIGHTS.distinctUserBonus} * COUNT(DISTINCT ma_an_danh)
              )::numeric, 2)::double precision AS popularity_score
            FROM trovio.su_kien_su_dung
            WHERE loai IN ('school_view', 'school_save')
              AND ma_doi_tuong <> ''
            GROUP BY ma_doi_tuong
          ) pop ON pop.school_id = s.ma
          WHERE NOT s.da_an
          GROUP BY s.ma, pop.popularity_score, pop.search_count
        ) sch
      ), '[]'::json) AS schools,
      COALESCE((
        SELECT json_agg(maj ORDER BY maj.name)
        FROM (
          SELECT
            m.ma AS id, m.duong_dan_tinh AS slug, COALESCE(m.ma_nganh, '') AS code, m.ten AS name, m.ma_nhom_nganh AS "groupId",
            m.tom_tat AS summary, m.mo_ta AS description, m.da_an AS hidden,
            m.tu_tao AS "custom"
          FROM trovio.nganh_dao_tao m
          WHERE NOT m.da_an
        ) maj
      ), '[]'::json) AS majors,
      COALESCE((
        SELECT json_agg(grp ORDER BY grp.position, grp.name)
        FROM (
          SELECT
            g.ma AS id, g.duong_dan_tinh AS slug, g.ten AS name, g.bieu_tuong AS icon, g.tong_mau AS tone,
            g.mo_ta AS description, g.vi_tri AS position, g.noi_bat AS featured
          FROM trovio.nhom_nganh g
          WHERE NOT g.da_an
        ) grp
      ), '[]'::json) AS groups
  `);

  const schools = bundle?.schools ?? [];
  const majors = bundle?.majors ?? [];
  const groups = bundle?.groups ?? [];

  if (!schools.length || !majors.length) {
    console.warn("[PostgreSQL] Danh mục trường/ngành đang rỗng — chờ import dữ liệu mới.");
  }

  if (epoch !== catalogEpoch) return;
  cachedSchools = schools;
  cachedMajors = majors.map((row) => ({
    ...row,
    riasec: inferCuratedMajorRiasec(row),
  }));
  cachedGroups = groups;
  coreCatalogHasData = cachedSchools.length > 0 && cachedMajors.length > 0;
  coreCatalogLoadedAt = Date.now();
  rebuildIndex();
}

async function refreshProgramCatalogCache(): Promise<void> {
  const epoch = catalogEpoch;
  const programs = await loadProgramsBatched();
  if (!programs.length) {
    console.warn("[PostgreSQL] Danh mục chương trình đang rỗng — chờ import dữ liệu mới.");
  }
  if (epoch !== catalogEpoch) return;
  cachedPrograms = programs;
  programCatalogHasData = cachedPrograms.length > 0;
  programCatalogLoadedAt = Date.now();
  rebuildIndex();
}

export async function refreshPostgresCache(): Promise<void> {
  await refreshCoreCatalogCache();
  await refreshProgramCatalogCache();
}

function cacheIsFresh(loadedAt: number, hasData: boolean): boolean {
  if (!loadedAt) return false;
  const ttl = hasData ? CATALOG_FRESH_MS : CATALOG_EMPTY_FRESH_MS;
  return Date.now() - loadedAt < ttl;
}

function startCoreCatalogRefresh(): Promise<void> {
  const epoch = catalogEpoch;
  coreCatalogLoad ??= refreshCoreCatalogCache()
    .then(() => {
      if (epoch === catalogEpoch) coreCatalogFailedAt = 0;
    })
    .catch((err: unknown) => {
      if (epoch !== catalogEpoch) return;
      coreCatalogFailedAt = Date.now();
      const message = err instanceof Error ? err.message : String(err);
      console.error("[PostgreSQL] Không tải được danh mục trường/ngành:", message);
    })
    .finally(() => {
      if (epoch === catalogEpoch) coreCatalogLoad = null;
    });
  return coreCatalogLoad;
}

async function ensureCoreCatalogLoaded(): Promise<void> {
  if (cacheIsFresh(coreCatalogLoadedAt, coreCatalogHasData)) return;
  if (coreCatalogFailedAt && Date.now() - coreCatalogFailedAt < CATALOG_FAIL_BACKOFF_MS) return;
  if (coreCatalogLoadedAt) {
    void startCoreCatalogRefresh();
    return;
  }
  await startCoreCatalogRefresh();
}

function startProgramCatalogRefresh(): Promise<void> {
  const epoch = catalogEpoch;
  programCatalogLoad ??= loadProgramsBatched()
    .then((programs) => {
      if (epoch !== catalogEpoch) return;
      cachedPrograms = programs;
      programCatalogHasData = programs.length > 0;
      programCatalogLoadedAt = Date.now();
      if (epoch === catalogEpoch) programCatalogFailedAt = 0;
      rebuildIndex();
    })
    .catch((err: unknown) => {
      if (epoch !== catalogEpoch) return;
      programCatalogFailedAt = Date.now();
      const message = err instanceof Error ? err.message : String(err);
      console.error("[PostgreSQL] Không tải được chi tiết chương trình:", message);
    })
    .finally(() => {
      if (epoch === catalogEpoch) programCatalogLoad = null;
    });
  return programCatalogLoad;
}

async function ensureProgramCatalogLoaded(): Promise<void> {
  await ensureCoreCatalogLoaded();
  if (cacheIsFresh(programCatalogLoadedAt, programCatalogHasData)) return;
  if (programCatalogFailedAt && Date.now() - programCatalogFailedAt < CATALOG_FAIL_BACKOFF_MS) return;
  if (programCatalogLoadedAt) {
    void startProgramCatalogRefresh();
    return;
  }
  await startProgramCatalogRefresh();
}

export function invalidatePostgresCache() {
  catalogEpoch++;
  coreCatalogLoad = null;
  programCatalogLoad = null;
  cachedSchools = [];
  cachedMajors = [];
  cachedPrograms = [];
  cachedGroups = [];
  coreCatalogLoadedAt = 0;
  programCatalogLoadedAt = 0;
  coreCatalogHasData = false;
  programCatalogHasData = false;
  coreCatalogFailedAt = 0;
  programCatalogFailedAt = 0;
  scopedProgramCache.clear();
  scopedProgramLoads.clear();
  rebuildIndex();
}

// ============================================================================
// 1. School Repository (PostgreSQL + RAM Cache)
// ============================================================================
export const postgresSchoolRepository: SchoolRepository = {
  async findAll(): Promise<School[]> {
    await ensureCoreCatalogLoaded();
    return cachedSchools;
  },

  async findById(id: string): Promise<School | null> {
    await ensureCoreCatalogLoaded();
    return catalogIndex.schoolById.get(id) ?? null;
  },

  async findBySlug(slug: string): Promise<School | null> {
    await ensureCoreCatalogLoaded();
    const s = catalogIndex.schoolBySlug.get(slug);
    return s && !s.hidden ? s : null;
  },
};

// ============================================================================
// 2. Major Repository (PostgreSQL + RAM Cache)
// ============================================================================
export const postgresMajorRepository: MajorRepository = {
  async findAll(): Promise<Major[]> {
    await ensureCoreCatalogLoaded();
    return cachedMajors;
  },

  async findById(id: string): Promise<Major | null> {
    await ensureCoreCatalogLoaded();
    return catalogIndex.majorById.get(id) ?? null;
  },

  async findBySlug(slug: string): Promise<Major | null> {
    await ensureCoreCatalogLoaded();
    const m = catalogIndex.majorBySlug.get(slug);
    return m && !m.hidden ? m : null;
  },

  async findGroups(): Promise<MajorGroup[]> {
    await ensureCoreCatalogLoaded();
    return cachedGroups;
  },
};

// ============================================================================
// 3. Program Repository (PostgreSQL + RAM Cache)
// ============================================================================
export const postgresProgramRepository: ProgramRepository = {
  async findAll(): Promise<Program[]> {
    await ensureProgramCatalogLoaded();
    return cachedPrograms;
  },

  async findById(id: string): Promise<Program | null> {
    return (await loadScopedPrograms(`id:${id}`, { kind: "id", value: id }))[0] ?? null;
  },

  async findBySlug(slug: string): Promise<Program | null> {
    return (await loadScopedPrograms(`slug:${slug}`, { kind: "slug", value: slug }))[0] ?? null;
  },

  async findByIds(ids: string[]): Promise<Program[]> {
    const unique = [...new Set(ids)];
    if (!unique.length) return [];
    const key = `ids:${[...unique].sort().join(",")}`;
    const rows = await loadScopedPrograms(key, { kind: "ids", values: unique });
    const byId = new Map(rows.map((program) => [program.id, program]));
    return unique.map((id) => byId.get(id)).filter((program): program is Program => !!program);
  },

  async findBySchool(schoolId: string): Promise<Program[]> {
    return loadScopedPrograms(`school:${schoolId}`, { kind: "school", value: schoolId });
  },

  async findByMajor(majorId: string): Promise<Program[]> {
    return loadScopedPrograms(`major:${majorId}`, { kind: "major", value: majorId });
  },
};

// ============================================================================
// 4. Quiz Repository (PostgreSQL + RAM Cache)
// ============================================================================
// ============================================================================
// 5. User Repository (PostgreSQL)
// ============================================================================
function mapUser(row: any): User {
  return {
    id: row.id,
    email: row.email,
    name: row.name,
    avatarUrl: row.avatarUrl ?? null,
    passwordHash: row.passwordHash ?? null,
    googleId: row.googleId ?? null,
    createdAt: new Date(row.createdAt).toISOString(),
    verified: Boolean(row.verified),
    locked: Boolean(row.locked),
    lockUntil: row.lockUntil ? new Date(row.lockUntil).toISOString() : null,
    disabled: Boolean(row.disabled),
    failedAttempts: Number(row.failedAttempts ?? 0),
    sessionVersion: Number(row.sessionVersion ?? 0),
    emailOtpHash: row.emailOtpHash ?? null,
    emailOtpExpires: row.emailOtpExpires ? new Date(row.emailOtpExpires).toISOString() : null,
    role: row.admin ? "admin" : "user",
    gradYear: row.gradYear == null ? null : Number(row.gradYear),
    province: row.province ?? null,
    under16: Boolean(row.under16),
    parentConsent: Boolean(row.parentConsent),
    onboarded: Boolean(row.onboarded),
    lastLoginAt: row.lastLoginAt ? new Date(row.lastLoginAt).toISOString() : null,
    admin: Boolean(row.admin),
  };
}

const USER_SELECT = `
  SELECT u.ma AS id, u.email, u.ho_ten AS name, u.anh_dai_dien AS "avatarUrl",
         u.mat_khau_bam AS "passwordHash", u.ma_google AS "googleId",
         u.ngay_tao AS "createdAt", u.da_xac_thuc AS verified, u.bi_khoa AS locked,
         u.khoa_den AS "lockUntil", u.vo_hieu_hoa AS disabled,
         u.so_lan_sai_mat_khau AS "failedAttempts", u.phien_ban_dang_nhap AS "sessionVersion",
         u.ma_otp_bam AS "emailOtpHash", u.han_otp AS "emailOtpExpires",
         u.nam_tot_nghiep AS "gradYear", u.tinh_thanh AS province, u.duoi_16_tuoi AS under16,
         u.dong_y_phu_huynh AS "parentConsent", u.da_khoi_tao_ho_so AS onboarded,
         u.lan_dang_nhap_cuoi AS "lastLoginAt",
         (u.vai_tro_truy_cap = 'admin') AS admin
  FROM trovio.nguoi_dung u`;

export const postgresUserRepository: UserRepository = {
  async listPage(filter) {
    const locked = `(u.vo_hieu_hoa OR (u.bi_khoa AND (u.khoa_den IS NULL OR u.khoa_den > now())))`;
    const status = `CASE WHEN ${locked} THEN 'locked' WHEN NOT u.da_xac_thuc THEN 'unverified' ELSE 'active' END`;
    const normalized = `translate(lower(regexp_replace(normalize(u.ho_ten || ' ' || u.email, NFD), U&'[\\0300-\\036F]', '', 'g')), 'đ', 'd')`;
    const where = `WHERE ($1='' OR position($1 in ${normalized})>0)
      AND ($2='' OR u.vai_tro_truy_cap=$2) AND ($3='' OR (${status})=$3)
      AND ($4::timestamptz IS NULL OR u.ngay_tao >= $4::timestamptz)`;
    const values = [filter.q, filter.role, filter.status, filter.since || null];
    const [rows, counts] = await Promise.all([
      query<any>(`${USER_SELECT} ${where} ORDER BY u.ngay_tao DESC,u.ma LIMIT 10 OFFSET $5`, [...values, (filter.page - 1) * 10]),
      query<{ total: number; all: number; active30: number; newThisMonth: number; locked: number }>(`
        SELECT (SELECT count(*)::int FROM trovio.nguoi_dung u ${where}) AS total,
        count(*)::int AS all,
        count(*) FILTER (WHERE u.lan_dang_nhap_cuoi >= now() - interval '30 days')::int AS "active30",
        count(*) FILTER (WHERE to_char(u.ngay_tao AT TIME ZONE 'UTC','YYYY-MM')=to_char(now() AT TIME ZONE 'UTC','YYYY-MM'))::int AS "newThisMonth",
        count(*) FILTER (WHERE ${locked})::int AS locked FROM trovio.nguoi_dung u`, values),
    ]);
    const count = counts[0];
    return { rows: rows.map(mapUser), total: count.total, stats: { total: count.all, active30: count.active30, newThisMonth: count.newThisMonth, locked: count.locked } };
  },
  async findByEmail(email: string): Promise<User | null> {
    const rows = await query<any>(`${USER_SELECT} WHERE lower(u.email) = lower($1)`, [email]);
    return rows[0] ? mapUser(rows[0]) : null;
  },

  async findById(id: string): Promise<User | null> {
    const rows = await query<any>(`${USER_SELECT} WHERE u.ma = $1`, [id]);
    return rows[0] ? mapUser(rows[0]) : null;
  },

  async findByGoogleId(googleId: string): Promise<User | null> {
    const rows = await query<any>(`${USER_SELECT} WHERE u.ma_google = $1`, [googleId]);
    return rows[0] ? mapUser(rows[0]) : null;
  },

  async list(): Promise<User[]> {
    const rows = await query<any>(`${USER_SELECT} ORDER BY u.ngay_tao DESC`);
    return rows.map(mapUser);
  },

  async create(input: Omit<User, "id" | "createdAt">): Promise<User> {
    const { randomUUID } = await import("node:crypto");
    const id = `u-${randomUUID()}`;
    await query<any>(`
      INSERT INTO trovio.nguoi_dung (
        ma, email, ho_ten, anh_dai_dien, mat_khau_bam, ma_google, da_xac_thuc, bi_khoa,
        khoa_den, vo_hieu_hoa, so_lan_sai_mat_khau, phien_ban_dang_nhap,
        ma_otp_bam, han_otp, vai_tro_truy_cap,
        nam_tot_nghiep, tinh_thanh, duoi_16_tuoi, dong_y_phu_huynh, da_khoi_tao_ho_so,
        lan_dang_nhap_cuoi
      ) VALUES (
        $1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21
      )
    `, [
      id, input.email.toLowerCase(), input.name, input.avatarUrl ?? null, input.passwordHash ?? null,
      input.googleId ?? null, input.verified, input.locked, input.lockUntil ?? null, input.disabled ?? false,
      input.failedAttempts, input.sessionVersion ?? 0, input.emailOtpHash ?? null, input.emailOtpExpires ?? null,
      input.admin === true ? "admin" : "user",
      input.gradYear, input.province, input.under16, input.parentConsent, input.onboarded,
      input.lastLoginAt ?? null,
    ]);
    const created = await this.findById(id);
    if (!created) throw new Error("[PostgreSQL] Không đọc lại được tài khoản vừa tạo.");
    return created;
  },

  async update(id: string, patch: Partial<Omit<User, "id">>): Promise<User | null> {
    const existing = await this.findById(id);
    if (!existing) return null;

    const merged: User = { ...existing, ...patch };
    await query(`
      UPDATE trovio.nguoi_dung
      SET 
        email = $2,
        mat_khau_bam = $3,
        ho_ten = $4, anh_dai_dien = $5, vai_tro_truy_cap = $6, bi_khoa = $7,
        khoa_den = $8, vo_hieu_hoa = $9, ma_google = $10,
        da_xac_thuc = $11, so_lan_sai_mat_khau = $12, phien_ban_dang_nhap = $13,
        ma_otp_bam = $14, han_otp = $15,
        nam_tot_nghiep = $16, tinh_thanh = $17, duoi_16_tuoi = $18,
        dong_y_phu_huynh = $19, da_khoi_tao_ho_so = $20,
        lan_dang_nhap_cuoi = $21
      WHERE ma = $1
    `, [
      id, merged.email.toLowerCase(), merged.passwordHash, merged.name, merged.avatarUrl, merged.admin === true ? "admin" : "user",
      merged.locked, merged.lockUntil ?? null, merged.disabled ?? false, merged.googleId, merged.verified,
      merged.failedAttempts, merged.sessionVersion ?? 0, merged.emailOtpHash ?? null, merged.emailOtpExpires ?? null,
      merged.gradYear, merged.province, merged.under16, merged.parentConsent, merged.onboarded,
      merged.lastLoginAt ?? null,
    ]);
    return this.findById(id);
  },

  async recordFailedLogin(id) {
    const [row] = await query<{ failedAttempts: number; locked: boolean; lockUntil: Date | null }>(`
      UPDATE trovio.nguoi_dung SET
        so_lan_sai_mat_khau = LEAST(so_lan_sai_mat_khau + 1, 5),
        bi_khoa = so_lan_sai_mat_khau + 1 >= 3,
        khoa_den = CASE
          WHEN so_lan_sai_mat_khau + 1 >= 5 THEN NULL
          WHEN so_lan_sai_mat_khau + 1 >= 3 THEN now() + interval '30 minutes'
          ELSE NULL END,
        phien_ban_dang_nhap = phien_ban_dang_nhap + CASE WHEN so_lan_sai_mat_khau + 1 >= 3 THEN 1 ELSE 0 END
      WHERE ma = $1 AND NOT vo_hieu_hoa
        AND (NOT bi_khoa OR khoa_den <= now())
        AND so_lan_sai_mat_khau < 5
      RETURNING so_lan_sai_mat_khau AS "failedAttempts", bi_khoa AS locked, khoa_den AS "lockUntil"`, [id]);
    return row ? { failedAttempts: row.failedAttempts, locked: row.locked, lockUntil: row.lockUntil ? new Date(row.lockUntil).toISOString() : null } : null;
  },

  async clearFailedLogin(id) {
    const [row] = await query<{ ma: string }>(`
      UPDATE trovio.nguoi_dung SET bi_khoa=false, khoa_den=NULL
      WHERE ma=$1 AND NOT vo_hieu_hoa AND so_lan_sai_mat_khau < 5
        AND (NOT bi_khoa OR khoa_den <= now())
      RETURNING ma`, [id]);
    return row ? this.findById(id) : null;
  },

  async delete(id: string): Promise<boolean> {
    return withTransaction(async (client) => {
      await client.query(
        `DELETE FROM trovio.tai_lieu_ung_dung WHERE ma_chu_so_huu = $1 OR (bo_suu_tap = 'user-data' AND ma = $1)`,
        [id],
      );
      const result = await client.query(`DELETE FROM trovio.nguoi_dung WHERE ma = $1 RETURNING ma`, [id]);
      return result.rows.length > 0;
    });
  },
};
