import { test } from "node:test";
import assert from "node:assert/strict";
import ExcelJS from "exceljs";
import type { Pool } from "pg";
import { repositories } from "../repositories";
import { importService } from "../../src/services/import.service";
import { unifiedEntryService } from "../../src/services/unified-entry.service";
import { parseSpreadsheetBuffer } from "../../src/lib/client-sheet";
import type { Major, Program, PublicUser, School } from "../../src/domain/types";

const actor = { id: "actor", email: "actor@example.test", name: "Actor" } as PublicUser;
const school: School = {id:'school-old',slug:'school',code:'ABC',name:'Trường ABC',shortName:'ABC',type:'cong-lap',region:'bac',city:'Hà Nội',campuses:['Hà Nội'],founded:0,students:0,highlight:'',website:'',logoUrl:null,description:'',scholarships:''};
const major: Major = {id:'major-old',slug:'it',code:'7480201',name:'Công nghệ thông tin',groupId:'cntt',riasec:['I','R','C'],summary:'',description:''};

test('import preview and publish agree for school codes, suffixes, ordinals and uncoded catalog majors', async (t) => {
  const commands: string[] = [];
  global.__pgPool = {connect:async()=>({query:async(sql:string)=>{commands.push(sql);return {rows:[]};},release:()=>{}})} as unknown as Pool;
  const majors = [major, {...major,id:'major-no-code',slug:'marketing',name:'Marketing',code:''}];
  const saved: Program[] = [];
  t.mock.method(repositories.catalogAdmin, 'listSchools', async () => [school]);
  t.mock.method(repositories.catalogAdmin, 'listMajors', async () => majors);
  t.mock.method(repositories.catalogAdmin, 'listPrograms', async () => []);
  t.mock.method(repositories.catalog, 'findCombos', async () => []);
  t.mock.method(repositories.majors, 'findGroups', async () => []);
  t.mock.method(repositories.catalogAdmin, 'createProgramsBatch', async (programs: Program[]) => {saved.push(...programs);});
  t.mock.method(repositories.importBatches, 'add', async () => {});
  t.mock.method(repositories.audit, 'append', async () => {});
  const codes = ['IT1', 'IT-E15', '7480201CL', '7480201.01', '1) 7480201', '(1) 7480201'];
  const rows = codes.map((code, i) => ({ma_truong:'ABC',ma_xet_tuyen:`IT${i}`,ma_nganh:code,ten_chuong_trinh:major.name}));
  rows.push({ma_truong:'ABC',ma_xet_tuyen:'7480201.01',ma_nganh:'7480201.01',ten_chuong_trinh:major.name});
  rows.push({ma_truong:'ABC',ma_xet_tuyen:'MKT',ma_nganh:'MKT',ten_chuong_trinh:'Marketing'});
  const preview = await importService.revalidate('test.csv', rows);
  assert.equal(preview.ok, true);
  if (!preview.ok) return;
  assert.equal(preview.preview.summary.errors, 0);
  assert.deepEqual(preview.preview.rows.map(row => row.data.ma_nganh), [...codes.map(() => major.code), major.code, '']);
  const result = await importService.publish(actor, 'test.csv', preview.preview.rows.map(row => row.data));
  assert.equal(result.ok, true);
  assert.equal(saved.length, rows.length);
  assert.deepEqual(saved.map(program => program.majorId), [...codes.map(() => major.id), major.id, 'major-no-code']);
  assert.deepEqual(saved.map(program => program.admissionCode), rows.map(row => row.ma_xet_tuyen));
  assert.ok(commands.includes('COMMIT'));

  // A save-time validation failure remains a data error and rolls back the batch.
  t.mock.method(unifiedEntryService, 'save', async () => ({ok:false,status:400,field:'majorCode',message:'Mã ngành chưa xác định.'}));
  const failed = await importService.publish(actor, 'test.csv', rows);
  assert.equal(failed.ok, false);
  if (failed.ok) return;
  assert.equal(failed.status, 400);
  assert.match(failed.message, /Dòng 2 \(ABC \/ IT0\)/);
  assert.equal(commands.at(-1), 'ROLLBACK');
  assert.equal(saved.length, rows.length);
});

