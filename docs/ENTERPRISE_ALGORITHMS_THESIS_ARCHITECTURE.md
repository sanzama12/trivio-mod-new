# Phân Tích Hiện Trạng & Kiến Trúc Thuật Toán Doanh Nghiệp Cho Bảo Vệ Đồ Án Tốt Nghiệp — Dự Án TriOVO

> **Mục tiêu tài liệu:** Đánh giá thẳng thắn mức độ hàm lượng thuật toán trong mã nguồn TriOVO hiện tại dưới góc nhìn **Hội đồng Bảo vệ Đồ án Tốt nghiệp CNTT/KHMT/KTPM** và **Kiến trúc sư Hệ thống Doanh nghiệp (Enterprise Systems Architect)**; chỉ rõ các lỗ hổng khiến hệ thống dễ bị đánh giá là *"thiên về CRUD (thêm–sửa–xóa)"*; và đề xuất **5 cụm thuật toán cốt lõi có công thức toán học chặt chẽ, đánh giá thực nghiệm định lượng và lộ trình tích hợp trực tiếp** vào hạ tầng 35 bảng PostgreSQL hiện có.

---

## Mục lục

1. [Kiểm toán thực tế mã nguồn hiện tại: Đâu là CRUD, đâu là Thuật toán?](#1-kiểm-toán-thực-tế-mã-nguồn-hiện-tại-đâu-là-crud-đâu-là-thuật-toán)
2. [5 Lỗ hổng chí mạng khiến Hội đồng đánh giá "chưa đủ tầm Đồ án Tốt nghiệp / Doanh nghiệp"](#2-5-lỗ-hổng-chí-mạng-khiến-hội-đồng-đánh-giá-chưa-đủ-tầm-đồ-án-tốt-nghiệp--doanh-nghiệp)
3. [Kiến trúc Nâng cấp Tổng thể (Enterprise Algorithmic Layer)](#3-kiến-trúc-nâng-cấp-tổng-thể-enterprise-algorithmic-layer)
4. [Đề xuất 5 Cụm Thuật Toán Đinh Cho Doanh Nghiệp & Bảo Vệ Đồ Án](#4-đề-xuất-5-cụm-thuật-toán-đinh-cho-doanh-nghiệp--bảo-vệ-đồ-án)
   - [4.1. Thuật toán 1 (Flagship): Tối ưu Danh mục & Thứ tự Nguyện vọng (Stochastic Portfolio Optimizer)](#41-thuật-toán-1-flagship-tối-ưu-danh-mục--thứ-tự-nguyện-vọng-stochastic-portfolio-optimizer)
   - [4.2. Thuật toán 2: Dự báo Điểm chuẩn & Xác suất Trúng tuyển Có Kiểm định (Hierarchical Empirical Bayes)](#42-thuật-toán-2-dự-báo-điểm-chuẩn--xác-suất-trúng-tuyển-có-kiểm-định-hierarchical-empirical-bayes)
   - [4.3. Thuật toán 3: Truy xuất & Gợi ý Lai ghép (Okapi BM25 + Vector HNSW + RRF + MMR + XAI)](#43-thuật-toán-3-truy-xuất--gợi-ý-lai-ghép-okapi-bm25--vector-hnsw--rrf--mmr--xai)
   - [4.4. Thuật toán 4: Ra quyết định Đa tiêu chí TOPSIS + Trọng số Entropy + Biên Pareto](#44-thuật-toán-4-ra-quyết-định-đa-tiêu-chí-topsis--trọng-số-entropy--biên-pareto)
   - [4.5. Thuật toán 5: Đối soát Thực thể Mờ (Fuzzy Entity Resolution) & Phát hiện Ngoại lai (Robust MAD) trong ETL](#45-thuật-toán-5-đối-soát-thực-thể-mờ-fuzzy-entity-resolution--phát-hiện-ngoại-lai-robust-mad-trong-etl)
5. [Khung Thực Nghiệm & Đánh Giá Định Lượng (Bắt buộc cho Chương Thực nghiệm Luận văn)](#5-khung-thực-nghiệm--đánh-giá-định-lượng-bắt-buộc-cho-chương-thực-nghiệm-luận-văn)
6. [Lộ Trình Triển Khai Ưu Tiên (Tối ưu công sức để kịp Bảo vệ)](#6-lộ-trình-triển-khai-ưu-tiên-tối-ưu-công-sức-để-kịp-bảo-vệ)
7. [Bộ Câu Hỏi Phản Biện Hóc Búa Của Hội Đồng & Kịch Bản Trả Lời Chuẩn](#7-bộ-câu-hỏi-phản-biện-hóc-búa-của-hội-đồng--kịch-bản-trả-lời-chuẩn)

---

## 1. Kiểm toán thực tế mã nguồn hiện tại: Đâu là CRUD, đâu là Thuật toán?

Qua rà soát trực tiếp toàn bộ thư mục `src/services/`, `src/lib/`, `src/app/` và `database/01_schema_logic_algorithms.sql`, quy mô dữ liệu thật của TriOVO hiện khá lớn (**650 trường đang hoạt động trên 34/34 tỉnh thành, 719 cơ sở đào tạo, 1.517 ngành, 11.279 chương trình đào tạo, 923 nghề O\*NET 31.0**). Tuy nhiên, tỷ trọng giữa **nghiệp vụ CRUD** và **thuật toán chuyên sâu** đang mất cân đối rõ rệt:

### 1.1. Phân loại toàn bộ các chức năng hiện có

| Phân nhóm | Tỷ trọng ước tính | Các module cụ thể trong mã nguồn | Đánh giá dưới góc nhìn Hội đồng Đồ án |
| :--- | :---: | :--- | :--- |
| **CRUD & Quản trị danh mục / Tra cứu tĩnh** | **~65%** | `/quan-tri/truong`, `/quan-tri/nganh`, `/quan-tri/chuong-trinh`, `/quan-tri/diem-hoc-phi`, `/quan-tri/nguoi-dung`, `/quan-tri/thong-bao`, `/quan-tri/ung-ho`, `/truong`, `/nganh`, `/chuong-trinh`, `/ho-so`, `/ung-ho` | **Điểm trừ lớn nếu để làm trọng tâm báo cáo:** Đây là các luồng `CREATE / READ / UPDATE / DELETE`, lọc `WHERE`, sắp xếp và phân trang chuẩn của mọi website thông thường. |
| **Rule-based / Heuristic đơn giản** | **~22%** | `scoring.service.ts` (trừ $\Delta$ điểm chuẩn bằng `if/else`), `trend.service.ts` (trừ điểm cuối trừ đầu), `major-recommendation.service.ts` (cộng điểm theo trọng số viết tay `+55/+50/+30`), `school-comparison.engine.ts` & `major-comparison.engine.ts` (tổng hợp bảng), `chat-smart-engine.ts` (regex + đếm từ `includes`) | **Dễ bị hội đồng chất vấn:** Có logic nghiệp vụ nhưng thiên về công thức quy ước, chọn hằng số thủ công (*magic numbers*), chưa có chứng minh toán học hay đánh giá định lượng. |
| **Thuật toán & Kỹ thuật Hệ thống thực thụ (Đã có nền tốt)** | **~13%** | Xem chi tiết Bảng 1.2 bên dưới | **Điểm sáng cần giữ và mở rộng**, nhưng hiện bị "chìm" sau giao diện CRUD và chưa giải bài toán tối ưu hóa / dự báo / học máy đặc trưng của bài toán tuyển sinh. |

### 1.2. Kiểm kê 7 cơ chế thuật toán & kỹ thuật đã triển khai thực tế trong mã nguồn

| # | Tên thuật toán / Kỹ thuật | Vị trí mã nguồn thật | Mô hình / Công thức đang chạy | Mức độ chuẩn học thuật & doanh nghiệp |
| :---: | :--- | :--- | :--- | :--- |
| 1 | **Tương quan Pearson 6 chiều RIASEC & Phân tầng Mini-IP 2025** | `src/services/onet-pearson.engine.ts`, `database/01_schema_logic_algorithms.sql` (`tuong_quan_pearson_riasec`, `goi_y_nghe_onet_pearson`) | Tính $r \in [-1, 1]$ trên vector 6 chiều $[R, I, A, S, E, C]$ giữa học sinh và 923 nghề O\*NET 31.0; phân ngưỡng $r \ge 0.729$ (`BEST`), $\ge 0.608$ (`GOOD`), $\ge 0.426$ (`OKAY`) theo báo cáo Phil Lewis & Jeremiah Morris (O\*NET 2025); xử lý hồ sơ phẳng ($\sigma_X = 0$) và rút gọn danh sách $> 200$ nghề. | **Tốt (8/10)** — Có cơ sở khoa học, trích dẫn nguồn chuẩn, có xử lý biên số học IEEE-754. |
| 2 | **Xếp hạng ánh xạ đồ thị 2 phía Nghề O\*NET ↔ Ngành Việt Nam** | `src/services/riasec-major-recommendation.engine.ts` | Kết hợp liên kết đã xác minh (`verified`), ưu tiên cạnh `direct` hơn `extended`, phá hòa đa tầng xác định theo $(tier, r, programCount, code)$. | **Khá (7/10)** — Minh bạch, xác định, tránh lạm dụng số lượng cạnh, nhưng chưa cá nhân hóa theo năng lực học lực & học phí. |
| 3 | **Chấm điểm tâm trắc IPIP-BFM-50 (Big Five OCEAN)** | `src/services/bigfive.service.ts`, `src/services/bigfive-assessment.service.ts` | Đảo điểm 24 câu nghịch ($6 - x$), chuyển đổi $N = 60 - ES$, chuẩn hóa Min-Max, phát hiện bài làm thiếu biến thiên (`validity`). | **Trung bình – Khá (6.5/10)** — Đúng chuẩn IPIP, nhưng hiện mới đứng độc lập (*read-only* bên cạnh Holland), **chưa tích hợp toán học vào thuật toán gợi ý hay tối ưu**. |
| 4 | **Suy giảm hành vi duyệt (Hyperbolic Saturation) & Phổ biến trường (Half-Life Decay + Anti-Spam)** | `src/services/behavior-recommendation.ts`, `src/lib/school-popularity.ts`, `database/repositories/postgres.ts` | Bão hòa hành vi $B(w) = \frac{M \cdot w}{w + 3}$; điểm phổ biến $S = \sum w(\text{loại})\cdot \min(\text{hits}, 5)\cdot 0.5^{\Delta t / 30} + 1.5\cdot |\text{users}|$. | **Khá (7/10)** — Đúng tư duy chống spam & chống bão hòa của hệ thống thực tế, nhưng chưa có cơ chế tự hiệu chỉnh siêu tham số (half-life, cap). |
| 5 | **Công thức Khấu hao Điểm Ưu tiên Bộ GD&ĐT ($\ge 22.5$)** | `src/services/chat-smart-engine.ts`, `database/01_schema_logic_algorithms.sql` (`tinh_diem_uu_tien_thpt`) | $P_{\text{áp dụng}} = \frac{30 - S}{7.5} \times P_0$ khi $S \ge 22.5$. | **Đúng quy chế (6/10)** — Đây là công thức pháp quy (Business Rule), không phải thuật toán khoa học máy tính phức tạp. |
| 6 | **Hybrid Chatbot Retrieval (`pg_trgm` + Từ điển Thực thể + MCDA Filter)** | `database/01_schema_logic_algorithms.sql` (`truy_xuat_tri_thuc_hybrid`), `src/services/chat-smart-engine.ts` | Khớp thực thể từ điển + PostgreSQL trigram `similarity()` + lọc cứng theo điểm/học phí/khu vực/tổ hợp. | **Trung bình (5.5/10)** — Ghi chú `BM25-lite` nhưng code chỉ đếm `doc.includes(token) * 5`, **không có IDF thật và không có Vector Semantic Search**. |
| 7 | **Kỹ thuật Hệ thống Doanh nghiệp (System Engineering)** | `database/01_schema_logic_algorithms.sql` (`chup_anh_chuong_trinh`, `luu_ban_sua_chuong_trinh`), `src/lib/catalog-index.ts`, `src/services/bank-history.service.ts` | Copy-on-Write JSONB snapshot + `FOR UPDATE` row-lock; RAM Inverted Index $O(1)$; Single-flight + 10s cooldown đối soát sao kê ngân hàng; Atomic `afterCommit` cache invalidation. | **Khá – Tốt về kỹ thuật backend (7.5/10)** — Nhưng thuộc nhóm **Kiến trúc/Hệ thống**, không thay thế được **Thuật toán lõi của miền nghiệp vụ**. |

---

## 2. 5 Lỗ hổng chí mạng khiến Hội đồng đánh giá "chưa đủ tầm Đồ án Tốt nghiệp / Doanh nghiệp"

Nếu mang bản TriOVO hiện tại lên bảo vệ Đồ án Tốt nghiệp mà không bổ sung tầng thuật toán chuyên sâu, Hội đồng phản biện rất dễ đặt 5 câu hỏi chí mạng sau:

1. **Quá nhiều "Magic Numbers" (trọng số chọn tay theo cảm tính) trong hệ gợi ý**
   - Trong `src/services/major-recommendation.service.ts` (dòng 139–213), điểm gợi ý được tính bằng cách cộng các hằng số cố định: khớp từ khóa `+50`, ngành đã chọn `+55`, nhóm ngành `+30`, sở thích `+40 + 10(k-1)`, môn thế mạnh `+22 + 4(k-1)`, tổ hợp `+35`, hành vi lưu `+15 + 5n`, lịch sử duyệt `24w/(w+3)`.
   - **Vấn đề:** Không có nền tảng thống kê/học máy, không chuẩn hóa phân phối các thành phần trước khi cộng, và **không có thí nghiệm chứng minh** bộ trọng số này tốt hơn sắp xếp ngẫu nhiên hay tìm kiếm thường bao nhiêu phần trăm.

2. **Thiếu hoàn toàn bài toán "Tối ưu hóa Nguyện vọng" — Bài toán đặc trưng và khó nhất của Tuyển sinh Việt Nam**
   - Hiện tại `scoring.service.ts` chỉ làm phép trừ `diff = userScore - cutoffScore` rồi `if (diff >= 1) "an-toan" else if (diff >= -0.5) "vua-suc" else "thu-suc"`.
   - **Vấn đề:** Ngưỡng cứng `+1.0 / -0.5` sai hoàn toàn về mặt thống kê! Một ngành điểm chuẩn 4 năm liên tiếp là `25.00, 25.05, 25.00, 25.02` ($\sigma \approx 0.02$) có độ an toàn khác hẳn một ngành dao động `22.5, 26.0, 23.8, 25.0` ($\sigma \approx 1.48$). Hơn nữa, hệ thống chưa giúp học sinh **chọn và sắp xếp danh sách $K$ nguyện vọng tối ưu** để vừa tối đa hóa cơ hội vào trường mơ ước, vừa khống chế rủi ro trượt toàn bộ dưới ngưỡng an toàn (VD: $< 1\%$).

3. **Trang Xu hướng (`/xu-huong-diem-chuan`) chỉ làm thống kê mô tả sơ đẳng, chưa có Dự báo & Kiểm chứng (Backtesting)**
   - Trong `src/services/trend.service.ts` dòng 29 thừa nhận thẳng: *"chỉ mô tả biến động đã xảy ra, không dự đoán"* (`totalChange = cuối - đầu`).
   - **Vấn đề:** Với 11.279 chương trình và lịch sử điểm chuẩn nhiều năm đã lưu sẵn trong `trovio.diem_chuan`, việc không có mô hình ước lượng xu hướng + dải bất định (Prediction Interval) + đánh giá sai số dự báo (MAE/RMSE) trên dữ liệu lịch sử là sự lãng phí tài nguyên dữ liệu rất lớn.

4. **So sánh trường / ngành (`/so-sanh`) mới dừng ở mức "kẻ bảng hiển thị", chưa có Thuật toán Hỗ trợ Ra quyết định (MCDM / Pareto)**
   - `school-comparison.engine.ts` và `major-comparison.engine.ts` chỉ trích xuất dữ liệu và đặt cạnh nhau theo cột.
   - **Vấn đề:** Khi học sinh so sánh 3 trường hoặc 4 chương trình cùng ngành giữa các trường có tiêu chí xung đột (trường A điểm thấp nhưng học phí cao, trường B học phí rẻ nhưng xa nhà và rủi ro đỗ cao), hệ thống chưa có thuật toán **TOPSIS / Entropy / Biên Pareto** để định lượng phương án tối ưu theo ưu tiên cá nhân và loại bỏ phương án bị trội (*dominated*).

5. **Thiếu hoàn toàn "Chương Thực nghiệm & Đo lường Định lượng" (Evaluation & Benchmarking)**
   - Hiện dự án có **192 unit tests** (`database/tests/*.test.ts`) kiểm tra tính đúng đắn chức năng (functional correctness) — rất tốt cho kỹ nghệ phần mềm, **nhưng chưa có bộ Benchmark đánh giá chất lượng thuật toán**:
     - Không có bảng so sánh **Baseline vs. Proposed** theo `MAE`, `RMSE`, `Brier Score`, `NDCG@10`, `Precision@K`, `Recall@10`, `MRR`, `Expected Admission Utility`.
     - Chưa có báo cáo đo hiệu năng tải cao (P50 / P95 / P99 latency, throughput req/s) giữa truy vấn thường và kiến trúc tối ưu.

---

## 3. Kiến trúc Nâng cấp Tổng thể (Enterprise Algorithmic Layer)

Điểm mạnh của TriOVO là đã có sẵn **kiến trúc 3 lớp (Controller → Service → Repository)** và **CSDL chuẩn hóa 35 bảng PostgreSQL**. Không cần viết lại hệ thống; ta chỉ cần bổ sung một **Tầng Thuật toán Chuyên sâu (Decision & Intelligence Engine Layer)** nằm ngay trên dữ liệu thật hiện có:

```mermaid
flowchart TB
    subgraph UI["Tầng Giao diện Học sinh & Quản trị (Classic + Cabin)"]
        U1["Tối ưu Nguyện vọng<br/>/toi-uu-nguyen-vong"]
        U2["Xu hướng & Dự báo<br/>/xu-huong-diem-chuan"]
        U3["So sánh TOPSIS & Pareto<br/>/so-sanh"]
        U4["Tìm kiếm & Chatbot Hybrid<br/>/tro-ly & /chuong-trinh"]
        U5["Nhập & Kiểm định Dữ liệu<br/>/quan-tri/nhap-du-lieu"]
    end

    subgraph ALG["Tầng Thuật Toán Doanh Nghiệp (Pure Engines + Benchmarkable)"]
        A2["Engine 2: Cutoff Forecast<br/>Empirical Bayes + Student-t CDF"]
        A1["Engine 1: Wish-List Optimizer<br/>Sequential Utility + DP / Beam Search"]
        A3["Engine 3: Hybrid Retrieval & XAI<br/>Okapi BM25 + pgvector + RRF + MMR"]
        A4["Engine 4: MCDM Decision Engine<br/>Shannon Entropy + TOPSIS + Pareto"]
        A5["Engine 5: Data Quality Engine<br/>Blocking + Jaro-Winkler + Robust MAD"]
    end

    subgraph DATA["Tầng Dữ Liệu Thật PostgreSQL (35 Bảng) + RAM O(1) Index"]
        D1[("trovio.diem_chuan<br/>chuong_trinh_dao_tao<br/>truong_dai_hoc")]
        D2[("trovio.nghe_nghiep_onet<br/>ket_qua_trac_nghiem<br/>su_kien_su_dung")]
        D3[("pgvector Embeddings<br/>& Benchmark Snapshots")]
    end

    subgraph EVAL["Tầng Thực Nghiệm & Báo Cáo Luận Văn (Offline Evaluation Suite)"]
        E1["Temporal Backtest<br/>MAE / RMSE / Brier / ECE"]
        E2["IR & Ranking Eval<br/>NDCG@10 / Recall@10 / MRR"]
        E3["Simulation & Latency<br/>Monte Carlo + P95/P99"]
    end

    U1 --> A1
    U2 --> A2
    U3 --> A4
    U4 --> A3
    U5 --> A5

    A2 -->|"Xác suất q_i(S), dải tin cậy"| A1
    A2 -->|"Chỉ số rủi ro trúng tuyển"| A4
    A3 -->|"Độ phù hợp cá nhân hóa u(p_i)"| A1

    A1 & A2 & A3 & A4 & A5 --> D1 & D2
    A3 --> D3

    A1 & A2 & A3 & A4 & A5 -.->|"Chạy thực nghiệm tự động"| E1 & E2 & E3
```

---

## 4. Đề xuất 5 Cụm Thuật Toán Đinh Cho Doanh Nghiệp & Bảo Vệ Đồ Án

### 4.1. Thuật toán 1 (Flagship): Tối ưu Danh mục & Thứ tự Nguyện vọng (Stochastic Portfolio Optimizer)

> **Đánh giá độ "ăn điểm" trước Hội đồng: 10/10** — Đây là bài toán độc nhất mang bản sắc tuyển sinh đại học Việt Nam, có nền tảng lý thuyết kinh tế – tối ưu hóa rõ ràng (liên hệ trực tiếp cơ chế lọc ảo **Gale–Shapley Deferred Acceptance** của Bộ GD&ĐT).

#### 1. Bài toán thực tế
Một thí sinh có điểm xét tuyển hiệu dụng $S$ (đã tính khấu hao ưu tiên từ mốc $22.5$), ngân sách học phí tối đa $B_{\max}$, khu vực ưu tiên, tổ hợp môn $C$, hồ sơ sở thích Holland/Big Five, và muốn đăng ký tối đa $K$ nguyện vọng (thường $K \in [5, 15]$) từ tập ứng viên $N$ chương trình đào tạo hợp lệ.
- Trong cơ chế xét tuyển của Bộ GD&ĐT, hệ thống xét tuần tự từ Nguyện vọng 1 đến Nguyện vọng $K$; thí sinh **chỉ trúng tuyển vào nguyện vọng cao nhất đủ điểm**, các nguyện vọng phía sau bị hủy.
- Nếu đặt toàn trường top cao $\to$ xác suất trượt toàn bộ rất lớn. Nếu đặt toàn trường quá thấp $\to$ lãng phí điểm số và bỏ lỡ cơ hội vào ngành/trường yêu thích.

#### 2. Mô hình hóa Toán học
Với mỗi chương trình ứng viên $i \in \{1, \dots, M\}$:
- $q_i \in (0, 1)$: **Xác suất trúng tuyển** của thí sinh vào chương trình $i$ (nhận từ Thuật toán 2).
- $u_i > 0$: **Độ hữu dụng cá nhân hóa (Personal Utility)** của chương trình $i$, kết hợp độ khớp sở thích RIASEC–O\*NET, mức ưu tiên trường/ngành, học phí so với ngân sách $B_{\max}$, và vùng miền.

Với một danh sách có thứ tự gồm $K$ nguyện vọng $\pi = (p_1, p_2, \dots, p_K)$, xác suất thí sinh trúng tuyển **đúng vào nguyện vọng thứ $k$** (tức trượt $k-1$ nguyện vọng đầu và đỗ nguyện vọng $k$) dưới giả định độc lập có điều kiện theo mô hình chuỗi (*Cascade Model*) là:

$$P(\text{Trúng } p_k) = \left(\prod_{j=1}^{k-1}(1 - q_{p_j})\right) q_{p_k}$$

**Hàm mục tiêu — Tối đa hóa Kỳ vọng Hữu dụng (Expected Admission Utility):**

$$\max_{\pi = (p_1, \dots, p_K)} \; E[U(\pi)] = \sum_{k=1}^{K} \left(\prod_{j=1}^{k-1}(1 - q_{p_j})\right) q_{p_k} \cdot u_{p_k} - \lambda_{\text{fail}} \cdot \prod_{k=1}^{K}(1 - q_{p_k})$$

**Chịu các ràng buộc nghiệp vụ thực tế:**
1. **Ràng buộc an toàn rủi ro (Chance Constraint):** Xác suất trượt toàn bộ phải nhỏ hơn ngưỡng cho phép $\epsilon$ (mặc định $\epsilon = 0.02$, tức đảm bảo $\ge 98\%$ cơ hội có chỗ học):
   $$R_{\text{fail}}(\pi) = \prod_{k=1}^{K}(1 - q_{p_k}) \le \epsilon$$
2. **Ràng buộc đa dạng danh mục (Diversification Constraint):** Số nguyện vọng cùng 1 trường $\le c_{\text{school}}$ (VD: $\le 3$) để tránh rủi ro đồng biến (*correlated cutoff shock* khi một trường bất ngờ tăng điểm toàn diện).
3. **Ràng buộc cứng (Hard Filters):** Khớp tổ hợp môn, học phí $\le B_{\max}$, đúng vùng miền (nếu thí sinh khóa vùng).

#### 3. Định lý Sắp xếp Tối ưu & Thuật toán Quy hoạch Động (Dynamic Programming)
- **Định lý (Strategy-Proof Ordering — Chứng minh bằng phép hoán đổi *Exchange Argument*):**
  Cho bất kỳ tập $K$ nguyện vọng cố định $A = \{p_1, \dots, p_K\}$. Nếu tồn tại vị trí kề nhau $(k, k+1)$ sao cho $u_{p_k} < u_{p_{k+1}}$, khi hoán đổi $p_k \leftrightarrow p_{k+1}$ độ chênh lệch hàm mục tiêu là:
  $$\Delta E[U] = \left(\prod_{j=1}^{k-1}(1 - q_{p_j})\right) q_{p_k} q_{p_{k+1}} \left(u_{p_{k+1}} - u_{p_k}\right) > 0$$
  **Kết luận cực mạnh để bảo vệ trước hội đồng:** *Bất kể xác suất $q_i$ lớn hay nhỏ, tập nguyện vọng đã chọn LUÔN phải sắp xếp giảm dần theo Utility $u_{p_1} \ge u_{p_2} \ge \dots \ge u_{p_K}$!* Điều này giải thích bằng toán học tại sao chiến lược "đưa trường thích nhất lên NV1 và trường an toàn xuống NV cuối" là tối ưu tuyệt đối.

- **Thuật toán Chọn Tập Tối ưu (Exact Dynamic Programming — Quy hoạch Động trên mảng đã sắp giảm dần theo $u_i$):**
  1. Lọc tập ứng viên hợp lệ và giữ Top $M$ chương trình tiềm năng theo biên không bị trội ($M \le 120$).
  2. Sắp xếp $M$ ứng viên giảm dần theo $u_1 \ge u_2 \ge \dots \ge u_M$. Nhờ Định lý trên, mọi tập con được chọn theo chỉ số tăng dần $i_1 < i_2 < \dots < i_K$ đều **tự động có thứ tự tối ưu**.
  3. Gọi $dp[i][k]$ là **kỳ vọng hữu dụng tối ưu tính từ đuôi** khi đã xét từ vị trí $i$ đến $M$ và còn được chọn đúng $k$ nguyện vọng. Quan hệ truy hồi ngược (*Backward DP*):
     - Khởi tạo biên (không chọn thêm, chịu phạt trượt): $dp[M+1][0] = -\lambda_{\text{fail}}$.
     - Nếu **không chọn** ứng viên $i$: giá trị giữ nguyên $dp[i+1][k]$.
     - Nếu **chọn** ứng viên $i$ làm phần tử đứng trước phần đuôi tối ưu $dp[i+1][k-1]$:
       $$V_{\text{pick}}(i, k) = q_i \cdot u_i + (1 - q_i) \cdot dp[i+1][k-1]$$
     - Cập nhật:
       $$dp[i][k] = \max\Big( dp[i+1][k], \; q_i \cdot u_i + (1 - q_i) \cdot dp[i+1][k-1] \Big)$$
  4. **Xử lý ràng buộc rủi ro đồng biến (Correlated Shock — Mô phỏng Monte Carlo):** Do điểm chuẩn toàn quốc có yếu tố chung (độ khó đề thi THPT năm đó $\delta_{\text{exam}} \sim \mathcal{N}(0, \sigma_{\text{exam}}^2)$), ta chạy nhanh $T = 1.000$ kịch bản Monte Carlo (mất $< 5\text{ms}$ trong Node.js) để kiểm chứng xác suất đỗ thực tế trong kịch bản đề dễ (điểm chuẩn đồng loạt tăng $+0.75 \div +1.25$) và đề khó.

- **Độ phức tạp tính toán:**
  - Sắp xếp ứng viên: $O(M \log M)$.
  - Bảng Quy hoạch động: Thời gian $O(M \cdot K)$, Bộ nhớ $O(M \cdot K)$ (với $M = 120, K = 10 \implies$ chỉ $1.200$ phép tính, thực thi **$< 2\text{ms}$**!).
  - Nếu thêm ràng buộc giới hạn số nguyện vọng cùng trường $c_{\text{school}}$: mở rộng sang **Beam Search có biên trên (Branch-and-Bound)** với độ rộng beam $W = 64$, độ phức tạp $O(M \cdot K \cdot W)$ vẫn chạy **$< 15\text{ms}$**.

#### 4. Sản phẩm UI hiển thị cho Hội đồng (Demo trực tiếp)
- Tạo trang mới `/toi-uu-nguyen-vong`: Học sinh nhập điểm thi (hoặc điểm dự kiến) + khu vực/đối tượng + ngân sách + chọn mục tiêu → Hệ thống sinh ngay **Danh sách Nguyện vọng 1 → K tối ưu**, hiển thị:
  - Biểu đồ xác suất trúng tuyển tích lũy qua từng NV ($1 \to K$).
  - Chỉ số **Xác suất chắc chắn đỗ ít nhất 1 trường** (VD: `99.1%`), **Kỳ vọng Hữu dụng**, và **Biểu đồ kiểm định Stress-Test** (kịch bản đề dễ $+1.0$ điểm / đề chuẩn / đề khó $-1.0$ điểm).
  - Nút **So sánh trực tiếp** giữa danh sách thí sinh tự xếp vs. danh sách thuật toán DP đề xuất (chứng minh $\Delta E[U]$ tăng rõ rệt!).

---

### 4.2. Thuật toán 2: Dự báo Điểm chuẩn & Xác suất Trúng tuyển Có Kiểm định (Hierarchical Empirical Bayes)

> **Đánh giá độ "ăn điểm" trước Hội đồng: 9.5/10** — Nâng cấp trực tiếp `/xu-huong-diem-chuan` và thay thế hoàn toàn phép `if/else` sơ khai ở `scoring.service.ts`.

#### 1. Bài toán thực tế & Thách thức dữ liệu Việt Nam
- Dữ liệu điểm chuẩn trong `trovio.diem_chuan` có đặc thù **chuỗi thời gian siêu ngắn (Short Panel Time-Series)**: mỗi chương trình thường chỉ có $n_i \in \{1, 2, 3, 4, 5\}$ năm điểm chuẩn lịch sử.
- Nếu chạy hồi quy tuyến tính OLS đơn lẻ hoặc ARIMA/LSTM cho từng chương trình chỉ có 2–3 điểm dữ liệu $\to$ **Overfitting nghiêm trọng** (ví dụ: năm 2023 là 22.0, năm 2024 là 25.0 $\implies$ OLS ngoại suy 2025 thành 28.0, 2026 thành 31.0 — vô lý!).

#### 2. Mô hình Toán học: Hồi quy Co cụm Phân cấp (Hierarchical Empirical Bayes Shrinkage)
Xây dựng hệ phân cấp 3 tầng theo đúng quan hệ khóa ngoại trong PostgreSQL (`chuong_trinh_dao_tao → nganh_dao_tao → nhom_nganh`):

1. **Ước lượng xu hướng biến động cấp Nhóm ngành ($\bar{\beta}_g$) và cấp Toàn quốc ($\bar{\beta}_0$):**
   Từ tất cả các chương trình có $\ge 2$ năm điểm chuẩn thuộc nhóm ngành $g$, tính tốc độ biến thiên trung bình có trọng số thời gian (năm gần hơn có trọng số $w_t = \gamma^{T - t}$, với $\gamma = 0.7$).

2. **Ước lượng điểm dự báo co cụm (Shrinkage Point Forecast) cho chương trình $i$:**
   Gọi $y_{i, T}$ là điểm chuẩn năm gần nhất, $\hat{\beta}_i$ là độ dốc lịch sử riêng của chương trình $i$ (nếu $n_i \ge 2$). Áp dụng co cụm Empirical Bayes kéo độ dốc nhiễu của chuỗi ngắn về xu hướng nhóm ngành $\bar{\beta}_g$:
   $$\tilde{\beta}_i = \frac{n_i - 1}{(n_i - 1) + \kappa} \hat{\beta}_i + \frac{\kappa}{(n_i - 1) + \kappa} \bar{\beta}_g$$
   (với hệ số điều chuẩn $\kappa > 0$ được chọn bằng **Cross-Validation theo thời gian**, ví dụ $\kappa \in [2, 5]$).
   Điểm dự báo cho năm kế tiếp $T+1$ (kẹp trong miền hợp lệ $[14, 30]$):
   $$\hat{\mu}_{i, T+1} = \text{clip}_{[14, 30]}\!\left( y_{i, T} + \text{clip}_{[-1.5, +1.5]}(\tilde{\beta}_i) \right)$$

3. **Ước lượng Độ bất định (Pooled Variance Shrinkage):**
   Không dùng phương sai mẫu $s_i^2$ đơn lẻ (dễ bằng $0$ hoặc quá lớn khi $n_i \le 3$), mà trộn với phương sai hậu nghiệm cấp nhóm ngành $s_g^2$ và phương sai sàn hệ thống $\sigma_{\text{floor}}^2$:
   $$\hat{\sigma}_{i, T+1}^2 = \frac{(n_i - 1) s_i^2 + \nu_0 s_g^2}{(n_i - 1) + \nu_0} + \sigma_{\text{floor}}^2$$

4. **Tính Xác suất Trúng tuyển Chuẩn hóa (Calibrated Admission Probability):**
   Sử dụng hàm phân phối tích lũy **Student-$t$** với bậc tự do $\nu = \nu_0 + n_i - 1$ (đuôi dày hơn phân phối Chuẩn để phản ánh rủi ro biến động đề thi đột ngột):
   $$q_i(S) = P(\text{Đỗ}_i \mid S) = F_{t, \nu}\!\left( \frac{S - \hat{\mu}_{i, T+1}}{\hat{\sigma}_{i, T+1}} \right)$$
   - Thay vì nhãn cứng `Δ >= +1.0`, ta có **xác suất liên tục $q_i \in (0\%, 100\%)$** + **khoảng tin cậy 80%**: $[\hat{\mu} - t_{0.90,\nu}\hat{\sigma}, \; \hat{\mu} + t_{0.90,\nu}\hat{\sigma}]$.
   - Quy đổi phân tầng minh bạch theo xác suất:
     - **An toàn:** $q_i \ge 0.80$
     - **Vừa sức:** $0.45 \le q_i < 0.80$
     - **Thử sức:** $0.15 \le q_i < 0.45$
     - **Rủi ro rất cao:** $q_i < 0.15$

#### 3. Kiểm chứng Thực nghiệm ngay trên CSDL thật của TriOVO (Leave-Latest-Year-Out Backtest)
- Lấy toàn bộ chương trình trong `trovio.diem_chuan` có dữ liệu tới năm $T$ và tối thiểu 1 năm trước $T$.
- Che dữ liệu năm $T$, chạy 3 mô hình so sánh để dự báo năm $T$:
  - **Baseline 1 (Naive Persistence):** $\hat{y}_T = y_{T-1}$ (cách hiện tại của TriOVO).
  - **Baseline 2 (Per-Program OLS):** Hồi quy tuyến tính riêng từng chương trình.
  - **Proposed (Hierarchical Empirical Bayes Shrinkage):** Mô hình đề xuất.
- Đo và xuất bảng báo cáo tự động: **MAE**, **RMSE**, **Coverage@80%** (tỷ lệ điểm chuẩn thật rơi vào khoảng tin cậy 80% có gần 80% không?), **Brier Score** $= \frac{1}{N}\sum (q_i - \mathbb{1}[S \ge y_{i,T}])^2$, và **Expected Calibration Error (ECE)**.

---

### 4.3. Thuật toán 3: Truy xuất & Gợi ý Lai ghép (Okapi BM25 + Vector HNSW + RRF + MMR + XAI)

> **Đánh giá độ "ăn điểm" trước Hội đồng: 9/10** — Biến tìm kiếm + Chatbot RAG + gợi ý ngành thành kiến trúc **Enterprise Information Retrieval & Recommender System** đúng chuẩn công nghiệp (giống Elastic/Pinecone/Spotify).

#### 1. Khắc phục điểm yếu của hệ thống hiện tại
- Thay `pDoc.includes(token) * 5` trong `chat-smart-engine.ts` và các hằng số cộng tay `+55/+50/+30` trong `major-recommendation.service.ts`.
- Tích hợp kết quả **Big Five OCEAN** hiện đang đứng riêng lẻ vào hồ sơ người dùng dưới dạng yếu tố điều chỉnh môi trường làm việc (*Work-Environment Modulator*), không làm sai lệch hệ số Pearson gốc của O\*NET.

#### 2. Kiến trúc Pipeline 4 Tầng (Retrieve → Fuse → Diversify → Explain)

1. **Tầng 1A — Truy xuất Từ vựng Okapi BM25 chuẩn (Sparse Retrieval):**
   Xây dựng chỉ mục đảo (Inverted Index) có thống kê độ dài tài liệu $dl(d)$, độ dài trung bình $\text{avgdl}$, và tần suất tài liệu nghịch đảo $\text{IDF}(t)$ trên toàn bộ $N = 11.279$ chương trình / $1.517$ ngành:
   $$\text{BM25}(Q, d) = \sum_{t \in Q} \text{IDF}(t) \cdot \frac{f(t, d) \cdot (k_1 + 1)}{f(t, d) + k_1 \cdot \left(1 - b + b \cdot \frac{|d|}{\text{avgdl}}\right)}$$
   $$\text{IDF}(t) = \ln\!\left(\frac{N - n(t) + 0.5}{n(t) + 0.5} + 1\right), \quad k_1 = 1.5, \; b = 0.75$$

2. **Tầng 1B — Truy xuất Ngữ nghĩa Vector (`pgvector` HNSW — Dense Retrieval):**
   Bật extension `vector` trên Neon PostgreSQL (Neon hỗ trợ sẵn `pgvector`), lưu vector embedding (384 hoặc 768 chiều) cho từng ngành, nghề O\*NET và chương trình đào tạo với chỉ mục **HNSW** (`vector_cosine_ops`) cho độ phức tạp tìm kiếm xấp xỉ $O(\log N)$:
   $$\text{Sim}_{\text{sem}}(q, d) = \frac{\vec{e}_q \cdot \vec{e}_d}{\|\vec{e}_q\| \, \|\vec{e}_d\|}$$
   Giúp trả lời chính xác câu truy vấn ý nghĩa tự nhiên như *"thích vẽ nhân vật game, không giỏi toán, muốn học phí nhẹ"* dù không chứa từ khóa "Thiết kế đồ họa" hay "Đa phương tiện".

3. **Tầng 2 — Hợp nhất Thứ hạng Reciprocal Rank Fusion (RRF):**
   Thay vì cộng điểm thô từ các thang đo khác nhau (dễ lệ thuộc magic numbers), hợp nhất kết quả từ các nguồn độc lập (BM25, Dense Vector, O\*NET Pearson, Độ phù hợp điểm chuẩn, Hành vi duyệt):
   $$\text{RRF}(d) = \sum_{r \in \mathcal{R}} \frac{w_r}{k + \text{rank}_r(d)}, \quad k = 60$$
   Ưu điểm toán học nổi tiếng của Cormack et al. (SIGIR 2009): **bất biến với phép biến đổi đơn điệu của thang điểm từng nguồn** và cực kỳ bền vững trước nhiễu ngoại lai.

4. **Tầng 3 — Đa dạng hóa Kết quả bằng Maximal Marginal Relevance (MMR):**
   Tránh tình trạng Top 8 gợi ý bị lặp cùng 1 ngành ở 8 hệ đào tạo na ná nhau của 1–2 trường:
   $$d^* = \arg\max_{d_i \in C \setminus S} \Big[ \lambda \cdot \text{Rel}(d_i) - (1 - \lambda) \max_{d_j \in S} \text{Sim}_{\text{cat}}(d_i, d_j) \Big]$$
   với $\lambda \in [0.65, 0.80]$ kiểm soát đánh đổi giữa **Độ liên quan (Relevance)** và **Độ đa dạng (Diversity)** theo trường/nhóm ngành.

5. **Tầng 4 — Giải thích Minh bạch (Explainable Recommendation — XAI Breakdown):**
   Trả về vector tỷ trọng đóng góp chuẩn hóa $\sum_{j} c_j(d) = 100\%$ cho từng nhân tố (Sở thích RIASEC, Ngữ nghĩa truy vấn, Xác suất trúng tuyển, Học phí, Lịch sử xem) để giao diện vẽ thanh stacked bar giải thích *"Tại sao hệ thống gợi ý ngành này cho bạn?"*.

---

### 4.4. Thuật toán 4: Ra quyết định Đa tiêu chí TOPSIS + Trọng số Entropy + Biên Pareto *(Đã triển khai trực tiếp trong mã nguồn)*

> **Trạng thái hiện thực:** ✅ **Đã triển khai và kiểm thử (`197/197` test đạt)** tại `src/services/comparison-mcdm.engine.ts`, `src/components/compare/mcdm-decision-panel.tsx` và `database/tests/comparison-mcdm.test.ts`, đồng bộ trên cả 3 tab `/so-sanh` (Chương trình cùng ngành giữa các trường · Trường đại học · Ngành đào tạo) và cả 2 giao diện Cabin & Classic, tích hợp luôn bộ ước lượng xác suất trúng tuyển Student-$t$ (Empirical Bayes) & kiểm định độ nhạy ±20%.
> **Đánh giá độ "ăn điểm" trước Hội đồng: 8.5/10** — Nâng cấp trực tiếp trang `/so-sanh` (so sánh Trường, so sánh Ngành, và so sánh cùng 1 Ngành giữa các Trường) thành **Hệ hỗ trợ Ra quyết định (Decision Support System — DSS)** thực thụ.

#### 1. Bài toán
Khi học sinh đưa $m$ phương án (VD: 3–5 trường cùng đào tạo ngành CNTT) lên bàn cân với $n$ tiêu chí định lượng mâu thuẫn nhau:
- Tiêu chí **càng cao càng tốt (Benefit)**: Xác suất trúng tuyển $q_i$, Độ khớp RIASEC $r_i$, Mức độ xác minh dữ liệu, Quy mô/số cơ sở.
- Tiêu chí **càng thấp càng tốt (Cost)**: Học phí trung bình/năm, Khoảng cách vùng miền, Độ biến động điểm chuẩn $\hat{\sigma}_i$.

#### 2. Công thức Toán học Kết hợp Khách quan (Entropy) & Chủ quan (Người dùng)

1. **Chuẩn hóa ma trận quyết định $X = [x_{ij}]_{m \times n}$ theo chuẩn vector Euclidean:**
   $$r_{ij} = \frac{x_{ij}}{\sqrt{\sum_{k=1}^{m} x_{kj}^2}}$$

2. **Tính trọng số khách quan theo Entropy Shannon** (tiêu chí nào các trường có giá trị giống hệt nhau thì entropy cao $\to$ trọng số phân biệt thấp; tiêu chí nào chênh lệch lớn giữa các trường $\to$ trọng số phân biệt cao):
   $$p_{ij} = \frac{x_{ij}}{\sum_{k=1}^{m} x_{kj}}, \quad e_j = -\frac{1}{\ln m} \sum_{i=1}^{m} p_{ij} \ln p_{ij}, \quad w_j^{\text{entropy}} = \frac{1 - e_j}{\sum_{t=1}^{n}(1 - e_t)}$$
   Kết hợp với thanh trượt ưu tiên chủ quan $w_j^{\text{user}}$ của học sinh:
   $$w_j = \frac{w_j^{\text{entropy}} \cdot w_j^{\text{user}}}{\sum_{t=1}^{n} w_t^{\text{entropy}} \cdot w_t^{\text{user}}}$$

3. **Thuật toán TOPSIS (Hwang & Yoon):**
   - Ma trận chuẩn hóa có trọng số: $v_{ij} = w_j \cdot r_{ij}$.
   - Nghiệm lý tưởng dương $A^+$ và nghiệm lý tưởng âm $A^-$:
     $$A^+ = \{v_1^+, \dots, v_n^+\}, \quad A^- = \{v_1^-, \dots, v_n^-\}$$
   - Khoảng cách Euclidean tới $A^+$ và $A^-$:
     $$D_i^+ = \sqrt{\sum_{j=1}^{n} (v_{ij} - v_j^+)^2}, \qquad D_i^- = \sqrt{\sum_{j=1}^{n} (v_{ij} - v_j^-)^2}$$
   - **Hệ số gần nghiệm lý tưởng (Closeness Coefficient):**
     $$C_i^* = \frac{D_i^-}{D_i^+ + D_i^-} \in [0, 1]$$

4. **Phân tích Biên Pareto (Pareto Dominance Detection):**
   Phương án $A$ **trội hơn (dominates)** phương án $B$ ($A \succ B$) nếu $A$ tốt hơn hoặc bằng $B$ ở mọi tiêu chí và tốt hơn hẳn ở ít nhất 1 tiêu chí.
   - Hệ thống tự động gắn huy hiệu **"Tối ưu Pareto"** cho các phương án không bị trội, và cảnh báo minh bạch cho phương án bị trội (VD: *"Phương án B có học phí cao hơn A 12 triệu/năm và xác suất đỗ thấp hơn A 14%"*).
   - **Phân tích độ nhạy (Sensitivity Analysis):** Cho phép học sinh kéo thanh trượt trọng số (Học phí vs. Cơ hội đỗ vs. Sở thích) và thấy điểm $C_i^*$ + thứ hạng cập nhật tức thời trong $< 1\text{ms}$.

---

### 4.5. Thuật toán 5: Đối soát Thực thể Mờ (Fuzzy Entity Resolution) & Phát hiện Ngoại lai (Robust MAD) trong ETL

> **Đánh giá độ "ăn điểm" trước Hội đồng: 8.5/10** — Thể hiện tư duy **Data Engineering & Data Governance tại Doanh nghiệp** cho khu vực quản trị `/quan-tri/nhap-du-lieu` (chứng minh khu vực Admin không chỉ là form CRUD nhập Excel!).

#### 1. Bài toán thực tế tại Doanh nghiệp Data Platform
TriOVO tổng hợp dữ liệu từ 650+ đề án tuyển sinh khác nhau. Khi quản trị viên nạp hàng nghìn dòng dữ liệu từ CSV/XLSX:
- Tên trường/ngành viết không đồng nhất (VD: *"ĐH KTQD"*, *"Đại học Kinh tế Quốc dân"*, *"KHA"*), dễ tạo bản ghi trùng lặp làm ô nhiễm CSDL.
- Lỗi nhập liệu / OCR dễ xảy ra: điểm chuẩn gõ nhầm `285` thay vì `28.5`, hoặc nhảy vọt vô lý từ `18.0` lên `27.5`, hoặc học phí `250` triệu/năm cho hệ đại trà công lập.

#### 2. Hai thuật toán cốt lõi tích hợp vào `import.service.ts`

1. **Đối soát Thực thể Mờ có Phân khối (Blocking + Composite Similarity Entity Resolution):**
   - **Bước Blocking** (tránh so sánh $O(N^2)$): nhóm ứng viên theo 2 khóa chặn: `codePrefix` (mã trường / 3 chữ số đầu mã ngành MOET) và `bigramSignature` (2 token không dấu dài nhất). Giảm số phép so sánh từ $O(N \cdot M)$ xuống $O(N \cdot B)$ với $B \ll M$.
   - **Bước Tính độ tương đồng lai (Composite Similarity):**
     $$\text{Sim}(a, b) = 0.45 \cdot \text{JaroWinkler}(a, b) + 0.35 \cdot \text{Cosine}_{\text{3-gram}}(a, b) + 0.20 \cdot \text{TokenJaccard}(a, b)$$
   - Phân 3 vùng quyết định chuẩn Fellegi–Sunter:
     - $\text{Sim} \ge 0.90$: **Tự động hợp nhất (Auto-Match)**.
     - $0.72 \le \text{Sim} < 0.90$: **Đưa vào hàng đợi Admin xác nhận (Clerical Review Queue)** kèm Top-3 ứng viên gần nhất và điểm tương đồng.
     - $\text{Sim} < 0.72$: **Thực thể mới (New Entity)**.

2. **Phát hiện Ngoại lai Bền vững theo Phân nhóm (Grouped Robust Z-Score dùng Median & MAD):**
   Thay vì dùng Mean & Standard Deviation (vốn bị chính giá trị lỗi kéo lệch), sử dụng **Trung vị (Median)** và **Độ lệch tuyệt đối trung vị (MAD — Median Absolute Deviation)** theo từng nhóm `(loại hình trường × nhóm ngành)`:
   $$\text{MAD}(X) = \text{median}\big(|x_k - \text{median}(X)|\big)$$
   $$Z_{\text{robust}}(x) = \frac{0.6745 \cdot (x - \text{median}(X))}{\text{MAD}(X)}$$
   - **Quy tắc cảnh báo ngoại lai 2 chiều:**
     - Ngoại lai cắt ngang (*Cross-sectional*): học phí hoặc điểm chuẩn có $|Z_{\text{robust}}| > 3.5$ trong cùng phân nhóm.
     - Ngoại lai chuỗi thời gian (*Temporal Shock*): biến động năm sau so với năm trước của cùng chương trình vượt $|y_t - y_{t-1}| > 3.5$ điểm (thang 30).
   - Mọi dòng nghi ngờ được gắn cờ **Cảnh báo ngoại lai** kèm lý do thống kê cụ thể trước khi bước `publish` cho phép ghi vào PostgreSQL.

---

## 5. Khung Thực Nghiệm & Đánh Giá Định Lượng (Bắt buộc cho Chương Thực nghiệm Luận văn)

Điểm khác biệt lớn nhất giữa một **đồ án mức Khá (7–7.5 điểm)** và một **đồ án Xuất sắc (9–10 điểm)** là **số liệu thực nghiệm so sánh Baseline vs. Thuật toán Đề xuất** chạy trên chính bộ dữ liệu thật của hệ thống. Dưới đây là kịch bản thực nghiệm tự động (viết thành script `database/scripts/run-thesis-benchmarks.ts` để tái lập 100% trước Hội đồng):

| Thí nghiệm | Tập dữ liệu chạy thực tế | Mô hình Đối chứng (Baseline) | Thuật toán Đề xuất (Proposed) | Chỉ số đo lường (Metrics) |
| :--- | :--- | :--- | :--- | :--- |
| **TN1: Dự báo Điểm chuẩn & Xác suất Đỗ** | Toàn bộ lịch sử trong `trovio.diem_chuan` (Leave-Latest-Year-Out) | 1. Naive ($y_{t-1}$)<br/>2. OLS riêng từng CTĐT | **Hierarchical Empirical Bayes + Student-$t$ CDF** | `MAE`, `RMSE`, `Coverage@80%`, `Brier Score`, `ECE` |
| **TN2: Tối ưu Danh mục Nguyện vọng** | Mô phỏng 1.000 hồ sơ thí sinh (dải điểm $18 \div 29$, nhiều tổ hợp & ngân sách) × 1.000 kịch bản biến động đề thi | 1. Chọn Greedy theo Utility cao nhất (toàn trường top)<br/>2. Chọn chia đều 3 tầng cứng (`+1.0 / -0.5`) | **Backward Dynamic Programming + Strategy-Proof Ordering + Stress-Test** | `Expected Utility E[U]`, `Tỷ lệ trượt toàn bộ (%)`, `Regret so với Oracle (%)`, `Thời gian chạy (ms)` |
| **TN3: Tìm kiếm & Gợi ý Lai ghép** | Bộ chuẩn hóa 80–100 truy vấn thực tế của học sinh + đánh giá chuyên gia (Gold Relevance 0/1/2) | 1. `LIKE / includes` hiện tại<br/>2. Chỉ `pg_trgm` | **Okapi BM25 + `pgvector` HNSW + RRF + MMR** | `Recall@10`, `NDCG@10`, `MRR`, `Intra-List Diversity (ILD)` |
| **TN4: Đối soát Thực thể & Ngoại lai ETL** | Bộ dữ liệu kiểm thử gồm 500 dòng thật + 100 dòng gây nhiễu có chủ đích (viết tắt, sai chính tả, điểm/học phí ngoại lai) | Đối chiếu chuỗi chính xác (`exact match`) + kiểm tra khoảng `[0, 30]` | **Blocking + Hybrid Jaro-Winkler/3-gram + Robust MAD Z-score** | `Precision`, `Recall`, `F1-Score`, `Tốc độ giảm số phép so sánh (%)` |
| **TN5: Hiệu năng Doanh nghiệp (Load Test)** | Kịch bản đồng thời 50 / 100 / 200 VU (`k6` hoặc Autocannon) trên API tìm kiếm, tối ưu NV, so sánh TOPSIS | Truy vấn trực tiếp không index/cache | **RAM $O(1)$ CatalogIndex + Single-Query CTE + Covering Index** | `Latency P50 / P95 / P99 (ms)`, `Throughput (req/s)`, `Error rate (%)` |

---

## 6. Lộ Trình Triển Khai Ưu Tiên (Tối ưu công sức để kịp Bảo vệ)

Không nhất thiết phải làm cả 5 thuật toán cùng lúc nếu thời gian bảo vệ gấp. Khuyến nghị phân pha theo **ROI (Giá trị học thuật & trình diễn / Công sức lập trình)**:

### Giai đoạn 1 — Bắt buộc làm ngay (P0: Combo "Đinh" tạo khác biệt tuyệt đối — ~5–7 ngày)
1. **Thuật toán 2 (Hierarchical Empirical Bayes Forecast & Admission Probability):**
   - Tạo `src/services/cutoff-forecast.engine.ts` (hàm thuần túy, dễ viết unit test & chạy backtest).
   - Nâng cấp `/xu-huong-diem-chuan` hiển thị **dự báo + dải tin cậy 80%** và nâng cấp xác suất trúng tuyển trên toàn trang tra cứu.
2. **Thuật toán 1 (Wish-List Portfolio Optimizer — Dynamic Programming + Monte Carlo Stress-Test):**
   - Tạo `src/services/wishlist-optimizer.engine.ts` và trang tương tác `/toi-uu-nguyen-vong` (đồng bộ cả giao diện Cabin & Classic).
   - Đây là màn hình **demo ấn tượng nhất** trước Hội đồng (có nhập điểm, kéo ngân sách, so sánh trực quan danh sách tự xếp vs. danh sách tối ưu DP).
3. **Script Benchmark TN1 + TN2 (`database/scripts/run-thesis-benchmarks.ts`):**
   - Xuất bảng số liệu định lượng `MAE / RMSE / Brier Score / Expected Utility / Fail Rate` để đưa thẳng vào slide và báo cáo đồ án.

### Giai đoạn 2 — Nâng tầm Hoàn thiện (P1: Ra quyết định & Chất lượng dữ liệu — ~4–5 ngày)
4. **Thuật toán 4 (TOPSIS + Entropy + Biên Pareto trên `/so-sanh`):**
   - Tạo `src/services/topsis-decision.engine.ts`, bổ sung bảng xếp hạng đa tiêu chí + thanh trượt độ nhạy trọng số + huy hiệu Pareto ngay trong trang `/so-sanh` sẵn có (đặc biệt hiệu quả cho tính năng **so sánh cùng 1 ngành giữa các trường**).
5. **Thuật toán 5 (Fuzzy Entity Resolution & Robust MAD Anomaly Detection trong `/quan-tri/nhap-du-lieu`):**
   - Tạo `src/services/data-quality.engine.ts` gắn trực tiếp vào bước tiền kiểm (*dry-run preview*) của `import.service.ts`.

### Giai đoạn 3 — Chiều sâu AI / IR (P2: Nếu định hướng đề tài thiên về AI / Search — ~4–6 ngày)
6. **Thuật toán 3 (Okapi BM25 thật + `pgvector` HNSW + RRF + MMR + XAI Breakdown):**
   - Bật `CREATE EXTENSION IF NOT EXISTS vector;` trên Neon PostgreSQL, thêm cột embedding, thay thế hoàn toàn `includes * 5` và cộng điểm magic numbers.
   - Chạy TN3 trên bộ 100 câu hỏi chuẩn và đo `NDCG@10`, `Recall@10`, `MRR`.

---

## 7. Bộ Câu Hỏi Phản Biện Hóc Búa Của Hội Đồng & Kịch Bản Trả Lời Chuẩn

| # | Câu hỏi phản biện thường gặp của Hội đồng | Cách trả lời sắc bén (khi đã triển khai theo tài liệu này) |
| :---: | :--- | :--- |
| 1 | *"Nhìn qua giao diện thầy thấy web của em chủ yếu là tra cứu và quản trị CRUD giống nhiều đồ án khác, hàm lượng khoa học và thuật toán nằm ở đâu?"* | Trình bày rõ kiến trúc 2 phần: CRUD chỉ là **tầng quản trị dữ liệu nền (650 trường, 11.279 CTĐT)**; giá trị lõi nằm ở **chuỗi thuật toán ra quyết định có kiểm chứng toán học**: (1) Mô hình phân cấp Empirical Bayes dự báo phân phối điểm chuẩn chuỗi ngắn & xác suất đỗ; (2) Quy hoạch động tối ưu danh mục & thứ tự nguyện vọng tuân thủ Định lý Strategy-Proof; (3) Đối chiếu Pearson 6 chiều O\*NET 31.0; (4) TOPSIS–Entropy & Biên Pareto; kèm **bảng thực nghiệm so sánh định lượng với Baseline**. |
| 2 | *"Tại sao em không dùng Deep Learning (LSTM/Transformer) để dự báo điểm chuẩn mà lại dùng Hierarchical Empirical Bayes?"* | Giải thích bằng đặc thù thống kê dữ liệu: Mỗi chương trình đào tạo tại Việt Nam chỉ có $2 \div 5$ mốc điểm chuẩn theo năm. Mạng nơ-ron sâu hoặc ARIMA đòi hỏi chuỗi dài (hàng chục–trăm điểm) và sẽ overfit cực nặng trên 3–4 điểm. **Hierarchical Empirical Bayes** cho phép mượn thông tin thống kê từ cấp Nhóm ngành (pooling/shrinkage), vừa chống overfit, vừa cung cấp **khoảng tin cậy có kiểm định** và chứng minh giảm MAE/RMSE thực tế trong bài Backtest. |
| 3 | *"Công thức tối ưu nguyện vọng giả định xác suất trúng tuyển các nguyện vọng là độc lập, nhưng thực tế khi đề thi dễ thì điểm chuẩn các trường cùng tăng. Em xử lý sao?"* | Trình bày chính xác thiết kế 2 lớp: (1) Ở pha tối ưu tổ hợp, ta dùng Cascade Model làm hàm mục tiêu khả giải bằng Quy hoạch động trong $O(MK)$ kết hợp **ràng buộc đa dạng trường** ($\le c_{\text{school}}$ NV/trường); (2) Ngay sau đó, ta chạy **Monte Carlo Stress-Test có nhân tố cú sốc đề thi chung $\delta_{\text{exam}}$** (tương quan giữa các trường) để báo cáo xác suất đỗ thực tế ở kịch bản đề dễ / đề chuẩn / đề khó. |
| 4 | *"Tại sao trong định lý sắp xếp nguyện vọng, trường điểm cao / xác suất thấp hơn lại vẫn nên đặt trước trường an toàn?"* | Dẫn trực tiếp **Chứng minh Hoán đổi (Exchange Argument)**: với mọi cặp kề nhau $(p_k, p_{k+1})$, chênh lệch kỳ vọng hữu dụng khi đổi chỗ tỷ lệ thuận với $q_{p_k} q_{p_{k+1}} (u_{p_{k+1}} - u_{p_k})$, **hoàn toàn cùng dấu với hiệu Utility và không phụ thuộc $q$ nào lớn hơn**. Cơ chế lọc ảo Deferred Acceptance của Bộ GD&ĐT bảo đảm nếu trượt NV1 thí sinh vẫn được xét bình đẳng ở NV2 như người đặt NV2 làm NV1 — do đó đặt theo thứ tự giảm dần Utility luôn tối ưu. |
| 5 | *"Hệ gợi ý của em làm sao chứng minh không phải chọn trọng số cảm tính?"* | Nêu rõ 2 cơ chế chống thiên lệch trọng số: (1) Dùng **Reciprocal Rank Fusion (RRF)** hợp nhất theo thứ hạng nên miễn nhiễm thang điểm khác nhau; (2) Ở mô-đun so sánh, dùng **Trọng số Entropy Shannon** rút trích khách quan từ độ phân tán dữ liệu thực tế kết hợp tùy chọn ưu tiên người dùng, đi kèm **Phân tích độ nhạy** và **Biên Pareto** (biên Pareto hoàn toàn không phụ thuộc trọng số!). |
| 6 | *"Nếu 1.000 học sinh cùng vào tra cứu và chạy tối ưu nguyện vọng lúc cao điểm sau khi có điểm thi THPT thì hệ thống có sập không?"* | Trình bày thiết kế hiệu năng doanh nghiệp: (1) Tầng đọc catalog phục vụ qua **RAM Inverted Index $O(1)$** + cơ chế Stale-While-Revalidate; (2) Thuật toán Quy hoạch động tối ưu nguyện vọng có độ phức tạp chỉ $O(M \cdot K) \approx 1.200$ phép tính ($< 2\text{ms}$ CPU/request, không khóa DB); (3) PostgreSQL dùng Connection Pool có giới hạn timeout + Single-Query CTE chống N+1 + Covering Index + `FOR UPDATE` chỉ khóa cấp dòng khi Admin sửa. |
| 7 | *"Dữ liệu tuyển sinh của 650 trường lấy từ nhiều nguồn rất dễ bẩn và sai lệch, doanh nghiệp kiểm soát thế nào?"* | Trình bày cơ chế Data Governance: (1) CSDL chuẩn hóa 35 bảng có dấu vết xác minh từng trường dữ liệu (`xac_minh_truong_du_lieu`) và Copy-on-Write snapshot hoàn tác tức thì (`ban_goc_chuong_trinh`); (2) Pipeline nhập dữ liệu tích hợp **Fuzzy Entity Resolution** (chống trùng lặp thực thể) và **Grouped Robust MAD Anomaly Detection** (chặn sai số điểm chuẩn / học phí trước khi công bố). |
| 8 | *"Khi đưa ra điểm dự báo và điểm TOPSIS, liệu hệ thống có 'quyết định thay' học sinh gây sai lệch trách nhiệm không?"* | Nhấn mạnh nguyên tắc **Explainable Decision Support (XAI)**: Mọi kết quả đều đi kèm **khoảng bất định (Prediction Interval)**, **phân rã đóng góp từng tiêu chí**, và **người dùng kiểm soát trực tiếp ràng buộc & trọng số ưu tiên** — hệ thống đóng vai trò công cụ minh bạch hóa rủi ro chứ không phải "hộp đen phán quyết". |

---

## Phụ lục: Bảng ánh xạ nhanh các file cần tạo nếu triển khai

| Module Thuật toán | File Engine mới (Pure TS — Unit-testable) | Tích hợp vào Route / Service hiện có | Bảng PostgreSQL sử dụng sẵn |
| :--- | :--- | :--- | :--- |
| **1. Tối ưu Nguyện vọng (DP + Monte Carlo)** | `src/services/wishlist-optimizer.engine.ts` | Trang mới `/toi-uu-nguyen-vong` + API `POST /api/v1/wishlist/optimize` | `chuong_trinh_dao_tao`, `diem_chuan`, `chuong_trinh_to_hop`, `ket_qua_trac_nghiem` |
| **2. Dự báo Điểm chuẩn (Empirical Bayes)** | `src/services/cutoff-forecast.engine.ts` | `src/services/trend.service.ts`, `src/services/scoring.service.ts`, `/xu-huong-diem-chuan` | `diem_chuan`, `chuong_trinh_dao_tao`, `nganh_dao_tao`, `nhom_nganh` |
| **3. Hybrid Retrieval (BM25 + pgvector + RRF + MMR)** | `src/services/hybrid-retrieval.engine.ts` | `src/services/chat-smart-engine.ts`, `src/services/major-recommendation.service.ts` | `chuong_trinh_dao_tao`, `nganh_dao_tao`, `nghe_nghiep_onet`, `trovio_chatbot.kho_tri_thuc` |
| **4. Ra quyết định Đa tiêu chí (TOPSIS + Pareto + Student-t)** | ✅ `src/services/comparison-mcdm.engine.ts` + `src/components/compare/mcdm-decision-panel.tsx` | `school-comparison.engine.ts`, `major-comparison.engine.ts`, `catalog.controller.ts`, `/so-sanh` (Cabin + Classic) | `truong_dai_hoc`, `chuong_trinh_dao_tao`, `diem_chuan`, `du_lieu_tuyen_sinh_theo_nam` |
| **5. Chất lượng Dữ liệu ETL (Fuzzy ER + MAD)** | `src/services/data-quality.engine.ts` | `src/services/import.service.ts`, `/quan-tri/nhap-du-lieu` | `truong_dai_hoc`, `nganh_dao_tao`, `chuong_trinh_dao_tao`, `diem_chuan` |
| **6. Bộ Thực nghiệm Luận văn** | `database/scripts/run-thesis-benchmarks.ts` | Chạy CLI xuất báo cáo Markdown/JSON số liệu đối chứng Baseline vs. Proposed | Toàn bộ dữ liệu thật 650+ trường / 11.279 CTĐT |
