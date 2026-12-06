/** 34 tỉnh, thành phố sau sắp xếp đơn vị hành chính (từ 01/7/2025). */
export const PROVINCES = [
  "An Giang", "Bắc Ninh", "Cà Mau", "Cao Bằng", "Cần Thơ", "Đà Nẵng", "Đắk Lắk", "Điện Biên", "Đồng Nai",
  "Đồng Tháp", "Gia Lai", "Hà Nội", "Hà Tĩnh", "Hải Phòng", "Huế", "Hưng Yên", "Khánh Hòa", "Lai Châu",
  "Lạng Sơn", "Lào Cai", "Lâm Đồng", "Nghệ An", "Ninh Bình", "Phú Thọ", "Quảng Ngãi", "Quảng Ninh",
  "Quảng Trị", "Sơn La", "Tây Ninh", "Thái Nguyên", "Thanh Hóa", "TP. Hồ Chí Minh", "Tuyên Quang", "Vĩnh Long",
] as const;

import type { Region } from "./types";
import { normalizeVi } from "../lib/text";

/** Miền của từng tỉnh/thành (dùng cho gợi ý "gần nơi bạn học"). */
export const PROVINCE_REGION: Record<(typeof PROVINCES)[number], Region> = {
  "Hà Nội": "bac", "Hải Phòng": "bac", "Quảng Ninh": "bac", "Bắc Ninh": "bac", "Hưng Yên": "bac", "Ninh Bình": "bac",
  "Phú Thọ": "bac", "Thái Nguyên": "bac", "Tuyên Quang": "bac", "Lào Cai": "bac", "Lai Châu": "bac", "Điện Biên": "bac",
  "Sơn La": "bac", "Lạng Sơn": "bac", "Cao Bằng": "bac",
  "Thanh Hóa": "trung", "Nghệ An": "trung", "Hà Tĩnh": "trung", "Quảng Trị": "trung", "Huế": "trung", "Đà Nẵng": "trung",
  "Quảng Ngãi": "trung", "Gia Lai": "trung", "Đắk Lắk": "trung", "Khánh Hòa": "trung", "Lâm Đồng": "trung",
  "TP. Hồ Chí Minh": "nam", "Đồng Nai": "nam", "Tây Ninh": "nam", "Cần Thơ": "nam", "Vĩnh Long": "nam", "Đồng Tháp": "nam",
  "Cà Mau": "nam", "An Giang": "nam",
};

export type ProvinceName = (typeof PROVINCES)[number];

/** Bảng ánh xạ toàn bộ 63 tỉnh/thành cũ & biến thể tên sang 34 tỉnh/thành chuẩn (từ 01/07/2025). */
const PROVINCE_LOOKUP: Record<string, ProvinceName> = (() => {
  const map: Record<string, ProvinceName> = {};
  const normKey = (s: string) =>
    normalizeVi(s)
      .toLowerCase()
      .replace(/^(tinh|thanh pho|tp\.?|tp)\s+/g, "")
      .replace(/[^a-z0-9]+/g, " ")
      .trim();

  for (const p of PROVINCES) {
    map[normKey(p)] = p;
  }

  const aliases: Record<string, ProvinceName> = {
    // Miền Bắc
    "ha noi": "Hà Nội",
    "thu do ha noi": "Hà Nội",
    "hai phong": "Hải Phòng",
    "hai duong": "Hải Phòng",
    "quang ninh": "Quảng Ninh",
    "bac ninh": "Bắc Ninh",
    "bac giang": "Bắc Ninh",
    "hung yen": "Hưng Yên",
    "thai binh": "Hưng Yên",
    "ninh binh": "Ninh Bình",
    "ha nam": "Ninh Bình",
    "nam dinh": "Ninh Bình",
    "phu tho": "Phú Thọ",
    "vinh phuc": "Phú Thọ",
    "hoa binh": "Phú Thọ",
    "thai nguyen": "Thái Nguyên",
    "bac kan": "Thái Nguyên",
    "bac can": "Thái Nguyên",
    "tuyen quang": "Tuyên Quang",
    "ha giang": "Tuyên Quang",
    "lao cai": "Lào Cai",
    "yen bai": "Lào Cai",
    "lai chau": "Lai Châu",
    "dien bien": "Điện Biên",
    "son la": "Sơn La",
    "lang son": "Lạng Sơn",
    "cao bang": "Cao Bằng",

    // Miền Trung & Tây Nguyên
    "thanh hoa": "Thanh Hóa",
    "nghe an": "Nghệ An",
    "ha tinh": "Hà Tĩnh",
    "quang tri": "Quảng Trị",
    "quang binh": "Quảng Trị",
    "hue": "Huế",
    "thua thien hue": "Huế",
    "da nang": "Đà Nẵng",
    "quang nam": "Đà Nẵng",
    "quang ngai": "Quảng Ngãi",
    "kon tum": "Quảng Ngãi",
    "gia lai": "Gia Lai",
    "binh dinh": "Gia Lai",
    "dak lak": "Đắk Lắk",
    "dac lac": "Đắk Lắk",
    "phu yen": "Đắk Lắk",
    "khanh hoa": "Khánh Hòa",
    "ninh thuan": "Khánh Hòa",
    "lam dong": "Lâm Đồng",
    "dak nong": "Lâm Đồng",
    "dac nong": "Lâm Đồng",
    "binh thuan": "Lâm Đồng",

    // Miền Nam
    "ho chi minh": "TP. Hồ Chí Minh",
    "tphcm": "TP. Hồ Chí Minh",
    "hcm": "TP. Hồ Chí Minh",
    "sai gon": "TP. Hồ Chí Minh",
    "binh duong": "TP. Hồ Chí Minh",
    "ba ria vung tau": "TP. Hồ Chí Minh",
    "vung tau": "TP. Hồ Chí Minh",
    "dong nai": "Đồng Nai",
    "binh phuoc": "Đồng Nai",
    "tay ninh": "Tây Ninh",
    "long an": "Tây Ninh",
    "can tho": "Cần Thơ",
    "hau giang": "Cần Thơ",
    "soc trang": "Cần Thơ",
    "vinh long": "Vĩnh Long",
    "ben tre": "Vĩnh Long",
    "tra vinh": "Vĩnh Long",
    "dong thap": "Đồng Tháp",
    "tien giang": "Đồng Tháp",
    "ca mau": "Cà Mau",
    "bac lieu": "Cà Mau",
    "an giang": "An Giang",
    "kien giang": "An Giang",
  };

  for (const [k, v] of Object.entries(aliases)) {
    map[k] = v;
  }
  return map;
})();