test('import reports ambiguous catalog major names and unnamed nonstandard codes before publication', async (t) => {
  t.mock.method(repositories.catalogAdmin, 'listSchools', async () => [school]);
  t.mock.method(repositories.catalogAdmin, 'listMajors', async () => [major,{...major,id:'duplicate',code:'',slug:'duplicate'}]);
  t.mock.method(repositories.catalogAdmin, 'listPrograms', async () => []);
  t.mock.method(repositories.catalog, 'findCombos', async () => []);
  const result = await importService.revalidate('test.csv', [
    {ma_truong:'ABC',ma_xet_tuyen:'IT1',ma_nganh:'IT1',ten_chuong_trinh:major.name},
    {ma_truong:'ABC',ma_xet_tuyen:'OTHER',ma_nganh:'XYZ',ten_chuong_trinh:''},
  ]);
  assert.equal(result.ok, true);
  if (!result.ok) return;
  assert.equal(result.preview.summary.errors, 2);
  assert.ok(result.preview.rows.every(row => row.errors.some(error => error.field === 'ma_nganh')));
});

test('browser client-sheet parser decodes large multi-sheet XLSX and UTF-16 CSV and preserves chunk lineOffset', async (t) => {
  // 1. Kiểm tra mẫu XLSX chính thức của hệ thống
  const tplBuf = await importService.templateXlsx();
  const tplAb = tplBuf.buffer.slice(tplBuf.byteOffset, tplBuf.byteOffset + tplBuf.byteLength) as ArrayBuffer;
  const tplParsed = await parseSpreadsheetBuffer('mau.xlsx', tplAb);
  assert.equal(tplParsed.ok, true);
  if (!tplParsed.ok) return;
  assert.equal(tplParsed.rows.length, 2);
  assert.equal(tplParsed.rows[0].ma_xet_tuyen, '7480201');
  assert.equal(tplParsed.rows[0].ten_truong, 'Trường Đại học Nghệ An');
  assert.ok(tplParsed.rows[0].logo_url.startsWith('https://'));
  assert.equal(tplParsed.rows[1].ma_truong, 'CKC');
  assert.equal(tplParsed.rows[1].he_dao_tao, 'Cao đẳng');

  // 2. Kiểm tra file XLSX lớn 2.500 dòng có sheet Bìa đứng trước sheet Dữ liệu
  const wb = new ExcelJS.Workbook();
  const cover = wb.addWorksheet('Huong dan');
  cover.addRow(['Ghi chú hướng dẫn sử dụng']);
  const dataSheet = wb.addWorksheet('Danh sach 2500 dong');
  dataSheet.addRow(['Dòng tiêu đề lớn Tuyển sinh 2026']);
  dataSheet.addRow(['Mã trường', 'Tên trường', 'Mã xét tuyển', 'Tên ngành', 'Mã ngành', 'Điểm chuẩn', 'Tổ hợp']);
  for (let i = 1; i <= 2500; i++) {
    dataSheet.addRow(['BKA', 'Đại học Bách khoa Hà Nội', `IT-${i}`, `Công nghệ thông tin ${i}`, '7480201', 26.5, 'A00 A01']);
  }
  const bigOut = Buffer.from(await wb.xlsx.writeBuffer());
  const bigAb = bigOut.buffer.slice(bigOut.byteOffset, bigOut.byteOffset + bigOut.byteLength) as ArrayBuffer;
  const bigParsed = await parseSpreadsheetBuffer('bach-khoa-2500.xlsx', bigAb);
  assert.equal(bigParsed.ok, true);
  if (!bigParsed.ok) return;
  assert.equal(bigParsed.rows.length, 2500);
  assert.equal(bigParsed.headerLineOffset, 3);
  assert.equal(bigParsed.rows[2499].ma_xet_tuyen, 'IT-2500');
  assert.equal(bigParsed.rows[2499].diem_chuan, '26.5');

  // 3. Kiểm tra UTF-16LE CSV xuất từ Excel trên Windows
  const csvText = 'ma_truong\tma_xet_tuyen\tten_chuong_trinh\tdiem_chuan\nQST\t7480201\tKỹ thuật phần mềm\t25,75\n';
  const utf16 = Buffer.concat([Buffer.from([0xff, 0xfe]), Buffer.from(csvText, 'utf16le')]);
  const utf16Ab = utf16.buffer.slice(utf16.byteOffset, utf16.byteOffset + utf16.byteLength) as ArrayBuffer;
  const csvParsed = await parseSpreadsheetBuffer('excel-win.tsv', utf16Ab);
  assert.equal(csvParsed.ok, true);
  if (!csvParsed.ok) return;
  assert.equal(csvParsed.rows.length, 1);
  assert.equal(csvParsed.rows[0].ten_chuong_trinh, 'Kỹ thuật phần mềm');
  assert.equal(csvParsed.rows[0].diem_chuan, '25,75');

  // 4. Kiểm tra revalidate theo chunk giữ đúng lineOffset (VD lô thứ 2 bắt đầu từ dòng 803)
  t.mock.method(repositories.catalogAdmin, 'listSchools', async () => [school]);
  t.mock.method(repositories.catalogAdmin, 'listMajors', async () => [major]);
  t.mock.method(repositories.catalogAdmin, 'listPrograms', async () => []);
  t.mock.method(repositories.catalog, 'findCombos', async () => []);
  const chunkRes = await importService.revalidate('bach-khoa-2500.xlsx', bigParsed.rows.slice(800, 803), bigParsed.headerLineOffset + 800);
  assert.equal(chunkRes.ok, true);
  if (!chunkRes.ok) return;
  assert.deepEqual(chunkRes.preview.rows.map((r) => r.line), [803, 804, 805]);
});

