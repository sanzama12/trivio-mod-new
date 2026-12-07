import { config } from "dotenv";
import { Client } from "pg";
import { fileURLToPath } from "node:url";
import { resolve } from "node:path";
import { databaseConnection } from "../tls";
import { hashPassword } from "../../src/services/password.hash";

const DEFAULT_ADMIN_EMAIL = "admin.test@trovio.vn";
const DEFAULT_ADMIN_PASSWORD = "Trovio@2026Admin";
const DEFAULT_ADMIN_NAME = "Quản trị Trovio";

export async function seedDefaultAdmin(client: Client) {
  const email = (process.env.SEED_ADMIN_EMAIL ?? DEFAULT_ADMIN_EMAIL).trim().toLowerCase();
  const password = process.env.SEED_ADMIN_PASSWORD ?? DEFAULT_ADMIN_PASSWORD;
  const name = (process.env.SEED_ADMIN_NAME ?? DEFAULT_ADMIN_NAME).trim() || DEFAULT_ADMIN_NAME;
  const passwordHash = await hashPassword(password);

  const { rows } = await client.query<{
    ma: string;
    email: string;
    ho_ten: string;
    vai_tro_truy_cap: string;
  }>(
    `INSERT INTO trovio.nguoi_dung (
       email, ho_ten, mat_khau_bam, da_xac_thuc, bi_khoa, vo_hieu_hoa,
       so_lan_sai_mat_khau, khoa_den, da_khoi_tao_ho_so, vai_tro_truy_cap
     ) VALUES ($1, $2, $3, true, false, false, 0, NULL, true, 'admin')
     ON CONFLICT (email) DO UPDATE SET
       ho_ten = EXCLUDED.ho_ten,
       mat_khau_bam = EXCLUDED.mat_khau_bam,
       da_xac_thuc = true,
       bi_khoa = false,
       vo_hieu_hoa = false,
       so_lan_sai_mat_khau = 0,
       khoa_den = NULL,
       da_khoi_tao_ho_so = true,
       vai_tro_truy_cap = 'admin'
     RETURNING ma, email, ho_ten, vai_tro_truy_cap`,
    [email, name, passwordHash],
  );

  return rows[0];
}

async function runStandalone() {
  config({ path: ".env.local", quiet: true });
  const dbUrl = process.env.DATABASE_URL;
  if (!dbUrl) {
    console.error("❌ Không tìm thấy DATABASE_URL trong .env.local.");
    process.exit(1);
  }

  const client = new Client({
    ...databaseConnection(dbUrl),
    connectionTimeoutMillis: 25000,
  });

  await client.connect();
  try {
    const admin = await seedDefaultAdmin(client);
    console.log(`✅ Đã khởi tạo/khôi phục tài khoản Admin: ${admin.email} (${admin.ma}) [${admin.vai_tro_truy_cap}]`);
  } finally {
    await client.end();
  }
}

const isMain = process.argv[1] && resolve(process.argv[1]) === resolve(fileURLToPath(import.meta.url));
if (isMain) {
  runStandalone().catch((err) => {
    console.error("❌ Lỗi khi khởi tạo tài khoản Admin:", err);
    process.exit(1);
  });
}
