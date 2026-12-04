-- ==========================================================================
-- FILE 7: CHUẨN HÓA HOLLAND MINI-IP, NGHỀ NGHIỆP O*NET 31.0 & MAPPING NGÀNH
-- Tái sử dụng trực tiếp bảng `trovio.nganh_dao_tao` và `trovio.nguoi_dung`.
-- Không tạo danh mục ngành học trùng lặp; không ghi đè lịch sử kết quả cũ.
-- ==========================================================================

CREATE SCHEMA IF NOT EXISTS trovio;

-- 1. Dữ liệu nghề nghiệp chính thức O*NET Database (Scale ID = OI, thang 1..7)
CREATE TABLE IF NOT EXISTS trovio.nghe_nghiep_onet (
  ma_onet_soc        TEXT PRIMARY KEY CHECK (ma_onet_soc ~ '^[0-9]{2}-[0-9]{4}\.[0-9]{2}$'),
  ten_tieng_anh      TEXT NOT NULL CHECK (btrim(ten_tieng_anh) <> ''),
  ten_tieng_viet     TEXT,
  mo_ta_tieng_anh    TEXT NOT NULL DEFAULT '',
  mo_ta_tieng_viet   TEXT,
  diem_r             NUMERIC(4, 2) NOT NULL CHECK (diem_r BETWEEN 1 AND 7),
  diem_i             NUMERIC(4, 2) NOT NULL CHECK (diem_i BETWEEN 1 AND 7),
  diem_a             NUMERIC(4, 2) NOT NULL CHECK (diem_a BETWEEN 1 AND 7),
  diem_s             NUMERIC(4, 2) NOT NULL CHECK (diem_s BETWEEN 1 AND 7),
  diem_e             NUMERIC(4, 2) NOT NULL CHECK (diem_e BETWEEN 1 AND 7),
  diem_c             NUMERIC(4, 2) NOT NULL CHECK (diem_c BETWEEN 1 AND 7),
  job_zone           SMALLINT CHECK (job_zone IS NULL OR job_zone BETWEEN 1 AND 5),
  high_point_codes   TEXT[] NOT NULL DEFAULT '{}',
  phien_ban_du_lieu  TEXT NOT NULL CHECK (btrim(phien_ban_du_lieu) <> ''),
  ngay_cap_nhat_goc  TEXT,
  ngay_cap_nhat      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_nghe_nghiep_onet_job_zone
  ON trovio.nghe_nghiep_onet (job_zone);

CREATE INDEX IF NOT EXISTS idx_nghe_nghiep_onet_phien_ban
  ON trovio.nghe_nghiep_onet (phien_ban_du_lieu);

-- 2. Quan hệ nhiều-nhiều Ngành đào tạo Việt Nam <-> Nghề nghiệp O*NET-SOC
-- Chỉ các bản ghi `trang_thai_xac_minh = 'verified'` mới đi vào đề xuất ngành chính.
CREATE TABLE IF NOT EXISTS trovio.lien_ket_nganh_nghe (
  ma_nganh_id          TEXT NOT NULL REFERENCES trovio.nganh_dao_tao (ma) ON DELETE CASCADE,
  ma_onet_soc          TEXT NOT NULL REFERENCES trovio.nghe_nghiep_onet (ma_onet_soc) ON DELETE CASCADE,
  loai_lien_ket        TEXT NOT NULL CHECK (loai_lien_ket IN ('direct', 'extended')),
  nguon_chung_minh     TEXT NOT NULL CHECK (btrim(nguon_chung_minh) <> ''),
  ma_cip_tham_khao     TEXT[] NOT NULL DEFAULT '{}',
  trang_thai_xac_minh  TEXT NOT NULL DEFAULT 'draft'
    CHECK (trang_thai_xac_minh IN ('verified', 'draft', 'rejected')),
  phien_ban_mapping    TEXT NOT NULL CHECK (btrim(phien_ban_mapping) <> ''),
  ghi_chu              TEXT NOT NULL DEFAULT '',
  ngay_cap_nhat        TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (ma_nganh_id, ma_onet_soc)
);

CREATE INDEX IF NOT EXISTS idx_lien_ket_nganh_nghe_xac_minh
  ON trovio.lien_ket_nganh_nghe (trang_thai_xac_minh, loai_lien_ket, ma_onet_soc);

CREATE INDEX IF NOT EXISTS idx_lien_ket_nganh_nghe_nganh
  ON trovio.lien_ket_nganh_nghe (ma_nganh_id)
  WHERE trang_thai_xac_minh = 'verified';

-- 3. Lịch sử kết quả trắc nghiệm Holland cá nhân (tạo bản ghi mới mỗi lần nộp, không ghi đè cũ)
CREATE TABLE IF NOT EXISTS trovio.ket_qua_trac_nghiem (
  ma                       TEXT PRIMARY KEY,
  ma_nguoi_dung            TEXT REFERENCES trovio.nguoi_dung (ma) ON DELETE CASCADE,
  ma_chu_the               TEXT NOT NULL CHECK (btrim(ma_chu_the) <> ''),
  diem_r                   SMALLINT NOT NULL CHECK (diem_r BETWEEN 0 AND 40),
  diem_i                   SMALLINT NOT NULL CHECK (diem_i BETWEEN 0 AND 40),
  diem_a                   SMALLINT NOT NULL CHECK (diem_a BETWEEN 0 AND 40),
  diem_s                   SMALLINT NOT NULL CHECK (diem_s BETWEEN 0 AND 40),
  diem_e                   SMALLINT NOT NULL CHECK (diem_e BETWEEN 0 AND 40),
  diem_c                   SMALLINT NOT NULL CHECK (diem_c BETWEEN 0 AND 40),
  diem_toi_da              SMALLINT NOT NULL DEFAULT 20 CHECK (diem_toi_da IN (20, 40)),
  so_cau_tra_loi           SMALLINT NOT NULL DEFAULT 30 CHECK (so_cau_tra_loi IN (30, 60)),
  trang_thai               TEXT NOT NULL CHECK (trang_thai IN ('VALID', 'INVALID_PROFILE')),
  ly_do_trang_thai         TEXT,
  cau_tra_loi              JSONB,
  phien_ban_cau_hoi        TEXT NOT NULL,
  phien_ban_thuat_toan     TEXT NOT NULL,
  phien_ban_du_lieu_onet   TEXT NOT NULL,
  phien_ban_mapping        TEXT NOT NULL,
  tom_tat_ket_qua          JSONB,
  ngay_hoan_thanh          TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_ket_qua_trac_nghiem_nguoi_dung
  ON trovio.ket_qua_trac_nghiem (ma_nguoi_dung, ngay_hoan_thanh DESC)
  WHERE ma_nguoi_dung IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_ket_qua_trac_nghiem_chu_the
  ON trovio.ket_qua_trac_nghiem (ma_chu_the, ngay_hoan_thanh DESC);

COMMENT ON TABLE trovio.nghe_nghiep_onet IS
  'Dữ liệu nghề nghiệp chính thức O*NET Database (chỉ dùng Scale ID = OI cho 6 điểm RIASEC; Scale ID = IH lưu tách biệt trong high_point_codes).';
COMMENT ON TABLE trovio.lien_ket_nganh_nghe IS
  'Quan hệ nhiều-nhiều giữa ngành đào tạo Việt Nam (trovio.nganh_dao_tao) và nghề O*NET-SOC có nguồn chứng minh và trạng thái xác minh.';
COMMENT ON TABLE trovio.ket_qua_trac_nghiem IS
  'Lịch sử kết quả trắc nghiệm Holland RIASEC cá nhân, bảo toàn từng lần hoàn thành theo phiên bản dữ liệu và thuật toán.';
