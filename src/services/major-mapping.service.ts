import type { Major, MajorGroup, RiasecType } from "../domain/types";
import { normalizeVi } from "../lib/text";
import { isMajorCode } from "@database/identity";

export function normalizeAdmissionCode(value: string): string {
  return normalizeVi(value.trim())
    .toUpperCase()
    .replace(/^\((\d{1,3})\)\s*/, "$1-")
    .replace(/^(\d{1,3})[.)\s_-]+([A-Z0-9]+)/, "$1-$2")
    .replace(/[^A-Z0-9_.-]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
}

const SIX_DIGIT_MOET_SECTORS = new Set([
  "14", "21", "22", "31", "32", "34", "36", "38",
  "42", "44", "46", "48", "51", "52", "54", "58",
  "62", "64", "72", "76", "81", "84", "85", "86",
]);

/** National code embedded in a numbered, 6-digit, or school-specific admission code. */
export function normalizeMajorCode(value: string, trainingTypeHint = ""): string {
  const cleaned = normalizeVi(value.trim()).toUpperCase();
  if (!cleaned) return "";
  if (/^\d{7}$/.test(cleaned)) return cleaned;

  // Ví dụ: "1) 7480201", "(1) 7480201", "1-7480201", "1.7480201", "7480201CL", "7480201.01", "7220201 TT", "7480201_ĐB"
  const withoutOrdinal = cleaned.replace(/^(?:\(\d+\)\s*|\d+[.)_\s-]+)(?=[67]\d{6}(?:$|[A-Z._\s-]))/, "");
  if (/^\d{7}$/.test(withoutOrdinal)) return withoutOrdinal;

  const embedded7 = /^([67]\d{6})(?:[A-Z][A-Z0-9_\s.-]*|[\s._-]+[A-Z0-9_\s.-]+)$/.exec(withoutOrdinal);
  if (embedded7 && isMajorCode(embedded7[1])) return embedded7[1];

  // Khi có cột Hệ đào tạo ("Đại học" / "Cao đẳng" trong file cào dữ liệu), khôi phục số bậc 7/6 cho mã 6 số bị Excel cắt đầu
  if (trainingTypeHint.trim()) {
    const isCollege = normalizeVi(trainingTypeHint).toLowerCase().includes("cao dang");
    if (/^\d{6}$/.test(cleaned) && SIX_DIGIT_MOET_SECTORS.has(cleaned.slice(0, 2))) {
      return `${isCollege ? "6" : "7"}${cleaned}`;
    }
  }
  const cSix = /^C(\d{6})$/.exec(cleaned);
  if (cSix && SIX_DIGIT_MOET_SECTORS.has(cSix[1].slice(0, 2))) {
    return `6${cSix[1]}`;
  }

  return cleaned;
}

export function pickMajorByTrainingHint(matches: Major[], trainingTypeHint = ""): Major | undefined {
  if (matches.length === 0) return undefined;
  if (matches.length === 1) return matches[0];
  if (!trainingTypeHint.trim()) return undefined;
  const isCollege = normalizeVi(trainingTypeHint).toLowerCase().includes("cao dang");
  const preferredPrefix = isCollege ? "6" : "7";
  const byLevel = matches.find((m) => m.code.trim().startsWith(preferredPrefix));
  if (byLevel) return byLevel;
  const byStandard = matches.find((m) => isMajorCode(m.code.trim()));
  return byStandard ?? matches[0];
}

