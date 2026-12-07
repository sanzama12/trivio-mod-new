-- ==========================================================================
-- TRIOVO ENTERPRISE DATABASE ARCHITECTURE — GÓI GỌN TRONG ĐÚNG 3 FILE SQL
--   • FILE 1/3: 01_schema_logic_algorithms.sql       (Lược đồ 35 bảng tinh gọn, View, Thuật toán SQL & Chỉ mục tốc độ cao)
--   • FILE 2/3: 02_reference_schools_majors.sql      (Danh mục chuẩn, 923 nghề O*NET 31.0, Trường, Ngành & Hồ sơ so sánh ngành)
--   • FILE 3/3: 03_programs_cutoffs_and_analytics.sql (Chương trình đào tạo, Tổ hợp, Điểm chuẩn & Kho tri thức Chatbot RAG)
--
-- Chuẩn thiết kế Doanh nghiệp (PostgreSQL 14+ / AWS Neon Serverless):
--   1. Tinh gọn tuyệt đối: Đúng 35 bảng thực chiến (31 bảng `trovio` + 4 bảng `trovio_chatbot`), 0 bảng thừa, 0 cột rác.
--   2. Ràng buộc toàn vẹn đa tầng: PK bất biến, FK chuẩn, CHECK biên miền giá trị, Trigger kiểm soát trần thang điểm.
--   3. Bộ thuật toán SQL chuẩn doanh nghiệp chạy trực tiếp trong Engine C của PostgreSQL (IMMUTABLE / STABLE PARALLEL SAFE):
--      - Khử dấu tiếng Việt O(N) một lượt (`chuan_hoa_tieng_viet`) kết hợp chỉ mục hàm GIN Trigram (`pg_trgm`).
--      - Học phí trung bình kép Gia quyền chỉ tiêu / Trung bình cộng (`tinh_hoc_phi_trung_binh_truong`, `tinh_hoc_phi_trung_binh_nganh`).
--      - Khấu hao tuyến tính điểm ưu tiên >= 22,5 theo quy chế Bộ GD&ĐT (`tinh_diem_uu_tien_thpt`) & Phân tầng cơ hội (`phan_tang_co_hoi_trung_tuyen`).
--      - Tương quan Pearson 6 chiều RIASEC & Đối chiếu 923 nghề O*NET 31.0 (`tuong_quan_pearson_riasec`, `goi_y_nghe_onet_pearson`).
--      - Tìm kiếm đa tiêu chí Set-Based dùng LATERAL Index-Only Scan (`tim_kiem_chuong_trinh_nhanh`).
--      - Truy xuất tri thức RAG lai ghép Từ điển thực thể + GIN Array + Trigram (`trovio_chatbot.truy_xuat_tri_thuc_hybrid`).
--      - Copy-on-Write Snapshot & Atomic JSONB Patch có khóa dòng `FOR UPDATE` (`luu_ban_sua_chuong_trinh`).
--   4. Chỉ mục ESR + Partial + Covering (`INCLUDE`) đạt Index-Only Scan (< 5ms trong DB).
-- ==========================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;
CREATE EXTENSION IF NOT EXISTS pg_trgm;

CREATE SCHEMA IF NOT EXISTS trovio;
CREATE SCHEMA IF NOT EXISTS trovio_chatbot;
SET search_path TO trovio, public;

-- ==========================================================================
-- PHẦN 1. HÀM NỀN TẢNG & TRIGGER BẢO VỆ TOÀN VẸN DỮ LIỆU
-- ==========================================================================

CREATE OR REPLACE FUNCTION trovio.cap_nhat_thoi_gian()
RETURNS trigger LANGUAGE plpgsql SET search_path TO 'trovio', 'public' AS $$
BEGIN
  NEW.ngay_cap_nhat := now();
  RETURN NEW;
END $$;

CREATE OR REPLACE FUNCTION trovio.chan_doi_dinh_danh()
RETURNS trigger LANGUAGE plpgsql SET search_path TO 'trovio', 'public' AS $$
BEGIN
  IF NEW.ma IS DISTINCT FROM OLD.ma THEN
    RAISE EXCEPTION 'Mã định danh (ma) của bảng % là bất biến; hãy cập nhật mã nghiệp vụ hoặc đường dẫn tĩnh thay vì đổi khoá chính', TG_TABLE_NAME;
  END IF;
  RETURN NEW;
END $$;

-- Thuật toán chuẩn hóa tiếng Việt không dấu O(N) một lượt ở tầng C (IMMUTABLE PARALLEL SAFE)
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

-- ==========================================================================
-- PHẦN 2. DANH MỤC THAM CHIẾU CHUẨN HÓA (5 BẢNG)
-- ==========================================================================