test('scraped 4-region workbook format imports cleanly into empty catalog with zero errors', async (t) => {
  global.__pgPool = {
    connect: async () => ({ query: async () => ({ rows: [] }), release: () => {} }),
  } as unknown as Pool;

  const savedSchools: School[] = [];
  const savedMajors: Major[] = [];
  const savedPrograms: Program[] = [];
  const ensuredCombos: string[] = [];

  t.mock.method(repositories.catalogAdmin, 'listSchools', async () => []);
  t.mock.method(repositories.catalogAdmin, 'listMajors', async () => []);
  t.mock.method(repositories.catalogAdmin, 'listPrograms', async () => []);
  t.mock.method(repositories.catalog, 'findCombos', async () => [{ code: 'A00', subjects: ['toan', 'ly', 'hoa'] }]);
  t.mock.method(repositories.majors, 'findGroups', async () => [
    { id: 'kinh-te', slug: 'kinh-te', name: 'Kinh tế', icon: 'chart', tone: 'accent' },
    { id: 'xa-hoi', slug: 'xa-hoi', name: 'Xã hội', icon: 'users', tone: 'violet' },
  ]);
  t.mock.method(repositories.catalogAdmin, 'ensureComboCodes', async (codes: string[]) => {
    ensuredCombos.push(...codes);
  });
  t.mock.method(repositories.catalogAdmin, 'saveSchoolsBatch', async (items: School[]) => {
    savedSchools.push(...items);
  });
  t.mock.method(repositories.catalogAdmin, 'saveMajorsBatch', async (items: Major[]) => {
    savedMajors.push(...items);
  });
  t.mock.method(repositories.catalogAdmin, 'createProgramsBatch', async (items: Program[]) => {
    savedPrograms.push(...items);
  });
  t.mock.method(repositories.programYears, 'listByPrograms', async () => []);
  t.mock.method(repositories.programYears, 'upsertMany', async () => {});
  t.mock.method(repositories.importBatches, 'add', async () => {});
  t.mock.method(repositories.audit, 'append', async () => {});

  const wb = new ExcelJS.Workbook();
  const overview = wb.addWorksheet('Tong_Quan_4_Mien');
  overview.addRow(['BẢNG TỔNG QUAN 4 MIỀN']);
  const master = wb.addWorksheet('Tat_Ca_Data_4_Mien');
  master.addRow(['DỮ LIỆU TỔNG HỢP TOÀN QUỐC (4 MIỀN)']);
  master.addRow([
    'STT', 'Vùng miền', 'Tỉnh / Thành phố', 'Mã trường', 'Tên trường', 'Hệ đào tạo',
    'Mã ngành', 'Tên ngành đào tạo', 'Tổ hợp xét tuyển', 'Phương thức xét tuyển',
    'Năm', 'Điểm chuẩn gốc (Theo PT)', 'Điểm chuẩn (Thang 30)', 'Điểm TB ngành (Thang 30)',
    'Điểm TB trường (Thang 30)', 'Link Điểm Chuẩn (Click mở trang)', 'Chỉ tiêu ngành',
    'Ghi chú thang điểm / Xét tuyển', 'Tên viết tắt', 'Loại hình', 'Địa chỉ trường', 'Website trường',
  ]);
  // 1. Mã ngành 6 số mất số 7 đầu + gộp nhiều phương thức bằng dấu ";"
  master.addRow([
    1, 'Miền Bắc', 'Bắc Ninh', 'DBG', 'Trường Đại học Nông Lâm Bắc Giang', 'Đại học',
    '220201', 'Ngôn ngữ Anh', 'B03; C00; D01; X01', 'Điểm thi THPT; Điểm học bạ THPT',
    2027, '', '', '', '16.02', 'https://diemthi.tuyensinh247.com/dbg.html', '',
    'Ngành tuyển sinh mới', 'BAFU', 'Công lập', 'Phường Việt Yên - Tỉnh Bắc Ninh', 'http://bafu.edu.vn/tuyensinh/',
  ]);
  // 2. Tỉnh gộp mới "Bình Thuận (Lâm Đồng mới)" + 3 phương thức (THPT, Học bạ, V-ACT thang 1200)
  master.addRow([
    2, 'Miền Trung', 'Bình Thuận (Lâm Đồng mới)', 'DPT', 'Trường Đại Học Phan Thiết', 'Đại học',
    '7340101', 'Quản trị kinh doanh', 'A00; D01; X26:', 'Điểm thi THPT',
    2026, 15, 15, 15, 15.81, 'https://diemthi.tuyensinh247.com/dpt.html', 100,
    'Thang điểm 30', 'UPT', 'Ngoài công lập', '225 Nguyễn Thông, Lâm Đồng', 'upt.edu.vn hoặc ts.upt.edu.vn',
  ]);
  master.addRow([
    3, 'Miền Trung', 'Bình Thuận (Lâm Đồng mới)', 'DPT', 'Trường Đại Học Phan Thiết', 'Đại học',
    '7340101', 'Quản trị kinh doanh', '', 'Điểm ĐGNL ĐHQG TP.HCM (V-ACT)',
    2026, 600, '', 15, 15.81, 'https://diemthi.tuyensinh247.com/dpt.html', 100,
    'Thang 1200 (ĐGNL V-ACT)', 'UPT', 'Ngoài công lập', '225 Nguyễn Thông, Lâm Đồng', 'upt.edu.vn hoặc ts.upt.edu.vn',
  ]);
  // 3. Cùng trường NHB dùng chung mã nội bộ BANK02 cho 2 ngành khác tên ("Tài chính" vs "Ngân hàng")
  master.addRow([
    4, 'Miền Bắc', 'Bắc Ninh', 'NHB', 'Học viện Ngân hàng - Phân hiệu Bắc Ninh', 'Đại học',
    'BANK02', 'Tài chính', 'A00; A01', 'Điểm xét tuyển kết hợp',
    2026, 82.5, 22.08, 22.08, 22, 'https://diemthi.tuyensinh247.com/nhb.html', 50,
    'Quy đổi thang 30', 'BA-BN', 'Công lập', 'TP Bắc Ninh', 'www.https://hvnh.edu.vn',
  ]);
  master.addRow([
    5, 'Miền Bắc', 'Bắc Ninh', 'NHB', 'Học viện Ngân hàng - Phân hiệu Bắc Ninh', 'Đại học',
    'BANK02', 'Ngân hàng', 'A00; D01', 'Điểm xét tuyển kết hợp',
    2026, 84.0, 22.58, 22.58, 22, 'https://diemthi.tuyensinh247.com/nhb.html', 50,
    'Quy đổi thang 30', 'BA-BN', 'Công lập', 'TP Bắc Ninh', 'www.https://hvnh.edu.vn',
  ]);

  // Sheet vùng miền con không được làm nhân đôi dữ liệu khi đã có Tat_Ca_Data_4_Mien
  const mienBac = wb.addWorksheet('Mien_Bac');
  mienBac.addRow(['DỮ LIỆU MIỀN BẮC']);
  mienBac.addRow(['Mã trường', 'Mã ngành', 'Tên ngành đào tạo']);
  mienBac.addRow(['DBG', '220201', 'Ngôn ngữ Anh']);

  const buf = Buffer.from(await wb.xlsx.writeBuffer());
  const ab = buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength) as ArrayBuffer;
  const parsed = await parseSpreadsheetBuffer('Du_Lieu_Tuyen_Sinh_Toan_Quoc_4_Mien_Kem_Link.xlsx', ab);
  assert.equal(parsed.ok, true);
  if (!parsed.ok) return;
  assert.equal(parsed.rows.length, 5);

  const previewRes = await importService.revalidate('Du_Lieu_Tuyen_Sinh_Toan_Quoc_4_Mien_Kem_Link.xlsx', parsed.rows, parsed.headerLineOffset);
  assert.equal(previewRes.ok, true);
  if (!previewRes.ok) return;
  assert.equal(previewRes.preview.summary.errors, 0);
  assert.equal(previewRes.preview.summary.create, 4); // DBG(1) + DPT(1 gộp 2 PT) + NHB(2 tách theo tên ngành)

  const pubRes = await importService.publish(actor, 'Du_Lieu_Tuyen_Sinh_Toan_Quoc_4_Mien_Kem_Link.xlsx', parsed.rows);
  assert.equal(pubRes.ok, true);
  assert.equal(savedSchools.length, 3);
  assert.equal(savedPrograms.length, 4);
  assert.equal(savedSchools.find((s) => s.code === 'DPT')?.city, 'Lâm Đồng');
  assert.equal(savedSchools.find((s) => s.code === 'DPT')?.type, 'tu-thuc');
  assert.equal(savedSchools.find((s) => s.code === 'DPT')?.website, 'https://upt.edu.vn/');
  assert.ok(savedSchools.find((s) => s.code === 'DPT')?.logoUrl?.startsWith('https://'));
  assert.equal(savedSchools.find((s) => s.code === 'NHB')?.website, 'https://hvnh.edu.vn/');
  assert.ok(savedSchools.find((s) => s.code === 'NHB')?.logoUrl?.startsWith('https://'));
  assert.ok(savedMajors.some((m) => m.code === '7220201')); // Chuẩn hóa 6 số 220201 -> 7220201
  assert.ok(savedMajors.filter((m) => m.name === 'Tài chính' || m.name === 'Ngân hàng').every((m) => m.code === '')); // Không sinh mã giả
  assert.ok(ensuredCombos.includes('X26') && ensuredCombos.includes('X01'));
});
