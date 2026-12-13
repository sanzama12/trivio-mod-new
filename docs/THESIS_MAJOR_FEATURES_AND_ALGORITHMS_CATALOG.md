# Danh Mục Chức Năng Lớn & Hệ Thống Thuật Toán Chuyên Sâu Cho Đồ Án Tốt Nghiệp — Dự Án TriOVO

> **Mục đích tài liệu:** Cung cấp bộ **8 chức năng quy mô lớn gắn với các thuật toán kinh điển / cấp doanh nghiệp** (vượt xa CRUD thông thường), kết hợp với nền tảng dữ liệu thật đã có của TriOVO (**650 trường trên 34/34 tỉnh thành, 719 cơ sở đào tạo, 1.517 ngành, 11.279 chương trình đào tạo, 923 nghề O\*NET 31.0, kết quả Holland RIASEC & Big Five OCEAN**), giúp xây dựng một **Đồ án Tốt nghiệp CNTT / KHMT / KTPM / KHDL đạt chuẩn xuất sắc (9.0 – 10.0 điểm)**.
>
> *Tài liệu bổ trợ trực tiếp cho:* [ENTERPRISE_ALGORITHMS_THESIS_ARCHITECTURE.md](./ENTERPRISE_ALGORITHMS_THESIS_ARCHITECTURE.md) *(trong đó Thuật toán So sánh Đa tiêu chí **TOPSIS + Shannon Entropy + Biên Pareto + Xác suất Student-$t$ + Độ nhạy $\pm 20\%$** đã được cài đặt hoàn chỉnh tại `src/services/comparison-mcdm.engine.ts` với `197/197` test đạt).*

---

## Mục lục