CREATE TABLE IF NOT EXISTS trovio.khu_vuc (
  ma   TEXT PRIMARY KEY CHECK (ma IN ('bac', 'trung', 'nam')),
  ten  TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS trovio.phuong_thuc_xet_tuyen (
  ma           TEXT PRIMARY KEY CHECK (ma IN ('thpt', 'hocba')),
  ten          TEXT NOT NULL,
  ten_ngan     TEXT NOT NULL,
  diem_toi_da  NUMERIC(7, 2) NOT NULL CHECK (diem_toi_da > 0)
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

-- ==========================================================================
-- PHẦN 3. TRƯỜNG ĐẠI HỌC, NGÀNH ĐÀO TẠO, CHƯƠNG TRÌNH & ĐIỂM CHUẨN (13 BẢNG)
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
  da_an             BOOLEAN NOT NULL DEFAULT false,
  tu_tao            BOOLEAN NOT NULL DEFAULT false,
  ngay_tao          TIMESTAMPTZ NOT NULL DEFAULT now(),
  ngay_cap_nhat     TIMESTAMPTZ NOT NULL DEFAULT now()
);
DROP TRIGGER IF EXISTS trg_nganh_dao_tao_cap_nhat ON trovio.nganh_dao_tao;
CREATE TRIGGER trg_nganh_dao_tao_cap_nhat BEFORE UPDATE ON trovio.nganh_dao_tao FOR EACH ROW EXECUTE FUNCTION trovio.cap_nhat_thoi_gian();
DROP TRIGGER IF EXISTS trg_nganh_dao_tao_bat_bien ON trovio.nganh_dao_tao;
CREATE TRIGGER trg_nganh_dao_tao_bat_bien BEFORE UPDATE ON trovio.nganh_dao_tao FOR EACH ROW EXECUTE FUNCTION trovio.chan_doi_dinh_danh();

CREATE TABLE IF NOT EXISTS trovio.ho_so_so_sanh_nganh (
  ma_nganh_id              TEXT PRIMARY KEY REFERENCES trovio.nganh_dao_tao (ma) ON DELETE CASCADE,
  ten_tieng_anh            TEXT,
  luu_y_xet_tuyen_dac_thu  TEXT,
  uu_diem                  TEXT[] NOT NULL DEFAULT '{}',
  han_che                  TEXT[] NOT NULL DEFAULT '{}',
  ten_nguon                TEXT,
  duong_dan_nguon          TEXT CHECK (duong_dan_nguon IS NULL OR duong_dan_nguon ~ '^https?://'),
  trang_thai_xac_minh      TEXT NOT NULL DEFAULT 'unverified'
    CHECK (trang_thai_xac_minh IN ('verified','unverified','estimated','projected','needs_update','unpublished','no_data','not_applicable')),
  ngay_cap_nhat            TIMESTAMPTZ NOT NULL DEFAULT now()
);
DROP TRIGGER IF EXISTS trg_ho_so_so_sanh_nganh_cap_nhat ON trovio.ho_so_so_sanh_nganh;
CREATE TRIGGER trg_ho_so_so_sanh_nganh_cap_nhat BEFORE UPDATE ON trovio.ho_so_so_sanh_nganh FOR EACH ROW EXECUTE FUNCTION trovio.cap_nhat_thoi_gian();

CREATE TABLE IF NOT EXISTS trovio.thong_tin_nghe_nghiep_nganh (
  ma_nganh_id            TEXT PRIMARY KEY REFERENCES trovio.nganh_dao_tao (ma) ON DELETE CASCADE,
  kien_thuc_dao_tao      TEXT NOT NULL DEFAULT '',
  dinh_huong_nghe_nghiep TEXT NOT NULL DEFAULT '',
  vi_tri_viec_lam        TEXT[] NOT NULL DEFAULT '{}',
  ngay_cap_nhat          TIMESTAMPTZ NOT NULL DEFAULT now()
);
DROP TRIGGER IF EXISTS trg_nghe_nghiep_cap_nhat ON trovio.thong_tin_nghe_nghiep_nganh;
CREATE TRIGGER trg_nghe_nghiep_cap_nhat BEFORE UPDATE ON trovio.thong_tin_nghe_nghiep_nganh FOR EACH ROW EXECUTE FUNCTION trovio.cap_nhat_thoi_gian();

CREATE TABLE IF NOT EXISTS trovio.chuong_trinh_dao_tao (
  ma                      TEXT PRIMARY KEY DEFAULT ('prg-' || gen_random_uuid()::text),
  duong_dan_tinh          TEXT NOT NULL UNIQUE,
  ma_truong_id            TEXT NOT NULL REFERENCES trovio.truong_dai_hoc (ma),
  ma_nganh_id             TEXT NOT NULL REFERENCES trovio.nganh_dao_tao (ma),
  ten                     TEXT NOT NULL,
  ma_xet_tuyen            TEXT NOT NULL CHECK (btrim(ma_xet_tuyen) <> ''),
  he_dao_tao              TEXT NOT NULL CHECK (he_dao_tao IN ('Chính quy', 'Chất lượng cao', 'Tiên tiến', 'Quốc tế')),
  co_so                   TEXT NOT NULL DEFAULT '',
  hoc_phi_trung_binh      NUMERIC(8, 2) NOT NULL DEFAULT 0 CHECK (hoc_phi_trung_binh >= 0),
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
  UNIQUE (ma_truong_id, ma_xet_tuyen)
);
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

CREATE TABLE IF NOT EXISTS trovio.diem_chuan (
  ma_chuong_trinh TEXT NOT NULL REFERENCES trovio.chuong_trinh_dao_tao (ma) ON DELETE CASCADE,
  ma_phuong_thuc  TEXT NOT NULL REFERENCES trovio.phuong_thuc_xet_tuyen (ma),
  nam             SMALLINT NOT NULL CHECK (nam BETWEEN 2000 AND 2100),
  diem            NUMERIC(7, 2) NOT NULL CHECK (diem > 0),
  la_uoc_tinh     BOOLEAN NOT NULL DEFAULT false,
  PRIMARY KEY (ma_chuong_trinh, ma_phuong_thuc, nam)
);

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

CREATE TABLE IF NOT EXISTS trovio.du_lieu_tuyen_sinh_theo_nam (
  ma_chuong_trinh       TEXT NOT NULL REFERENCES trovio.chuong_trinh_dao_tao (ma) ON DELETE CASCADE,
  nam                   SMALLINT NOT NULL CHECK (nam BETWEEN 2000 AND 2100),
  hoc_phi_trung_binh    NUMERIC(8, 2) CHECK (hoc_phi_trung_binh IS NULL OR hoc_phi_trung_binh >= 0),
  chi_tieu              INTEGER,
  trang_thai_tuyen_sinh TEXT NOT NULL DEFAULT 'open',
  ghi_chu               TEXT NOT NULL DEFAULT '',
  nguoi_cap_nhat        TEXT,
  ngay_tao              TIMESTAMPTZ NOT NULL DEFAULT now(),
  ngay_cap_nhat         TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (ma_chuong_trinh, nam)
);
DROP TRIGGER IF EXISTS trg_dlts_nam_cap_nhat ON trovio.du_lieu_tuyen_sinh_theo_nam;
CREATE TRIGGER trg_dlts_nam_cap_nhat BEFORE UPDATE ON trovio.du_lieu_tuyen_sinh_theo_nam FOR EACH ROW EXECUTE FUNCTION trovio.cap_nhat_thoi_gian();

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
-- PHẦN 4. HƯỚNG NGHIỆP O*NET 31.0, TRẮC NGHIỆM RIASEC / BIG FIVE & GỢI Ý MCDA (6 BẢNG)
-- ==========================================================================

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

-- Bảng người dùng đặt trước `ket_qua_trac_nghiem` để khoá ngoại tham chiếu trực tiếp, sạch gọn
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
  lan_dang_nhap_cuoi    TIMESTAMPTZ,
  ngay_tao              TIMESTAMPTZ NOT NULL DEFAULT now(),
  khoa_den              TIMESTAMPTZ,
  vai_tro_truy_cap      TEXT NOT NULL DEFAULT 'user' CHECK (vai_tro_truy_cap IN ('user', 'admin')),
  CHECK (NOT duoi_16_tuoi OR dong_y_phu_huynh)
);

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'fk_dlts_nam_nguoi_cap_nhat'
      AND conrelid = 'trovio.du_lieu_tuyen_sinh_theo_nam'::regclass
  ) THEN
    ALTER TABLE trovio.du_lieu_tuyen_sinh_theo_nam
      ADD CONSTRAINT fk_dlts_nam_nguoi_cap_nhat
      FOREIGN KEY (nguoi_cap_nhat) REFERENCES trovio.nguoi_dung (ma) ON DELETE SET NULL;
  END IF;
END $$;

