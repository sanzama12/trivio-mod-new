/**
 * Idempotent importer cho dữ liệu O*NET 31.0 và bảng liên kết ngành Việt Nam – nghề O*NET.
 * - Áp dụng DDL không phá hủy từ `database/07_onet_riasec_standardization.sql`.
 * - Nạp 923 nghề nghiệp O*NET 31.0 (Scale ID = OI, đủ 6 điểm trong [1, 7]).
 * - Nạp danh sách liên kết ngành–nghề đã đối chiếu (không tạo bản ghi trùng lặp khi chạy lại).
 * - Khớp ngành theo mã ngành 7 chữ số Bộ GD&ĐT (fallback theo `majorId` nếu mã ngành trùng).
 */
import { config } from "dotenv";
import fs from "node:fs";
import path from "node:path";
import { Client } from "pg";
import { databaseConnection } from "../tls";

config({ path: path.resolve(".env.local"), quiet: true });

interface OnetOccupationSeed {
  code: string;
  titleEn: string;
  descriptionEn: string;
  scores: { R: number; I: number; A: number; S: number; E: number; C: number };
  jobZone: number | null;
  highPointCodes: string[];
  dateUpdated: string | null;
}

interface OnetOccupationsFile {
  version: string;
  scaleIdUsed: string;
  scaleRange: { min: number; max: number };
  occupations: OnetOccupationSeed[];
}

interface MajorMappingEntry {
  majorId: string;
  moetCode: string;
  majorName: string;
  onetSocCode: string;
  onetTitleEn: string;
  relationType: "direct" | "extended";
  cipRefs: string[];
  evidence: string;
  verificationStatus: "verified" | "draft" | "rejected";
}

interface MajorMappingFile {
  version: string;
  onetDataVersion: string;
  mappings: MajorMappingEntry[];
}

interface ViTitlesFile {
  titles: Record<string, string>;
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

  const dbRoot = path.resolve("database");
  const ddlPath = path.join(dbRoot, "07_onet_riasec_standardization.sql");
  const onetPath = path.join(dbRoot, "data", "onet-31.0-occupations.json");
  const viTitlesPath = path.join(dbRoot, "data", "onet-31.0-vi-titles.json");
  const mappingPath = path.join(dbRoot, "data", "vn-major-onet-mapping.v1.json");

  const ddlSql = fs.readFileSync(ddlPath, "utf8");
  const onetFile = JSON.parse(fs.readFileSync(onetPath, "utf8")) as OnetOccupationsFile;
  const viTitlesFile = JSON.parse(fs.readFileSync(viTitlesPath, "utf8")) as ViTitlesFile;
  const mappingFile = JSON.parse(fs.readFileSync(mappingPath, "utf8")) as MajorMappingFile;

  if (onetFile.scaleIdUsed !== "OI") {
    throw new Error(`O*NET dataset must use Scale ID = OI, got ${onetFile.scaleIdUsed}`);
  }

  const seenSoc = new Set<string>();
  for (const occ of onetFile.occupations) {
    if (seenSoc.has(occ.code)) throw new Error(`Duplicate O*NET-SOC in dataset: ${occ.code}`);
    seenSoc.add(occ.code);
    const err = validateOnetOccupationSeed(occ, onetFile.scaleRange.min, onetFile.scaleRange.max);
    if (err) throw new Error(err);
  }

  const client = new Client({
    ...databaseConnection(process.env.DATABASE_URL),
    connectionTimeoutMillis: 15000,
  });