/** Shared by preview and save so accepted rows use the same major identity. */
export function resolveMajorForImport(majors: Major[], name: string, inputCode = "", trainingTypeHint = "") {
  const rawCode = inputCode.trim().toUpperCase();
  if (rawCode) {
    const exact = majors.filter((major) => major.code.trim().toUpperCase() === rawCode);
    if (exact.length === 1) return { major: exact[0], code: rawCode, ambiguous: false };
    if (exact.length > 1) return { major: undefined, code: rawCode, ambiguous: true };
  }

  const code = normalizeMajorCode(rawCode, trainingTypeHint);
  if (isMajorCode(code)) {
    const codeMatches = majors.filter((major) => major.code.trim().toUpperCase() === code);
    if (codeMatches.length > 1) return { major: undefined, code, ambiguous: true };
    return { major: findMajorForImport(majors, name, code), code, ambiguous: false };
  }

  // Mã nội bộ của trường (ACT02, BF1, IT1...): dò theo tên ngành chuẩn hóa + bậc đào tạo (Đại học 7xx vs Cao đẳng 6xx)
  const normalizedName = normalizeMajorIdentity(name);
  if (normalizedName && !/^\d+$/.test(normalizedName)) {
    const exactNameMatches = majors.filter((major) => normalizeMajorIdentity(major.name) === normalizedName);
    const pickedExact = pickMajorByTrainingHint(exactNameMatches, trainingTypeHint);
    if (pickedExact) {
      return { major: pickedExact, code: pickedExact.code, ambiguous: false };
    }
    if (exactNameMatches.length > 1) {
      return { major: undefined, code, ambiguous: true };
    }

    // Thử khớp theo tên ngành gốc đã lược bỏ phần mở ngoặc hệ/chuyên ngành (VD: "Ngôn ngữ Anh (Chất lượng cao)" -> "Ngôn ngữ Anh")
    const baseTitle = normalizeMajorIdentity(name.replace(/\([^)]*\)/g, " ").replace(/\s+-\s+.*$/, " "));
    if (baseTitle && baseTitle !== normalizedName && !/^\d+$/.test(baseTitle)) {
      const baseMatches = majors.filter((major) => normalizeMajorIdentity(major.name) === baseTitle);
      const pickedBase = pickMajorByTrainingHint(baseMatches, trainingTypeHint);
      if (pickedBase) {
        return { major: pickedBase, code: pickedBase.code, ambiguous: false };
      }
    }
  }

  return { major: undefined, code: "", ambiguous: false };
}