-- Bảng hợp nhất lịch sử trắc nghiệm Holland RIASEC (60 câu / 30 câu legacy) & Big Five OCEAN (IPIP-BFM-50, N = 60 - ES)
CREATE TABLE IF NOT EXISTS trovio.ket_qua_trac_nghiem (
  ma                       TEXT PRIMARY KEY,
  ma_nguoi_dung            TEXT REFERENCES trovio.nguoi_dung (ma) ON DELETE CASCADE,
  ma_chu_the               TEXT NOT NULL CHECK (btrim(ma_chu_the) <> ''),
  loai_trac_nghiem         TEXT NOT NULL DEFAULT 'riasec',
  diem_r                   SMALLINT CHECK (diem_r IS NULL OR diem_r BETWEEN 0 AND 40),
  diem_i                   SMALLINT CHECK (diem_i IS NULL OR diem_i BETWEEN 0 AND 40),
  diem_a                   SMALLINT CHECK (diem_a IS NULL OR diem_a BETWEEN 0 AND 40),
  diem_s                   SMALLINT CHECK (diem_s IS NULL OR diem_s BETWEEN 0 AND 40),
  diem_e                   SMALLINT CHECK (diem_e IS NULL OR diem_e BETWEEN 0 AND 40),
  diem_c                   SMALLINT CHECK (diem_c IS NULL OR diem_c BETWEEN 0 AND 40),
  diem_goc_json            JSONB,
  diem_toi_da              SMALLINT NOT NULL DEFAULT 40,
  so_cau_tra_loi           SMALLINT NOT NULL DEFAULT 60,
  trang_thai               TEXT NOT NULL,
  ly_do_trang_thai         TEXT,
  cau_tra_loi              JSONB,
  phien_ban_cau_hoi        TEXT NOT NULL,
  phien_ban_thuat_toan     TEXT NOT NULL,
  phien_ban_du_lieu_onet   TEXT,
  phien_ban_mapping        TEXT,
  tom_tat_ket_qua          JSONB,
  ngay_hoan_thanh          TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT chk_ket_qua_loai_trac_nghiem CHECK (loai_trac_nghiem IN ('riasec', 'bigfive')),
  CONSTRAINT ket_qua_trac_nghiem_diem_toi_da_check CHECK (diem_toi_da IN (20, 40, 50)),
  CONSTRAINT ket_qua_trac_nghiem_so_cau_tra_loi_check CHECK (so_cau_tra_loi IN (30, 50, 60)),
  CONSTRAINT ket_qua_trac_nghiem_trang_thai_check CHECK (trang_thai IN ('VALID', 'INVALID_PROFILE', 'REVIEW_RECOMMENDED')),
  CONSTRAINT chk_ket_qua_cau_truc_theo_loai CHECK (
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
  )
);

-- ==========================================================================
-- PHẦN 5. TÀI LIỆU ỨNG DỤNG, NGUỒN AI, ỦNG HỘ & THỐNG KÊ ẨN DANH (6 BẢNG)
-- ==========================================================================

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

CREATE TABLE IF NOT EXISTS trovio.su_kien_phan_tich (
  ngay       DATE NOT NULL,
  su_kien    TEXT NOT NULL CHECK (su_kien IN ('visit', 'chat_asked')),
  ma_an_danh TEXT NOT NULL CHECK (length(ma_an_danh) BETWEEN 16 AND 64),
  PRIMARY KEY (ngay, su_kien, ma_an_danh)
);

CREATE TABLE IF NOT EXISTS trovio.su_kien_su_dung (
  ngay         DATE NOT NULL,
  loai         TEXT NOT NULL CHECK (loai IN ('school_view', 'major_view', 'program_view', 'search', 'school_save', 'major_save')),
  ma_doi_tuong TEXT NOT NULL DEFAULT '',
  ma_an_danh   TEXT NOT NULL CHECK (length(ma_an_danh) BETWEEN 8 AND 64),
  so_luot      INTEGER NOT NULL DEFAULT 1 CHECK (so_luot >= 1),
  PRIMARY KEY (ngay, loai, ma_doi_tuong, ma_an_danh)
);

-- ==========================================================================
-- PHẦN 6. CƠ SỞ DỮ LIỆU TRI THỨC CHATBOT RAG (`trovio_chatbot` — 4 BẢNG)
-- ==========================================================================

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

CREATE TABLE IF NOT EXISTS trovio_chatbot.tu_dien_thuc_the (
  ten_goi_chuan_hoa TEXT NOT NULL,
  ten_goi_goc       TEXT NOT NULL,
  loai_thuc_the     TEXT NOT NULL CHECK (loai_thuc_the IN ('school', 'major', 'combo', 'group')),
  ma_thuc_the       TEXT NOT NULL,
  trong_so          SMALLINT NOT NULL DEFAULT 5,
  PRIMARY KEY (ten_goi_chuan_hoa, loai_thuc_the, ma_thuc_the)
);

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

-- ==========================================================================
-- PHẦN 7. VIEW NGHIỆP VỤ CHUẨN (3 VIEW)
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

-- ==========================================================================
-- PHẦN 8. HỆ THỐNG CHỈ MỤC TỐC ĐỘ CAO (ESR + PARTIAL + COVERING + GIN TRIGRAM)
-- ==========================================================================

-- 8.1. Danh mục trường, ngành, nhóm ngành (Partial B-Tree + GIN Trigram tiếng Việt không dấu)
CREATE INDEX IF NOT EXISTS idx_nhom_nganh_thu_tu_cong_khai
  ON trovio.nhom_nganh (noi_bat DESC, vi_tri, ten) WHERE NOT da_an;

CREATE INDEX IF NOT EXISTS idx_truong_dai_hoc_khu_vuc
  ON trovio.truong_dai_hoc (ma_khu_vuc) WHERE NOT da_an;

CREATE INDEX IF NOT EXISTS idx_truong_cong_khai_khu_vuc_loai
  ON trovio.truong_dai_hoc (ma_khu_vuc, loai_hinh, ten) WHERE NOT da_an;

CREATE INDEX IF NOT EXISTS idx_nganh_dao_tao_nhom
  ON trovio.nganh_dao_tao (ma_nhom_nganh);

CREATE UNIQUE INDEX IF NOT EXISTS uq_nganh_dao_tao_ma_nganh
  ON trovio.nganh_dao_tao (ma_nganh) WHERE ma_nganh IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_nganh_cong_khai_nhom_ten
  ON trovio.nganh_dao_tao (ma_nhom_nganh, ten) WHERE NOT da_an;

CREATE INDEX IF NOT EXISTS idx_ho_so_so_sanh_nganh_xac_minh
  ON trovio.ho_so_so_sanh_nganh (trang_thai_xac_minh);

CREATE INDEX IF NOT EXISTS idx_truong_ten_trgm
  ON trovio.truong_dai_hoc USING GIN (trovio.chuan_hoa_tieng_viet(ten) gin_trgm_ops);

CREATE INDEX IF NOT EXISTS idx_nganh_ten_trgm
  ON trovio.nganh_dao_tao USING GIN (trovio.chuan_hoa_tieng_viet(ten) gin_trgm_ops);

-- 8.2. Chương trình đào tạo, tổ hợp, phương thức & điểm chuẩn (Covering INCLUDE -> Index-Only Scan)
CREATE INDEX IF NOT EXISTS idx_ctdt_truong
  ON trovio.chuong_trinh_dao_tao (ma_truong_id) WHERE NOT da_an;

