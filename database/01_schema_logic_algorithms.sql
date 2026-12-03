-- ==========================================================================
-- FILE 1/3: SCHEMA DDL, THUẬT TOÁN SQL & CHỈ MỤC TỐC ĐỘ CAO
-- Xuất bản: 2026-12-01T07:49:08.965Z
-- Chạy file này ĐẦU TIÊN để khởi tạo cấu trúc 37+ bảng, View, Trigger & Index
-- ==========================================================================

CREATE SCHEMA IF NOT EXISTS trovio;
SET search_path TO trovio, public;

-- =====================================================================================================
-- TROVIO — Lược đồ cơ sở dữ liệu quan hệ (PostgreSQL 14+)
-- Chuẩn hoá theo mã nguồn hiện tại: src/domain/types.ts, src/services/*,
-- database/repositories/json-file.ts (DB_VERSION = 8). Mỗi bảng ghi rõ kiểu dữ liệu TypeScript tương ứng.
--
-- Nguyên tắc:
--   • Khoá chính dạng TEXT giữ đúng mã đang dùng trong code (VD 'neu', 'ke-toan', 'neu-ke-toan', 'u-001')
--     để nhập dữ liệu từ bản JSON sang không phải đổi mã. Bảng phát sinh nhiều dùng BIGINT IDENTITY.
--   • Dạng chuẩn 3 (3NF): mảng/đối tượng lồng trong JSON được tách thành bảng con
--     (VD Program.combos → program_combos, Program.cutoffs + altCutoffs → program_cutoffs).
--   • Ràng buộc nghiệp vụ đặt ngay trong CSDL (CHECK, trigger) khớp với kiểm tra ở service:
--     điểm môn 0–10, thang điểm theo phương thức, tối đa 3 nhóm Holland/ngành…
--   • "Xoá" trường/ngành/chương trình ở trang quản trị là TẠM ẨN (cột hidden), không xoá dòng.
--
-- Khởi tạo/cập nhật: npm run db:migrate (schema nền + toàn bộ migration).
-- Database mới: sau migration, có thể nạp database/seed.sql (chỉ dữ liệu tham chiếu).
-- Migration tăng dần nằm trong database/migrations/ và được database/scripts/migrate-pg.ts áp dụng.
-- =====================================================================================================

BEGIN;

CREATE SCHEMA IF NOT EXISTS trovio;
SET search_path TO trovio, public;

-- Cập nhật cột updated_at tự động
CREATE OR REPLACE FUNCTION touch_updated_at() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END $$;

-- =====================================================================================================
-- 1. DANH MỤC THAM CHIẾU (lookup) — giá trị cố định trong code, nạp bằng seed-reference.sql
-- =====================================================================================================

-- Region = 'bac' | 'trung' | 'nam'  (miền của trường, bộ lọc khu vực)
CREATE TABLE regions (
  code        TEXT PRIMARY KEY CHECK (code IN ('bac', 'trung', 'nam')),
  name        TEXT NOT NULL
);

-- PriorityRegion — khu vực ưu tiên của thí sinh (KHÁC với miền của trường) · PRIORITY_REGION_POINTS
CREATE TABLE priority_regions (
  code        TEXT PRIMARY KEY CHECK (code IN ('KV1', 'KV2-NT', 'KV2', 'KV3')),
  name        TEXT NOT NULL,
  points      NUMERIC(4, 2) NOT NULL CHECK (points BETWEEN 0 AND 1)
);

-- PriorityGroup — nhóm đối tượng ưu tiên · PRIORITY_GROUP_POINTS
CREATE TABLE priority_groups (
  code        TEXT PRIMARY KEY CHECK (code IN ('none', 'UT1', 'UT2')),
  name        TEXT NOT NULL,
  points      NUMERIC(4, 2) NOT NULL CHECK (points BETWEEN 0 AND 2)
);

-- AdmissionMethodKey + ADMISSION_METHODS (thang điểm, hệ số quy đổi ưu tiên)
CREATE TABLE admission_methods (
  code        TEXT PRIMARY KEY CHECK (code IN ('thpt', 'hocba', 'dgnl-hn', 'dgnl-hcm', 'tsa')),
  name        TEXT NOT NULL,
  short_name  TEXT NOT NULL,
  max_score   NUMERIC(7, 2) NOT NULL CHECK (max_score > 0),
  factor      NUMERIC(6, 2) NOT NULL CHECK (factor > 0),        -- hệ số quy đổi điểm ưu tiên & ngưỡng theo thang 30
  decimals    SMALLINT NOT NULL CHECK (decimals BETWEEN 0 AND 2),
  needs_combo BOOLEAN NOT NULL                                    -- true: cần tổ hợp 3 môn (THPT, học bạ)
);

-- Subject (môn học)
CREATE TABLE subjects (
  id          TEXT PRIMARY KEY,                                   -- 'toan', 'ly', 'anh'…
  name        TEXT NOT NULL,
  short_name  TEXT NOT NULL
);

-- Combo (tổ hợp xét tuyển) + Combo.subjects[3]
CREATE TABLE combos (
  code        TEXT PRIMARY KEY CHECK (code ~ '^[A-Z][0-9]{2}$')   -- 'A00', 'D01'…
);

CREATE TABLE combo_subjects (
  combo_code  TEXT NOT NULL REFERENCES combos (code) ON DELETE CASCADE,
  position    SMALLINT NOT NULL CHECK (position BETWEEN 1 AND 3),
  subject_id  TEXT NOT NULL REFERENCES subjects (id),
  PRIMARY KEY (combo_code, position),
  UNIQUE (combo_code, subject_id)
);

-- Vai trò hệ thống (code: User.admin, User.moderator, User.schoolStaff.status = 'approved')
CREATE TABLE system_roles (
  code        TEXT PRIMARY KEY CHECK (code IN ('admin', 'moderator', 'school_staff')),
  name        TEXT NOT NULL,
  description TEXT NOT NULL
);

-- =====================================================================================================
-- 2. DANH MỤC TUYỂN SINH: nhóm ngành, trường, ngành, chương trình (truong_nganh)
-- =====================================================================================================

-- MajorGroup
CREATE TABLE major_groups (
  id          TEXT PRIMARY KEY,                                   -- 'cntt', 'kinh-te'…
  slug        TEXT NOT NULL UNIQUE,
  name        TEXT NOT NULL,
  icon        TEXT NOT NULL,
  tone        TEXT NOT NULL CHECK (tone IN ('primary', 'accent', 'success', 'danger', 'pink', 'teal', 'violet', 'slate')),
  description TEXT NOT NULL DEFAULT '' CHECK (length(description) <= 320),
  position    SMALLINT NOT NULL DEFAULT 0 CHECK (position >= 0),
  featured    BOOLEAN NOT NULL DEFAULT true,
  hidden      BOOLEAN NOT NULL DEFAULT false,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX major_groups_public_order_idx ON major_groups (featured DESC, position, name) WHERE NOT hidden;
CREATE TRIGGER major_groups_touch BEFORE UPDATE ON major_groups FOR EACH ROW EXECUTE FUNCTION touch_updated_at();

-- School (+ SchoolOverrides/customSchools của bản JSON gộp vào đây)
CREATE TABLE schools (
  id            TEXT PRIMARY KEY,                                 -- 'neu', 'hust'…
  slug          TEXT NOT NULL UNIQUE,
  code          TEXT NOT NULL UNIQUE,                             -- mã trường: 'KHA', 'BKA'…
  name          TEXT NOT NULL,
  short_name    TEXT NOT NULL,
  type          TEXT NOT NULL CHECK (type IN ('cong-lap', 'tu-thuc', 'quoc-te')),
  region_code   TEXT NOT NULL REFERENCES regions (code),
  city          TEXT NOT NULL,
  founded       SMALLINT CHECK (founded BETWEEN 1800 AND 2100),
  students      INTEGER CHECK (students >= 0),
  highlight     TEXT NOT NULL DEFAULT '',
  website       TEXT NOT NULL DEFAULT '' CHECK (website = '' OR website ~ '^https?://'),
  logo_url      TEXT CHECK (logo_url IS NULL OR logo_url ~ '^https://'),
  cover_url     TEXT CHECK (cover_url IS NULL OR cover_url ~ '^https://'),
  description   TEXT NOT NULL DEFAULT '',
  scholarships  TEXT NOT NULL DEFAULT '',
  hidden        BOOLEAN NOT NULL DEFAULT false,                   -- quản trị viên tạm ẩn
  is_custom     BOOLEAN NOT NULL DEFAULT false,                   -- do quản trị viên thêm
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX schools_region_idx ON schools (region_code) WHERE NOT hidden;
CREATE TRIGGER schools_touch BEFORE UPDATE ON schools FOR EACH ROW EXECUTE FUNCTION touch_updated_at();

-- School.campuses[] (A02 "Trường & Cơ sở")
CREATE TABLE school_campuses (
  id          BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  school_id   TEXT NOT NULL REFERENCES schools (id) ON DELETE CASCADE,
  name        TEXT NOT NULL,
  position    SMALLINT NOT NULL DEFAULT 0,
  UNIQUE (school_id, name)
);

-- Major
CREATE TABLE majors (
  id          TEXT PRIMARY KEY,                                   -- 'ke-toan'…
  slug        TEXT NOT NULL UNIQUE,
  code        TEXT NOT NULL CHECK (code ~ '^[0-9]{7}[A-Za-z0-9_]*$'),          -- mã ngành 7 số + hậu tố (A03)
  name        TEXT NOT NULL,
  group_id    TEXT NOT NULL REFERENCES major_groups (id),
  summary     TEXT NOT NULL DEFAULT '',
  description TEXT NOT NULL DEFAULT '',
  hidden      BOOLEAN NOT NULL DEFAULT false,                     -- ngành mới = "Chờ duyệt" (ẩn) tới khi duyệt
  is_custom   BOOLEAN NOT NULL DEFAULT false,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX majors_group_idx ON majors (group_id);
CREATE UNIQUE INDEX majors_code_uq ON majors (code);
CREATE TRIGGER majors_touch BEFORE UPDATE ON majors FOR EACH ROW EXECUTE FUNCTION touch_updated_at();

-- Program (chương trình đào tạo = ngành × trường; ERD cũ gọi là truong_nganh)
CREATE TABLE programs (
  id                   TEXT PRIMARY KEY,                          -- 'neu-ke-toan'…
  slug                 TEXT NOT NULL UNIQUE,
  school_id            TEXT NOT NULL REFERENCES schools (id),
  major_id             TEXT NOT NULL REFERENCES majors (id),
  name                 TEXT NOT NULL,
  admission_code       TEXT NOT NULL,                             -- mã xét tuyển: 'KT01'…
  training_type        TEXT NOT NULL CHECK (training_type IN ('Chính quy', 'Chất lượng cao', 'Tiên tiến', 'Quốc tế')),
  campus               TEXT NOT NULL DEFAULT '',
  tuition_min          NUMERIC(8, 2) NOT NULL CHECK (tuition_min >= 0), -- triệu đồng/năm
  tuition_max          NUMERIC(8, 2) NOT NULL,
  duration_years       NUMERIC(3, 1) NOT NULL CHECK (duration_years BETWEEN 1 AND 8),
  quota                INTEGER NOT NULL CHECK (quota >= 0),       -- chỉ tiêu
  competition          TEXT NOT NULL CHECK (competition IN ('Cao', 'Trung bình', 'Thấp')),
  overview             TEXT NOT NULL DEFAULT '',
  data_updated         TEXT NOT NULL CHECK (data_updated ~ '^[0-9]{4}-[0-9]{2}$'), -- Program.updatedAt 'YYYY-MM'
  source               TEXT NOT NULL DEFAULT '',                  -- mô tả nguồn
  source_url           TEXT CHECK (source_url IS NULL OR source_url ~ '^https://'),
  source_checked_at    DATE,
  source_note          TEXT,
  admin_verified_at    DATE,                                      -- A05 "Xác minh hàng loạt"
  school_verified_at   DATE,                                      -- trường xác nhận (hiệu lực 12 tháng)
  school_verified_note TEXT,
  hidden               BOOLEAN NOT NULL DEFAULT false,
  is_custom            BOOLEAN NOT NULL DEFAULT false,
  created_at           TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at           TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (tuition_max >= tuition_min),
  UNIQUE (school_id, admission_code)
);
CREATE INDEX programs_school_idx ON programs (school_id) WHERE NOT hidden;
CREATE INDEX programs_major_idx ON programs (major_id) WHERE NOT hidden;
CREATE TRIGGER programs_touch BEFORE UPDATE ON programs FOR EACH ROW EXECUTE FUNCTION touch_updated_at();

-- Program.combos[] — tổ hợp chương trình xét
CREATE TABLE program_combos (
  program_id  TEXT NOT NULL REFERENCES programs (id) ON DELETE CASCADE,
  combo_code  TEXT NOT NULL REFERENCES combos (code),
  PRIMARY KEY (program_id, combo_code)
);

-- Program.methods[] (AdmissionMethod) — phương thức xét tuyển hiển thị ở trang chương trình
CREATE TABLE program_admission_methods (
  id          BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  program_id  TEXT NOT NULL REFERENCES programs (id) ON DELETE CASCADE,
  method_code TEXT REFERENCES admission_methods (code),            -- NULL = phương thức khác (xét tuyển thẳng, chứng chỉ…)
  name        TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  requirement TEXT NOT NULL DEFAULT '',
  tag         TEXT NOT NULL DEFAULT '',
  position    SMALLINT NOT NULL DEFAULT 0
);
CREATE UNIQUE INDEX program_admission_methods_uq ON program_admission_methods (program_id, method_code) WHERE method_code IS NOT NULL;

-- Program.cutoffs[] (THPT, nhiều năm) + Program.altCutoffs[] (học bạ/ĐGNL) — gộp một bảng theo phương thức
CREATE TABLE program_cutoffs (
  program_id   TEXT NOT NULL REFERENCES programs (id) ON DELETE CASCADE,
  method_code  TEXT NOT NULL REFERENCES admission_methods (code),
  year         SMALLINT NOT NULL CHECK (year BETWEEN 2000 AND 2100),
  score        NUMERIC(7, 2) NOT NULL CHECK (score > 0),
  is_estimated BOOLEAN NOT NULL DEFAULT false,                    -- MethodCutoff.estimated: số ước tính, chưa phải trường công bố
  PRIMARY KEY (program_id, method_code, year)
);
CREATE INDEX program_cutoffs_year_idx ON program_cutoffs (method_code, year);

-- Điểm chuẩn không vượt thang của phương thức (30 / 150 / 1200)
CREATE OR REPLACE FUNCTION check_cutoff_scale() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE m NUMERIC;
BEGIN
  SELECT max_score INTO m FROM admission_methods WHERE code = NEW.method_code;
  IF NEW.score > m THEN
    RAISE EXCEPTION 'Điểm chuẩn % vượt thang % của phương thức %', NEW.score, m, NEW.method_code;
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER program_cutoffs_scale BEFORE INSERT OR UPDATE ON program_cutoffs FOR EACH ROW EXECUTE FUNCTION check_cutoff_scale();

-- Program.verifiedFields — trường xác nhận từng nhóm số liệu trên Cổng trường
CREATE TABLE program_verified_fields (
  program_id  TEXT NOT NULL REFERENCES programs (id) ON DELETE CASCADE,
  field       TEXT NOT NULL CHECK (field IN ('cutoff', 'tuition', 'quota', 'combos')),
  verified_at DATE NOT NULL,
  PRIMARY KEY (program_id, field)
);

-- =====================================================================================================
-- 3. TÀI KHOẢN & PHÂN QUYỀN
-- =====================================================================================================

-- User (mật khẩu chỉ lưu băm scrypt; OTP email lưu băm)
CREATE TABLE users (
  id                 TEXT PRIMARY KEY,
  email              TEXT NOT NULL CHECK (email = lower(email) AND email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  name               TEXT NOT NULL CHECK (length(name) BETWEEN 1 AND 80),
  avatar_url         TEXT,
  password_hash      TEXT,                                        -- NULL khi chỉ đăng nhập Google
  google_id          TEXT UNIQUE,
  verified           BOOLEAN NOT NULL DEFAULT false,              -- đã xác thực email
  locked             BOOLEAN NOT NULL DEFAULT false,              -- khoá do sai mật khẩu 5 lần
  disabled           BOOLEAN NOT NULL DEFAULT false,              -- quản trị viên khoá (A08)
  failed_attempts    SMALLINT NOT NULL DEFAULT 0 CHECK (failed_attempts >= 0),
  session_version    INTEGER NOT NULL DEFAULT 0,                  -- tăng lên → đăng xuất mọi thiết bị
  email_otp_hash     TEXT,
  email_otp_expires  TIMESTAMPTZ,
  -- Hồ sơ onboarding (đều tuỳ chọn). Không thu giới tính / ngày sinh.
  user_role          TEXT CHECK (user_role IN ('student', 'parent', 'teacher', 'school')),
  grad_year          SMALLINT CHECK (grad_year BETWEEN 2000 AND 2100),
  province           TEXT,
  under16            BOOLEAN NOT NULL DEFAULT false,
  parent_consent     BOOLEAN NOT NULL DEFAULT false,
  onboarded          BOOLEAN NOT NULL DEFAULT false,
  last_login_at      TIMESTAMPTZ,
  data_updated_at    TIMESTAMPTZ,                                 -- UserData.updatedAt (đồng bộ đa thiết bị)
  created_at         TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (NOT under16 OR parent_consent)
);
CREATE UNIQUE INDEX users_email_uq ON users (email);

-- Vai trò hệ thống của tài khoản (admin, moderator). Cán bộ tuyển sinh dùng bảng school_staff.
CREATE TABLE user_system_roles (
  user_id     TEXT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  role_code   TEXT NOT NULL REFERENCES system_roles (code),
  granted_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  granted_by  TEXT REFERENCES users (id) ON DELETE SET NULL,
  PRIMARY KEY (user_id, role_code)
);

-- User.schoolStaff — cán bộ tuyển sinh (C5 Cổng trường), quản trị viên duyệt
CREATE TABLE school_staff (
  user_id      TEXT PRIMARY KEY REFERENCES users (id) ON DELETE CASCADE,
  school_id    TEXT NOT NULL REFERENCES schools (id),
  status       TEXT NOT NULL CHECK (status IN ('pending', 'approved', 'rejected')),
  requested_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  reviewed_at  TIMESTAMPTZ,
  reviewed_by  TEXT REFERENCES users (id) ON DELETE SET NULL
);
CREATE INDEX school_staff_school_idx ON school_staff (school_id) WHERE status = 'approved';

-- Phiên đăng nhập (cookie phiên ký HMAC; bảng này dùng khi chuyển sang lưu phiên phía server)
CREATE TABLE user_sessions (
  id          TEXT PRIMARY KEY,
  user_id     TEXT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  version     INTEGER NOT NULL,                                   -- phải bằng users.session_version
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  expires_at  TIMESTAMPTZ NOT NULL,                               -- SESSION_MAX_AGE = 7 ngày
  CHECK (expires_at > created_at)
);
CREATE INDEX user_sessions_user_idx ON user_sessions (user_id);

-- =====================================================================================================
-- 4. DỮ LIỆU CÁ NHÂN ĐỒNG BỘ THEO TÀI KHOẢN (UserData) — khách lưu localStorage, đăng nhập thì gộp vào đây
-- =====================================================================================================

-- StoredProfile (ScoreProfile + AdmissionScore) — hồ sơ điểm, 1 bản/tài khoản
CREATE TABLE score_profiles (
  user_id          TEXT PRIMARY KEY REFERENCES users (id) ON DELETE CASCADE,
  method_code      TEXT NOT NULL DEFAULT 'thpt' REFERENCES admission_methods (code),
  combo_code       TEXT REFERENCES combos (code),                 -- NULL với ĐGNL
  priority_region  TEXT NOT NULL REFERENCES priority_regions (code),
  priority_group   TEXT NOT NULL REFERENCES priority_groups (code),
  budget_max       NUMERIC(8, 2) CHECK (budget_max > 0),          -- triệu/năm, NULL = không giới hạn
  -- AdmissionScore (kết quả tính, lưu lại để so sánh nhanh)
  raw_total        NUMERIC(7, 2) NOT NULL CHECK (raw_total >= 0),
  priority_points  NUMERIC(6, 2) NOT NULL CHECK (priority_points >= 0),
  priority_applied NUMERIC(6, 2) NOT NULL CHECK (priority_applied >= 0),
  total            NUMERIC(7, 2) NOT NULL CHECK (total >= 0),
  reduced          BOOLEAN NOT NULL,                              -- tổng ≥ 22,5 → điểm ưu tiên giảm dần
  updated_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (total <= raw_total + priority_points)
);

-- ScoreProfile.scores — điểm từng môn (thang 10)
CREATE TABLE score_profile_subjects (
  user_id     TEXT NOT NULL REFERENCES score_profiles (user_id) ON DELETE CASCADE,
  subject_id  TEXT NOT NULL REFERENCES subjects (id),
  score       NUMERIC(4, 2) NOT NULL CHECK (score BETWEEN 0 AND 10),
  PRIMARY KEY (user_id, subject_id)
);

-- ScoreProfile.regions[] / schoolTypes[] / groupIds[] — điều kiện tìm kiếm đã lưu
CREATE TABLE score_profile_regions (
  user_id     TEXT NOT NULL REFERENCES score_profiles (user_id) ON DELETE CASCADE,
  region_code TEXT NOT NULL REFERENCES regions (code),
  PRIMARY KEY (user_id, region_code)
);

CREATE TABLE score_profile_school_types (
  user_id     TEXT NOT NULL REFERENCES score_profiles (user_id) ON DELETE CASCADE,
  school_type TEXT NOT NULL CHECK (school_type IN ('cong-lap', 'tu-thuc', 'quoc-te')),
  PRIMARY KEY (user_id, school_type)
);

CREATE TABLE score_profile_major_groups (
  user_id     TEXT NOT NULL REFERENCES score_profiles (user_id) ON DELETE CASCADE,
  group_id    TEXT NOT NULL REFERENCES major_groups (id),
  PRIMARY KEY (user_id, group_id)
);

-- UserData.saved[] — chương trình đã lưu (tối đa 200, có thứ tự)
CREATE TABLE saved_programs (
  user_id     TEXT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  program_id  TEXT NOT NULL REFERENCES programs (id) ON DELETE CASCADE,
  position    SMALLINT NOT NULL CHECK (position BETWEEN 0 AND 199),
  saved_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, program_id),
  UNIQUE (user_id, position) DEFERRABLE INITIALLY DEFERRED
);

-- UserData.wishlist[] (WishlistItem) — nguyện vọng dự kiến, thứ tự = thứ tự nguyện vọng (tối đa 50)
-- Mục nguyện vọng luôn nằm trong danh sách đã lưu (mergeUserData) → khoá ngoại tới saved_programs.
CREATE TABLE wishlist_items (
  user_id     TEXT NOT NULL,
  program_id  TEXT NOT NULL,
  position    SMALLINT NOT NULL CHECK (position BETWEEN 0 AND 49),
  note        VARCHAR(300) NOT NULL DEFAULT '',
  PRIMARY KEY (user_id, program_id),
  UNIQUE (user_id, position) DEFERRABLE INITIALLY DEFERRED,
  FOREIGN KEY (user_id, program_id) REFERENCES saved_programs (user_id, program_id) ON DELETE CASCADE
);

-- Goal — mục tiêu đặt qua hội thoại (/muc-tieu)
CREATE TABLE goals (
  user_id        TEXT PRIMARY KEY REFERENCES users (id) ON DELETE CASCADE,
  major_id       TEXT REFERENCES majors (id) ON DELETE SET NULL,
  method_code    TEXT NOT NULL DEFAULT 'thpt' REFERENCES admission_methods (code),
  combo_code     TEXT REFERENCES combos (code),
  target_score   NUMERIC(7, 2) CHECK (target_score > 0),
  ref_program_id TEXT REFERENCES programs (id) ON DELETE SET NULL,
  budget_max     NUMERIC(8, 2) CHECK (budget_max > 0),
  updated_at     TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE goal_regions (
  user_id     TEXT NOT NULL REFERENCES goals (user_id) ON DELETE CASCADE,
  region_code TEXT NOT NULL REFERENCES regions (code),
  PRIMARY KEY (user_id, region_code)
);

-- =====================================================================================================
-- 9. CỘNG ĐỒNG: hỏi đáp sinh viên
-- =====================================================================================================

-- QaQuestion — hỏi đáp sinh viên theo chương trình
CREATE TABLE qa_questions (
  id          TEXT PRIMARY KEY,
  program_id  TEXT NOT NULL REFERENCES programs (id) ON DELETE CASCADE,
  user_id     TEXT REFERENCES users (id) ON DELETE SET NULL,
  text        TEXT NOT NULL CHECK (length(text) BETWEEN 10 AND 500),
  status      TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  is_demo     BOOLEAN NOT NULL DEFAULT false,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX qa_questions_program_idx ON qa_questions (program_id, status);

-- QaAnswer — sinh viên trả lời (xác thực bằng email đuôi trường)
CREATE TABLE qa_answers (
  id            TEXT PRIMARY KEY,
  question_id   TEXT NOT NULL REFERENCES qa_questions (id) ON DELETE CASCADE,
  user_id       TEXT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  display_name  TEXT NOT NULL,
  school_domain TEXT NOT NULL,                                    -- 'st.neu.edu.vn'
  text          TEXT NOT NULL CHECK (length(text) BETWEEN 10 AND 1500),
  status        TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE qa_answer_helpful_votes (
  answer_id   TEXT NOT NULL REFERENCES qa_answers (id) ON DELETE CASCADE,
  user_id     TEXT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  PRIMARY KEY (answer_id, user_id)
);

CREATE TABLE qa_answer_reports (
  answer_id   TEXT NOT NULL REFERENCES qa_answers (id) ON DELETE CASCADE,
  user_id     TEXT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  reported_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (answer_id, user_id)
);

-- =====================================================================================================
-- 10. CHIA SẺ VỚI PHỤ HUYNH & LỚP CỦA GIÁO VIÊN
-- =====================================================================================================

-- Share — link chỉ xem (id ngẫu nhiên 144 bit là phần bí mật trên URL)
CREATE TABLE shares (
  id          TEXT PRIMARY KEY CHECK (length(id) >= 24),
  user_id     TEXT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  show_notes  BOOLEAN NOT NULL DEFAULT true,
  show_score  BOOLEAN NOT NULL DEFAULT true,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  expires_at  TIMESTAMPTZ NOT NULL,
  revoked_at  TIMESTAMPTZ,
  CHECK (expires_at > created_at)
);
CREATE INDEX shares_user_idx ON shares (user_id);

-- ShareComment — phụ huynh góp ý (tối đa 30/link)
CREATE TABLE share_comments (
  id          TEXT PRIMARY KEY,
  share_id    TEXT NOT NULL REFERENCES shares (id) ON DELETE CASCADE,
  owner_id    TEXT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  name        VARCHAR(40) NOT NULL,
  message     VARCHAR(500) NOT NULL,
  program_id  TEXT REFERENCES programs (id) ON DELETE SET NULL,
  is_read     BOOLEAN NOT NULL DEFAULT false,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- =====================================================================================================
-- 11. VẬN HÀNH & QUẢN TRỊ: thông báo, nhật ký, nhập liệu, cổng trường, chatbot, thống kê
-- =====================================================================================================

-- AppNotification — chuông thông báo
CREATE TABLE notifications (
  id          TEXT PRIMARY KEY,
  user_id     TEXT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  kind        TEXT NOT NULL CHECK (kind IN ('supplementary', 'qa-answer', 'school-submission')),
  title       TEXT NOT NULL,
  body        TEXT NOT NULL,
  href        TEXT CHECK (href IS NULL OR href ~ '^/'),           -- chỉ đường dẫn nội bộ
  is_read     BOOLEAN NOT NULL DEFAULT false,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX notifications_user_idx ON notifications (user_id, is_read, created_at DESC);

-- AuditEntry — nhật ký thay đổi (ai, lúc nào, đối tượng nào, trước → sau)
CREATE TABLE audit_logs (
  id          TEXT PRIMARY KEY,
  at          TIMESTAMPTZ NOT NULL DEFAULT now(),
  actor_id    TEXT REFERENCES users (id) ON DELETE SET NULL,
  actor_email TEXT NOT NULL,                                      -- giữ lại kể cả khi tài khoản bị xoá
  target_type TEXT NOT NULL DEFAULT 'program' CHECK (target_type IN ('program', 'qa', 'chat-alias', 'school', 'major', 'import', 'user', 'school-submission')),
  target_id   TEXT NOT NULL,                                      -- AuditEntry.programId (id đối tượng)
  action      TEXT NOT NULL CHECK (action IN ('update', 'verify', 'reset', 'approve', 'reject', 'delete', 'create'))
);
CREATE INDEX audit_logs_target_idx ON audit_logs (target_type, target_id, at DESC);
CREATE INDEX audit_logs_at_idx ON audit_logs (at DESC);

-- AuditEntry.changes[]
CREATE TABLE audit_changes (
  audit_id     TEXT NOT NULL REFERENCES audit_logs (id) ON DELETE CASCADE,
  position     SMALLINT NOT NULL,
  field        TEXT NOT NULL,
  before_value TEXT NOT NULL DEFAULT '',
  after_value  TEXT NOT NULL DEFAULT '',
  PRIMARY KEY (audit_id, position)
);

-- ImportBatch — A07 lô nhập CSV/XLSX
CREATE TABLE import_batches (
  id          TEXT PRIMARY KEY,
  file_name   TEXT NOT NULL,
  by_id       TEXT REFERENCES users (id) ON DELETE SET NULL,
  by_name     TEXT NOT NULL,
  at          TIMESTAMPTZ NOT NULL DEFAULT now(),
  valid_rows  INTEGER NOT NULL CHECK (valid_rows >= 0),
  error_rows  INTEGER NOT NULL CHECK (error_rows >= 0),
  warning_rows INTEGER NOT NULL CHECK (warning_rows >= 0),
  created_rows INTEGER NOT NULL CHECK (created_rows >= 0),
  updated_rows INTEGER NOT NULL CHECK (updated_rows >= 0)
);

-- SchoolSubmission — bản sửa cán bộ tuyển sinh gửi, quản trị viên duyệt
CREATE TABLE school_submissions (
  id           TEXT PRIMARY KEY,
  school_id    TEXT NOT NULL REFERENCES schools (id) ON DELETE CASCADE,
  program_id   TEXT NOT NULL REFERENCES programs (id) ON DELETE CASCADE,
  user_id      TEXT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  field        TEXT NOT NULL CHECK (field IN ('cutoff', 'tuition', 'quota', 'combos')),
  current_value TEXT NOT NULL,
  proposed_value TEXT NOT NULL,
  evidence_url TEXT NOT NULL CHECK (evidence_url ~ '^https://'),
  note         TEXT NOT NULL DEFAULT '',
  status       TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  admin_note   TEXT,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  resolved_at  TIMESTAMPTZ,
  resolved_by  TEXT REFERENCES users (id) ON DELETE SET NULL,
  CHECK ((status = 'pending') = (resolved_at IS NULL))
);
CREATE INDEX school_submissions_pending_idx ON school_submissions (status, created_at) WHERE status = 'pending';

-- ChatAlias — từ khoá chatbot do quản trị viên thêm (trỏ tới ngành hoặc trường)
CREATE TABLE chat_aliases (
  id          TEXT PRIMARY KEY,
  alias       TEXT NOT NULL,
  label       TEXT NOT NULL,
  kind        TEXT NOT NULL CHECK (kind IN ('major', 'school')),
  target_id   TEXT NOT NULL,                                      -- majors.id hoặc schools.id (kiểm tra bằng trigger)
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_by  TEXT REFERENCES users (id) ON DELETE SET NULL,
  UNIQUE (alias)
);

CREATE OR REPLACE FUNCTION check_chat_alias_target() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.kind = 'major' AND NOT EXISTS (SELECT 1 FROM majors WHERE id = NEW.target_id) THEN
    RAISE EXCEPTION 'Ngành % không tồn tại', NEW.target_id;
  ELSIF NEW.kind = 'school' AND NOT EXISTS (SELECT 1 FROM schools WHERE id = NEW.target_id) THEN
    RAISE EXCEPTION 'Trường % không tồn tại', NEW.target_id;
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER chat_aliases_target BEFORE INSERT OR UPDATE ON chat_aliases FOR EACH ROW EXECUTE FUNCTION check_chat_alias_target();

-- ChatLog — câu hỏi trợ lý (không lưu tài khoản)
CREATE TABLE chat_logs (
  id          TEXT PRIMARY KEY,
  at          TIMESTAMPTZ NOT NULL DEFAULT now(),
  question    VARCHAR(500) NOT NULL,
  intent      TEXT NOT NULL,
  kind        TEXT NOT NULL CHECK (kind IN ('answer', 'refusal', 'clarify', 'unknown')),
  helpful     BOOLEAN
);
CREATE INDEX chat_logs_at_idx ON chat_logs (at DESC);

-- analytics — phễu hành vi ẩn danh: mỗi mã trình duyệt tính 1 lần/sự kiện/ngày, tự xoá sau 365 ngày
CREATE TABLE analytics_events (
  day         DATE NOT NULL,
  event       TEXT NOT NULL CHECK (event IN ('visit', 'score_saved', 'program_saved', 'wishlist_added', 'share_created', 'chat_asked')),
  anon_id     TEXT NOT NULL CHECK (length(anon_id) BETWEEN 16 AND 64),
  PRIMARY KEY (day, event, anon_id)
);

-- SusResponse — khảo sát SUS 10 câu (thang 1–5), điểm 0–100
CREATE TABLE sus_responses (
  id          TEXT PRIMARY KEY,
  at          TIMESTAMPTZ NOT NULL DEFAULT now(),
  q1  SMALLINT NOT NULL CHECK (q1 BETWEEN 1 AND 5),
  q2  SMALLINT NOT NULL CHECK (q2 BETWEEN 1 AND 5),
  q3  SMALLINT NOT NULL CHECK (q3 BETWEEN 1 AND 5),
  q4  SMALLINT NOT NULL CHECK (q4 BETWEEN 1 AND 5),
  q5  SMALLINT NOT NULL CHECK (q5 BETWEEN 1 AND 5),
  q6  SMALLINT NOT NULL CHECK (q6 BETWEEN 1 AND 5),
  q7  SMALLINT NOT NULL CHECK (q7 BETWEEN 1 AND 5),
  q8  SMALLINT NOT NULL CHECK (q8 BETWEEN 1 AND 5),
  q9  SMALLINT NOT NULL CHECK (q9 BETWEEN 1 AND 5),
  q10 SMALLINT NOT NULL CHECK (q10 BETWEEN 1 AND 5),
  score       NUMERIC(5, 2) GENERATED ALWAYS AS (
                ((q1 - 1) + (5 - q2) + (q3 - 1) + (5 - q4) + (q5 - 1) + (5 - q6) + (q7 - 1) + (5 - q8) + (q9 - 1) + (5 - q10)) * 2.5
              ) STORED,
  role        TEXT,
  comment     VARCHAR(1000)
);

-- =====================================================================================================
-- 12. HÀM & VIEW nghiệp vụ (khớp services/scoring.service.ts, recommendation.service.ts)
-- =====================================================================================================

-- computeAdmissionScore: tổng 3 môn + điểm ưu tiên; tổng ≥ 22,5 (quy đổi theo thang) → ưu tiên giảm dần
CREATE OR REPLACE FUNCTION admission_score(p_raw NUMERIC, p_region TEXT, p_group TEXT, p_method TEXT DEFAULT 'thpt')
RETURNS TABLE (raw_total NUMERIC, priority_points NUMERIC, priority_applied NUMERIC, total NUMERIC, reduced BOOLEAN)
LANGUAGE sql STABLE AS $$
  WITH m AS (SELECT max_score AS mx, factor AS f FROM admission_methods WHERE code = p_method),
       p AS (
         SELECT round(((SELECT points FROM priority_regions WHERE code = p_region)
                     + (SELECT points FROM priority_groups WHERE code = p_group)) * m.f, 2) AS pts,
                22.5 * m.f AS thr, m.mx
         FROM m)
  SELECT round(p_raw, 2),
         p.pts,
         CASE WHEN p_raw >= p.thr THEN round((p.mx - p_raw) / (p.mx - p.thr) * p.pts, 2) ELSE p.pts END,
         round(least(p.mx, p_raw + CASE WHEN p_raw >= p.thr THEN round((p.mx - p_raw) / (p.mx - p.thr) * p.pts, 2) ELSE p.pts END), 2),
         p_raw >= p.thr
  FROM p;
$$;

-- fitLevelOf: An toàn (≥ +1), Vừa sức (≥ −0,5), Thử sức — quy đổi theo hệ số thang điểm
CREATE OR REPLACE FUNCTION fit_level(p_user_score NUMERIC, p_cutoff NUMERIC, p_method TEXT DEFAULT 'thpt')
RETURNS TEXT LANGUAGE sql STABLE AS $$
  SELECT CASE
           WHEN p_user_score - p_cutoff >= 1 * m.factor THEN 'an-toan'
           WHEN p_user_score - p_cutoff >= -0.5 * m.factor THEN 'vua-suc'
           ELSE 'thu-suc'
         END
  FROM admission_methods m WHERE m.code = p_method;
$$;

-- Điểm chuẩn gần nhất của mỗi chương trình theo từng phương thức
CREATE VIEW v_program_latest_cutoffs AS
SELECT DISTINCT ON (program_id, method_code)
       program_id, method_code, year, score, is_estimated
FROM program_cutoffs
ORDER BY program_id, method_code, year DESC;

-- Chương trình đang hiển thị cho học sinh (trường, ngành, chương trình đều không bị ẩn) + điểm THPT gần nhất
CREATE VIEW v_public_programs AS
SELECT p.id, p.slug, p.name, p.admission_code, p.training_type,
       s.id AS school_id, s.name AS school_name, s.code AS school_code, s.region_code, s.type AS school_type,
       m.id AS major_id, m.name AS major_name, m.group_id,
       p.tuition_min, p.tuition_max, p.quota, p.competition,
       c.year AS latest_cutoff_year, c.score AS latest_cutoff,
       (SELECT count(*) FROM program_cutoffs pc WHERE pc.program_id = p.id AND pc.method_code = 'thpt') AS thpt_years,
       (p.school_verified_at IS NOT NULL AND p.school_verified_at > current_date - INTERVAL '12 months') AS school_verified
FROM programs p
JOIN schools s ON s.id = p.school_id AND NOT s.hidden
JOIN majors m ON m.id = p.major_id AND NOT m.hidden
LEFT JOIN v_program_latest_cutoffs c ON c.program_id = p.id AND c.method_code = 'thpt'
WHERE NOT p.hidden;

-- Tiến độ xác minh dữ liệu (A01): đã xác minh trong 12 tháng / chờ / thiếu dữ liệu
CREATE VIEW v_verification_progress AS
SELECT p.id AS program_id,
       CASE
         WHEN NOT EXISTS (SELECT 1 FROM program_cutoffs c WHERE c.program_id = p.id) THEN 'thieu-du-lieu'
         WHEN greatest(p.admin_verified_at, p.school_verified_at) > current_date - INTERVAL '12 months' THEN 'da-xac-minh'
         ELSE 'cho-xac-minh'
       END AS status
FROM programs p
WHERE NOT p.hidden;

-- Danh sách nguyện vọng của học sinh kèm thông tin chương trình
CREATE VIEW v_wishlists AS
SELECT w.user_id, w.position + 1 AS nguyen_vong, w.note, vp.*
FROM wishlist_items w
JOIN v_public_programs vp ON vp.id = w.program_id;

-- =====================================================================================================
-- 13. CHÚ THÍCH BẢNG (hiện trong pgAdmin / DBeaver, dùng khi viết báo cáo)
-- =====================================================================================================
COMMENT ON TABLE schools IS 'Trường đại học (A02). Xoá = tạm ẩn (hidden).';
COMMENT ON TABLE majors IS 'Ngành đào tạo (A03), mã ngành 7 số và nhóm ngành.';
COMMENT ON TABLE programs IS 'Chương trình đào tạo = ngành tại một trường (ERD cũ: truong_nganh).';
COMMENT ON TABLE program_cutoffs IS 'Điểm chuẩn theo chương trình × phương thức × năm (ERD cũ: diem_chuan).';
COMMENT ON TABLE score_profiles IS 'Hồ sơ điểm của học sinh (S07) + kết quả tính điểm xét tuyển.';
COMMENT ON TABLE wishlist_items IS 'Nguyện vọng dự kiến, thứ tự = position + 1 (ERD cũ: nguyen_vong).';
COMMENT ON TABLE audit_logs IS 'Nhật ký mọi thay đổi dữ liệu của quản trị viên / kiểm duyệt viên / cổng trường.';
COMMENT ON TABLE analytics_events IS 'Phễu hành vi ẩn danh (chỉ gửi sau khi đồng ý cookie), xoá sau 365 ngày.';

COMMIT;


-- Consolidated migration history. Use npm run db:migrate; do not run this entire file directly.
-- Keep each @migration ID unchanged: deployed databases track these original IDs.

-- @migration 20261013_postgres_runtime.sql
BEGIN;
SET search_path TO trovio, public;

-- Aggregate không phù hợp để tách nhỏ ngay (cấu hình quản trị và một số workflow)
-- vẫn được lưu bền vững trong PostgreSQL. Không có dữ liệu mẫu được tạo tại đây.
CREATE TABLE IF NOT EXISTS app_documents (
  collection TEXT NOT NULL,
  id          TEXT NOT NULL,
  owner_id    TEXT,
  parent_id   TEXT,
  status      TEXT,
  payload     JSONB NOT NULL CHECK (jsonb_typeof(payload) = 'object'),
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (collection, id)
);

CREATE INDEX IF NOT EXISTS app_documents_owner_idx
  ON app_documents (collection, owner_id, updated_at DESC);
CREATE INDEX IF NOT EXISTS app_documents_parent_idx
  ON app_documents (collection, parent_id, updated_at DESC);
CREATE INDEX IF NOT EXISTS app_documents_status_idx
  ON app_documents (collection, status, updated_at DESC);

ALTER TABLE users ADD COLUMN IF NOT EXISTS lock_until TIMESTAMPTZ;
ALTER TABLE users ADD COLUMN IF NOT EXISTS teacher_verification_status TEXT;
ALTER TABLE users ADD COLUMN IF NOT EXISTS teacher_verification_id TEXT;

COMMIT;
-- @migration 20261018_edudecision_foundation.sql
BEGIN;
SET search_path TO trovio, public;

-- Nền tảng nghiệp vụ EduDecision/Trovio. Migration chỉ cộng thêm cấu trúc,
-- không sinh dữ liệu mẫu và không sửa/xoá dữ liệu tuyển sinh hiện có.

ALTER TABLE IF EXISTS quiz_results ADD COLUMN IF NOT EXISTS assessment_version TEXT;
ALTER TABLE IF EXISTS quiz_results ADD COLUMN IF NOT EXISTS scoring_model_version TEXT;
ALTER TABLE IF EXISTS quiz_results ADD COLUMN IF NOT EXISTS question_count SMALLINT CHECK (question_count > 0);
ALTER TABLE IF EXISTS quiz_results ADD COLUMN IF NOT EXISTS confidence_score SMALLINT CHECK (confidence_score BETWEEN 0 AND 100);

CREATE TABLE IF NOT EXISTS assessment_definitions (
  id                    TEXT PRIMARY KEY,
  kind                  TEXT NOT NULL CHECK (kind IN ('riasec', 'work-style', 'skills', 'values')),
  version               TEXT NOT NULL,
  title                 TEXT NOT NULL,
  instructions          TEXT NOT NULL DEFAULT '',
  scoring_model_version TEXT NOT NULL,
  status                TEXT NOT NULL CHECK (status IN ('draft', 'published', 'retired')),
  published_at          TIMESTAMPTZ,
  created_at            TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at            TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (kind, version)
);

CREATE TABLE IF NOT EXISTS assessment_items (
  id            TEXT PRIMARY KEY,
  definition_id TEXT NOT NULL REFERENCES assessment_definitions (id) ON DELETE CASCADE,
  dimension     TEXT NOT NULL,
  prompt        TEXT NOT NULL,
  position      INTEGER NOT NULL CHECK (position >= 0),
  active        BOOLEAN NOT NULL DEFAULT true,
  metadata      JSONB NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(metadata) = 'object'),
  UNIQUE (definition_id, position)
);

CREATE TABLE IF NOT EXISTS assessment_sessions (
  id            TEXT PRIMARY KEY,
  user_id       TEXT REFERENCES users (id) ON DELETE CASCADE,
  definition_id TEXT NOT NULL REFERENCES assessment_definitions (id),
  status        TEXT NOT NULL CHECK (status IN ('in-progress', 'completed', 'abandoned')),
  started_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  completed_at  TIMESTAMPTZ,
  consent_snapshot JSONB NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(consent_snapshot) = 'object'),
  CHECK ((status = 'completed') = (completed_at IS NOT NULL))
);
CREATE INDEX IF NOT EXISTS assessment_sessions_user_idx ON assessment_sessions (user_id, started_at DESC);

CREATE TABLE IF NOT EXISTS assessment_responses (
  session_id  TEXT NOT NULL REFERENCES assessment_sessions (id) ON DELETE CASCADE,
  item_id     TEXT NOT NULL REFERENCES assessment_items (id),
  value       NUMERIC(8, 3) NOT NULL,
  answered_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (session_id, item_id)
);

CREATE TABLE IF NOT EXISTS assessment_results (
  session_id       TEXT PRIMARY KEY REFERENCES assessment_sessions (id) ON DELETE CASCADE,
  result_payload   JSONB NOT NULL CHECK (jsonb_typeof(result_payload) = 'object'),
  completeness     NUMERIC(5, 4) NOT NULL CHECK (completeness BETWEEN 0 AND 1),
  confidence_score SMALLINT CHECK (confidence_score BETWEEN 0 AND 100),
  caveat           TEXT NOT NULL DEFAULT '',
  computed_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS career_clusters (
  id                TEXT PRIMARY KEY,
  name              TEXT NOT NULL,
  description       TEXT NOT NULL DEFAULT '',
  source_url        TEXT CHECK (source_url IS NULL OR source_url ~ '^https://'),
  source_checked_at DATE,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS occupations (
  id                TEXT PRIMARY KEY,
  cluster_id        TEXT REFERENCES career_clusters (id) ON DELETE SET NULL,
  external_code     TEXT,
  name              TEXT NOT NULL,
  description       TEXT NOT NULL DEFAULT '',
  outlook_status    TEXT NOT NULL DEFAULT 'unknown' CHECK (outlook_status IN ('unknown', 'verified')),
  source_url        TEXT CHECK (source_url IS NULL OR source_url ~ '^https://'),
  source_checked_at DATE,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS occupations_external_code_uq ON occupations (external_code) WHERE external_code IS NOT NULL;

CREATE TABLE IF NOT EXISTS major_occupations (
  major_id      TEXT NOT NULL REFERENCES majors (id) ON DELETE CASCADE,
  occupation_id TEXT NOT NULL REFERENCES occupations (id) ON DELETE CASCADE,
  relevance     NUMERIC(5, 4) CHECK (relevance BETWEEN 0 AND 1),
  rationale     TEXT NOT NULL DEFAULT '',
  source_url    TEXT CHECK (source_url IS NULL OR source_url ~ '^https://'),
  PRIMARY KEY (major_id, occupation_id)
);

CREATE TABLE IF NOT EXISTS admission_cycles (
  year         SMALLINT PRIMARY KEY CHECK (year BETWEEN 2000 AND 2100),
  status       TEXT NOT NULL CHECK (status IN ('draft', 'open', 'closed', 'archived')),
  source_url   TEXT CHECK (source_url IS NULL OR source_url ~ '^https://'),
  published_at TIMESTAMPTZ,
  updated_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS program_offerings (
  id             TEXT PRIMARY KEY,
  program_id     TEXT NOT NULL REFERENCES programs (id) ON DELETE CASCADE,
  admission_year SMALLINT NOT NULL REFERENCES admission_cycles (year),
  campus         TEXT NOT NULL DEFAULT '',
  status         TEXT NOT NULL CHECK (status IN ('draft', 'published', 'closed', 'withdrawn')),
  source_url     TEXT CHECK (source_url IS NULL OR source_url ~ '^https://'),
  source_checked_at DATE,
  published_at   TIMESTAMPTZ,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (program_id, admission_year, campus)
);
CREATE INDEX IF NOT EXISTS program_offerings_year_idx ON program_offerings (admission_year, status);

CREATE TABLE IF NOT EXISTS program_offering_methods (
  offering_id TEXT NOT NULL REFERENCES program_offerings (id) ON DELETE CASCADE,
  method_code TEXT NOT NULL REFERENCES admission_methods (code),
  quota       INTEGER CHECK (quota >= 0),
  rules       JSONB NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(rules) = 'object'),
  PRIMARY KEY (offering_id, method_code)
);

CREATE TABLE IF NOT EXISTS program_tuition_records (
  id                TEXT PRIMARY KEY,
  offering_id       TEXT NOT NULL REFERENCES program_offerings (id) ON DELETE CASCADE,
  amount_min        NUMERIC(12, 2) CHECK (amount_min IS NULL OR amount_min >= 0),
  amount_max        NUMERIC(12, 2) CHECK (amount_max IS NULL OR amount_max >= 0),
  unit              TEXT NOT NULL DEFAULT 'million-vnd-per-year' CHECK (unit IN ('million-vnd-per-year', 'vnd-per-credit', 'vnd-per-year')),
  data_status       TEXT NOT NULL CHECK (data_status IN ('unknown', 'sourced', 'reviewed', 'verified')),
  source_url        TEXT CHECK (source_url IS NULL OR source_url ~ '^https://'),
  source_checked_at DATE,
  note              TEXT NOT NULL DEFAULT '',
  created_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (amount_min IS NULL OR amount_max IS NULL OR amount_max >= amount_min),
  CHECK (data_status = 'unknown' OR (amount_min IS NOT NULL AND amount_max IS NOT NULL AND source_url IS NOT NULL))
);
CREATE INDEX IF NOT EXISTS program_tuition_offering_idx ON program_tuition_records (offering_id, created_at DESC);

CREATE TABLE IF NOT EXISTS admission_plans (
  id          TEXT PRIMARY KEY,
  user_id     TEXT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  title       TEXT NOT NULL,
  cycle_year  SMALLINT REFERENCES admission_cycles (year),
  status      TEXT NOT NULL CHECK (status IN ('draft', 'active', 'completed', 'archived')),
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS admission_plan_items (
  plan_id       TEXT NOT NULL REFERENCES admission_plans (id) ON DELETE CASCADE,
  offering_id   TEXT NOT NULL REFERENCES program_offerings (id) ON DELETE CASCADE,
  position      SMALLINT NOT NULL CHECK (position BETWEEN 0 AND 99),
  strategy_band TEXT CHECK (strategy_band IN ('safe', 'target', 'reach', 'unknown')),
  note          TEXT NOT NULL DEFAULT '',
  PRIMARY KEY (plan_id, offering_id),
  UNIQUE (plan_id, position) DEFERRABLE INITIALLY DEFERRED
);

CREATE TABLE IF NOT EXISTS model_configs (
  id          TEXT PRIMARY KEY,
  model_kind  TEXT NOT NULL CHECK (model_kind IN ('recommendation', 'decision-matrix', 'assessment-scoring')),
  version     TEXT NOT NULL,
  status      TEXT NOT NULL CHECK (status IN ('draft', 'active', 'retired')),
  config      JSONB NOT NULL CHECK (jsonb_typeof(config) = 'object'),
  explanation TEXT NOT NULL DEFAULT '',
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  activated_at TIMESTAMPTZ,
  UNIQUE (model_kind, version)
);

CREATE TABLE IF NOT EXISTS recommendation_runs (
  id               TEXT PRIMARY KEY,
  user_id          TEXT REFERENCES users (id) ON DELETE SET NULL,
  model_config_id  TEXT REFERENCES model_configs (id),
  input_snapshot   JSONB NOT NULL CHECK (jsonb_typeof(input_snapshot) = 'object'),
  missing_fields   JSONB NOT NULL DEFAULT '[]'::jsonb CHECK (jsonb_typeof(missing_fields) = 'array'),
  created_at       TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS recommendation_runs_user_idx ON recommendation_runs (user_id, created_at DESC);

CREATE TABLE IF NOT EXISTS recommendation_matches (
  run_id          TEXT NOT NULL REFERENCES recommendation_runs (id) ON DELETE CASCADE,
  program_id      TEXT NOT NULL REFERENCES programs (id) ON DELETE CASCADE,
  rank            INTEGER NOT NULL CHECK (rank > 0),
  score           NUMERIC(6, 3) CHECK (score BETWEEN 0 AND 100),
  data_coverage   NUMERIC(5, 4) NOT NULL CHECK (data_coverage BETWEEN 0 AND 1),
  strategy_band   TEXT NOT NULL CHECK (strategy_band IN ('safe', 'target', 'reach', 'unknown')),
  explanation     JSONB NOT NULL CHECK (jsonb_typeof(explanation) = 'object'),
  PRIMARY KEY (run_id, program_id),
  UNIQUE (run_id, rank)
);

CREATE TABLE IF NOT EXISTS decision_scenarios (
  id          TEXT PRIMARY KEY,
  user_id     TEXT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  title       TEXT NOT NULL,
  weights     JSONB NOT NULL CHECK (jsonb_typeof(weights) = 'object'),
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS decision_scenario_items (
  scenario_id  TEXT NOT NULL REFERENCES decision_scenarios (id) ON DELETE CASCADE,
  program_id   TEXT NOT NULL REFERENCES programs (id) ON DELETE CASCADE,
  score        NUMERIC(6, 3) CHECK (score BETWEEN 0 AND 100),
  data_coverage NUMERIC(5, 4) NOT NULL CHECK (data_coverage BETWEEN 0 AND 1),
  explanation  JSONB NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(explanation) = 'object'),
  PRIMARY KEY (scenario_id, program_id)
);

CREATE TABLE IF NOT EXISTS action_items (
  id          TEXT PRIMARY KEY,
  user_id     TEXT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  plan_id     TEXT REFERENCES admission_plans (id) ON DELETE CASCADE,
  title       TEXT NOT NULL,
  due_at      TIMESTAMPTZ,
  status      TEXT NOT NULL CHECK (status IN ('todo', 'doing', 'done', 'cancelled')),
  source_url  TEXT CHECK (source_url IS NULL OR source_url ~ '^https://'),
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS action_items_user_idx ON action_items (user_id, status, due_at);

CREATE TABLE IF NOT EXISTS progress_logs (
  id             TEXT PRIMARY KEY,
  action_item_id TEXT NOT NULL REFERENCES action_items (id) ON DELETE CASCADE,
  user_id        TEXT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  note           TEXT NOT NULL DEFAULT '',
  progress       SMALLINT NOT NULL CHECK (progress BETWEEN 0 AND 100),
  created_at     TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS data_evidence_records (
  id                TEXT PRIMARY KEY,
  entity_type       TEXT NOT NULL CHECK (entity_type IN ('school', 'major', 'program', 'offering', 'occupation', 'timeline')),
  entity_id         TEXT NOT NULL,
  field             TEXT NOT NULL,
  data_year         SMALLINT CHECK (data_year BETWEEN 2000 AND 2100),
  status            TEXT NOT NULL CHECK (status IN ('missing', 'sourced', 'reviewed', 'verified', 'rejected')),
  source_url        TEXT CHECK (source_url IS NULL OR source_url ~ '^https://'),
  source_title      TEXT,
  source_checked_at DATE,
  verified_by       TEXT REFERENCES users (id) ON DELETE SET NULL,
  verified_at       TIMESTAMPTZ,
  note              TEXT NOT NULL DEFAULT '',
  created_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (status = 'missing' OR source_url IS NOT NULL)
);
CREATE INDEX IF NOT EXISTS data_evidence_lookup_idx ON data_evidence_records (entity_type, entity_id, field, data_year DESC NULLS LAST);

CREATE TABLE IF NOT EXISTS feature_flags (
  key         TEXT PRIMARY KEY,
  enabled     BOOLEAN NOT NULL DEFAULT false,
  config      JSONB NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(config) = 'object'),
  description TEXT NOT NULL DEFAULT '',
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_by  TEXT REFERENCES users (id) ON DELETE SET NULL
);

COMMENT ON TABLE assessment_definitions IS 'Bộ đánh giá có phiên bản; RIASEC chỉ đo sở thích nghề nghiệp, không chẩn đoán năng lực.';
COMMENT ON TABLE program_offerings IS 'Phiên bản chương trình tuyển sinh theo năm và cơ sở.';
COMMENT ON TABLE program_tuition_records IS 'Học phí theo năm; unknown cho phép lưu trạng thái thiếu mà không dùng số 0 làm dữ liệu.';
COMMENT ON TABLE recommendation_matches IS 'Kết quả gợi ý có điểm, độ phủ dữ liệu và giải thích tại thời điểm chạy.';
COMMENT ON TABLE data_evidence_records IS 'Dấu vết nguồn và trạng thái xác minh theo từng trường dữ liệu.';

COMMIT;

-- @migration 20261019_catalog_taxonomy.sql
BEGIN;
SET search_path TO trovio, public;

-- Nâng nhóm ngành từ nhãn lọc thành taxonomy biên tập có vòng đời rõ ràng.
ALTER TABLE major_groups ADD COLUMN IF NOT EXISTS description TEXT NOT NULL DEFAULT '';
ALTER TABLE major_groups ADD COLUMN IF NOT EXISTS featured BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE major_groups ADD COLUMN IF NOT EXISTS hidden BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE major_groups ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ NOT NULL DEFAULT now();
ALTER TABLE major_groups ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT now();

UPDATE major_groups AS target
SET description = source.description,
    featured = true,
    updated_at = now()
FROM (VALUES
  ('cntt', 'Phần mềm, dữ liệu, trí tuệ nhân tạo và các hệ thống số.'),
  ('kinh-te', 'Kinh doanh, tài chính, marketing, quản trị và thương mại.'),
  ('y-duoc', 'Chăm sóc sức khỏe, dược học, y khoa và khoa học sự sống.'),
  ('ky-thuat', 'Cơ khí, điện, tự động hóa, xây dựng và công nghệ sản xuất.'),
  ('xa-hoi', 'Luật, truyền thông, ngôn ngữ, tâm lý và nghiên cứu xã hội.'),
  ('nghe-thuat', 'Thiết kế, mỹ thuật, kiến trúc sáng tạo và nghệ thuật ứng dụng.'),
  ('giao-duc', 'Giảng dạy, quản lý giáo dục và phát triển người học.'),
  ('nong-lam', 'Nông nghiệp, lâm nghiệp, tài nguyên và phát triển bền vững.')
) AS source(id, description)
WHERE target.id = source.id
  AND target.description = '';

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'major_groups'::regclass
      AND conname = 'major_groups_description_length_ck'
  ) THEN
    ALTER TABLE major_groups
      ADD CONSTRAINT major_groups_description_length_ck CHECK (length(description) <= 320);
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'major_groups'::regclass
      AND conname = 'major_groups_position_ck'
  ) THEN
    ALTER TABLE major_groups
      ADD CONSTRAINT major_groups_position_ck CHECK (position >= 0);
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS major_groups_public_order_idx
  ON major_groups (featured DESC, position, name) WHERE NOT hidden;
-- Một mã ngành quốc gia có thể có nhiều biến thể/chuyên ngành hoặc chương trình
-- do các trường công bố, nên code là khóa tra cứu chứ không phải định danh duy nhất.
CREATE INDEX IF NOT EXISTS majors_code_idx ON majors (code);

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_trigger
    WHERE tgrelid = 'major_groups'::regclass
      AND tgname = 'major_groups_touch'
      AND NOT tgisinternal
  ) THEN
    CREATE TRIGGER major_groups_touch
      BEFORE UPDATE ON major_groups
      FOR EACH ROW EXECUTE FUNCTION touch_updated_at();
  END IF;
END $$;

COMMENT ON TABLE major_groups IS 'Taxonomy nhóm ngành dùng chung cho lọc, định hướng và trình bày danh mục.';
COMMENT ON COLUMN major_groups.featured IS 'Ưu tiên biên tập trên bề mặt khám phá; không phải nội dung quảng cáo.';

COMMIT;

-- @migration 20261019_school_cover.sql
BEGIN;
SET search_path TO trovio, public;

ALTER TABLE schools ADD COLUMN IF NOT EXISTS cover_url TEXT;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'schools'::regclass
      AND conname = 'schools_cover_url_https_ck'
  ) THEN
    ALTER TABLE schools
      ADD CONSTRAINT schools_cover_url_https_ck
      CHECK (cover_url IS NULL OR cover_url ~ '^https://');
  END IF;
END $$;

COMMENT ON COLUMN schools.cover_url IS 'URL HTTPS của ảnh bìa trường đã được kiểm duyệt; null khi chưa có.';

COMMIT;

-- @migration 20261019_school_logos.sql
BEGIN;
SET search_path TO trovio, public;

-- Logo là thuộc tính của trường, không phải của giao diện, để mọi bề mặt dùng cùng dữ liệu.
ALTER TABLE schools ADD COLUMN IF NOT EXISTS logo_url TEXT;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'schools'::regclass
      AND conname = 'schools_logo_url_https_ck'
  ) THEN
    ALTER TABLE schools
      ADD CONSTRAINT schools_logo_url_https_ck
      CHECK (logo_url IS NULL OR logo_url ~ '^https://');
  END IF;
END $$;

-- Chỉ seed các mã trường khớp chắc chắn với bộ logo công khai của VNOI-Admin.
-- Dữ liệu quản trị đã nhập luôn được giữ nguyên.
UPDATE schools AS target
SET logo_url = 'https://raw.githubusercontent.com/VNOI-Admin/uni-logo/master/logo/' || source.file_name,
    updated_at = now()
FROM (VALUES
  ('BKA', '3.png'),
  ('FPT', '5.png'),
  ('QSB', '6.png'),
  ('SPS', '8.png'),
  ('SPK', '9.png'),
  ('SPH', '10.png'),
  ('QSC', '13.png'),
  ('QHT', '18.png'),
  ('PKA', '19.png'),
  ('DDK', '24.png'),
  ('VKU', '26.png'),
  ('FUV', '27.png'),
  ('KHA', '28.png'),
  ('VIN', '34.png'),
  ('BVH', '35.png'),
  ('TCT', '40.png'),
  ('KQH', '41.png'),
  ('CSH', '43.png'),
  ('QSQ', '44.png'),
  ('QSX', '51.png'),
  ('DCN', 'haui.png'),
  ('DHT', '55.png'),
  ('NTH', '56.png'),
  ('HUI', '57.png'),
  ('BVS', '58.png'),
  ('RMU', '59.png'),
  ('TDM', '61.png'),
  ('DTL', '63.png'),
  ('HQH', '65.png'),
  ('MBS', '67.png'),
  ('TLA', '68.png'),
  ('MHN', '70.png'),
  ('DTT', '71.png'),
  ('DDL', '72.png'),
  ('DNT', '73.png'),
  ('EIU', '74.png'),
  ('GTS', '75.png'),
  ('HDT', '76.png'),
  ('SIU', '78.png'),
  ('HHA', '79.png'),
  ('GHA', '81.png'),
  ('DVT', '82.png'),
  ('DKC', '83.png'),
  ('TCU', '84.png'),
  ('HIU', '85.png'),
  ('DDT', '87.png'),
  ('DCT', '88.png'),
  ('DTC', '89.png'),
  ('PCH', '90.png'),
  ('DDS', '91.png'),
  ('HTC', '92.png'),
  ('ANH', '93.png'),
  ('TSN', '94.png'),
  ('SGD', '96.png'),
  ('UMT', '101.png'),
  ('TTG', '102.png'),
  ('DDQ', '104.png'),
  ('DVH', '105.png'),
  ('SPD', '106.png'),
  ('DQN', '107.png'),
  ('NHH', '108.png'),
  ('VLU', '109.png'),
  ('KTD', '111.png'),
  ('DVL', '112.png'),
  ('TDV', '113.png'),
  ('KTA', 'HAU.png'),
  ('XDA', 'HUCE.png'),
  ('DSK', 'ute-udn.png'),
  ('CMC', 'cmc.png'),
  ('NLS', 'HCMUAF.png')
) AS source(code, file_name)
WHERE target.code = source.code
  AND (target.logo_url IS NULL OR target.logo_url = '');

COMMENT ON COLUMN schools.logo_url IS 'URL HTTPS của logo trường đã được kiểm duyệt; null khi chưa có để UI dùng fallback mã trường.';

COMMIT;

-- @migration 20261020_identity_integrity.sql
BEGIN;
SET search_path TO trovio, public;

-- ID là định danh nội bộ bất biến. Mã nghiệp vụ và slug không phải ID.
ALTER TABLE schools ALTER COLUMN id SET DEFAULT ('sch-' || gen_random_uuid()::text);
ALTER TABLE majors ALTER COLUMN id SET DEFAULT ('maj-' || gen_random_uuid()::text);
ALTER TABLE programs ALTER COLUMN id SET DEFAULT ('prg-' || gen_random_uuid()::text);
ALTER TABLE users ALTER COLUMN id SET DEFAULT ('u-' || gen_random_uuid()::text);

CREATE FUNCTION prevent_identity_change() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.id IS DISTINCT FROM OLD.id THEN
    RAISE EXCEPTION 'ID của % là bất biến; cập nhật code/slug thay vì đổi ID', TG_TABLE_NAME;
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER schools_identity BEFORE UPDATE OF id ON schools FOR EACH ROW EXECUTE FUNCTION prevent_identity_change();
CREATE TRIGGER majors_identity BEFORE UPDATE OF id ON majors FOR EACH ROW EXECUTE FUNCTION prevent_identity_change();
CREATE TRIGGER programs_identity BEFORE UPDATE OF id ON programs FOR EACH ROW EXECUTE FUNCTION prevent_identity_change();
CREATE TRIGGER users_identity BEFORE UPDATE OF id ON users FOR EACH ROW EXECUTE FUNCTION prevent_identity_change();

-- Không chọn ngẫu nhiên một ngành khi mã cũ đã bị dùng cho nhiều chuyên ngành.
-- Lưu nguyên chứng cứ; NULL nghĩa là chưa xác định, không phải mã giả mới.
CREATE TABLE major_code_review (
  major_id TEXT PRIMARY KEY REFERENCES majors(id) ON DELETE CASCADE,
  original_code TEXT NOT NULL,
  reason TEXT NOT NULL CHECK (reason IN ('generated_or_nonstandard', 'duplicate')),
  recorded_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
INSERT INTO major_code_review (major_id, original_code, reason)
SELECT id, code,
  CASE WHEN code !~ '^[0-9]{7}$' OR code LIKE '799%' THEN 'generated_or_nonstandard' ELSE 'duplicate' END
FROM majors
WHERE code !~ '^[0-9]{7}$' OR code LIKE '799%'
   OR upper(btrim(code)) IN (SELECT upper(btrim(code)) FROM majors GROUP BY 1 HAVING count(*) > 1);
ALTER TABLE majors ALTER COLUMN code DROP NOT NULL;
UPDATE majors SET code = NULL WHERE id IN (SELECT major_id FROM major_code_review);
ALTER TABLE majors DROP CONSTRAINT IF EXISTS majors_code_check;
ALTER TABLE majors ADD CONSTRAINT majors_code_check CHECK (code IS NULL OR (code ~ '^[0-9]{7}$' AND code NOT LIKE '799%'));
CREATE UNIQUE INDEX IF NOT EXISTS majors_code_uq ON majors(code);
CREATE UNIQUE INDEX schools_code_normalized_uq ON schools(upper(btrim(code)));
CREATE UNIQUE INDEX programs_admission_normalized_uq ON programs(school_id, upper(btrim(admission_code)));
ALTER TABLE schools ADD CONSTRAINT schools_code_nonempty CHECK (btrim(code) <> '');
ALTER TABLE programs ADD CONSTRAINT programs_admission_nonempty CHECK (btrim(admission_code) <> '');

-- Khoá ngoại cần index kể cả bản ghi ẩn (admin, kiểm tra quan hệ, khôi phục).
CREATE INDEX programs_major_all_idx ON programs(major_id);
CREATE INDEX app_documents_recent_idx ON app_documents(collection, updated_at DESC);
ALTER TABLE app_documents ADD CONSTRAINT app_documents_identity_check
  CHECK (btrim(collection) <> '' AND btrim(id) <> '' AND
    (NOT payload ? 'id' OR payload->>'id' = id));

COMMENT ON COLUMN majors.code IS 'Mã ngành đã xác định, duy nhất; NULL khi cần đối soát. Tên chuyên ngành nằm ở programs.name.';
COMMENT ON TABLE major_code_review IS 'Chứng cứ mã cũ chưa xác định; không dùng làm khoá tra cứu hoặc tự gộp ngành.';
COMMIT;

-- @migration 20261020_learning_materials.sql
BEGIN;
CREATE TABLE trovio.material_files (
 id TEXT PRIMARY KEY DEFAULT ('file-'||gen_random_uuid()::text),
 filename TEXT NOT NULL CHECK(length(filename) BETWEEN 1 AND 180),
 mime_type TEXT NOT NULL DEFAULT 'application/pdf' CHECK(mime_type='application/pdf'),
 bytes BYTEA NOT NULL CHECK(octet_length(bytes) BETWEEN 8 AND 10485760),
 created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE trovio.learning_materials (
 id TEXT PRIMARY KEY DEFAULT ('material-'||gen_random_uuid()::text),
 slug TEXT NOT NULL UNIQUE CHECK(length(slug) BETWEEN 3 AND 180 AND slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
 title TEXT NOT NULL CHECK(length(btrim(title)) BETWEEN 5 AND 180),
 description TEXT NOT NULL DEFAULT '' CHECK(length(description)<=3000),
 subject_id TEXT NOT NULL REFERENCES trovio.subjects(id),
 kind TEXT NOT NULL CHECK(kind IN ('pdf','video','image')),
 media_url TEXT CHECK(media_url IS NULL OR media_url ~ '^https://'),
 pdf_file_id TEXT UNIQUE REFERENCES trovio.material_files(id),
 status TEXT NOT NULL DEFAULT 'draft' CHECK(status IN ('draft','published','archived')),
 created_by TEXT REFERENCES trovio.users(id) ON DELETE SET NULL,
 updated_by TEXT REFERENCES trovio.users(id) ON DELETE SET NULL,
 version INTEGER NOT NULL DEFAULT 1 CHECK(version>0),
 published_at TIMESTAMPTZ,
 created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
 updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
 CHECK((kind='pdf' AND media_url IS NULL) OR (kind<>'pdf' AND pdf_file_id IS NULL)),
 CHECK(status<>'published' OR (published_at IS NOT NULL AND
   ((kind='pdf' AND pdf_file_id IS NOT NULL) OR (kind<>'pdf' AND media_url IS NOT NULL))))
);
CREATE INDEX learning_materials_subject_public_idx ON trovio.learning_materials(subject_id,published_at DESC,id) WHERE status='published';
CREATE INDEX learning_materials_public_idx ON trovio.learning_materials(published_at DESC,id) WHERE status='published';
CREATE INDEX learning_materials_admin_idx ON trovio.learning_materials(status,updated_at DESC,id);
CREATE FUNCTION trovio.material_update_guard() RETURNS trigger LANGUAGE plpgsql SET search_path=trovio,public AS $$
BEGIN
 IF NEW.id IS DISTINCT FROM OLD.id THEN RAISE EXCEPTION 'Material ID is immutable'; END IF;
 IF OLD.published_at IS NOT NULL AND NEW.slug IS DISTINCT FROM OLD.slug THEN RAISE EXCEPTION 'Published material slug is immutable'; END IF;
 NEW.version := OLD.version+1;
 NEW.updated_at := now();
 RETURN NEW;
END $$;
CREATE TRIGGER learning_materials_guard BEFORE UPDATE ON trovio.learning_materials FOR EACH ROW EXECUTE FUNCTION trovio.material_update_guard();
CREATE TABLE trovio.material_events (
 id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
 material_id TEXT NOT NULL REFERENCES trovio.learning_materials(id),
 actor_id TEXT REFERENCES trovio.users(id) ON DELETE SET NULL,
 version INTEGER NOT NULL,
 status TEXT NOT NULL CHECK(status IN ('draft','published','archived')),
 created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
 UNIQUE(material_id,version)
);
CREATE VIEW trovio.published_materials AS SELECT * FROM trovio.learning_materials WHERE status='published' AND published_at<=now();
COMMIT;

-- @migration 20261020_news_content.sql
BEGIN;
SET search_path TO trovio, public;

CREATE TABLE news_categories (
  code TEXT PRIMARY KEY CHECK (code ~ '^[a-z0-9-]+$'),
  name TEXT NOT NULL,
  position SMALLINT NOT NULL DEFAULT 0
);
INSERT INTO news_categories(code,name,position) VALUES
 ('tuyen-sinh','Tuyển sinh',1),
 ('huong-dan-nguyen-vong','Hướng dẫn nguyện vọng',2),
 ('tin-giao-duc','Tin giáo dục',3);

CREATE TABLE news_posts (
  id TEXT PRIMARY KEY DEFAULT ('news-' || gen_random_uuid()::text),
  slug TEXT NOT NULL UNIQUE CHECK (length(slug) BETWEEN 3 AND 180 AND slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  title TEXT NOT NULL CHECK (length(btrim(title)) BETWEEN 5 AND 180),
  summary TEXT NOT NULL DEFAULT '' CHECK (length(summary)<=500),
  body TEXT NOT NULL DEFAULT '' CHECK (length(body)<=50000),
  category_code TEXT NOT NULL REFERENCES news_categories(code),
  content_type TEXT NOT NULL CHECK (content_type IN ('article','video')),
  video_url TEXT CHECK (video_url IS NULL OR video_url ~ '^https://'),
  cover_url TEXT CHECK (cover_url IS NULL OR cover_url ~ '^https://'),
  source_url TEXT CHECK (source_url IS NULL OR source_url ~ '^https://'),
  season SMALLINT CHECK (season BETWEEN 2000 AND 2100),
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','published','archived')),
  created_by TEXT REFERENCES users(id) ON DELETE SET NULL,
  updated_by TEXT REFERENCES users(id) ON DELETE SET NULL,
  version INTEGER NOT NULL DEFAULT 1 CHECK (version>0),
  published_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (content_type='video' OR video_url IS NULL),
  CHECK (status <> 'published' OR (published_at IS NOT NULL AND length(btrim(summary))>=20
    AND ((content_type='article' AND length(btrim(body))>=20) OR (content_type='video' AND video_url IS NOT NULL))))
);
CREATE INDEX news_posts_public_recent_idx ON news_posts(published_at DESC,id) WHERE status='published';
CREATE INDEX news_posts_public_category_idx ON news_posts(category_code,published_at DESC,id) WHERE status='published';
CREATE INDEX news_posts_admin_idx ON news_posts(status,updated_at DESC,id);

CREATE FUNCTION news_post_guard() RETURNS trigger LANGUAGE plpgsql SET search_path=trovio,public AS $$
BEGIN
  IF NEW.id IS DISTINCT FROM OLD.id THEN RAISE EXCEPTION 'News ID is immutable'; END IF;
  IF OLD.published_at IS NOT NULL AND NEW.slug IS DISTINCT FROM OLD.slug THEN
    RAISE EXCEPTION 'Published news slug is immutable';
  END IF;
  NEW.version := OLD.version + 1;
  NEW.updated_at := now();
  RETURN NEW;
END $$;
CREATE TRIGGER news_post_update BEFORE UPDATE ON news_posts FOR EACH ROW EXECUTE FUNCTION news_post_guard();

CREATE TABLE news_post_events (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  post_id TEXT NOT NULL REFERENCES news_posts(id) ON DELETE RESTRICT,
  actor_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  version INTEGER NOT NULL,
  action TEXT NOT NULL CHECK (action IN ('created','updated')),
  previous_status TEXT,
  status TEXT NOT NULL CHECK (status IN ('draft','published','archived')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(post_id,version)
);
CREATE VIEW published_news AS SELECT * FROM news_posts WHERE status='published' AND published_at<=now();
COMMENT ON TABLE news_posts IS 'Bài viết/video biên tập; body là văn bản thuần có quy ước tiêu đề, không phải HTML. Video lưu URL, không lưu binary.';
COMMIT;

-- @migration 20261020_news_rich_text.sql
BEGIN;
ALTER TABLE trovio.news_posts ADD COLUMN body_format TEXT NOT NULL DEFAULT 'plain'
  CHECK (body_format IN ('plain','html'));
COMMENT ON COLUMN trovio.news_posts.body_format IS 'plain: văn bản cũ; html: rich text được làm sạch ở server trước khi lưu và khi render.';
CREATE OR REPLACE VIEW trovio.published_news AS SELECT * FROM trovio.news_posts
  WHERE status='published' AND published_at<=now();
COMMIT;

-- @migration 20261020_program_storage.sql
BEGIN;
SET search_path TO trovio, public;

-- Bản gốc chỉ phục vụ reset. Mọi truy vấn runtime đọc bảng quan hệ hiện hành.
CREATE TABLE program_baselines (
  program_id TEXT PRIMARY KEY REFERENCES programs(id) ON DELETE CASCADE,
  payload JSONB NOT NULL CHECK (jsonb_typeof(payload) = 'object'),
  captured_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE FUNCTION program_snapshot(target_id TEXT) RETURNS JSONB LANGUAGE sql STABLE
SET search_path = trovio, public AS $$
  SELECT jsonb_build_object(
    'name', p.name,
    'admissionCode', p.admission_code,
    'trainingType', p.training_type,
    'campus', p.campus,
    'tuitionMin', p.tuition_min,
    'tuitionMax', p.tuition_max,
    'durationYears', p.duration_years,
    'quota', p.quota,
    'source', p.source,
    'updatedAt', p.data_updated,
    'sourceUrl', p.source_url,
    'sourceCheckedAt', p.source_checked_at::text,
    'sourceNote', p.source_note,
    'adminVerifiedAt', p.admin_verified_at::text,
    'schoolVerifiedAt', p.school_verified_at::text,
    'schoolVerifiedNote', p.school_verified_note,
    'hidden', p.hidden,
    'competition', p.competition,
    'combos', COALESCE((SELECT jsonb_agg(combo_code ORDER BY combo_code) FROM program_combos WHERE program_id=p.id), '[]'),
    'methods', COALESCE((SELECT jsonb_agg(jsonb_build_object('key', method_code, 'name', name, 'desc', description, 'requirement', requirement, 'tag', tag) ORDER BY position, id) FROM program_admission_methods WHERE program_id=p.id), '[]'),
    'cutoffs', COALESCE((SELECT jsonb_agg(jsonb_build_object('year', year, 'score', score, 'estimated', is_estimated) ORDER BY year DESC) FROM program_cutoffs WHERE program_id=p.id AND method_code='thpt'), '[]'),
    'altCutoffs', COALESCE((SELECT jsonb_agg(jsonb_build_object('method', method_code, 'year', year, 'score', score, 'estimated', is_estimated) ORDER BY year DESC, method_code) FROM program_cutoffs WHERE program_id=p.id AND method_code<>'thpt'), '[]'),
    'verifiedFields', COALESCE((SELECT jsonb_object_agg(field, verified_at::text) FROM program_verified_fields WHERE program_id=p.id), '{}')
  ) FROM programs p WHERE p.id=target_id
$$;

CREATE FUNCTION apply_program_patch(target_id TEXT, patch JSONB) RETURNS VOID LANGUAGE plpgsql
SET search_path = trovio, public AS $$
DECLARE unknown_key TEXT;
BEGIN
  PERFORM 1 FROM programs WHERE id=target_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Chương trình không tồn tại: %', target_id; END IF;
  IF patch IS NULL OR jsonb_typeof(patch) <> 'object' THEN RAISE EXCEPTION 'Patch phải là object'; END IF;
  SELECT key INTO unknown_key FROM jsonb_object_keys(patch) key WHERE key <> ALL(ARRAY['name','admissionCode','trainingType','campus','tuitionMin','tuitionMax','durationYears','quota','source','updatedAt','sourceUrl','sourceCheckedAt','sourceNote','adminVerifiedAt','schoolVerifiedAt','schoolVerifiedNote','hidden','competition','combos','cutoffs','altCutoffs','methods','verifiedFields']) LIMIT 1;
  IF unknown_key IS NOT NULL THEN RAISE EXCEPTION 'Trường patch không hợp lệ: %', unknown_key; END IF;
  UPDATE programs SET
    name = CASE WHEN patch ? 'name' THEN (patch->>'name')::text ELSE name END,
    admission_code = CASE WHEN patch ? 'admissionCode' THEN (patch->>'admissionCode')::text ELSE admission_code END,
    training_type = CASE WHEN patch ? 'trainingType' THEN (patch->>'trainingType')::text ELSE training_type END,
    campus = CASE WHEN patch ? 'campus' THEN (patch->>'campus')::text ELSE campus END,
    tuition_min = CASE WHEN patch ? 'tuitionMin' THEN (patch->>'tuitionMin')::numeric ELSE tuition_min END,
    tuition_max = CASE WHEN patch ? 'tuitionMax' THEN (patch->>'tuitionMax')::numeric ELSE tuition_max END,
    duration_years = CASE WHEN patch ? 'durationYears' THEN (patch->>'durationYears')::numeric ELSE duration_years END,
    quota = CASE WHEN patch ? 'quota' THEN (patch->>'quota')::integer ELSE quota END,
    source = CASE WHEN patch ? 'source' THEN (patch->>'source')::text ELSE source END,
    data_updated = CASE WHEN patch ? 'updatedAt' THEN (patch->>'updatedAt')::text ELSE data_updated END,
    source_url = CASE WHEN patch ? 'sourceUrl' THEN (patch->>'sourceUrl')::text ELSE source_url END,
    source_checked_at = CASE WHEN patch ? 'sourceCheckedAt' THEN (patch->>'sourceCheckedAt')::date ELSE source_checked_at END,
    source_note = CASE WHEN patch ? 'sourceNote' THEN (patch->>'sourceNote')::text ELSE source_note END,
    admin_verified_at = CASE WHEN patch ? 'adminVerifiedAt' THEN (patch->>'adminVerifiedAt')::date ELSE admin_verified_at END,
    school_verified_at = CASE WHEN patch ? 'schoolVerifiedAt' THEN (patch->>'schoolVerifiedAt')::date ELSE school_verified_at END,
    school_verified_note = CASE WHEN patch ? 'schoolVerifiedNote' THEN (patch->>'schoolVerifiedNote')::text ELSE school_verified_note END,
    hidden = CASE WHEN patch ? 'hidden' THEN (patch->>'hidden')::boolean ELSE hidden END,
    competition = CASE WHEN patch ? 'competition' THEN (patch->>'competition')::text ELSE competition END
  WHERE id=target_id;
  IF patch ? 'combos' THEN
    DELETE FROM program_combos WHERE program_id=target_id;
    INSERT INTO program_combos(program_id, combo_code)
    SELECT target_id, value FROM jsonb_array_elements_text(patch->'combos');
  END IF;
  IF patch ? 'methods' THEN
    DELETE FROM program_admission_methods WHERE program_id=target_id;
    INSERT INTO program_admission_methods(program_id, method_code, name, description, requirement, tag, position)
    SELECT target_id, NULLIF(item->>'key',''), item->>'name', COALESCE(item->>'desc',''), COALESCE(item->>'requirement',''), COALESCE(item->>'tag',''), (pos-1)::smallint
    FROM jsonb_array_elements(patch->'methods') WITH ORDINALITY items(item,pos);
  END IF;
  IF patch ? 'cutoffs' THEN
    DELETE FROM program_cutoffs WHERE program_id=target_id AND method_code='thpt';
    INSERT INTO program_cutoffs(program_id, method_code, year, score, is_estimated)
    SELECT target_id, 'thpt', (item->>'year')::smallint, (item->>'score')::numeric, COALESCE((item->>'estimated')::boolean,false)
    FROM jsonb_array_elements(patch->'cutoffs') items(item);
  END IF;
  IF patch ? 'altCutoffs' THEN
    IF EXISTS (SELECT 1 FROM jsonb_array_elements(patch->'altCutoffs') items(item) WHERE item->>'method'='thpt') THEN
      RAISE EXCEPTION 'Điểm THPT phải nằm trong cutoffs';
    END IF;
    DELETE FROM program_cutoffs WHERE program_id=target_id AND method_code<>'thpt';
    INSERT INTO program_cutoffs(program_id, method_code, year, score, is_estimated)
    SELECT target_id, item->>'method', (item->>'year')::smallint, (item->>'score')::numeric, COALESCE((item->>'estimated')::boolean,false)
    FROM jsonb_array_elements(patch->'altCutoffs') items(item);
  END IF;
  IF patch ? 'verifiedFields' THEN
    DELETE FROM program_verified_fields WHERE program_id=target_id;
    INSERT INTO program_verified_fields(program_id, field, verified_at)
    SELECT target_id, key, value::date FROM jsonb_each_text(patch->'verifiedFields');
  END IF;
  IF NOT patch ? 'competition' AND (patch ? 'cutoffs' OR patch ? 'quota') THEN
    UPDATE programs SET competition = CASE
      WHEN (SELECT score FROM program_cutoffs WHERE program_id=target_id AND method_code='thpt' AND NOT is_estimated ORDER BY year DESC LIMIT 1)>=25 THEN 'Cao'
      WHEN (SELECT score FROM program_cutoffs WHERE program_id=target_id AND method_code='thpt' AND NOT is_estimated ORDER BY year DESC LIMIT 1)>=20 THEN 'Trung bình'
      WHEN quota>0 AND quota<=50 THEN 'Cao' ELSE 'Thấp' END WHERE id=target_id;
  END IF;
END $$;

-- Khoá chương trình trước khi chụp bản gốc và sửa; cả batch + audit cùng transaction.
CREATE FUNCTION save_program_patch(target_id TEXT, patch JSONB) RETURNS VOID LANGUAGE plpgsql
SET search_path = trovio, public AS $$
DECLARE original JSONB;
BEGIN
  PERFORM 1 FROM programs WHERE id=target_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Chương trình không tồn tại: %', target_id; END IF;
  IF patch IS NULL THEN
    SELECT payload INTO original FROM program_baselines WHERE program_id=target_id;
    IF original IS NOT NULL THEN
      PERFORM apply_program_patch(target_id, original);
      DELETE FROM program_baselines WHERE program_id=target_id;
    END IF;
  ELSE
    INSERT INTO program_baselines(program_id,payload) VALUES (target_id,program_snapshot(target_id)) ON CONFLICT DO NOTHING;
    PERFORM apply_program_patch(target_id, patch);
  END IF;
END $$;

-- Migrate tất cả patch trong cùng transaction; vi phạm dữ liệu sẽ rollback toàn bộ.
DO $$ DECLARE entry RECORD; BEGIN
  FOR entry IN SELECT id,payload FROM app_documents WHERE collection='program-patch' ORDER BY id LOOP
    PERFORM save_program_patch(entry.id, entry.payload);
  END LOOP;
END $$;
DELETE FROM app_documents WHERE collection='program-patch';
ALTER TABLE app_documents ADD CONSTRAINT app_documents_no_program_patch CHECK (collection <> 'program-patch');

CREATE VIEW public_programs AS
SELECT p.* FROM programs p
JOIN schools s ON s.id=p.school_id AND NOT s.hidden
JOIN majors m ON m.id=p.major_id AND NOT m.hidden
JOIN major_groups g ON g.id=m.group_id AND NOT g.hidden
WHERE NOT p.hidden;
COMMIT;

-- @migration 20261020_schema_search_path.sql
BEGIN;
SET search_path TO trovio, public;

-- Runtime SQL đã qualified; trigger/hàm cũ cũng phải tự xác định schema.
-- Không phụ thuộc SET theo session vì transaction pooling có thể đổi backend.
DO $$
DECLARE fn RECORD;
BEGIN
  FOR fn IN
    SELECT p.proname, pg_get_function_identity_arguments(p.oid) AS arguments
    FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace
    WHERE n.nspname='trovio' AND p.prokind='f'
  LOOP
    EXECUTE format('ALTER FUNCTION trovio.%I(%s) SET search_path = trovio, public', fn.proname, fn.arguments);
  END LOOP;
END $$;
COMMIT;

-- @migration 20261020_two_account_roles.sql
BEGIN;
SET search_path TO trovio, public;

-- One account has exactly one application role. Preserve all existing admins;
-- former moderator/school/teacher/persona roles become ordinary users.
ALTER TABLE users ADD COLUMN access_role TEXT NOT NULL DEFAULT 'user'
  CHECK (access_role IN ('user', 'admin'));
UPDATE users u SET access_role='admin'
WHERE EXISTS (SELECT 1 FROM user_system_roles r WHERE r.user_id=u.id AND r.role_code='admin');

COMMENT ON COLUMN users.access_role IS 'Only two application actors: user and admin. Review authors are users.';
-- Legacy role tables/columns are retained until the separately reviewed compaction.
COMMIT;

-- @migration 20261020_z_archive_retired_tables.sql
BEGIN;
SET LOCAL lock_timeout='5s';
CREATE SCHEMA IF NOT EXISTS trovio_archive;
-- Reversible retirement: retain historical data, identities and dependencies.
LOCK TABLE trovio.school_staff, trovio.user_system_roles, trovio.system_roles IN ACCESS EXCLUSIVE MODE;
DO $$ DECLARE target TEXT; occupied BOOLEAN; BEGIN
FOREACH target IN ARRAY ARRAY['action_items', 'admission_cycles', 'admission_plan_items', 'admission_plans', 'assessment_definitions', 'assessment_items', 'assessment_responses', 'assessment_results', 'assessment_sessions', 'audit_changes', 'audit_logs', 'career_clusters', 'chat_aliases', 'chat_logs', 'class_members', 'data_evidence_records', 'data_reports', 'deadline_reminders', 'decision_scenario_items', 'decision_scenarios', 'feature_flags', 'goal_regions', 'goals', 'import_batches', 'major_careers', 'major_curriculum_blocks', 'major_curriculum_items', 'major_occupations', 'major_outcomes', 'major_work_styles', 'mbti_codes', 'model_configs', 'occupations', 'outcome_surveys', 'program_offering_methods', 'program_offerings', 'program_tuition_records', 'progress_logs', 'qa_answer_helpful_votes', 'qa_answer_reports', 'qa_answers', 'qa_questions', 'quiz_result_scores', 'quiz_results', 'recommendation_matches', 'recommendation_runs', 'review_flags', 'review_helpful_votes', 'review_reports', 'saved_programs', 'school_outcomes', 'school_reviews', 'school_submissions', 'score_profile_major_groups', 'score_profile_regions', 'score_profile_school_types', 'score_profile_subjects', 'score_profiles', 'share_comments', 'sus_responses', 'teacher_classes', 'user_sessions', 'wishlist_items', 'work_styles'] LOOP
-- Some historical installations had extra tables absent on a fresh database.
IF to_regclass(format('trovio.%I', target)) IS NULL THEN CONTINUE; END IF;
EXECUTE format('LOCK TABLE trovio.%I IN ACCESS EXCLUSIVE MODE', target);
EXECUTE format('SELECT EXISTS(SELECT 1 FROM trovio.%I)',target) INTO occupied;
IF occupied THEN RAISE EXCEPTION 'Retirement stopped: expected empty table % now has data',target; END IF;
END LOOP;
IF EXISTS (SELECT 1 FROM trovio.user_system_roles r JOIN trovio.users u ON u.id=r.user_id WHERE r.role_code='admin' AND u.access_role<>'admin') THEN RAISE EXCEPTION 'Admin roles have not been migrated'; END IF;
END $$;
ALTER VIEW trovio.v_wishlists SET SCHEMA trovio_archive;
ALTER TABLE IF EXISTS trovio.action_items SET SCHEMA trovio_archive;
ALTER TABLE IF EXISTS trovio.admission_cycles SET SCHEMA trovio_archive;
ALTER TABLE IF EXISTS trovio.admission_plan_items SET SCHEMA trovio_archive;
ALTER TABLE IF EXISTS trovio.admission_plans SET SCHEMA trovio_archive;
ALTER TABLE IF EXISTS trovio.assessment_definitions SET SCHEMA trovio_archive;
ALTER TABLE IF EXISTS trovio.assessment_items SET SCHEMA trovio_archive;
ALTER TABLE IF EXISTS trovio.assessment_responses SET SCHEMA trovio_archive;
ALTER TABLE IF EXISTS trovio.assessment_results SET SCHEMA trovio_archive;
ALTER TABLE IF EXISTS trovio.assessment_sessions SET SCHEMA trovio_archive;
ALTER TABLE IF EXISTS trovio.audit_changes SET SCHEMA trovio_archive;
ALTER TABLE IF EXISTS trovio.audit_logs SET SCHEMA trovio_archive;
ALTER TABLE IF EXISTS trovio.career_clusters SET SCHEMA trovio_archive;
ALTER TABLE IF EXISTS trovio.chat_aliases SET SCHEMA trovio_archive;
ALTER TABLE IF EXISTS trovio.chat_logs SET SCHEMA trovio_archive;
ALTER TABLE IF EXISTS trovio.class_members SET SCHEMA trovio_archive;
ALTER TABLE IF EXISTS trovio.data_evidence_records SET SCHEMA trovio_archive;
ALTER TABLE IF EXISTS trovio.data_reports SET SCHEMA trovio_archive;
ALTER TABLE IF EXISTS trovio.deadline_reminders SET SCHEMA trovio_archive;
ALTER TABLE IF EXISTS trovio.decision_scenario_items SET SCHEMA trovio_archive;
ALTER TABLE IF EXISTS trovio.decision_scenarios SET SCHEMA trovio_archive;
ALTER TABLE IF EXISTS trovio.feature_flags SET SCHEMA trovio_archive;
ALTER TABLE IF EXISTS trovio.goal_regions SET SCHEMA trovio_archive;
ALTER TABLE IF EXISTS trovio.goals SET SCHEMA trovio_archive;
ALTER TABLE IF EXISTS trovio.import_batches SET SCHEMA trovio_archive;
ALTER TABLE IF EXISTS trovio.major_careers SET SCHEMA trovio_archive;
ALTER TABLE IF EXISTS trovio.major_curriculum_blocks SET SCHEMA trovio_archive;
ALTER TABLE IF EXISTS trovio.major_curriculum_items SET SCHEMA trovio_archive;
ALTER TABLE IF EXISTS trovio.major_occupations SET SCHEMA trovio_archive;
ALTER TABLE IF EXISTS trovio.major_outcomes SET SCHEMA trovio_archive;
ALTER TABLE IF EXISTS trovio.major_work_styles SET SCHEMA trovio_archive;
ALTER TABLE IF EXISTS trovio.mbti_codes SET SCHEMA trovio_archive;
ALTER TABLE IF EXISTS trovio.model_configs SET SCHEMA trovio_archive;
ALTER TABLE IF EXISTS trovio.occupations SET SCHEMA trovio_archive;
ALTER TABLE IF EXISTS trovio.outcome_surveys SET SCHEMA trovio_archive;
ALTER TABLE IF EXISTS trovio.program_offering_methods SET SCHEMA trovio_archive;
ALTER TABLE IF EXISTS trovio.program_offerings SET SCHEMA trovio_archive;
ALTER TABLE IF EXISTS trovio.program_tuition_records SET SCHEMA trovio_archive;
ALTER TABLE IF EXISTS trovio.progress_logs SET SCHEMA trovio_archive;
ALTER TABLE IF EXISTS trovio.qa_answer_helpful_votes SET SCHEMA trovio_archive;
ALTER TABLE IF EXISTS trovio.qa_answer_reports SET SCHEMA trovio_archive;
ALTER TABLE IF EXISTS trovio.qa_answers SET SCHEMA trovio_archive;
ALTER TABLE IF EXISTS trovio.qa_questions SET SCHEMA trovio_archive;
ALTER TABLE IF EXISTS trovio.quiz_result_scores SET SCHEMA trovio_archive;
ALTER TABLE IF EXISTS trovio.quiz_results SET SCHEMA trovio_archive;
ALTER TABLE IF EXISTS trovio.recommendation_matches SET SCHEMA trovio_archive;
ALTER TABLE IF EXISTS trovio.recommendation_runs SET SCHEMA trovio_archive;
ALTER TABLE IF EXISTS trovio.review_flags SET SCHEMA trovio_archive;
ALTER TABLE IF EXISTS trovio.review_helpful_votes SET SCHEMA trovio_archive;
ALTER TABLE IF EXISTS trovio.review_reports SET SCHEMA trovio_archive;
ALTER TABLE IF EXISTS trovio.saved_programs SET SCHEMA trovio_archive;
ALTER TABLE IF EXISTS trovio.school_outcomes SET SCHEMA trovio_archive;
ALTER TABLE IF EXISTS trovio.school_reviews SET SCHEMA trovio_archive;
ALTER TABLE IF EXISTS trovio.school_submissions SET SCHEMA trovio_archive;
ALTER TABLE IF EXISTS trovio.score_profile_major_groups SET SCHEMA trovio_archive;
ALTER TABLE IF EXISTS trovio.score_profile_regions SET SCHEMA trovio_archive;
ALTER TABLE IF EXISTS trovio.score_profile_school_types SET SCHEMA trovio_archive;
ALTER TABLE IF EXISTS trovio.score_profile_subjects SET SCHEMA trovio_archive;
ALTER TABLE IF EXISTS trovio.score_profiles SET SCHEMA trovio_archive;
ALTER TABLE IF EXISTS trovio.share_comments SET SCHEMA trovio_archive;
ALTER TABLE IF EXISTS trovio.sus_responses SET SCHEMA trovio_archive;
ALTER TABLE IF EXISTS trovio.teacher_classes SET SCHEMA trovio_archive;
ALTER TABLE IF EXISTS trovio.user_sessions SET SCHEMA trovio_archive;
ALTER TABLE IF EXISTS trovio.wishlist_items SET SCHEMA trovio_archive;
ALTER TABLE IF EXISTS trovio.work_styles SET SCHEMA trovio_archive;
ALTER TABLE IF EXISTS trovio.school_staff SET SCHEMA trovio_archive;
ALTER TABLE IF EXISTS trovio.user_system_roles SET SCHEMA trovio_archive;
ALTER TABLE IF EXISTS trovio.system_roles SET SCHEMA trovio_archive;
COMMIT;

-- @migration 20261020_zz_finalize_account_roles.sql
BEGIN;
SET search_path TO trovio, public;

-- Preserve the legacy fields before removing obsolete role/persona columns.
CREATE TABLE trovio_archive.user_role_history (
  user_id TEXT PRIMARY KEY,
  legacy_profile JSONB NOT NULL,
  archived_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
INSERT INTO trovio_archive.user_role_history(user_id, legacy_profile)
SELECT id, jsonb_build_object(
  'user_role', user_role,
  'teacher_verification_status', teacher_verification_status,
  'teacher_verification_id', teacher_verification_id
) FROM users;

-- Materialize only privileges already granted by the old verified-email policy.
-- The migration runner supplies the existing ADMIN_EMAILS list as a local setting.
UPDATE users SET access_role='admin'
WHERE verified AND lower(email) IN (
  SELECT lower(btrim(value))
  FROM unnest(string_to_array(COALESCE(current_setting('trovio.legacy_admin_emails', true), ''), ',')) value
  WHERE btrim(value) <> ''
);

ALTER TABLE users DROP COLUMN user_role,
  DROP COLUMN teacher_verification_status,
  DROP COLUMN teacher_verification_id;

-- Retire stored records for features whose UI and API have already been removed.
-- Copy exact records first; the INSERT and DELETE share the same transaction.
CREATE TABLE trovio_archive.retired_role_documents (LIKE app_documents INCLUDING ALL);
INSERT INTO trovio_archive.retired_role_documents
SELECT * FROM app_documents WHERE collection IN ('teacher-class', 'teacher-verification', 'school-submission');
DELETE FROM app_documents WHERE collection IN ('teacher-class', 'teacher-verification', 'school-submission');

COMMENT ON COLUMN users.access_role IS 'Single source of authorization: user or admin. Review authors are users.';
COMMIT;

-- @migration 20261021_remove_additional_work_style_tables.sql
BEGIN;
SET search_path TO trovio, public;

DROP TABLE IF EXISTS major_group_work_styles CASCADE;
DROP TABLE IF EXISTS work_style_questions CASCADE;
DROP TABLE IF EXISTS work_axes CASCADE;

DO $archive$
DECLARE
  target TEXT;
BEGIN
  IF to_regnamespace('trovio_archive') IS NOT NULL THEN
    FOREACH target IN ARRAY ARRAY['major_group_work_styles', 'work_style_questions', 'work_axes'] LOOP
      EXECUTE format('DROP TABLE IF EXISTS trovio_archive.%I CASCADE', target);
    END LOOP;
  END IF;
END
$archive$;

COMMIT;

-- @migration 20261021_remove_quiz_teacher_channel.sql
BEGIN;
SET search_path TO trovio, public;

-- Hai tính năng đã bị gỡ khỏi sản phẩm: trắc nghiệm và kênh lớp giáo viên.
DROP TABLE IF EXISTS assessment_responses CASCADE;
DROP TABLE IF EXISTS assessment_results CASCADE;
DROP TABLE IF EXISTS assessment_sessions CASCADE;
DROP TABLE IF EXISTS assessment_items CASCADE;
DROP TABLE IF EXISTS assessment_definitions CASCADE;
DROP TABLE IF EXISTS quiz_result_scores CASCADE;
DROP TABLE IF EXISTS quiz_results CASCADE;
DROP TABLE IF EXISTS riasec_questions CASCADE;
DROP TABLE IF EXISTS riasec_type_weights CASCADE;
DROP TABLE IF EXISTS major_riasec CASCADE;
DROP TABLE IF EXISTS riasec_types CASCADE;
DROP TABLE IF EXISTS work_styles CASCADE;
DROP TABLE IF EXISTS mbti_codes CASCADE;
DROP TABLE IF EXISTS class_members CASCADE;
DROP TABLE IF EXISTS teacher_classes CASCADE;

DO $archive$
DECLARE
  target TEXT;
BEGIN
  IF to_regnamespace('trovio_archive') IS NOT NULL THEN
    FOREACH target IN ARRAY ARRAY[
      'assessment_responses', 'assessment_results', 'assessment_sessions', 'assessment_items', 'assessment_definitions',
      'quiz_result_scores', 'quiz_results', 'riasec_questions', 'riasec_type_weights', 'major_riasec', 'riasec_types',
      'work_styles', 'mbti_codes', 'class_members', 'teacher_classes'
    ] LOOP
      EXECUTE format('DROP TABLE IF EXISTS trovio_archive.%I CASCADE', target);
    END LOOP;
  END IF;
END
$archive$;

DELETE FROM app_documents
WHERE collection IN ('teacher-class', 'teacher-verification', 'quiz-config', 'riasec');

DELETE FROM analytics_events
WHERE event IN ('quiz_done', 'quiz_started', 'style_done', 'mbti_added');
ALTER TABLE analytics_events DROP CONSTRAINT IF EXISTS analytics_events_event_check;
ALTER TABLE analytics_events ADD CONSTRAINT analytics_events_event_check
  CHECK (event IN ('visit', 'score_saved', 'program_saved', 'wishlist_added', 'share_created', 'chat_asked'));

DELETE FROM notifications WHERE kind = 'class-reminder';
ALTER TABLE notifications DROP CONSTRAINT IF EXISTS notifications_kind_check;
ALTER TABLE notifications ADD CONSTRAINT notifications_kind_check
  CHECK (kind IN ('reminder', 'supplementary', 'qa-answer', 'school-submission'));

-- Existing installations may still have the retired recommendation configuration.
DO $legacy_recommend_rules$
BEGIN
  IF to_regclass('trovio.recommend_rules') IS NOT NULL THEN
    DELETE FROM recommend_rules WHERE kind = 'riasec-match';
    ALTER TABLE recommend_rules DROP CONSTRAINT IF EXISTS recommend_rules_kind_check;
    ALTER TABLE recommend_rules ADD CONSTRAINT recommend_rules_kind_check
      CHECK (kind IN ('budget', 'diversity', 'goal-priority', 'min-years', 'boost-cutoff', 'boost-school-type'));
  END IF;
END
$legacy_recommend_rules$;

ALTER TABLE IF EXISTS audit_logs DROP CONSTRAINT IF EXISTS audit_logs_target_type_check;
ALTER TABLE IF EXISTS audit_logs ADD CONSTRAINT audit_logs_target_type_check
  CHECK (target_type IN ('program', 'qa', 'timeline', 'chat-alias', 'school', 'major', 'rules', 'import', 'user', 'school-submission'));

ALTER TABLE users
  DROP COLUMN IF EXISTS teacher_verification_status,
  DROP COLUMN IF EXISTS teacher_verification_id;

COMMIT;

-- @migration 20261114_legacy_major_defaults.sql
BEGIN;

-- Older installations retain these retired columns. Current writers omit them.
-- Preserve existing values/defaults and leave installations without the columns alone.
DO $legacy_major_defaults$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'trovio' AND table_name = 'majors'
      AND column_name = 'demand' AND column_default IS NULL
  ) THEN
    ALTER TABLE trovio.majors ALTER COLUMN demand SET DEFAULT 'Trung bình';
  END IF;
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'trovio' AND table_name = 'majors'
      AND column_name = 'growth' AND column_default IS NULL
  ) THEN
    ALTER TABLE trovio.majors ALTER COLUMN growth SET DEFAULT 0;
  END IF;
END
$legacy_major_defaults$;

COMMIT;

-- @migration 20261115_remove_dashboard_features.sql
BEGIN;
SET search_path TO trovio, public;

-- Remove the retired news, recommendation configuration and admission calendar modules.
DROP VIEW IF EXISTS published_news;
DROP TABLE IF EXISTS news_post_events;
DROP TABLE IF EXISTS news_posts;
DROP TABLE IF EXISTS news_articles;
DROP TABLE IF EXISTS news_categories;
DROP FUNCTION IF EXISTS news_post_guard();
DROP TABLE IF EXISTS recommend_rule_params;
DROP TABLE IF EXISTS recommend_rules;
DROP TABLE IF EXISTS recommend_weights;
DROP TABLE IF EXISTS deadline_reminders;
DROP TABLE IF EXISTS reminder_log;
DROP TABLE IF EXISTS timeline_config;

-- Earlier installations archived reminder subscriptions with a foreign key to timeline_events.
DO $retired_archive$
DECLARE
  target TEXT;
BEGIN
  IF to_regnamespace('trovio_archive') IS NOT NULL THEN
    FOREACH target IN ARRAY ARRAY[
      'deadline_reminders', 'reminder_log', 'timeline_config', 'timeline_events',
      'recommend_rule_params', 'recommend_rules', 'recommend_weights',
      'news_post_events', 'news_posts', 'news_articles', 'news_categories'
    ] LOOP
      EXECUTE format('DROP TABLE IF EXISTS trovio_archive.%I', target);
    END LOOP;
  END IF;
END
$retired_archive$;

DROP TABLE IF EXISTS timeline_events;
ALTER TABLE users DROP COLUMN IF EXISTS email_reminders;

DELETE FROM app_documents
WHERE collection IN ('recommend-config', 'timeline-config', 'reminder-log', 'news-post', 'news-category')
   OR (collection = 'notification' AND payload->>'kind' = 'reminder')
   OR (collection = 'audit' AND payload->>'targetType' IN ('rules', 'timeline'));

UPDATE app_documents
SET payload = payload - 'reminders', updated_at = now()
WHERE collection = 'user-data' AND payload ? 'reminders';

DELETE FROM notifications WHERE kind = 'reminder';
ALTER TABLE notifications DROP CONSTRAINT IF EXISTS notifications_kind_check;
ALTER TABLE notifications ADD CONSTRAINT notifications_kind_check
  CHECK (kind IN ('supplementary', 'qa-answer', 'school-submission'));

COMMIT;

-- @migration 20261115_restore_donations.sql
BEGIN;
SET search_path TO trovio, public;

CREATE TABLE IF NOT EXISTS donations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  donor_name TEXT NOT NULL,
  donor_email TEXT,
  amount NUMERIC(12, 2) NOT NULL CHECK (amount >= 10000),
  message TEXT,
  order_info TEXT NOT NULL,
  vnp_txn_ref TEXT NOT NULL UNIQUE,
  vnp_transaction_no TEXT,
  vnp_bank_code TEXT,
  vnp_card_type TEXT,
  vnp_pay_date TIMESTAMPTZ,
  vnp_response_code TEXT,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'success', 'failed', 'cancelled')),
  ip_address TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  paid_at TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS idx_donations_status ON donations(status);
CREATE INDEX IF NOT EXISTS idx_donations_created_at ON donations(created_at DESC);

DO $donations_trigger$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgrelid = 'trovio.donations'::regclass AND tgname = 'trg_donations_touch') THEN
    CREATE TRIGGER trg_donations_touch BEFORE UPDATE ON donations
      FOR EACH ROW EXECUTE FUNCTION touch_updated_at();
  END IF;
END
$donations_trigger$;

COMMIT;

-- @migration 20261116_doc_requirements.sql
BEGIN;
SET search_path TO trovio, public;

-- Lịch sử đóng góp của từng tài khoản (người chưa đăng nhập vẫn ủng hộ ẩn danh như cũ).
ALTER TABLE donations ADD COLUMN IF NOT EXISTS user_id TEXT REFERENCES users(id) ON DELETE SET NULL;
CREATE INDEX IF NOT EXISTS idx_donations_user ON donations(user_id, created_at DESC) WHERE user_id IS NOT NULL;

-- Thông tin học thuật và nghề nghiệp của ngành (tách bảng để không đổi bảng majors đang có).
CREATE TABLE IF NOT EXISTS major_career_info (
  major_id           TEXT PRIMARY KEY REFERENCES majors(id) ON DELETE CASCADE,
  knowledge          TEXT NOT NULL DEFAULT '',
  career_orientation TEXT NOT NULL DEFAULT '',
  careers            TEXT[] NOT NULL DEFAULT '{}',
  updated_at         TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Danh mục sở thích / lĩnh vực nghề nghiệp do quản trị viên quản lý.
CREATE TABLE IF NOT EXISTS interests (
  id          TEXT PRIMARY KEY CHECK (id ~ '^[a-z0-9][a-z0-9-]{1,59}$'),
  name        TEXT NOT NULL CHECK (length(name) BETWEEN 2 AND 80),
  kind        TEXT NOT NULL CHECK (kind IN ('interest', 'field')),
  description TEXT NOT NULL DEFAULT '',
  hidden      BOOLEAN NOT NULL DEFAULT false,
  position    INTEGER NOT NULL DEFAULT 0,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS interest_majors (
  interest_id TEXT NOT NULL REFERENCES interests(id) ON DELETE CASCADE,
  major_id    TEXT NOT NULL REFERENCES majors(id) ON DELETE CASCADE,
  PRIMARY KEY (interest_id, major_id)
);
CREATE INDEX IF NOT EXISTS interest_majors_major_idx ON interest_majors(major_id);
CREATE TABLE IF NOT EXISTS subject_majors (
  subject_id TEXT NOT NULL REFERENCES subjects(id) ON DELETE CASCADE,
  major_id   TEXT NOT NULL REFERENCES majors(id) ON DELETE CASCADE,
  PRIMARY KEY (subject_id, major_id)
);
CREATE INDEX IF NOT EXISTS subject_majors_major_idx ON subject_majors(major_id);

-- Dữ liệu tuyển sinh theo từng năm: mỗi (chương trình, năm) có một dòng, kể cả khi không đổi so với năm trước.
CREATE TABLE IF NOT EXISTS program_year_data (
  program_id       TEXT NOT NULL REFERENCES programs(id) ON DELETE CASCADE,
  year             SMALLINT NOT NULL CHECK (year BETWEEN 2000 AND 2100),
  tuition_min      NUMERIC(8, 2) CHECK (tuition_min IS NULL OR tuition_min >= 0),
  tuition_max      NUMERIC(8, 2) CHECK (tuition_max IS NULL OR tuition_max >= 0),
  quota            INTEGER CHECK (quota IS NULL OR quota >= 0),
  admission_status TEXT NOT NULL DEFAULT 'chua-cong-bo' CHECK (admission_status IN ('dang-tuyen', 'tam-dung', 'ngung-tuyen', 'chua-cong-bo')),
  note             TEXT NOT NULL DEFAULT '',
  updated_by       TEXT,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (program_id, year),
  CHECK (tuition_min IS NULL OR tuition_max IS NULL OR tuition_max >= tuition_min)
);

-- Nguồn thông tin bổ sung cho trợ lý AI (câu hỏi thường gặp, ghi chú, đường dẫn tham khảo).
CREATE TABLE IF NOT EXISTS ai_sources (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title      TEXT NOT NULL CHECK (length(title) BETWEEN 3 AND 120),
  kind       TEXT NOT NULL CHECK (kind IN ('faq', 'note', 'link')),
  keywords   TEXT NOT NULL DEFAULT '',
  content    TEXT NOT NULL CHECK (length(content) BETWEEN 1 AND 4000),
  url        TEXT CHECK (url IS NULL OR url ~ '^https://'),
  enabled    BOOLEAN NOT NULL DEFAULT true,
  hits       INTEGER NOT NULL DEFAULT 0,
  created_by TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Lượt quan tâm và tìm kiếm ẩn danh (chỉ ghi khi người dùng đồng ý thống kê).
CREATE TABLE IF NOT EXISTS usage_events (
  day       DATE NOT NULL,
  kind      TEXT NOT NULL CHECK (kind IN ('school_view', 'major_view', 'program_view', 'search')),
  entity_id TEXT NOT NULL DEFAULT '',
  anon_id   TEXT NOT NULL CHECK (length(anon_id) BETWEEN 8 AND 64),
  hits      INTEGER NOT NULL DEFAULT 1,
  PRIMARY KEY (day, kind, entity_id, anon_id)
);
CREATE INDEX IF NOT EXISTS usage_events_kind_idx ON usage_events(kind, day);

DO $doc_triggers$
DECLARE t TEXT;
BEGIN
  FOREACH t IN ARRAY ARRAY['major_career_info', 'interests', 'program_year_data', 'ai_sources'] LOOP
    IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgrelid = ('trovio.' || t)::regclass AND tgname = 'trg_' || t || '_touch') THEN
      EXECUTE format('CREATE TRIGGER %I BEFORE UPDATE ON %I FOR EACH ROW EXECUTE FUNCTION touch_updated_at()', 'trg_' || t || '_touch', t);
    END IF;
  END LOOP;
END
$doc_triggers$;

COMMIT;

-- @migration 20261117_usage_interest_actions.sql
BEGIN;
SET search_path TO trovio, public;

-- Ngoài lượt xem, ghi nhận cả lượt lưu trường/ngành/chương trình và thêm nguyện vọng để thống kê mức quan tâm.
ALTER TABLE usage_events DROP CONSTRAINT IF EXISTS usage_events_kind_check;
ALTER TABLE usage_events ADD CONSTRAINT usage_events_kind_check
  CHECK (kind IN ('school_view', 'major_view', 'program_view', 'search', 'school_save', 'major_save', 'program_save', 'wishlist_add'));

COMMIT;

-- @migration 20261118_integrity_constraints_indexes.sql
BEGIN;
SET search_path TO trovio, public;

-- Dấu vết người quản trị phải trỏ tới tài khoản thật. Khi tài khoản bị xóa,
-- dữ liệu tuyển sinh và nguồn tham khảo vẫn được giữ nguyên.
ALTER TABLE program_year_data
  ADD CONSTRAINT program_year_data_updated_by_fkey
  FOREIGN KEY (updated_by) REFERENCES users(id) ON DELETE SET NULL NOT VALID;
ALTER TABLE ai_sources
  ADD CONSTRAINT ai_sources_created_by_fkey
  FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL NOT VALID;
ALTER TABLE program_year_data VALIDATE CONSTRAINT program_year_data_updated_by_fkey;
ALTER TABLE ai_sources VALIDATE CONSTRAINT ai_sources_created_by_fkey;

-- PostgreSQL không tự tạo index ở phía tham chiếu của khóa ngoại. Các index
-- này tránh quét toàn bảng và giữ thời gian khóa ngắn khi cập nhật/xóa bảng cha.
DO $optional_fk_indexes$
BEGIN
  -- Một số database nâng cấp lâu năm còn bảng này; bản cài mới đã loại bỏ nó.
  IF to_regclass('trovio.benchmarks') IS NOT NULL THEN
    CREATE INDEX IF NOT EXISTS benchmarks_source_idx ON benchmarks(source_id);
  END IF;
END
$optional_fk_indexes$;
CREATE INDEX IF NOT EXISTS combo_subjects_subject_idx ON combo_subjects(subject_id);
CREATE INDEX IF NOT EXISTS learning_materials_created_by_idx ON learning_materials(created_by);
CREATE INDEX IF NOT EXISTS learning_materials_updated_by_idx ON learning_materials(updated_by);
CREATE INDEX IF NOT EXISTS material_events_actor_idx ON material_events(actor_id);
CREATE INDEX IF NOT EXISTS program_admission_methods_method_idx ON program_admission_methods(method_code);
CREATE INDEX IF NOT EXISTS program_combos_combo_idx ON program_combos(combo_code);
CREATE INDEX IF NOT EXISTS program_year_data_updated_by_idx ON program_year_data(updated_by) WHERE updated_by IS NOT NULL;
CREATE INDEX IF NOT EXISTS ai_sources_created_by_idx ON ai_sources(created_by) WHERE created_by IS NOT NULL;

COMMIT;

-- @migration 20261119_school_logo_resolution.sql
BEGIN;
SET search_path TO trovio, public;

-- Verified larger official images replace only known previous sources.
-- Preserve any logo subsequently entered by an administrator.
UPDATE schools AS school
SET logo_url = source.new_url, updated_at = now()
FROM (VALUES
  ('BKA', 'https://hust.edu.vn/uploads/sys/logo-dhbk-1-02_130_191.png', 'https://hust.edu.vn/uploads/sys/logo-dhbk-1-02_130_191.png'),
  ('BVS', 'https://raw.githubusercontent.com/VNOI-Admin/uni-logo/master/logo/58.png', 'https://www.google.com/s2/favicons?domain=tuyensinh.ptithcm.edu.vn&sz=256'),
  ('BVU', 'https://bvu.edu.vn/wp-content/uploads/Logo_header.png', 'https://bvu.edu.vn/wp-content/uploads/2024/10/image/jpeg/230727-BVU-Logo-Tagline-VIE-02.jpg'),
  ('CSS', 'https://dhcsnd.edu.vn/_next/image?url=%2Flogo_new.png&w=96&q=75', 'https://dhcsnd.edu.vn/logo_new.png'),
  ('DCL', 'https://mku.edu.vn/dist/2020/08/logo100x100-36x36.png', 'https://mku.edu.vn/dist/2020/08/logo-DHCL.jpg'),
  ('DHV', 'https://dhv.edu.vn/wp-content/uploads/2025/09/cropped-dhv-logo.png', 'https://dhv.edu.vn/wp-content/uploads/2025/09/cropped-dhv-favicon.png'),
  ('DKC', 'https://raw.githubusercontent.com/VNOI-Admin/uni-logo/master/logo/83.png', 'https://www.hutech.edu.vn/images/logo/logo.png'),
  ('DLA', 'https://daihoclongan.edu.vn/templates/dla122020/img/logo1.png', 'https://daihoclongan.edu.vn/templates/dla122020/img/dla/logo.png'),
  ('DNT', 'https://raw.githubusercontent.com/VNOI-Admin/uni-logo/master/logo/73.png', 'https://huflit.edu.vn/wp-content/uploads/huflit-brand/logo-huflit-vi-400.png'),
  ('DNU', 'https://dnpu.edu.vn/thumbs/115x115x2/upload/photo/logodhdn-copy-6975.png', 'https://dnpu.edu.vn/upload/photo/favicon-4784.png'),
  ('DTM', 'https://hcmunre.edu.vn/wp-content/themes/hcmunre/assets/img/logo-hcmunre-vi.webp', 'https://hcmunre.edu.vn/wp-content/uploads/2026/09/site-icon-512.png'),
  ('DTT', 'https://raw.githubusercontent.com/VNOI-Admin/uni-logo/master/logo/71.png', 'https://tdtu.edu.vn/sites/www/files/logo_2.png'),
  ('DVH', 'https://raw.githubusercontent.com/VNOI-Admin/uni-logo/master/logo/105.png', 'https://vhu.edu.vn/Resources/ImagePhoto/logo-heb-vi.png'),
  ('DVL', 'https://raw.githubusercontent.com/VNOI-Admin/uni-logo/master/logo/112.png', 'https://www.vlu.edu.vn/icons/favicon_logo.png'),
  ('DVT', 'https://raw.githubusercontent.com/VNOI-Admin/uni-logo/master/logo/82.png', 'https://www.tvu.edu.vn/img/tvu/logo-tvu-main.png'),
  ('EIU', 'https://eiu.edu.vn/wp-content/uploads/2026/01/cropped-EIU-LOGO-1-1.png', 'https://eiu.edu.vn/wp-content/uploads/2025/03/cropped-Favicon-EIU-1.png'),
  ('HHK', 'https://vau.edu.vn/wp-content/uploads/2026/08/cropped-Logo_VAA-2026-vuong-32x32.png', 'https://vau.edu.vn/wp-content/uploads/2026/08/cropped-Logo_VAA-2026-vuong.png'),
  ('HIU', 'https://raw.githubusercontent.com/VNOI-Admin/uni-logo/master/logo/85.png', 'https://hiu.vn/wp-content/uploads/2020/02/Logo-HBU-Final.png'),
  ('KSA', 'https://ueh.edu.vn/images/logo_ueh.png', 'https://ueh.edu.vn/images/ueh-logo.jpg'),
  ('KSV', 'https://ueh.edu.vn/images/logo_ueh.png', 'https://ueh.edu.vn/images/ueh-logo.jpg'),
  ('MBS', 'https://raw.githubusercontent.com/VNOI-Admin/uni-logo/master/logo/67.png', 'https://www.google.com/s2/favicons?domain=ou.edu.vn&sz=256'),
  ('MIT', 'https://mit.vn/wp-content/uploads/2024/02/cropped-logo-new-2024-32x32.png', 'https://mit.vn/wp-content/uploads/2024/02/cropped-logo-new-2024.png'),
  ('QSB', 'https://raw.githubusercontent.com/VNOI-Admin/uni-logo/master/logo/6.png', 'https://hcmut.edu.vn/img/bk.png'),
  ('QSX', 'https://raw.githubusercontent.com/VNOI-Admin/uni-logo/master/logo/51.png', 'https://cms.hcmussh.edu.vn/api/file/6acfbf4a-3099-4236-83b4-8051a060323e.webp'),
  ('SGD', 'https://raw.githubusercontent.com/VNOI-Admin/uni-logo/master/logo/96.png', 'https://www.sgu.edu.vn/wp-content/uploads/2026/01/logo_SGU.png'),
  ('SPS', 'https://raw.githubusercontent.com/VNOI-Admin/uni-logo/master/logo/8.png', 'https://hcmue.edu.vn/images/Logo_Banner_SP/Logo-HCMUE-new.png'),
  ('STS', 'https://upes.edu.vn/wp-content/uploads/2023/05/logonew.png', 'https://upes.edu.vn/wp-content/uploads/2023/07/Logo-Truong-Final.png'),
  ('TCT', 'https://raw.githubusercontent.com/VNOI-Admin/uni-logo/master/logo/40.png', 'https://www.ctu.edu.vn/images/upload/logo.png'),
  ('TDM', 'https://raw.githubusercontent.com/VNOI-Admin/uni-logo/master/logo/61.png', 'https://tdmu.edu.vn/img/brand/Asset%203.png'),
  ('TTG', 'https://raw.githubusercontent.com/VNOI-Admin/uni-logo/master/logo/102.png', 'https://tgu.edu.vn/favicons/safari-pinned-tab.svg'),
  ('UMT', 'https://raw.githubusercontent.com/VNOI-Admin/uni-logo/master/logo/101.png', 'https://sdn.umt.edu.vn/Logo_UMT_2_ca6ac362e2.png'),
  ('VLU', 'https://raw.githubusercontent.com/VNOI-Admin/uni-logo/master/logo/109.png', 'https://vlute.edu.vn/dist/images/logo.png'),
  ('VTT', 'https://vttu.edu.vn/wp-content/uploads/2023/01/cropped-logo-truong-32x32.png', 'https://vttu.edu.vn/wp-content/uploads/2023/01/cropped-logo-truong.png'),
  ('YCT', 'https://ctump.edu.vn/favicon.ico?favicon.3rntl0xc_a84k.ico', 'https://vanphongtruong.ctump.edu.vn/storage/cms/images/builder/logo-ctump-vi-ce1589.webp'),
  ('YDS', 'https://ump.edu.vn/img/favicon.ico', 'https://ump.edu.vn/html/images/logo2.png')
) AS source(code, old_url, new_url)
WHERE school.code = source.code
  AND (school.logo_url IS NULL OR school.logo_url = source.old_url
    OR (school.code = 'BKA' AND school.logo_url = 'https://raw.githubusercontent.com/VNOI-Admin/uni-logo/master/logo/3.png'))
  AND school.logo_url IS DISTINCT FROM source.new_url;

COMMIT;



-- ==========================================================================
-- PHẦN BỔ SUNG: BẢNG HẾT HẠN DONATE + THUẬT TOÁN SQL + HIGH-SPEED INDEXES
-- ==========================================================================

CREATE EXTENSION IF NOT EXISTS pg_trgm;

-- Bảng lưu vết tạm các đơn donate hết hạn (>60p) đã xóa khỏi trovio.donations
-- nhằm tự động khôi phục lên Admin nếu phát sinh thanh toán muộn (phút 61+)
CREATE TABLE IF NOT EXISTS trovio.expired_donations (
  id UUID PRIMARY KEY,
  donor_name TEXT NOT NULL,
  donor_email TEXT,
  amount NUMERIC(12, 2) NOT NULL,
  message TEXT,
  order_info TEXT NOT NULL,
  vnp_txn_ref TEXT NOT NULL UNIQUE,
  ip_address TEXT,
  user_id TEXT,
  created_at TIMESTAMPTZ NOT NULL,
  expired_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'trovio'
      AND table_name = 'expired_donations'
      AND column_name = 'user_id'
      AND data_type <> 'text'
  ) THEN
    ALTER TABLE trovio.expired_donations
      ALTER COLUMN user_id TYPE TEXT USING user_id::text;
  END IF;
END $$;

-- Cập nhật mức ủng hộ tối thiểu >= 5.000 VNĐ
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'donations_amount_check'
      AND conrelid = 'trovio.donations'::regclass
  ) THEN
    ALTER TABLE trovio.donations DROP CONSTRAINT donations_amount_check;
  END IF;
  ALTER TABLE trovio.donations ADD CONSTRAINT donations_amount_check CHECK (amount >= 5000);
EXCEPTION WHEN duplicate_object THEN
  NULL;
END $$;

-- 1. Thuật toán chuẩn hóa tiếng Việt không dấu (IMMUTABLE để lập Index GIN)
CREATE OR REPLACE FUNCTION trovio.normalize_vi(input_text TEXT)
RETURNS TEXT
LANGUAGE SQL
IMMUTABLE
STRICT
PARALLEL SAFE
AS $$
  SELECT lower(
    translate(
      input_text,
      'àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđÀÁẠẢÃÂẦẤẬẨẪĂẰẮẶẲẴÈÉẸẺẼÊỀẾỆỂỄÌÍỊỈĨÒÓỌỎÕÔỒỐỘỔỖƠỜỚỢỞỠÙÚỤỦŨƯỪỨỰỬỮỲÝỴỶỸĐ',
      'aaaaaaaaaaaaaaaaaeeeeeeeeeeeiiiiiooooooooooooooooouuuuuuuuuuuyyyyydaaaaaaaaaaaaaaaaaeeeeeeeeeeeiiiiiooooooooooooooooouuuuuuuuuuuyyyyyd'
    )
  );
$$;

-- 2. Thuật toán tính điểm ưu tiên quy chế Bộ GD&ĐT 2023+ (giảm tuyến tính từ 22.5 điểm)
CREATE OR REPLACE FUNCTION trovio.calc_priority_score_2023(raw_total NUMERIC, base_priority NUMERIC)
RETURNS NUMERIC
LANGUAGE SQL
IMMUTABLE
STRICT
PARALLEL SAFE
AS $$
  SELECT LEAST(
    30.0,
    ROUND(
      raw_total + CASE
        WHEN raw_total < 22.5 THEN COALESCE(base_priority, 0)
        ELSE GREATEST(0, ((30.0 - raw_total) / 7.5) * COALESCE(base_priority, 0))
      END,
      2
    )
  );
$$;

-- 3. Thuật toán phân tầng cơ hội trúng tuyển (An toàn / Vừa sức / Thử sức)
CREATE OR REPLACE FUNCTION trovio.classify_admission_fit(candidate_score NUMERIC, cutoff_score NUMERIC)
RETURNS TEXT
LANGUAGE SQL
IMMUTABLE
STRICT
PARALLEL SAFE
AS $$
  SELECT CASE
    WHEN (candidate_score - cutoff_score) >= 1.0 THEN 'an-toan'
    WHEN (candidate_score - cutoff_score) >= -0.5 THEN 'vua-suc'
    ELSE 'thu-suc'
  END;
$$;

-- 4. Hệ thống Partial, Covering & GIN Trigram Indexes tốc độ cao (ESR Rule)
CREATE INDEX IF NOT EXISTS idx_programs_public_cover
  ON trovio.programs (school_id, major_id, id)
  INCLUDE (slug, name, admission_code, training_type, tuition_min, tuition_max)
  WHERE NOT hidden;

CREATE INDEX IF NOT EXISTS idx_program_combos_cover
  ON trovio.program_combos (program_id)
  INCLUDE (combo_code);

CREATE INDEX IF NOT EXISTS idx_program_cutoffs_cover
  ON trovio.program_cutoffs (program_id, method_code, year DESC)
  INCLUDE (score, is_estimated);

CREATE INDEX IF NOT EXISTS idx_program_methods_cover
  ON trovio.program_admission_methods (program_id, position)
  INCLUDE (method_code, name, description, requirement, tag);

CREATE INDEX IF NOT EXISTS idx_schools_public_region_type
  ON trovio.schools (region_code, type, name)
  WHERE NOT hidden;

CREATE INDEX IF NOT EXISTS idx_majors_public_group_name
  ON trovio.majors (group_id, name)
  WHERE NOT hidden;

CREATE INDEX IF NOT EXISTS idx_schools_name_trgm
  ON trovio.schools USING GIN (trovio.normalize_vi(name) gin_trgm_ops);

CREATE INDEX IF NOT EXISTS idx_majors_name_trgm
  ON trovio.majors USING GIN (trovio.normalize_vi(name) gin_trgm_ops);

CREATE INDEX IF NOT EXISTS idx_programs_name_trgm
  ON trovio.programs USING GIN (trovio.normalize_vi(name) gin_trgm_ops);

CREATE INDEX IF NOT EXISTS idx_expired_donations_txn_ref
  ON trovio.expired_donations (vnp_txn_ref);

