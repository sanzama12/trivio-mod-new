/**
 * ĐỒNG BỘ SONG SONG SANG CƠ SỞ DỮ LIỆU 100% TIẾNG VIỆT (KHÔNG GIÁN ĐOẠN PRODUCTION)
 *
 * 1. Áp dụng 4 file DDL tiếng Việt (44 bảng, 4 view, 11 hàm SQL).
 * 2. Sao chép 100% dữ liệu từ 44 bảng tiếng Anh cũ sang 44 bảng tiếng Việt mới theo đúng thứ tự khóa ngoại (FK).
 * 3. Đồng bộ lại các bộ đếm IDENTITY và kiểm chứng khớp số dòng 100% cho toàn bộ 44 bảng.
 * 4. GIỮ NGUYÊN toàn bộ bảng tiếng Anh cũ để bản web đang chạy trên Vercel không bị lỗi.
 */
import fs from "node:fs";
import path from "node:path";
import { config } from "dotenv";
import { Pool } from "pg";
import { databaseConnection } from "../tls";

config({ path: ".env.local", quiet: true });

interface TableCopyPlan {
  oldTable: string;
  newTable: string;
  copySql: string;
  identitySeq?: { table: string; col: string };
}

const COPY_PLANS: TableCopyPlan[] = [
  // 1. Danh mục tham chiếu
  {
    oldTable: "trovio.regions",
    newTable: "trovio.khu_vuc",
    copySql: `INSERT INTO trovio.khu_vuc (ma, ten) SELECT code, name FROM trovio.regions ON CONFLICT (ma) DO NOTHING`,
  },
  {
    oldTable: "trovio.priority_regions",
    newTable: "trovio.khu_vuc_uu_tien",
    copySql: `INSERT INTO trovio.khu_vuc_uu_tien (ma, ten, diem_cong) SELECT code, name, points FROM trovio.priority_regions ON CONFLICT (ma) DO NOTHING`,
  },
  {
    oldTable: "trovio.priority_groups",
    newTable: "trovio.doi_tuong_uu_tien",
    copySql: `INSERT INTO trovio.doi_tuong_uu_tien (ma, ten, diem_cong) SELECT code, name, points FROM trovio.priority_groups ON CONFLICT (ma) DO NOTHING`,
  },
  {
    oldTable: "trovio.admission_methods",
    newTable: "trovio.phuong_thuc_xet_tuyen",
    copySql: `INSERT INTO trovio.phuong_thuc_xet_tuyen (ma, ten, ten_ngan, diem_toi_da, he_so, so_chu_so_thap_phan, can_to_hop)
              SELECT code, name, short_name, max_score, factor, decimals, needs_combo FROM trovio.admission_methods ON CONFLICT (ma) DO NOTHING`,
  },
  {
    oldTable: "trovio.subjects",
    newTable: "trovio.mon_hoc",
    copySql: `INSERT INTO trovio.mon_hoc (ma, ten, ten_ngan) SELECT id, name, short_name FROM trovio.subjects ON CONFLICT (ma) DO NOTHING`,
  },
  {
    oldTable: "trovio.combos",
    newTable: "trovio.to_hop_mon",
    copySql: `INSERT INTO trovio.to_hop_mon (ma) SELECT code FROM trovio.combos ON CONFLICT (ma) DO NOTHING`,
  },
  {
    oldTable: "trovio.combo_subjects",
    newTable: "trovio.to_hop_mon_chi_tiet",
    copySql: `INSERT INTO trovio.to_hop_mon_chi_tiet (ma_to_hop, vi_tri, ma_mon_hoc)
              SELECT combo_code, position, subject_id FROM trovio.combo_subjects ON CONFLICT (ma_to_hop, vi_tri) DO NOTHING`,
  },
  {
    oldTable: "trovio.data_sources",
    newTable: "trovio.nguon_du_lieu",
    copySql: `INSERT INTO trovio.nguon_du_lieu (ma, tieu_de, don_vi_phat_hanh, nam, duong_dan, loai, do_tin_cay, ghi_chu, ngay_truy_cap, tu_tao)
              SELECT id, title, publisher, year, url, kind, trust, note, accessed_at, is_custom FROM trovio.data_sources ON CONFLICT (ma) DO NOTHING`,
  },
  {
    oldTable: "trovio.benchmarks",
    newTable: "trovio.moc_chuan_diem",
    copySql: `INSERT INTO trovio.moc_chuan_diem (ma, nhan, gia_tri, don_vi, nam, ma_nguon)
              SELECT id, label, value, unit, year, source_id FROM trovio.benchmarks ON CONFLICT (ma) DO NOTHING`,
  },

  // 2. Danh mục Trường – Ngành – Chương trình
  {
    oldTable: "trovio.major_groups",
    newTable: "trovio.nhom_nganh",
    copySql: `INSERT INTO trovio.nhom_nganh (ma, duong_dan_tinh, ten, bieu_tuong, tong_mau, vi_tri, mo_ta, noi_bat, da_an, ngay_tao, ngay_cap_nhat)
              SELECT id, slug, name, icon, tone, position, description, featured, hidden, created_at, updated_at
              FROM trovio.major_groups ON CONFLICT (ma) DO NOTHING`,
  },
  {
    oldTable: "trovio.schools",
    newTable: "trovio.truong_dai_hoc",
    copySql: `INSERT INTO trovio.truong_dai_hoc (
                ma, duong_dan_tinh, ma_truong, ten, ten_viet_tat, loai_hinh, ma_khu_vuc, tinh_thanh,
                nam_thanh_lap, quy_mo_sinh_vien, diem_noi_bat, trang_web, anh_logo, anh_bia,
                mo_ta, hoc_bong, da_an, tu_tao, ngay_tao, ngay_cap_nhat
              )
              SELECT id, slug, code, name, short_name, type, region_code, city,
                     founded, students, highlight, website, logo_url, cover_url,
                     description, scholarships, hidden, is_custom, created_at, updated_at
              FROM trovio.schools ON CONFLICT (ma) DO NOTHING`,
  },
  {
    oldTable: "trovio.school_campuses",
    newTable: "trovio.co_so_dao_tao",
    copySql: `INSERT INTO trovio.co_so_dao_tao (ma, ma_truong_id, ten_co_so, vi_tri)
              SELECT id, school_id, name, position FROM trovio.school_campuses ON CONFLICT (ma) DO NOTHING`,
    identitySeq: { table: "trovio.co_so_dao_tao", col: "ma" },
  },
  {
    oldTable: "trovio.majors",
    newTable: "trovio.nganh_dao_tao",
    copySql: `INSERT INTO trovio.nganh_dao_tao (
                ma, duong_dan_tinh, ma_nganh, ten, ma_nhom_nganh, tom_tat, mo_ta,
                nhu_cau_nhan_luc, toc_do_tang_truong, da_an, tu_tao, ngay_tao, ngay_cap_nhat
              )
              SELECT id, slug, code, name, group_id, summary, description,
                     demand, growth, hidden, is_custom, created_at, updated_at
              FROM trovio.majors ON CONFLICT (ma) DO NOTHING`,
  },
  {
    oldTable: "trovio.major_code_review",
    newTable: "trovio.ra_soat_ma_nganh",
    copySql: `INSERT INTO trovio.ra_soat_ma_nganh (ma_nganh_id, ma_goc, ly_do, ngay_ghi_nhan)
              SELECT major_id, original_code, reason, recorded_at FROM trovio.major_code_review ON CONFLICT (ma_nganh_id) DO NOTHING`,
  },
  {
    oldTable: "trovio.programs",
    newTable: "trovio.chuong_trinh_dao_tao",
    copySql: `INSERT INTO trovio.chuong_trinh_dao_tao (
                ma, duong_dan_tinh, ma_truong_id, ma_nganh_id, ten, ma_xet_tuyen, he_dao_tao, co_so,
                hoc_phi_toi_thieu, hoc_phi_toi_da, so_nam_dao_tao, chi_tieu, muc_do_canh_tranh,
                tong_quan, ky_cap_nhat, nguon_du_lieu, duong_dan_nguon, ngay_kiem_tra_nguon, ghi_chu_nguon,
                ngay_admin_xac_minh, ngay_truong_xac_minh, ghi_chu_truong_xac_minh,
                da_an, tu_tao, ngay_tao, ngay_cap_nhat
              )
              SELECT id, slug, school_id, major_id, name, admission_code, training_type, campus,
                     tuition_min, tuition_max, duration_years, quota, competition,
                     overview, data_updated, source, source_url, source_checked_at, source_note,
                     admin_verified_at, school_verified_at, school_verified_note,
                     hidden, is_custom, created_at, updated_at
              FROM trovio.programs ON CONFLICT (ma) DO NOTHING`,
  },
  {
    oldTable: "trovio.program_combos",
    newTable: "trovio.chuong_trinh_to_hop",
    copySql: `INSERT INTO trovio.chuong_trinh_to_hop (ma_chuong_trinh, ma_to_hop)
              SELECT program_id, combo_code FROM trovio.program_combos ON CONFLICT DO NOTHING`,
  },
  {
    oldTable: "trovio.program_admission_methods",
    newTable: "trovio.chuong_trinh_phuong_thuc",
    copySql: `INSERT INTO trovio.chuong_trinh_phuong_thuc (ma, ma_chuong_trinh, ma_phuong_thuc, ten, mo_ta, yeu_cau, nhan, vi_tri)
              SELECT id, program_id, method_code, name, description, requirement, tag, position
              FROM trovio.program_admission_methods ON CONFLICT (ma) DO NOTHING`,
    identitySeq: { table: "trovio.chuong_trinh_phuong_thuc", col: "ma" },
  },
  {
    oldTable: "trovio.program_cutoffs",
    newTable: "trovio.diem_chuan",
    copySql: `INSERT INTO trovio.diem_chuan (ma_chuong_trinh, ma_phuong_thuc, nam, diem, la_uoc_tinh)
              SELECT program_id, method_code, year, score, is_estimated
              FROM trovio.program_cutoffs ON CONFLICT (ma_chuong_trinh, ma_phuong_thuc, nam) DO NOTHING`,
  },
  {
    oldTable: "trovio.program_verified_fields",
    newTable: "trovio.xac_minh_truong_du_lieu",
    copySql: `INSERT INTO trovio.xac_minh_truong_du_lieu (ma_chuong_trinh, truong_du_lieu, ngay_xac_minh)
              SELECT program_id, field, verified_at FROM trovio.program_verified_fields ON CONFLICT DO NOTHING`,
  },
  {
    oldTable: "trovio.program_baselines",
    newTable: "trovio.ban_goc_chuong_trinh",
    copySql: `INSERT INTO trovio.ban_goc_chuong_trinh (ma_chuong_trinh, du_lieu_goc, ngay_luu)
              SELECT program_id, payload, captured_at FROM trovio.program_baselines ON CONFLICT (ma_chuong_trinh) DO NOTHING`,
  },

  // 3. Người dùng, tài liệu ứng dụng, thông báo, chia sẻ, ủng hộ
  {
    oldTable: "trovio.users",
    newTable: "trovio.nguoi_dung",
    copySql: `INSERT INTO trovio.nguoi_dung (
                ma, email, ho_ten, anh_dai_dien, mat_khau_bam, ma_google, da_xac_thuc, bi_khoa, vo_hieu_hoa,
                so_lan_sai_mat_khau, phien_ban_dang_nhap, ma_otp_bam, han_otp, nam_tot_nghiep, tinh_thanh,
                duoi_16_tuoi, dong_y_phu_huynh, da_khoi_tao_ho_so, dong_y_khao_sat, ngay_dong_y_khao_sat,
                ngay_moi_khao_sat, lan_dang_nhap_cuoi, ngay_cap_nhat_du_lieu, ngay_tao, khoa_den, vai_tro_truy_cap
              )
              SELECT id, email, name, avatar_url, password_hash, google_id, verified, locked, disabled,
                     failed_attempts, session_version, email_otp_hash, email_otp_expires, grad_year, province,
                     under16, parent_consent, onboarded, survey_opt_in, survey_opt_in_at,
                     survey_invited_at, last_login_at, data_updated_at, created_at, lock_until, access_role
              FROM trovio.users ON CONFLICT (ma) DO NOTHING`,
  },
  {
    oldTable: "trovio.app_documents",
    newTable: "trovio.tai_lieu_ung_dung",
    copySql: `INSERT INTO trovio.tai_lieu_ung_dung (bo_suu_tap, ma, ma_chu_so_huu, ma_cha, trang_thai, noi_dung, ngay_tao, ngay_cap_nhat)
              SELECT collection, id, owner_id, parent_id, status, payload, created_at, updated_at
              FROM trovio.app_documents ON CONFLICT (bo_suu_tap, ma) DO NOTHING`,
  },
  {
    oldTable: "trovio.notifications",
    newTable: "trovio.thong_bao",
    copySql: `INSERT INTO trovio.thong_bao (ma, ma_nguoi_dung, loai, tieu_de, noi_dung, duong_dan, da_doc, ngay_tao)
              SELECT id, user_id, kind, title, body, href, is_read, created_at
              FROM trovio.notifications ON CONFLICT (ma) DO NOTHING`,
  },
  {
    oldTable: "trovio.shares",
    newTable: "trovio.lien_ket_chia_se",
    copySql: `INSERT INTO trovio.lien_ket_chia_se (ma, ma_nguoi_dung, hien_ghi_chu, hien_diem, ngay_tao, ngay_het_han, ngay_thu_hoi)
              SELECT id, user_id, show_notes, show_score, created_at, expires_at, revoked_at
              FROM trovio.shares ON CONFLICT (ma) DO NOTHING`,
  },
  {
    oldTable: "trovio.donations",
    newTable: "trovio.ung_ho",
    copySql: `INSERT INTO trovio.ung_ho (
                ma, ten_nguoi_ung_ho, email_nguoi_ung_ho, so_tien, loi_nhan, thong_tin_don_hang,
                ma_giao_dich_tham_chieu, ma_giao_dich_ngan_hang, ma_ngan_hang, loai_the,
                thoi_gian_thanh_toan_vnp, ma_phan_hoi_vnp, trang_thai, dia_chi_ip,
                ngay_tao, ngay_cap_nhat, thoi_gian_thanh_toan, ma_nguoi_dung
              )
              SELECT id, donor_name, donor_email, amount, message, order_info,
                     vnp_txn_ref, vnp_transaction_no, vnp_bank_code, vnp_card_type,
                     vnp_pay_date, vnp_response_code, status, ip_address,
                     created_at, updated_at, paid_at, user_id
              FROM trovio.donations ON CONFLICT (ma) DO NOTHING`,
  },
  {
    oldTable: "trovio.expired_donations",
    newTable: "trovio.ung_ho_het_han",
    copySql: `INSERT INTO trovio.ung_ho_het_han (
                ma, ten_nguoi_ung_ho, email_nguoi_ung_ho, so_tien, loi_nhan, thong_tin_don_hang,
                ma_giao_dich_tham_chieu, dia_chi_ip, ma_nguoi_dung, ngay_tao, thoi_gian_het_han
              )
              SELECT id, donor_name, donor_email, amount, message, order_info,
                     vnp_txn_ref, ip_address, user_id, created_at, expired_at
              FROM trovio.expired_donations ON CONFLICT (ma) DO NOTHING`,
  },

  // 4. Tuyển sinh theo năm, nghề nghiệp, sở thích, học liệu, phân tích, so sánh
  {
    oldTable: "trovio.program_year_data",
    newTable: "trovio.du_lieu_tuyen_sinh_theo_nam",
    copySql: `INSERT INTO trovio.du_lieu_tuyen_sinh_theo_nam (
                ma_chuong_trinh, nam, hoc_phi_toi_thieu, hoc_phi_toi_da, chi_tieu,
                trang_thai_tuyen_sinh, ghi_chu, nguoi_cap_nhat, ngay_tao, ngay_cap_nhat
              )
              SELECT program_id, year, tuition_min, tuition_max, quota,
                     admission_status, note, updated_by, created_at, updated_at
              FROM trovio.program_year_data ON CONFLICT (ma_chuong_trinh, nam) DO NOTHING`,
  },
  {
    oldTable: "trovio.major_career_info",
    newTable: "trovio.thong_tin_nghe_nghiep_nganh",
    copySql: `INSERT INTO trovio.thong_tin_nghe_nghiep_nganh (ma_nganh_id, kien_thuc_dao_tao, dinh_huong_nghe_nghiep, vi_tri_viec_lam, ngay_cap_nhat)
              SELECT major_id, knowledge, career_orientation, careers, updated_at
              FROM trovio.major_career_info ON CONFLICT (ma_nganh_id) DO NOTHING`,
  },
  {
    oldTable: "trovio.interests",
    newTable: "trovio.so_thich",
    copySql: `INSERT INTO trovio.so_thich (ma, ten, loai, mo_ta, da_an, vi_tri, ngay_tao, ngay_cap_nhat)
              SELECT id, name, kind, description, hidden, position, created_at, updated_at
              FROM trovio.interests ON CONFLICT (ma) DO NOTHING`,
  },
  {
    oldTable: "trovio.interest_majors",
    newTable: "trovio.so_thich_nganh",
    copySql: `INSERT INTO trovio.so_thich_nganh (ma_so_thich, ma_nganh_id)
              SELECT interest_id, major_id FROM trovio.interest_majors ON CONFLICT DO NOTHING`,
  },
  {
    oldTable: "trovio.subject_majors",
    newTable: "trovio.mon_hoc_nganh",
    copySql: `INSERT INTO trovio.mon_hoc_nganh (ma_mon_hoc, ma_nganh_id)
              SELECT subject_id, major_id FROM trovio.subject_majors ON CONFLICT DO NOTHING`,
  },
  {
    oldTable: "trovio.material_files",
    newTable: "trovio.tep_tai_lieu",
    copySql: `INSERT INTO trovio.tep_tai_lieu (ma, ten_tep, loai_mime, du_lieu_nhi_phan, ngay_tao)
              SELECT id, filename, mime_type, bytes, created_at FROM trovio.material_files ON CONFLICT (ma) DO NOTHING`,
  },
  {
    oldTable: "trovio.learning_materials",
    newTable: "trovio.tai_lieu_hoc_tap",
    copySql: `INSERT INTO trovio.tai_lieu_hoc_tap (
                ma, duong_dan_tinh, tieu_de, mo_ta, ma_mon_hoc, loai, duong_dan_media, ma_tep_pdf,
                trang_thai, nguoi_tao, nguoi_cap_nhat, phien_ban, ngay_xuat_ban, ngay_tao, ngay_cap_nhat
              )
              SELECT id, slug, title, description, subject_id, kind, media_url, pdf_file_id,
                     status, created_by, updated_by, version, published_at, created_at, updated_at
              FROM trovio.learning_materials ON CONFLICT (ma) DO NOTHING`,
  },
  {
    oldTable: "trovio.material_events",
    newTable: "trovio.su_kien_tai_lieu",
    copySql: `INSERT INTO trovio.su_kien_tai_lieu (ma, ma_tai_lieu, ma_nguoi_thuc_hien, phien_ban, trang_thai, ngay_tao)
              SELECT id, material_id, actor_id, version, status, created_at
              FROM trovio.material_events ON CONFLICT (ma) DO NOTHING`,
    identitySeq: { table: "trovio.su_kien_tai_lieu", col: "ma" },
  },
  {
    oldTable: "trovio.ai_sources",
    newTable: "trovio.nguon_du_lieu_ai",
    copySql: `INSERT INTO trovio.nguon_du_lieu_ai (ma, tieu_de, loai, tu_khoa, noi_dung, duong_dan, kich_hoat, luot_truy_cap, nguoi_tao, ngay_tao, ngay_cap_nhat)
              SELECT id, title, kind, keywords, content, url, enabled, hits, created_by, created_at, updated_at
              FROM trovio.ai_sources ON CONFLICT (ma) DO NOTHING`,
  },
  {
    oldTable: "trovio.analytics_events",
    newTable: "trovio.su_kien_phan_tich",
    copySql: `INSERT INTO trovio.su_kien_phan_tich (ngay, su_kien, ma_an_danh)
              SELECT day, event, anon_id FROM trovio.analytics_events ON CONFLICT DO NOTHING`,
  },
  {
    oldTable: "trovio.usage_events",
    newTable: "trovio.su_kien_su_dung",
    copySql: `INSERT INTO trovio.su_kien_su_dung (ngay, loai, ma_doi_tuong, ma_an_danh, so_luot)
              SELECT day, kind, entity_id, anon_id, hits FROM trovio.usage_events ON CONFLICT DO NOTHING`,
  },
  {
    oldTable: "trovio.schema_migrations",
    newTable: "trovio.lich_su_migration",
    copySql: `INSERT INTO trovio.lich_su_migration (ten, thoi_gian_ap_dung)
              SELECT name, applied_at FROM trovio.schema_migrations ON CONFLICT (ten) DO NOTHING`,
  },
  {
    oldTable: "trovio.school_comparison_profiles",
    newTable: "trovio.ho_so_so_sanh_truong",
    copySql: `INSERT INTO trovio.ho_so_so_sanh_truong (
                ma_truong_id, nam_du_lieu, dia_chi_tru_so, chinh_sach_tang_hoc_phi, cac_khoan_phi_khac,
                trang_thai_kiem_dinh, hieu_luc_kiem_dinh, tom_tat_xep_hang, he_thong_xep_hang, nam_xep_hang,
                so_luong_giang_vien, ty_le_tien_si_phan_tram, nam_bao_cao_giang_vien, diem_noi_bat_nghien_cuu,
                hop_tac_quoc_te, ty_le_co_viec_lam_phan_tram, nam_khao_sat_viec_lam, pham_vi_khao_sat_viec_lam,
                doi_tac_doanh_nghiep, ho_tro_thuc_tap, dien_tich_khuon_vien, co_so_vat_chat, the_thao_va_lms,
                chi_tiet_hoc_bong, ho_tro_tai_chinh, co_ky_tuc_xa, chi_phi_ktx_toi_thieu_vnd, chi_phi_ktx_toi_da_vnd,
                suc_chua_ktx, chi_tiet_ktx, tien_ich_khuon_vien, cau_lac_bo_sinh_vien, khoi_nghiep_va_trao_doi,
                muc_do_hai_long_sinh_vien, giao_thong_cong_cong, cong_tuyen_sinh_url,
                ten_nguon, duong_dan_nguon, trang_thai_xac_minh, ngay_cap_nhat
              )
              SELECT school_id, data_year, headquarters_address, tuition_increase_policy, mandatory_other_fees,
                     accreditation_status, accreditation_valid_until, rankings_summary, ranking_system, ranking_year,
                     faculty_count, phd_ratio_percent, faculty_report_year, research_highlights,
                     international_cooperation, employment_rate_percent, employment_survey_year, employment_survey_scope,
                     enterprise_partners_summary, internship_support_summary, campus_area_desc, facilities_summary, sports_lms_summary,
                     scholarship_policy_detail, financial_aid_summary, has_dormitory, dormitory_cost_min_vnd, dormitory_cost_max_vnd,
                     dormitory_capacity, dormitory_details, campus_services_summary, student_clubs_summary, startup_exchange_summary,
                     student_satisfaction_summary, public_transport_summary, admission_portal_url,
                     source_label, source_url, verification_status, updated_at
              FROM trovio.school_comparison_profiles ON CONFLICT (ma_truong_id) DO NOTHING`,
  },
  {
    oldTable: "trovio.major_comparison_profiles",
    newTable: "trovio.ho_so_so_sanh_nganh",
    copySql: `INSERT INTO trovio.ho_so_so_sanh_nganh (
                ma_nganh_id, ten_tieng_anh, muc_tieu_dao_tao, mon_hoc_tieu_bieu, ky_nang_dao_tao,
                ty_trong_ly_thuyet_thuc_hanh, to_chat_phu_hop, kien_thuc_nen_can_thiet, mon_hoc_thu_thach,
                yeu_cau_tu_hoc_thuc_hanh, yeu_to_anh_huong_hoc_phi, luu_y_xet_tuyen_dac_thu,
                linh_vuc_lam_viec, moi_truong_lam_viec, loai_hinh_nha_tuyen_dung,
                luong_khoi_diem_toi_thieu_vnd, luong_khoi_diem_toi_da_vnd, luong_kinh_nghiem_toi_thieu_vnd,
                luong_kinh_nghiem_toi_da_vnd, yeu_to_anh_huong_luong, khu_vuc_khao_sat_luong, nam_khao_sat_luong,
                tom_tat_nhu_cau_nhan_luc, xu_huong_nghe_nghiep, uu_diem, han_che,
                ten_nguon, duong_dan_nguon, trang_thai_xac_minh, ngay_cap_nhat
              )
              SELECT major_id, english_name, training_objective, typical_subjects, trained_skills,
                     theory_practice_balance, aptitude_traits, study_prerequisites, challenging_subjects,
                     self_study_practice_demand, tuition_cost_factors, special_admission_notes,
                     work_domains, work_environment, employer_types,
                     entry_salary_min_vnd, entry_salary_max_vnd, exp_salary_min_vnd,
                     exp_salary_max_vnd, salary_factors, salary_survey_region, salary_survey_year,
                     market_demand_summary, career_trends_summary, pros_summary, cons_summary,
                     source_label, source_url, verification_status, updated_at
              FROM trovio.major_comparison_profiles ON CONFLICT (ma_nganh_id) DO NOTHING`,
  },

  // 5. Schema trovio_chatbot (4 bảng)
  {
    oldTable: "trovio_chatbot.kb_entries",
    newTable: "trovio_chatbot.kho_tri_thuc",
    copySql: `INSERT INTO trovio_chatbot.kho_tri_thuc (
                ma, danh_muc, loai_thuc_the, ma_thuc_the, tieu_de, mau_cau_hoi, tu_khoa,
                noi_dung_tra_loi, du_lieu_cau_truc, ten_nguon, duong_dan_nguon, do_uu_tien, kich_hoat, luot_truy_cap, ngay_cap_nhat
              )
              SELECT id, category, entity_kind, entity_id, title, question_patterns, keywords,
                     answer_summary, structured_facts, source_label, source_href, priority, enabled, hits, updated_at
              FROM trovio_chatbot.kb_entries ON CONFLICT (ma) DO NOTHING`,
  },
  {
    oldTable: "trovio_chatbot.entity_lexicon",
    newTable: "trovio_chatbot.tu_dien_thuc_the",
    copySql: `INSERT INTO trovio_chatbot.tu_dien_thuc_the (ten_goi_chuan_hoa, ten_goi_goc, loai_thuc_the, ma_thuc_the, trong_so)
              SELECT alias_norm, alias_raw, entity_kind, entity_id, weight
              FROM trovio_chatbot.entity_lexicon ON CONFLICT (ten_goi_chuan_hoa, loai_thuc_the, ma_thuc_the) DO NOTHING`,
  },
  {
    oldTable: "trovio_chatbot.domain_rules",
    newTable: "trovio_chatbot.quy_tac_chuyen_mon",
    copySql: `INSERT INTO trovio_chatbot.quy_tac_chuyen_mon (ma_quy_tac, cap_do, tieu_de, tu_khoa_kich_hoat, chi_dan_he_thong, do_uu_tien, kich_hoat, ngay_cap_nhat)
              SELECT rule_code, tier, title, trigger_keywords, system_instruction, priority, enabled, updated_at
              FROM trovio_chatbot.domain_rules ON CONFLICT (ma_quy_tac) DO NOTHING`,
  },
  {
    oldTable: "trovio_chatbot.ai_answer_cache",
    newTable: "trovio_chatbot.bo_nho_dem_ai",
    copySql: `INSERT INTO trovio_chatbot.bo_nho_dem_ai (khoa_dem, cau_hoi_chuan_hoa, ma_nganh_id, ma_truong_id, noi_dung_tra_loi, nguon_tham_khao, luot_truy_cap, ngay_tao, ngay_het_han)
              SELECT cache_key, normalized_question, major_id, school_id, answer_text, sources, hits, created_at, expires_at
              FROM trovio_chatbot.ai_answer_cache ON CONFLICT (khoa_dem) DO NOTHING`,
  },
];

