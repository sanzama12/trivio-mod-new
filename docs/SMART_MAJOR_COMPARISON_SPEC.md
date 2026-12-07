# ĐẶC TẢ NGHIỆP VỤ — SMART MAJOR COMPARISON SYSTEM (4 NHÓM TIÊU CHÍ TRỌNG TÂM)

## 1. Kiến trúc tổng thể (MVC + Next.js App Router + PostgreSQL)

- **Domain Layer (`src/domain/major-comparison.ts`)**: Cấu hình 4 nhóm tiêu chí trọng tâm:
  1. `tuition_duration` — Học phí trung bình tham khảo / năm, thời gian đào tạo phổ biến và tổng học phí dự kiến toàn khoá.
  2. `admission_info` — Các tổ hợp xét tuyển phổ biến và yêu cầu đặc thù / lưu ý tuyển sinh.
  3. `pros_cons` — Ưu điểm nổi bật & hạn chế cần cân nhắc.
  4. `training_schools` — Danh sách các trường đào tạo ngành này theo khu vực (sắp xếp trung lập theo tên).
- **Database Layer (`database/01_schema_logic_algorithms.sql`, `database/repositories/postgres-major-comparison.ts`)**: Bảng tinh gọn `trovio.ho_so_so_sanh_nganh` (9 cột: `ma_nganh_id`, `ten_tieng_anh`, `luu_y_xet_tuyen_dac_thu`, `uu_diem`, `han_che`, `ten_nguon`, `duong_dan_nguon`, `trang_thai_xac_minh`, `ngay_cap_nhat`) kết hợp với `trovio.nganh_dao_tao`, `trovio.chuong_trinh_dao_tao`, `trovio.truong_dai_hoc`.
- **Comparison Engine (`src/services/major-comparison.engine.ts`)**: Tính học phí trung bình cấp ngành theo đúng công thức thuật toán chuẩn (`computeAverageTuition`), quy đổi sang VNĐ/năm và tổng hợp biểu đồ học phí trung bình + thời gian đào tạo.
- **AI Insight Service (`src/services/major-comparison-ai.service.ts`)**: Diễn giải khách quan dữ liệu từ Comparison Engine kèm kết quả Holland RIASEC (nếu có), có fallback xác định khi không kết nối AI.
