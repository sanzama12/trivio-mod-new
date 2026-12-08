import { config } from "dotenv";
import { writeFileSync, readFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import { Client } from "pg";
import { databaseConnection } from "../tls";

config({ path: ".env.local", quiet: true });

interface DumpTableSpec {
  schema: "trovio" | "trovio_chatbot";
  table: string;
  orderBy: string;
  nullifyCols?: readonly string[];
}

const FILE_2_TABLES: readonly DumpTableSpec[] = [
  { schema: "trovio", table: "khu_vuc", orderBy: "ma" },
  { schema: "trovio", table: "phuong_thuc_xet_tuyen", orderBy: "ma" },
  { schema: "trovio", table: "mon_hoc", orderBy: "ma" },
  { schema: "trovio", table: "to_hop_mon", orderBy: "ma" },
  { schema: "trovio", table: "to_hop_mon_chi_tiet", orderBy: "ma_to_hop, vi_tri" },
  { schema: "trovio", table: "nhom_nganh", orderBy: "vi_tri, ma" },
  { schema: "trovio", table: "so_thich", orderBy: "vi_tri, ma" },
  { schema: "trovio", table: "nghe_nghiep_onet", orderBy: "ma_onet_soc" },
  { schema: "trovio", table: "truong_dai_hoc", orderBy: "ma" },
  { schema: "trovio", table: "co_so_dao_tao", orderBy: "ma" },
  { schema: "trovio", table: "nganh_dao_tao", orderBy: "ma" },
  { schema: "trovio", table: "ho_so_so_sanh_nganh", orderBy: "ma_nganh_id" },
  { schema: "trovio", table: "lien_ket_nganh_nghe", orderBy: "ma_nganh_id, ma_onet_soc" },
  { schema: "trovio", table: "so_thich_nganh", orderBy: "ma_so_thich, ma_nganh_id" },
  { schema: "trovio", table: "mon_hoc_nganh", orderBy: "ma_mon_hoc, ma_nganh_id" },
  { schema: "trovio", table: "thong_tin_nghe_nghiep_nganh", orderBy: "ma_nganh_id" },
  { schema: "trovio", table: "nguon_du_lieu_ai", orderBy: "ma", nullifyCols: ["nguoi_tao"] },
];

const FILE_3_TABLES: readonly DumpTableSpec[] = [
  { schema: "trovio", table: "chuong_trinh_dao_tao", orderBy: "ma" },
  { schema: "trovio", table: "chuong_trinh_to_hop", orderBy: "ma_chuong_trinh, ma_to_hop" },
  { schema: "trovio", table: "chuong_trinh_phuong_thuc", orderBy: "ma" },
  { schema: "trovio", table: "diem_chuan", orderBy: "ma_chuong_trinh, ma_phuong_thuc, nam DESC" },
  { schema: "trovio", table: "ban_goc_chuong_trinh", orderBy: "ma_chuong_trinh" },
  {
    schema: "trovio",
    table: "du_lieu_tuyen_sinh_theo_nam",
    orderBy: "ma_chuong_trinh, nam DESC",
    nullifyCols: ["nguoi_cap_nhat"],
  },
  { schema: "trovio", table: "xac_minh_truong_du_lieu", orderBy: "ma_chuong_trinh, truong_du_lieu" },
  { schema: "trovio_chatbot", table: "quy_tac_chuyen_mon", orderBy: "do_uu_tien DESC, ma_quy_tac" },
  { schema: "trovio_chatbot", table: "kho_tri_thuc", orderBy: "ma" },
  {
    schema: "trovio_chatbot",
    table: "tu_dien_thuc_the",
    orderBy: "ten_goi_chuan_hoa, loai_thuc_the, ma_thuc_the",
  },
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

function buildBatchInserts(
  spec: DumpTableSpec,
  rows: Record<string, unknown>[],
  batchSize = 200,
): string {
  if (rows.length === 0) return "";
  const cols = Object.keys(rows[0]);
  const nullSet = new Set(spec.nullifyCols ?? []);
  const colList = cols.map((c) => `"${c}"`).join(", ");
  let out = `-- Bảng: ${spec.schema}.${spec.table} (${rows.length} dòng)\n`;

  for (let i = 0; i < rows.length; i += batchSize) {
    const slice = rows.slice(i, i + batchSize);
    const valuesBlock = slice
      .map(
        (row) =>
          `  (${cols.map((c) => (nullSet.has(c) ? "NULL" : formatSqlValue(row[c]))).join(", ")})`,
      )
      .join(",\n");
    out += `INSERT INTO ${spec.schema}."${spec.table}" (${colList}) VALUES\n${valuesBlock}\nON CONFLICT DO NOTHING;\n`;
  }
  out += "\n";
  return out;
}

async function dumpSplitSqlDatabase() {
  const dbUrl = process.env.DATABASE_URL;
  if (!dbUrl) {
    throw new Error("DATABASE_URL is not set in .env.local");
  }

  const root = process.cwd();
  const file1Path = join(root, "database", "01_schema_logic_algorithms.sql");
  if (!existsSync(file1Path)) {
    throw new Error(`Không tìm thấy File 1 chuẩn tại: ${file1Path}`);
  }
  const schemaAndAlgorithmsSql = readFileSync(file1Path, "utf8");

  const applyOptimizations = process.argv.includes("--optimize-db");
  console.log("⏳ Đang kết nối tới PostgreSQL để đồng bộ kiến trúc 3 file SQL doanh nghiệp...");

  const client = new Client({
    ...databaseConnection(dbUrl),
    connectionTimeoutMillis: 25000,
  });

  await client.connect();

  try {
    if (applyOptimizations) {
      console.log("⚡ Đang áp dụng File 1 (Lược đồ tinh gọn + Thuật toán SQL + Covering/GIN Indexes) + ANALYZE lên Database...");
      await client.query(schemaAndAlgorithmsSql);
      await client.query("ANALYZE;");
      console.log("✅ Đã đồng bộ xong toàn bộ hàm thuật toán và chỉ mục tốc độ cao trên Neon PostgreSQL!");
    }

    const { rows: tableRows } = await client.query<{ table_schema: string; table_name: string }>(`
      SELECT table_schema, table_name
      FROM information_schema.tables
      WHERE table_schema IN ('trovio', 'trovio_chatbot') AND table_type = 'BASE TABLE'
      ORDER BY table_schema, table_name;
    `);
    const availableTables = new Set(tableRows.map((r) => `${r.table_schema}.${r.table_name}`));
    const timestamp = new Date().toISOString();

    // ─── FILE 2/3: DỮ LIỆU DANH MỤC NỀN (THAM CHIẾU · O*NET 31.0 · TRƯỜNG · NGÀNH) ─
    let file2Content = [
      `-- ==========================================================================`,
      `-- FILE 2/3: DỮ LIỆU DANH MỤC NỀN (THAM CHIẾU · 923 NGHỀ O*NET 31.0 · TRƯỜNG · NGÀNH)`,
      `-- Xuất bản: ${timestamp}`,
      `-- Lưu ý: Chuẩn doanh nghiệp PII-free (không chứa mật khẩu / dữ liệu cá nhân người dùng)`,
      `-- ==========================================================================`,
      ``,
      `BEGIN;`,
      `SET search_path TO trovio, public;`,
      ``,
    ].join("\n");

    let count2 = 0;
    for (const spec of FILE_2_TABLES) {
      const fqName = `${spec.schema}.${spec.table}`;
      if (!availableTables.has(fqName)) continue;
      const { rows } = await client.query<Record<string, unknown>>(
        `SELECT * FROM ${spec.schema}."${spec.table}" ORDER BY ${spec.orderBy}`,
      );
      if (!rows.length) continue;
      count2 += rows.length;
      console.log(`📦 [File 2/3] ${fqName.padEnd(38)} : ${rows.length} dòng`);
      file2Content += buildBatchInserts(spec, rows);
    }
    file2Content += `SELECT setval(pg_get_serial_sequence('trovio.co_so_dao_tao', 'ma'), COALESCE((SELECT MAX(ma) FROM trovio.co_so_dao_tao), 1), true);\nCOMMIT;\n-- Tổng số dòng File 2/3: ${count2}\n`;
    const file2Path = join(root, "database", "02_reference_schools_majors.sql");
    writeFileSync(file2Path, file2Content, "utf8");

    // ─── FILE 3/3: CHƯƠNG TRÌNH ĐÀO TẠO, ĐIỂM CHUẨN & KHO TRI THỨC CHATBOT RAG ─
    let file3Content = [
      `-- ==========================================================================`,
      `-- FILE 3/3: CHƯƠNG TRÌNH ĐÀO TẠO, TỔ HỢP, ĐIỂM CHUẨN & KHO TRI THỨC CHATBOT RAG`,
      `-- Xuất bản: ${timestamp}`,
      `-- ==========================================================================`,
      ``,
      `BEGIN;`,
      `SET search_path TO trovio, trovio_chatbot, public;`,
      ``,
    ].join("\n");

    let count3 = 0;
    for (const spec of FILE_3_TABLES) {
      const fqName = `${spec.schema}.${spec.table}`;
      if (!availableTables.has(fqName)) continue;
      const { rows } = await client.query<Record<string, unknown>>(
        `SELECT * FROM ${spec.schema}."${spec.table}" ORDER BY ${spec.orderBy}`,
      );
      if (!rows.length) continue;
      count3 += rows.length;
      console.log(`📦 [File 3/3] ${fqName.padEnd(38)} : ${rows.length} dòng`);
      file3Content += buildBatchInserts(spec, rows);
    }
    file3Content += `SELECT setval(pg_get_serial_sequence('trovio.chuong_trinh_phuong_thuc', 'ma'), COALESCE((SELECT MAX(ma) FROM trovio.chuong_trinh_phuong_thuc), 1), true);\nCOMMIT;\n\nANALYZE;\n-- Tổng số dòng File 3/3: ${count3}\n`;
    const file3Path = join(root, "database", "03_programs_cutoffs_and_analytics.sql");
    writeFileSync(file3Path, file3Content, "utf8");

    console.log(`\n🎉 HOÀN TẤT KIẾN TRÚC CSDL GÓI GỌN TRONG ĐÚNG 3 FILE SQL DUY NHẤT:`);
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