CREATE INDEX IF NOT EXISTS idx_ctdt_nganh
  ON trovio.chuong_trinh_dao_tao (ma_nganh_id) WHERE NOT da_an;

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM pg_indexes
    WHERE schemaname = 'trovio'
      AND indexname = 'idx_ctdt_cong_khai_cover'
      AND indexdef NOT LIKE '%chi_tieu%'
  ) THEN
    DROP INDEX trovio.idx_ctdt_cong_khai_cover;
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_ctdt_cong_khai_cover
  ON trovio.chuong_trinh_dao_tao (ma_truong_id, ma_nganh_id, ma)
  INCLUDE (duong_dan_tinh, ten, ma_xet_tuyen, he_dao_tao, hoc_phi_trung_binh, chi_tieu)
  WHERE NOT da_an;

CREATE INDEX IF NOT EXISTS idx_ctdt_nganh_hoc_phi_cover
  ON trovio.chuong_trinh_dao_tao (ma_nganh_id, hoc_phi_trung_binh)
  INCLUDE (ma_truong_id, chi_tieu)
  WHERE NOT da_an;

CREATE INDEX IF NOT EXISTS idx_ctdt_ten_trgm
  ON trovio.chuong_trinh_dao_tao USING GIN (trovio.chuan_hoa_tieng_viet(ten) gin_trgm_ops);

CREATE INDEX IF NOT EXISTS idx_ct_to_hop_cover
  ON trovio.chuong_trinh_to_hop (ma_chuong_trinh) INCLUDE (ma_to_hop);

CREATE INDEX IF NOT EXISTS idx_ct_to_hop_nguoc
  ON trovio.chuong_trinh_to_hop (ma_to_hop, ma_chuong_trinh);

CREATE UNIQUE INDEX IF NOT EXISTS uq_ct_phuong_thuc
  ON trovio.chuong_trinh_phuong_thuc (ma_chuong_trinh, ma_phuong_thuc) WHERE ma_phuong_thuc IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_ct_phuong_thuc_cover
  ON trovio.chuong_trinh_phuong_thuc (ma_chuong_trinh, vi_tri)
  INCLUDE (ma_phuong_thuc, ten, mo_ta, yeu_cau, nhan);

CREATE INDEX IF NOT EXISTS idx_diem_chuan_nam
  ON trovio.diem_chuan (ma_phuong_thuc, nam);

CREATE INDEX IF NOT EXISTS idx_diem_chuan_cover
  ON trovio.diem_chuan (ma_chuong_trinh, ma_phuong_thuc, nam DESC)
  INCLUDE (diem, la_uoc_tinh);

-- 8.3. O*NET 31.0, kết quả trắc nghiệm, người dùng, tài liệu JSONB, ủng hộ & thống kê
CREATE INDEX IF NOT EXISTS idx_nghe_nghiep_onet_job_zone
  ON trovio.nghe_nghiep_onet (job_zone);

CREATE INDEX IF NOT EXISTS idx_nghe_nghiep_onet_phien_ban
  ON trovio.nghe_nghiep_onet (phien_ban_du_lieu);

CREATE INDEX IF NOT EXISTS idx_lien_ket_nganh_nghe_xac_minh
  ON trovio.lien_ket_nganh_nghe (trang_thai_xac_minh, loai_lien_ket, ma_onet_soc);

CREATE INDEX IF NOT EXISTS idx_lien_ket_nganh_nghe_nganh
  ON trovio.lien_ket_nganh_nghe (ma_nganh_id) WHERE trang_thai_xac_minh = 'verified';

CREATE UNIQUE INDEX IF NOT EXISTS uq_nguoi_dung_email
  ON trovio.nguoi_dung (email);

CREATE INDEX IF NOT EXISTS idx_ket_qua_trac_nghiem_nguoi_dung
  ON trovio.ket_qua_trac_nghiem (ma_nguoi_dung, ngay_hoan_thanh DESC) WHERE ma_nguoi_dung IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_ket_qua_trac_nghiem_chu_the
  ON trovio.ket_qua_trac_nghiem (ma_chu_the, ngay_hoan_thanh DESC);

CREATE INDEX IF NOT EXISTS idx_ket_qua_trac_nghiem_user_kind
  ON trovio.ket_qua_trac_nghiem (ma_nguoi_dung, loai_trac_nghiem, ngay_hoan_thanh DESC) WHERE ma_nguoi_dung IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_ket_qua_trac_nghiem_subject_kind
  ON trovio.ket_qua_trac_nghiem (ma_chu_the, loai_trac_nghiem, ngay_hoan_thanh DESC);

CREATE INDEX IF NOT EXISTS idx_tlud_chu_so_huu
  ON trovio.tai_lieu_ung_dung (bo_suu_tap, ma_chu_so_huu);

CREATE INDEX IF NOT EXISTS idx_tlud_cha
  ON trovio.tai_lieu_ung_dung (bo_suu_tap, ma_cha);

CREATE INDEX IF NOT EXISTS idx_tlud_cap_nhat
  ON trovio.tai_lieu_ung_dung (bo_suu_tap, ngay_cap_nhat DESC);

CREATE INDEX IF NOT EXISTS idx_ung_ho_trang_thai
  ON trovio.ung_ho (trang_thai, ngay_tao DESC);

CREATE INDEX IF NOT EXISTS idx_ung_ho_nguoi_dung
  ON trovio.ung_ho (ma_nguoi_dung) WHERE ma_nguoi_dung IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_ung_ho_het_han_tham_chieu
  ON trovio.ung_ho_het_han (ma_giao_dich_tham_chieu);

CREATE INDEX IF NOT EXISTS idx_su_kien_su_dung_ngay
  ON trovio.su_kien_su_dung (loai, ngay);

-- 8.4. Kho tri thức & từ điển thực thể Chatbot RAG
CREATE INDEX IF NOT EXISTS idx_kho_tri_thuc_danh_muc
  ON trovio_chatbot.kho_tri_thuc (danh_muc) WHERE kich_hoat = TRUE;

CREATE INDEX IF NOT EXISTS idx_kho_tri_thuc_thuc_the
  ON trovio_chatbot.kho_tri_thuc (loai_thuc_the, ma_thuc_the) WHERE kich_hoat = TRUE;

CREATE INDEX IF NOT EXISTS idx_kho_tri_thuc_tu_khoa_gin
  ON trovio_chatbot.kho_tri_thuc USING GIN (tu_khoa);

CREATE INDEX IF NOT EXISTS idx_kho_tri_thuc_mau_cau_hoi_gin
  ON trovio_chatbot.kho_tri_thuc USING GIN (mau_cau_hoi);

CREATE INDEX IF NOT EXISTS idx_kho_tri_thuc_tieu_de_trgm
  ON trovio_chatbot.kho_tri_thuc USING GIN (trovio.chuan_hoa_tieng_viet(tieu_de) gin_trgm_ops)
  WHERE kich_hoat = TRUE;

