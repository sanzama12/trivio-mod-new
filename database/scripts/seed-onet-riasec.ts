/**
 * Idempotent SQL importer cho dữ liệu O*NET 31.0 (923 nghề Scale ID = OI + ánh xạ ngành Việt Nam).
 * Đọc trực tiếp từ kiến trúc 3 file SQL chuẩn (`01_schema_logic_algorithms.sql` + `02_reference_schools_majors.sql`).
 */
import { config } from "dotenv";
import fs from "node:fs";
import path from "node:path";
import { Client } from "pg";
import { databaseConnection } from "../tls";

config({ path: path.resolve(".env.local"), quiet: true });

export interface OnetOccupationSeed {
  code: string;
  titleEn: string;
  descriptionEn: string;
  scores: { R: number; I: number; A: number; S: number; E: number; C: number };
  jobZone: number | null;
  highPointCodes: string[];
  dateUpdated: string | null;
}

const SOC_RE = /^[0-9]{2}-[0-9]{4}\.[0-9]{2}$/;
const RIASEC_KEYS = ["R", "I", "A", "S", "E", "C"] as const;

export function validateOnetOccupationSeed(occ: OnetOccupationSeed, min = 1, max = 7): string | null {
  if (!SOC_RE.test(occ.code)) return `Invalid O*NET-SOC code: ${occ.code}`;
  if (!occ.titleEn?.trim()) return `Missing titleEn for ${occ.code}`;
  for (const key of RIASEC_KEYS) {
    const value = occ.scores?.[key];
    if (typeof value !== "number" || !Number.isFinite(value) || value < min || value > max) {
      return `Invalid OI score ${key}=${String(value)} for ${occ.code}`;
    }
  }
  if (occ.jobZone !== null && (!Number.isInteger(occ.jobZone) || occ.jobZone < 1 || occ.jobZone > 5)) {
    return `Invalid jobZone ${String(occ.jobZone)} for ${occ.code}`;
  }
  return null;
}

function extractTableSection(file2Sql: string, tableName: string): string {
  const headerRe = new RegExp(`-- Bảng: trovio\\.${tableName} \\(\\d+ dòng\\)`);
  const match = headerRe.exec(file2Sql);
  if (!match) return "";
  const after = file2Sql.slice(match.index);
  const nextIdx = after.indexOf("\n-- Bảng: ", 10);
  const commitIdx = after.indexOf("\nCOMMIT;");
  const end = nextIdx >= 0 ? nextIdx : commitIdx >= 0 ? commitIdx : after.length;
  return after.slice(0, end);
}

async function main() {
  if (!process.env.DATABASE_URL) {
    throw new Error("Thiếu DATABASE_URL trong .env.local");
  }

  const schemaSql = fs.readFileSync(path.resolve("database", "01_schema_logic_algorithms.sql"), "utf8");
  const file2Sql = fs.readFileSync(path.resolve("database", "02_reference_schools_majors.sql"), "utf8");
  const onetSql = [
    extractTableSection(file2Sql, "nghe_nghiep_onet"),
    extractTableSection(file2Sql, "lien_ket_nganh_nghe"),
  ]
    .filter(Boolean)
    .join("\n");

  const client = new Client({
    ...databaseConnection(process.env.DATABASE_URL),
    connectionTimeoutMillis: 20000,
  });

  await client.connect();
  try {
    await client.query("BEGIN");
    await client.query(schemaSql);
    if (onetSql) await client.query(onetSql);

    const summary = await client.query<{
      occ_count: string;
      vi_title_count: string;
      link_count: string;
      verified_major_count: string;
      total_visible_majors: string;
    }>(`
      SELECT
        (SELECT count(*)::text FROM trovio.nghe_nghiep_onet) AS occ_count,
        (SELECT count(*)::text FROM trovio.nghe_nghiep_onet WHERE ten_tieng_viet IS NOT NULL AND btrim(ten_tieng_viet) <> '') AS vi_title_count,
        (SELECT count(*)::text FROM trovio.lien_ket_nganh_nghe WHERE trang_thai_xac_minh = 'verified') AS link_count,
        (SELECT count(DISTINCT ma_nganh_id)::text FROM trovio.lien_ket_nganh_nghe WHERE trang_thai_xac_minh = 'verified') AS verified_major_count,
        (SELECT count(*)::text FROM trovio.nganh_dao_tao WHERE NOT da_an) AS total_visible_majors
    `);

    await client.query("COMMIT");
    console.log("[onet:seed] Nạp thành công từ 02_reference_schools_majors.sql:", summary.rows[0]);
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    await client.end();
  }
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === path.resolve(import.meta.filename ?? "");
if (isMain) {
  main().catch((error) => {
    console.error("[onet:seed] Failed:", error);
    process.exitCode = 1;
  });
}
