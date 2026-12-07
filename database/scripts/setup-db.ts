import { config } from "dotenv";
import { readFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import { Client } from "pg";
import { databaseConnection } from "../tls";
import { seedDefaultAdmin } from "./seed-admin";

config({ path: ".env.local", quiet: true });

const SQL_FILES = [
  "01_schema_logic_algorithms.sql",
  "02_reference_schools_majors.sql",
  "03_programs_cutoffs_and_analytics.sql",
] as const;

async function setupDatabase() {
  const dbUrl = process.env.DATABASE_URL;
  if (!dbUrl) {
    console.error("❌ Không tìm thấy DATABASE_URL trong .env.local.");
    process.exit(1);
  }

  const root = process.cwd();
  const paths = SQL_FILES.map((name) => join(root, "database", name));
  const missing = paths.filter((p) => !existsSync(p));
  if (missing.length > 0) {
    console.error(`❌ Thiếu file SQL: ${missing.join(", ")}`);
    console.log("👉 Vui lòng chạy lệnh: npm run db:dump để tạo đủ 3 file SQL trước.");
    process.exit(1);
  }

  console.log("🚀 Bắt đầu nạp 3 file SQL tổng hợp vào PostgreSQL...");
  console.log(`🔗 Chuỗi kết nối: ${dbUrl.replace(/:[^:@]+@/, ":***@")}`);

  const client = new Client({
    ...databaseConnection(dbUrl),
    connectionTimeoutMillis: 25000,
  });

  await client.connect();

  try {
    for (const [idx, name] of SQL_FILES.entries()) {
      const start = performance.now();
      const sqlContent = readFileSync(paths[idx], "utf8");
      console.log(`⚙️  [${idx + 1}/3] Đang nạp ${name}...`);
      await client.query(sqlContent);
      console.log(`   ✅ Hoàn tất ${name} trong ${(performance.now() - start).toFixed(0)}ms`);
    }

    await client.query(`
      SELECT setval(pg_get_serial_sequence('trovio.co_so_dao_tao', 'ma'), COALESCE((SELECT MAX(ma) FROM trovio.co_so_dao_tao), 1), true);
      SELECT setval(pg_get_serial_sequence('trovio.chuong_trinh_phuong_thuc', 'ma'), COALESCE((SELECT MAX(ma) FROM trovio.chuong_trinh_phuong_thuc), 1), true);
    `);

    const seededAdmin = await seedDefaultAdmin(client);
    console.log(`🛡️  Tài khoản Admin mặc định: ${seededAdmin.email} (${seededAdmin.ma})`);

    const { rows: stats } = await client.query<{ table_name: string }>(`
      SELECT table_name
      FROM information_schema.tables
      WHERE table_schema = 'trovio' AND table_type = 'BASE TABLE'
      ORDER BY table_name;
    `);

    console.log(`\n🎉 NẠP DATABASE THÀNH CÔNG (${stats.length} bảng trong schema trovio):`);
    for (const t of stats) {
      const countRes = await client.query<{ c: number }>(`SELECT count(*)::int AS c FROM trovio."${t.table_name}"`);
      if (countRes.rows[0].c > 0) {
        console.log(`   - trovio.${t.table_name.padEnd(28)} : ${countRes.rows[0].c} dòng`);
      }
    }
  } finally {
    await client.end();
  }
}

setupDatabase().catch((err) => {
  console.error("❌ Lỗi khi thiết lập CSDL:", err);
  process.exit(1);
});
