-- ==========================================================================
-- FILE 3/3: CHƯƠNG TRÌNH ĐÀO TẠO, TỔ HỢP, PHƯƠNG THỨC & ĐIỂM CHUẨN
-- Xuất bản: 2026-12-05T14:25:10.669Z
-- ==========================================================================

BEGIN;
SET search_path TO trovio, public;
-- Bảng: trovio.moc_chuan_diem (3 dòng)
INSERT INTO trovio."moc_chuan_diem" ("ma", "nhan", "gia_tri", "don_vi", "nam", "ma_nguon") VALUES
  ('income-2025', 'Thu nhập bình quân tháng của lao động cả nước', '8.40', 'triệu đồng/tháng', 2025, 'nso-2025'),
  ('youth-unemployment-2025', 'Tỷ lệ thất nghiệp thanh niên 15–24 tuổi', '8.64', '%', 2025, 'nso-2025'),
  ('standard-70', 'Ngưỡng tối thiểu người tốt nghiệp có việc làm phù hợp / học tiếp trong 12 tháng (Chuẩn cơ sở GDĐH)', '70.00', '%', 2024, 'tt-01-2024')
ON CONFLICT DO NOTHING;

COMMIT;

ANALYZE;
-- Tổng số dòng File 3: 3