CREATE INDEX IF NOT EXISTS idx_tu_dien_ten_goi
  ON trovio_chatbot.tu_dien_thuc_the (ten_goi_chuan_hoa);

CREATE INDEX IF NOT EXISTS idx_quy_tac_tu_khoa_gin
  ON trovio_chatbot.quy_tac_chuyen_mon USING GIN (tu_khoa_kich_hoat)
  WHERE kich_hoat = TRUE;

CREATE INDEX IF NOT EXISTS idx_bo_nho_dem_ai_het_han
  ON trovio_chatbot.bo_nho_dem_ai (ngay_het_han);

-- ==========================================================================
-- PHẦN 9. BỘ THUẬT TOÁN DOANH NGHIỆP TRONG POSTGRESQL ENGINE
-- ==========================================================================

-- --------------------------------------------------------------------------
-- 9.1. Thuật toán Học phí Trung bình Kép (Gia quyền chỉ tiêu / Trung bình cộng)
--      Đọc thẳng từ Index-Only Scan (`idx_ctdt_cong_khai_cover`, `idx_ctdt_nganh_hoc_phi_cover`)
-- --------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION trovio.tinh_hoc_phi_trung_binh_truong(p_ma_truong text)
RETURNS numeric(8, 2) LANGUAGE sql STABLE PARALLEL SAFE SET search_path TO 'trovio', 'public' AS $$
  SELECT CASE
    WHEN COUNT(*) FILTER (WHERE hoc_phi_trung_binh > 0) = 0 THEN NULL
    WHEN COUNT(*) FILTER (WHERE hoc_phi_trung_binh > 0 AND chi_tieu <= 0) = 0 THEN
      ROUND(
        SUM(hoc_phi_trung_binh * chi_tieu) FILTER (WHERE hoc_phi_trung_binh > 0)
        / NULLIF(SUM(chi_tieu) FILTER (WHERE hoc_phi_trung_binh > 0), 0),
        2
      )
    ELSE
      ROUND(AVG(hoc_phi_trung_binh) FILTER (WHERE hoc_phi_trung_binh > 0), 2)
  END
  FROM trovio.chuong_trinh_dao_tao
  WHERE ma_truong_id = p_ma_truong AND NOT da_an;
$$;

CREATE OR REPLACE FUNCTION trovio.tinh_hoc_phi_trung_binh_nganh(p_ma_nganh text)
RETURNS numeric(8, 2) LANGUAGE sql STABLE PARALLEL SAFE SET search_path TO 'trovio', 'public' AS $$
  SELECT CASE
    WHEN COUNT(*) FILTER (WHERE hoc_phi_trung_binh > 0) = 0 THEN NULL
    WHEN COUNT(*) FILTER (WHERE hoc_phi_trung_binh > 0 AND chi_tieu <= 0) = 0 THEN
      ROUND(
        SUM(hoc_phi_trung_binh * chi_tieu) FILTER (WHERE hoc_phi_trung_binh > 0)
        / NULLIF(SUM(chi_tieu) FILTER (WHERE hoc_phi_trung_binh > 0), 0),
        2
      )
    ELSE
      ROUND(AVG(hoc_phi_trung_binh) FILTER (WHERE hoc_phi_trung_binh > 0), 2)
  END
  FROM trovio.chuong_trinh_dao_tao
  WHERE ma_nganh_id = p_ma_nganh AND NOT da_an;
$$;

-- --------------------------------------------------------------------------
-- 9.2. Thuật toán Khấu hao Tuyến tính Điểm ưu tiên >= 22,5 (Thông tư 06/2026/TT-BGDĐT)
--      & Phân tầng Cơ hội Trúng tuyển (An toàn / Vừa sức / Thử sức)
-- --------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION trovio.tinh_diem_uu_tien_thpt(
  p_tong_diem numeric,
  p_khu_vuc   text DEFAULT 'KV3',
  p_doi_tuong text DEFAULT 'NONE'
)
RETURNS TABLE (
  muc_uu_tien_goc       numeric(4, 2),
  diem_uu_tien_ap_dung  numeric(4, 2),
  diem_xet_tuyen        numeric(5, 2)
) LANGUAGE sql IMMUTABLE PARALLEL SAFE AS $$
  WITH base AS (
    SELECT
      GREATEST(0::numeric, LEAST(30::numeric, COALESCE(p_tong_diem, 0))) AS s,
      (CASE upper(btrim(COALESCE(p_khu_vuc, 'KV3')))
        WHEN 'KV1' THEN 0.75
        WHEN 'KV2-NT' THEN 0.50
        WHEN 'KV2NT' THEN 0.50
        WHEN 'KV2' THEN 0.25
        ELSE 0.00
      END)
      + (CASE upper(btrim(COALESCE(p_doi_tuong, 'NONE')))
        WHEN 'UT1' THEN 2.00
        WHEN '01' THEN 2.00 WHEN '02' THEN 2.00 WHEN '03' THEN 2.00
        WHEN 'UT2' THEN 1.00
        WHEN '04' THEN 1.00 WHEN '05' THEN 1.00 WHEN '06' THEN 1.00
        ELSE 0.00
      END) AS p0
  ),
  calc AS (
    SELECT
      s,
      p0,
      CASE
        WHEN p0 <= 0 OR s >= 30 THEN 0::numeric
        WHEN s >= 22.5 THEN ROUND(((30.0 - s) / 7.5) * p0, 2)
        ELSE ROUND(p0, 2)
      END AS p_applied
    FROM base
  )
  SELECT
    ROUND(p0, 2)::numeric(4, 2) AS muc_uu_tien_goc,
    p_applied::numeric(4, 2) AS diem_uu_tien_ap_dung,
    LEAST(30.00, ROUND(s + p_applied, 2))::numeric(5, 2) AS diem_xet_tuyen
  FROM calc;
$$;

CREATE OR REPLACE FUNCTION trovio.phan_tang_co_hoi_trung_tuyen(
  p_diem_thi_sinh numeric,
  p_diem_chuan    numeric
)
RETURNS text LANGUAGE sql IMMUTABLE PARALLEL SAFE STRICT AS $$
  SELECT CASE
    WHEN (p_diem_thi_sinh - p_diem_chuan) >= 1.0 THEN 'an-toan'
    WHEN (p_diem_thi_sinh - p_diem_chuan) >= -0.5 THEN 'vua-suc'
    ELSE 'thu-suc'
  END;
$$;

