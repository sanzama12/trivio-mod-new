/**
 * Dọn sạch vĩnh viễn dữ liệu của chức năng Đã lưu & Nguyện vọng / Chia sẻ nguyện vọng đã ngừng hỗ trợ:
 * - Xóa các bản ghi `bo_suu_tap IN ('share', 'share-comment')` trong `trovio.tai_lieu_ung_dung`
 * - Gỡ các trường `saved`, `wishlist`, `myChoices` khỏi payload `user-data` trong `trovio.tai_lieu_ung_dung`
 * - Xóa các sự kiện cũ (`program_save`, `wishlist_add`, `program_saved`, `wishlist_added`, `share_created`)
 * - Xóa bảng `trovio.lien_ket_chia_se` (nếu còn tồn tại)
 */
import { config } from "dotenv";
import { Client } from "pg";
import { databaseConnection } from "../tls";

config({ path: ".env.local", quiet: true });

async function cleanupWishlistData() {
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

    const shareDocs = await client.query(
      `DELETE FROM trovio.tai_lieu_ung_dung
       WHERE bo_suu_tap IN ('share', 'share-comment', 'qa-question')
          OR (bo_suu_tap = 'notification' AND noi_dung->>'kind' = 'qa-answer')`,
    );

    const userDataDocs = await client.query(
      `UPDATE trovio.tai_lieu_ung_dung
       SET noi_dung = noi_dung - 'saved' - 'wishlist' - 'myChoices',
           ngay_cap_nhat = now()
       WHERE bo_suu_tap = 'user-data'
         AND (noi_dung ? 'saved' OR noi_dung ? 'wishlist' OR noi_dung ? 'myChoices')`,
    );

    const usageRows = await client.query(
      `DELETE FROM trovio.su_kien_su_dung WHERE loai IN ('program_save', 'wishlist_add')`,
    );
    await client.query(
      `ALTER TABLE trovio.su_kien_su_dung DROP CONSTRAINT IF EXISTS su_kien_su_dung_loai_check`,
    );
    await client.query(
      `ALTER TABLE trovio.su_kien_su_dung ADD CONSTRAINT su_kien_su_dung_loai_check
       CHECK (loai IN ('school_view', 'major_view', 'program_view', 'search', 'school_save', 'major_save'))`,
    );

    const funnelRows = await client.query(
      `DELETE FROM trovio.su_kien_phan_tich WHERE su_kien IN ('program_saved', 'wishlist_added', 'share_created')`,
    );
    await client.query(
      `ALTER TABLE trovio.su_kien_phan_tich DROP CONSTRAINT IF EXISTS su_kien_phan_tich_su_kien_check`,
    );
    await client.query(
      `ALTER TABLE trovio.su_kien_phan_tich ADD CONSTRAINT su_kien_phan_tich_su_kien_check
       CHECK (su_kien IN ('visit', 'score_saved', 'chat_asked'))`,
    );

    await client.query(`DROP TABLE IF EXISTS trovio.lien_ket_chia_se CASCADE`);

    await client.query("COMMIT");

    console.log("✅ Đã xóa sạch dữ liệu Đã lưu & Nguyện vọng trong PostgreSQL:");
    console.log(`   - Tài liệu share / share-comment đã xóa : ${shareDocs.rowCount ?? 0}`);
    console.log(`   - Hồ sơ user-data đã gỡ saved/wishlist/myChoices : ${userDataDocs.rowCount ?? 0}`);
    console.log(`   - Sự kiện sử dụng cũ đã xóa             : ${usageRows.rowCount ?? 0}`);
    console.log(`   - Sự kiện phễu cũ đã xóa                : ${funnelRows.rowCount ?? 0}`);
    console.log(`   - Bảng trovio.lien_ket_chia_se          : Đã xóa (DROP TABLE IF EXISTS)`);
  } catch (err) {
    await client.query("ROLLBACK").catch(() => {});
    throw err;
  } finally {
    await client.end();
  }
}

cleanupWishlistData().catch((err: unknown) => {
  const code = typeof err === "object" && err !== null && "code" in err ? String((err as { code?: unknown }).code) : "";
  const msg = err instanceof Error ? err.message : String(err);
  console.error(`❌ Không thể thực thi xóa trực tiếp trên PostgreSQL${code ? ` (mã lỗi ${code})` : ""}: ${msg}`);
  process.exit(1);
});
