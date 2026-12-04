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