-- --------------------------------------------------------------------------
-- 9.3. Thuật toán Tương quan Pearson 6 Chiều RIASEC & Đối chiếu 923 Nghề O*NET 31.0
--      Công thức một lượt O(1): r = (6*Σxy - Σx*Σy) / sqrt((6*Σx² - (Σx)²)*(6*Σy² - (Σy)²))
--      An toàn tuyệt đối với hồ sơ phẳng (σ_x = 0 -> trả về NULL, không chia 0).
-- --------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION trovio.tuong_quan_pearson_riasec(
  x_r numeric, x_i numeric, x_a numeric, x_s numeric, x_e numeric, x_c numeric,
  y_r numeric, y_i numeric, y_a numeric, y_s numeric, y_e numeric, y_c numeric
)
RETURNS numeric(6, 4) LANGUAGE sql IMMUTABLE PARALLEL SAFE STRICT AS $$
  WITH stats AS (
    SELECT
      (x_r + x_i + x_a + x_s + x_e + x_c) AS sx,
      (y_r + y_i + y_a + y_s + y_e + y_c) AS sy,
      (x_r*y_r + x_i*y_i + x_a*y_a + x_s*y_s + x_e*y_e + x_c*y_c) AS sxy,
      (x_r*x_r + x_i*x_i + x_a*x_a + x_s*x_s + x_e*x_e + x_c*x_c) AS sx2,
      (y_r*y_r + y_i*y_i + y_a*y_a + y_s*y_s + y_e*y_e + y_c*y_c) AS sy2
  ),
  denom AS (
    SELECT
      (6.0 * sxy - sx * sy) AS num,
      (6.0 * sx2 - sx * sx) * (6.0 * sy2 - sy * sy) AS den_sq
    FROM stats
  )
  SELECT CASE
    WHEN den_sq <= 0 THEN NULL
    ELSE ROUND((num / sqrt(den_sq))::numeric, 4)::numeric(6, 4)
  END
  FROM denom;
$$;

DROP FUNCTION IF EXISTS trovio.goi_y_nghe_onet_pearson(numeric, numeric, numeric, numeric, numeric, numeric, smallint, integer);

CREATE OR REPLACE FUNCTION trovio.goi_y_nghe_onet_pearson(
  p_r        numeric,
  p_i        numeric,
  p_a        numeric,
  p_s        numeric,
  p_e        numeric,
  p_c        numeric,
  p_job_zone integer DEFAULT NULL,
  p_gioi_han integer DEFAULT 30
)
RETURNS TABLE (
  ma_onet_soc    text,
  ten_nghe       text,
  job_zone       smallint,
  he_so_pearson  numeric(6, 4),
  muc_phu_hop    text,
  so_nganh_vn    integer
) LANGUAGE sql STABLE PARALLEL SAFE SET search_path TO 'trovio', 'public' AS $$
  WITH scored AS (
    SELECT
      o.ma_onet_soc,
      COALESCE(NULLIF(btrim(o.ten_tieng_viet), ''), o.ten_tieng_anh) AS ten_nghe,
      o.job_zone,
      trovio.tuong_quan_pearson_riasec(
        p_r, p_i, p_a, p_s, p_e, p_c,
        o.diem_r, o.diem_i, o.diem_a, o.diem_s, o.diem_e, o.diem_c
      ) AS r
    FROM trovio.nghe_nghiep_onet o
    WHERE p_job_zone IS NULL OR o.job_zone = p_job_zone
  )
  SELECT
    sc.ma_onet_soc,
    sc.ten_nghe,
    sc.job_zone,
    sc.r AS he_so_pearson,
    CASE
      WHEN sc.r >= 0.729 THEN 'BEST'
      WHEN sc.r >= 0.608 THEN 'GOOD'
      ELSE 'OKAY'
    END AS muc_phu_hop,
    (
      SELECT COUNT(*)::int
      FROM trovio.lien_ket_nganh_nghe lk
      JOIN trovio.nganh_dao_tao m ON m.ma = lk.ma_nganh_id AND NOT m.da_an
      WHERE lk.ma_onet_soc = sc.ma_onet_soc
        AND lk.trang_thai_xac_minh = 'verified'
    ) AS so_nganh_vn
  FROM scored sc
  WHERE sc.r IS NOT NULL AND sc.r >= 0.426
  ORDER BY sc.r DESC, sc.ma_onet_soc ASC
  LIMIT GREATEST(1, LEAST(COALESCE(p_gioi_han, 30), 200));
$$;

-- --------------------------------------------------------------------------
-- 9.4. Thuật toán Tìm kiếm Đa tiêu chí Set-Based Tốc độ cao (LATERAL Index-Only Scan + Trigram)
-- --------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION trovio.tim_kiem_chuong_trinh_nhanh(
  p_tu_khoa       text    DEFAULT NULL,
  p_khu_vuc       text    DEFAULT NULL,
  p_ma_to_hop     text    DEFAULT NULL,
  p_tran_hoc_phi  numeric DEFAULT NULL,
  p_diem_thi_sinh numeric DEFAULT NULL,
  p_phuong_thuc   text    DEFAULT 'thpt',
  p_gioi_han      integer DEFAULT 50
)
RETURNS TABLE (
  ma_chuong_trinh    text,
  duong_dan_tinh     text,
  ten_chuong_trinh   text,
  ten_truong         text,
  ma_truong          text,
  hoc_phi_trung_binh numeric(8, 2),
  nam_diem_chuan     smallint,
  diem_chuan         numeric(7, 2),
  phan_tang          text,
  do_khop_tu_khoa    real
) LANGUAGE sql STABLE PARALLEL SAFE SET search_path TO 'trovio', 'public' AS $$
  WITH q AS (
    SELECT NULLIF(btrim(trovio.chuan_hoa_tieng_viet(COALESCE(p_tu_khoa, ''))), '') AS kw
  )
  SELECT
    p.ma AS ma_chuong_trinh,
    p.duong_dan_tinh,
    p.ten AS ten_chuong_trinh,
    s.ten AS ten_truong,
    s.ma_truong,
    p.hoc_phi_trung_binh,
    dc.nam AS nam_diem_chuan,
    dc.diem AS diem_chuan,
    CASE
      WHEN p_diem_thi_sinh IS NOT NULL AND dc.diem IS NOT NULL
        THEN trovio.phan_tang_co_hoi_trung_tuyen(p_diem_thi_sinh, dc.diem)
      ELSE NULL
    END AS phan_tang,
    CASE
      WHEN q.kw IS NULL THEN 1.0::real
      ELSE GREATEST(
        similarity(trovio.chuan_hoa_tieng_viet(p.ten), q.kw),
        similarity(trovio.chuan_hoa_tieng_viet(s.ten), q.kw),
        similarity(trovio.chuan_hoa_tieng_viet(m.ten), q.kw)
      )
    END AS do_khop_tu_khoa
  FROM q
  CROSS JOIN trovio.chuong_trinh_dao_tao p
  JOIN trovio.truong_dai_hoc s ON s.ma = p.ma_truong_id AND NOT s.da_an
  JOIN trovio.nganh_dao_tao m ON m.ma = p.ma_nganh_id AND NOT m.da_an
  JOIN trovio.nhom_nganh g ON g.ma = m.ma_nhom_nganh AND NOT g.da_an
  LEFT JOIN LATERAL (
    SELECT c.nam, c.diem
    FROM trovio.diem_chuan c
    WHERE c.ma_chuong_trinh = p.ma
      AND c.ma_phuong_thuc = COALESCE(p_phuong_thuc, 'thpt')
      AND NOT c.la_uoc_tinh
    ORDER BY c.nam DESC
    LIMIT 1
  ) dc ON TRUE
  WHERE NOT p.da_an
    AND (p_khu_vuc IS NULL OR s.ma_khu_vuc = p_khu_vuc)
    AND (p_tran_hoc_phi IS NULL OR p.hoc_phi_trung_binh <= p_tran_hoc_phi)
    AND (
      p_ma_to_hop IS NULL
      OR EXISTS (
        SELECT 1 FROM trovio.chuong_trinh_to_hop th
        WHERE th.ma_to_hop = upper(p_ma_to_hop) AND th.ma_chuong_trinh = p.ma
      )
    )
    AND (
      q.kw IS NULL
      OR trovio.chuan_hoa_tieng_viet(p.ten) LIKE '%' || q.kw || '%'
      OR trovio.chuan_hoa_tieng_viet(s.ten) LIKE '%' || q.kw || '%'
      OR trovio.chuan_hoa_tieng_viet(m.ten) LIKE '%' || q.kw || '%'
      OR lower(s.ma_truong) = q.kw
      OR m.ma_nganh = q.kw
    )
  ORDER BY
    do_khop_tu_khoa DESC,
    CASE WHEN p_diem_thi_sinh IS NOT NULL AND dc.diem IS NOT NULL THEN abs(p_diem_thi_sinh - dc.diem) ELSE 0 END ASC,
    dc.diem DESC NULLS LAST,
    p.ten ASC
  LIMIT GREATEST(1, LEAST(COALESCE(p_gioi_han, 50), 200));
