/**
 * Bộ đọc bảng tính chạy trực tiếp trên Trình duyệt / Web Streams (không phụ thuộc Node `zlib` hay thư viện ngoài):
 * - Đọc file Excel `.xlsx` lớn (tới 50 MB / 60.000 dòng) ngay trên máy khách bằng `DecompressionStream('deflate-raw')`.
 * - Đọc file `.csv` / `.tsv` / `.txt` (hỗ trợ UTF-8, UTF-16LE, UTF-16BE).
 * - Trích xuất thẳng mảng `ImportRowData[]` gọn nhẹ để gửi theo từng lô nhỏ (< 200 KB/lô),
 *   triệt tiêu hoàn toàn lỗi giới hạn dung lượng HTTP 413 (4.5 MB) của Vercel Serverless!
 */
import { normalizeVi } from "@/lib/text";
import { mapTableToImportRows, MAX_SHEET_ROWS, parseCsvText, type ImportRowData } from "@/domain/import-columns";

const MAX_UNZIPPED_BYTES = 128 * 1024 * 1024; // 128 MB XML sau giải nén

function decodeXmlEntities(s: string): string {
  return s.replace(/&(lt|gt|amp|quot|apos|#\d+|#x[0-9a-f]+);/gi, (_, e: string) => {
    const map: Record<string, string> = { lt: "<", gt: ">", amp: "&", quot: '"', apos: "'" };
    if (e[0] === "#") {
      const code = e[1].toLowerCase() === "x" ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
      return Number.isFinite(code) ? String.fromCodePoint(code) : "";
    }
    return map[e.toLowerCase()] ?? "";
  });
}

function colIndex(ref: string): number {
  const letters = /^[A-Za-z]+/.exec(ref)?.[0]?.toUpperCase() ?? "A";
  let n = 0;
  for (let i = 0; i < letters.length; i++) {
    n = n * 26 + (letters.charCodeAt(i) - 64);
  }
  return n - 1;
}

const stripXmlNs = (xml: string) => xml.replace(/<(\/)?([a-zA-Z0-9]+:)([a-zA-Z0-9_]+)/g, "<$1$3");

async function inflateRawBytes(compressed: Uint8Array): Promise<Uint8Array> {
  const ds = new DecompressionStream("deflate-raw");
  const writer = ds.writable.getWriter();
  // Tạo bản sao ArrayBuffer sạch để tương thích hoàn toàn kiểu BufferSource
  const copy = new Uint8Array(compressed.byteLength);
  copy.set(compressed);
  void writer.write(copy);
  void writer.close();

  const reader = ds.readable.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > MAX_UNZIPPED_BYTES) {
      await reader.cancel();
      throw new Error("too-large");
    }
    chunks.push(value);
  }
  const merged = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    merged.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return merged;
}

