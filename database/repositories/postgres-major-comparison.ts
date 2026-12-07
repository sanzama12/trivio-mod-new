import "server-only";
import { query } from "../client";
import type { DataVerificationStatus, MajorComparisonProfileRecord } from "@/domain/major-comparison";

interface RawMajorProfileRow {
  ma_nganh_id: string;
  ten_tieng_anh: string | null;
  luu_y_xet_tuyen_dac_thu: string | null;
  uu_diem: string[] | null;
  han_che: string[] | null;
  ten_nguon: string | null;
  duong_dan_nguon: string | null;
  trang_thai_xac_minh: DataVerificationStatus;
  ngay_cap_nhat: Date | string | null;
}

function mapRow(r: RawMajorProfileRow): MajorComparisonProfileRecord {
  return {
    majorId: r.ma_nganh_id,
    englishName: r.ten_tieng_anh,
    specialAdmissionNotes: r.luu_y_xet_tuyen_dac_thu,
    prosSummary: Array.isArray(r.uu_diem) ? r.uu_diem : [],
    consSummary: Array.isArray(r.han_che) ? r.han_che : [],
    sourceLabel: r.ten_nguon,
    sourceUrl: r.duong_dan_nguon,
    verificationStatus: r.trang_thai_xac_minh,
    updatedAt: r.ngay_cap_nhat ? new Date(r.ngay_cap_nhat).toISOString().slice(0, 10) : null,
  };
}

export const postgresMajorComparisonProfileRepository = {
  async findByMajorIds(majorIds: string[]): Promise<Map<string, MajorComparisonProfileRecord>> {
    const cleanIds = [...new Set(majorIds.filter(Boolean))];
    if (cleanIds.length === 0) return new Map();

    try {
      const rows = await query<RawMajorProfileRow>(
        `SELECT ma_nganh_id, ten_tieng_anh, luu_y_xet_tuyen_dac_thu, uu_diem, han_che,
                ten_nguon, duong_dan_nguon, trang_thai_xac_minh, ngay_cap_nhat
           FROM trovio.ho_so_so_sanh_nganh
          WHERE ma_nganh_id = ANY($1::text[])`,
        [cleanIds],
      );
      return new Map(rows.map((r) => [r.ma_nganh_id, mapRow(r)]));
    } catch {
      return new Map();
    }
  },
};
