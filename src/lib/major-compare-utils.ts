/**
 * SHARED CLIENT/SERVER UTILS — Tên tiếng Anh tham chiếu & Tìm kiếm ngành thông minh không dấu.
 */
import type { Major } from "@/domain/types";
import { normalizeVi } from "./text";

/** Tên tiếng Anh chuẩn học thuật tham chiếu theo danh mục mã ngành phổ biến (chỉ phục vụ nhận diện & tìm kiếm). */
const COMMON_MAJOR_ENGLISH_NAMES: Record<string, string> = {
  "cong-nghe-thong-tin": "Information Technology (IT)",
  "khoa-hoc-may-tinh": "Computer Science (CS)",
  "ky-thuat-phan-mem": "Software Engineering (SE)",
  "tri-tue-nhan-tao": "Artificial Intelligence (AI)",
  "khoa-hoc-du-lieu": "Data Science",
  "an-toan-thong-tin": "Information Security / Cybersecurity",
  "he-thong-thong-tin": "Information Systems",
  "mang-may-tinh-va-truyen-thong-du-lieu": "Computer Networks & Data Communications",
  marketing: "Marketing",
  "quan-tri-kinh-doanh": "Business Administration",
  "kinh-doanh-quoc-te": "International Business",
  "thuong-mai-dien-tu": "E-Commerce",
  "tai-chinh-ngan-hang": "Finance & Banking",
  "ke-toan": "Accounting",
  "kiem-toan": "Auditing",
  "kinh-te": "Economics",
  "kinh-te-quoc-te": "International Economics",
  "logistics-va-quan-ly-chuoi-cung-ung": "Logistics & Supply Chain Management",
  "quan-tri-nhan-luc": "Human Resource Management",
  "quan-tri-dich-vu-du-lich-va-lu-hanh": "Tourism & Travel Services Management",
  "quan-tri-khach-san": "Hotel Management",
  "y-khoa": "Medicine (General Practitioner)",
  "rang-ham-mat": "Dentistry",
  "duoc-hoc": "Pharmacy",
  "dieu-duong": "Nursing",
  "ky-thuat-dien": "Electrical Engineering",
  "ky-thuat-dien-tu-vien-thong": "Electronics & Telecommunications Engineering",
  "ky-thuat-dieu-khien-va-tu-dong-hoa": "Control & Automation Engineering",
  "ky-thuat-co-khi": "Mechanical Engineering",
  "ky-thuat-co-dien-tu": "Mechatronics Engineering",
  "ky-thuat-o-to": "Automotive Engineering",
  "ky-thuat-xay-dung": "Civil Engineering",
  "kien-truc": "Architecture",
  "thiet-ke-do-hoa": "Graphic Design",
  "thiet-ke-noi-that": "Interior Design",
  "thiet-ke-thoi-trang": "Fashion Design",
  "truyen-thong-da-phuong-tien": "Multimedia Communications",
  "quan-he-cong-chung": "Public Relations (PR)",
  "bao-chi": "Journalism",
  "ngon-ngu-anh": "English Language",
  "ngon-ngu-nhat": "Japanese Language",
  "ngon-ngu-han-quoc": "Korean Language",
  "ngon-ngu-trung-quoc": "Chinese Language",
  "tam-ly-hoc": "Psychology",
  luat: "Law",
  "luat-kinh-te": "Economic Law",
  "quan-he-quoc-te": "International Relations",
  "su-pham-toan-hoc": "Mathematics Education",
  "su-pham-tieng-anh": "English Language Education",
  "giao-duc-tieu-hoc": "Primary Education",
  "giao-duc-mam-non": "Early Childhood Education",
  "cong-nghe-thuc-pham": "Food Technology",
  "cong-nghe-sinh-hoc": "Biotechnology",
  "khoa-hoc-moi-truong": "Environmental Science",
  "thu-y": "Veterinary Medicine",
};

export function resolveMajorEnglishName(major: Pick<Major, "id" | "slug">, profileEnglishName?: string | null): string | null {
  if (profileEnglishName?.trim()) return profileEnglishName.trim();
  return COMMON_MAJOR_ENGLISH_NAMES[major.id] ?? COMMON_MAJOR_ENGLISH_NAMES[major.slug] ?? null;
}

/**
 * Xếp hạng mức độ khớp tìm kiếm ngành học (Mục 5):
 * Hỗ trợ tên tiếng Việt, tên tiếng Anh, mã ngành 7 chữ số và từ khóa không dấu.
 */
export function scoreMajorSearchMatch(major: Major, rawQuery: string, englishName?: string | null): number {
  const q = normalizeVi(rawQuery.trim()).toLowerCase();
  if (!q) return 1;

  const code = normalizeVi(major.code || "").toLowerCase();
  const name = normalizeVi(major.name || "").toLowerCase();
  const en = normalizeVi(englishName ?? resolveMajorEnglishName(major) ?? "").toLowerCase();
  const summary = normalizeVi(major.summary || "").toLowerCase();

  if (code && code === q) return 100;
  if (name === q) return 96;
  if (en && en === q) return 94;
  if (code && code.startsWith(q)) return 90;
  if (name.startsWith(q)) return 85;
  if (en && en.startsWith(q)) return 80;
  if (name.includes(q)) return 70;
  if (en && en.includes(q)) return 65;
  if (summary.includes(q)) return 40;

  const tokens = q.split(/\s+/).filter(Boolean);
  if (tokens.length >= 2) {
    const haystack = `${code} ${name} ${en} ${summary}`;
    if (tokens.every((t) => haystack.includes(t))) return 55;
  }

  return 0;
}