async function unzipXlsxEntries(
  bytes: Uint8Array,
  wanted: (normName: string, lowerName: string) => boolean,
): Promise<Map<string, string>> {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let eocd = -1;
  for (let i = bytes.byteLength - 22; i >= Math.max(0, bytes.byteLength - 65_557); i--) {
    if (view.getUint32(i, true) === 0x06054b50) {
      eocd = i;
      break;
    }
  }
  if (eocd < 0) throw new Error("not-zip");

  const entryCount = view.getUint16(eocd + 10, true);
  let p = view.getUint32(eocd + 16, true);
  let totalUnzipped = 0;
  const decoder = new TextDecoder("utf-8");
  const out = new Map<string, string>();

  for (let n = 0; n < entryCount && p + 46 <= bytes.byteLength; n++) {
    if (view.getUint32(p, true) !== 0x02014b50) throw new Error("bad-zip");
    const method = view.getUint16(p + 10, true);
    const csize = view.getUint32(p + 20, true);
    const usize = view.getUint32(p + 24, true);
    const nameLen = view.getUint16(p + 28, true);
    const extraLen = view.getUint16(p + 30, true);
    const commentLen = view.getUint16(p + 32, true);
    const localOffset = view.getUint32(p + 42, true);
    const rawName = decoder.decode(bytes.subarray(p + 46, p + 46 + nameLen));
    p += 46 + nameLen + extraLen + commentLen;

    const normName = rawName.replace(/\\/g, "/").replace(/^\//, "");
    const lowerName = normName.toLowerCase();
    if (!wanted(normName, lowerName)) continue;

    totalUnzipped += usize;
    if (usize > MAX_UNZIPPED_BYTES || totalUnzipped > MAX_UNZIPPED_BYTES) {
      throw new Error("too-large");
    }
    if (view.getUint32(localOffset, true) !== 0x04034b50) throw new Error("bad-zip");
    const localNameLen = view.getUint16(localOffset + 26, true);
    const localExtraLen = view.getUint16(localOffset + 28, true);
    const dataStart = localOffset + 30 + localNameLen + localExtraLen;
    const compressed = bytes.subarray(dataStart, dataStart + csize);

    let rawBytes: Uint8Array;
    if (method === 0) {
      rawBytes = compressed;
    } else if (method === 8) {
      rawBytes = await inflateRawBytes(compressed);
    } else {
      throw new Error("unsupported");
    }
    out.set(lowerName, decoder.decode(rawBytes));
  }

  return out;
}

function parseWorksheetXml(wsXml: string, shared: string[]): string[][] {
  const ws = stripXmlNs(wsXml);
  const rows: string[][] = [];
  const rowRegex = /<row[\s>][\s\S]*?<\/row>/g;
  let rowMatch: RegExpExecArray | null;

  while ((rowMatch = rowRegex.exec(ws)) !== null) {
    const r = rowMatch[0];
    const row: string[] = [];
    const cellRegex = /<c[\s>][\s\S]*?(?:\/>|<\/c>)/g;
    let cellMatch: RegExpExecArray | null;

    while ((cellMatch = cellRegex.exec(r)) !== null) {
      const c = cellMatch[0];
      const openTagEnd = c.indexOf(">");
      const openTag = openTagEnd >= 0 ? c.slice(0, openTagEnd + 1) : c;
      const ref = /\br="([A-Za-z]+\d+)"/.exec(openTag)?.[1]?.toUpperCase() ?? "";
      const t = /\bt="(\w+)"/.exec(openTag)?.[1] ?? "";
      const vMatch = /<v[^>]*>([\s\S]*?)<\/v>/.exec(c)?.[1];

      let value = "";
      if (t === "s") {
        value = vMatch != null ? (shared[Number(vMatch)] ?? "") : "";
      } else if (t === "inlineStr") {
        const isBlock = /<is[\s>]([\s\S]*?)<\/is>/.exec(c)?.[1] ?? "";
        const tParts = isBlock.match(/<t[^>]*>([\s\S]*?)<\/t>/g) ?? [];
        value = decodeXmlEntities(tParts.map((part) => part.replace(/<[^>]+>/g, "")).join(""));
      } else if (t === "str") {
        value = decodeXmlEntities(vMatch ?? "");
      } else if (t === "b") {
        value = vMatch === "1" ? "1" : "0";
      } else if (t === "e") {
        value = "";
      } else {
        value = vMatch != null ? decodeXmlEntities(vMatch).trim() : "";
      }

      const col = ref ? colIndex(ref) : row.length;
      if (col >= 0) row[col] = value;
      else row.push(value);
    }

    const filled: string[] = [];
    for (let i = 0; i < row.length; i++) filled[i] = row[i] ?? "";
    if (filled.some((cell) => cell.trim() !== "")) {
      rows.push(filled);
      if (rows.length > MAX_SHEET_ROWS + 15) break;
    }
  }
  return rows;
}

interface NamedWorksheet {
  name: string;
  table: string[][];
}

function isMasterCombinedSheetName(name: string): boolean {
  const norm = normalizeVi(name).toLowerCase().replace(/[^a-z0-9]+/g, "_");
  return norm.includes("tat_ca") || norm.includes("toan_quoc") || norm.includes("all_data");
}

function isSummaryOrGuideSheetName(name: string): boolean {
  const norm = normalizeVi(name).toLowerCase().replace(/[^a-z0-9]+/g, "_");
  return norm.startsWith("tong_quan") || norm.startsWith("huong_dan") || norm === "summary" || norm === "guide";
}

function resolveSheetEntries(files: Map<string, string>): { name: string; xml: string }[] {
  const wbXml = stripXmlNs(files.get("xl/workbook.xml") ?? "");
  const relsXml = stripXmlNs(files.get("xl/_rels/workbook.xml.rels") ?? "");

  const relTargetById = new Map<string, string>();
  if (relsXml) {
    const relRegex = /<Relationship\b[^>]*>/gi;
    let m: RegExpExecArray | null;
    while ((m = relRegex.exec(relsXml)) !== null) {
      const tag = m[0];
      const id = /\bId="([^"]+)"/i.exec(tag)?.[1];
      const target = /\bTarget="([^"]+)"/i.exec(tag)?.[1];
      if (id && target) {
        const cleanTarget = target.replace(/\\/g, "/").replace(/^\/+/, "");
        const fullKey = cleanTarget.startsWith("xl/") ? cleanTarget.toLowerCase() : `xl/${cleanTarget.toLowerCase()}`;
        relTargetById.set(id, fullKey);
      }
    }
  }

  const ordered: { name: string; xml: string }[] = [];
  const usedKeys = new Set<string>();
  if (wbXml) {
    const sheetRegex = /<sheet\b[^>]*>/gi;
    let m: RegExpExecArray | null;
    while ((m = sheetRegex.exec(wbXml)) !== null) {
      const tag = m[0];
      const name = decodeXmlEntities(/\bname="([^"]+)"/i.exec(tag)?.[1] ?? "");
      const rid = /\b(?:r:id|id)="([^"]+)"/i.exec(tag)?.[1] ?? "";
      const key = relTargetById.get(rid);
      if (key && files.has(key)) {
        usedKeys.add(key);
        ordered.push({ name: name || key, xml: files.get(key) ?? "" });
      }
    }
  }

  const remainingKeys = [...files.keys()]
    .filter((k) => !usedKeys.has(k) && (/^xl\/worksheets\/[^/]+\.xml$/.test(k) || /worksheets\/[^/]+\.xml$/.test(k)))
    .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));

  for (const key of remainingKeys) {
    ordered.push({ name: key, xml: files.get(key) ?? "" });
  }
  return ordered;
}

