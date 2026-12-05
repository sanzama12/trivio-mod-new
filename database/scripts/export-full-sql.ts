import { config } from "dotenv";
import { writeFileSync, readFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import { Client } from "pg";
import { databaseConnection } from "../tls";

config({ path: ".env.local", quiet: true });

export const SQL_ALGORITHMS_AND_INDEXES = `
-- ==========================================================================
-- PHẦN BỔ SUNG: THUẬT TOÁN SQL & HIGH-SPEED COVERING / GIN TRIGRAM INDEXES
-- ==========================================================================

CREATE EXTENSION IF NOT EXISTS pg_trgm;

CREATE INDEX IF NOT EXISTS idx_ctdt_cong_khai_cover
  ON trovio.chuong_trinh_dao_tao (ma_truong_id, ma_nganh_id, ma)
  INCLUDE (duong_dan_tinh, ten, ma_xet_tuyen, he_dao_tao, hoc_phi_toi_thieu, hoc_phi_toi_da)
  WHERE NOT da_an;

CREATE INDEX IF NOT EXISTS idx_ct_to_hop_cover
  ON trovio.chuong_trinh_to_hop (ma_chuong_trinh)
  INCLUDE (ma_to_hop);

CREATE INDEX IF NOT EXISTS idx_diem_chuan_cover
  ON trovio.diem_chuan (ma_chuong_trinh, ma_phuong_thuc, nam DESC)
  INCLUDE (diem, la_uoc_tinh);

CREATE INDEX IF NOT EXISTS idx_ct_phuong_thuc_cover
  ON trovio.chuong_trinh_phuong_thuc (ma_chuong_trinh, vi_tri)
  INCLUDE (ma_phuong_thuc, ten, mo_ta, yeu_cau, nhan);

CREATE INDEX IF NOT EXISTS idx_truong_cong_khai_khu_vuc_loai
  ON trovio.truong_dai_hoc (ma_khu_vuc, loai_hinh, ten)
  WHERE NOT da_an;

CREATE INDEX IF NOT EXISTS idx_nganh_cong_khai_nhom_ten
  ON trovio.nganh_dao_tao (ma_nhom_nganh, ten)
  WHERE NOT da_an;

CREATE INDEX IF NOT EXISTS idx_truong_ten_trgm
  ON trovio.truong_dai_hoc USING GIN (trovio.chuan_hoa_tieng_viet(ten) gin_trgm_ops);

CREATE INDEX IF NOT EXISTS idx_nganh_ten_trgm
  ON trovio.nganh_dao_tao USING GIN (trovio.chuan_hoa_tieng_viet(ten) gin_trgm_ops);

CREATE INDEX IF NOT EXISTS idx_ctdt_ten_trgm
  ON trovio.chuong_trinh_dao_tao USING GIN (trovio.chuan_hoa_tieng_viet(ten) gin_trgm_ops);

CREATE INDEX IF NOT EXISTS idx_ung_ho_het_han_tham_chieu
  ON trovio.ung_ho_het_han (ma_giao_dich_tham_chieu);
`;

const FILE_2_TABLES = [
  "khu_vuc",
  "khu_vuc_uu_tien",
  "doi_tuong_uu_tien",
  "phuong_thuc_xet_tuyen",
  "mon_hoc",
  "to_hop_mon",
  "to_hop_mon_chi_tiet",
  "nhom_nganh",
  "so_thich",
  "nghe_nghiep_onet",
  "truong_dai_hoc",
  "co_so_dao_tao",
  "ho_so_so_sanh_truong",
  "nganh_dao_tao",
  "ho_so_so_sanh_nganh",
  "lien_ket_nganh_nghe",
  "so_thich_nganh",
  "mon_hoc_nganh",
  "thong_tin_nghe_nghiep_nganh",
  "nguon_du_lieu",
  "nguon_du_lieu_ai",
  "lich_su_migration",
];

const FILE_3_TABLES = [
  "chuong_trinh_dao_tao",
  "chuong_trinh_to_hop",
  "chuong_trinh_phuong_thuc",
  "diem_chuan",
  "ban_goc_chuong_trinh",
  "du_lieu_tuyen_sinh_theo_nam",
  "xac_minh_truong_du_lieu",
  "ra_soat_ma_nganh",
  "moc_chuan_diem",
  "tai_lieu_hoc_tap",
  "tep_tai_lieu",
];

function formatSqlValue(val: unknown): string {
  if (val === null || val === undefined) return "NULL";
  if (typeof val === "boolean") return val ? "TRUE" : "FALSE";
  if (typeof val === "number") return Number.isFinite(val) ? String(val) : "NULL";
  if (val instanceof Date) return `'${val.toISOString()}'`;
  if (Buffer.isBuffer(val)) return `'\\x${val.toString("hex")}'::bytea`;
  if (Array.isArray(val)) {
    if (val.length === 0) return "'{}'";
    const elements = val.map((item) => formatSqlValue(item)).join(", ");
    return `ARRAY[${elements}]`;
  }
  if (typeof val === "object") {
    const jsonStr = JSON.stringify(val).replace(/'/g, "''");
    return `'${jsonStr}'::jsonb`;
  }
  const escaped = String(val).replace(/'/g, "''");
  return `'${escaped}'`;
}

function buildBatchInserts(table: string, rows: Record<string, unknown>[], batchSize = 200): string {
  if (rows.length === 0) return "";
  const cols = Object.keys(rows[0]);
  const colList = cols.map((c) => `"${c}"`).join(", ");
  let out = `-- Bảng: trovio.${table} (${rows.length} dòng)\n`;

  for (let i = 0; i < rows.length; i += batchSize) {
    const slice = rows.slice(i, i + batchSize);
    const valuesBlock = slice
      .map((row) => `  (${cols.map((c) => formatSqlValue(row[c])).join(", ")})`)
      .join(",\n");
    out += `INSERT INTO trovio."${table}" (${colList}) VALUES\n${valuesBlock}\nON CONFLICT DO NOTHING;\n`;
  }
  out += "\n";
  return out;
}

async function dumpSplitSqlDatabase() {
  const dbUrl = process.env.DATABASE_URL;
  if (!dbUrl) {
    throw new Error("DATABASE_URL is not set in .env.local");
  }

  const applyOptimizations = process.argv.includes("--optimize-db");
  console.log("⏳ Đang kết nối tới PostgreSQL để tổng hợp 3 file SQL chuẩn tốc độ cao...");

  const client = new Client({
    ...databaseConnection(dbUrl),
    connectionTimeoutMillis: 20000,
  });

  await client.connect();

  try {
    const root = process.cwd();
    if (applyOptimizations) {
      console.log("⚡ Đang áp dụng Thuật toán SQL + Covering/GIN Indexes + ANALYZE lên Database thực tế...");
      await client.query(SQL_ALGORITHMS_AND_INDEXES);
      await client.query("ANALYZE;");
      console.log("✅ Đã tối ưu xong chỉ mục và thống kê trực tiếp trên Neon PostgreSQL!");
    }

    const vnSchemaSql = readFileSync(join(root, "database", "01_luoc_do_csdl_tieng_viet.sql"), "utf8");
    const extraDdlFiles = [
      "04_chatbot_massive_kb.sql",
      "05_school_comparison_profiles.sql",
      "06_major_comparison_profiles.sql",
      "08_ipip_bigfive_standardization.sql",
    ]
      .map((f) => join(root, "database", f))
      .filter((p) => existsSync(p))
      .map((p) => readFileSync(p, "utf8"));

    const onetFullSql = readFileSync(join(root, "database", "07_onet_riasec_standardization.sql"), "utf8");
    const onetDdlOnly = onetFullSql.split("-- 4. Nạp dữ liệu chuẩn 923 nghề")[0] ?? onetFullSql;

    const { rows: tableRows } = await client.query<{ table_name: string }>(`
      SELECT table_name
      FROM information_schema.tables
      WHERE table_schema = 'trovio' AND table_type = 'BASE TABLE'
      ORDER BY table_name;
    `);
    const availableTables = new Set(tableRows.map((r) => r.table_name));
    const timestamp = new Date().toISOString();

    // ─── FILE 1: SCHEMA TIẾNG VIỆT + THUẬT TOÁN SQL + INDEXES ──────────────
    const file1Content = [
      `-- ==========================================================================`,
      `-- FILE 1/3: LƯỢC ĐỒ CSDL TIẾNG VIỆT, THUẬT TOÁN SQL & CHỈ MỤC TỐC ĐỘ CAO`,
      `-- Xuất bản: ${timestamp}`,
      `-- ==========================================================================`,
      ``,
      vnSchemaSql,
      ``,
      onetDdlOnly,
      ``,
      ...extraDdlFiles,
      ``,
      SQL_ALGORITHMS_AND_INDEXES,
      ``,
    ].join("\n");

    const file1Path = join(root, "database", "01_schema_logic_algorithms.sql");
    writeFileSync(file1Path, file1Content, "utf8");

    // ─── FILE 2: DỮ LIỆU DANH MỤC NỀN (THAM CHIẾU · O*NET · TRƯỜNG · NGÀNH) ─
    let file2Content = [
      `-- ==========================================================================`,
      `-- FILE 2/3: DỮ LIỆU DANH MỤC NỀN (THAM CHIẾU · O*NET · TRƯỜNG · NGÀNH)`,
      `-- Xuất bản: ${timestamp}`,
      `-- Lưu ý: Không chứa thông tin cá nhân/mật khẩu người dùng (PII-free)`,
      `-- ==========================================================================`,
      ``,
      `BEGIN;`,
      `SET search_path TO trovio, public;`,
      ``,
    ].join("\n");

    let count2 = 0;
    for (const table of FILE_2_TABLES) {
      if (!availableTables.has(table)) continue;
      const { rows } = await client.query<Record<string, unknown>>(`SELECT * FROM trovio."${table}"`);
      if (!rows.length) continue;
      count2 += rows.length;
      console.log(`📦 [File 2] trovio.${table.padEnd(28)} : ${rows.length} dòng`);
      file2Content += buildBatchInserts(table, rows);
    }
    file2Content += `COMMIT;\n-- Tổng số dòng File 2: ${count2}\n`;
    const file2Path = join(root, "database", "02_reference_schools_majors.sql");
    writeFileSync(file2Path, file2Content, "utf8");

    // ─── FILE 3: DỮ LIỆU ĐÀO TẠO & TUYỂN SINH (CHƯƠNG TRÌNH · ĐIỂM CHUẨN) ─
    let file3Content = [
      `-- ==========================================================================`,
      `-- FILE 3/3: CHƯƠNG TRÌNH ĐÀO TẠO, TỔ HỢP, PHƯƠNG THỨC & ĐIỂM CHUẨN`,
      `-- Xuất bản: ${timestamp}`,
      `-- ==========================================================================`,
      ``,
      `BEGIN;`,
      `SET search_path TO trovio, public;`,
      ``,
    ].join("\n");

    let count3 = 0;
    for (const table of FILE_3_TABLES) {
      if (!availableTables.has(table)) continue;
      const { rows } = await client.query<Record<string, unknown>>(`SELECT * FROM trovio."${table}"`);
      if (!rows.length) continue;
      count3 += rows.length;
      console.log(`📦 [File 3] trovio.${table.padEnd(28)} : ${rows.length} dòng`);
      file3Content += buildBatchInserts(table, rows);
    }
    file3Content += `COMMIT;\n\nANALYZE;\n-- Tổng số dòng File 3: ${count3}\n`;
    const file3Path = join(root, "database", "03_programs_cutoffs_and_analytics.sql");
    writeFileSync(file3Path, file3Content, "utf8");

    console.log(`\n🎉 ĐÃ TỔNG HỢP THÀNH CÔNG 3 FILE SQL TIẾNG VIỆT TỐC ĐỘ CAO:`);
    console.log(`   1) ${file1Path}`);
    console.log(`   2) ${file2Path} (${count2} dòng)`);
    console.log(`   3) ${file3Path} (${count3} dòng)`);
  } finally {
    await client.end();
  }
}

const isMain = process.argv[1] && process.argv[1].endsWith("export-full-sql.ts");
if (isMain) {
  dumpSplitSqlDatabase().catch((err) => {
    console.error("❌ Lỗi khi tổng hợp 3 file SQL:", err);
    process.exit(1);
  });
}
