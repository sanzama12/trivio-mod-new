-- ==========================================================================
-- FILE 6: HỒ SƠ SO SÁNH CẤP NGÀNH HỌC (100% TIẾNG VIỆT KHÔNG DẤU)
-- Lưu trữ thông tin chuyên sâu có kiểm chứng ở CẤP NGÀNH (tên tiếng Anh,
-- mục tiêu đào tạo, môn học tiêu biểu, kỹ năng, tố chất, khó khăn khi học,
-- mức lương khảo sát kèm năm/khu vực, nhu cầu thị trường, ưu điểm & hạn chế).
-- Không tự bịa số liệu: trường chưa có khảo sát giữ NULL và hiển thị "Chưa có dữ liệu".
-- ==========================================================================

CREATE SCHEMA IF NOT EXISTS trovio;

CREATE TABLE IF NOT EXISTS trovio.ho_so_so_sanh_nganh (
  ma_nganh_id                      TEXT PRIMARY KEY REFERENCES trovio.nganh_dao_tao (ma) ON DELETE CASCADE,
  ten_tieng_anh                    TEXT,
  muc_tieu_dao_tao                 TEXT,
  mon_hoc_tieu_bieu                TEXT[] NOT NULL DEFAULT '{}',
  ky_nang_dao_tao                  TEXT[] NOT NULL DEFAULT '{}',
  ty_trong_ly_thuyet_thuc_hanh     TEXT,
  to_chat_phu_hop                  TEXT[] NOT NULL DEFAULT '{}',
  kien_thuc_nen_can_thiet          TEXT,
  mon_hoc_thu_thach                TEXT,
  yeu_cau_tu_hoc_thuc_hanh         TEXT,
  yeu_to_anh_huong_hoc_phi         TEXT,
  luu_y_xet_tuyen_dac_thu          TEXT,
  linh_vuc_lam_viec                TEXT,
  moi_truong_lam_viec              TEXT,
  loai_hinh_nha_tuyen_dung         TEXT,
  luong_khoi_diem_toi_thieu_vnd    INTEGER CHECK (luong_khoi_diem_toi_thieu_vnd IS NULL OR luong_khoi_diem_toi_thieu_vnd > 0),
  luong_khoi_diem_toi_da_vnd       INTEGER CHECK (luong_khoi_diem_toi_da_vnd IS NULL OR luong_khoi_diem_toi_da_vnd >= COALESCE(luong_khoi_diem_toi_thieu_vnd, 0)),
  luong_kinh_nghiem_toi_thieu_vnd  INTEGER CHECK (luong_kinh_nghiem_toi_thieu_vnd IS NULL OR luong_kinh_nghiem_toi_thieu_vnd > 0),
  luong_kinh_nghiem_toi_da_vnd     INTEGER CHECK (luong_kinh_nghiem_toi_da_vnd IS NULL OR luong_kinh_nghiem_toi_da_vnd >= COALESCE(luong_kinh_nghiem_toi_thieu_vnd, 0)),
  yeu_to_anh_huong_luong           TEXT,
  khu_vuc_khao_sat_luong           TEXT,
  nam_khao_sat_luong               SMALLINT CHECK (nam_khao_sat_luong IS NULL OR nam_khao_sat_luong BETWEEN 2018 AND 2100),
  tom_tat_nhu_cau_nhan_luc         TEXT,
  xu_huong_nghe_nghiep             TEXT,
  uu_diem                          TEXT[] NOT NULL DEFAULT '{}',
  han_che                          TEXT[] NOT NULL DEFAULT '{}',
  ten_nguon                        TEXT,
  duong_dan_nguon                  TEXT CHECK (duong_dan_nguon IS NULL OR duong_dan_nguon ~ '^https?://'),
  trang_thai_xac_minh              TEXT NOT NULL DEFAULT 'unverified'
    CHECK (trang_thai_xac_minh IN ('verified','unverified','estimated','projected','needs_update','unpublished','no_data','not_applicable')),
  ngay_cap_nhat                    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_ho_so_so_sanh_nganh_xac_minh
  ON trovio.ho_so_so_sanh_nganh (trang_thai_xac_minh);

COMMENT ON TABLE trovio.ho_so_so_sanh_nganh IS 'Hồ sơ dữ liệu mở rộng phục vụ so sánh cấp ngành học trên 11 nhóm tiêu chí chuẩn.';