/** Giải mã gợi ý vùng miền từ file Excel ("Miền Bắc", "Miền Trung", "Tây Nguyên", "Miền Nam"). */
export function parseRegionHint(raw: string | null | undefined): Region | null {
  if (!raw) return null;
  const v = normalizeVi(raw).toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
  if (!v) return null;
  if (v === "bac" || v.includes("mien bac") || v.includes("phia bac")) return "bac";
  if (v === "trung" || v.includes("mien trung") || v.includes("tay nguyen") || v.includes("duyen hai")) return "trung";
  if (v === "nam" || v.includes("mien nam") || v.includes("phia nam") || v.includes("dong nam bo") || v.includes("cuu long")) return "nam";
  return null;
}

/**
 * Chuẩn hóa tên tỉnh/thành bất kỳ (63 tỉnh cũ, "Bình Thuận (Lâm Đồng mới)", "TP. Hồ Chí Minh / Hà Nội"...)
 * về đúng 1 trong 34 tỉnh/thành chuẩn của hệ thống.
 */
export function normalizeProvince(raw: string | null | undefined, regionHint?: string | null): ProvinceName | null {
  const text = String(raw ?? "").trim();
  if (text) {
    if ((PROVINCES as readonly string[]).includes(text)) return text as ProvinceName;

    // Ưu tiên tên tỉnh mới trong ngoặc nếu có dạng "Bình Thuận (Lâm Đồng mới)"
    const parenMatch = /\(([^)]+?)\s*(?:mới|moi)\)/i.exec(text);
    const candidates = [
      parenMatch?.[1] ?? "",
      ...text.replace(/\([^)]*\)/g, " ").split(/[\/;|,]+/),
    ];

    for (const cand of candidates) {
      const key = normalizeVi(cand)
        .toLowerCase()
        .replace(/^(tinh|thanh pho|tp\.?|tp)\s+/g, "")
        .replace(/[^a-z0-9]+/g, " ")
        .trim();
      if (key && PROVINCE_LOOKUP[key]) {
        return PROVINCE_LOOKUP[key];
      }
    }
  }

  const hint = parseRegionHint(regionHint);
  if (hint === "bac") return "Hà Nội";
  if (hint === "trung") return "Đà Nẵng";
  if (hint === "nam") return "TP. Hồ Chí Minh";
  return null;
}

export const regionOfProvince = (p: string | null | undefined): Region | null => {
  const canonical = normalizeProvince(p);
  return canonical ? PROVINCE_REGION[canonical] : null;
};

export const ROLE_LABELS = { user: "User", admin: "Admin" } as const;

/** Năm tốt nghiệp THPT cho phép chọn (năm hiện tại → +3). */
export function gradYearOptions(now = new Date()): number[] {
  const y = now.getFullYear();
  return [y, y + 1, y + 2, y + 3];
}
