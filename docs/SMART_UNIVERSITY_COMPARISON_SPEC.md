# ĐẶC TẢ NGHIỆP VỤ — SMART UNIVERSITY COMPARISON SYSTEM (TRIOVO)

## 1. Kiến trúc tổng thể (Kế thừa MVC + Next.js App Router + PostgreSQL)

- **Domain Layer (`src/domain/school-comparison.ts`)**: Cấu hình 10 nhóm tiêu chí, 32+ tiêu chí có mã định danh, 8 trạng thái dữ liệu kiểm chứng (`verified`, `unverified`, `estimated`, `projected`, `needs_update`, `unpublished`, `no_data`, `not_applicable`) và phân loại đơn vị (`Trường Đại học`, `Học viện`, `Phân hiệu`, `Cơ sở đào tạo`, `Khoa / Viện trực thuộc`).
- **Database Layer (`database/05_school_comparison_profiles.sql`, `database/repositories/postgres-school-comparison.ts`)**: Bảng chuẩn hóa `trovio.school_comparison_profiles` liên kết khoá ngoại `school_id -> trovio.schools(id)`, lưu nguồn tham chiếu, năm dữ liệu, trạng thái xác minh — không tự bịa số liệu khi trường chưa công bố.
- **Comparison Engine (`src/services/school-comparison.engine.ts`)**: Bộ máy so sánh độc lập ở backend, thuần hàm xác định (deterministic), tách hoàn toàn khỏi AI và giao diện.
- **AI Insight Service (`src/services/school-comparison-ai.service.ts`)**: Chỉ nhận báo cáo đã qua xử lý từ Comparison Engine, không tự chế số liệu, không xếp hạng "trường tốt nhất mọi mặt", không mở rộng sang ngành học; có fallback xác định khi AI gián đoạn.
- **API & Controller (`src/controllers/catalog.controller.ts`, `/api/schools/compare`, `/api/schools/compare/ai`)**: Hỗ trợ rate-limiting, kiểm tra đầu vào, hủy request chống race condition, CDN cache có thời hạn.
- **Frontend UI (`/truong`, `/so-sanh?tab=truong`)**: Khay chọn trường tách biệt `schoolCompare` (không trộn chung với so sánh chương trình), tìm kiếm thông minh không dấu theo tên/mã/tên viết tắt/tỉnh thành, 4 ô chọn hỗ trợ thêm/xóa/thay thế/đổi thứ tự, lọc 10 nhóm tiêu chí, chỉ hiện khác biệt, ẩn/hiện tiêu chí, lưu & chia sẻ kết quả không cần đăng nhập.

## 2. Quy tắc nghiệp vụ (Business Rules)

| Mã | Quy tắc nghiệp vụ |
| --- | --- |
| **BR-01** | So sánh cấp trường đại học từ **2 đến 4 trường**, không trùng ID, phân biệt rõ Trường đại học / Học viện / Phân hiệu / Cơ sở đào tạo. |
| **BR-02** | Không so sánh ngành học, không so sánh chương trình đào tạo theo ngành, không dự đoán xác suất trúng tuyển, không yêu cầu nhập điểm thi/học bạ trong chức năng So sánh trường. |
| **BR-03** | Chuẩn hóa tiền tệ về **VNĐ/năm** (học phí) và **VNĐ/tháng** (sinh hoạt/trọ/đi lại/KTX). Giữ nguyên khoảng giá công bố — tuyệt đối không lấy trung bình khoảng học phí làm học phí thực tế. |
| **BR-04** | **Lợi thế học phí chồng lấn:** Trường A chỉ được gán lợi thế tài chính so với Trường B khi `A.max < B.min`. Nếu 2 khoảng chồng lấn -> gắn trạng thái `overlapping` ("Khoảng chồng lấn — không khẳng định rẻ hơn"). |
| **BR-05** | **Tính tương thích điểm chuẩn:** Chỉ đối chiếu khoảng điểm chuẩn THPT toàn trường khi **cùng năm + cùng phương thức + cùng thang 30**. Khác năm -> `comparable: false` ("Không thể so sánh trực tiếp"). Tuyệt đối không coi điểm chuẩn cao hơn là chất lượng tốt hơn hay thấp hơn là dễ đỗ hơn. |
| **BR-06** | **Tiêu chí trung lập bắt buộc:** Năm thành lập, quy mô sinh viên, loại hình công lập/tư thục, số lượng phương thức xét tuyển và khoảng điểm chuẩn toàn trường luôn là `neutral`. |
| **BR-07** | **Xử lý dữ liệu thiếu:** Không bao giờ quy dữ liệu thiếu thành `0` (`0 VNĐ`, `0 sinh viên`, `0%`) và không đánh giá trường thiếu dữ liệu là kém hơn. |
| **BR-08** | **Tách bạch chi phí ước tính:** Chi phí sinh hoạt, thuê trọ, đi lại và tổng chi phí dự kiến/năm luôn gắn nhãn `Dữ liệu ước tính`, công khai giả định (10 tháng học/năm, không tính trùng tiền thuê trọ vào sinh hoạt cơ bản hoặc KTX). |
| **BR-09** | **Tính tương thích việc làm & xếp hạng:** Chỉ gán lợi thế tỷ lệ việc làm hoặc thứ hạng khi cùng năm khảo sát/xếp hạng và cùng hệ thống/phạm vi khảo sát. |
| **BR-10** | **Tách biệt AI & Graceful Degradation:** AI Insight hoạt động qua endpoint riêng `POST /api/schools/compare/ai`. Bảng so sánh và biểu đồ vẫn chạy bình thường 100% khi AI lỗi hoặc bị ngắt kết nối. |

## 3. API Contract

- `GET /api/schools/compare?ids=id1,id2[,id3,id4]`
  - Trả về: `{ items: SchoolCompareItem[], report: UniversityComparisonReport }`
  - Hỗ trợ bảo toàn thứ tự trường, loại bỏ ID trùng, báo `missingIds` nếu có ID không còn tồn tại.
- `POST /api/schools/compare/ai`
  - Body: `{ ids: string[] }` (tối thiểu 2, tối đa 4 ID)
  - Rate limit: 12 lượt/phút/IP.
  - Trả về: `{ ok: true, insight: SchoolComparisonAiInsight }`.
