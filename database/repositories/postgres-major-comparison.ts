import "server-only";
import { query } from "../client";
import type { DataVerificationStatus, MajorComparisonProfileRecord } from "@/domain/major-comparison";

interface RawMajorProfileRow {
  ma_nganh_id: string;
  ten_tieng_anh: string | null;
  muc_tieu_dao_tao: string | null;
  mon_hoc_tieu_bieu: string[] | null;
  ky_nang_dao_tao: string[] | null;
  ty_trong_ly_thuyet_thuc_hanh: string | null;
  to_chat_phu_hop: string[] | null;
  kien_thuc_nen_can_thiet: string | null;
  mon_hoc_thu_thach: string | null;
  yeu_cau_tu_hoc_thuc_hanh: string | null;
  yeu_to_anh_huong_hoc_phi: string | null;
  luu_y_xet_tuyen_dac_thu: string | null;
  linh_vuc_lam_viec: string | null;
  moi_truong_lam_viec: string | null;
  loai_hinh_nha_tuyen_dung: string | null;
  luong_khoi_diem_toi_thieu_vnd: number | null;
  luong_khoi_diem_toi_da_vnd: number | null;
  luong_kinh_nghiem_toi_thieu_vnd: number | null;
  luong_kinh_nghiem_toi_da_vnd: number | null;
  yeu_to_anh_huong_luong: string | null;
  khu_vuc_khao_sat_luong: string | null;
  nam_khao_sat_luong: number | null;
  tom_tat_nhu_cau_nhan_luc: string | null;
  xu_huong_nghe_nghiep: string | null;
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
    trainingObjective: r.muc_tieu_dao_tao,
    typicalSubjects: Array.isArray(r.mon_hoc_tieu_bieu) ? r.mon_hoc_tieu_bieu : [],
    trainedSkills: Array.isArray(r.ky_nang_dao_tao) ? r.ky_nang_dao_tao : [],
    theoryPracticeBalance: r.ty_trong_ly_thuyet_thuc_hanh,
    aptitudeTraits: Array.isArray(r.to_chat_phu_hop) ? r.to_chat_phu_hop : [],
    studyPrerequisites: r.kien_thuc_nen_can_thiet,
    challengingSubjects: r.mon_hoc_thu_thach,
    selfStudyPracticeDemand: r.yeu_cau_tu_hoc_thuc_hanh,
    tuitionCostFactors: r.yeu_to_anh_huong_hoc_phi,
    specialAdmissionNotes: r.luu_y_xet_tuyen_dac_thu,
    workDomains: r.linh_vuc_lam_viec,
    workEnvironment: r.moi_truong_lam_viec,
    employerTypes: r.loai_hinh_nha_tuyen_dung,
    entrySalaryMinVnd: r.luong_khoi_diem_toi_thieu_vnd,
    entrySalaryMaxVnd: r.luong_khoi_diem_toi_da_vnd,
    expSalaryMinVnd: r.luong_kinh_nghiem_toi_thieu_vnd,
    expSalaryMaxVnd: r.luong_kinh_nghiem_toi_da_vnd,
    salaryFactors: r.yeu_to_anh_huong_luong,
    salarySurveyRegion: r.khu_vuc_khao_sat_luong,
    salarySurveyYear: r.nam_khao_sat_luong,
    marketDemandSummary: r.tom_tat_nhu_cau_nhan_luc,
    careerTrendsSummary: r.xu_huong_nghe_nghiep,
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
        `SELECT *
           FROM trovio.ho_so_so_sanh_nganh
          WHERE ma_nganh_id = ANY($1::text[])`,
        [cleanIds],
      );
      return new Map(rows.map((r) => [r.ma_nganh_id, mapRow(r)]));
    } catch (err) {
      const code = (err as { code?: string } | null)?.code;
      if (code === "42P01" || code === "3F000") return new Map();
      return new Map();
    }
  },
};