/** A stable identity used by imports. Punctuation and repeated spaces are irrelevant. */
export function normalizeMajorIdentity(value: string): string {
  return normalizeVi(value)
    .replace(/[^a-z0-9]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/** Match a canonical major by code; specialisation names belong to programs. */
export function findMajorForImport(majors: Major[], name: string, code?: string): Major | undefined {
  const normalizedCode = String(code ?? "").trim().toUpperCase();
  if (normalizedCode) {
    const matches = majors.filter((major) => major.code.trim().toUpperCase() === normalizedCode);
    if (matches.length) return matches.length === 1 ? matches[0] : undefined;
  }
  const normalizedName = normalizeMajorIdentity(name);
  if (normalizedName && !/^\d+$/.test(normalizedName)) {
    const matches = majors.filter((major) => normalizeMajorIdentity(major.name) === normalizedName &&
      (!normalizedCode || !major.code || major.code === normalizedCode));
    return matches.length === 1 ? matches[0] : undefined;
  }
  return undefined;
}

const NAME_RULES: ReadonlyArray<{ groupId: string; keywords: readonly string[] }> = [
  { groupId: "giao-duc", keywords: ["su pham", "giao duc", "giang day", "dao tao giao vien"] },
  { groupId: "y-duoc", keywords: ["rang ham mat", "phuc hoi chuc nang", "ky thuat xet nghiem", "y khoa", "y hoc", "duoc", "dieu duong", "ho sinh", "suc khoe", "dinh duong", "y te"] },
  { groupId: "nong-lam", keywords: ["quan ly tai nguyen", "moi truong", "nong nghiep", "lam nghiep", "thuy san", "chan nuoi", "thu y", "bao ve thuc vat", "nong hoc", "khuyen nong", "sinh hoc", "cong nghe sinh hoc"] },
  { groupId: "cntt", keywords: ["cong nghe thong tin", "khoa hoc may tinh", "ky thuat phan mem", "an toan thong tin", "tri tue nhan tao", "khoa hoc du lieu", "co so du lieu", "ky thuat du lieu", "phan tich du lieu", "tin hoc", "may tinh", "phan mem", "he thong thong tin", "mang may tinh"] },
  { groupId: "nghe-thuat", keywords: ["thiet ke do hoa", "thiet ke thoi trang", "my thuat", "hoi hoa", "am nhac", "dien anh", "san khau", "nhiep anh", "nghe thuat", "thoi trang"] },
  { groupId: "kinh-te", keywords: ["quan tri", "kinh doanh", "kinh te", "ke toan", "kiem toan", "tai chinh", "ngan hang", "marketing", "thuong mai", "logistics", "du lich", "khach san", "bao hiem", "bat dong san"] },
  { groupId: "xa-hoi", keywords: ["quan he quoc te", "cong tac xa hoi", "bao chi", "truyen thong", "tam ly", "ngon ngu", "luat", "xa hoi", "van hoc", "lich su", "triet hoc", "chinh tri", "van hoa", "dong phuong hoc", "an ninh", "canh sat", "quan su"] },
  { groupId: "ky-thuat", keywords: ["vi mach", "ban dan", "tu dong hoa", "co khi", "co dien", "dien cong nghiep", "dien tu", "ky thuat", "xay dung", "kien truc", "vat lieu", "hoa hoc", "toan hoc", "giao thong", "hang khong", "o to", "cat got kim loai", "thuy dien", "cong nghe thuc pham", "han"] },
];

/** Sư phạm luôn thuộc Giáo dục, kể cả khi tên còn chứa môn của nhóm khác. */
const EDUCATION_ANCHORS = ["su pham", "giang day", "dao tao giao vien"] as const;

/**
 * Hai số ngành cấp II sau chữ số bậc đào tạo (7 = Đại học, 6 = Cao đẳng) theo Thông tư 09/2022/TT-BGDĐT.
 */
const SECTOR_PREFIX_GROUPS: ReadonlyArray<[string, string]> = [
  ["14", "giao-duc"],
  ["21", "nghe-thuat"],
  ["22", "xa-hoi"],
  ["31", "xa-hoi"],
  ["32", "xa-hoi"],
  ["34", "kinh-te"],
  ["36", "xa-hoi"],
  ["38", "xa-hoi"],
  ["42", "nong-lam"],
  ["44", "ky-thuat"],
  ["46", "ky-thuat"],
  ["48", "cntt"],
  ["51", "ky-thuat"],
  ["52", "ky-thuat"],
  ["54", "ky-thuat"],
  ["58", "ky-thuat"],
  ["62", "nong-lam"],
  ["64", "nong-lam"],
  ["72", "y-duoc"],
  ["76", "xa-hoi"],
  ["81", "kinh-te"],
  ["84", "ky-thuat"],
  ["85", "nong-lam"],
  ["86", "xa-hoi"],
];

function hasPhrase(text: string, phrase: string): boolean {
  return ` ${text} `.includes(` ${phrase} `);
}

export function inferMajorGroupId(name: string, code: string | undefined, groups: MajorGroup[]): string {
  const available = new Set(groups.map((group) => group.id));
  const digits = String(code ?? "").replace(/\D/g, "");
  const sector2 = /^[67]\d{6}$/.test(digits) ? digits.slice(1, 3) : /^\d{6}$/.test(digits) ? digits.slice(0, 2) : "";
  const byCode = sector2 ? SECTOR_PREFIX_GROUPS.find(([prefix, groupId]) => sector2 === prefix && available.has(groupId)) : undefined;
  if (byCode) return byCode[1];

  const normalizedName = normalizeMajorIdentity(name);
  if (available.has("giao-duc") && EDUCATION_ANCHORS.some((keyword) => hasPhrase(normalizedName, keyword))) {
    return "giao-duc";
  }

  let best: { groupId: string; score: number } | undefined;
  for (const rule of NAME_RULES) {
    if (!available.has(rule.groupId)) continue;
    const score = rule.keywords.reduce(
      (total, keyword) => total + (hasPhrase(normalizedName, keyword) ? keyword.length : 0),
      0,
    );
    if (score > 0 && (!best || score > best.score)) best = { groupId: rule.groupId, score };
  }
  if (best) return best.groupId;

  return groups.find((group) => group.id === "xa-hoi")?.id ?? groups[0]?.id ?? "xa-hoi";
}

const DEFAULT_RIASEC: Record<string, [RiasecType, RiasecType, RiasecType]> = {
  cntt: ["I", "R", "C"],
  "kinh-te": ["E", "C", "S"],
  "y-duoc": ["S", "I", "R"],
  "ky-thuat": ["R", "I", "C"],
  "xa-hoi": ["S", "A", "E"],
  "nghe-thuat": ["A", "S", "E"],
  "giao-duc": ["S", "A", "I"],
  "nong-lam": ["R", "I", "S"],
};

export function defaultRiasecForGroup(groupId: string): [RiasecType, RiasecType, RiasecType] {
  return DEFAULT_RIASEC[groupId] ?? ["I", "R", "C"];
}

export function riasecForGroup(groupId: string): [RiasecType, RiasecType, RiasecType] | null {
  return DEFAULT_RIASEC[groupId] ?? null;
}

/** Use the existing group mapping only when a major has no curated tags. */
export function riasecForMajor(major: Pick<Major, "groupId" | "riasec">): RiasecType[] {
  return major.riasec.length ? major.riasec : DEFAULT_RIASEC[major.groupId] ?? [];
}
