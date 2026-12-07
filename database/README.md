# Kiến Trúc Database PostgreSQL Tinh Gọn Chuẩn Doanh Nghiệp (Đúng 3 File SQL Duy Nhất)

Toàn bộ lược đồ, chỉ mục tốc độ cao, thuật toán cốt lõi và dữ liệu tuyển sinh của **Trovio** được đóng gói tự chứa (**100% self-contained**) trong **đúng 3 file SQL duy nhất** tại thư mục `database/`, không phát sinh file migration lẻ hay file JSON tạm.

## Cấu Trúc 3 File SQL Duy Nhất

| Thứ tự | Đường dẫn | Nội dung & Thuật toán Doanh nghiệp |
| :---: | :--- | :--- |
| **1/3** | `database/01_schema_logic_algorithms.sql` | **Lược đồ tinh gọn 35 bảng** (`31` bảng `trovio` + `4` bảng `trovio_chatbot`), **3 View**, hệ thống **ESR + Partial + Covering (`INCLUDE`) + GIN Trigram (`pg_trgm`) Indexes** đạt Index-Only Scan, cùng **6 nhóm thuật toán SQL chạy trực tiếp trong C-Engine của PostgreSQL**:<br>1. `trovio.chuan_hoa_tieng_viet` — Khử dấu tiếng Việt $O(N)$ một lượt (`IMMUTABLE PARALLEL SAFE`).<br>2. `trovio.tinh_hoc_phi_trung_binh_truong` / `tinh_hoc_phi_trung_binh_nganh` — Học phí trung bình kép (Gia quyền chỉ tiêu / Trung bình cộng).<br>3. `trovio.tinh_diem_uu_tien_thpt` & `trovio.phan_tang_co_hoi_trung_tuyen` — Khấu hao tuyến tính điểm ưu tiên $\ge 22,5$ theo quy chế Bộ GD&ĐT & Phân tầng cơ hội.<br>4. `trovio.tuong_quan_pearson_riasec` & `trovio.goi_y_nghe_onet_pearson` — Tương quan Pearson 6 chiều & Xếp hạng 923 nghề O*NET 31.0 an toàn hồ sơ phẳng.<br>5. `trovio.tim_kiem_chuong_trinh_nhanh` — Tìm kiếm đa tiêu chí Set-Based dùng `LATERAL` Index-Only Scan + Trigram.<br>6. `trovio_chatbot.truy_xuat_tri_thuc_hybrid` & `trovio.luu_ban_sua_chuong_trinh` — Truy xuất RAG lai ghép & Copy-on-Write JSONB Snapshot (`FOR UPDATE`). |
| **2/3** | `database/02_reference_schools_majors.sql` | **Dữ liệu danh mục nền PII-free** (17 bảng: khu vực, 2 phương thức `thpt`/`hocba`, môn học, tổ hợp, nhóm ngành, sở thích, 923 nghề chuẩn O*NET 31.0 đầy đủ mô tả tiếng Việt, 153 trường, cơ sở đào tạo, 362 ngành, hồ sơ so sánh ngành tinh gọn 9 cột, ánh xạ ngành–nghề xác minh, nguồn FAQ AI). |
| **3/3** | `database/03_programs_cutoffs_and_analytics.sql` | **Dữ liệu đào tạo, điểm chuẩn & Kho tri thức Chatbot RAG** (10 bảng: 3.427 chương trình đào tạo với `hoc_phi_trung_binh`, tổ hợp, phương thức, 5.052 điểm chuẩn nhiều năm, trạng thái xác minh, cùng toàn bộ `quy_tac_chuyen_mon`, `kho_tri_thuc`, `tu_dien_thuc_the` của `trovio_chatbot` và lệnh `ANALYZE` tối ưu Query Planner). |

## Lệnh Quản Trị CSDL

Chạy từ thư mục `triovo-main` (yêu cầu `DATABASE_URL` trong `.env.local`):

| Lệnh | Thao tác |
| :--- | :--- |
| `npm run db:dump -- --optimize-db` | Áp dụng toàn bộ thuật toán & chỉ mục từ File `01` + `ANALYZE` lên PostgreSQL và trích xuất dữ liệu mới nhất ra File `02` và `03`. |
| `npm run db:setup` | Nạp tuần tự trọn vẹn 3 file (`01` → `02` → `03`) lên database PostgreSQL mới và khởi tạo tài khoản Admin mặc định. |
| `npm run db:audit` | Kiểm tra tính toàn vẹn dữ liệu, mã trùng, khóa ngoại và hiệu lực chỉ mục. |
| `npm run db:smoke` | Kiểm tra tốc độ đọc RAM cache $O(1)$, truy vấn danh mục và xác nhận 0 bảng thừa. |
