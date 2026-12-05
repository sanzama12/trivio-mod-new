/**
 * DOMAIN LAYER — Chuẩn cột nhập liệu tuyển sinh dùng chung giữa Client và Server.
 */
import { normalizeVi } from "@/lib/text";

export const MAX_SHEET_ROWS = 60000;

export const IMPORT_COLUMNS = [
  "ma_xet_tuyen",
  "ten_chuong_trinh",
  "ma_truong",
  "ten_truong",
  "tinh_thanh",
  "co_so",
  "ma_nganh",
  "nam",
  "diem_chuan",
  "hoc_phi_min",
  "hoc_phi_max",
  "chi_tieu",
  "to_hop",
  "nguon",
  "phuong_thuc",
  "diem_rieng",
  "ghi_chu",
  "trang_thai",
] as const;

export type ImportColumn = (typeof IMPORT_COLUMNS)[number];
export type ImportRowData = Record<ImportColumn, string>;

export const COLUMN_ALIASES: Record<string, ImportColumn> = {
  // Mã xét tuyển
  ma_xet_tuyen: "ma_xet_tuyen",
  maxettuyen: "ma_xet_tuyen",
  ma_xt: "ma_xet_tuyen",
  maxt: "ma_xet_tuyen",
  admission_code: "ma_xet_tuyen",
  mã_xét_tuyển: "ma_xet_tuyen",
  mã_xt: "ma_xet_tuyen",
  mã_ts: "ma_xet_tuyen",
  mats: "ma_xet_tuyen",
  mã_tuyển_sinh: "ma_xet_tuyen",
  matuyensinh: "ma_xet_tuyen",
  mã_ngành_xét_tuyển: "ma_xet_tuyen",
  manganhxettuyen: "ma_xet_tuyen",
  mã_nghành_xét_tuyển: "ma_xet_tuyen",
  manghanhxettuyen: "ma_xet_tuyen",
  mã_ctđt: "ma_xet_tuyen",
  mactdt: "ma_xet_tuyen",
  mã_xét: "ma_xet_tuyen",
  maxet: "ma_xet_tuyen",
  code_xét_tuyển: "ma_xet_tuyen",
  code_xet_tuyen: "ma_xet_tuyen",
  major_code: "ma_xet_tuyen",

  // Tên chương trình / Tên ngành
  ten_chuong_trinh: "ten_chuong_trinh",
  tenchuongtrinh: "ten_chuong_trinh",
  ten_nganh: "ten_chuong_trinh",
  tennganh: "ten_chuong_trinh",
  ten_nghanh: "ten_chuong_trinh",
  tennghanh: "ten_chuong_trinh",
  nganh: "ten_chuong_trinh",
  nghanh: "ten_chuong_trinh",
  tên_ngành: "ten_chuong_trinh",
  tên_nghành: "ten_chuong_trinh",
  nghành: "ten_chuong_trinh",
  ngành_học: "ten_chuong_trinh",
  nganhhoc: "ten_chuong_trinh",
  ngành_đào_tạo: "ten_chuong_trinh",
  nganhdaotao: "ten_chuong_trinh",
  chuyên_ngành: "ten_chuong_trinh",
  chuyennganh: "ten_chuong_trinh",
  tên_chuyên_ngành: "ten_chuong_trinh",
  tenchuyennganh: "ten_chuong_trinh",
  chương_trình: "ten_chuong_trinh",
  chuongtrinh: "ten_chuong_trinh",
  chương_trình_đào_tạo: "ten_chuong_trinh",
  chuongtrinhdaotao: "ten_chuong_trinh",
  ctđt: "ten_chuong_trinh",
  ctdt: "ten_chuong_trinh",
  program: "ten_chuong_trinh",
  program_name: "ten_chuong_trinh",
  major: "ten_chuong_trinh",
  major_name: "ten_chuong_trinh",

  // Mã trường
  ma_truong: "ma_truong",
  matruong: "ma_truong",
  ma_truong_moi: "ma_truong",
  matruongmoi: "ma_truong",
  truong_moi: "ma_truong",
  mã_trường_mới: "ma_truong",
  mã_trường: "ma_truong",
  mã_trg: "ma_truong",
  matrg: "ma_truong",
  mã_trg_mới: "ma_truong",
  matrgmoi: "ma_truong",
  mã_đh: "ma_truong",
  madh: "ma_truong",
  ma_dh: "ma_truong",
  mã_đại_học: "ma_truong",
  madaihoc: "ma_truong",
  school_code: "ma_truong",
  code_truong: "ma_truong",
  school_id: "ma_truong",
  truong: "ma_truong",
  trường: "ma_truong",

  // Tên trường
  ten_truong: "ten_truong",
  tentruong: "ten_truong",
  tên_trường: "ten_truong",
  school_name: "ten_truong",
  tên_trường_mới: "ten_truong",
  tentruongmoi: "ten_truong",
  tên_trg: "ten_truong",
  tentrg: "ten_truong",
  tên_đại_học: "ten_truong",
  tendaihoc: "ten_truong",
  trường_đại_học: "ten_truong",
  truong_dai_hoc: "ten_truong",
  đại_học: "ten_truong",
  dai_hoc: "ten_truong",

  // Tỉnh / Thành
  tinh_thanh: "tinh_thanh",
  tinhthanh: "tinh_thanh",
  thanh_pho: "tinh_thanh",
  thanhpho: "tinh_thanh",
  tinh: "tinh_thanh",
  tỉnh: "tinh_thanh",
  tỉnh_thành: "tinh_thanh",
  thành_phố: "tinh_thanh",
  city: "tinh_thanh",
  province: "tinh_thanh",
  tỉnh_thành_phố: "tinh_thanh",
  tinhthanhpho: "tinh_thanh",
  tỉnh_tp: "tinh_thanh",
  tinhtp: "tinh_thanh",
  khu_vực: "tinh_thanh",
  khuvuc: "tinh_thanh",
  địa_bàn: "tinh_thanh",
  diaban: "tinh_thanh",
  địa_phương: "tinh_thanh",
  diaphuong: "tinh_thanh",

  // Cơ sở
  co_so: "co_so",
  coso: "co_so",
  cơ_sở: "co_so",
  campus: "co_so",

  // Mã ngành chuẩn Bộ GD&ĐT
  ma_nganh: "ma_nganh",
  manganh: "ma_nganh",
  mã_ngành: "ma_nganh",
  mã_nghành: "ma_nganh",

  // Năm tuyển sinh
  nam: "nam",
  year: "nam",
  năm: "nam",
  năm_tuyển_sinh: "nam",
  namtuyensinh: "nam",
  khoá: "nam",
  khoa: "nam",

  // Điểm chuẩn
  diem_chuan: "diem_chuan",
  diemchuan: "diem_chuan",
  điểm_chuẩn: "diem_chuan",
  diem: "diem_chuan",
  điểm: "diem_chuan",
  cutoff: "diem_chuan",
  score: "diem_chuan",
  điểm_trúng_tuyển: "diem_chuan",
  diemtrungtuyen: "diem_chuan",
  diem_trung_tuyen: "diem_chuan",
  điểm_xét_tuyển: "diem_chuan",
  diemxettuyen: "diem_chuan",
  diem_xet_tuyen: "diem_chuan",
  điểm_sàn: "diem_chuan",
  diemsan: "diem_chuan",
  diem_san: "diem_chuan",
  điểm_chuẩn_2025: "diem_chuan",
  diemchuan2025: "diem_chuan",
  điểm_2025: "diem_chuan",
  diem2025: "diem_chuan",
  điểm_chuẩn_2024: "diem_chuan",
  diemchuan2024: "diem_chuan",
  điểm_2024: "diem_chuan",
  diem2024: "diem_chuan",
  điểm_chuẩn_2026: "diem_chuan",
  diemchuan2026: "diem_chuan",
  điểm_2026: "diem_chuan",
  diem2026: "diem_chuan",
  điểm_đầu_vào: "diem_chuan",
  diemdauvao: "diem_chuan",

  // Học phí
  hoc_phi_min: "hoc_phi_min",
  hoc_phi: "hoc_phi_min",
  hocphi: "hoc_phi_min",
  học_phí: "hoc_phi_min",
  học_phí_dự_kiến: "hoc_phi_min",
  hocphidukien: "hoc_phi_min",
  mức_học_phí: "hoc_phi_min",
  muchocphi: "hoc_phi_min",
  tuition: "hoc_phi_min",
  hoc_phi_max: "hoc_phi_max",
  hocphimax: "hoc_phi_max",
  học_phí_tối_đa: "hoc_phi_max",

  // Chỉ tiêu
  chi_tieu: "chi_tieu",
  chitieu: "chi_tieu",
  chỉ_tiêu: "chi_tieu",
  chỉ_tiêu_tuyển_sinh: "chi_tieu",
  chitieutuyensinh: "chi_tieu",
  số_lượng: "chi_tieu",
  soluong: "chi_tieu",
  quota: "chi_tieu",

  // Tổ hợp
  to_hop: "to_hop",
  tohop: "to_hop",
  tổ_hợp: "to_hop",
  khối: "to_hop",
  khoi: "to_hop",
  tổ_hợp_xét_tuyển: "to_hop",
  tohopxettuyen: "to_hop",
  khối_xét_tuyển: "to_hop",
  khoixettuyen: "to_hop",
  tổ_hợp_môn: "to_hop",
  tohopmon: "to_hop",
  combos: "to_hop",

  // Nguồn
  nguon: "nguon",
  source: "nguon",
  nguồn: "nguon",
  link: "nguon",

  // Phương thức xét tuyển và điểm theo thang riêng
  phuong_thuc: "phuong_thuc",
  phuongthuc: "phuong_thuc",
  phương_thức: "phuong_thuc",
  admission_method: "phuong_thuc",
  diem_rieng: "diem_rieng",
  diemrieng: "diem_rieng",
  điểm_riêng: "diem_rieng",
  method_score: "diem_rieng",
  ghi_chu: "ghi_chu",
  ghichu: "ghi_chu",
  ghi_chú: "ghi_chu",
  note: "ghi_chu",
  trang_thai: "trang_thai",
  trangthai: "trang_thai",
  trạng_thái: "trang_thai",
  trạng_thái_tuyển_sinh: "trang_thai",
  tình_trạng: "trang_thai",
  tinh_trang: "trang_thai",
  admission_status: "trang_thai",
};