async function parseXlsxNamedSheets(buffer: ArrayBuffer): Promise<NamedWorksheet[]> {
  const bytes = new Uint8Array(buffer);
  const files = await unzipXlsxEntries(
    bytes,
    (_, lower) =>
      lower === "xl/sharedstrings.xml" ||
      lower === "xl/workbook.xml" ||
      lower === "xl/_rels/workbook.xml.rels" ||
      /worksheets\/[^/]+\.xml$/.test(lower),
  );

  const entries = resolveSheetEntries(files);
  if (entries.length === 0) throw new Error("no-sheet");

  const shared: string[] = [];
  const ss = stripXmlNs(files.get("xl/sharedstrings.xml") ?? "");
  if (ss) {
    const siRegex = /<si[\s>][\s\S]*?<\/si>/g;
    let siMatch: RegExpExecArray | null;
    while ((siMatch = siRegex.exec(ss)) !== null) {
      const tMatches = siMatch[0].match(/<t[^>]*>([\s\S]*?)<\/t>/g) ?? [];
      const text = tMatches.map((t) => t.replace(/<[^>]+>/g, "")).join("");
      shared.push(decodeXmlEntities(text));
    }
  }

  const out: NamedWorksheet[] = [];
  for (const entry of entries) {
    if (isSummaryOrGuideSheetName(entry.name)) continue;
    const table = parseWorksheetXml(entry.xml, shared);
    if (table.length > 0) out.push({ name: entry.name, table });
  }
  return out;
}

export async function parseXlsxArrayBuffer(buffer: ArrayBuffer): Promise<string[][]> {
  const sheets = await parseXlsxNamedSheets(buffer);
  const master = sheets.find((s) => isMasterCombinedSheetName(s.name) && mapTableToImportRows(s.table).ok);
  if (master) return master.table;

  let fallbackRows: string[][] = [];
  for (const s of sheets) {
    if (s.table.length > 0 && fallbackRows.length === 0) fallbackRows = s.table;
    if (s.table.length > 0 && mapTableToImportRows(s.table).ok) {
      return s.table;
    }
  }
  return fallbackRows;
}

