/**
 * Idempotent SQL importer cho dữ liệu O*NET 31.0 (923 nghề Scale ID = OI + tên tiếng Việt).
 * Toàn bộ dữ liệu được lưu và nạp trực tiếp từ SQL chuẩn (`database/07_onet_riasec_standardization.sql`),
 * hoàn toàn không dùng file JSON làm kho dữ liệu.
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

async function main() {
  if (!process.env.DATABASE_URL) {
    throw new Error("Thiếu DATABASE_URL trong .env.local");
  }

  const sqlPath = path.resolve("database", "07_onet_riasec_standardization.sql");
  const fullSql = fs.readFileSync(sqlPath, "utf8");

  const client = new Client({
    ...databaseConnection(process.env.DATABASE_URL),
    connectionTimeoutMillis: 20000,
  });

  await client.connect();
  try {
    await client.query("BEGIN");
    await client.query(fullSql);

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
    console.log("[onet:seed] Nạp thành công từ 07_onet_riasec_standardization.sql:", summary.rows[0]);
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
