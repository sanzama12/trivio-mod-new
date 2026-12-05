-- ==========================================================================
-- FILE 1/3: LƯỢC ĐỒ CSDL TIẾNG VIỆT, THUẬT TOÁN SQL & CHỈ MỤC TỐC ĐỘ CAO
-- Xuất bản: 2026-12-05T14:25:10.669Z
-- ==========================================================================

-- ==========================================================================
-- LƯỢC ĐỒ CƠ SỞ DỮ LIỆU TRIOVO — THIẾT KẾ 100% TIẾNG VIỆT KHÔNG DẤU (PostgreSQL 14+)
-- Bao gồm toàn bộ 38 bảng lõi trong schema `trovio`, 4 View, 11 Hàm SQL,
-- toàn bộ chỉ mục (Index), ràng buộc toàn vẹn (PK/FK/CHECK) và chú thích tiếng Việt.
-- (2 bảng hồ sơ so sánh chuyên sâu nằm ở file 05 & 06; 4 bảng Chatbot KB ở file 04.)
-- ==========================================================================

CREATE SCHEMA IF NOT EXISTS trovio;
SET search_path TO trovio, public;

-- ==========================================================================
-- 0. HÀM TIỆN ÍCH & TRIGGER DÙNG CHUNG
-- ==========================================================================

CREATE OR REPLACE FUNCTION trovio.cap_nhat_thoi_gian()
RETURNS trigger LANGUAGE plpgsql SET search_path TO 'trovio', 'public' AS $$
BEGIN
  NEW.ngay_cap_nhat := now();
  RETURN NEW;
END $$;

CREATE OR REPLACE FUNCTION trovio.chuan_hoa_tieng_viet(van_ban text)
RETURNS text LANGUAGE sql IMMUTABLE PARALLEL SAFE STRICT AS $$
  SELECT lower(
    translate(
      van_ban,
      'àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđÀÁẠẢÃÂẦẤẬẨẪĂẰẮẶẲẴÈÉẸẺẼÊỀẾỆỂỄÌÍỊỈĨÒÓỌỎÕÔỒỐỘỔỖƠỜỚỢỞỠÙÚỤỦŨƯỪỨỰỬỮỲÝỴỶỸĐ',
      'aaaaaaaaaaaaaaaaaeeeeeeeeeeeiiiiiooooooooooooooooouuuuuuuuuuuyyyyydaaaaaaaaaaaaaaaaaeeeeeeeeeeeiiiiiooooooooooooooooouuuuuuuuuuuyyyyyd'
    )
  );
$$;

CREATE OR REPLACE FUNCTION trovio.chan_doi_dinh_danh()
RETURNS trigger LANGUAGE plpgsql SET search_path TO 'trovio', 'public' AS $$
BEGIN
  IF NEW.ma IS DISTINCT FROM OLD.ma THEN
    RAISE EXCEPTION 'Mã định danh (ma) của bảng % là bất biến; hãy cập nhật mã nghiệp vụ hoặc đường dẫn tĩnh thay vì đổi mã khoá chính', TG_TABLE_NAME;
  END IF;
  RETURN NEW;
END $$;

-- ==========================================================================
-- 1. DANH MỤC THAM CHIẾU (9 BẢNG)
-- ==========================================================================

