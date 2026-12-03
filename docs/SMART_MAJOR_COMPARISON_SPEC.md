# ĐẶC TẢ NGHIỆP VỤ — SMART MAJOR COMPARISON SYSTEM (TRIOVO)

## 1. Kiến trúc tổng thể (Độc lập với So sánh trường, kế thừa nền tảng MVC + PostgreSQL)

- **Domain Layer (`src/domain/major-comparison.ts`)**: Cấu hình 11 nhóm tiêu chí (sắp theo thứ tự ưu tiên nhu cầu thực tế Mục 10), 26 tiêu chí có mã định danh, tái sử dụng chuẩn 8 trạng thái xác minh dữ liệu (`verified`, `unverified`, `estimated`, `projected`, `needs_update`, `unpublished`, `no_data`, `not_applicable`).
- **Database Layer (`database/06_major_comparison_profiles.sql`, `database/repositories/postgres-major-comparison.ts`)**: Bảng chuẩn hóa `trovio.major_comparison_profiles` liên kết khoá ngoại `major_id -> trovio.majors(id)` kết hợp với dữ liệu thực tế từ `trovio.majors`, `trovio.major_career_info`, `trovio.programs`, `trovio.schools`.
- **Comparison Engine (`src/services/major-comparison.engine.ts`)**: Bộ máy so sánh ngành học xác định tại backend, chuẩn hóa học phí (`VNĐ/năm`), thời gian đào tạo (`năm`), tổng học phí khoá học (khi đủ căn cứ) và mức lương khảo sát (`VNĐ/tháng`, kèm kiểm tra tương thích năm/khu vực khảo sát).
- **AI Insight Service (`src/services/major-comparison-ai.service.ts`)**: Chỉ diễn giải dữ liệu đã chuẩn hóa từ backend; không bịa số lương/nhu cầu/dự báo tương lai, không thiên vị ngành nào, không mở rộng sang so sánh trường; có chế độ dự phòng xác định (`deterministic-fallback`) khi AI lỗi.
- **API & Controller (`src/controllers/catalog.controller.ts`)**:
  - `GET /api/majors/compare?ids=id1,id2[,id3,id4]` -> `{ items, report: MajorComparisonReport }`
  - `POST /api/majors/compare/ai` -> `{ ok: true, insight: MajorComparisonAiInsight }` (rate-limit 12 lượt/phút/IP).

## 2. Quy tắc nghiệp vụ (Business Rules)

| Mã | Quy tắc nghiệp vụ |
| --- | --- |
| **MBR-01** | Chỉ so sánh ở cấp **ngành học** từ **2 đến 4 ngành**, chống trùng lặp, giữ nguyên thứ tự chọn, phân biệt chính xác bằng ID & mã ngành 7 chữ số. |
| **MBR-02** | Không so sánh trường đại học, không xếp hạng chất lượng trường, không so sánh chương trình đào tạo chi tiết giữa các trường, không dự đoán xác suất trúng tuyển cá nhân. |
| **MBR-03** | Học phí lấy từ các chương trình đào tạo thật trên hệ thống, quy đổi về **VNĐ/năm** và giữ nguyên khoảng thấp–cao; ghi rõ không phải mức cố định chung của toàn ngành. |
| **MBR-04** | Tổng học phí toàn khoá chỉ ước tính khi đủ cả khoảng học phí và thời gian đào tạo phổ biến, gắn nhãn `Dữ liệu ước tính` và công khai giả định. |
| **MBR-05** | Mức lương tham khảo chuẩn hóa về **VNĐ/tháng**, bắt buộc kèm khu vực & năm khảo sát; khác năm/khu vực -> `comparable: false` ("Không thể so sánh trực tiếp"). Nếu chưa có khảo sát xác minh -> hiển thị `Chưa có dữ liệu`, tuyệt đối không bịa số lương. |
| **MBR-06** | **Trung lập bắt buộc:** Không mặc định học phí thấp hơn, lương cao hơn, thời gian học ngắn hơn hay nhu cầu tuyển dụng cao hơn là ngành tốt hơn; không chấm điểm độ khó chủ quan hay xếp hạng ngành. |
| **MBR-07** | Không dùng định kiến giới tính, ngoại hình hoặc hoàn cảnh cá nhân trong nhóm Tố chất phù hợp; không đánh đồng ngành học với một công việc duy nhất. |
| **MBR-08** | Nhóm Các trường đào tạo chỉ giới thiệu trung lập (logo, tên trường, khu vực, liên kết chi tiết & cổng tuyển sinh) — không sắp xếp theo điểm chuẩn hay xếp hạng trường. |
| **MBR-09** | Không bao giờ quy dữ liệu thiếu thành `0` hay đánh giá tiêu cực ngành bị thiếu dữ liệu. |
| **MBR-10** | Bảng so sánh cơ bản và biểu đồ định lượng (học phí, thời gian đào tạo, lương khi tương đương — không biểu đồ radar giả định) hoạt động hoàn toàn độc lập với AI Insight. |
