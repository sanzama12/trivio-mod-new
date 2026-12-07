/**
 * Dọn sạch toàn bộ bảng, view, hàm SQL & dữ liệu JSON thừa của các chức năng không sử dụng
 * (Tính điểm xét tuyển, Ưu tiên KV/UT, Mục tiêu /muc-tieu, Học liệu cũ):
 */
import { config } from "dotenv";
import { Client } from "pg";
import { databaseConnection } from "../tls";

config({ path: ".env.local", quiet: true });

async function cleanupScoringData() {
  const dbUrl = process.env.DATABASE_URL;
  if (!dbUrl) {
    console.error("❌ Không tìm thấy biến môi trường DATABASE_URL trong .env.local.");
    process.exit(1);
  }

  const client = new Client({
    ...databaseConnection(dbUrl),
    connectionTimeoutMillis: 20_000,
  });

  await client.connect();
  try {
    await client.query("BEGIN");

    await client.query(`DROP FUNCTION IF EXISTS trovio.tinh_diem_xet_tuyen(numeric, text, text, text) CASCADE`);
    await client.query(`DROP FUNCTION IF EXISTS trovio.tinh_diem_uu_tien_2023(numeric, numeric) CASCADE`);
    await client.query(`DROP FUNCTION IF EXISTS trovio.phan_loai_muc_do_phu_hop(numeric, numeric, text) CASCADE`);
    await client.query(`DROP TABLE IF EXISTS trovio.khu_vuc_uu_tien CASCADE`);
    await client.query(`DROP TABLE IF EXISTS trovio.doi_tuong_uu_tien CASCADE`);

    await client.query(`DROP VIEW IF EXISTS trovio.v_tai_lieu_cong_khai CASCADE`);
    await client.query(`DROP TABLE IF EXISTS trovio.su_kien_tai_lieu CASCADE`);
    await client.query(`DROP TABLE IF EXISTS trovio.tai_lieu_hoc_tap CASCADE`);
    await client.query(`DROP TABLE IF EXISTS trovio.tep_tai_lieu CASCADE`);
    await client.query(`DROP FUNCTION IF EXISTS trovio.bao_ve_cap_nhat_tai_lieu() CASCADE`);

    const userDataDocs = await client.query(
      `UPDATE trovio.tai_lieu_ung_dung
       SET noi_dung = noi_dung - 'profile' - 'goal',
           ngay_cap_nhat = now()
       WHERE bo_suu_tap = 'user-data'
         AND (noi_dung ? 'profile' OR noi_dung ? 'goal')`,
    );

    const funnelRows = await client.query(
      `DELETE FROM trovio.su_kien_phan_tich WHERE su_kien = 'score_saved'`,
    );
    await client.query(
      `ALTER TABLE trovio.su_kien_phan_tich DROP CONSTRAINT IF EXISTS su_kien_phan_tich_su_kien_check`,
    );
    await client.query(
      `ALTER TABLE trovio.su_kien_phan_tich ADD CONSTRAINT su_kien_phan_tich_su_kien_check
       CHECK (su_kien IN ('visit', 'chat_asked'))`,
    );

    const faqRows = await client.query<{ ma: string; noi_dung: unknown }>(
      `SELECT ma, noi_dung FROM trovio.tai_lieu_ung_dung WHERE bo_suu_tap = 'faq'`,
    );

    await client.query("COMMIT");

    console.log("✅ Đã đồng bộ & xóa sạch toàn bộ bảng/hàm/dữ liệu thừa trên PostgreSQL:");
    console.log(`   - Hồ sơ user-data đã gỡ profile/goal    : ${userDataDocs.rowCount ?? 0}`);
    console.log(`   - Sự kiện score_saved đã xóa            : ${funnelRows.rowCount ?? 0}`);
    console.log(`   - Bảng học liệu (tai_lieu_hoc_tap...)   : Đã xóa (DROP TABLE/VIEW)`);
    console.log(`   - Số bản ghi FAQ trong CSDL             : ${faqRows.rowCount ?? 0}`);
  } catch (err) {
    await client.query("ROLLBACK").catch(() => {});
    throw err;
  } finally {
    await client.end();
  }
}

cleanupScoringData().catch((err: unknown) => {
  const msg = err instanceof Error ? err.message : String(err);
  console.error(`❌ Lỗi khi dọn dữ liệu trên PostgreSQL: ${msg}`);
  process.exit(1);
});