  await client.connect();
  try {
    await client.query("BEGIN");
    await client.query(ddlSql);

    // 1. Upsert O*NET 31.0 occupations in bulk (idempotent, zero duplicates)
    const occPayload = onetFile.occupations.map((occ) => ({
      ma_onet_soc: occ.code,
      ten_tieng_anh: occ.titleEn,
      ten_tieng_viet: viTitlesFile.titles[occ.code] ?? null,
      mo_ta_tieng_anh: occ.descriptionEn,
      diem_r: occ.scores.R,
      diem_i: occ.scores.I,
      diem_a: occ.scores.A,
      diem_s: occ.scores.S,
      diem_e: occ.scores.E,
      diem_c: occ.scores.C,
      job_zone: occ.jobZone,
      high_point_codes: occ.highPointCodes,
      phien_ban_du_lieu: onetFile.version,
      ngay_cap_nhat_goc: occ.dateUpdated,
    }));

    await client.query(
      `INSERT INTO trovio.nghe_nghiep_onet (
         ma_onet_soc, ten_tieng_anh, ten_tieng_viet, mo_ta_tieng_anh,
         diem_r, diem_i, diem_a, diem_s, diem_e, diem_c,
         job_zone, high_point_codes, phien_ban_du_lieu, ngay_cap_nhat_goc
       )
       SELECT
         r.ma_onet_soc, r.ten_tieng_anh, r.ten_tieng_viet, r.mo_ta_tieng_anh,
         r.diem_r, r.diem_i, r.diem_a, r.diem_s, r.diem_e, r.diem_c,
         r.job_zone, r.high_point_codes, r.phien_ban_du_lieu, r.ngay_cap_nhat_goc
       FROM jsonb_to_recordset($1::jsonb) AS r(
         ma_onet_soc text,
         ten_tieng_anh text,
         ten_tieng_viet text,
         mo_ta_tieng_anh text,
         diem_r numeric,
         diem_i numeric,
         diem_a numeric,
         diem_s numeric,
         diem_e numeric,
         diem_c numeric,
         job_zone smallint,
         high_point_codes text[],
         phien_ban_du_lieu text,
         ngay_cap_nhat_goc text
       )
       ON CONFLICT (ma_onet_soc) DO UPDATE SET
         ten_tieng_anh = EXCLUDED.ten_tieng_anh,
         ten_tieng_viet = COALESCE(EXCLUDED.ten_tieng_viet, trovio.nghe_nghiep_onet.ten_tieng_viet),
         mo_ta_tieng_anh = EXCLUDED.mo_ta_tieng_anh,
         diem_r = EXCLUDED.diem_r,
         diem_i = EXCLUDED.diem_i,
         diem_a = EXCLUDED.diem_a,
         diem_s = EXCLUDED.diem_s,
         diem_e = EXCLUDED.diem_e,
         diem_c = EXCLUDED.diem_c,
         job_zone = EXCLUDED.job_zone,
         high_point_codes = EXCLUDED.high_point_codes,
         phien_ban_du_lieu = EXCLUDED.phien_ban_du_lieu,
         ngay_cap_nhat_goc = EXCLUDED.ngay_cap_nhat_goc,
         ngay_cap_nhat = now()`,
      [JSON.stringify(occPayload)],
    );

    // 2. Resolve existing majors in PostgreSQL (by MOET 7-digit code or ID)
    const liveMajors = await client.query<{ ma: string; ma_nganh: string | null }>(
      "SELECT ma, ma_nganh FROM trovio.nganh_dao_tao",
    );
    const idByCode = new Map<string, string>();
    const validIds = new Set<string>();
    for (const row of liveMajors.rows) {
      validIds.add(row.ma);
      if (row.ma_nganh) idByCode.set(row.ma_nganh.trim(), row.ma);
    }

    const mappingPayload: Array<{
      ma_nganh_id: string;
      ma_onet_soc: string;
      loai_lien_ket: string;
      nguon_chung_minh: string;
      ma_cip_tham_khao: string[];
      trang_thai_xac_minh: string;
      phien_ban_mapping: string;
    }> = [];
    const seenPair = new Set<string>();
    let skippedMissingMajor = 0;

    for (const item of mappingFile.mappings) {
      if (!seenSoc.has(item.onetSocCode)) {
        throw new Error(`Mapping references unknown O*NET-SOC: ${item.onetSocCode}`);
      }
      const resolvedMajorId = idByCode.get(item.moetCode) ?? (validIds.has(item.majorId) ? item.majorId : null);
      if (!resolvedMajorId) {
        skippedMissingMajor += 1;
        continue;
      }
      const pairKey = `${resolvedMajorId}|${item.onetSocCode}`;
      if (seenPair.has(pairKey)) continue;
      seenPair.add(pairKey);
      mappingPayload.push({
        ma_nganh_id: resolvedMajorId,
        ma_onet_soc: item.onetSocCode,
        loai_lien_ket: item.relationType,
        nguon_chung_minh: item.evidence,
        ma_cip_tham_khao: item.cipRefs,
        trang_thai_xac_minh: item.verificationStatus,
        phien_ban_mapping: mappingFile.version,
      });
    }

    await client.query(
      `INSERT INTO trovio.lien_ket_nganh_nghe (
         ma_nganh_id, ma_onet_soc, loai_lien_ket, nguon_chung_minh,
         ma_cip_tham_khao, trang_thai_xac_minh, phien_ban_mapping
       )
       SELECT
         r.ma_nganh_id, r.ma_onet_soc, r.loai_lien_ket, r.nguon_chung_minh,
         r.ma_cip_tham_khao, r.trang_thai_xac_minh, r.phien_ban_mapping
       FROM jsonb_to_recordset($1::jsonb) AS r(
         ma_nganh_id text,
         ma_onet_soc text,
         loai_lien_ket text,
         nguon_chung_minh text,
         ma_cip_tham_khao text[],
         trang_thai_xac_minh text,
         phien_ban_mapping text
       )
       ON CONFLICT (ma_nganh_id, ma_onet_soc) DO UPDATE SET
         loai_lien_ket = EXCLUDED.loai_lien_ket,
         nguon_chung_minh = EXCLUDED.nguon_chung_minh,
         ma_cip_tham_khao = EXCLUDED.ma_cip_tham_khao,
         trang_thai_xac_minh = EXCLUDED.trang_thai_xac_minh,
         phien_ban_mapping = EXCLUDED.phien_ban_mapping,
         ngay_cap_nhat = now()`,
      [JSON.stringify(mappingPayload)],
    );

    const summary = await client.query<{
      occ_count: string;
      link_count: string;
      verified_major_count: string;
      total_visible_majors: string;
    }>(`
      SELECT
        (SELECT count(*)::text FROM trovio.nghe_nghiep_onet) AS occ_count,
        (SELECT count(*)::text FROM trovio.lien_ket_nganh_nghe WHERE trang_thai_xac_minh = 'verified') AS link_count,
        (SELECT count(DISTINCT ma_nganh_id)::text FROM trovio.lien_ket_nganh_nghe WHERE trang_thai_xac_minh = 'verified') AS verified_major_count,
        (SELECT count(*)::text FROM trovio.nganh_dao_tao WHERE NOT da_an) AS total_visible_majors
    `);

    await client.query("COMMIT");

    console.log(
      JSON.stringify(
        {
          ok: true,
          onetVersion: onetFile.version,
          mappingVersion: mappingFile.version,
          skippedMissingMajor,
          database: summary.rows[0],
        },
        null,
        2,
      ),
    );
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
