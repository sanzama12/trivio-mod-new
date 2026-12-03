-- ==========================================================================
-- FILE 5: HỒ SƠ SO SÁNH CẤP TRƯỜNG ĐẠI HỌC (100% TIẾNG VIỆT KHÔNG DẤU)
-- Lưu trữ các tiêu chí định lượng & định tính ở CẤP TRƯỜNG theo từng năm
-- (kiểm định, chính sách học phí, cơ sở vật chất, ký túc xá, việc làm, hoạt động SV)
-- kèm nguồn tham chiếu và trạng thái xác minh minh bạch.
-- ==========================================================================

CREATE SCHEMA IF NOT EXISTS trovio;

CREATE TABLE IF NOT EXISTS trovio.ho_so_so_sanh_truong (
  ma_truong_id                  TEXT PRIMARY KEY REFERENCES trovio.truong_dai_hoc (ma) ON DELETE CASCADE,
  nam_du_lieu                   SMALLINT CHECK (nam_du_lieu IS NULL OR nam_du_lieu BETWEEN 2015 AND 2100),
  dia_chi_tru_so                TEXT,
  chinh_sach_tang_hoc_phi       TEXT,
  cac_khoan_phi_khac            TEXT,
  trang_thai_kiem_dinh          TEXT,
  hieu_luc_kiem_dinh            TEXT,
  tom_tat_xep_hang              TEXT,
  he_thong_xep_hang             TEXT,
  nam_xep_hang                  SMALLINT CHECK (nam_xep_hang IS NULL OR nam_xep_hang BETWEEN 2015 AND 2100),
  so_luong_giang_vien           INTEGER CHECK (so_luong_giang_vien IS NULL OR so_luong_giang_vien > 0),
  ty_le_tien_si_phan_tram       NUMERIC(5, 2) CHECK (ty_le_tien_si_phan_tram IS NULL OR ty_le_tien_si_phan_tram BETWEEN 0 AND 100),
  nam_bao_cao_giang_vien        SMALLINT CHECK (nam_bao_cao_giang_vien IS NULL OR nam_bao_cao_giang_vien BETWEEN 2015 AND 2100),
  diem_noi_bat_nghien_cuu       TEXT,
  hop_tac_quoc_te               TEXT,
  ty_le_co_viec_lam_phan_tram   NUMERIC(5, 2) CHECK (ty_le_co_viec_lam_phan_tram IS NULL OR ty_le_co_viec_lam_phan_tram BETWEEN 0 AND 100),
  nam_khao_sat_viec_lam         SMALLINT CHECK (nam_khao_sat_viec_lam IS NULL OR nam_khao_sat_viec_lam BETWEEN 2015 AND 2100),
  pham_vi_khao_sat_viec_lam     TEXT,
  doi_tac_doanh_nghiep          TEXT,
  ho_tro_thuc_tap               TEXT,
  dien_tich_khuon_vien          TEXT,
  co_so_vat_chat                TEXT,
  the_thao_va_lms               TEXT,
  chi_tiet_hoc_bong             TEXT,
  ho_tro_tai_chinh              TEXT,
  co_ky_tuc_xa                  BOOLEAN,
  chi_phi_ktx_toi_thieu_vnd     INTEGER CHECK (chi_phi_ktx_toi_thieu_vnd IS NULL OR chi_phi_ktx_toi_thieu_vnd >= 0),
  chi_phi_ktx_toi_da_vnd        INTEGER CHECK (chi_phi_ktx_toi_da_vnd IS NULL OR chi_phi_ktx_toi_da_vnd >= 0),
  suc_chua_ktx                  INTEGER CHECK (suc_chua_ktx IS NULL OR suc_chua_ktx > 0),
  chi_tiet_ktx                  TEXT,
  tien_ich_khuon_vien           TEXT,
  cau_lac_bo_sinh_vien          TEXT,
  khoi_nghiep_va_trao_doi       TEXT,
  muc_do_hai_long_sinh_vien     TEXT,
  giao_thong_cong_cong          TEXT,
  cong_tuyen_sinh_url           TEXT CHECK (cong_tuyen_sinh_url IS NULL OR cong_tuyen_sinh_url ~ '^https?://'),
  ten_nguon                     TEXT,
  duong_dan_nguon               TEXT CHECK (duong_dan_nguon IS NULL OR duong_dan_nguon ~ '^https?://'),
  trang_thai_xac_minh           TEXT NOT NULL DEFAULT 'unverified'
    CHECK (trang_thai_xac_minh IN ('verified','unverified','estimated','projected','needs_update','unpublished','no_data','not_applicable')),
  ngay_cap_nhat                 TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_ho_so_so_sanh_truong_nam
  ON trovio.ho_so_so_sanh_truong (nam_du_lieu);

CREATE INDEX IF NOT EXISTS idx_ho_so_so_sanh_truong_xac_minh
  ON trovio.ho_so_so_sanh_truong (trang_thai_xac_minh);

COMMENT ON TABLE trovio.ho_so_so_sanh_truong IS 'Hồ sơ dữ liệu mở rộng phục vụ so sánh cấp trường đại học trên 10 nhóm tiêu chí chuẩn.';
