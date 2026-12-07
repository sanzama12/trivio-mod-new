# ĐẶC TẢ NGHIỆP VỤ — UNIVERSITY COMPARISON SYSTEM (7 TIÊU CHÍ CỐT LÕI)

## 1. Kiến trúc tổng thể (MVC + Next.js App Router + PostgreSQL)

- **Domain Layer (`src/domain/school-comparison.ts`)**: Định nghĩa kiểu báo cáo so sánh cấp trường tinh gọn (`ComparisonUniversityColumn`, `UniversityComparisonReport`), phân loại đơn vị (`Trường Đại học`, `Trường Cao đẳng`, `Học viện`, `Phân hiệu`, `Cơ sở đào tạo`, `Khoa / Viện trực thuộc`) và 8 trạng thái xác minh dữ liệu dùng chung.
- **Data Source**: Tổng hợp trực tiếp từ dữ liệu thực của `trovio.truong_dai_hoc`, `trovio.co_so_dao_tao`, `trovio.chuong_trinh_dao_tao` và `trovio.diem_chuan` (không duy trì bảng hồ sơ phụ dư thừa).
- **Comparison Engine (`src/services/school-comparison.engine.ts`)**: Thuần hàm xác định tại backend trên đúng **7 tiêu chí cốt lõi**:
  1. Khu vực địa lý & tỉnh/thành
  2. Loại hình đào tạo (Công lập / Tư thục / Quốc tế)
  3. Học phí trung bình / năm (theo công thức thuật toán chuẩn `computeAverageTuition`)
  4. Khoảng điểm chuẩn THPT năm gần nhất (thang 30)
  5. Ngành đào tạo tiêu biểu
  6. Phương thức xét tuyển
  7. Số lượng ngành / chương trình đào tạo.
- **API & Controller (`GET /api/schools/compare?ids=...`)**: Trả `{ items, report }`, hỗ trợ tối đa 3 trường đại học song song, khử trùng lặp, bảo toàn thứ tự chọn và đính kèm `Cache-Control`.