CREATE TABLE IF NOT EXISTS trovio.khu_vuc (
  ma   TEXT PRIMARY KEY CHECK (ma IN ('bac', 'trung', 'nam')),
  ten  TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS trovio.khu_vuc_uu_tien (
  ma        TEXT PRIMARY KEY CHECK (ma IN ('KV1', 'KV2-NT', 'KV2', 'KV3')),
  ten       TEXT NOT NULL,
  diem_cong NUMERIC(4, 2) NOT NULL CHECK (diem_cong BETWEEN 0 AND 1)
);

CREATE TABLE IF NOT EXISTS trovio.doi_tuong_uu_tien (
  ma        TEXT PRIMARY KEY CHECK (ma IN ('none', 'UT1', 'UT2')),
  ten       TEXT NOT NULL,
  diem_cong NUMERIC(4, 2) NOT NULL CHECK (diem_cong BETWEEN 0 AND 2)
);

CREATE TABLE IF NOT EXISTS trovio.phuong_thuc_xet_tuyen (
  ma                   TEXT PRIMARY KEY CHECK (ma IN ('thpt', 'hocba', 'dgnl-hn', 'dgnl-hcm', 'tsa')),
  ten                  TEXT NOT NULL,
  ten_ngan             TEXT NOT NULL,
  diem_toi_da          NUMERIC(7, 2) NOT NULL CHECK (diem_toi_da > 0),
  he_so                NUMERIC(6, 2) NOT NULL CHECK (he_so > 0),
  so_chu_so_thap_phan  SMALLINT NOT NULL CHECK (so_chu_so_thap_phan BETWEEN 0 AND 2),
  can_to_hop           BOOLEAN NOT NULL
);

CREATE TABLE IF NOT EXISTS trovio.mon_hoc (
  ma       TEXT PRIMARY KEY,
  ten      TEXT NOT NULL,
  ten_ngan TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS trovio.to_hop_mon (
  ma TEXT PRIMARY KEY CHECK (ma ~ '^[A-Z][0-9]{2}$')
);

CREATE TABLE IF NOT EXISTS trovio.to_hop_mon_chi_tiet (
  ma_to_hop  TEXT NOT NULL REFERENCES trovio.to_hop_mon (ma) ON DELETE CASCADE,
  vi_tri     SMALLINT NOT NULL CHECK (vi_tri BETWEEN 1 AND 3),
  ma_mon_hoc TEXT NOT NULL REFERENCES trovio.mon_hoc (ma),
  PRIMARY KEY (ma_to_hop, vi_tri),
  UNIQUE (ma_to_hop, ma_mon_hoc)
);

CREATE TABLE IF NOT EXISTS trovio.nguon_du_lieu (
  ma               TEXT PRIMARY KEY,
  tieu_de          TEXT NOT NULL,
  don_vi_phat_hanh TEXT NOT NULL,
  nam              SMALLINT NOT NULL CHECK (nam BETWEEN 1990 AND 2100),
  duong_dan        TEXT CHECK (duong_dan IS NULL OR duong_dan ~ '^https?://'),
  loai             TEXT NOT NULL CHECK (loai IN ('van-ban', 'thong-ke', 'khao-sat-truong', 'bao-chi', 'khao-sat-doanh-nghiep', 'minh-hoa')),
  do_tin_cay       TEXT NOT NULL CHECK (do_tin_cay IN ('cao', 'trung-binh', 'tham-khao', 'minh-hoa')),
  ghi_chu          TEXT NOT NULL DEFAULT '',
  ngay_truy_cap    DATE NOT NULL,
  tu_tao           BOOLEAN NOT NULL DEFAULT false
);

CREATE TABLE IF NOT EXISTS trovio.moc_chuan_diem (
  ma       TEXT PRIMARY KEY,
  nhan     TEXT NOT NULL,
  gia_tri  NUMERIC NOT NULL,
  don_vi   TEXT NOT NULL,
  nam      SMALLINT NOT NULL,
  ma_nguon TEXT NOT NULL REFERENCES trovio.nguon_du_lieu (ma)
);

-- ==========================================================================
-- 2. DANH MỤC TUYỂN SINH: NHÓM NGÀNH, TRƯỜNG, NGÀNH, CHƯƠNG TRÌNH (12 BẢNG)
-- ==========================================================================

CREATE TABLE IF NOT EXISTS trovio.nhom_nganh (
  ma             TEXT PRIMARY KEY,
  duong_dan_tinh TEXT NOT NULL UNIQUE,
  ten            TEXT NOT NULL,
  bieu_tuong     TEXT NOT NULL,
  tong_mau       TEXT NOT NULL CHECK (tong_mau IN ('primary', 'accent', 'success', 'danger', 'pink', 'teal', 'violet', 'slate')),
  vi_tri         SMALLINT NOT NULL DEFAULT 0 CHECK (vi_tri >= 0),
  mo_ta          TEXT NOT NULL DEFAULT '' CHECK (length(mo_ta) <= 320),
  noi_bat        BOOLEAN NOT NULL DEFAULT true,
  da_an          BOOLEAN NOT NULL DEFAULT false,
  ngay_tao       TIMESTAMPTZ NOT NULL DEFAULT now(),
  ngay_cap_nhat  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_nhom_nganh_thu_tu_cong_khai ON trovio.nhom_nganh (noi_bat DESC, vi_tri, ten) WHERE NOT da_an;
DROP TRIGGER IF EXISTS trg_nhom_nganh_cap_nhat ON trovio.nhom_nganh;
CREATE TRIGGER trg_nhom_nganh_cap_nhat BEFORE UPDATE ON trovio.nhom_nganh FOR EACH ROW EXECUTE FUNCTION trovio.cap_nhat_thoi_gian();

CREATE TABLE IF NOT EXISTS trovio.truong_dai_hoc (
  ma                TEXT PRIMARY KEY DEFAULT ('sch-' || gen_random_uuid()::text),
  duong_dan_tinh    TEXT NOT NULL UNIQUE,
  ma_truong         TEXT NOT NULL UNIQUE CHECK (btrim(ma_truong) <> ''),
  ten               TEXT NOT NULL,
  ten_viet_tat      TEXT NOT NULL,
  loai_hinh         TEXT NOT NULL CHECK (loai_hinh IN ('cong-lap', 'tu-thuc', 'quoc-te')),
  ma_khu_vuc        TEXT NOT NULL REFERENCES trovio.khu_vuc (ma),
  tinh_thanh        TEXT NOT NULL,
  nam_thanh_lap     SMALLINT CHECK (nam_thanh_lap IS NULL OR nam_thanh_lap BETWEEN 1800 AND 2100),
  quy_mo_sinh_vien  INTEGER CHECK (quy_mo_sinh_vien IS NULL OR quy_mo_sinh_vien >= 0),
  diem_noi_bat      TEXT NOT NULL DEFAULT '',
  trang_web         TEXT NOT NULL DEFAULT '' CHECK (trang_web = '' OR trang_web ~ '^https?://'),
  anh_logo          TEXT CHECK (anh_logo IS NULL OR anh_logo ~ '^https://'),
  anh_bia           TEXT CHECK (anh_bia IS NULL OR anh_bia ~ '^https://'),
  mo_ta             TEXT NOT NULL DEFAULT '',
  hoc_bong          TEXT NOT NULL DEFAULT '',
  da_an             BOOLEAN NOT NULL DEFAULT false,
  tu_tao            BOOLEAN NOT NULL DEFAULT false,
  ngay_tao          TIMESTAMPTZ NOT NULL DEFAULT now(),
  ngay_cap_nhat     TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_truong_dai_hoc_khu_vuc ON trovio.truong_dai_hoc (ma_khu_vuc) WHERE NOT da_an;
DROP TRIGGER IF EXISTS trg_truong_dai_hoc_cap_nhat ON trovio.truong_dai_hoc;
CREATE TRIGGER trg_truong_dai_hoc_cap_nhat BEFORE UPDATE ON trovio.truong_dai_hoc FOR EACH ROW EXECUTE FUNCTION trovio.cap_nhat_thoi_gian();
DROP TRIGGER IF EXISTS trg_truong_dai_hoc_bat_bien ON trovio.truong_dai_hoc;
CREATE TRIGGER trg_truong_dai_hoc_bat_bien BEFORE UPDATE ON trovio.truong_dai_hoc FOR EACH ROW EXECUTE FUNCTION trovio.chan_doi_dinh_danh();

CREATE TABLE IF NOT EXISTS trovio.co_so_dao_tao (
  ma           BIGINT GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY,
  ma_truong_id TEXT NOT NULL REFERENCES trovio.truong_dai_hoc (ma) ON DELETE CASCADE,
  ten_co_so    TEXT NOT NULL,
  vi_tri       SMALLINT NOT NULL DEFAULT 0,
  UNIQUE (ma_truong_id, ten_co_so)
);

CREATE TABLE IF NOT EXISTS trovio.nganh_dao_tao (
  ma                TEXT PRIMARY KEY DEFAULT ('maj-' || gen_random_uuid()::text),
  duong_dan_tinh    TEXT NOT NULL UNIQUE,
  ma_nganh          TEXT CHECK (ma_nganh IS NULL OR (ma_nganh ~ '^[0-9]{7}$' AND ma_nganh NOT LIKE '799%')),
  ten               TEXT NOT NULL,
  ma_nhom_nganh     TEXT NOT NULL REFERENCES trovio.nhom_nganh (ma),
  tom_tat           TEXT NOT NULL DEFAULT '',
  mo_ta             TEXT NOT NULL DEFAULT '',
  nhu_cau_nhan_luc  TEXT NOT NULL DEFAULT 'Trung bình',
  toc_do_tang_truong NUMERIC NOT NULL DEFAULT 0,
  da_an             BOOLEAN NOT NULL DEFAULT false,
  tu_tao            BOOLEAN NOT NULL DEFAULT false,
  ngay_tao          TIMESTAMPTZ NOT NULL DEFAULT now(),
  ngay_cap_nhat     TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_nganh_dao_tao_nhom ON trovio.nganh_dao_tao (ma_nhom_nganh);
CREATE UNIQUE INDEX IF NOT EXISTS uq_nganh_dao_tao_ma_nganh ON trovio.nganh_dao_tao (ma_nganh) WHERE ma_nganh IS NOT NULL;
DROP TRIGGER IF EXISTS trg_nganh_dao_tao_cap_nhat ON trovio.nganh_dao_tao;
CREATE TRIGGER trg_nganh_dao_tao_cap_nhat BEFORE UPDATE ON trovio.nganh_dao_tao FOR EACH ROW EXECUTE FUNCTION trovio.cap_nhat_thoi_gian();
DROP TRIGGER IF EXISTS trg_nganh_dao_tao_bat_bien ON trovio.nganh_dao_tao;
CREATE TRIGGER trg_nganh_dao_tao_bat_bien BEFORE UPDATE ON trovio.nganh_dao_tao FOR EACH ROW EXECUTE FUNCTION trovio.chan_doi_dinh_danh();

CREATE TABLE IF NOT EXISTS trovio.ra_soat_ma_nganh (
  ma_nganh_id   TEXT PRIMARY KEY REFERENCES trovio.nganh_dao_tao (ma) ON DELETE CASCADE,
  ma_goc        TEXT NOT NULL,
  ly_do         TEXT NOT NULL CHECK (ly_do IN ('generated_or_nonstandard', 'duplicate')),
  ngay_ghi_nhan TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS trovio.chuong_trinh_dao_tao (
  ma                      TEXT PRIMARY KEY DEFAULT ('prg-' || gen_random_uuid()::text),
  duong_dan_tinh          TEXT NOT NULL UNIQUE,
  ma_truong_id            TEXT NOT NULL REFERENCES trovio.truong_dai_hoc (ma),
  ma_nganh_id             TEXT NOT NULL REFERENCES trovio.nganh_dao_tao (ma),
  ten                     TEXT NOT NULL,
  ma_xet_tuyen            TEXT NOT NULL CHECK (btrim(ma_xet_tuyen) <> ''),
  he_dao_tao              TEXT NOT NULL CHECK (he_dao_tao IN ('Chính quy', 'Chất lượng cao', 'Tiên tiến', 'Quốc tế')),
  co_so                   TEXT NOT NULL DEFAULT '',
  hoc_phi_toi_thieu       NUMERIC(8, 2) NOT NULL CHECK (hoc_phi_toi_thieu >= 0),
  hoc_phi_toi_da          NUMERIC(8, 2) NOT NULL,
  so_nam_dao_tao          NUMERIC(3, 1) NOT NULL CHECK (so_nam_dao_tao BETWEEN 1 AND 8),
  chi_tieu                INTEGER NOT NULL CHECK (chi_tieu >= 0),
  muc_do_canh_tranh       TEXT NOT NULL CHECK (muc_do_canh_tranh IN ('Cao', 'Trung bình', 'Thấp')),
  tong_quan               TEXT NOT NULL DEFAULT '',
  ky_cap_nhat             TEXT NOT NULL CHECK (ky_cap_nhat ~ '^[0-9]{4}-[0-9]{2}$'),
  nguon_du_lieu           TEXT NOT NULL DEFAULT '',
  duong_dan_nguon         TEXT CHECK (duong_dan_nguon IS NULL OR duong_dan_nguon ~ '^https://'),
  ngay_kiem_tra_nguon     DATE,
  ghi_chu_nguon           TEXT,
  ngay_admin_xac_minh     DATE,
  ngay_truong_xac_minh    DATE,
  ghi_chu_truong_xac_minh TEXT,
  da_an                   BOOLEAN NOT NULL DEFAULT false,
  tu_tao                  BOOLEAN NOT NULL DEFAULT false,
  ngay_tao                TIMESTAMPTZ NOT NULL DEFAULT now(),
  ngay_cap_nhat           TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (hoc_phi_toi_da >= hoc_phi_toi_thieu),
  UNIQUE (ma_truong_id, ma_xet_tuyen)
);
CREATE INDEX IF NOT EXISTS idx_ctdt_truong ON trovio.chuong_trinh_dao_tao (ma_truong_id) WHERE NOT da_an;
CREATE INDEX IF NOT EXISTS idx_ctdt_nganh ON trovio.chuong_trinh_dao_tao (ma_nganh_id) WHERE NOT da_an;
DROP TRIGGER IF EXISTS trg_ctdt_cap_nhat ON trovio.chuong_trinh_dao_tao;
CREATE TRIGGER trg_ctdt_cap_nhat BEFORE UPDATE ON trovio.chuong_trinh_dao_tao FOR EACH ROW EXECUTE FUNCTION trovio.cap_nhat_thoi_gian();
DROP TRIGGER IF EXISTS trg_ctdt_bat_bien ON trovio.chuong_trinh_dao_tao;
CREATE TRIGGER trg_ctdt_bat_bien BEFORE UPDATE ON trovio.chuong_trinh_dao_tao FOR EACH ROW EXECUTE FUNCTION trovio.chan_doi_dinh_danh();

CREATE TABLE IF NOT EXISTS trovio.chuong_trinh_to_hop (
  ma_chuong_trinh TEXT NOT NULL REFERENCES trovio.chuong_trinh_dao_tao (ma) ON DELETE CASCADE,
  ma_to_hop       TEXT NOT NULL REFERENCES trovio.to_hop_mon (ma),
  PRIMARY KEY (ma_chuong_trinh, ma_to_hop)
);

CREATE TABLE IF NOT EXISTS trovio.chuong_trinh_phuong_thuc (
  ma              BIGINT GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY,
  ma_chuong_trinh TEXT NOT NULL REFERENCES trovio.chuong_trinh_dao_tao (ma) ON DELETE CASCADE,
  ma_phuong_thuc  TEXT REFERENCES trovio.phuong_thuc_xet_tuyen (ma),
  ten             TEXT NOT NULL,
  mo_ta           TEXT NOT NULL DEFAULT '',
  yeu_cau         TEXT NOT NULL DEFAULT '',
  nhan            TEXT NOT NULL DEFAULT '',
  vi_tri          SMALLINT NOT NULL DEFAULT 0
);
CREATE UNIQUE INDEX IF NOT EXISTS uq_ct_phuong_thuc ON trovio.chuong_trinh_phuong_thuc (ma_chuong_trinh, ma_phuong_thuc) WHERE ma_phuong_thuc IS NOT NULL;

CREATE TABLE IF NOT EXISTS trovio.diem_chuan (
  ma_chuong_trinh TEXT NOT NULL REFERENCES trovio.chuong_trinh_dao_tao (ma) ON DELETE CASCADE,
  ma_phuong_thuc  TEXT NOT NULL REFERENCES trovio.phuong_thuc_xet_tuyen (ma),
  nam             SMALLINT NOT NULL CHECK (nam BETWEEN 2000 AND 2100),
  diem            NUMERIC(7, 2) NOT NULL CHECK (diem > 0),
  la_uoc_tinh     BOOLEAN NOT NULL DEFAULT false,
  PRIMARY KEY (ma_chuong_trinh, ma_phuong_thuc, nam)
);
CREATE INDEX IF NOT EXISTS idx_diem_chuan_nam ON trovio.diem_chuan (ma_phuong_thuc, nam);

CREATE OR REPLACE FUNCTION trovio.kiem_tra_thang_diem_chuan()
RETURNS trigger LANGUAGE plpgsql SET search_path TO 'trovio', 'public' AS $$
DECLARE diem_tran NUMERIC;
BEGIN
  SELECT diem_toi_da INTO diem_tran FROM trovio.phuong_thuc_xet_tuyen WHERE ma = NEW.ma_phuong_thuc;
  IF NEW.diem > diem_tran THEN
    RAISE EXCEPTION 'Điểm chuẩn % vượt thang % của phương thức %', NEW.diem, diem_tran, NEW.ma_phuong_thuc;
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS trg_diem_chuan_thang_diem ON trovio.diem_chuan;
CREATE TRIGGER trg_diem_chuan_thang_diem BEFORE INSERT OR UPDATE ON trovio.diem_chuan FOR EACH ROW EXECUTE FUNCTION trovio.kiem_tra_thang_diem_chuan();

CREATE TABLE IF NOT EXISTS trovio.xac_minh_truong_du_lieu (
  ma_chuong_trinh TEXT NOT NULL REFERENCES trovio.chuong_trinh_dao_tao (ma) ON DELETE CASCADE,
  truong_du_lieu  TEXT NOT NULL CHECK (truong_du_lieu IN ('cutoff', 'tuition', 'quota', 'combos')),
  ngay_xac_minh   DATE NOT NULL,
  PRIMARY KEY (ma_chuong_trinh, truong_du_lieu)
);

CREATE TABLE IF NOT EXISTS trovio.ban_goc_chuong_trinh (
  ma_chuong_trinh TEXT PRIMARY KEY REFERENCES trovio.chuong_trinh_dao_tao (ma) ON DELETE CASCADE,
  du_lieu_goc     JSONB NOT NULL,
  ngay_luu        TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ==========================================================================
-- 3. NGƯỜI DÙNG, TÀI LIỆU ỨNG DỤNG, THÔNG BÁO, CHIA SẺ & ỦNG HỘ (6 BẢNG)
-- ==========================================================================

CREATE TABLE IF NOT EXISTS trovio.nguoi_dung (
  ma                    TEXT PRIMARY KEY DEFAULT ('u-' || gen_random_uuid()::text),
  email                 TEXT NOT NULL CHECK (email = lower(email) AND email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  ho_ten                TEXT NOT NULL CHECK (length(ho_ten) BETWEEN 1 AND 80),
  anh_dai_dien          TEXT,
  mat_khau_bam          TEXT,
  ma_google             TEXT UNIQUE,
  da_xac_thuc           BOOLEAN NOT NULL DEFAULT false,
  bi_khoa               BOOLEAN NOT NULL DEFAULT false,
  vo_hieu_hoa           BOOLEAN NOT NULL DEFAULT false,
  so_lan_sai_mat_khau   SMALLINT NOT NULL DEFAULT 0 CHECK (so_lan_sai_mat_khau >= 0),
  phien_ban_dang_nhap   INTEGER NOT NULL DEFAULT 0,
  ma_otp_bam            TEXT,
  han_otp               TIMESTAMPTZ,
  nam_tot_nghiep        SMALLINT CHECK (nam_tot_nghiep IS NULL OR nam_tot_nghiep BETWEEN 2000 AND 2100),
  tinh_thanh            TEXT,
  duoi_16_tuoi          BOOLEAN NOT NULL DEFAULT false,
  dong_y_phu_huynh      BOOLEAN NOT NULL DEFAULT false,
  da_khoi_tao_ho_so     BOOLEAN NOT NULL DEFAULT false,
  dong_y_khao_sat       BOOLEAN NOT NULL DEFAULT false,
  ngay_dong_y_khao_sat  TIMESTAMPTZ,
  ngay_moi_khao_sat     TIMESTAMPTZ,
  lan_dang_nhap_cuoi    TIMESTAMPTZ,
  ngay_cap_nhat_du_lieu TIMESTAMPTZ,
  ngay_tao              TIMESTAMPTZ NOT NULL DEFAULT now(),
  khoa_den              TIMESTAMPTZ,
  vai_tro_truy_cap      TEXT NOT NULL DEFAULT 'user' CHECK (vai_tro_truy_cap IN ('user', 'admin')),
  CHECK (NOT duoi_16_tuoi OR dong_y_phu_huynh)
);
CREATE UNIQUE INDEX IF NOT EXISTS uq_nguoi_dung_email ON trovio.nguoi_dung (email);

CREATE TABLE IF NOT EXISTS trovio.tai_lieu_ung_dung (
  bo_suu_tap    TEXT NOT NULL,
  ma            TEXT NOT NULL,
  ma_chu_so_huu TEXT,
  ma_cha        TEXT,
  trang_thai    TEXT,
  noi_dung      JSONB NOT NULL CHECK (jsonb_typeof(noi_dung) = 'object'),
  ngay_tao      TIMESTAMPTZ NOT NULL DEFAULT now(),
  ngay_cap_nhat TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (bo_suu_tap, ma),
  CHECK (bo_suu_tap <> 'program-patch'),
  CHECK (btrim(bo_suu_tap) <> '' AND btrim(ma) <> '' AND ((NOT (noi_dung ? 'id')) OR (noi_dung->>'id' = ma)))
);
CREATE INDEX IF NOT EXISTS idx_tlud_chu_so_huu ON trovio.tai_lieu_ung_dung (bo_suu_tap, ma_chu_so_huu);
CREATE INDEX IF NOT EXISTS idx_tlud_cha ON trovio.tai_lieu_ung_dung (bo_suu_tap, ma_cha);
CREATE INDEX IF NOT EXISTS idx_tlud_cap_nhat ON trovio.tai_lieu_ung_dung (bo_suu_tap, ngay_cap_nhat DESC);

CREATE TABLE IF NOT EXISTS trovio.thong_bao (
  ma            TEXT PRIMARY KEY,
  ma_nguoi_dung TEXT NOT NULL REFERENCES trovio.nguoi_dung (ma) ON DELETE CASCADE,
  loai          TEXT NOT NULL,
  tieu_de       TEXT NOT NULL,
  noi_dung      TEXT NOT NULL,
  duong_dan     TEXT CHECK (duong_dan IS NULL OR duong_dan ~ '^/'),
  da_doc        BOOLEAN NOT NULL DEFAULT false,
  ngay_tao      TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_thong_bao_nguoi_dung ON trovio.thong_bao (ma_nguoi_dung, da_doc, ngay_tao DESC);

CREATE TABLE IF NOT EXISTS trovio.lien_ket_chia_se (
  ma            TEXT PRIMARY KEY CHECK (length(ma) >= 24),
  ma_nguoi_dung TEXT NOT NULL REFERENCES trovio.nguoi_dung (ma) ON DELETE CASCADE,
  hien_ghi_chu  BOOLEAN NOT NULL DEFAULT true,
  hien_diem     BOOLEAN NOT NULL DEFAULT true,
  ngay_tao      TIMESTAMPTZ NOT NULL DEFAULT now(),
  ngay_het_han  TIMESTAMPTZ NOT NULL,
  ngay_thu_hoi  TIMESTAMPTZ,
  CHECK (ngay_het_han > ngay_tao)
);
CREATE INDEX IF NOT EXISTS idx_lien_ket_chia_se_nd ON trovio.lien_ket_chia_se (ma_nguoi_dung);

CREATE TABLE IF NOT EXISTS trovio.ung_ho (
  ma                       UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  ten_nguoi_ung_ho         TEXT NOT NULL,
  email_nguoi_ung_ho       TEXT,
  so_tien                  NUMERIC(12, 2) NOT NULL CHECK (so_tien >= 5000),
  loi_nhan                 TEXT,
  thong_tin_don_hang       TEXT NOT NULL,
  ma_giao_dich_tham_chieu  TEXT NOT NULL UNIQUE,
  ma_giao_dich_ngan_hang   TEXT,
  ma_ngan_hang             TEXT,
  loai_the                 TEXT,
  thoi_gian_thanh_toan_vnp TIMESTAMPTZ,
  ma_phan_hoi_vnp          TEXT,
  trang_thai               TEXT NOT NULL DEFAULT 'pending' CHECK (trang_thai IN ('pending', 'success', 'failed', 'cancelled')),
  dia_chi_ip               TEXT,
  ngay_tao                 TIMESTAMPTZ NOT NULL DEFAULT now(),
  ngay_cap_nhat            TIMESTAMPTZ NOT NULL DEFAULT now(),
  thoi_gian_thanh_toan     TIMESTAMPTZ,
  ma_nguoi_dung            TEXT REFERENCES trovio.nguoi_dung (ma) ON DELETE SET NULL
);
CREATE INDEX IF NOT EXISTS idx_ung_ho_trang_thai ON trovio.ung_ho (trang_thai, ngay_tao DESC);
CREATE INDEX IF NOT EXISTS idx_ung_ho_nguoi_dung ON trovio.ung_ho (ma_nguoi_dung) WHERE ma_nguoi_dung IS NOT NULL;
DROP TRIGGER IF EXISTS trg_ung_ho_cap_nhat ON trovio.ung_ho;
CREATE TRIGGER trg_ung_ho_cap_nhat BEFORE UPDATE ON trovio.ung_ho FOR EACH ROW EXECUTE FUNCTION trovio.cap_nhat_thoi_gian();

CREATE TABLE IF NOT EXISTS trovio.ung_ho_het_han (
  ma                      UUID PRIMARY KEY,
  ten_nguoi_ung_ho        TEXT NOT NULL,
  email_nguoi_ung_ho      TEXT,
  so_tien                 NUMERIC(12, 2) NOT NULL,
  loi_nhan                TEXT,
  thong_tin_don_hang      TEXT NOT NULL,
  ma_giao_dich_tham_chieu TEXT NOT NULL UNIQUE,
  dia_chi_ip              TEXT,
  ma_nguoi_dung           TEXT,
  ngay_tao                TIMESTAMPTZ NOT NULL,
  thoi_gian_het_han       TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ==========================================================================
-- 4. DỮ LIỆU TUYỂN SINH THEO NĂM, NGHỀ NGHIỆP, SỞ THÍCH & HỌC LIỆU (11 BẢNG)
-- ==========================================================================

CREATE TABLE IF NOT EXISTS trovio.du_lieu_tuyen_sinh_theo_nam (
  ma_chuong_trinh       TEXT NOT NULL REFERENCES trovio.chuong_trinh_dao_tao (ma) ON DELETE CASCADE,
  nam                   SMALLINT NOT NULL CHECK (nam BETWEEN 2000 AND 2100),
  hoc_phi_toi_thieu     NUMERIC(8, 2),
  hoc_phi_toi_da        NUMERIC(8, 2),
  chi_tieu              INTEGER,
  trang_thai_tuyen_sinh TEXT NOT NULL DEFAULT 'open',
  ghi_chu               TEXT NOT NULL DEFAULT '',
  nguoi_cap_nhat        TEXT REFERENCES trovio.nguoi_dung (ma) ON DELETE SET NULL,
  ngay_tao              TIMESTAMPTZ NOT NULL DEFAULT now(),
  ngay_cap_nhat         TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (ma_chuong_trinh, nam)
);
DROP TRIGGER IF EXISTS trg_dlts_nam_cap_nhat ON trovio.du_lieu_tuyen_sinh_theo_nam;
CREATE TRIGGER trg_dlts_nam_cap_nhat BEFORE UPDATE ON trovio.du_lieu_tuyen_sinh_theo_nam FOR EACH ROW EXECUTE FUNCTION trovio.cap_nhat_thoi_gian();

CREATE TABLE IF NOT EXISTS trovio.thong_tin_nghe_nghiep_nganh (
  ma_nganh_id            TEXT PRIMARY KEY REFERENCES trovio.nganh_dao_tao (ma) ON DELETE CASCADE,
  kien_thuc_dao_tao      TEXT NOT NULL DEFAULT '',
  dinh_huong_nghe_nghiep TEXT NOT NULL DEFAULT '',
  vi_tri_viec_lam        TEXT[] NOT NULL DEFAULT '{}',
  ngay_cap_nhat          TIMESTAMPTZ NOT NULL DEFAULT now()
);
DROP TRIGGER IF EXISTS trg_nghe_nghiep_cap_nhat ON trovio.thong_tin_nghe_nghiep_nganh;
CREATE TRIGGER trg_nghe_nghiep_cap_nhat BEFORE UPDATE ON trovio.thong_tin_nghe_nghiep_nganh FOR EACH ROW EXECUTE FUNCTION trovio.cap_nhat_thoi_gian();

CREATE TABLE IF NOT EXISTS trovio.so_thich (
  ma            TEXT PRIMARY KEY CHECK (ma ~ '^[a-z0-9][a-z0-9-]{1,59}$'),
  ten           TEXT NOT NULL CHECK (length(ten) BETWEEN 2 AND 80),
  loai          TEXT NOT NULL CHECK (loai IN ('interest', 'field')),
  mo_ta         TEXT NOT NULL DEFAULT '',
  da_an         BOOLEAN NOT NULL DEFAULT false,
  vi_tri        INTEGER NOT NULL DEFAULT 0,
  ngay_tao      TIMESTAMPTZ NOT NULL DEFAULT now(),
  ngay_cap_nhat TIMESTAMPTZ NOT NULL DEFAULT now()
);
DROP TRIGGER IF EXISTS trg_so_thich_cap_nhat ON trovio.so_thich;
CREATE TRIGGER trg_so_thich_cap_nhat BEFORE UPDATE ON trovio.so_thich FOR EACH ROW EXECUTE FUNCTION trovio.cap_nhat_thoi_gian();

CREATE TABLE IF NOT EXISTS trovio.so_thich_nganh (
  ma_so_thich TEXT NOT NULL REFERENCES trovio.so_thich (ma) ON DELETE CASCADE,
  ma_nganh_id TEXT NOT NULL REFERENCES trovio.nganh_dao_tao (ma) ON DELETE CASCADE,
  PRIMARY KEY (ma_so_thich, ma_nganh_id)
);

CREATE TABLE IF NOT EXISTS trovio.mon_hoc_nganh (
  ma_mon_hoc  TEXT NOT NULL REFERENCES trovio.mon_hoc (ma) ON DELETE CASCADE,
  ma_nganh_id TEXT NOT NULL REFERENCES trovio.nganh_dao_tao (ma) ON DELETE CASCADE,
  PRIMARY KEY (ma_mon_hoc, ma_nganh_id)
);

CREATE TABLE IF NOT EXISTS trovio.tep_tai_lieu (
  ma              TEXT PRIMARY KEY,
  ten_tep         TEXT NOT NULL,
  loai_mime       TEXT NOT NULL,
  du_lieu_nhi_phan BYTEA NOT NULL,
  ngay_tao        TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS trovio.tai_lieu_hoc_tap (
  ma              TEXT PRIMARY KEY,
  duong_dan_tinh  TEXT NOT NULL UNIQUE CHECK (length(duong_dan_tinh) BETWEEN 3 AND 180 AND duong_dan_tinh ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  tieu_de         TEXT NOT NULL CHECK (length(btrim(tieu_de)) BETWEEN 5 AND 180),
  mo_ta           TEXT NOT NULL DEFAULT '' CHECK (length(mo_ta) <= 3000),
  ma_mon_hoc      TEXT NOT NULL REFERENCES trovio.mon_hoc (ma),
  loai            TEXT NOT NULL CHECK (loai IN ('pdf', 'video', 'image')),
  duong_dan_media TEXT CHECK (duong_dan_media IS NULL OR duong_dan_media ~ '^https://'),
  ma_tep_pdf      TEXT REFERENCES trovio.tep_tai_lieu (ma),
  trang_thai      TEXT NOT NULL DEFAULT 'draft' CHECK (trang_thai IN ('draft', 'published', 'archived')),
  nguoi_tao       TEXT REFERENCES trovio.nguoi_dung (ma) ON DELETE SET NULL,
  nguoi_cap_nhat  TEXT REFERENCES trovio.nguoi_dung (ma) ON DELETE SET NULL,
  phien_ban       INTEGER NOT NULL DEFAULT 1 CHECK (phien_ban > 0),
  ngay_xuat_ban   TIMESTAMPTZ,
  ngay_tao        TIMESTAMPTZ NOT NULL DEFAULT now(),
  ngay_cap_nhat   TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK ((loai = 'pdf' AND duong_dan_media IS NULL) OR (loai <> 'pdf' AND ma_tep_pdf IS NULL)),
  CHECK (trang_thai <> 'published' OR (ngay_xuat_ban IS NOT NULL AND ((loai = 'pdf' AND ma_tep_pdf IS NOT NULL) OR (loai <> 'pdf' AND duong_dan_media IS NOT NULL))))
);

CREATE OR REPLACE FUNCTION trovio.bao_ve_cap_nhat_tai_lieu()
RETURNS trigger LANGUAGE plpgsql SET search_path TO 'trovio', 'public' AS $$
BEGIN
  IF NEW.ma IS DISTINCT FROM OLD.ma THEN RAISE EXCEPTION 'Mã tài liệu học tập là bất biến'; END IF;
  IF OLD.ngay_xuat_ban IS NOT NULL AND NEW.duong_dan_tinh IS DISTINCT FROM OLD.duong_dan_tinh THEN
    RAISE EXCEPTION 'Không được đổi đường dẫn tĩnh của tài liệu đã xuất bản';
  END IF;
  NEW.phien_ban := OLD.phien_ban + 1;
  NEW.ngay_cap_nhat := now();
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS trg_bao_ve_tai_lieu ON trovio.tai_lieu_hoc_tap;
CREATE TRIGGER trg_bao_ve_tai_lieu BEFORE UPDATE ON trovio.tai_lieu_hoc_tap FOR EACH ROW EXECUTE FUNCTION trovio.bao_ve_cap_nhat_tai_lieu();

CREATE TABLE IF NOT EXISTS trovio.su_kien_tai_lieu (
  ma                 BIGINT GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY,
  ma_tai_lieu        TEXT NOT NULL REFERENCES trovio.tai_lieu_hoc_tap (ma) ON DELETE CASCADE,
  ma_nguoi_thuc_hien TEXT REFERENCES trovio.nguoi_dung (ma) ON DELETE SET NULL,
  phien_ban          INTEGER NOT NULL,
  trang_thai         TEXT NOT NULL,
  ngay_tao           TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS trovio.nguon_du_lieu_ai (
  ma            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tieu_de       TEXT NOT NULL CHECK (length(tieu_de) BETWEEN 3 AND 120),
  loai          TEXT NOT NULL CHECK (loai IN ('faq', 'note', 'link')),
  tu_khoa       TEXT NOT NULL DEFAULT '',
  noi_dung      TEXT NOT NULL CHECK (length(noi_dung) BETWEEN 1 AND 4000),
  duong_dan     TEXT CHECK (duong_dan IS NULL OR duong_dan ~ '^https://'),
  kich_hoat     BOOLEAN NOT NULL DEFAULT true,
  luot_truy_cap INTEGER NOT NULL DEFAULT 0,
  nguoi_tao     TEXT REFERENCES trovio.nguoi_dung (ma) ON DELETE SET NULL,
  ngay_tao      TIMESTAMPTZ NOT NULL DEFAULT now(),
  ngay_cap_nhat TIMESTAMPTZ NOT NULL DEFAULT now()
);
DROP TRIGGER IF EXISTS trg_nguon_ai_cap_nhat ON trovio.nguon_du_lieu_ai;
CREATE TRIGGER trg_nguon_ai_cap_nhat BEFORE UPDATE ON trovio.nguon_du_lieu_ai FOR EACH ROW EXECUTE FUNCTION trovio.cap_nhat_thoi_gian();

CREATE TABLE IF NOT EXISTS trovio.su_kien_phan_tich (
  ngay       DATE NOT NULL,
  su_kien    TEXT NOT NULL CHECK (su_kien IN ('visit', 'score_saved', 'program_saved', 'wishlist_added', 'share_created', 'chat_asked')),
  ma_an_danh TEXT NOT NULL CHECK (length(ma_an_danh) BETWEEN 16 AND 64),
  PRIMARY KEY (ngay, su_kien, ma_an_danh)
);

CREATE TABLE IF NOT EXISTS trovio.su_kien_su_dung (
  ngay         DATE NOT NULL,
  loai         TEXT NOT NULL CHECK (loai IN ('school_view', 'major_view', 'program_view', 'search', 'school_save', 'major_save', 'program_save', 'wishlist_add')),
  ma_doi_tuong TEXT NOT NULL DEFAULT '',
  ma_an_danh   TEXT NOT NULL CHECK (length(ma_an_danh) BETWEEN 8 AND 64),
  so_luot      INTEGER NOT NULL DEFAULT 1 CHECK (so_luot >= 1),
  PRIMARY KEY (ngay, loai, ma_doi_tuong, ma_an_danh)
);
CREATE INDEX IF NOT EXISTS idx_su_kien_su_dung_ngay ON trovio.su_kien_su_dung (loai, ngay);

CREATE TABLE IF NOT EXISTS trovio.lich_su_migration (
  ten                TEXT PRIMARY KEY,
  thoi_gian_ap_dung  TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ==========================================================================
-- 5. VIEW NGHIỆP VỤ TIẾNG VIỆT (4 VIEW)
-- ==========================================================================

CREATE OR REPLACE VIEW trovio.v_diem_chuan_gan_nhat AS
SELECT DISTINCT ON (ma_chuong_trinh, ma_phuong_thuc)
       ma_chuong_trinh, ma_phuong_thuc, nam, diem, la_uoc_tinh
FROM trovio.diem_chuan
ORDER BY ma_chuong_trinh, ma_phuong_thuc, nam DESC;

CREATE OR REPLACE VIEW trovio.v_chuong_trinh_cong_khai AS
SELECT p.*
FROM trovio.chuong_trinh_dao_tao p
JOIN trovio.truong_dai_hoc s ON s.ma = p.ma_truong_id AND NOT s.da_an
JOIN trovio.nganh_dao_tao m ON m.ma = p.ma_nganh_id AND NOT m.da_an
JOIN trovio.nhom_nganh g ON g.ma = m.ma_nhom_nganh AND NOT g.da_an
WHERE NOT p.da_an;

CREATE OR REPLACE VIEW trovio.v_tien_do_xac_minh AS
SELECT p.ma AS ma_chuong_trinh,
       CASE
         WHEN NOT EXISTS (SELECT 1 FROM trovio.diem_chuan c WHERE c.ma_chuong_trinh = p.ma) THEN 'thieu-du-lieu'
         WHEN greatest(p.ngay_admin_xac_minh, p.ngay_truong_xac_minh) > current_date - INTERVAL '12 months' THEN 'da-xac-minh'
         ELSE 'cho-xac-minh'
       END AS trang_thai
FROM trovio.chuong_trinh_dao_tao p
WHERE NOT p.da_an;

CREATE OR REPLACE VIEW trovio.v_tai_lieu_cong_khai AS
SELECT *
FROM trovio.tai_lieu_hoc_tap
WHERE trang_thai = 'published' AND ngay_xuat_ban <= now();

-- ==========================================================================
-- 6. HÀM NGHIỆP VỤ TUYỂN SINH & QUẢN TRỊ CHƯƠNG TRÌNH (TIẾNG VIỆT)
-- ==========================================================================

CREATE OR REPLACE FUNCTION trovio.tinh_diem_uu_tien_2023(tong_diem_tho numeric, diem_uu_tien_goc numeric)
RETURNS numeric LANGUAGE sql IMMUTABLE PARALLEL SAFE AS $$
  SELECT CASE
    WHEN tong_diem_tho < 22.5 THEN round(diem_uu_tien_goc, 2)
    WHEN tong_diem_tho >= 30 THEN 0::numeric
    ELSE round(((30 - tong_diem_tho) / 7.5) * diem_uu_tien_goc, 2)
  END;
$$;

CREATE OR REPLACE FUNCTION trovio.tinh_diem_xet_tuyen(
  p_diem_tho numeric,
  p_khu_vuc text,
  p_doi_tuong text,
  p_phuong_thuc text DEFAULT 'thpt'
)
RETURNS TABLE (
  tong_tho numeric,
  diem_uu_tien_goc numeric,
  diem_uu_tien_thuc_te numeric,
  tong_diem numeric,
  da_giam_dan boolean
)
LANGUAGE sql STABLE SET search_path TO 'trovio', 'public' AS $$
  WITH m AS (SELECT diem_toi_da AS tran, he_so AS hs FROM trovio.phuong_thuc_xet_tuyen WHERE ma = p_phuong_thuc),
       p AS (
         SELECT round(((SELECT diem_cong FROM trovio.khu_vuc_uu_tien WHERE ma = p_khu_vuc)
                     + (SELECT diem_cong FROM trovio.doi_tuong_uu_tien WHERE ma = p_doi_tuong)) * m.hs, 2) AS cong,
                22.5 * m.hs AS nguong, m.tran
         FROM m)
  SELECT round(p_diem_tho, 2),
         p.cong,
         CASE WHEN p_diem_tho >= p.nguong THEN round((p.tran - p_diem_tho) / (p.tran - p.nguong) * p.cong, 2) ELSE p.cong END,
         round(least(p.tran, p_diem_tho + CASE WHEN p_diem_tho >= p.nguong THEN round((p.tran - p_diem_tho) / (p.tran - p.nguong) * p.cong, 2) ELSE p.cong END), 2),
         p_diem_tho >= p.nguong
  FROM p;
$$;

CREATE OR REPLACE FUNCTION trovio.phan_loai_muc_do_phu_hop(
  p_diem_thi_sinh numeric,
  p_diem_chuan numeric,
  p_phuong_thuc text DEFAULT 'thpt'
)
RETURNS text LANGUAGE sql STABLE SET search_path TO 'trovio', 'public' AS $$
  SELECT CASE
           WHEN p_diem_thi_sinh - p_diem_chuan >= 1 * m.he_so THEN 'an-toan'
           WHEN p_diem_thi_sinh - p_diem_chuan >= -0.5 * m.he_so THEN 'vua-suc'
           ELSE 'thu-suc'
         END
  FROM trovio.phuong_thuc_xet_tuyen m WHERE m.ma = p_phuong_thuc;
$$;

CREATE OR REPLACE FUNCTION trovio.chup_anh_chuong_trinh(p_ma_chuong_trinh text)
RETURNS jsonb LANGUAGE sql STABLE SET search_path TO 'trovio', 'public' AS $$
  SELECT jsonb_build_object(
    'name', p.ten,
    'admissionCode', p.ma_xet_tuyen,
    'trainingType', p.he_dao_tao,
    'campus', p.co_so,
    'tuitionMin', p.hoc_phi_toi_thieu,
    'tuitionMax', p.hoc_phi_toi_da,
    'durationYears', p.so_nam_dao_tao,
    'quota', p.chi_tieu,
    'source', p.nguon_du_lieu,
    'updatedAt', p.ky_cap_nhat,
    'sourceUrl', p.duong_dan_nguon,
    'sourceCheckedAt', p.ngay_kiem_tra_nguon::text,
    'sourceNote', p.ghi_chu_nguon,
    'adminVerifiedAt', p.ngay_admin_xac_minh::text,
    'schoolVerifiedAt', p.ngay_truong_xac_minh::text,
    'schoolVerifiedNote', p.ghi_chu_truong_xac_minh,
    'hidden', p.da_an,
    'competition', p.muc_do_canh_tranh,
    'combos', COALESCE((SELECT jsonb_agg(ma_to_hop ORDER BY ma_to_hop) FROM trovio.chuong_trinh_to_hop WHERE ma_chuong_trinh = p.ma), '[]'),
    'methods', COALESCE((SELECT jsonb_agg(jsonb_build_object('key', ma_phuong_thuc, 'name', ten, 'desc', mo_ta, 'requirement', yeu_cau, 'tag', nhan) ORDER BY vi_tri, ma) FROM trovio.chuong_trinh_phuong_thuc WHERE ma_chuong_trinh = p.ma), '[]'),
    'cutoffs', COALESCE((SELECT jsonb_agg(jsonb_build_object('year', nam, 'score', diem, 'estimated', la_uoc_tinh) ORDER BY nam DESC) FROM trovio.diem_chuan WHERE ma_chuong_trinh = p.ma AND ma_phuong_thuc = 'thpt'), '[]'),
    'altCutoffs', COALESCE((SELECT jsonb_agg(jsonb_build_object('method', ma_phuong_thuc, 'year', nam, 'score', diem, 'estimated', la_uoc_tinh) ORDER BY nam DESC, ma_phuong_thuc) FROM trovio.diem_chuan WHERE ma_chuong_trinh = p.ma AND ma_phuong_thuc <> 'thpt'), '[]'),
    'verifiedFields', COALESCE((SELECT jsonb_object_agg(truong_du_lieu, ngay_xac_minh::text) FROM trovio.xac_minh_truong_du_lieu WHERE ma_chuong_trinh = p.ma), '{}')
  ) FROM trovio.chuong_trinh_dao_tao p WHERE p.ma = p_ma_chuong_trinh
$$;

CREATE OR REPLACE FUNCTION trovio.ap_dung_ban_sua_chuong_trinh(p_ma_chuong_trinh text, p_ban_sua jsonb)
RETURNS void LANGUAGE plpgsql SET search_path TO 'trovio', 'public' AS $$
DECLARE khoa_la TEXT;
BEGIN
  PERFORM 1 FROM trovio.chuong_trinh_dao_tao WHERE ma = p_ma_chuong_trinh FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Chương trình không tồn tại: %', p_ma_chuong_trinh; END IF;
  IF p_ban_sua IS NULL OR jsonb_typeof(p_ban_sua) <> 'object' THEN RAISE EXCEPTION 'Bản sửa phải là đối tượng JSON'; END IF;
  SELECT key INTO khoa_la FROM jsonb_object_keys(p_ban_sua) key
  WHERE key <> ALL(ARRAY['name','admissionCode','trainingType','campus','tuitionMin','tuitionMax','durationYears','quota','source','updatedAt','sourceUrl','sourceCheckedAt','sourceNote','adminVerifiedAt','schoolVerifiedAt','schoolVerifiedNote','hidden','competition','combos','cutoffs','altCutoffs','methods','verifiedFields'])
  LIMIT 1;
  IF khoa_la IS NOT NULL THEN RAISE EXCEPTION 'Trường cập nhật không hợp lệ: %', khoa_la; END IF;

  UPDATE trovio.chuong_trinh_dao_tao SET
    ten                     = CASE WHEN p_ban_sua ? 'name' THEN (p_ban_sua->>'name')::text ELSE ten END,
    ma_xet_tuyen            = CASE WHEN p_ban_sua ? 'admissionCode' THEN (p_ban_sua->>'admissionCode')::text ELSE ma_xet_tuyen END,
    he_dao_tao              = CASE WHEN p_ban_sua ? 'trainingType' THEN (p_ban_sua->>'trainingType')::text ELSE he_dao_tao END,
    co_so                   = CASE WHEN p_ban_sua ? 'campus' THEN (p_ban_sua->>'campus')::text ELSE co_so END,
    hoc_phi_toi_thieu       = CASE WHEN p_ban_sua ? 'tuitionMin' THEN (p_ban_sua->>'tuitionMin')::numeric ELSE hoc_phi_toi_thieu END,
    hoc_phi_toi_da          = CASE WHEN p_ban_sua ? 'tuitionMax' THEN (p_ban_sua->>'tuitionMax')::numeric ELSE hoc_phi_toi_da END,
    so_nam_dao_tao          = CASE WHEN p_ban_sua ? 'durationYears' THEN (p_ban_sua->>'durationYears')::numeric ELSE so_nam_dao_tao END,
    chi_tieu                = CASE WHEN p_ban_sua ? 'quota' THEN (p_ban_sua->>'quota')::integer ELSE chi_tieu END,
    nguon_du_lieu           = CASE WHEN p_ban_sua ? 'source' THEN (p_ban_sua->>'source')::text ELSE nguon_du_lieu END,
    ky_cap_nhat             = CASE WHEN p_ban_sua ? 'updatedAt' THEN (p_ban_sua->>'updatedAt')::text ELSE ky_cap_nhat END,
    duong_dan_nguon         = CASE WHEN p_ban_sua ? 'sourceUrl' THEN (p_ban_sua->>'sourceUrl')::text ELSE duong_dan_nguon END,
    ngay_kiem_tra_nguon     = CASE WHEN p_ban_sua ? 'sourceCheckedAt' THEN (p_ban_sua->>'sourceCheckedAt')::date ELSE ngay_kiem_tra_nguon END,
    ghi_chu_nguon           = CASE WHEN p_ban_sua ? 'sourceNote' THEN (p_ban_sua->>'sourceNote')::text ELSE ghi_chu_nguon END,
    ngay_admin_xac_minh     = CASE WHEN p_ban_sua ? 'adminVerifiedAt' THEN (p_ban_sua->>'adminVerifiedAt')::date ELSE ngay_admin_xac_minh END,
    ngay_truong_xac_minh    = CASE WHEN p_ban_sua ? 'schoolVerifiedAt' THEN (p_ban_sua->>'schoolVerifiedAt')::date ELSE ngay_truong_xac_minh END,
    ghi_chu_truong_xac_minh = CASE WHEN p_ban_sua ? 'schoolVerifiedNote' THEN (p_ban_sua->>'schoolVerifiedNote')::text ELSE ghi_chu_truong_xac_minh END,
    da_an                   = CASE WHEN p_ban_sua ? 'hidden' THEN (p_ban_sua->>'hidden')::boolean ELSE da_an END,
    muc_do_canh_tranh       = CASE WHEN p_ban_sua ? 'competition' THEN (p_ban_sua->>'competition')::text ELSE muc_do_canh_tranh END
  WHERE ma = p_ma_chuong_trinh;

  IF p_ban_sua ? 'combos' THEN
    DELETE FROM trovio.chuong_trinh_to_hop WHERE ma_chuong_trinh = p_ma_chuong_trinh;
    INSERT INTO trovio.chuong_trinh_to_hop (ma_chuong_trinh, ma_to_hop)
    SELECT p_ma_chuong_trinh, value FROM jsonb_array_elements_text(p_ban_sua->'combos');
  END IF;

  IF p_ban_sua ? 'methods' THEN
    DELETE FROM trovio.chuong_trinh_phuong_thuc WHERE ma_chuong_trinh = p_ma_chuong_trinh;
    INSERT INTO trovio.chuong_trinh_phuong_thuc (ma_chuong_trinh, ma_phuong_thuc, ten, mo_ta, yeu_cau, nhan, vi_tri)
    SELECT p_ma_chuong_trinh, NULLIF(item->>'key',''), item->>'name', COALESCE(item->>'desc',''), COALESCE(item->>'requirement',''), COALESCE(item->>'tag',''), (pos - 1)::smallint
    FROM jsonb_array_elements(p_ban_sua->'methods') WITH ORDINALITY items(item, pos);
  END IF;

  IF p_ban_sua ? 'cutoffs' THEN
    DELETE FROM trovio.diem_chuan WHERE ma_chuong_trinh = p_ma_chuong_trinh AND ma_phuong_thuc = 'thpt';
    INSERT INTO trovio.diem_chuan (ma_chuong_trinh, ma_phuong_thuc, nam, diem, la_uoc_tinh)
    SELECT p_ma_chuong_trinh, 'thpt', (item->>'year')::smallint, (item->>'score')::numeric, COALESCE((item->>'estimated')::boolean, false)
    FROM jsonb_array_elements(p_ban_sua->'cutoffs') items(item);
  END IF;

  IF p_ban_sua ? 'altCutoffs' THEN
    IF EXISTS (SELECT 1 FROM jsonb_array_elements(p_ban_sua->'altCutoffs') items(item) WHERE item->>'method' = 'thpt') THEN
      RAISE EXCEPTION 'Điểm THPT phải nằm trong cutoffs';
    END IF;
    DELETE FROM trovio.diem_chuan WHERE ma_chuong_trinh = p_ma_chuong_trinh AND ma_phuong_thuc <> 'thpt';
    INSERT INTO trovio.diem_chuan (ma_chuong_trinh, ma_phuong_thuc, nam, diem, la_uoc_tinh)
    SELECT p_ma_chuong_trinh, item->>'method', (item->>'year')::smallint, (item->>'score')::numeric, COALESCE((item->>'estimated')::boolean, false)
    FROM jsonb_array_elements(p_ban_sua->'altCutoffs') items(item);
  END IF;

  IF p_ban_sua ? 'verifiedFields' THEN
    DELETE FROM trovio.xac_minh_truong_du_lieu WHERE ma_chuong_trinh = p_ma_chuong_trinh;
    INSERT INTO trovio.xac_minh_truong_du_lieu (ma_chuong_trinh, truong_du_lieu, ngay_xac_minh)
    SELECT p_ma_chuong_trinh, key, value::date FROM jsonb_each_text(p_ban_sua->'verifiedFields');
  END IF;

  IF NOT (p_ban_sua ? 'competition') AND (p_ban_sua ? 'cutoffs' OR p_ban_sua ? 'quota') THEN
    UPDATE trovio.chuong_trinh_dao_tao SET muc_do_canh_tranh = CASE
      WHEN (SELECT diem FROM trovio.diem_chuan WHERE ma_chuong_trinh = p_ma_chuong_trinh AND ma_phuong_thuc = 'thpt' AND NOT la_uoc_tinh ORDER BY nam DESC LIMIT 1) >= 25 THEN 'Cao'
      WHEN (SELECT diem FROM trovio.diem_chuan WHERE ma_chuong_trinh = p_ma_chuong_trinh AND ma_phuong_thuc = 'thpt' AND NOT la_uoc_tinh ORDER BY nam DESC LIMIT 1) >= 20 THEN 'Trung bình'
      WHEN chi_tieu > 0 AND chi_tieu <= 50 THEN 'Cao'
      ELSE 'Thấp'
    END
    WHERE ma = p_ma_chuong_trinh;
  END IF;
END $$;

CREATE OR REPLACE FUNCTION trovio.luu_ban_sua_chuong_trinh(p_ma_chuong_trinh text, p_ban_sua jsonb)
RETURNS void LANGUAGE plpgsql SET search_path TO 'trovio', 'public' AS $$
DECLARE ban_goc JSONB;
BEGIN
  PERFORM 1 FROM trovio.chuong_trinh_dao_tao WHERE ma = p_ma_chuong_trinh FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Chương trình không tồn tại: %', p_ma_chuong_trinh; END IF;
  IF p_ban_sua IS NULL THEN
    SELECT du_lieu_goc INTO ban_goc FROM trovio.ban_goc_chuong_trinh WHERE ma_chuong_trinh = p_ma_chuong_trinh;
    IF ban_goc IS NOT NULL THEN
      PERFORM trovio.ap_dung_ban_sua_chuong_trinh(p_ma_chuong_trinh, ban_goc);
      DELETE FROM trovio.ban_goc_chuong_trinh WHERE ma_chuong_trinh = p_ma_chuong_trinh;
    END IF;
  ELSE
    INSERT INTO trovio.ban_goc_chuong_trinh (ma_chuong_trinh, du_lieu_goc)
    VALUES (p_ma_chuong_trinh, trovio.chup_anh_chuong_trinh(p_ma_chuong_trinh))
    ON CONFLICT DO NOTHING;
    PERFORM trovio.ap_dung_ban_sua_chuong_trinh(p_ma_chuong_trinh, p_ban_sua);
  END IF;
END $$;

-- ==========================================================================
-- 7. CHÚ THÍCH TIẾNG VIỆT CHO TOÀN BỘ BẢNG (HIỂN THỊ TRONG PGADMIN / DBEAVER)
-- ==========================================================================
COMMENT ON TABLE trovio.khu_vuc IS 'Danh mục khu vực địa lý (Bắc, Trung, Nam).';
COMMENT ON TABLE trovio.khu_vuc_uu_tien IS 'Danh mục khu vực ưu tiên tuyển sinh (KV1, KV2-NT, KV2, KV3).';
COMMENT ON TABLE trovio.doi_tuong_uu_tien IS 'Danh mục nhóm đối tượng ưu tiên tuyển sinh (UT1, UT2, none).';
COMMENT ON TABLE trovio.phuong_thuc_xet_tuyen IS 'Danh mục phương thức xét tuyển và hệ số thang điểm quy đổi.';
COMMENT ON TABLE trovio.mon_hoc IS 'Danh mục môn học thi tốt nghiệp THPT & xét tuyển đại học.';
COMMENT ON TABLE trovio.to_hop_mon IS 'Danh mục tổ hợp xét tuyển (A00, A01, D01, B00...).';
COMMENT ON TABLE trovio.to_hop_mon_chi_tiet IS 'Chi tiết 3 môn học cấu thành từng tổ hợp xét tuyển.';
COMMENT ON TABLE trovio.nhom_nganh IS 'Nhóm ngành đào tạo bậc đại học.';
COMMENT ON TABLE trovio.truong_dai_hoc IS 'Danh mục trường đại học / học viện tại Việt Nam.';
COMMENT ON TABLE trovio.co_so_dao_tao IS 'Danh sách cơ sở đào tạo / phân hiệu của từng trường đại học.';
COMMENT ON TABLE trovio.nganh_dao_tao IS 'Danh mục ngành đào tạo đại học kèm mã ngành 7 chữ số Bộ GD&ĐT.';
COMMENT ON TABLE trovio.chuong_trinh_dao_tao IS 'Chương trình đào tạo cụ thể của một ngành tại một trường đại học.';
COMMENT ON TABLE trovio.diem_chuan IS 'Lịch sử điểm chuẩn theo chương trình × phương thức × năm.';
COMMENT ON TABLE trovio.nguoi_dung IS 'Tài khoản người dùng và quản trị viên trên hệ thống Trovio.';
COMMENT ON TABLE trovio.tai_lieu_ung_dung IS 'Kho tài liệu JSONB đồng bộ đa thiết bị (hồ sơ cá nhân, hỏi đáp, nhật ký, lịch sử chat...).';
COMMENT ON TABLE trovio.ung_ho IS 'Giao dịch ủng hộ (donate) duy trì hệ thống Trovio.';
COMMENT ON TABLE trovio.ung_ho_het_han IS 'Lưu trữ đơn ủng hộ quá hạn chờ xử lý khôi phục khi nhận chuyển khoản muộn.';
COMMENT ON TABLE trovio.thong_tin_nghe_nghiep_nganh IS 'Thông tin kiến thức đào tạo, định hướng và vị trí việc làm cấp ngành.';
COMMENT ON TABLE trovio.su_kien_phan_tich IS 'Phễu thống kê hành vi ẩn danh theo ngày.';
COMMENT ON TABLE trovio.su_kien_su_dung IS 'Lượt xem, tìm kiếm và lưu quan tâm ẩn danh theo đối tượng.';


-- ==========================================================================
-- FILE 7: CHUẨN HÓA HOLLAND RIASEC 60 CÂU, NGHỀ NGHIỆP O*NET 31.0 & MAPPING NGÀNH
-- Toàn bộ 923 nghề nghiệp O*NET 31.0 (Scale ID = OI) và tên tiếng Việt được lưu
-- trực tiếp bằng SQL chuẩn trong PostgreSQL (không dùng file JSON ngoài).
-- ==========================================================================

CREATE SCHEMA IF NOT EXISTS trovio;

-- 1. Dữ liệu nghề nghiệp chính thức O*NET Database (Scale ID = OI, thang 1..7)
CREATE TABLE IF NOT EXISTS trovio.nghe_nghiep_onet (
  ma_onet_soc           TEXT PRIMARY KEY CHECK (ma_onet_soc ~ '^[0-9]{2}-[0-9]{4}\.[0-9]{2}$'),
  ten_tieng_anh         TEXT NOT NULL CHECK (btrim(ten_tieng_anh) <> ''),
  ten_tieng_viet        TEXT,
  mo_ta_tieng_anh       TEXT NOT NULL DEFAULT '',
  mo_ta_tieng_viet      TEXT,
  cong_viec_thuong_lam  TEXT[] NOT NULL DEFAULT '{}',
  diem_r                NUMERIC(4, 2) NOT NULL CHECK (diem_r BETWEEN 1 AND 7),
  diem_i                NUMERIC(4, 2) NOT NULL CHECK (diem_i BETWEEN 1 AND 7),
  diem_a                NUMERIC(4, 2) NOT NULL CHECK (diem_a BETWEEN 1 AND 7),
  diem_s                NUMERIC(4, 2) NOT NULL CHECK (diem_s BETWEEN 1 AND 7),
  diem_e                NUMERIC(4, 2) NOT NULL CHECK (diem_e BETWEEN 1 AND 7),
  diem_c                NUMERIC(4, 2) NOT NULL CHECK (diem_c BETWEEN 1 AND 7),
  job_zone              SMALLINT CHECK (job_zone IS NULL OR job_zone BETWEEN 1 AND 5),
  high_point_codes      TEXT[] NOT NULL DEFAULT '{}',
  phien_ban_du_lieu     TEXT NOT NULL CHECK (btrim(phien_ban_du_lieu) <> ''),
  ngay_cap_nhat_goc     TEXT,
  ngay_cap_nhat         TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE trovio.nghe_nghiep_onet
  ADD COLUMN IF NOT EXISTS cong_viec_thuong_lam TEXT[] NOT NULL DEFAULT '{}';

CREATE INDEX IF NOT EXISTS idx_nghe_nghiep_onet_job_zone
  ON trovio.nghe_nghiep_onet (job_zone);

CREATE INDEX IF NOT EXISTS idx_nghe_nghiep_onet_phien_ban
  ON trovio.nghe_nghiep_onet (phien_ban_du_lieu);

-- 2. Quan hệ nhiều-nhiều Ngành đào tạo Việt Nam <-> Nghề nghiệp O*NET-SOC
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

-- 3. Lịch sử kết quả trắc nghiệm Holland cá nhân
CREATE TABLE IF NOT EXISTS trovio.ket_qua_trac_nghiem (
  ma                       TEXT PRIMARY KEY,
  ma_nguoi_dung            TEXT REFERENCES trovio.nguoi_dung (ma) ON DELETE CASCADE,
  ma_chu_the               TEXT NOT NULL CHECK (btrim(ma_chu_the) <> ''),
  diem_r                   SMALLINT CHECK (diem_r BETWEEN 0 AND 40),
  diem_i                   SMALLINT CHECK (diem_i BETWEEN 0 AND 40),
  diem_a                   SMALLINT CHECK (diem_a BETWEEN 0 AND 40),
  diem_s                   SMALLINT CHECK (diem_s BETWEEN 0 AND 40),
  diem_e                   SMALLINT CHECK (diem_e BETWEEN 0 AND 40),
  diem_c                   SMALLINT CHECK (diem_c BETWEEN 0 AND 40),
  diem_toi_da              SMALLINT NOT NULL DEFAULT 40 CHECK (diem_toi_da IN (20, 40, 50)),
  so_cau_tra_loi           SMALLINT NOT NULL DEFAULT 60 CHECK (so_cau_tra_loi IN (30, 50, 60)),
  trang_thai               TEXT NOT NULL CHECK (trang_thai IN ('VALID', 'INVALID_PROFILE', 'REVIEW_RECOMMENDED')),
  ly_do_trang_thai         TEXT,
  cau_tra_loi              JSONB,
  phien_ban_cau_hoi        TEXT NOT NULL,
  phien_ban_thuat_toan     TEXT NOT NULL,
  phien_ban_du_lieu_onet   TEXT,
  phien_ban_mapping        TEXT,
  tom_tat_ket_qua          JSONB,
  ngay_hoan_thanh          TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_ket_qua_trac_nghiem_nguoi_dung
  ON trovio.ket_qua_trac_nghiem (ma_nguoi_dung, ngay_hoan_thanh DESC)
  WHERE ma_nguoi_dung IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_ket_qua_trac_nghiem_chu_the
  ON trovio.ket_qua_trac_nghiem (ma_chu_the, ngay_hoan_thanh DESC);

COMMENT ON TABLE trovio.nghe_nghiep_onet IS
  'Dữ liệu nghề nghiệp chính thức O*NET Database 31.0 (Scale ID = OI thang 1..7; Scale ID = IH lưu trong high_point_codes).';
COMMENT ON TABLE trovio.lien_ket_nganh_nghe IS
  'Quan hệ nhiều-nhiều giữa ngành đào tạo Việt Nam (trovio.nganh_dao_tao) và nghề O*NET-SOC.';
COMMENT ON TABLE trovio.ket_qua_trac_nghiem IS
  'Lịch sử kết quả trắc nghiệm cá nhân, bảo toàn từng lần hoàn thành.';



-- ============================================================================
-- CƠ SỞ DỮ LIỆU TRI THỨC CHATBOT CHUYÊN BIỆT TRIOVO (SCHEMA: trovio_chatbot)
-- Thiết kế 100% tiếng Việt không dấu:
--   1. trovio_chatbot.kho_tri_thuc        — Kho bách khoa tri thức trường, ngành, tổ hợp, quy chế, so sánh cặp ngành & lộ trình nghề nghiệp
--   2. trovio_chatbot.tu_dien_thuc_the    — Từ điển nhận diện thực thể (mã trường, tên viết tắt, mã ngành 7 chữ số, từ đồng nghĩa)
--   3. trovio_chatbot.quy_tac_chuyen_mon  — Bộ quy tắc chuyên môn & ranh giới định tuyến (Hệ thống vs AI ngoài)
--   4. trovio_chatbot.bo_nho_dem_ai       — Bộ nhớ đệm câu trả lời tư vấn chuyên sâu đã qua kiểm định
-- ============================================================================

CREATE SCHEMA IF NOT EXISTS trovio_chatbot;

CREATE TABLE IF NOT EXISTS trovio_chatbot.kho_tri_thuc (
  ma               TEXT PRIMARY KEY,
  danh_muc         TEXT NOT NULL CHECK (
    danh_muc IN (
      'school_profile',
      'major_profile',
      'major_comparison',
      'admission_policy',
      'exam_combo',
      'group_overview',
      'career_roadmap',
      'study_skills',
      'tuition_scholarship',
      'riasec_guide'
    )
  ),
  loai_thuc_the    TEXT CHECK (loai_thuc_the IN ('school', 'major', 'combo', 'group', 'policy')),
  ma_thuc_the      TEXT,
  tieu_de          TEXT NOT NULL,
  mau_cau_hoi      TEXT[] NOT NULL DEFAULT '{}',
  tu_khoa          TEXT[] NOT NULL DEFAULT '{}',
  noi_dung_tra_loi TEXT NOT NULL,
  du_lieu_cau_truc JSONB NOT NULL DEFAULT '{}'::jsonb,
  ten_nguon        TEXT,
  duong_dan_nguon  TEXT,
  do_uu_tien       SMALLINT NOT NULL DEFAULT 5,
  kich_hoat        BOOLEAN NOT NULL DEFAULT TRUE,
  luot_truy_cap    INTEGER NOT NULL DEFAULT 0,
  ngay_cap_nhat    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_kho_tri_thuc_danh_muc
  ON trovio_chatbot.kho_tri_thuc (danh_muc) WHERE kich_hoat = TRUE;

CREATE INDEX IF NOT EXISTS idx_kho_tri_thuc_thuc_the
  ON trovio_chatbot.kho_tri_thuc (loai_thuc_the, ma_thuc_the) WHERE kich_hoat = TRUE;

CREATE INDEX IF NOT EXISTS idx_kho_tri_thuc_tu_khoa_gin
  ON trovio_chatbot.kho_tri_thuc USING GIN (tu_khoa);

CREATE INDEX IF NOT EXISTS idx_kho_tri_thuc_mau_cau_hoi_gin
  ON trovio_chatbot.kho_tri_thuc USING GIN (mau_cau_hoi);

CREATE TABLE IF NOT EXISTS trovio_chatbot.tu_dien_thuc_the (
  ten_goi_chuan_hoa TEXT NOT NULL,
  ten_goi_goc       TEXT NOT NULL,
  loai_thuc_the     TEXT NOT NULL CHECK (loai_thuc_the IN ('school', 'major', 'combo', 'group')),
  ma_thuc_the       TEXT NOT NULL,
  trong_so          SMALLINT NOT NULL DEFAULT 5,
  PRIMARY KEY (ten_goi_chuan_hoa, loai_thuc_the, ma_thuc_the)
);

CREATE INDEX IF NOT EXISTS idx_tu_dien_ten_goi
  ON trovio_chatbot.tu_dien_thuc_the (ten_goi_chuan_hoa);

CREATE TABLE IF NOT EXISTS trovio_chatbot.quy_tac_chuyen_mon (
  ma_quy_tac        TEXT PRIMARY KEY,
  cap_do            TEXT NOT NULL CHECK (
    cap_do IN ('safety_refusal', 'system_strict', 'deep_domain_ai', 'scope_boundary')
  ),
  tieu_de           TEXT NOT NULL,
  tu_khoa_kich_hoat TEXT[] NOT NULL DEFAULT '{}',
  chi_dan_he_thong  TEXT NOT NULL,
  do_uu_tien        SMALLINT NOT NULL DEFAULT 5,
  kich_hoat         BOOLEAN NOT NULL DEFAULT TRUE,
  ngay_cap_nhat     TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS trovio_chatbot.bo_nho_dem_ai (
  khoa_dem          TEXT PRIMARY KEY,
  cau_hoi_chuan_hoa TEXT NOT NULL,
  ma_nganh_id       TEXT,
  ma_truong_id      TEXT,
  noi_dung_tra_loi  TEXT NOT NULL,
  nguon_tham_khao   JSONB NOT NULL DEFAULT '[]'::jsonb,
  luot_truy_cap     INTEGER NOT NULL DEFAULT 1,
  ngay_tao          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  ngay_het_han      TIMESTAMPTZ NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_bo_nho_dem_ai_het_han
  ON trovio_chatbot.bo_nho_dem_ai (ngay_het_han);

COMMENT ON TABLE trovio_chatbot.kho_tri_thuc IS 'Kho bách khoa tri thức tuyển sinh & hướng nghiệp của trợ lý Trovio.';
COMMENT ON TABLE trovio_chatbot.tu_dien_thuc_the IS 'Từ điển nhận diện mã trường, tên viết tắt, mã ngành 7 chữ số và tổ hợp môn.';
COMMENT ON TABLE trovio_chatbot.quy_tac_chuyen_mon IS 'Bộ 20 quy tắc chuyên môn và phân tầng định tuyến trả lời Chatbot.';
COMMENT ON TABLE trovio_chatbot.bo_nho_dem_ai IS 'Bộ nhớ đệm câu trả lời AI tư vấn chuyên sâu có thời hạn.';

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

-- ==========================================================================
-- FILE 8: MỞ RỘNG BẢNG `trovio.ket_qua_trac_nghiem` CHO BIG FIVE OCEAN (IPIP-BFM-50)
-- Tái sử dụng chung bảng `trovio.ket_qua_trac_nghiem` với Holland (không tạo bảng dư thừa,
-- không tạo bảng tính cách ngành học giả lập, không phá hủy lịch sử kết quả cũ).
--
-- Lưu trữ tối giản cho Big Five:
--   - `loai_trac_nghiem = 'bigfive'`
--   - `diem_goc_json`: chỉ lưu 5 điểm gốc IPIP (E, A, C, ES, O = Intellect/Imagination, thang 10..50).
--   - KHÔNG lưu thừa điểm N (tính lại bằng N = 60 - ES) và KHÔNG lưu thừa điểm chuẩn hóa 0-100.
-- ==========================================================================

CREATE SCHEMA IF NOT EXISTS trovio;

-- 1. Thêm cột phân loại bài trắc nghiệm và cột JSON lưu 5 điểm gốc IPIP (không ảnh hưởng bản ghi Holland cũ)
ALTER TABLE trovio.ket_qua_trac_nghiem
  ADD COLUMN IF NOT EXISTS loai_trac_nghiem TEXT NOT NULL DEFAULT 'riasec';

ALTER TABLE trovio.ket_qua_trac_nghiem
  ADD COLUMN IF NOT EXISTS diem_goc_json JSONB;

-- 2. Cho phép các cột riêng của Holland nhận NULL đối với bản ghi Big Five
ALTER TABLE trovio.ket_qua_trac_nghiem
  ALTER COLUMN diem_r DROP NOT NULL,
  ALTER COLUMN diem_i DROP NOT NULL,
  ALTER COLUMN diem_a DROP NOT NULL,
  ALTER COLUMN diem_s DROP NOT NULL,
  ALTER COLUMN diem_e DROP NOT NULL,
  ALTER COLUMN diem_c DROP NOT NULL,
  ALTER COLUMN phien_ban_du_lieu_onet DROP NOT NULL,
  ALTER COLUMN phien_ban_mapping DROP NOT NULL;

-- 3. Cập nhật ràng buộc CHECK an toàn cho cả hai loại bài trắc nghiệm (idempotent)
ALTER TABLE trovio.ket_qua_trac_nghiem
  DROP CONSTRAINT IF EXISTS ket_qua_trac_nghiem_diem_toi_da_check,
  DROP CONSTRAINT IF EXISTS ket_qua_trac_nghiem_so_cau_tra_loi_check,
  DROP CONSTRAINT IF EXISTS ket_qua_trac_nghiem_trang_thai_check,
  DROP CONSTRAINT IF EXISTS chk_ket_qua_loai_trac_nghiem,
  DROP CONSTRAINT IF EXISTS chk_ket_qua_cau_truc_theo_loai;

ALTER TABLE trovio.ket_qua_trac_nghiem
  ADD CONSTRAINT chk_ket_qua_loai_trac_nghiem
    CHECK (loai_trac_nghiem IN ('riasec', 'bigfive')),
  ADD CONSTRAINT ket_qua_trac_nghiem_diem_toi_da_check
    CHECK (diem_toi_da IN (20, 40, 50)),
  ADD CONSTRAINT ket_qua_trac_nghiem_so_cau_tra_loi_check
    CHECK (so_cau_tra_loi IN (30, 50, 60)),
  ADD CONSTRAINT ket_qua_trac_nghiem_trang_thai_check
    CHECK (trang_thai IN ('VALID', 'INVALID_PROFILE', 'REVIEW_RECOMMENDED')),
  ADD CONSTRAINT chk_ket_qua_cau_truc_theo_loai
    CHECK (
      (
        loai_trac_nghiem = 'riasec'
        AND diem_r IS NOT NULL AND diem_i IS NOT NULL AND diem_a IS NOT NULL
        AND diem_s IS NOT NULL AND diem_e IS NOT NULL AND diem_c IS NOT NULL
        AND diem_toi_da IN (20, 40)
        AND so_cau_tra_loi IN (30, 60)
      )
      OR (
        loai_trac_nghiem = 'bigfive'
        AND diem_goc_json IS NOT NULL
        AND diem_toi_da = 50
        AND so_cau_tra_loi = 50
      )
    );

-- 4. Chỉ mục tối ưu truy vấn lịch sử theo loại bài trắc nghiệm
CREATE INDEX IF NOT EXISTS idx_ket_qua_trac_nghiem_user_kind
  ON trovio.ket_qua_trac_nghiem (ma_nguoi_dung, loai_trac_nghiem, ngay_hoan_thanh DESC)
  WHERE ma_nguoi_dung IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_ket_qua_trac_nghiem_subject_kind
  ON trovio.ket_qua_trac_nghiem (ma_chu_the, loai_trac_nghiem, ngay_hoan_thanh DESC);

COMMENT ON COLUMN trovio.ket_qua_trac_nghiem.loai_trac_nghiem IS
  'Phân loại bài trắc nghiệm dùng chung bảng: riasec (O*NET Mini-IP 30 câu) hoặc bigfive (IPIP-BFM-50 50 câu).';
COMMENT ON COLUMN trovio.ket_qua_trac_nghiem.diem_goc_json IS
  'Điểm gốc 5 chiều IPIP-BFM-50 (E, A, C, ES, O — thang 10..50). Không lưu thừa N hay điểm chuẩn hóa 0-100.';



-- ==========================================================================
-- PHẦN BỔ SUNG: THUẬT TOÁN SQL & HIGH-SPEED COVERING / GIN TRIGRAM INDEXES
-- ==========================================================================

CREATE EXTENSION IF NOT EXISTS pg_trgm;

CREATE INDEX IF NOT EXISTS idx_ctdt_cong_khai_cover
  ON trovio.chuong_trinh_dao_tao (ma_truong_id, ma_nganh_id, ma)
  INCLUDE (duong_dan_tinh, ten, ma_xet_tuyen, he_dao_tao, hoc_phi_toi_thieu, hoc_phi_toi_da)
  WHERE NOT da_an;

CREATE INDEX IF NOT EXISTS idx_ct_to_hop_cover
  ON trovio.chuong_trinh_to_hop (ma_chuong_trinh)
  INCLUDE (ma_to_hop);

CREATE INDEX IF NOT EXISTS idx_diem_chuan_cover
  ON trovio.diem_chuan (ma_chuong_trinh, ma_phuong_thuc, nam DESC)
  INCLUDE (diem, la_uoc_tinh);

CREATE INDEX IF NOT EXISTS idx_ct_phuong_thuc_cover
  ON trovio.chuong_trinh_phuong_thuc (ma_chuong_trinh, vi_tri)
  INCLUDE (ma_phuong_thuc, ten, mo_ta, yeu_cau, nhan);

CREATE INDEX IF NOT EXISTS idx_truong_cong_khai_khu_vuc_loai
  ON trovio.truong_dai_hoc (ma_khu_vuc, loai_hinh, ten)
  WHERE NOT da_an;

CREATE INDEX IF NOT EXISTS idx_nganh_cong_khai_nhom_ten
  ON trovio.nganh_dao_tao (ma_nhom_nganh, ten)
  WHERE NOT da_an;

CREATE INDEX IF NOT EXISTS idx_truong_ten_trgm
  ON trovio.truong_dai_hoc USING GIN (trovio.chuan_hoa_tieng_viet(ten) gin_trgm_ops);

CREATE INDEX IF NOT EXISTS idx_nganh_ten_trgm
  ON trovio.nganh_dao_tao USING GIN (trovio.chuan_hoa_tieng_viet(ten) gin_trgm_ops);

CREATE INDEX IF NOT EXISTS idx_ctdt_ten_trgm
  ON trovio.chuong_trinh_dao_tao USING GIN (trovio.chuan_hoa_tieng_viet(ten) gin_trgm_ops);

CREATE INDEX IF NOT EXISTS idx_ung_ho_het_han_tham_chieu
  ON trovio.ung_ho_het_han (ma_giao_dich_tham_chieu);

