import { Client } from "pg";
import { readFileSync } from "fs";
import { join } from "path";

function readEnv(): string {
  const c = readFileSync(join(process.cwd(), ".env.local"), "utf8");
  for (const line of c.split("\n")) {
    const t = line.trim();
    if (t.startsWith("DATABASE_URL=")) return t.slice("DATABASE_URL=".length).trim();
  }
  throw new Error("no DATABASE_URL");
}

const client = new Client({ connectionString: readEnv(), ssl: { rejectUnauthorized: false } });

(async () => {
  await client.connect();
  const r1 = await client.query("SELECT COUNT(*)::int AS total, COUNT(DISTINCT ma_khu_vuc)::int AS regions FROM trovio.truong_dai_hoc WHERE NOT da_an");
  console.log("🏫 Trường đại học:", r1.rows[0].total, "| khu vực:", r1.rows[0].regions);

  const r2 = await client.query("SELECT ma_khu_vuc, COUNT(*)::int AS cnt FROM trovio.truong_dai_hoc WHERE NOT da_an GROUP BY ma_khu_vuc ORDER BY ma_khu_vuc");
  console.log("🌏 Theo miền:");
  r2.rows.forEach((r: { ma_khu_vuc: string; cnt: number }) => console.log("  -", r.ma_khu_vuc, ":", r.cnt));

  const r3 = await client.query("SELECT loai_hinh, COUNT(*)::int AS cnt FROM trovio.truong_dai_hoc WHERE NOT da_an GROUP BY loai_hinh ORDER BY loai_hinh");
  console.log("🏛️  Theo loại hình:");
  r3.rows.forEach((r: { loai_hinh: string; cnt: number }) => console.log("  -", r.loai_hinh, ":", r.cnt));

  const r4 = await client.query("SELECT COUNT(*)::int AS majors FROM trovio.nganh_dao_tao WHERE NOT da_an");
  console.log("🎓 Ngành đào tạo:", r4.rows[0].majors);

  const r5 = await client.query("SELECT COUNT(*)::int AS programs FROM trovio.chuong_trinh_dao_tao WHERE NOT da_an");
  console.log("📋 Chương trình đào tạo:", r5.rows[0].programs);

  const r6 = await client.query("SELECT COUNT(*)::int AS cutoffs FROM trovio.diem_chuan");
  console.log("📊 Điểm chuẩn:", r6.rows[0].cutoffs);

  const r7 = await client.query("SELECT COUNT(*)::int AS cnt FROM trovio.co_so_dao_tao");
  console.log("🏢 Cơ sở đào tạo:", r7.rows[0].cnt);

  const r8 = await client.query("SELECT COUNT(*)::int AS cnt FROM trovio.chuong_trinh_to_hop");
  console.log("🔢 Tổ hợp chương trình:", r8.rows[0].cnt);

  await client.end();
  process.exit(0);
})();