$$;

-- --------------------------------------------------------------------------
-- 9.5. Thuật toán Truy xuất Kho Tri thức Chatbot RAG Lai ghép (Hybrid Entity + GIN + Trigram)
-- --------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION trovio_chatbot.truy_xuat_tri_thuc_hybrid(
  p_cau_hoi  text,
  p_gioi_han integer DEFAULT 8
)
RETURNS TABLE (
  ma               text,
  danh_muc         text,
  loai_thuc_the    text,
  ma_thuc_the      text,
  tieu_de          text,
  noi_dung_tra_loi text,
  du_lieu_cau_truc jsonb,
  duong_dan_nguon  text,
  diem_xep_hang    numeric(8, 3)
) LANGUAGE sql STABLE PARALLEL SAFE SET search_path TO 'trovio_chatbot', 'trovio', 'public' AS $$
  WITH q AS (
    SELECT regexp_replace(trovio.chuan_hoa_tieng_viet(COALESCE(p_cau_hoi, '')), '[^a-z0-9]+', ' ', 'g') AS norm_q
  ),
  matched_entities AS (
    SELECT DISTINCT ON (td.loai_thuc_the, td.ma_thuc_the)
      td.loai_thuc_the,
      td.ma_thuc_the,
      td.trong_so
    FROM q
    JOIN trovio_chatbot.tu_dien_thuc_the td
      ON (' ' || btrim(q.norm_q) || ' ') LIKE ('% ' || td.ten_goi_chuan_hoa || ' %')
    ORDER BY td.loai_thuc_the, td.ma_thuc_the, char_length(td.ten_goi_chuan_hoa) DESC, td.trong_so DESC
  ),
  scored AS (
    SELECT
      kb.ma,
      kb.danh_muc,
      kb.loai_thuc_the,
      kb.ma_thuc_the,
      kb.tieu_de,
      kb.noi_dung_tra_loi,
      kb.du_lieu_cau_truc,
      kb.duong_dan_nguon,
      (
        COALESCE(me.trong_so * 2.5, 0)
        + similarity(trovio.chuan_hoa_tieng_viet(kb.tieu_de), btrim(q.norm_q)) * 18.0
        + kb.do_uu_tien * 2.5
        + COALESCE((
            SELECT MAX(similarity(mp, btrim(q.norm_q))) * 35.0
            FROM unnest(kb.mau_cau_hoi) mp
          ), 0)
        + (
          SELECT COUNT(*)::numeric * 4.0
          FROM unnest(kb.tu_khoa) kw
          WHERE (' ' || btrim(q.norm_q) || ' ') LIKE ('% ' || kw || ' %')
        )
      )::numeric(8, 3) AS score
    FROM q
    CROSS JOIN trovio_chatbot.kho_tri_thuc kb
    LEFT JOIN matched_entities me
      ON me.loai_thuc_the = kb.loai_thuc_the AND me.ma_thuc_the = kb.ma_thuc_the
    WHERE kb.kich_hoat = TRUE
      AND (
        me.ma_thuc_the IS NOT NULL
        OR similarity(trovio.chuan_hoa_tieng_viet(kb.tieu_de), btrim(q.norm_q)) >= 0.18
        OR EXISTS (
          SELECT 1 FROM unnest(kb.tu_khoa) kw
          WHERE (' ' || btrim(q.norm_q) || ' ') LIKE ('% ' || kw || ' %')
        )
      )
  )
  SELECT
    ma, danh_muc, loai_thuc_the, ma_thuc_the, tieu_de,
    noi_dung_tra_loi, du_lieu_cau_truc, duong_dan_nguon,
    score AS diem_xep_hang
  FROM scored
  WHERE score > 0
  ORDER BY score DESC, ma ASC
  LIMIT GREATEST(1, LEAST(COALESCE(p_gioi_han, 8), 50));
$$;