export function decodeTextBuffer(buffer: ArrayBuffer): string {
  const arr = new Uint8Array(buffer);
  let encoding = "utf-8";
  if (arr.length >= 2) {
    if (arr[0] === 0xff && arr[1] === 0xfe) encoding = "utf-16le";
    else if (arr[0] === 0xfe && arr[1] === 0xff) encoding = "utf-16be";
  }
  return new TextDecoder(encoding).decode(arr);
}

export async function parseSpreadsheetBuffer(
  fileName: string,
  buffer: ArrayBuffer,
): Promise<
  | { ok: true; rows: ImportRowData[]; headerLineOffset: number }
  | { ok: false; message: string }
> {
  const lower = fileName.toLowerCase();
  try {
    if (lower.endsWith(".xlsx")) {
      const sheets = await parseXlsxNamedSheets(buffer);
      // 1. Nếu file có sheet tổng hợp toàn quốc (VD: Tat_Ca_Data_4_Mien), ưu tiên lấy sheet tổng hợp để không nhân đôi với các sheet vùng miền
      const master = sheets.find((s) => isMasterCombinedSheetName(s.name));
      if (master) {
        const mappedMaster = mapTableToImportRows(master.table);
        if (mappedMaster.ok) return mappedMaster;
      }

      // 2. Nếu không có sheet tổng hợp, gom tất cả các sheet dữ liệu hợp lệ (VD: file tách nhiều sheet Miền Bắc / Trung / Nam)
      const validMapped: { rows: ImportRowData[]; headerLineOffset: number }[] = [];
      let firstError: string | null = null;
      for (const s of sheets) {
        const res = mapTableToImportRows(s.table);
        if (res.ok) {
          validMapped.push(res);
        } else if (!firstError) {
          firstError = res.message;
        }
      }

      if (validMapped.length === 1) return { ok: true, ...validMapped[0] };
      if (validMapped.length > 1) {
        const combined = validMapped.flatMap((m) => m.rows);
        if (combined.length > MAX_SHEET_ROWS) {
          return { ok: false, message: `Tổng số dòng các sheet vượt quá giới hạn ${MAX_SHEET_ROWS.toLocaleString("vi-VN")} dòng.` };
        }
        return { ok: true, rows: combined, headerLineOffset: validMapped[0].headerLineOffset };
      }

      return {
        ok: false,
        message: firstError ?? "Không tìm thấy hàng tiêu đề hợp lệ trong các sheet của tệp Excel.",
      };
    }

    if (lower.endsWith(".csv") || lower.endsWith(".tsv") || lower.endsWith(".txt")) {
      const table = parseCsvText(decodeTextBuffer(buffer));
      const mapped = mapTableToImportRows(table);
      if (!mapped.ok) return { ok: false, message: mapped.message };
      return mapped;
    }

    return { ok: false, message: "Chỉ hỗ trợ tệp Excel (.xlsx) hoặc CSV (.csv / .tsv / .txt)." };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    if (msg === "not-zip") {
      return {
        ok: false,
        message: "Không đọc được file .xlsx. Nếu đây là file .xls cũ (Excel 97-2003), vui lòng mở trong Excel và chọn 'Save As' sang .xlsx hoặc .csv.",
      };
    }
    if (msg === "too-large") {
      return { ok: false, message: "Tệp giải nén vượt quá giới hạn an toàn (128 MB)." };
    }
    return { ok: false, message: "Không đọc được tệp. Vui lòng kiểm tra định dạng CSV UTF-8 hoặc Excel .xlsx." };
  }
}

export async function parseSpreadsheetFileInBrowser(
  file: File,
): Promise<
  | { ok: true; rows: ImportRowData[]; headerLineOffset: number }
  | { ok: false; message: string }
> {
  const buffer = await file.arrayBuffer();
  return parseSpreadsheetBuffer(file.name, buffer);
}