const cleanCell = (v: unknown) =>
  String(v ?? "")
    .replace(/[\u0000-\u001F\u007F]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 300);

export function parseCsvText(text: string): string[][] {
  const src = text.replace(/^[\uFEFF\uFFFE]/, "").replace(/\0/g, "");
  const lines = src.split(/\r\n|\r|\n/);
  const sample = lines.find((l) => l.trim().length > 0) ?? "";

  const commaCount = (sample.match(/,/g) || []).length;
  const semiCount = (sample.match(/;/g) || []).length;
  const tabCount = (sample.match(/\t/g) || []).length;
  const pipeCount = (sample.match(/\|/g) || []).length;

  let sep = ",";
  if (tabCount > commaCount && tabCount > semiCount) sep = "\t";
  else if (semiCount > commaCount) sep = ";";
  else if (pipeCount > commaCount && pipeCount > semiCount) sep = "|";

  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  for (let i = 0; i < src.length; i++) {
    const ch = src[i];
    if (quoted) {
      if (ch === '"') {
        if (src[i + 1] === '"') {
          cell += '"';
          i++;
        } else {
          quoted = false;
        }
      } else {
        cell += ch;
      }
      continue;
    }
    if (ch === '"') {
      quoted = true;
    } else if (ch === sep) {
      row.push(cell);
      cell = "";
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && src[i + 1] === "\n") i++;
      row.push(cell);
      rows.push(row);
      row = [];
      cell = "";
      if (rows.length > MAX_SHEET_ROWS + 1) break;
    } else {
      cell += ch;
    }
  }
  if (cell !== "" || row.length) {
    row.push(cell);
    rows.push(row);
  }
  return rows.filter((r) => r.some((c) => c.trim() !== ""));
}

