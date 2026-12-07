---
name: triovo-database-algorithms
description: >-
  Cẩm nang chuyên sâu và chuẩn xác nhất về kiến trúc cơ sở dữ liệu PostgreSQL (Neon Serverless,
  35 bảng tiếng Việt: 31 bảng trovio + 4 bảng trovio_chatbot) và các thuật toán cốt lõi của dự án
  Trovio: học phí trung bình (gia quyền chỉ tiêu / trung bình cộng), đối chiếu điểm chuẩn THPT & Học bạ,
  trắc nghiệm Holland RIASEC 60 câu (tương quan Pearson O*NET 31.0), Big Five OCEAN 50 câu,
  gợi ý ngành đa tiêu chí, chỉ mục RAM O(1) CatalogIndex và kết nối Node.js pg connection pool tốc độ cao.
---

# Trovio Database Architecture & Core Algorithms

Tài liệu chuẩn mực kỹ thuật dành cho việc vận hành, tối ưu hóa truy vấn PostgreSQL và hiện thực các thuật toán cốt lõi trong nền tảng tuyển sinh & hướng nghiệp **Trovio**.

---

## 1. Kiến Trúc Cơ Sở Dữ Liệu (35 Bảng Tiếng Việt) & Connection Pool

Trovio sử dụng **PostgreSQL** trên Neon Serverless với **35 bảng tiếng Việt không dấu** (`31` bảng trong `schema trovio` + `4` bảng trong `schema trovio_chatbot`), quản lý qua 3 file SQL tổng hợp (`01_schema_logic_algorithms.sql`, `02_reference_schools_majors.sql`, `03_programs_cutoffs_and_analytics.sql`) và kiến trúc phân lớp nghiêm ngặt (`Controller → Service → Repository`).

### 1.1. Kỹ thuật Single-Query CTE JSON Aggregation (Chống N+1 Query)

Truy xuất chương trình công khai kèm tổ hợp, điểm chuẩn và phương thức trong một lượt truy vấn duy nhất từ view `trovio.v_chuong_trinh_cong_khai`:

```sql
WITH matched AS (
  SELECT p.ma AS id, p.duong_dan_tinh AS slug,
         p.ma_truong_id AS "schoolId", p.ma_nganh_id AS "majorId",
         p.ten AS name, p.ma_xet_tuyen AS "admissionCode",
         p.hoc_phi_trung_binh AS "tuitionAvg", p.chi_tieu AS quota
  FROM trovio.v_chuong_trinh_cong_khai p
  WHERE p.ma_truong_id = $1
)
SELECT
  COALESCE((SELECT json_agg(to_jsonb(m)) FROM matched m), '[]'::json) AS programs,
  COALESCE((
    SELECT json_agg(json_build_object('programId', c.ma_chuong_trinh, 'comboCode', c.ma_to_hop))
    FROM trovio.chuong_trinh_to_hop c
    WHERE c.ma_chuong_trinh IN (SELECT id FROM matched)
  ), '[]'::json) AS combos,
  COALESCE((
    SELECT json_agg(json_build_object('programId', dc.ma_chuong_trinh, 'method', dc.ma_phuong_thuc, 'year', dc.nam, 'score', dc.diem))
    FROM trovio.diem_chuan dc
    WHERE dc.ma_chuong_trinh IN (SELECT id FROM matched) AND NOT dc.la_uoc_tinh
  ), '[]'::json) AS cutoffs;
```

### 1.2. Chỉ mục bộ nhớ RAM $O(1)$ (`CatalogIndex`)

Danh mục trường, ngành và chương trình được giữ ấm trong bộ nhớ RAM và tự làm mới nền (Stale-While-Revalidate mỗi 2 phút), tự động xóa cache ngay sau khi giao dịch ghi commit (`afterCommit()`).

---

## 2. Thuật Toán Học Phí Trung Bình (`computeAverageTuition`)

Định nghĩa đồng nhất tại `src/lib/format.ts` và các hàm SQL `trovio.tinh_hoc_phi_trung_binh_truong`, `trovio.tinh_hoc_phi_trung_binh_nganh` (đơn vị: **triệu đồng/năm**):

1. Chỉ xét các chương trình công khai (`!hidden`) đã công bố học phí hợp lệ (`tuitionAvg > 0`; giá trị `0` hoặc `null` là *Chưa có dữ liệu học phí*).
2. Nếu **tất cả** chương trình hợp lệ đều công bố chỉ tiêu tuyển sinh (`quota > 0`), tính **trung bình gia quyền theo chỉ tiêu**:
   $$T_{\text{avg}} = \operatorname{round}_2 \left( \frac{\sum_i \text{tuitionAvg}_i \times \text{quota}_i}{\sum_i \text{quota}_i} \right)$$
3. Nếu có chương trình chưa công bố chỉ tiêu, tính **trung bình cộng số học chuẩn** trên tập chương trình hợp lệ:
   $$T_{\text{avg}} = \operatorname{round}_2 \left( \frac{1}{N} \sum_{i=1}^{N} \text{tuitionAvg}_i \right)$$

---

## 3. Đối Chiếu Điểm Chuẩn & Hướng Nghiệp Khoa Học

### 3.1. Phương thức xét tuyển & Phân tầng tham khảo (`src/services/scoring.service.ts`)
- Chỉ hỗ trợ 2 phương thức chuẩn thang điểm 30: **Điểm thi tốt nghiệp THPT (`thpt`)** và **Xét học bạ THPT (`hocba`)**.
- Độ chênh lệch tham khảo so với điểm chuẩn chính thức gần nhất ($\Delta = \text{Điểm tham khảo} - \text{Điểm chuẩn}$):
  - **An toàn (`an-toan`)**: $\Delta \ge +1.0$
  - **Vừa sức (`vua-suc`)**: $-0.5 \le \Delta < +1.0$
  - **Thử sức (`thu-suc`)**: $\Delta < -0.5$

### 3.2. Trắc nghiệm Holland RIASEC 60 câu & Tương quan Pearson O*NET 31.0
- Bộ 60 câu chuẩn **O*NET Interest Profiler Short Form** (10 câu/nhóm, thang điểm 0–40 mỗi nhóm).
- Phát hiện hồ sơ phẳng (`ALL_SAME_ANSWERS` hoặc phương sai 6 chiều bằng 0 → `INVALID_PROFILE`).
- Tính hệ số tương quan **Pearson $r$** giữa vector 6 chiều của học sinh và 923 nghề O*NET 31.0:
  - `BEST` ($r \ge 0.729$), `GOOD` ($r \ge 0.608$), `OKAY` ($r \ge 0.426$), ánh xạ sang ngành đại học Việt Nam qua bảng `trovio.lien_ket_nganh_nghe` (`trang_thai_xac_minh = 'verified'`).

### 3.3. Hồ sơ So sánh Ngành Tinh gọn (9 cột `trovio.ho_so_so_sanh_nganh`)
- Chỉ lưu 9 cột xác thực cấp ngành: `ma_nganh_id`, `ten_tieng_anh`, `luu_y_xet_tuyen_dac_thu`, `uu_diem`, `han_che`, `ten_nguon`, `duong_dan_nguon`, `trang_thai_xac_minh`, `ngay_cap_nhat`.