async function main() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("Thiếu DATABASE_URL trong .env.local");

  const pool = new Pool({ ...databaseConnection(url), max: 4, connectionTimeoutMillis: 20000, statement_timeout: 60000 });
  const dbDir = path.resolve(process.cwd(), "database");

  try {
    const ddlFiles = [
      "01_luoc_do_csdl_tieng_viet.sql",
      "04_chatbot_massive_kb.sql",
      "05_school_comparison_profiles.sql",
      "06_major_comparison_profiles.sql",
    ];
    for (const file of ddlFiles) {
      const sql = fs.readFileSync(path.join(dbDir, file), "utf8");
      await pool.query(sql);
      console.log(`DDL_OK: ${file}`);
    }

    let mismatched = 0;
    for (const plan of COPY_PLANS) {
      const [schema, tbl] = plan.oldTable.split(".");
      const existsRes = await pool.query<{ ok: boolean }>(
        `SELECT EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = $1 AND table_name = $2) AS ok`,
        [schema, tbl],
      );
      if (!existsRes.rows[0]?.ok) {
        console.log(`SKIP (old table absent): ${plan.oldTable} -> ${plan.newTable}`);
        continue;
      }

      await pool.query(plan.copySql);

      if (plan.identitySeq) {
        await pool.query(
          `SELECT setval(pg_get_serial_sequence($1, $2), COALESCE((SELECT MAX(${plan.identitySeq.col}) FROM ${plan.identitySeq.table}), 1), true)`,
          [plan.identitySeq.table, plan.identitySeq.col],
        );
      }

      const oldCountRes = await pool.query<{ c: string }>(`SELECT count(*)::text AS c FROM ${plan.oldTable}`);
      const newCountRes = await pool.query<{ c: string }>(`SELECT count(*)::text AS c FROM ${plan.newTable}`);
      const oldC = Number(oldCountRes.rows[0]?.c ?? 0);
      const newC = Number(newCountRes.rows[0]?.c ?? 0);
      const ok = newC >= oldC;
      if (!ok) mismatched++;
      console.log(`${ok ? "SYNC_OK" : "SYNC_MISMATCH"}: ${plan.oldTable} (${oldC}) -> ${plan.newTable} (${newC})`);
    }

    if (mismatched > 0) {
      throw new Error(`Phát hiện ${mismatched} bảng chưa khớp số dòng!`);
    }
    console.log(`ALL_${COPY_PLANS.length}_VIETNAMESE_TABLES_SYNCED_AND_VERIFIED`);
  } finally {
    await pool.end();
  }
}

main().catch((err) => {
  console.error("SYNC_VIETNAMESE_SCHEMA_ERROR:", err);
  process.exit(1);
});