-- --------------------------------------------------------------------------
-- 9.6. Thuật toán Copy-on-Write Snapshot & Atomic JSONB Patch (Khóa dòng FOR UPDATE)
-- --------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION trovio.chup_anh_chuong_trinh(p_ma_chuong_trinh text)
RETURNS jsonb LANGUAGE sql STABLE SET search_path TO 'trovio', 'public' AS $$
  SELECT jsonb_build_object(
    'name', p.ten,
    'admissionCode', p.ma_xet_tuyen,
    'trainingType', p.he_dao_tao,
    'campus', p.co_so,
    'tuitionAvg', p.hoc_phi_trung_binh,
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
  WHERE key <> ALL(ARRAY['name','admissionCode','trainingType','campus','tuitionAvg','durationYears','quota','source','updatedAt','sourceUrl','sourceCheckedAt','sourceNote','adminVerifiedAt','schoolVerifiedAt','schoolVerifiedNote','hidden','competition','combos','cutoffs','altCutoffs','methods','verifiedFields'])
  LIMIT 1;
  IF khoa_la IS NOT NULL THEN RAISE EXCEPTION 'Trường cập nhật không hợp lệ: %', khoa_la; END IF;

  UPDATE trovio.chuong_trinh_dao_tao SET
    ten                     = CASE WHEN p_ban_sua ? 'name' THEN (p_ban_sua->>'name')::text ELSE ten END,
    ma_xet_tuyen            = CASE WHEN p_ban_sua ? 'admissionCode' THEN (p_ban_sua->>'admissionCode')::text ELSE ma_xet_tuyen END,
    he_dao_tao              = CASE WHEN p_ban_sua ? 'trainingType' THEN (p_ban_sua->>'trainingType')::text ELSE he_dao_tao END,
    co_so                   = CASE WHEN p_ban_sua ? 'campus' THEN (p_ban_sua->>'campus')::text ELSE co_so END,
    hoc_phi_trung_binh      = CASE WHEN p_ban_sua ? 'tuitionAvg' THEN (p_ban_sua->>'tuitionAvg')::numeric ELSE hoc_phi_trung_binh END,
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
-- PHẦN 10. CHÚ THÍCH TIẾNG VIỆT TOÀN DIỆN CHO 35 BẢNG
-- ==========================================================================
COMMENT ON TABLE trovio.khu_vuc IS 'Danh mục khu vực địa lý (Bắc, Trung, Nam).';
COMMENT ON TABLE trovio.phuong_thuc_xet_tuyen IS 'Danh mục 2 phương thức xét tuyển chuẩn hóa trên thang điểm 30 (THPT, Học bạ).';
COMMENT ON TABLE trovio.mon_hoc IS 'Danh mục môn học thi tốt nghiệp THPT & xét tuyển đại học.';
COMMENT ON TABLE trovio.to_hop_mon IS 'Danh mục tổ hợp xét tuyển 3 môn (A00, A01, B00, C00, D01...).';
COMMENT ON TABLE trovio.to_hop_mon_chi_tiet IS 'Chi tiết 3 môn học cấu thành từng tổ hợp xét tuyển.';
COMMENT ON TABLE trovio.nhom_nganh IS 'Nhóm ngành đào tạo bậc đại học.';
COMMENT ON TABLE trovio.truong_dai_hoc IS 'Danh mục trường đại học / học viện / cơ sở giáo dục tại Việt Nam.';
COMMENT ON TABLE trovio.co_so_dao_tao IS 'Danh sách cơ sở đào tạo / phân hiệu của từng trường đại học.';
COMMENT ON TABLE trovio.nganh_dao_tao IS 'Danh mục ngành đào tạo đại học kèm mã ngành 7 chữ số Bộ GD&ĐT.';
COMMENT ON TABLE trovio.ho_so_so_sanh_nganh IS 'Hồ sơ tinh gọn (9 cột) phục vụ so sánh cấp ngành học trên 4 nhóm tiêu chí trọng tâm.';
COMMENT ON TABLE trovio.thong_tin_nghe_nghiep_nganh IS 'Thông tin kiến thức đào tạo, định hướng và vị trí việc làm cấp ngành.';
COMMENT ON TABLE trovio.chuong_trinh_dao_tao IS 'Chương trình đào tạo cụ thể của một ngành tại một trường với học phí trung bình năm.';
COMMENT ON TABLE trovio.chuong_trinh_to_hop IS 'Bảng nối nhiều-nhiều chương trình đào tạo và tổ hợp môn xét tuyển.';
COMMENT ON TABLE trovio.chuong_trinh_phuong_thuc IS 'Chi tiết phương thức và điều kiện xét tuyển áp dụng cho từng chương trình.';
COMMENT ON TABLE trovio.diem_chuan IS 'Lịch sử điểm chuẩn theo chương trình × phương thức (thpt/hocba) × năm.';
COMMENT ON TABLE trovio.du_lieu_tuyen_sinh_theo_nam IS 'Chỉ tiêu và học phí trung bình theo từng năm tuyển sinh của chương trình.';
COMMENT ON TABLE trovio.xac_minh_truong_du_lieu IS 'Trạng thái ngày xác minh nguồn cho từng trường thông tin trọng yếu.';
COMMENT ON TABLE trovio.ban_goc_chuong_trinh IS 'Bản chụp Copy-on-Write JSONB bảo toàn dữ liệu gốc trước khi Admin chỉnh sửa.';
COMMENT ON TABLE trovio.so_thich IS 'Danh mục chủ đề sở thích & lĩnh vực phục vụ gợi ý ngành đa tiêu chí MCDA.';
COMMENT ON TABLE trovio.so_thich_nganh IS 'Liên kết nhiều-nhiều giữa chủ đề sở thích và ngành đào tạo.';
COMMENT ON TABLE trovio.mon_hoc_nganh IS 'Liên kết nhiều-nhiều giữa môn học thế mạnh và ngành đào tạo.';
COMMENT ON TABLE trovio.nghe_nghiep_onet IS 'Danh mục 923 nghề nghiệp chuẩn quốc tế O*NET 31.0 (Scale ID = OI thang 1..7 & IH).';
COMMENT ON TABLE trovio.lien_ket_nganh_nghe IS 'Ánh xạ xác minh nhiều-nhiều giữa ngành đào tạo Việt Nam và nghề O*NET-SOC.';
COMMENT ON TABLE trovio.nguoi_dung IS 'Tài khoản người dùng và quản trị viên trên hệ thống Trovio.';
COMMENT ON TABLE trovio.ket_qua_trac_nghiem IS 'Lịch sử bất biến kết quả trắc nghiệm Holland RIASEC (60 câu) & Big Five OCEAN (50 câu).';
COMMENT ON TABLE trovio.tai_lieu_ung_dung IS 'Kho tài liệu JSONB đồng bộ đa thiết bị (hồ sơ cá nhân, bản nháp, thông báo, nhật ký, chat...).';
COMMENT ON TABLE trovio.nguon_du_lieu_ai IS 'Tài liệu FAQ và ghi chú biên tập của quản trị viên cho Trợ lý AI.';
COMMENT ON TABLE trovio.ung_ho IS 'Giao dịch ủng hộ (donate) duy trì hệ thống Trovio.';
COMMENT ON TABLE trovio.ung_ho_het_han IS 'Lưu trữ đơn ủng hộ quá hạn để tự động đối soát khôi phục khi nhận chuyển khoản muộn.';
COMMENT ON TABLE trovio.su_kien_phan_tich IS 'Phễu thống kê hành vi ẩn danh theo ngày.';
COMMENT ON TABLE trovio.su_kien_su_dung IS 'Lượt xem, tìm kiếm và lưu quan tâm ẩn danh theo đối tượng.';
COMMENT ON TABLE trovio_chatbot.kho_tri_thuc IS 'Kho bách khoa tri thức tuyển sinh & hướng nghiệp của trợ lý Trovio.';
COMMENT ON TABLE trovio_chatbot.tu_dien_thuc_the IS 'Từ điển nhận diện mã trường, tên viết tắt, mã ngành 7 chữ số và tổ hợp môn.';
COMMENT ON TABLE trovio_chatbot.quy_tac_chuyen_mon IS 'Bộ quy tắc chuyên môn và phân tầng định tuyến trả lời Chatbot.';
COMMENT ON TABLE trovio_chatbot.bo_nho_dem_ai IS 'Bộ nhớ đệm câu trả lời AI tư vấn chuyên sâu có thời hạn.';
