/**
 * Dọn sạch dữ liệu & bảng/hàm SQL của chức năng Tính điểm xét tuyển & Quy đổi chứng chỉ không sử dụng:
 * - Xóa các hàm SQL `tinh_diem_xet_tuyen`, `tinh_diem_uu_tien_2023`, `phan_loai_muc_do_phu_hop`
 * - Xóa bảng `trovio.khu_vuc_uu_tien`, `trovio.doi_tuong_uu_tien`
 * - Gỡ trường `profile` (hồ sơ điểm cũ) khỏi `user-data` trong `trovio.tai_lieu_ung_dung`
 * - Xóa sự kiện `score_saved` khỏi `trovio.su_kien_phan_tich` và siết lại CHECK constraint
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

    const userDataDocs = await client.query(
      `UPDATE trovio.tai_lieu_ung_dung
       SET noi_dung = noi_dung - 'profile',
           ngay_cap_nhat = now()
       WHERE bo_suu_tap = 'user-data'
         AND (noi_dung ? 'profile')`,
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

    await client.query("COMMIT");

    console.log("✅ Đã xóa sạch bảng, hàm & dữ liệu tính điểm / ưu tiên không dùng trong PostgreSQL:");
    console.log(`   - Hồ sơ user-data đã gỡ trường profile : ${userDataDocs.rowCount ?? 0}`);
    console.log(`   - Sự kiện score_saved đã xóa           : ${funnelRows.rowCount ?? 0}`);
    console.log(`   - Bảng khu_vuc_uu_tien & doi_tuong_uu_tien : Đã xóa (DROP TABLE)`);
    console.log(`   - Hàm tinh_diem_xet_tuyen / uu_tien    : Đã xóa (DROP FUNCTION)`);
  } catch (err) {
    await client.query("ROLLBACK").catch(() => {});
    throw err;
  } finally {
    await client.end();
  }
}

cleanupScoringData().catch((err: unknown) => {
  const msg = err instanceof Error ? err.message : String(err);
  console.error(`❌ Lỗi khi dọn dữ liệu tính điểm trên PostgreSQL: ${msg}`);
  process.exit(1);
});
