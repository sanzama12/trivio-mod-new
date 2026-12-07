# Trovio — Nền tảng Tra cứu Tuyển sinh Đại học, So sánh & Hướng nghiệp

Ứng dụng **Next.js 16 (App Router)** · **React 19** · **Tailwind CSS v4** · **TypeScript 5.6** · **Three.js 3D WebGL** · **PostgreSQL (Neon Serverless)** xây dựng theo kiến trúc **MVC kết hợp Phân lớp 3 tầng (Presentation → Controller → Business/Service → Data Access)**.

> Toàn bộ dữ liệu runtime vận hành trực tiếp trên **PostgreSQL** (`schema trovio` gồm 31 bảng và `schema trovio_chatbot` gồm 4 bảng — tổng cộng **35 bảng tiếng Việt chuẩn hóa**). Chi tiết quản trị CSDL tại [`database/README.md`](database/README.md).

---

## 1. Khởi chạy & Kiểm thử

Yêu cầu **Node.js ≥ 20.9** và tệp `.env.local` khai báo `DATABASE_URL`, `APP_URL`, `SESSION_SECRET` (tối thiểu 32 ký tự ở production).

```bash
npm install
npm run dev            # Chạy máy chủ phát triển tại http://localhost:3000
npm run build          # Biên dịch bản production Next.js
npm start              # Khởi chạy bản production
npm run check          # Kiểm tra toàn diện: tsc ứng dụng + tsc database + unit tests + secrets:check
npm test               # Chạy bộ kiểm thử tự động (database/tests/*.test.ts)
npm run db:smoke       # Kiểm tra kết nối PostgreSQL, RAM cache và sự toàn vẹn bảng
npm run db:audit       # Kiểm toán khóa ngoại, ràng buộc, chỉ mục và mã trùng trên PostgreSQL
npm run db:dump        # Xuất 3 file SQL tổng hợp chuẩn tốc độ cao (--optimize-db để tối ưu index & ANALYZE)
npm run db:setup       # Khởi tạo CSDL mới từ 3 file SQL tổng hợp + tài khoản quản trị
```

---

## 2. Kiến trúc MVC & Phân lớp (Layered Architecture)

```
┌─────────────────────────────────────────────────────────────────────────┐
│ PRESENTATION / VIEW                                                     │
│ • Server Pages: src/app/(site)/**, src/app/(admin)/**                   │
│ • Client UI & 3D WebGL: src/components/** (KageTemple3DBackdrop 60fps)  │
│ • Formatters: src/lib/format.ts (formatTuition, computeAverageTuition)  │
└───────────────────────────────┬─────────────────────────────────────────┘
                                │ SSR gọi trực tiếp Service | Client gọi /api/*
                                ▼
┌─────────────────────────────────────────────────────────────────────────┐
│ HTTP CONTROLLERS & ROUTE HANDLERS                                       │
│ • Route Handlers mỏng (63/63 routes): src/app/api/**/route.ts           │
│ • Controllers (18 classes): src/controllers/**/*.controller.ts          │
│   (Đọc query/body, xác thực phiên, rateLimit, Cache-Control, HTTP JSON) │
└───────────────────────────────┬─────────────────────────────────────────┘
                                │ Chỉ gọi tầng Business / Service
                                ▼
┌─────────────────────────────────────────────────────────────────────────┐
│ BUSINESS / SERVICE & DOMAIN LAYER                                       │
│ • Domain & DTOs: src/domain/**, src/models/dtos.ts                      │
│ • Pure Business Engines & Services: src/services/**                     │
│   - program.filters.ts, program.service.ts, catalog.service.ts          │
│   - riasec.service.ts, onet-pearson.engine.ts, bigfive.service.ts       │
│   - school-comparison.engine.ts, major-comparison.engine.ts             │
│   - major-recommendation.service.ts, chatbot.service.ts                 │
└───────────────────────────────┬─────────────────────────────────────────┘
                                │ Chỉ truy cập qua interface repositories
                                ▼
┌─────────────────────────────────────────────────────────────────────────┐
│ DATA ACCESS LAYER & POSTGRESQL                                          │
│ • Repositories & RAM O(1) CatalogIndex: database/repositories/**        │
│ • Connection Pool & Atomic Transactions: database/client.ts             │
│ • PostgreSQL (35 bảng: 31 bảng trovio + 4 bảng trovio_chatbot)          │
└─────────────────────────────────────────────────────────────────────────┘
```

---