export function mapTableToImportRows(
  table: string[][],
): { ok: true; rows: ImportRowData[]; headerLineOffset: number } | { ok: false; status: number; field: "file"; message: string } {
  if (table.length === 0) {
    return { ok: false, status: 400, field: "file", message: "File hoàn toàn trống (không có dòng nào chứa dữ liệu)." };
  }

  let headerIdx = 0;
  let headerMap = new Map<ImportColumn, number>();
  let bestScore = 0;

  const maxScan = Math.min(table.length, 15);
  for (let i = 0; i < maxScan; i++) {
    const row = table[i];
    const map = new Map<ImportColumn, number>();
    let score = 0;
    row.forEach((cell, idx) => {
      const h = cell.trim().toLowerCase().replace(/[\s-]+/g, "_");
      const norm = normalizeVi(h).replace(/[^a-z0-9_]/g, "");
      const mapped = COLUMN_ALIASES[h] || COLUMN_ALIASES[norm];
      if (mapped && !map.has(mapped)) {
        map.set(mapped, idx);
        score += mapped === "ma_truong" || mapped === "ten_chuong_trinh" ? 5 : 2;
      }
    });
    if (score > bestScore) {
      bestScore = score;
      headerIdx = i;
      headerMap = map;
    }
  }

  if (!headerMap.has("ma_xet_tuyen")) {
    return {
      ok: false,
      status: 400,
      field: "file",
      message: "Không tìm thấy hàng tiêu đề hợp lệ. File cần có cột 'ma_xet_tuyen' làm khóa bản ghi; các cột khác có thể để trống.",
    };
  }

  const dataRows = table.slice(headerIdx + 1).filter((r) => r.some((c) => c.trim() !== ""));
  if (dataRows.length === 0) {
    return { ok: false, status: 400, field: "file", message: "File không có dòng dữ liệu sau hàng tiêu đề." };
  }
  if (dataRows.length > MAX_SHEET_ROWS) {
    return { ok: false, status: 400, field: "file", message: `Tối đa ${MAX_SHEET_ROWS.toLocaleString("vi-VN")} dòng mỗi lần nhập.` };
  }

  const currentYear = String(new Date().getFullYear());
  const rows: ImportRowData[] = dataRows.map((r) => {
    const rowObj: Record<string, string> = {};
    for (const col of IMPORT_COLUMNS) {
      const idx = headerMap.get(col);
      rowObj[col] = idx != null ? cleanCell(r[idx] ?? "") : "";
    }
    if (!rowObj.nam) rowObj.nam = currentYear;
    if (rowObj.diem_chuan && /^(\(.*\)|-|chờ|chưa|tba|n\/a|trống)/i.test(rowObj.diem_chuan)) {
      rowObj.diem_chuan = "";
    }
    return rowObj as ImportRowData;
  });

  return { ok: true, rows, headerLineOffset: headerIdx + 2 };
}
