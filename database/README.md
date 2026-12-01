# Database PostgreSQL (Kiến trúc 3 File SQL Tổng Hợp)

Toàn bộ dữ liệu của TriOVO lưu trữ và vận hành trực tiếp trên **PostgreSQL** (`schema trovio`), không dùng file JSON làm kho dữ liệu hoặc bản demo tĩnh.

## 3 File SQL Tổng Hợp Chuẩn Tốc Độ Cao

| Thứ tự | Đường dẫn | Nội dung |
| :--- | :--- | :--- |
| 1 | `database/01_schema_logic_algorithms.sql` | Toàn bộ DDL (37+ bảng, Views, Triggers), các hàm thuật toán SQL (`normalize_vi`, `calc_priority_score_2023`, `classify_admission_fit`), bảng `expired_donations`, ràng buộc donate ≥ 5.000 VNĐ, và hệ thống Partial + Covering + GIN Trigram Indexes. |
| 2 | `database/02_reference_schools_majors.sql` | Dữ liệu danh mục nền (tham chiếu quy chế Bộ GD&ĐT, hướng nghiệp RIASEC, danh sách trường, cơ sở đào tạo, ngành học, nguồn dữ liệu — hoàn toàn không chứa thông tin cá nhân người dùng). |
| 3 | `database/03_programs_cutoffs_and_analytics.sql` | Toàn bộ dữ liệu đào tạo & tuyển sinh (hơn 3.400 chương trình, tổ hợp xét tuyển, phương thức, điểm chuẩn nhiều năm, học liệu, và lệnh `ANALYZE` tối ưu Query Planner). |

## Lệnh Quản Trị CSDL

Chạy từ thư mục `triovo-main` (yêu cầu `DATABASE_URL` trong `.env.local`):

| Lệnh | Thao tác |
| :--- | :--- |
| `npm run db:dump` | Trích xuất dữ liệu thực tế từ PostgreSQL thành 3 file SQL tổng hợp ở trên (`--optimize-db` để áp dụng ngay Index + `ANALYZE` lên DB đang kết nối). |
| `npm run db:setup` | Nạp tuần tự 3 file SQL (`01` → `02` → `03`) vào database PostgreSQL mới hoặc phục hồi toàn bộ catalog. |
| `npm run db:audit` | Kiểm tra tính toàn vẹn dữ liệu, mã trùng, khóa ngoại và index. |
| `npm run db:status` | Kiểm tra trạng thái các bản migration trong `schema trovio`. |
| `npm run db:migrate` | Áp dụng các migration trong `migrations/all.sql`. |
