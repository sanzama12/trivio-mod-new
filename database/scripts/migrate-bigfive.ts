/**
 * Đồng bộ lược đồ chuẩn doanh nghiệp từ `database/01_schema_logic_algorithms.sql`
 * (bao gồm bảng dùng chung `trovio.ket_qua_trac_nghiem` cho Holland RIASEC & Big Five IPIP-BFM-50).
 */
import { config } from "dotenv";
import fs from "node:fs";
import path from "node:path";
import { Client } from "pg";
import { databaseConnection } from "../tls";

config({ path: path.resolve(".env.local"), quiet: true });

async function main() {
  if (!process.env.DATABASE_URL) {
    throw new Error("Thiếu DATABASE_URL trong .env.local");
  }
  const sql = fs.readFileSync(path.resolve("database/01_schema_logic_algorithms.sql"), "utf8");
  const client = new Client({
    ...databaseConnection(process.env.DATABASE_URL),
    connectionTimeoutMillis: 15000,
  });
  await client.connect();
  try {
    await client.query("BEGIN");
    await client.query(sql);
    const stats = await client.query<{ loai_trac_nghiem: string; total: string }>(
      `SELECT loai_trac_nghiem, count(*)::text AS total
       FROM trovio.ket_qua_trac_nghiem
       GROUP BY loai_trac_nghiem
       ORDER BY loai_trac_nghiem`,
    );
    await client.query("COMMIT");
    console.log(JSON.stringify({ ok: true, schema: "01_schema_logic_algorithms.sql", rowsByKind: stats.rows }, null, 2));
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  } finally {
    await client.end();
  }
}

main().catch((err) => {
  console.error("[bigfive:migrate] Failed:", err);
  process.exitCode = 1;
});
