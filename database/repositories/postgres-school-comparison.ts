import "server-only";
import { query } from "../client";
import type { DataVerificationStatus, SchoolComparisonProfileRecord } from "@/domain/school-comparison";

interface RawProfileRow {
  ma_truong_id: string;
  nam_du_lieu: number | null;
  dia_chi_tru_so: string | null;
  chinh_sach_tang_hoc_phi: string | null;
  cac_khoan_phi_khac: string | null;
  trang_thai_kiem_dinh: string | null;
  hieu_luc_kiem_dinh: string | null;
  tom_tat_xep_hang: string | null;
  he_thong_xep_hang: string | null;
  nam_xep_hang: number | null;
  so_luong_giang_vien: number | null;
  ty_le_tien_si_phan_tram: string | number | null;
  nam_bao_cao_giang_vien: number | null;
  diem_noi_bat_nghien_cuu: string | null;
  hop_tac_quoc_te: string | null;
  ty_le_co_viec_lam_phan_tram: string | number | null;
  nam_khao_sat_viec_lam: number | null;
  pham_vi_khao_sat_viec_lam: string | null;
  doi_tac_doanh_nghiep: string | null;
  ho_tro_thuc_tap: string | null;
  dien_tich_khuon_vien: string | null;
  co_so_vat_chat: string | null;
  the_thao_va_lms: string | null;
  chi_tiet_hoc_bong: string | null;
  ho_tro_tai_chinh: string | null;
  co_ky_tuc_xa: boolean | null;
  chi_phi_ktx_toi_thieu_vnd: number | null;
  chi_phi_ktx_toi_da_vnd: number | null;
  suc_chua_ktx: number | null;
  chi_tiet_ktx: string | null;
  tien_ich_khuon_vien: string | null;
  cau_lac_bo_sinh_vien: string | null;
  khoi_nghiep_va_trao_doi: string | null;
  muc_do_hai_long_sinh_vien: string | null;
  giao_thong_cong_cong: string | null;
  cong_tuyen_sinh_url: string | null;
  ten_nguon: string | null;
  duong_dan_nguon: string | null;
  trang_thai_xac_minh: DataVerificationStatus;
  ngay_cap_nhat: Date | string | null;
}

const toNum = (v: string | number | null | undefined): number | null => {
  if (v == null) return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
};

function mapRow(r: RawProfileRow): SchoolComparisonProfileRecord {
  return {
    schoolId: r.ma_truong_id,
    dataYear: r.nam_du_lieu,
    headquartersAddress: r.dia_chi_tru_so,
    tuitionIncreasePolicy: r.chinh_sach_tang_hoc_phi,
    mandatoryOtherFees: r.cac_khoan_phi_khac,
    accreditationStatus: r.trang_thai_kiem_dinh,
    accreditationValidUntil: r.hieu_luc_kiem_dinh,
    rankingsSummary: r.tom_tat_xep_hang,
    rankingSystem: r.he_thong_xep_hang,
    rankingYear: r.nam_xep_hang,
    facultyCount: r.so_luong_giang_vien,
    phdRatioPercent: toNum(r.ty_le_tien_si_phan_tram),
    facultyReportYear: r.nam_bao_cao_giang_vien,
    researchHighlights: r.diem_noi_bat_nghien_cuu,
    internationalCooperation: r.hop_tac_quoc_te,
    employmentRatePercent: toNum(r.ty_le_co_viec_lam_phan_tram),
    employmentSurveyYear: r.nam_khao_sat_viec_lam,
    employmentSurveyScope: r.pham_vi_khao_sat_viec_lam,
    enterprisePartnersSummary: r.doi_tac_doanh_nghiep,
    internshipSupportSummary: r.ho_tro_thuc_tap,
    campusAreaDesc: r.dien_tich_khuon_vien,
    facilitiesSummary: r.co_so_vat_chat,
    sportsLmsSummary: r.the_thao_va_lms,
    scholarshipPolicyDetail: r.chi_tiet_hoc_bong,
    financialAidSummary: r.ho_tro_tai_chinh,
    hasDormitory: r.co_ky_tuc_xa,
    dormitoryCostMinVnd: r.chi_phi_ktx_toi_thieu_vnd,
    dormitoryCostMaxVnd: r.chi_phi_ktx_toi_da_vnd,
    dormitoryCapacity: r.suc_chua_ktx,
    dormitoryDetails: r.chi_tiet_ktx,
    campusServicesSummary: r.tien_ich_khuon_vien,
    studentClubsSummary: r.cau_lac_bo_sinh_vien,
    startupExchangeSummary: r.khoi_nghiep_va_trao_doi,
    studentSatisfactionSummary: r.muc_do_hai_long_sinh_vien,
    publicTransportSummary: r.giao_thong_cong_cong,
    admissionPortalUrl: r.cong_tuyen_sinh_url,
    sourceLabel: r.ten_nguon,
    sourceUrl: r.duong_dan_nguon,
    verificationStatus: r.trang_thai_xac_minh,
    updatedAt: r.ngay_cap_nhat ? new Date(r.ngay_cap_nhat).toISOString().slice(0, 10) : null,
  };
}

export const postgresSchoolComparisonProfileRepository = {
  async findBySchoolIds(schoolIds: string[]): Promise<Map<string, SchoolComparisonProfileRecord>> {
    const cleanIds = [...new Set(schoolIds.filter(Boolean))];
    if (cleanIds.length === 0) return new Map();

    try {
      const rows = await query<RawProfileRow>(
        `SELECT *
           FROM trovio.ho_so_so_sanh_truong
          WHERE ma_truong_id = ANY($1::text[])`,
        [cleanIds],
      );
      return new Map(rows.map((r) => [r.ma_truong_id, mapRow(r)]));
    } catch (err) {
      const code = (err as { code?: string } | null)?.code;
      if (code === "42P01" || code === "3F000") return new Map();
      return new Map();
    }
  },
};
