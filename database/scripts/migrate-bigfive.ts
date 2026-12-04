/**
 * Idempotent migration cho bảng dùng chung `trovio.ket_qua_trac_nghiem` (bổ sung Big Five IPIP-BFM-50).
 * Không phá hủy dữ liệu Holland cũ; có thể chạy lặp lại an toàn.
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
  const sql = fs.readFileSync(path.resolve("database/08_ipip_bigfive_standardization.sql"), "utf8");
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
    console.log(JSON.stringify({ ok: true, migration: "08_ipip_bigfive_standardization", rowsByKind: stats.rows }, null, 2));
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
