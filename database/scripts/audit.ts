import { config } from "dotenv";
import { Client } from "pg";
import { databaseConnection } from "../tls";
import { saveStagingEntry, closeStaging } from "../staging";

config({ path: ".env.local", quiet: true });
const client = new Client({ ...(process.env.DATABASE_URL ? databaseConnection(process.env.DATABASE_URL) : {}), connectionTimeoutMillis: 15000 });
async function main() {
  await client.connect();
  await client.query("BEGIN READ ONLY");
  try {
    const checks: Record<string, string> = {
      tables: `SELECT relname AS name, n_live_tup AS estimated_rows FROM pg_stat_user_tables WHERE schemaname='trovio' ORDER BY relname`,
      migrations: `SELECT ten AS name FROM trovio.lich_su_migration ORDER BY ten`,
      constraints: `SELECT c.conrelid::regclass::text AS table_name, c.conname AS name, pg_get_constraintdef(c.oid) AS definition FROM pg_constraint c JOIN pg_namespace n ON n.oid=c.connamespace WHERE n.nspname='trovio' AND c.conrelid IN ('trovio.truong_dai_hoc'::regclass,'trovio.nganh_dao_tao'::regclass,'trovio.chuong_trinh_dao_tao'::regclass,'trovio.tai_lieu_ung_dung'::regclass) ORDER BY 1,2`,
      indexes: `SELECT tablename, indexname, indexdef FROM pg_indexes WHERE schemaname='trovio' AND tablename IN ('truong_dai_hoc','nganh_dao_tao','chuong_trinh_dao_tao','tai_lieu_ung_dung','nguoi_dung') ORDER BY 1,2`,
      catalogCounts: `SELECT (SELECT count(*) FROM trovio.truong_dai_hoc) AS schools, (SELECT count(*) FROM trovio.nganh_dao_tao) AS majors, (SELECT count(*) FROM trovio.chuong_trinh_dao_tao) AS programs, (SELECT count(*) FROM trovio.diem_chuan) AS cutoffs`,
      documents: `SELECT bo_suu_tap AS collection, count(*) AS count, count(*) FILTER (WHERE noi_dung ? 'id' AND noi_dung->>'id' <> ma) AS mismatched_ids FROM trovio.tai_lieu_ung_dung GROUP BY bo_suu_tap ORDER BY bo_suu_tap`,
      duplicateSchoolCodes: `SELECT upper(btrim(ma_truong)) AS code, array_agg(ma ORDER BY ma) AS ids FROM trovio.truong_dai_hoc GROUP BY 1 HAVING count(*)>1`,
      duplicateMajorCodes: `SELECT upper(btrim(ma_nganh)) AS code, array_agg(ma ORDER BY ma) AS ids FROM trovio.nganh_dao_tao WHERE ma_nganh IS NOT NULL GROUP BY 1 HAVING count(*)>1`,
      nonstandardMajorCodes: `SELECT count(*) AS count FROM trovio.nganh_dao_tao WHERE ma_nganh !~ '^[0-9]{7}$' OR ma_nganh LIKE '799%'`,
      duplicateProgramCodes: `SELECT ma_truong_id, upper(btrim(ma_xet_tuyen)) AS code, array_agg(ma ORDER BY ma) AS ids FROM trovio.chuong_trinh_dao_tao GROUP BY 1,2 HAVING count(*)>1`,
      duplicateProgramNames: `SELECT ma_truong_id, lower(btrim(ten)) AS name, array_agg(ma ORDER BY ma) AS ids FROM trovio.chuong_trinh_dao_tao GROUP BY 1,2 HAVING count(*)>1`,
      orphanPatches: `SELECT count(*) AS count FROM trovio.tai_lieu_ung_dung d LEFT JOIN trovio.chuong_trinh_dao_tao p ON p.ma=d.ma WHERE d.bo_suu_tap='program-patch' AND p.ma IS NULL`,
      patchKeys: `SELECT key, count(*) FROM trovio.tai_lieu_ung_dung d, LATERAL jsonb_object_keys(d.noi_dung) key WHERE d.bo_suu_tap='program-patch' GROUP BY key ORDER BY key`,
      orphanOwnedDocuments: `SELECT d.bo_suu_tap AS collection, count(*) AS count FROM trovio.tai_lieu_ung_dung d LEFT JOIN trovio.nguoi_dung u ON u.ma=d.ma_chu_so_huu WHERE d.ma_chu_so_huu IS NOT NULL AND u.ma IS NULL GROUP BY d.bo_suu_tap`,
      invalidConstraints: `SELECT c.conrelid::regclass::text AS table_name, c.conname AS name FROM pg_constraint c JOIN pg_namespace n ON n.oid=c.connamespace WHERE n.nspname='trovio' AND NOT c.convalidated ORDER BY 1,2`,
      invalidIndexes: `SELECT c.oid::regclass::text AS name FROM pg_index i JOIN pg_class c ON c.oid=i.indexrelid JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='trovio' AND (NOT i.indisvalid OR NOT i.indisready) ORDER BY 1`,
      orphanProgramYearActors: `SELECT count(*) AS count FROM trovio.du_lieu_tuyen_sinh_theo_nam y LEFT JOIN trovio.nguoi_dung u ON u.ma=y.nguoi_cap_nhat WHERE y.nguoi_cap_nhat IS NOT NULL AND u.ma IS NULL`,
      orphanAiSourceActors: `SELECT count(*) AS count FROM trovio.nguon_du_lieu_ai a LEFT JOIN trovio.nguoi_dung u ON u.ma=a.nguoi_tao WHERE a.nguoi_tao IS NOT NULL AND u.ma IS NULL`,
      programExamples: `SELECT ma, ma_truong_id, ma_nganh_id, ma_xet_tuyen, ten, co_so, he_dao_tao FROM trovio.chuong_trinh_dao_tao ORDER BY ma LIMIT 15`,
      majorExamples: `SELECT ma, ma_nganh, ten FROM trovio.nganh_dao_tao WHERE ma_nganh LIKE '799%' OR ma_nganh !~ '^[0-9]{7}$' ORDER BY ma_nganh LIMIT 20`,
    };
    const report: Record<string, unknown> = { checkedAt: new Date().toISOString() };
    for (const [name, sql] of Object.entries(checks)) report[name] = (await client.query(sql)).rows;
    await saveStagingEntry("database-audits", String(report.checkedAt), report);
    const summary = { checkedAt: report.checkedAt, counts: report.catalogCounts,
      duplicateSchoolCodes: (report.duplicateSchoolCodes as unknown[]).length,
      duplicateMajorCodes: (report.duplicateMajorCodes as unknown[]).length,
      duplicateProgramCodes: (report.duplicateProgramCodes as unknown[]).length,
      nonstandardMajorCodes: Number((report.nonstandardMajorCodes as { count: string }[])[0]?.count ?? 0),
      orphanPatches: Number((report.orphanPatches as { count: string }[])[0]?.count ?? 0),
      invalidConstraints: (report.invalidConstraints as unknown[]).length,
      invalidIndexes: (report.invalidIndexes as unknown[]).length,
      orphanProgramYearActors: Number((report.orphanProgramYearActors as { count: string }[])[0]?.count ?? 0),
      orphanAiSourceActors: Number((report.orphanAiSourceActors as { count: string }[])[0]?.count ?? 0),
      reportId: String(report.checkedAt),
    };
    console.log(JSON.stringify(summary, null, 2));
    if (Object.entries(summary).some(([key, value]) => !["checkedAt", "counts", "reportId"].includes(key) && Number(value) > 0)) {
      throw new Error("Database integrity audit failed; review the non-zero checks above.");
    }
  } finally {
    await client.query("ROLLBACK");
    await client.end();
  }
}
main().catch((error) => { console.error(error.message); process.exitCode = 1; }).finally(closeStaging);
