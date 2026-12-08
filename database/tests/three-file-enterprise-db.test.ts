import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";

const DB_DIR = path.resolve(process.cwd(), "database");

function collectSqlFiles(dir: string): string[] {
  const out: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      out.push(...collectSqlFiles(full));
    } else if (entry.isFile() && entry.name.toLowerCase().endsWith(".sql")) {
      out.push(path.relative(DB_DIR, full).replace(/\\/g, "/"));
    }
  }
  return out.sort();
}

test("[Enterprise 3-File DB] database directory contains strictly 3 canonical SQL files and zero stray SQL fragments", () => {
  const sqlFiles = collectSqlFiles(DB_DIR);
  assert.deepEqual(sqlFiles, [
    "01_schema_logic_algorithms.sql",
    "02_reference_schools_majors.sql",
    "03_programs_cutoffs_and_analytics.sql",
  ]);
});

test("[Enterprise 3-File DB] File 1 consolidates exact 35 lean tables, 3 views, covering/GIN indexes, and 6 enterprise SQL algorithm suites", () => {
  const schemaSql = fs.readFileSync(path.join(DB_DIR, "01_schema_logic_algorithms.sql"), "utf8");

  const tableMatches = [
    ...schemaSql.matchAll(/CREATE TABLE IF NOT EXISTS\s+(trovio(?:_chatbot)?\.[a-z0-9_]+)\s*\(/gi),
  ].map((m) => m[1].toLowerCase());

  assert.equal(tableMatches.length, 35, `Expected 35 CREATE TABLE definitions, got ${tableMatches.length}`);
  assert.equal(new Set(tableMatches).size, 35, "Duplicate CREATE TABLE definitions are forbidden");

  const trovioCount = tableMatches.filter((t) => t.startsWith("trovio.")).length;
  const chatbotCount = tableMatches.filter((t) => t.startsWith("trovio_chatbot.")).length;
  assert.equal(trovioCount, 31);
  assert.equal(chatbotCount, 4);

  const retiredIdentifiers = [
    "ho_so_so_sanh_truong",
    "moc_chuan_diem",
    "ra_soat_ma_nganh",
    "lich_su_migration",
    "lien_ket_chia_se",
    "hoc_phi_toi_thieu",
    "hoc_phi_toi_da",
    "nam_thanh_lap",
    "quy_mo_sinh_vien",
    "nhu_cau_nhan_luc",
    "toc_do_tang_truong",
    "luong_khoi_diem_toi_thieu_vnd",
  ];
  for (const retired of retiredIdentifiers) {
    assert.equal(
      schemaSql.includes(retired),
      false,
      `Retired identifier '${retired}' must not exist in 01_schema_logic_algorithms.sql`,
    );
  }

  const requiredAlgorithms = [
    "trovio.chuan_hoa_tieng_viet",
    "trovio.tinh_hoc_phi_trung_binh_truong",
    "trovio.tinh_hoc_phi_trung_binh_nganh",
    "trovio.tinh_diem_uu_tien_thpt",
    "trovio.phan_tang_co_hoi_trung_tuyen",
    "trovio.tuong_quan_pearson_riasec",
    "trovio.goi_y_nghe_onet_pearson",
    "trovio.tim_kiem_chuong_trinh_nhanh",
    "trovio_chatbot.truy_xuat_tri_thuc_hybrid",
    "trovio.chup_anh_chuong_trinh",
    "trovio.ap_dung_ban_sua_chuong_trinh",
    "trovio.luu_ban_sua_chuong_trinh",
  ];
  for (const fnName of requiredAlgorithms) {
    assert.equal(
      schemaSql.includes(`FUNCTION ${fnName}(`),
      true,
      `Missing enterprise SQL algorithm function '${fnName}' in 01_schema_logic_algorithms.sql`,
    );
  }

  const requiredIndexes = [
    "idx_ctdt_cong_khai_cover",
    "idx_ctdt_nganh_hoc_phi_cover",
    "idx_diem_chuan_cover",
    "idx_ct_to_hop_cover",
    "idx_ct_to_hop_nguoc",
    "idx_truong_ten_trgm",
    "idx_nganh_ten_trgm",
    "idx_ctdt_ten_trgm",
    "idx_kho_tri_thuc_tieu_de_trgm",
  ];
  for (const idxName of requiredIndexes) {
    assert.equal(schemaSql.includes(idxName), true, `Missing enterprise index '${idxName}'`);
  }
});

test("[Enterprise 3-File DB] repository contains zero raw input spreadsheets/CSV or raw JSON data files; 100% data lives in PostgreSQL", () => {
  const rootDir = process.cwd();
  const skipDirs = new Set(["node_modules", ".next", ".git", ".vercel", "scratch"]);
  const allowedJson = new Set(["package.json", "package-lock.json", "tsconfig.json", "database/tsconfig.json"]);
  const forbiddenRawFiles: string[] = [];

  function walk(dir: string) {
    for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
      if (skipDirs.has(ent.name)) continue;
      const full = path.join(dir, ent.name);
      const rel = path.relative(rootDir, full).replace(/\\/g, "/");
      if (ent.isDirectory()) {
        walk(full);
      } else {
        const ext = path.extname(ent.name).toLowerCase();
        if ([".xlsx", ".xls", ".csv", ".tsv"].includes(ext)) {
          forbiddenRawFiles.push(rel);
        } else if (ext === ".json" && !allowedJson.has(rel)) {
          forbiddenRawFiles.push(rel);
        }
      }
    }
  }

  walk(rootDir);
  assert.deepEqual(forbiddenRawFiles, [], `Raw input/JSON data files must not exist in repository: ${forbiddenRawFiles.join(", ")}`);
});
