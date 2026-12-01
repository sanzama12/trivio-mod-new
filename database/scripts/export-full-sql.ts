import { config } from "dotenv";
import { writeFileSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { Client } from "pg";
import { databaseConnection } from "../tls";

config({ path: ".env.local", quiet: true });

export const SQL_ALGORITHMS_AND_INDEXES = `
-- ==========================================================================
-- PHẦN BỔ SUNG: BẢNG HẾT HẠN DONATE + THUẬT TOÁN SQL + HIGH-SPEED INDEXES
-- ==========================================================================

CREATE EXTENSION IF NOT EXISTS pg_trgm;

-- Bảng lưu vết tạm các đơn donate hết hạn (>60p) đã xóa khỏi trovio.donations
-- nhằm tự động khôi phục lên Admin nếu phát sinh thanh toán muộn (phút 61+)
CREATE TABLE IF NOT EXISTS trovio.expired_donations (
  id UUID PRIMARY KEY,
  donor_name TEXT NOT NULL,
  donor_email TEXT,
  amount NUMERIC(12, 2) NOT NULL,
  message TEXT,
  order_info TEXT NOT NULL,
  vnp_txn_ref TEXT NOT NULL UNIQUE,
  ip_address TEXT,
  user_id UUID,
  created_at TIMESTAMPTZ NOT NULL,
  expired_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Cập nhật mức ủng hộ tối thiểu >= 5.000 VNĐ
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'donations_amount_check'
      AND conrelid = 'trovio.donations'::regclass
  ) THEN
    ALTER TABLE trovio.donations DROP CONSTRAINT donations_amount_check;
  END IF;
  ALTER TABLE trovio.donations ADD CONSTRAINT donations_amount_check CHECK (amount >= 5000);
EXCEPTION WHEN duplicate_object THEN
  NULL;
END $$;

-- 1. Thuật toán chuẩn hóa tiếng Việt không dấu (IMMUTABLE để lập Index GIN)
CREATE OR REPLACE FUNCTION trovio.normalize_vi(input_text TEXT)
RETURNS TEXT
LANGUAGE SQL
IMMUTABLE
STRICT
PARALLEL SAFE
AS $$
  SELECT lower(
    translate(
      input_text,
      'àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđÀÁẠẢÃÂẦẤẬẨẪĂẰẮẶẲẴÈÉẸẺẼÊỀẾỆỂỄÌÍỊỈĨÒÓỌỎÕÔỒỐỘỔỖƠỜỚỢỞỠÙÚỤỦŨƯỪỨỰỬỮỲÝỴỶỸĐ',
      'aaaaaaaaaaaaaaaaaeeeeeeeeeeeiiiiiooooooooooooooooouuuuuuuuuuuyyyyydaaaaaaaaaaaaaaaaaeeeeeeeeeeeiiiiiooooooooooooooooouuuuuuuuuuuyyyyyd'
    )
  );
$$;

-- 2. Thuật toán tính điểm ưu tiên quy chế Bộ GD&ĐT 2023+ (giảm tuyến tính từ 22.5 điểm)
CREATE OR REPLACE FUNCTION trovio.calc_priority_score_2023(raw_total NUMERIC, base_priority NUMERIC)
RETURNS NUMERIC
LANGUAGE SQL
IMMUTABLE
STRICT
PARALLEL SAFE
AS $$
  SELECT LEAST(
    30.0,
    ROUND(
      raw_total + CASE
        WHEN raw_total < 22.5 THEN COALESCE(base_priority, 0)
        ELSE GREATEST(0, ((30.0 - raw_total) / 7.5) * COALESCE(base_priority, 0))
      END,
      2
    )
  );
$$;

-- 3. Thuật toán phân tầng cơ hội trúng tuyển (An toàn / Vừa sức / Thử sức)
CREATE OR REPLACE FUNCTION trovio.classify_admission_fit(candidate_score NUMERIC, cutoff_score NUMERIC)
RETURNS TEXT
LANGUAGE SQL
IMMUTABLE
STRICT
PARALLEL SAFE
AS $$
  SELECT CASE
    WHEN (candidate_score - cutoff_score) >= 1.0 THEN 'an-toan'
    WHEN (candidate_score - cutoff_score) >= -0.5 THEN 'vua-suc'
    ELSE 'thu-suc'
  END;
$$;

-- 4. Hệ thống Partial, Covering & GIN Trigram Indexes tốc độ cao (ESR Rule)
CREATE INDEX IF NOT EXISTS idx_programs_public_cover
  ON trovio.programs (school_id, major_id, id)
  INCLUDE (slug, name, admission_code, training_type, tuition_min, tuition_max)
  WHERE NOT hidden;

CREATE INDEX IF NOT EXISTS idx_program_combos_cover
  ON trovio.program_combos (program_id)
  INCLUDE (combo_code);

CREATE INDEX IF NOT EXISTS idx_program_cutoffs_cover
  ON trovio.program_cutoffs (program_id, method_code, year DESC)
  INCLUDE (score, is_estimated);

CREATE INDEX IF NOT EXISTS idx_program_methods_cover
  ON trovio.program_admission_methods (program_id, position)
  INCLUDE (method_code, name, description, requirement, tag);

CREATE INDEX IF NOT EXISTS idx_schools_public_region_type
  ON trovio.schools (region_code, type, name)
  WHERE NOT hidden;

CREATE INDEX IF NOT EXISTS idx_majors_public_group_name
  ON trovio.majors (group_id, name)
  WHERE NOT hidden;

CREATE INDEX IF NOT EXISTS idx_schools_name_trgm
  ON trovio.schools USING GIN (trovio.normalize_vi(name) gin_trgm_ops);

CREATE INDEX IF NOT EXISTS idx_majors_name_trgm
  ON trovio.majors USING GIN (trovio.normalize_vi(name) gin_trgm_ops);

CREATE INDEX IF NOT EXISTS idx_programs_name_trgm
  ON trovio.programs USING GIN (trovio.normalize_vi(name) gin_trgm_ops);

CREATE INDEX IF NOT EXISTS idx_expired_donations_txn_ref
  ON trovio.expired_donations (vnp_txn_ref);
`;

const FILE_2_TABLES = [
  "regions",
  "priority_regions",
  "priority_groups",
  "admission_methods",
  "subjects",
  "combos",
  "combo_subjects",
  "major_groups",
  "interests",
  "schools",
  "school_campuses",
  "majors",
  "interest_majors",
  "subject_majors",
  "major_career_info",
  "data_sources",
  "ai_sources",
  "schema_migrations",
];

const FILE_3_TABLES = [
  "programs",
  "program_combos",
  "program_admission_methods",
  "program_cutoffs",
  "program_baselines",
  "program_year_data",
  "program_verified_fields",
  "major_code_review",
  "benchmarks",
  "learning_materials",
  "material_files",
];

function formatSqlValue(val: unknown): string {
  if (val === null || val === undefined) return "NULL";
  if (typeof val === "boolean") return val ? "TRUE" : "FALSE";
  if (typeof val === "number") return Number.isFinite(val) ? String(val) : "NULL";
  if (val instanceof Date) return `'${val.toISOString()}'`;
  if (Array.isArray(val)) {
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

    const schemaSql = readFileSync(join(root, "database", "schema.sql"), "utf8");
    const migrationsSql = readFileSync(join(root, "database", "migrations", "all.sql"), "utf8");

    const { rows: tableRows } = await client.query<{ table_name: string }>(`
      SELECT table_name
      FROM information_schema.tables
      WHERE table_schema = 'trovio' AND table_type = 'BASE TABLE'
      ORDER BY table_name;
    `);
    const availableTables = new Set(tableRows.map((r) => r.table_name));
    const timestamp = new Date().toISOString();

    // ─── FILE 1: SCHEMA + THUẬT TOÁN SQL + INDEXES ─────────────────────────
    const file1Content = [
      `-- ==========================================================================`,
      `-- FILE 1/3: SCHEMA DDL, THUẬT TOÁN SQL & CHỈ MỤC TỐC ĐỘ CAO`,
      `-- Xuất bản: ${timestamp}`,
      `-- Chạy file này ĐẦU TIÊN để khởi tạo cấu trúc 37+ bảng, View, Trigger & Index`,
      `-- ==========================================================================`,
      ``,
      `CREATE SCHEMA IF NOT EXISTS trovio;`,
      `SET search_path TO trovio, public;`,
      ``,
      schemaSql,
      ``,
      migrationsSql,
      ``,
      SQL_ALGORITHMS_AND_INDEXES,
      ``,
    ].join("\n");

    const file1Path = join(root, "database", "01_schema_logic_algorithms.sql");
    writeFileSync(file1Path, file1Content, "utf8");

    // ─── FILE 2: DỮ LIỆU DANH MỤC NỀN (TRƯỜNG, NGÀNH, HƯỚNG NGHIỆP) ──────
    let file2Content = [
      `-- ==========================================================================`,
      `-- FILE 2/3: DỮ LIỆU DANH MỤC NỀN (THAM CHIẾU · TRƯỜNG · NGÀNH · RIASEC)`,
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
      console.log(`📦 [File 2] trovio.${table.padEnd(24)} : ${rows.length} dòng`);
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
      `-- Kèm ANALYZE toàn bộ schema trovio ở cuối để Query Planner chạy < 20ms`,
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
      console.log(`📦 [File 3] trovio.${table.padEnd(24)} : ${rows.length} dòng`);
      file3Content += buildBatchInserts(table, rows);
    }
    file3Content += `COMMIT;\n\n-- Cập nhật thống kê cho PostgreSQL Query Planner sau khi nạp hàng loạt\nANALYZE;\n-- Tổng số dòng File 3: ${count3}\n`;
    const file3Path = join(root, "database", "03_programs_cutoffs_and_analytics.sql");
    writeFileSync(file3Path, file3Content, "utf8");

    console.log(`\n🎉 ĐÃ TỔNG HỢP THÀNH CÔNG 3 FILE SQL TỐC ĐỘ CAO:`);
    console.log(`   1) ${file1Path}`);
    console.log(`   2) ${file2Path} (${count2} dòng)`);
    console.log(`   3) ${file3Path} (${count3} dòng)`);
  } finally {
    await client.end();
  }
}

dumpSplitSqlDatabase().catch((err) => {
  console.error("❌ Lỗi khi tổng hợp 3 file SQL:", err);
  process.exit(1);
});
