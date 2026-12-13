/**
 * SHARED CLIENT/SERVER UTILS — Chuẩn hóa phân loại trường, tìm kiếm không dấu thông minh & định dạng VNĐ.
 */
import type { School } from "@/domain/types";
import { INSTITUTION_KIND_LABELS, type InstitutionKind } from "@/domain/school-comparison";
import { normalizeVi } from "./text";

export function isCollegeInstitution(
  school: Pick<School, "name" | "shortName"> & Partial<Pick<School, "code" | "highlight">>,
): boolean {
  const norm = normalizeVi(`${school.name} ${school.shortName} ${school.highlight ?? ""}`).toLowerCase();
  if (/\bcao dang\b/.test(norm)) return true;
  const code = (school.code ?? "").trim().toUpperCase();
  return /^(CD[A-Z0-9]{2,}|C\d{2,}|.+_CD)$/.test(code);
}

export function classifySchoolInstitution(
  school: Pick<School, "name" | "shortName"> & Partial<Pick<School, "code" | "highlight">>,
): {
  kind: InstitutionKind;
  label: string;
} {
  const norm = normalizeVi(`${school.name} ${school.shortName}`).toLowerCase();
  let kind: InstitutionKind = "truong-dai-hoc";
  if (isCollegeInstitution(school)) kind = "truong-cao-dang";
  else if (/\bphan hieu\b/.test(norm)) kind = "phan-hieu";
  else if (/\bco so\b/.test(norm) && !/\bdai hoc quoc gia\b/.test(norm)) kind = "co-so";
  else if (/\bhoc vien\b/.test(norm)) kind = "hoc-vien";
  else if (/^(khoa|vien)\s+/.test(normalizeVi(school.name).toLowerCase())) kind = "khoa-truc-thuoc";
  return { kind, label: INSTITUTION_KIND_LABELS[kind] };
}

/**
 * Xếp hạng mức độ khớp tìm kiếm trường đại học (Mục 5):
 * Hỗ trợ tên đầy đủ, tên viết tắt, mã trường, tỉnh/thành phố, cơ sở đào tạo và từ khóa không dấu.
 * Ưu tiên khớp chính xác mã trường -> tên viết tắt -> đầu tên -> chứa từ khóa.
 */
export type SearchableSchoolLike = Pick<School, "name" | "shortName" | "code" | "city"> & {
  campuses?: string[];
  aliases?: string[];
};

export function scoreSchoolSearchMatch(school: SearchableSchoolLike, rawQuery: string): number {
  const q = normalizeVi(rawQuery.trim()).toLowerCase();
  if (!q) return 1;

  const code = normalizeVi(school.code || "").toLowerCase();
  const shortName = normalizeVi(school.shortName || "").toLowerCase();
  const name = normalizeVi(school.name || "").toLowerCase();
  const city = normalizeVi(school.city || "").toLowerCase();
  const campuses = normalizeVi((school.campuses ?? []).join(" ")).toLowerCase();
  const aliases = (school.aliases ?? []).map((a) => normalizeVi(a).toLowerCase()).filter(Boolean);

  if (code && code === q) return 100;
  if (shortName && shortName === q) return 95;
  if (aliases.some((a) => a === q)) return 92;
  if (code && code.startsWith(q)) return 90;
  if (shortName && shortName.startsWith(q)) return 85;
  if (
    name.startsWith(q) ||
    name.startsWith(`truong ${q}`) ||
    name.startsWith(`truong dai hoc ${q}`) ||
    name.startsWith(`truong cao dang ${q}`) ||
    name.startsWith(`cao dang ${q}`)
  ) {
    return 80;
  }
  if (aliases.some((a) => a.includes(q))) return 75;
  if (shortName.includes(q)) return 70;
  if (name.includes(q)) return 65;
  if (city.includes(q)) return 45;
  if (campuses.includes(q)) return 40;

  // Khớp đa từ (mọi từ đều xuất hiện trong hồ sơ trường)
  const tokens = q.split(/\s+/).filter(Boolean);
  if (tokens.length >= 2) {
    const haystack = `${code} ${shortName} ${name} ${city} ${campuses} ${aliases.join(" ")}`;
    if (tokens.every((t) => haystack.includes(t))) return 55;
  }

  return 0;
}

export function formatVndShort(amount: number): string {
  const tr = amount / 1_000_000;
  if (tr >= 1) {
    const rounded = Math.round(tr * 10) / 10;
    return `${rounded.toLocaleString("vi-VN")} tr VNĐ`;
  }
  return `${Math.round(amount).toLocaleString("vi-VN")} VNĐ`;
}
