-- ==========================================================================
-- DỌN DẸP CÁC BẢNG TIẾNG ANH CŨ SAU KHI ĐÃ DEPLOY BẢN WEB TIẾNG VIỆT LÊN VERCEL
-- ⚠️ CHỈ CHẠY FILE NÀY SAU KHI:
--   1. Bản web mới dùng 100% bảng tiếng Việt đã deploy thành công lên Vercel.
--   2. Đã kiểm tra production chạy ổn định và dữ liệu mới ghi vào các bảng tiếng Việt.
--   3. Có sự xác nhận rõ ràng của quản trị viên.
-- ==========================================================================

BEGIN;

-- 1. Xoá 4 bảng tiếng Anh cũ trong trovio_chatbot
DROP TABLE IF EXISTS trovio_chatbot.ai_answer_cache CASCADE;
DROP TABLE IF EXISTS trovio_chatbot.domain_rules CASCADE;
DROP TABLE IF EXISTS trovio_chatbot.entity_lexicon CASCADE;
DROP TABLE IF EXISTS trovio_chatbot.kb_entries CASCADE;

-- 2. Xoá các View tiếng Anh cũ trong trovio
DROP VIEW IF EXISTS trovio.v_wishlists CASCADE;
DROP VIEW IF EXISTS trovio.v_verification_progress CASCADE;
DROP VIEW IF EXISTS trovio.v_public_programs CASCADE;
DROP VIEW IF EXISTS trovio.public_programs CASCADE;
DROP VIEW IF EXISTS trovio.published_materials CASCADE;
DROP VIEW IF EXISTS trovio.v_program_latest_cutoffs CASCADE;

-- 3. Xoá 40 bảng tiếng Anh cũ trong trovio (theo thứ tự phụ thuộc)
DROP TABLE IF EXISTS trovio.school_comparison_profiles CASCADE;
DROP TABLE IF EXISTS trovio.major_comparison_profiles CASCADE;
DROP TABLE IF EXISTS trovio.program_verified_fields CASCADE;
DROP TABLE IF EXISTS trovio.program_cutoffs CASCADE;
DROP TABLE IF EXISTS trovio.program_admission_methods CASCADE;
DROP TABLE IF EXISTS trovio.program_combos CASCADE;
DROP TABLE IF EXISTS trovio.program_baselines CASCADE;
DROP TABLE IF EXISTS trovio.program_year_data CASCADE;
DROP TABLE IF EXISTS trovio.major_career_info CASCADE;
DROP TABLE IF EXISTS trovio.major_code_review CASCADE;
DROP TABLE IF EXISTS trovio.interest_majors CASCADE;
DROP TABLE IF EXISTS trovio.interests CASCADE;
DROP TABLE IF EXISTS trovio.subject_majors CASCADE;
DROP TABLE IF EXISTS trovio.material_events CASCADE;
DROP TABLE IF EXISTS trovio.learning_materials CASCADE;
DROP TABLE IF EXISTS trovio.material_files CASCADE;
DROP TABLE IF EXISTS trovio.ai_sources CASCADE;
DROP TABLE IF EXISTS trovio.analytics_events CASCADE;
DROP TABLE IF EXISTS trovio.usage_events CASCADE;
DROP TABLE IF EXISTS trovio.expired_donations CASCADE;
DROP TABLE IF EXISTS trovio.donations CASCADE;
DROP TABLE IF EXISTS trovio.shares CASCADE;
DROP TABLE IF EXISTS trovio.notifications CASCADE;
DROP TABLE IF EXISTS trovio.app_documents CASCADE;
DROP TABLE IF EXISTS trovio.school_campuses CASCADE;
DROP TABLE IF EXISTS trovio.programs CASCADE;
DROP TABLE IF EXISTS trovio.majors CASCADE;
DROP TABLE IF EXISTS trovio.schools CASCADE;
DROP TABLE IF EXISTS trovio.major_groups CASCADE;
DROP TABLE IF EXISTS trovio.combo_subjects CASCADE;
DROP TABLE IF EXISTS trovio.combos CASCADE;
DROP TABLE IF EXISTS trovio.subjects CASCADE;
DROP TABLE IF EXISTS trovio.benchmarks CASCADE;
DROP TABLE IF EXISTS trovio.data_sources CASCADE;
DROP TABLE IF EXISTS trovio.admission_methods CASCADE;
DROP TABLE IF EXISTS trovio.priority_groups CASCADE;
DROP TABLE IF EXISTS trovio.priority_regions CASCADE;
DROP TABLE IF EXISTS trovio.regions CASCADE;
DROP TABLE IF EXISTS trovio.users CASCADE;
DROP TABLE IF EXISTS trovio.schema_migrations CASCADE;

COMMIT;
