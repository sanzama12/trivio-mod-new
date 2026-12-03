import { afterCommit, query, withTransaction } from "@database/client";
import { invalidatePostgresCache } from "./postgres";
import { invalidateDiscoveryStats } from "./postgres-catalog";
import type { ProgramAdminRepository } from "./types";

export const postgresProgramAdminRepository: ProgramAdminRepository = {
  // Các thay đổi được lưu trực tiếp vào bảng quan hệ tiếng Việt; không dùng lớp phủ JSON.
  hasEdits: async (programId) =>
    (await query("SELECT 1 FROM trovio.ban_goc_chuong_trinh WHERE ma_chuong_trinh = $1", [programId])).length > 0,
  async listEditedIds() {
    return (await query<{ ma_chuong_trinh: string }>("SELECT ma_chuong_trinh FROM trovio.ban_goc_chuong_trinh ORDER BY ma_chuong_trinh"))
      .map((row) => row.ma_chuong_trinh);
  },
  async patchProgram(programId, patch, audit) {
    await withTransaction(async () => {
      await query("SELECT trovio.luu_ban_sua_chuong_trinh($1, $2::jsonb)", [programId, patch == null ? null : JSON.stringify(patch)]);
      await query(`INSERT INTO trovio.tai_lieu_ung_dung(bo_suu_tap,ma,ma_chu_so_huu,ma_cha,trang_thai,noi_dung)
        VALUES ('audit',$1,$2,$3,$4,$5::jsonb)`,
        [audit.id, audit.actorId, audit.programId, audit.targetType ?? "program", JSON.stringify(audit)]);
      afterCommit(invalidatePostgresCache);
      afterCommit(invalidateDiscoveryStats);
    });
  },
  async patchProgramsBatch(entries) {
    if (!entries.length) return;
    await withTransaction(async () => {
      const payload = JSON.stringify([...entries].sort((a, b) => a.programId.localeCompare(b.programId)));
      await query(`SELECT trovio.luu_ban_sua_chuong_trinh(item->>'programId', item->'patch')
        FROM jsonb_array_elements($1::jsonb) items(item) ORDER BY item->>'programId'`, [payload]);
      await query(`INSERT INTO trovio.tai_lieu_ung_dung(bo_suu_tap,ma,ma_chu_so_huu,ma_cha,trang_thai,noi_dung)
        SELECT 'audit', item->'audit'->>'id', item->'audit'->>'actorId', item->>'programId',
          COALESCE(item->'audit'->>'targetType','program'), item->'audit'
        FROM jsonb_array_elements($1::jsonb) items(item)`, [payload]);
      afterCommit(invalidatePostgresCache);
      afterCommit(invalidateDiscoveryStats);
    });
  },
  async listAudit(limit = 50) {
    return (await query<{ payload: Awaited<ReturnType<ProgramAdminRepository["listAudit"]>>[number] }>(
      `SELECT noi_dung AS payload FROM trovio.tai_lieu_ung_dung WHERE bo_suu_tap='audit' AND trang_thai='program'
       ORDER BY ngay_cap_nhat DESC LIMIT $1`, [Math.max(1, Math.min(10000, limit))])).map((row) => row.payload);
  },
};
