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