1. [Bức tranh tổng thể: Những thuật toán nào đủ sức "gánh" một Đồ án Tốt nghiệp 9.5–10 điểm?](#1-bức-tranh-tổng-thể-những-thuật-toán-nào-đủ-sức-gánh-một-đồ-án-tốt-nghiệp-9510-điểm)
2. [8 Chức năng Lớn & Thuật Toán Chuyên Sâu Đề Xuất Mới](#2-8-chức-năng-lớn--thuật-toán-chuyên-sâu-đề-xuất-mới)
   - [Chức năng 1: Phòng Thí Nghiệm Mô Phỏng Lọc Ảo Toàn Quốc (Gale–Shapley Deferred Acceptance)](#chức-năng-1-phòng-thí-nghiệm-mô-phỏng-lọc-ảo-toàn-quốc-galeshapley-deferred-acceptance)
   - [Chức năng 2: Bộ Tối Ưu Tổ Hợp Môn & Phân Bổ Giờ Ôn Thi (Convex Optimization / Water-Filling + KKT)](#chức-năng-2-bộ-tối-ưu-tổ-hợp-môn--phân-bổ-giờ-ôn-thi-convex-optimization--water-filling--kkt)
   - [Chức năng 3: Bản Đồ Đồ Thị Tri Thức Ngành–Nghề & Tìm Ngành Ngách / Chuyển Ngành (Louvain + Personalized PageRank + Yen's K-Shortest Paths)](#chức-năng-3-bản-đồ-đồ-thị-tri-thức-ngànhnghề--tìm-ngành-ngách--chuyển-ngành-louvain--personalized-pagerank--yens-k-shortest-paths)
   - [Chức năng 4: Hoạch Định Tài Chính Đại Học 4–6 Năm & Tính ROI Giáo Dục (Monte Carlo Cash-Flow + Constrained Optimization)](#chức-năng-4-hoạch-định-tài-chính-đại-học-46-năm--tính-roi-giáo-dục-monte-carlo-cash-flow--constrained-optimization)
   - [Chức năng 5: Hệ Gợi Ý Lai Cộng Tác & Khám Phá Trường Long-Tail (BPR Matrix Factorization + Contextual Bandit LinUCB)](#chức-năng-5-hệ-gợi-ý-lai-cộng-tác--khám-phá-trường-long-tail-bpr-matrix-factorization--contextual-bandit-linucb)
   - [Chức năng 6: Trợ Lý Agentic Graph-RAG Tự Phân Rã Tác Vụ & Hậu Kiểm Chống Ảo Giác Số Liệu (DAG Planner + Numeric Fact-Checker)](#chức-năng-6-trợ-lý-agentic-graph-rag-tự-phân-rã-tác-vụ--hậu-kiểm-chống-ảo-giác-số-liệu-dag-planner--numeric-fact-checker)
   - [Chức năng 7: Bản Đồ Hấp Dẫn & Tiếp Cận Giáo Dục Toàn Quốc 34 Tỉnh Thành (Huff Gravity Model + 2SFCA Spatial Analysis)](#chức-năng-7-bản-đồ-hấp-dẫn--tiếp-cận-giáo-dục-toàn-quốc-34-tỉnh-thành-huff-gravity-model--2sfca-spatial-analysis)
   - [Chức năng 8: Động Cơ Kiểm Định Tin Cậy Đa Nguồn & Cảnh Báo Dịch Chuyển Dữ Liệu (EM Truth Discovery + PSI / KS-Test Drift Detection)](#chức-năng-8-động-cơ-kiểm-định-tin-cậy-đa-nguồn--cảnh-báo-dịch-chuyển-dữ-liệu-em-truth-discovery--psi--ks-test-drift-detection)
3. [Bảng So Sánh Tổng Hợp 13 Chức Năng Thuật Toán (Đã có · Đề xuất trước · Đề xuất mới)](#3-bảng-so-sánh-tổng-hợp-13-chức-năng-thuật-toán)
4. [3 Gói Đề Cương Đồ Án Tốt Nghiệp Hoàn Chỉnh (Chọn 1 gói để Bảo vệ 9.5–10 điểm)](#4-3-gói-đề-cương-đồ-án-tốt-nghiệp-hoàn-chỉnh)
5. [Cấu Trúc 5 Chương Luận Văn & Kịch Bản Demo 15 Phút Trước Hội Đồng](#5-cấu-trúc-5-chương-luận-văn--kịch-bản-demo-15-phút-trước-hội-đồng)

---

## 1. Bức tranh tổng thể: Những thuật toán nào đủ sức "gánh" một Đồ án Tốt nghiệp 9.5–10 điểm?

Một đồ án web thông thường dễ bị hội đồng nhận xét là *"ứng dụng quản lý CRUD có giao diện đẹp"* vì thiếu **3 yếu tố học thuật – kỹ thuật cốt lõi**:

1. **Bài toán không tầm thường (Non-trivial Problem):** Không thể giải bằng một câu `SELECT ... WHERE ... ORDER BY` hay vài dòng `if/else`. Phải có **ràng buộc xung đột**, **yếu tố bất định (uncertainty)**, **tương tác nhiều tác tử (multi-agent)** hoặc **cấu trúc đồ thị/không gian lớn**.
2. **Mô hình toán học & Thuật toán minh chứng được (Provable Algorithm):** Có định nghĩa đầu vào/đầu ra chặt chẽ, hàm mục tiêu, định lý/tính chất hội tụ, và phân tích độ phức tạp thời gian–không gian $O(\dots)$.
3. **Đánh giá thực nghiệm định lượng (Quantitative Evaluation):** Chạy thực nghiệm trên dữ liệu thật của TriOVO so sánh **Baseline** vs. **Thuật toán đề xuất** bằng các chỉ số chuẩn khoa học (`MAE`, `Brier Score`, `Expected Utility`, `NDCG@10`, `Faithfulness`, `P95 Latency`, `Regret`).

```mermaid
flowchart LR
    subgraph CORE["Nền dữ liệu thật đã có của TriOVO"]
        DB[("650 Trường · 719 Cơ sở<br/>1.517 Ngành · 11.279 CTĐT<br/>923 Nghề O*NET · Điểm chuẩn nhiều năm")]
    end

    subgraph DONE["Đã hoàn thiện trên Code"]
        D1["O*NET Pearson 6D<br/>& IPIP-BFM-50"]
        D2["TOPSIS + Shannon Entropy<br/>+ Biên Pareto + Student-t"]
    end

    subgraph BIG["4 Trụ Cột Thuật Toán Lớn Nâng Tầm Đồ Án"]
        B1["Trụ 1: Tối ưu & Lọc ảo<br/>Gale-Shapley + Backward DP<br/>+ Convex Water-Filling"]
        B2["Trụ 2: Đồ thị Tri thức<br/>Louvain + Personalized PageRank<br/>+ Yen K-Shortest Paths"]
        B3["Trụ 3: AI & Hệ Gợi ý<br/>Hybrid BM25+pgvector+RRF<br/>+ BPR-MF / LinUCB + Verifiable RAG"]
        B4["Trụ 4: Dữ liệu & Không gian<br/>Huff Gravity + 2SFCA<br/>+ EM Truth Discovery + Drift"]
    end

    DB --> D1 & D2
    DB --> B1 & B2 & B3 & B4
    D1 & D2 --> B1 & B2 & B3
```

---

## 2. 8 Chức năng Lớn & Thuật Toán Chuyên Sâu Đề Xuất Mới

### Chức năng 1: Phòng Thí Nghiệm Mô Phỏng Lọc Ảo Toàn Quốc (Gale–Shapley Deferred Acceptance)

> **Độ độc bản: 10/10 (Cực hiếm ở đồ án sinh viên Việt Nam)** | **Nhánh khoa học:** Lý thuyết Trò chơi (Algorithmic Game Theory) & Ghép cặp Ổn định (*Nobel Kinh tế 2012 — Shapley & Roth*)

#### 1. Vấn đề thực tế
Hằng năm Bộ GD&ĐT vận hành hệ thống **Lọc ảo 6 vòng toàn quốc** để xác định điểm chuẩn chính thức của hàng nghìn chương trình đại học, nhưng học sinh hoàn toàn "mù mờ" về cách điểm chuẩn hình thành và điều gì xảy ra nếu lượng thí sinh đăng ký vào một ngành tăng đột biến $+20\%$.

#### 2. Thuật toán lớn: Many-to-One Deferred Acceptance (Gale–Shapley có Chỉ tiêu $q_p$ & Đồng điểm)
- **Tập tác tử:**
  - Tập $N$ thí sinh mô phỏng ($N = 10.000 \div 50.000$ sinh theo **phổ điểm thi THPT thực tế của Bộ GD&ĐT** + thí sinh thực đang dùng web) với danh sách thứ tự nguyện vọng $L_i = (p_{i,1}, p_{i,2}, \dots, p_{i,K})$.
  - Tập $M$ chương trình đào tạo thật từ `trovio.chuong_trinh_dao_tao` với chỉ tiêu thật $q_p$ (`chi_tieu`) và bảng điểm lịch sử (`diem_chuan`).
- **Quy trình lặp 6 vòng lọc ảo (Student-Proposing DA):**
  1. Mỗi thí sinh tự do $i$ nộp hồ sơ vào nguyện vọng tiếp theo chưa bị từ chối trong $L_i$.
  2. Mỗi chương trình $p$ dùng **Min-Heap kích thước $q_p$** để giữ tạm thời top $q_p$ thí sinh có điểm xét tuyển $S_{i,p}$ cao nhất (xử lý tiêu chí phụ khi đồng điểm ở biên), và **từ chối** toàn bộ phần dư.
  3. Các thí sinh bị từ chối tiếp tục nộp sang nguyện vọng kế tiếp ở vòng sau cho đến khi không còn thí sinh nào bị từ chối (hoặc hội tụ sau tối đa 6 vòng).
- **Tính chất toán học bảo vệ trước Hội đồng:**
  - **Hội tụ chắc chắn & Ổn định (Stability):** Không tồn tại cặp $(i, p)$ nào cùng muốn bỏ kết quả hiện tại để ghép với nhau (*Zero Blocking Pairs*).
  - **Tối ưu phía Thí sinh (Student-Optimal & Strategy-Proof):** Không thí sinh nào có thể thu lợi bằng cách nói dối thứ tự yêu thích thật của mình.
- **Độ phức tạp:** $O\!\left(N \cdot K \cdot \log \bar{q}\right)$ — với $N = 20.000, K = 8, \bar{q} = 150$, tổng số thao tác heap $\approx 1.1 \times 10^6$, chạy trong **$< 80\text{ms}$** (hoặc chạy Web Worker / API Node.js)!
- **Demo UI (`/mo-phong-loc-ao`):** Học sinh nhập điểm + danh sách NV1..NV10, kéo thanh **Kịch bản biến động thị trường** (*Bình thường / Hot trend CNTT +25% hồ sơ / Đề thi dễ +0.75đ*) → Xem **hoạt ảnh 6 vòng lọc ảo**, điểm chuẩn từng vòng dịch chuyển, và biết chính xác mình **trúng tuyển ở NV mấy, dư bao nhiêu bậc so với vị trí cuối chỉ tiêu**.

---

### Chức năng 2: Bộ Tối Ưu Tổ Hợp Môn & Phân Bổ Giờ Ôn Thi (Convex Optimization / Water-Filling + KKT)

> **Độ độc bản: 9.5/10** | **Nhánh khoa học:** Tối ưu hóa Lồi (Convex Optimization) & Phân bổ Tài nguyên (Resource Allocation)

#### 1. Vấn đề thực tế
Học sinh lớp 12 còn $T$ tuần đến kỳ thi THPT với quỹ thời gian tự học $H$ giờ/tuần, đang có điểm thi thử ở 4–6 môn (VD: Toán 7.8, Lý 7.0, Hóa 6.2, Anh 8.4), và muốn đỗ một chương trình mục tiêu xét đồng thời nhiều tổ hợp (`A00`, `A01`, `D01`, `D07`, thậm chí có môn nhân hệ số 2). Học sinh không biết nên **dồn thời gian vào môn nào** và **theo tổ hợp nào** để đạt xác suất đỗ cao nhất.

#### 2. Mô hình Toán học & Thuật toán
- **Đường cong lợi suất học tập suy giảm (Concave Learning Curve)** cho từng môn $m$:
  $$s_m(h_m) = s_{m,0} + \left(10 - s_{m,0}\right)\left(1 - e^{-\alpha_m \cdot T \cdot h_m}\right)$$
  (càng gần điểm 10, mỗi giờ học thêm càng khó tăng điểm; $\alpha_m$ hiệu chỉnh theo độ khó môn và năng lực nền của học sinh).
- **Bài toán Tối ưu cho từng tổ hợp $c = (m_1, m_2, m_3)$ có trọng số $(w_1, w_2, w_3)$:**
  $$\max_{h_{m_1}, h_{m_2}, h_{m_3} \ge 0} \; S_c(\mathbf{h}) = \sum_{j=1}^{3} w_j \, s_{m_j}(h_{m_j}) \quad \text{s.t.} \quad \sum_{j=1}^{3} h_{m_j} \le H, \;\; h_{m_j} \le H_{\max}$$
- **Giải nghiệm chính xác bằng Điều kiện Karush–Kuhn–Tucker (KKT — Thuật toán Water-Filling):**
  Vì $s_m(h_m)$ là hàm lõm chặt khả vi, hàm mục tiêu lõm chặt trên tập lồi $\implies$ tồn tại **nghiệm toàn cục duy nhất** thỏa mãn cân bằng đạo hàm biên:
  $$w_j \, (10 - s_{m_j, 0}) \, \alpha_{m_j} T \, e^{-\alpha_{m_j} T h_{m_j}^*} = \lambda \quad (\text{với } h_{m_j}^* > 0)$$
  Suy ra công thức đóng (*closed-form*) phụ thuộc nhân tử Lagrange $\lambda$:
  $$h_{m_j}^*(\lambda) = \max\!\left(0, \; \frac{1}{\alpha_{m_j} T} \ln\!\frac{w_j (10 - s_{m_j, 0}) \alpha_{m_j} T}{\lambda}\right)$$
  Tìm $\lambda^*$ bằng **Tìm kiếm nhị phân (Binary Search)** 40 bước sao cho $\sum_j h_{m_j}^*(\lambda^*) = H$ (độ chính xác $10^{-10}$, chạy trong **$< 0.2\text{ms}$**!).
- **Tối ưu đa tổ hợp (Outer Enumeration):** Duyệt mọi tổ hợp $c \in \text{combos}(p)$, giải Water-Filling lấy điểm kỳ vọng $S_c^*$ $\to$ đưa vào hàm xác suất Student-$t$ $q_p(S_c^*)$ $\to$ đề xuất **Tổ hợp tối ưu nhất + Lịch phân bổ số giờ/tuần từng môn + Mức tăng xác suất đỗ** (VD: *"Chuyển từ A00 sang A01 và dành 7.5h Lý + 5.5h Toán + 3h Anh giúp xác suất đỗ tăng từ 42% lên 79%"*).

---

### Chức năng 3: Bản Đồ Đồ Thị Tri Thức Ngành–Nghề & Tìm Ngành Ngách / Chuyển Ngành (Louvain + Personalized PageRank + Yen's K-Shortest Paths)

> **Độ độc bản: 9.5/10** | **Nhánh khoa học:** Lý thuyết Đồ thị (Graph Algorithms) & Khai phá Đồ thị Tri thức (Knowledge Graph Mining)

#### 1. Vấn đề thực tế
Thí sinh thường chỉ biết 10–15 ngành quen thuộc (CNTT, Marketing, Y khoa, Luật) khiến điểm chuẩn những ngành đó rất cao, trong khi CSDL TriOVO có tới **1.517 ngành** và **923 nghề O\*NET 31.0**. Nhiều ngành "ngách" có điểm chuẩn thấp hơn $2 \div 3$ điểm nhưng **trỏ tới đúng cùng đầu ra nghề nghiệp O\*NET**.

#### 2. Xây dựng Đồ thị Tri thức Đa tầng $G = (V, E, W)$ từ CSDL TriOVO có sẵn
- **Tập đỉnh $V$:** `Ngành đào tạo (1.517)` $\cup$ `Nghề O*NET (923)` $\cup$ `Tổ hợp môn` $\cup$ `Nhóm kỹ năng / RIASEC`.
- **Tập cạnh có trọng số $E$:**
  - Cạnh `verified direct` ($w = 1.0$) và `extended` ($w = 0.45$) từ `trovio.lien_ket_nganh_nghe`.
  - Cạnh đồng nhất tổ hợp môn (`Jaccard(combos(m1), combos(m2))`).
  - Cạnh tương đồng vector RIASEC (`Pearson(occ1, occ2) >= 0.729`).

#### 3. Bộ 3 Thuật toán Đồ thị lớn chạy trên $G$
1. **Phát hiện Cộng đồng Louvain (Modularity Optimization):**
   Tối ưu hóa độ đo mô-đun Newman–Girvan $Q = \frac{1}{2m} \sum_{i,j} \left[ A_{ij} - \frac{k_i k_j}{2m} \right] \delta(c_i, c_j)$ để tự động khám phá các cụm liên ngành thực tế (VD: cụm *FinTech = Tài chính + Khoa học dữ liệu + Hệ thống thông tin*).
2. **Personalized PageRank (PPR — Random Walk with Restart):**
   Khởi tạo vector cá nhân hóa $\mathbf{v}$ tập trung tại nghề O\*NET mơ ước (hoặc hồ sơ RIASEC của thí sinh), lặp phương trình hội tụ:
   $$\mathbf{r}^{(t+1)} = (1 - \alpha)\, P^T \mathbf{r}^{(t)} + \alpha\, \mathbf{v}, \quad \alpha = 0.15$$
   Kết hợp lọc điểm chuẩn thấp hơn ngành đích $\implies$ **Tính năng "Tìm Ngành Ngách — Cùng Đầu Ra, Điểm Chuẩn Nhẹ Hơn"** cực kỳ thiết thực!
3. **Thuật toán Yen tìm Top-$K$ Đường đi Ngắn nhất (K-Shortest Career Pivot Paths):**
   Tìm top 3 lộ trình chuyển đổi nghề / học song ngành / liên thông từ ngành $A$ sang nghề $B$ có tổng khoảng cách kỹ năng nhỏ nhất, độ phức tạp $O(K |V| (|E| + |V|\log |V|))$.

---

### Chức năng 4: Hoạch Định Tài Chính Đại Học 4–6 Năm & Tính ROI Giáo Dục (Monte Carlo Cash-Flow + Constrained Optimization)

> **Độ độc bản: 8.5/10** | **Nhánh khoa học:** Tài chính Định lượng (Quantitative Finance) & Mô phỏng Ngẫu nhiên (Stochastic Simulation)

#### 1. Vấn đề thực tế
Hiện tại đa số web tuyển sinh chỉ nhân đơn giản `học phí 1 năm × 4` — **sai lệch rất lớn so với thực tế** vì:
- Học phí đại học tại Việt Nam thường tăng $5\% \div 10\%$/năm theo lộ trình tự chủ.
- Chi phí sinh hoạt chênh lệch mạnh giữa Hà Nội/TP.HCM (~4.5–6 triệu/tháng) so với Đà Nẵng/Cần Thơ/Tỉnh (~2.5–3.5 triệu/tháng).
- Thí sinh có thể nhận học bổng đầu vào hoặc làm thêm từ năm 3.

#### 2. Mô hình Toán học
- **Tổng chi phí quy đổi Hiện giá (NPV — Net Present Value)** trên chu kỳ $L \in [3, 6]$ năm với lãi suất chiết khấu $d$:
  $$\text{NPV}_{\text{cost}}(p) = \sum_{t=1}^{L} \frac{F_0(1 + g_{\text{tuition}})^{t-1} + 10 \cdot C_{\text{living}}(\text{city})(1 + g_{\text{cpi}})^{t-1} - B_t}{(1 + d)^{t-1}}$$
- **Mô phỏng Monte Carlo ($N = 2.000$ kịch bản):** Lấy mẫu ngẫu nhiên tốc độ tăng học phí $g_{\text{tuition}} \sim \mathcal{U}(5\%, 10\%)$, biến động sinh hoạt phí $g_{\text{cpi}} \sim \mathcal{N}(3.5\%, 1.2\%^2)$, và xác suất giữ học bổng $B_t \sim \text{Bernoulli}(p_{\text{sch}})$ để tính:
  - **Dải chi phí toàn khóa P10 / P50 / P90 (Value-at-Risk 90%)**.
  - **Xác suất An toàn Tài chính:** $P(\text{Tổng chi phí} \le \text{Ngân sách gia đình})$.
  - **Thời gian hoàn vốn dự kiến (Payback Period)** dựa trên mức lương tham chiếu theo nhóm nghề O\*NET.

---

### Chức năng 5: Hệ Gợi Ý Lai Cộng Tác & Khám Phá Trường Long-Tail (BPR Matrix Factorization + Contextual Bandit LinUCB)

> **Độ độc bản: 9.0/10** | **Nhánh khoa học:** Học máy (Machine Learning) & Học tăng cường Trực tuyến (Online Reinforcement Learning)

#### 1. Vấn đề thực tế
Thuật toán phổ biến trường hiện tại (`school-popularity.ts`) đưa trường được tìm nhiều lên đầu — rất hữu ích nhưng dễ gây **Hiệu ứng thiên lệch phổ biến (Popularity Bias)**: Top 20 trường lớn chiếm hết lượt nhấp, còn hơn 500 trường địa phương & Cao đẳng chất lượng ít có cơ hội xuất hiện trước học sinh phù hợp.

#### 2. Kiến trúc 2 Tầng chuẩn Doanh nghiệp (Netflix / Spotify / Shopee Architecture)
1. **Tầng Offline — Bayesian Personalized Ranking Matrix Factorization (BPR-MF):**
   Học ma trận ẩn người dùng $U \in \mathbb{R}^{|Users| \times d}$ và trường/ngành $V \in \mathbb{R}^{|Items| \times d}$ từ dữ liệu tương tác ngầm (`trovio.su_kien_su_dung`: xem, lưu, so sánh) theo hàm mất mát cặp (*pairwise ranking loss*):
   $$\min_{U, V} \; \sum_{(u, i, j) \in D_S} -\ln \sigma\!\left(\hat{x}_{ui} - \hat{x}_{uj}\right) + \lambda_\Theta \|\Theta\|_F^2$$
   *(Khắc phục hạn chế dữ liệu chỉ có positive implicit feedback, không cần đánh giá sao 1–5!)*
2. **Tầng Online — Contextual Multi-Armed Bandit (Disjoint LinUCB):**
   Với vector ngữ cảnh $\mathbf{x}_{u,a}$ (khu vực, nhóm ngành, độ hợp RIASEC, tầm điểm), tính cận trên độ tin cậy (*Upper Confidence Bound*) cho từng ứng viên $a$:
   $$p_{u,a} = \hat{\boldsymbol{\theta}}_a^T \mathbf{x}_{u,a} + \alpha \sqrt{\mathbf{x}_{u,a}^T A_a^{-1} \mathbf{x}_{u,a}}$$
   - Số hạng 1 ($\hat{\boldsymbol{\theta}}_a^T \mathbf{x}_{u,a}$): **Khai thác** trường/ngành chắc chắn phù hợp.
   - Số hạng 2 ($\alpha \sqrt{\dots}$): **Khám phá** những trường/ngành long-tail ít dữ liệu nhưng ngữ cảnh khớp cao.
   - Đánh giá định lượng bằng **Cumulative Regret**, **Catalog Coverage (%)**, **NDCG@10** và **Novelty**.

---

### Chức năng 6: Trợ Lý Agentic Graph-RAG Tự Phân Rã Tác Vụ & Hậu Kiểm Chống Ảo Giác Số Liệu (DAG Planner + Numeric Fact-Checker)

> **Độ độc bản: 9.5/10** | **Nhánh khoa học:** Xử lý Ngôn ngữ Tự nhiên (NLP) & Hệ thống AI Có Kiểm Chứng (Trustworthy Agentic AI)

#### 1. Vấn đề thực tế
Chatbot tuyển sinh dùng LLM thông thường mắc lỗi chết người: **bịa số điểm chuẩn / học phí** khi trả lời câu hỏi phức hợp nhiều bước, và rất khó bảo vệ trước hội đồng nếu hội đồng hỏi *"Em chỉ gọi API LLM ngoài thì thuật toán của em ở đâu?"*.

#### 2. Kiến trúc 3 Thuật toán Nội bộ (Không phụ thuộc hộp đen LLM)
1. **Bộ Phân Rã Ý Định thành Đồ Thị Tác Vụ (Query-to-DAG Planner):**
   Tự động phân tích câu hỏi phức hợp thành đồ thị các nút công cụ có thứ tự phụ thuộc:
   `[ExtractSignals] → [ScoreTapering] → [HybridBM25+VectorSearch] → [CutoffForecast] → [TOPSISRanker] → [ResponseSynthesizer]`.
2. **Truy xuất Lai 3 Kênh + Reciprocal Rank Fusion (RRF):**
   Kết hợp **Okapi BM25** + **Dense Vector `pgvector` HNSW** + **Knowledge Graph Entity Hop**, hợp nhất bằng $\text{RRF}(d) = \sum_r \frac{w_r}{60 + \text{rank}_r(d)}$.
3. **Thuật toán Hậu Kiểm Sự Thật Số Học (Deterministic Numeric Grounding & Citation Verifier):**
   Trước khi gửi câu trả lời LLM ra màn hình, bộ hậu kiểm trích xuất mọi thực thể số (`điểm chuẩn`, `học phí`, `chỉ tiêu`, `mã ngành 7 số`) bằng parser chuẩn hóa, đối chiếu trực tiếp với `evidenceSet` vừa truy xuất từ PostgreSQL:
   - Tính **Groundedness Score** $= \frac{|\text{claims verified in DB}|}{|\text{total numeric claims}|}$.
   - Nếu phát hiện con số không khớp DB (ảo giác) $\implies$ tự động chạy **Self-Correction Pass** hoặc gắn cảnh báo + thay bằng số thật từ DB.
   - Đánh giá theo bộ chuẩn quốc tế **RAGAS**: `Faithfulness`, `Context Recall`, `Context Precision`, `Hallucination Rate (%)`.

---

### Chức năng 7: Bản Đồ Hấp Dẫn & Tiếp Cận Giáo Dục Toàn Quốc 34 Tỉnh Thành (Huff Gravity Model + 2SFCA Spatial Analysis)

> **Độ độc bản: 8.5/10** | **Nhánh khoa học:** Thuật toán Không gian – Địa lý (Spatial Computing & Urban/Regional Analytics)

#### 1. Vấn đề thực tế
TriOVO đã có **719 cơ sở đào tạo phủ đủ 34/34 tỉnh thành**, nhưng hiện mới chỉ lọc theo tên vùng Bắc/Trung/Nam dạng chữ. Chưa có công cụ phân tích khoảng cách địa lý thực tế và mức độ "bão hòa / khan hiếm" nguồn cung đào tạo từng ngành theo tỉnh thành.

#### 2. Hai thuật toán Không gian Kinh điển
1. **Mô hình Hấp dẫn Huff (Huff Spatial Gravity Model):**
   Tính xác suất học sinh tại tọa độ $i$ chọn cơ sở đào tạo $j$ dựa trên độ hấp dẫn $A_j$ (chỉ tiêu, độ hợp sở thích, chi phí) và khoảng cách đường chim bay **Haversine** $d_{ij}$ (với hệ số suy giảm khoảng cách $\beta > 0$):
   $$P_{ij} = \frac{A_j^\alpha \cdot d_{ij}^{-\beta}}{\sum_{k=1}^{M} A_k^\alpha \cdot d_{ik}^{-\beta}}$$
2. **Thuật toán 2SFCA (Two-Step Floating Catchment Area):**
   - **Bước 1:** Tính tỷ lệ cung/cầu $R_j = \frac{Q_j}{\sum_{k \in \{d_{kj} \le d_0\}} W(d_{kj}) \cdot P_k}$ quanh bán kính phục vụ $d_0$ của từng trường $j$.
   - **Bước 2:** Tính **Chỉ số Tiếp cận Giáo dục Đại học** $A_i = \sum_{j \in \{d_{ij} \le d_0\}} W(d_{ij}) \cdot R_j$ cho từng tỉnh/thành phố theo từng nhóm ngành.
- **Sản phẩm trực quan (`/ban-do-tuyen-sinh`):** Bản đồ nhiệt Việt Nam tương tác cho thấy vùng thuận lợi nhất để học từng ngành + gợi ý các trường tối ưu cân bằng giữa **khoảng cách về nhà** và **chất lượng/học phí**.

---

### Chức năng 8: Động Cơ Kiểm Định Tin Cậy Đa Nguồn & Cảnh Báo Dịch Chuyển Dữ Liệu (EM Truth Discovery + PSI / KS-Test Drift Detection)

> **Độ độc bản: 8.5/10** | **Nhánh khoa học:** Khoa học Dữ liệu & Quản trị Dữ liệu Doanh nghiệp (Data Quality & Statistical Monitoring)

#### 1. Vấn đề thực tế
Quản trị dữ liệu 650 trường từ nhiều nguồn (Bộ GD&ĐT, đề án PDF trường, cổng thông tin trường, nhập liệu Excel) luôn đối mặt 2 rủi ro lớn: **xung đột số liệu giữa các nguồn** và **dịch chuyển bất thường của dữ liệu theo từng mùa tuyển sinh**.

#### 2. Hai thuật toán Thống kê Doanh nghiệp
1. **Truth Discovery bằng Thuật toán Kỳ vọng – Cực đại hóa (Expectation–Maximization / CRH):**
   Khi nhiều nguồn $s \in \mathcal{S}$ cùng báo cáo điểm chuẩn / học phí cho tập thực thể $e \in \mathcal{E}$:
   - **E-step (Cập nhật giá trị thật ước lượng):** Tính trung bình gia quyền theo độ tin cậy hiện tại $w_s$ của từng nguồn:
     $$v_e^* = \frac{\sum_{s \in \mathcal{S}_e} w_s \cdot v_{s,e}}{\sum_{s \in \mathcal{S}_e} w_s}$$
   - **M-step (Cập nhật độ tin cậy nguồn):** Nguồn nào hay sai lệch khỏi chân lý ước lượng bị giảm trọng số theo hàm log:
     $$w_s = -\ln\!\left(\frac{\sum_{e \in \mathcal{E}_s} d(v_{s,e}, v_e^*)}{\sum_{s'} \sum_{e \in \mathcal{E}_{s'}} d(v_{s',e}, v_e^*)}\right)$$
   Lặp tới khi hội tụ ($\|\mathbf{v}^{(t+1)} - \mathbf{v}^{(t)}\| < 10^{-5}$).
2. **Phát hiện Dịch chuyển Phân phối (Population Stability Index — PSI & Two-Sample Kolmogorov–Smirnov Test):**
   So sánh phân phối điểm chuẩn & học phí mùa tuyển sinh mới ($Q$) với mùa cũ ($P$):
   $$\text{PSI} = \sum_{b=1}^{B} (Q_b - P_b) \ln\!\left(\frac{Q_b}{P_b}\right)$$
   ($\text{PSI} < 0.1$: ổn định; $0.1 \le \text{PSI} < 0.25$: dịch chuyển nhẹ cần theo dõi; $\text{PSI} \ge 0.25$: **cảnh báo dịch chuyển lớn** trên dashboard `/quan-tri/thong-ke`!).

---

## 3. Bảng So Sánh Tổng Hợp 13 Chức Năng Thuật Toán

| # | Chức năng & Thuật toán lõi | Trạng thái | Độ phức tạp | Dữ liệu DB có sẵn? | Mức "ăn điểm" Hội đồng | Công sức ước tính |
| :---: | :--- | :---: | :---: | :---: | :---: | :---: |
| 1 | **O\*NET 31.0 Pearson 6D & Đồ thị 2 phía Nghề–Ngành** | ✅ Đã có | $O(N_{\text{occ}})$ | 100% | 8.0 / 10 | Đã xong |
| 2 | **So sánh Đa tiêu chí TOPSIS + Shannon Entropy + Biên Pareto + Student-$t$ + Độ nhạy $\pm 20\%$** | ✅ **Vừa hoàn thiện** | $O(m \cdot n^2)$ | 100% | **9.0 / 10** | Đã xong (`197` test) |
| 3 | **Tối ưu Danh mục & Thứ tự Nguyện vọng (Backward DP + Strategy-Proof + Monte Carlo)** *(từ tài liệu 1)* | Chưa làm | $O(M \cdot K)$ | 100% | **10 / 10** | 3–4 ngày |
| 4 | **Dự báo Điểm chuẩn Chuỗi ngắn (Hierarchical Empirical Bayes + Backtest MAE/Brier)** *(từ tài liệu 1)* | Chưa làm *(lõi Student-$t$ đã có)* | $O(N_{\text{prog}})$ | 100% | **9.5 / 10** | 2–3 ngày |
| 5 | **Mô phỏng Lọc ảo Toàn quốc (Gale–Shapley Deferred Acceptance 6 vòng)** | Đề xuất mới | $O(N K \log \bar{q})$ | 100% | **10 / 10** | 4–5 ngày |
| 6 | **Tối ưu Tổ hợp Môn & Giờ Ôn Thi (Convex Water-Filling + KKT)** | Đề xuất mới | $O(|C| \log(1/\varepsilon))$ | 100% | **9.5 / 10** | 2–3 ngày |
| 7 | **Đồ thị Tri thức Ngành–Nghề & Ngành Ngách (Louvain + Personalized PageRank + Yen K-Paths)** | Đề xuất mới | $O(I \cdot |E|)$ | 100% | **9.5 / 10** | 4–5 ngày |
| 8 | **Truy xuất Lai Okapi BM25 + `pgvector` HNSW + RRF + MMR** *(từ tài liệu 1)* | Chưa làm | $O(\log N)$ | Cần tạo vector | **9.0 / 10** | 4–5 ngày |
| 9 | **Agentic Graph-RAG + Hậu kiểm Chống Ảo giác Số liệu (DAG Planner + Groundedness Verifier)** | Đề xuất mới | $O(|Q| + |E_{\text{ev}}|)$ | 100% | **9.5 / 10** | 4–5 ngày |
| 10 | **Hoạch định Tài chính 4–6 Năm & ROI Giáo dục (NPV + Monte Carlo VaR 90%)** | Đề xuất mới | $O(T_{\text{mc}} \cdot L)$ | 90% *(thêm bảng sinh hoạt phí tỉnh)* | **8.5 / 10** | 2–3 ngày |
| 11 | **Gợi ý Cộng tác & Long-Tail (BPR-MF + Contextual Bandit LinUCB)** | Đề xuất mới | $O(d^3)$ online | Cần sinh tập log / tích lũy | **9.0 / 10** | 5–6 ngày |
| 12 | **Bản đồ Hấp dẫn Tuyển sinh 34 Tỉnh (Huff Gravity + 2SFCA)** | Đề xuất mới | $O(|P| \cdot |C|)$ | 90% *(thêm lat/lng 34 tỉnh)* | **8.5 / 10** | 3–4 ngày |
| 13 | **Quản trị Chất lượng Dữ liệu (Fuzzy Entity Resolution + Robust MAD + EM Truth Discovery + PSI Drift)** | Đề xuất mới | $O(N \cdot B)$ | 100% | **8.5 / 10** | 3–4 ngày |

---

## 4. 3 Gói Đề Cương Đồ Án Tốt Nghiệp Hoàn Chỉnh

> **Lời khuyên chiến lược:** Không nên ôm đồm làm 10 thuật toán nông cạn. Một Đồ án Tốt nghiệp **9.5–10 điểm** chỉ cần **1 Đề tài có mạch logic xuyên suốt gồm 3–4 thuật toán lớn liên kết chặt thành một chuỗi khép kín** + **1 Chương Thực nghiệm đo đạc đầy đủ**. Dưới đây là 3 gói đề cương hoàn chỉnh nhất để bạn chọn:

### Gói 1 (Khuyên chọn #1 — Điểm tối đa ở mọi Hội đồng CNTT / KTPM / KHMT): *"Hệ Hỗ Trợ Ra Quyết Định & Tối Ưu Hóa Nguyện Vọng Tuyển Sinh Đại Học"*
- **Tên đề tài luận văn đề xuất:**
  *“Nghiên cứu và xây dựng hệ thống hỗ trợ ra quyết định đa tiêu chí và tối ưu hóa chiến lược đăng ký nguyện vọng tuyển sinh đại học tại Việt Nam trên nền tảng dữ liệu lớn”*
- **Chuỗi 4 Thuật toán lớn liên hoàn (không rời rạc):**
  1. **Dự báo phân phối điểm chuẩn chuỗi ngắn:** Hierarchical Empirical Bayes + Student-$t$ CDF (dự báo $\hat{\mu}, \hat{\sigma}$ và xác suất trúng tuyển $q_i(S)$) + Backtest Leave-Latest-Year-Out.
  2. **So sánh đa tiêu chí & Biên tối ưu:** TOPSIS + Shannon Entropy + Biên Pareto + Độ nhạy $\pm 20\%$ *(✅ Đã hoàn thành trên TriOVO)*.
  3. **Tối ưu danh mục & thứ tự nguyện vọng:** Backward Dynamic Programming + Chứng minh Strategy-Proof + Monte Carlo Stress-Test.
  4. **Kiểm chứng bằng Mô phỏng Lọc ảo Toàn quốc:** Thuật toán **Gale–Shapley Deferred Acceptance (6 vòng)** mô phỏng 20.000 thí sinh để xác thực danh sách nguyện vọng tối ưu thực sự vượt trội danh sách xếp thủ công!
- **Lý do cực dễ đạt 9.5–10:** 100% dữ liệu đã có sẵn trong PostgreSQL, không tốn tiền gọi LLM/GPU ngoài, công thức toán học chặt chẽ từ Thống kê $\to$ MCDM $\to$ Quy hoạch động $\to$ Lý thuyết trò chơi, và giao diện demo trực quan đến mức hội đồng tự tương tác được ngay tại bàn!

### Gói 2 (Thiên về AI / Khoa học Dữ liệu / Knowledge Graph): *"Hệ Tư Vấn Hướng Nghiệp Thông Minh Dựa Trên Đồ Thị Tri Thức & Verifiable Graph-RAG"*
- **Tên đề tài luận văn đề xuất:**
  *“Xây dựng hệ thống hướng nghiệp và tư vấn tuyển sinh thông minh kết hợp Đồ thị Tri thức Ngành–Nghề (O\*NET–MOET) và kiến trúc Truy xuất Lai có kiểm chứng sự thật (Verifiable Hybrid Graph-RAG)”*
- **Chuỗi 4 Thuật toán lớn:**
  1. **Tương quan tâm trắc chuẩn hóa:** O\*NET 31.0 Pearson 6D + IPIP-BFM-50 *(✅ Đã có)*.
  2. **Khai phá Đồ thị Tri thức Ngành–Nghề:** Louvain Community Detection + **Personalized PageRank** (tìm ngành ngách cùng đầu ra, điểm chuẩn thấp hơn) + **Yen's K-Shortest Paths** (lộ trình chuyển ngành).
  3. **Tìm kiếm & Gợi ý Lai:** Okapi BM25 + `pgvector` HNSW + Reciprocal Rank Fusion (RRF) + Maximal Marginal Relevance (MMR).
  4. **Agentic RAG Hậu kiểm Chống Ảo giác:** Query-to-DAG Planner + Numeric Citation Verifier + Benchmark **RAGAS** (`Faithfulness`, `Recall@10`, `NDCG@10`, `Hallucination Rate`).

### Gói 3 (Thiên về Hệ thống Thông tin / Kỹ nghệ Phần mềm Doanh nghiệp): *"Nền Tảng Dữ Liệu Tuyển Sinh Doanh Nghiệp — Từ Quản Trị Chất Lượng Tự Động Đến Hỗ Trợ Quyết Định"*
- **Tên đề tài luận văn đề xuất:**
  *“Thiết kế và xây dựng nền tảng dữ liệu tuyển sinh đại học chuẩn doanh nghiệp tích hợp kiểm định chất lượng dữ liệu tự động, phân tích không gian và hỗ trợ ra quyết định đa tiêu chí”*
- **Chuỗi 4 Thuật toán lớn:**
  1. **ETL & Data Governance Engine:** Fuzzy Entity Resolution (Blocking + Jaro-Winkler/3-gram) + Grouped Robust MAD Anomaly Detection + **EM Truth Discovery** + **PSI Drift Detection**.
  2. **Kiến trúc truy vấn hiệu năng cao:** 35-bảng PostgreSQL Covering/GIN Index + Single-Query CTE + RAM $O(1)$ Index + Copy-on-Write Snapshot `FOR UPDATE` *(✅ Đã có)* + Load Test `k6` (P50/P95/P99).
  3. **So sánh Đa tiêu chí & Phân tích Không gian:** TOPSIS + Shannon Entropy + Biên Pareto *(✅ Đã có)* + **Huff Gravity Model & 2SFCA** trên 719 cơ sở ở 34 tỉnh thành.
  4. **Tối ưu tài chính & ôn thi:** Monte Carlo NPV 4–6 năm + Convex Water-Filling phân bổ giờ ôn thi.

---

## 5. Cấu Trúc 5 Chương Luận Văn & Kịch Bản Demo 15 Phút Trước Hội Đồng

### 5.1. Khung 5 Chương Báo cáo chuẩn (nếu chọn Gói 1)
- **Chương 1 — Tổng quan & Phân tích bài toán:** Thực trạng tuyển sinh đại học Việt Nam (cơ chế lọc ảo, chuỗi điểm chuẩn ngắn, bài toán chọn nguyện vọng dưới bất định), khảo sát các hệ thống hiện có (chỉ dừng ở CRUD/tra cứu), mục tiêu & phạm vi đề tài.
- **Chương 2 — Cơ sở lý thuyết & Các thuật toán đề xuất:** Trình bày bài bản công thức toán học, giả thiết, định lý và độ phức tạp của 4 thuật toán: (1) Hierarchical Empirical Bayes & Student-$t$; (2) TOPSIS–Shannon Entropy–Pareto; (3) Backward DP Wish-List Optimization & Định lý Strategy-Proof; (4) Gale–Shapley Deferred Acceptance 6 vòng.
- **Chương 3 — Phân tích & Thiết kế Hệ thống:** Kiến trúc 3 lớp (Controller–Service–Repository), lược đồ CSDL 35 bảng PostgreSQL (ERD Cấp 1 & Cấp 2), thiết kế chỉ mục RAM $O(1)$ và API hợp đồng REST.
- **Chương 4 — Triển khai & Thực nghiệm Đánh giá Định lượng:**
  - *TN1 (Backtesting điểm chuẩn trên CSDL thật):* So sánh Naive vs. OLS vs. Hierarchical Empirical Bayes (`MAE`, `RMSE`, `Coverage@80%`, `Brier Score`).
  - *TN2 (Mô phỏng tối ưu nguyện vọng trên 1.000 hồ sơ):* So sánh Greedy vs. Chia tầng cứng vs. Backward DP (`Expected Utility`, `Tỷ lệ trượt toàn bộ`).
  - *TN3 (Mô phỏng Lọc ảo 20.000 thí sinh):* Chứng minh tính hội tụ sau $\le 6$ vòng và phân tích tác động sốc thị trường $+20\%$.
  - *TN4 (Kiểm định độ nhạy TOPSIS & Hiệu năng hệ thống):* Đo Latency P50/P95/P99 và `197+` automated tests.
- **Chương 5 — Kết luận & Hướng phát triển:** Tổng kết đóng góp khoa học–kỹ thuật, giới hạn hiện tại và hướng mở rộng (`pgvector`, LinUCB).

### 5.2. Kịch bản Demo 15 phút "ghi điểm tuyệt đối" trước Hội đồng
1. **Phút 1–3 (Bối cảnh & Quy mô thật):** Mở trang chủ & `/truong`, giới thiệu nhanh dữ liệu thật 650 trường / 11.279 CTĐT / 34 tỉnh thành — **không sa đà kể CRUD**.
2. **Phút 3–6 (Demo So sánh TOPSIS + Entropy + Pareto — Đã có sẵn):** Mở `/so-sanh`, chọn 3 trường đào tạo cùng ngành CNTT, nhập điểm `25.5` + `KV1`, cho Hội đồng xem **xác suất đỗ Student-$t$**, **huy hiệu Tối ưu/Bị trội Pareto**, kéo thanh trượt trọng số trực tiếp để thấy **bảng Ma trận Shannon Entropy & Độ ổn định $\pm 20\%$** nhảy theo thời gian thực.
3. **Phút 6–10 (Demo Tối ưu Nguyện vọng DP + Tối ưu Ôn thi):** Mở `/toi-uu-nguyen-vong`, nhập điểm & ngân sách → sinh danh sách NV1..NV8 tối ưu bằng Quy hoạch động, bấm so sánh với cách xếp thủ công cho thấy kỳ vọng hữu dụng tăng và xác suất trượt giảm về $< 1\%$.
4. **Phút 10–13 (Demo Phòng Thí Nghiệm Lọc Ảo Gale–Shapley):** Đẩy chính danh sách NV đó vào mô phỏng 20.000 thí sinh lọc ảo 6 vòng, bật kịch bản "ngành hot tăng +25% hồ sơ" để chứng minh danh sách tối ưu vẫn trụ vững.
5. **Phút 13–15 (Trình chiếu Bảng Thực nghiệm & Test Suite):** Chiếu bảng so sánh `Baseline vs. Proposed` chạy trực tiếp từ CLI script + toàn bộ bộ unit test xanh 100% $\implies$ chốt hạ thuyết phục cả về **toán học**, **thực nghiệm** lẫn **kỹ nghệ phần mềm doanh nghiệp**.