## 3. Các Phân hệ Nghiệp vụ Chính

| Phân hệ | Đường dẫn chính | Nghiệp vụ cốt lõi |
| :--- | :--- | :--- |
| **Trang chủ & Khung cảnh 3D** | `/` | Tìm kiếm nhanh trường/ngành, nhóm ngành nổi bật, cảnh nền 3D Three.js + GLSL shader tốc độ cao (tự dừng khi khuất màn hình qua `IntersectionObserver`). |
| **Danh mục Trường đại học & Cao đẳng** | `/truong`, `/truong/[slug]` | Lọc theo bậc đào tạo, khu vực, loại hình (`cong-lap`, `tu-thuc`, `quoc-te`), học phí trung bình năm (`hoc_phi_trung_binh`) và tra cứu chương trình tại trường. |
| **Danh mục Ngành đào tạo** | `/nganh`, `/nganh/[slug]` | Tra cứu mã ngành 7 chữ số Bộ GD&ĐT, nhóm ngành, tổ hợp môn, số trường đào tạo và định hướng nghề nghiệp. |
| **Tra cứu Chương trình & Điểm chuẩn** | `/chuong-trinh`, `/chuong-trinh/[slug]`, `/xu-huong-diem-chuan` | Lọc theo phương thức xét tuyển (`thpt`, `hocba` — thang điểm 30), tổ hợp môn, khu vực, học phí trung bình và biến động điểm chuẩn nhiều năm. |
| **So sánh Trường & So sánh Ngành** | `/so-sanh` | Đối chiếu trực tiếp tối đa 3 trường (7 chỉ số cốt lõi) hoặc 3 ngành học (hồ sơ 9 cột chuẩn + phân tích AI/deterministic fallback + độ khớp Holland RIASEC). |
| **Trắc nghiệm Hướng nghiệp** | `/trac-nghiem`, `/trac-nghiem/big-five` | **Holland RIASEC** (60 câu chuẩn O*NET Interest Profiler Short Form, tương quan Pearson 6 chiều với 923 nghề O*NET 31.0) & **Big Five OCEAN** (50 câu IPIP-BFM-50). |
| **Trợ lý Hỏi đáp AI** | `/tro-ly`, nút *Hỏi trợ lý AI* | Hybrid RAG kết hợp kho tri thức `trovio_chatbot` + dữ liệu danh mục đã xác minh + WusRouter LLM (hỗ trợ hỏi văn bản và ảnh chụp đề án). |
| **Trung tâm Hồ sơ Cá nhân** | `/ho-so` | Quản lý thông tin cá nhân, ảnh đại diện WebP, đổi email OTP, trường/ngành yêu thích, bảng so sánh đã lưu và lịch sử trắc nghiệm. |
| **Ủng hộ Dự án** | `/ung-ho`, `/ung-ho/lich-su` | Tạo mã QR chuyển khoản / VNPay / SePay webhook đối soát tự động và gửi thư tri ân. |
| **Quản trị Hệ thống** | `/quan-tri/*` | Quản trị danh mục trường – ngành – chương trình, nhập liệu hợp nhất CSV/XLSX, điểm chuẩn & học phí trung bình, người dùng, thông báo và giám sát Chatbot. |

---

## 4. Quy tắc Học phí Trung bình & Phương thức Xét tuyển

- **Phương thức xét tuyển chuẩn hóa**: Hệ thống tập trung vào 2 phương thức cốt lõi thang điểm 30 là **Điểm thi tốt nghiệp THPT (`thpt`)** và **Xét học bạ THPT (`hocba`)** (không tự suy diễn quy đổi chứng chỉ hay quy đổi chéo thang điểm khác).
- **Học phí trung bình (`hoc_phi_trung_binh` / `tuitionAvg`, đơn vị triệu đồng/năm)**:
  - Giá trị `0` hoặc `null` biểu diễn trạng thái *“Chưa có dữ liệu học phí”* (`hasTuitionData(tuitionAvg)` chỉ nhận `> 0`).
  - Khi tổng hợp học phí trung bình cấp trường hoặc cấp ngành (`computeAverageTuition` trong `src/lib/format.ts` và hàm SQL `tinh_hoc_phi_trung_binh_truong` / `tinh_hoc_phi_trung_binh_nganh`): dùng **trung bình gia quyền theo chỉ tiêu** khi mọi chương trình hợp lệ đều có `quota > 0`, ngược lại dùng **trung bình cộng số học** làm tròn 2 chữ số thập phân.
