# Kiến trúc MVC Phân Lớp — Trovio

Trovio được tổ chức theo mô hình **Modern Enterprise MVC + Service & Repository Layer** trên nền tảng Next.js App Router và PostgreSQL.

```text
View (Server Pages & Client Components)
  │
  ├── Server Read  ──────────────────────────► Service Layer ──► Repository ──► PostgreSQL
  │
  └── Client HTTP ─► Route Handler ─► Controller ─► Service Layer ──► Repository ──► PostgreSQL
```

## 1. Model Layer (`src/domain`, `src/models`, `database/repositories`)

- **`src/domain/*`**: Thực thể cốt lõi (Entities), Value Objects và thuật toán thuần TypeScript (tính điểm THPT/Học bạ/ĐGNL, Holland RIASEC, Big Five Mini-IPIP, khung năng lực O*NET®). Không phụ thuộc React, Next.js hay cơ sở dữ liệu.
- **`src/models/*`**: Tập hợp DTOs (`dtos.ts`) và barrel chuẩn hoá toàn bộ kiểu dữ liệu truyền tải giữa các tầng.
- **`database/repositories/*` & `database/client.ts`**: Tầng truy xuất dữ liệu PostgreSQL duy nhất (Connection Pool, Transaction, SQL).

## 2. Service Layer (`src/services/*`)

- Chứa toàn bộ nghiệp vụ ứng dụng (Use-Cases), Read-Models cho trang (`quizPageService`, `catalogService`, `programService`, `recommendationService`), gửi thư SMTP (`mailer.ts`, `email-templates.ts`) và đối soát thanh toán (`donation.service.ts`).
- Không phụ thuộc vào `NextRequest`, `NextResponse` hay thành phần giao diện React.

## 3. Controller Layer (`src/app/api/**/route.ts`, `src/controllers/*`)

- **`src/app/api/**/route.ts`**: Điểm tiếp nhận định tuyến HTTP mỏng, chuyển tiếp trực tiếp vào Controller tương ứng.
- **`src/controllers/*`**: Skinny Controllers — xác thực phiên (`requireUser` / `requireAdmin`), giới hạn tần suất (`rateLimit`), chuẩn hoá dữ liệu đầu vào và uỷ quyền xử lý cho `src/services/*`. Không bao giờ chứa truy vấn SQL hoặc gọi trực tiếp Repository.

## 4. View Layer (`src/app/(site)`, `src/app/(admin)`, `src/components`)

- **Server Pages (`page.tsx`)**: Chỉ nhận Read-Model đã chuẩn bị sẵn từ `src/services/*` và truyền xuống UI. Tuyệt đối không import `@database/*`.
- **Reusable UI Components (`src/components/*`)**: Chia theo miền chức năng (`ui`, `layout`, `home`, `about`, `quiz`, `catalog`, `program`, `school`, `donate`, `admin`), ưu tiên tái sử dụng và không lặp mã giao diện.
