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
