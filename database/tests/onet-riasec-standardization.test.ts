/**
 * KIỂM THỬ CHUẨN HÓA HOLLAND MINI-IP & O*NET 31.0 (Đầy đủ toàn bộ mục 21)
 *
 * Bao phủ:
 * 1. Kiểm thử chấm điểm Mini-IP 30 câu (0–4, mỗi nhóm 0–20, đủ 5 câu/nhóm, ngoại lệ, hồ sơ phẳng).
 * 2. Kiểm thử thuật toán Pearson Correlation (đồng nhất, tuyến tính tăng/giảm, hằng số, NaN/Infinity,
 *    đối chiếu công thức thống kê độc lập, và ví dụ số chính thức Hình 1 & Hình 2 báo cáo O*NET 05/10/2025).
 * 3. Kiểm thử bảng ngưỡng phân loại Mini-IP chính xác từng điểm biên (Bảng 2, O*NET 05/10/2025).
 * 4. Kiểm thử tính toàn vẹn dữ liệu O*NET 31.0 (923 nghề Scale ID = OI, tách IH) & mapping ngành Việt Nam
 *    (không có draft/rejected, không trùng ngành, không nghề dưới ngưỡng, >200 cap, Job Zone giữ nguyên r).
 * 5. Kiểm thử tích hợp toàn luồng: nộp 30 câu, làm lại không ghi đè cũ, kiểm soát quyền sở hữu giữa người dùng,
 *    hoạt động hoàn toàn độc lập không cần API Key hay AI.
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { RIASEC_ORDER } from "../../src/domain/riasec";
import {
  RIASEC_ANSWERS,
  RIASEC_MINI_IP_ITEMS_PER_GROUP,
  RIASEC_MINI_IP_MAX_GROUP_SCORE,
  RIASEC_MINI_IP_QUESTION_COUNT,
  RIASEC_QUESTIONS,
} from "../../src/domain/riasec-questions";
import type {
  AssessmentResultRecord,
  MajorOccupationMappingRecord,
  OnetOccupationRecord,
} from "../../src/domain/onet-riasec";
import type { Major, MajorGroup, RiasecType, UserData } from "../../src/domain/types";
import type { RiasecDraftDocument } from "../repositories/types";
import {
  convertScale1To5To0To4,
  scoreAnswers,
  validateMiniIpAnswers,
} from "../../src/services/riasec.service";
import {
  classifyMiniIpFit,
  computePearsonCorrelation,
  exploreOccupationsByTopInterest,
  matchOccupations,
} from "../../src/services/onet-pearson.engine";
import { buildVerifiedMajorRecommendations } from "../../src/services/riasec-major-recommendation.engine";
import { riasecAssessmentService } from "../../src/services/riasec-assessment.service";
import { repositories } from "../repositories";

/** Công thức thống kê Pearson độc lập dùng dạng tích tổng (đối chiếu kiểm chứng kết quả engine). */
function referenceStatisticalPearson(x: readonly number[], y: readonly number[]): number {
  const n = x.length;
  let sumX = 0;
  let sumY = 0;
  let sumXY = 0;
  let sumX2 = 0;
  let sumY2 = 0;
  for (let i = 0; i < n; i += 1) {
    sumX += x[i];
    sumY += y[i];
    sumXY += x[i] * y[i];
    sumX2 += x[i] * x[i];
    sumY2 += y[i] * y[i];
  }
  const num = n * sumXY - sumX * sumY;
  const den = Math.sqrt((n * sumX2 - sumX * sumX) * (n * sumY2 - sumY * sumY));
  return num / den;
}

function makeAllUniformAnswers(value: number): Record<string, number> {
  return Object.fromEntries(RIASEC_QUESTIONS.map((q) => [q.id, value]));
}

let cachedSqlOccupations: OnetOccupationRecord[] | null = null;

/** Đọc trực tiếp 923 nghề O*NET 31.0 từ File 2 SQL chuẩn (`02_reference_schools_majors.sql`, không dùng file JSON). */
function loadOnetOccupationsFromSql(): OnetOccupationRecord[] {
  if (cachedSqlOccupations) return cachedSqlOccupations;
  const sqlPath = path.resolve(process.cwd(), "database/02_reference_schools_majors.sql");
  const sql = fs.readFileSync(sqlPath, "utf8");
  const sectionIdx = sql.indexOf("-- Bảng: trovio.nghe_nghiep_onet");
  assert.ok(sectionIdx >= 0, "Không tìm thấy mục trovio.nghe_nghiep_onet trong 02_reference_schools_majors.sql");
  const nextSectionIdx = sql.indexOf("\n-- Bảng: ", sectionIdx + 10);
  const sectionSql = nextSectionIdx >= 0 ? sql.slice(sectionIdx, nextSectionIdx) : sql.slice(sectionIdx);

  const insertBlocks = [
    ...sectionSql.matchAll(
      /INSERT INTO trovio\."?nghe_nghiep_onet"?\s*\(([^)]+)\)\s*VALUES\r?\n([\s\S]*?)\r?\nON CONFLICT[^\n]*;/g,
    ),
  ];
  assert.ok(insertBlocks.length > 0, "Không tìm thấy câu lệnh INSERT INTO trovio.nghe_nghiep_onet trong SQL");

  const parseSqlTuple = (tupleLine: string): string[] => {
    let s = tupleLine.trim();
    if (s.endsWith(",")) s = s.slice(0, -1).trim();
    assert.ok(s.startsWith("(") && s.endsWith(")"), `Dòng SQL tuple không hợp lệ: ${s.slice(0, 60)}`);
    const inner = s.slice(1, -1);
    const fields: string[] = [];
    let cur = "";
    let inQuote = false;
    let bracketDepth = 0;
    for (let i = 0; i < inner.length; i += 1) {
      const ch = inner[i];
      if (inQuote) {
        if (ch === "'" && inner[i + 1] === "'") {
          cur += "'";
          i += 1;
        } else if (ch === "'") {
          inQuote = false;
          cur += ch;
        } else {
          cur += ch;
        }
        continue;
      }
      if (ch === "'") {
        inQuote = true;
        cur += ch;
      } else if (ch === "[") {
        bracketDepth += 1;
        cur += ch;
      } else if (ch === "]") {
        bracketDepth -= 1;
        cur += ch;
      } else if (ch === "," && bracketDepth === 0) {
        fields.push(cur.trim());
        cur = "";
      } else {
        cur += ch;
      }
    }
    if (cur.trim()) fields.push(cur.trim());
    return fields;
  };

  const unquote = (raw: string): string | null => {
    if (raw === "NULL") return null;
    if (raw.startsWith("'") && raw.endsWith("'")) return raw.slice(1, -1);
    return raw;
  };

  const parseHighPoints = (raw: string): RiasecType[] => {
    if (raw.startsWith("'{}'")) return [];
    const m = raw.match(/^ARRAY\[(.*)\](?:::text\[\])?$/);
    if (!m || !m[1].trim()) return [];
    return m[1]
      .split(",")
      .map((part) => unquote(part.trim()))
      .filter((c): c is RiasecType => c !== null && RIASEC_ORDER.includes(c as RiasecType));
  };

  const records: OnetOccupationRecord[] = [];
  for (const [, rawCols, block] of insertBlocks) {
    const colNames = rawCols
      .split(",")
      .map((c) => c.trim().replace(/^"|"$/g, ""));
    const colIdx = (name: string) => {
      const idx = colNames.indexOf(name);
      assert.ok(idx >= 0, `Thiếu cột ${name} trong INSERT nghe_nghiep_onet`);
      return idx;
    };

    const iCode = colIdx("ma_onet_soc");
    const iTitleEn = colIdx("ten_tieng_anh");
    const iTitleVi = colIdx("ten_tieng_viet");
    const iDescEn = colIdx("mo_ta_tieng_anh");
    const iDescVi = colNames.indexOf("mo_ta_tieng_viet");
    const iR = colIdx("diem_r");
    const iI = colIdx("diem_i");
    const iA = colIdx("diem_a");
    const iS = colIdx("diem_s");
    const iE = colIdx("diem_e");
    const iC = colIdx("diem_c");
    const iJobZone = colIdx("job_zone");
    const iHighPoints = colIdx("high_point_codes");
    const iVersion = colIdx("phien_ban_du_lieu");
    const iSourceDate = colIdx("ngay_cap_nhat_goc");

    const lines = block.split(/\r?\n/).filter((l) => l.trim().length > 0);
    for (const line of lines) {
      const f = parseSqlTuple(line);
      assert.equal(f.length, colNames.length, `Số cột dòng O*NET (${f.length}) không khớp header (${colNames.length})`);
      records.push({
        code: unquote(f[iCode])!,
        titleEn: unquote(f[iTitleEn])!,
        titleVi: unquote(f[iTitleVi]),
        descriptionEn: unquote(f[iDescEn]) ?? "",
        descriptionVi: iDescVi >= 0 ? unquote(f[iDescVi]) : null,
        scores: {
          R: Number(unquote(f[iR])),
          I: Number(unquote(f[iI])),
          A: Number(unquote(f[iA])),
          S: Number(unquote(f[iS])),
          E: Number(unquote(f[iE])),
          C: Number(unquote(f[iC])),
        },
        jobZone: f[iJobZone] === "NULL" ? null : Number(unquote(f[iJobZone])),
        highPointCodes: parseHighPoints(f[iHighPoints]),
        dataVersion: unquote(f[iVersion])!,
        sourceUpdatedAt: unquote(f[iSourceDate]),
      });
    }
  }

  cachedSqlOccupations = records;
  return cachedSqlOccupations;
}

/* ───────────────────────── 1. KIỂM THỬ CHẤM ĐIỂM ───────────────────────── */

test("[Scoring] O*NET Interest Profiler Short Form has exact 60 questions, 10 per RIASEC group, and 0-4 answer scale", () => {
  assert.equal(RIASEC_QUESTIONS.length, 60);
  assert.equal(RIASEC_MINI_IP_QUESTION_COUNT, 60);
  assert.equal(RIASEC_MINI_IP_ITEMS_PER_GROUP, 10);
  assert.equal(RIASEC_MINI_IP_MAX_GROUP_SCORE, 40);
  assert.equal(new Set(RIASEC_QUESTIONS.map((q) => q.id)).size, 60);

  for (const type of RIASEC_ORDER) {
    const groupItems = RIASEC_QUESTIONS.filter((q) => q.type === type);
    assert.equal(groupItems.length, 10, `Nhóm ${type} phải có đúng 10 câu`);
  }

  assert.deepEqual(
    RIASEC_ANSWERS.map((a) => ({ value: a.value, label: a.label })),
    [
      { value: 0, label: "Rất không thích" },
      { value: 1, label: "Không thích" },
      { value: 2, label: "Phân vân" },
      { value: 3, label: "Thích" },
      { value: 4, label: "Rất thích" },
    ],
  );
});

test("[Scoring] all 0 -> 0 each, all 4 -> 40 each, all 2 -> 20 each, and all flagged INVALID_PROFILE", () => {
  for (const [choice, expected] of [
    [0, 0],
    [2, 20],
    [4, 40],
  ] as const) {
    const res = scoreAnswers(makeAllUniformAnswers(choice));
    assert.ok(res);
    for (const type of RIASEC_ORDER) {
      assert.equal(res.scores?.[type], expected);
    }
    assert.equal(res.maxScore, 40);
    assert.equal(res.status, "INVALID_PROFILE");
    assert.equal(res.invalidReason, "ALL_SAME_ANSWERS");
    assert.equal(res.isFlatProfile, true);
  }
});

test("[Scoring] mixed answers resulting in 6 equal group sums are flagged FLAT_PROFILE", () => {
  // Mỗi nhóm có 10 câu: [0,1,2,3,4,0,1,2,3,4] -> tổng mỗi nhóm đều bằng 20 nhưng câu trả lời không giống nhau hết
  const answers: Record<string, number> = {};
  const counts: Record<RiasecType, number> = { R: 0, I: 0, A: 0, S: 0, E: 0, C: 0 };
  for (const q of RIASEC_QUESTIONS) {
    answers[q.id] = counts[q.type] % 5;
    counts[q.type] += 1;
  }
  const res = scoreAnswers(answers);
  assert.ok(res);
  assert.deepEqual(res.scores, { R: 20, I: 20, A: 20, S: 20, E: 20, C: 20 });
  assert.equal(res.status, "INVALID_PROFILE");
  assert.equal(res.invalidReason, "FLAT_PROFILE");
  assert.equal(res.isFlatProfile, true);
});

test("[Scoring] every single Mini-IP question maps exclusively to its declared RIASEC group", () => {
  for (const target of RIASEC_QUESTIONS) {
    const answers = makeAllUniformAnswers(0);
    answers[target.id] = 3;
    const res = scoreAnswers(answers);
    assert.ok(res);
    for (const type of RIASEC_ORDER) {
      assert.equal(
        res.scores?.[type],
        type === target.type ? 3 : 0,
        `Câu ${target.id} phải chỉ cộng vào nhóm ${target.type}`,
      );
    }
    assert.equal(res.status, "VALID");
  }
});

test("[Scoring] rejects missing answers, out-of-range values, duplicate IDs, and unknown IDs", () => {
  const full = makeAllUniformAnswers(2);

  // Thiếu câu trả lời
  const missingOne = { ...full };
  delete missingOne["IP60-15"];
  const missingCheck = validateMiniIpAnswers(missingOne);
  assert.equal(missingCheck.ok, false);
  if (!missingCheck.ok) {
    assert.equal(missingCheck.code, "INCOMPLETE_ANSWERS");
    assert.deepEqual(missingCheck.missingQuestionIds, ["IP60-15"]);
  }
  assert.equal(scoreAnswers(missingOne), null);

  // Ngoài khoảng 0–4
  for (const badVal of [-1, 5, 2.5, Number.NaN, Number.POSITIVE_INFINITY]) {
    const bad = { ...full, "IP60-03": badVal };
    const check = validateMiniIpAnswers(bad);
    assert.equal(check.ok, false);
    if (!check.ok) assert.equal(check.code, "OUT_OF_RANGE");
    assert.equal(scoreAnswers(bad), null);
  }

  // Câu hỏi trùng lặp (dạng mảng)
  const arrayWithDup = [
    ...RIASEC_QUESTIONS.map((q) => ({ questionId: q.id, value: 2 })),
    { questionId: "IP60-01", value: 4 },
  ];
  const dupCheck = validateMiniIpAnswers(arrayWithDup);
  assert.equal(dupCheck.ok, false);
  if (!dupCheck.ok) assert.equal(dupCheck.code, "DUPLICATE_QUESTION");

  // Câu hỏi không tồn tại
  const withUnknown = { ...full, "FAKE-99": 3 };
  const unknownCheck = validateMiniIpAnswers(withUnknown);
  assert.equal(unknownCheck.ok, false);
  if (!unknownCheck.ok) assert.equal(unknownCheck.code, "UNKNOWN_QUESTION");

  // Chuyển đổi thang 1–5 sang 0–4 tường minh
  const scale15 = Object.fromEntries(RIASEC_QUESTIONS.map((q) => [q.id, 5]));
  const converted = convertScale1To5To0To4(scale15);
  assert.ok(converted);
  assert.equal(converted["IP60-01"], 4);
  assert.equal(convertScale1To5To0To4({ "IP60-01": 0 }), null);
});

/* ───────────────────────── 2. KIỂM THỬ PEARSON CORRELATION ───────────────────────── */

test("[Pearson] handles identity, linear increasing/decreasing, constant, invalid length, and NaN/Infinity", () => {
  const base = [16, 19, 7, 5, 9, 14];
  const rSame = computePearsonCorrelation(base, base);
  assert.ok(rSame !== null && Math.abs(rSame - 1) < 1e-12);

  // Quan hệ tuyến tính tăng y = 2.5x + 10 -> r = +1
  const inc = base.map((v) => v * 2.5 + 10);
  const rInc = computePearsonCorrelation(base, inc);
  assert.ok(rInc !== null && Math.abs(rInc - 1) < 1e-12);

  // Quan hệ tuyến tính giảm y = 50 - 3x -> r = -1
  const dec = base.map((v) => 50 - v * 3);
  const rDec = computePearsonCorrelation(base, dec);
  assert.ok(rDec !== null && Math.abs(rDec - -1) < 1e-12);

  // Vector hằng số (phương sai = 0) -> null (không chia cho 0, không NaN)
  assert.equal(computePearsonCorrelation([10, 10, 10, 10, 10, 10], base), null);
  assert.equal(computePearsonCorrelation(base, [4, 4, 4, 4, 4, 4]), null);

  // Vector thiếu phần tử hoặc chứa NaN / Infinity -> null
  assert.equal(computePearsonCorrelation([1, 2, 3, 4, 5], base), null);
  assert.equal(computePearsonCorrelation([1, 2, 3, 4, 5, 6, 7], base), null);
  assert.equal(computePearsonCorrelation([1, Number.NaN, 3, 4, 5, 6], base), null);
  assert.equal(computePearsonCorrelation([1, Number.POSITIVE_INFINITY, 3, 4, 5, 6], base), null);
  assert.equal(computePearsonCorrelation([1, Number.NEGATIVE_INFINITY, 3, 4, 5, 6], base), null);
});

test("[Pearson] matches independent statistical reference formula and official O*NET Report Figures 1 & 2", () => {
  // Đối chiếu trực tiếp ví dụ Hình 1 & Hình 2 (trang 5–6, IP_Career_Returns.pdf, 05/10/2025)
  const customer = [13, 12, 11, 10, 11, 12];
  const occ1 = [8, 6, 4, 2, 4, 6]; // Báo cáo ghi r = 1.0
  const occ4 = [18, 16, 14, 12, 14, 16]; // Báo cáo ghi r = 1.0
  const occ2 = [11, 13, 15, 17, 15, 13]; // Báo cáo ghi r = -1.0
  const occ3 = [8, 9, 10, 9, 7, 8]; // Báo cáo ghi r = -0.27

  const r1 = computePearsonCorrelation(customer, occ1)!;
  const r4 = computePearsonCorrelation(customer, occ4)!;
  const r2 = computePearsonCorrelation(customer, occ2)!;
  const r3 = computePearsonCorrelation(customer, occ3)!;

  assert.ok(Math.abs(r1 - 1.0) < 1e-12);
  assert.ok(Math.abs(r4 - 1.0) < 1e-12);
  assert.ok(Math.abs(r2 - -1.0) < 1e-12);
  assert.equal(Math.round(r3 * 100) / 100, -0.27);

  // Đối chiếu 10 cặp hồ sơ thực tế với công thức thống kê độc lập
  const samples: Array<[number[], number[]]> = [
    [[16, 19, 7, 5, 9, 14], [3.67, 6.33, 2.33, 1.67, 2.33, 5.67]],
    [[2, 18, 15, 12, 6, 4], [1.33, 6.67, 5.0, 4.33, 2.67, 2.33]],
    [[20, 14, 3, 2, 7, 11], [6.67, 5.0, 1.67, 2.0, 3.0, 4.33]],
    [[4, 8, 19, 17, 11, 3], [2.0, 3.33, 6.67, 5.33, 3.67, 1.67]],
    [[5, 6, 4, 18, 16, 14], [1.67, 2.67, 2.33, 6.33, 5.67, 5.0]],
  ];
  for (const [x, y] of samples) {
    const engineR = computePearsonCorrelation(x, y)!;
    const refR = referenceStatisticalPearson(x, y);
    assert.ok(Math.abs(engineR - refR) < 1e-12, `Sai lệch với công thức đối chiếu: ${engineR} vs ${refR}`);
  }
});

/* ───────────────────────── 3. KIỂM THỬ NGƯỠNG PHÂN LOẠI ───────────────────────── */

test("[Classifier] satisfies every exact Mini-IP Table 2 boundary from Section 21", () => {
  const cases: Array<[number | null, string]> = [
    [1.0, "BEST"],
    [0.729, "BEST"],
    [0.728999, "GOOD"],
    [0.608, "GOOD"],
    [0.607999, "OKAY"],
    [0.426, "OKAY"],
    [0.425999, "NO_MATCH"],
    [0, "NO_MATCH"],
    [-0.5, "NO_MATCH"],
    [-1, "NO_MATCH"],
    [null, "INVALID_PROFILE"],
    [Number.NaN, "INVALID_PROFILE"],
  ];

  for (const [r, expected] of cases) {
    assert.equal(classifyMiniIpFit(r), expected, `classifyMiniIpFit(${r}) phải trả về ${expected}`);
  }
});

/* ───────────────────────── 4. KIỂM THỬ DỮ LIỆU & MAPPING ───────────────────────── */

test("[Data Integrity] SQL O*NET 31.0 schema & seed has 923 valid OI occupations with 100% Vietnamese titles and zero JSON data files", () => {
  const dataDir = path.resolve(process.cwd(), "database/data");
  assert.equal(fs.existsSync(dataDir), false, "Không được lưu file JSON trong database/data");

  const occupations = loadOnetOccupationsFromSql();
  assert.equal(occupations.length, 923);

  const occByCode = new Map<string, OnetOccupationRecord>();
  for (const occ of occupations) {
    assert.equal(occByCode.has(occ.code), false, `Trùng mã nghề O*NET ${occ.code}`);
    occByCode.set(occ.code, occ);
    assert.ok(occ.titleVi && occ.titleVi.trim().length > 0, `Thiếu tên tiếng Việt cho nghề ${occ.code}`);
    for (const dim of RIASEC_ORDER) {
      const val = occ.scores[dim];
      assert.equal(typeof val, "number");
      assert.ok(val >= 1 && val <= 7, `Điểm OI ngoài khoảng [1, 7] tại ${occ.code}.${dim}: ${val}`);
    }
    assert.ok(Array.isArray(occ.highPointCodes));
    assert.ok(occ.highPointCodes.every((c) => RIASEC_ORDER.includes(c)));
  }
});

test("[Matching & Mapping Rules] excludes draft/unverified links, avoids duplicates, respects >200 cap, preserves r under Job Zone filter, and stays deterministic", () => {
  const occupations = loadOnetOccupationsFromSql();
  const userScores: Record<RiasecType, number> = { R: 16, I: 19, A: 7, S: 5, E: 9, C: 14 };

  // 1. Tính xác định 100%: chạy 2 lần cho kết quả giống hệt nhau
  const run1 = matchOccupations(userScores, occupations);
  const run2 = matchOccupations(userScores, occupations);
  assert.deepEqual(run1, run2);
  assert.equal(run1.status, "VALID");

  // Không có nghề dưới 0.426 trong danh sách trả về
  assert.ok(run1.allMatched.every((o) => o.correlation >= 0.426));
  assert.ok(run1.displayed.every((o) => o.correlation >= 0.426));

  // Kiểm tra quy tắc > 200 nghề (nếu vượt 200 -> tự động ẩn OKAY; nếu override -> hiển thị đủ)
  if (run1.totalMatchedBeforeCap > 200) {
    assert.ok(run1.autoHiddenTiers.includes("OKAY"));
    assert.ok(run1.displayed.every((o) => o.tier !== "OKAY"));
    const expanded = matchOccupations(userScores, occupations, { applyMiniIp200Cap: false });
    assert.equal(expanded.displayed.length, run1.totalMatchedBeforeCap);
  }

  // 2. Lọc Job Zone KHÔNG làm thay đổi hệ số Pearson r gốc của từng nghề
  const zone4Only = matchOccupations(userScores, occupations, {
    jobZones: [4],
    applyMiniIp200Cap: false,
  });
  const origByCode = new Map(run1.allMatched.map((o) => [o.code, o.correlation]));
  for (const occ of zone4Only.displayed) {
    assert.equal(occ.jobZone, 4);
    assert.equal(occ.correlation, origByCode.get(occ.code));
  }

  // 3. Khám phá tách biệt theo 1 nhóm sở thích (IH) chỉ trả nghề có First High-Point Code trùng nhóm chọn
  const ihExplored = exploreOccupationsByTopInterest("I", occupations, { limit: 15 });
  assert.ok(ihExplored.length > 0);
  assert.ok(ihExplored.every((o) => o.highPointCodes[0] === "I"));

  // 4. Quy tắc mapping ngành: loại draft/rejected, không trùng ngành, direct ưu tiên hơn extended,
  //    số lượng nghề liên kết KHÔNG thắng mức tương đồng cao hơn, nghề chưa mapping được gắn cờ trung thực
  const topOcc = run1.displayed[0];
  const secondOcc = run1.displayed[1];
  const thirdOcc = run1.displayed[2];
  const unmappedOcc = run1.displayed[3];
  assert.ok(topOcc && secondOcc && thirdOcc && unmappedOcc);

  const syntheticMajors: Major[] = [
    { id: "maj-direct-best", slug: "maj-a", code: "7480201", name: "Ngành Trực Tiếp Cao Nhất", groupId: "g1", riasec: [], summary: "", description: "" },
    { id: "maj-many-lower", slug: "maj-b", code: "7480103", name: "Ngành Nhiều Nghề Thấp Hơn", groupId: "g1", riasec: [], summary: "", description: "" },
    { id: "maj-extended-only", slug: "maj-c", code: "7480104", name: "Ngành Chỉ Mở Rộng", groupId: "g1", riasec: [], summary: "", description: "" },
    { id: "maj-draft-only", slug: "maj-d", code: "7480106", name: "Ngành Chỉ Có Bản Nháp", groupId: "g1", riasec: [], summary: "", description: "" },
  ];
  const syntheticGroups: MajorGroup[] = [{ id: "g1", slug: "g1", name: "Nhóm 1", icon: "cpu", tone: "teal" }];

  const syntheticMappings: MajorOccupationMappingRecord[] = [
    { majorId: "maj-direct-best", onetSocCode: topOcc.code, relationType: "direct", evidence: "xác minh", cipRefs: [], verificationStatus: "verified", mappingVersion: "test" },
    { majorId: "maj-many-lower", onetSocCode: secondOcc.code, relationType: "direct", evidence: "xác minh", cipRefs: [], verificationStatus: "verified", mappingVersion: "test" },
    { majorId: "maj-many-lower", onetSocCode: thirdOcc.code, relationType: "direct", evidence: "xác minh", cipRefs: [], verificationStatus: "verified", mappingVersion: "test" },
    { majorId: "maj-extended-only", onetSocCode: topOcc.code, relationType: "extended", evidence: "mở rộng", cipRefs: [], verificationStatus: "verified", mappingVersion: "test" },
    { majorId: "maj-draft-only", onetSocCode: topOcc.code, relationType: "direct", evidence: "bản nháp AI", cipRefs: [], verificationStatus: "draft", mappingVersion: "test" },
  ];

  const built = buildVerifiedMajorRecommendations({
    matchedOccupations: [topOcc, secondOcc, thirdOcc, unmappedOcc],
    mappings: syntheticMappings,
    majors: syntheticMajors,
    groups: syntheticGroups,
    programCountByMajor: { "maj-direct-best": 5, "maj-many-lower": 5, "maj-extended-only": 5, "maj-draft-only": 5 },
  });

  // Bản nháp (draft) bị loại hoàn toàn khỏi danh sách gợi ý chính
  assert.equal(built.majors.some((m) => m.major.id === "maj-draft-only"), false);
  // Không trùng ngành dù maj-many-lower khớp 2 nghề
  assert.equal(new Set(built.majors.map((m) => m.major.id)).size, built.majors.length);
  // Thứ tự: direct cao nhất đứng trước dù ít link hơn; extended-only đứng sau direct
  assert.deepEqual(
    built.majors.map((m) => m.major.id),
    ["maj-direct-best", "maj-many-lower", "maj-extended-only"],
  );
  // Nghề chưa có mapping được ghi nhận minh bạch
  assert.ok(built.unmappedOccupations.some((o) => o.code === unmappedOcc.code));
});

/* ───────────────────────── 5. KIỂM THỬ TOÀN LUỒNG & PHÂN QUYỀN ───────────────────────── */

test("[End-to-End Service] submit 60 items offline, retake preserves history, and strict ownership blocks cross-user access", async (t) => {
  const occupations = loadOnetOccupationsFromSql();

  const storeRecords = new Map<string, AssessmentResultRecord>();

  t.mock.method(repositories.onetOccupations, "findAll", async () => occupations);
  t.mock.method(repositories.majorOccupations, "findAll", async () => [
    {
      majorId: "maj-cntt",
      onetSocCode: "15-1252.00",
      relationType: "direct" as const,
      evidence: "Chuẩn đầu ra ngành CNTT (7480201)",
      cipRefs: ["11.0701"],
      verificationStatus: "verified" as const,
      mappingVersion: "vn-onet-31.0-v1",
    },
  ]);
  t.mock.method(repositories.catalog, "findDiscoveryCatalog", async () => ({
    groups: [{ id: "cntt", slug: "cntt", name: "Máy tính & CNTT", icon: "cpu", tone: "teal" }],
    majors: [
      {
        id: "maj-cntt",
        slug: "cong-nghe-thong-tin",
        code: "7480201",
        name: "Công nghệ thông tin",
        groupId: "cntt",
        riasec: [],
        summary: "",
        description: "",
      } as Major,
    ],
    schools: [],
    stats: {
      programCountByMajor: { "maj-cntt": 10 },
      schoolCountByMajor: { "maj-cntt": 8 },
      programCountByGroup: { cntt: 10 },
      schoolCountByGroup: { cntt: 8 },
      totalPrograms: 10,
      totalSchools: 8,
    },
  }));
  t.mock.method(repositories.catalog, "findSchoolSearchRows", async () => []);
  t.mock.method(repositories.riasecDrafts, "get", async () => null);
  t.mock.method(repositories.riasecDrafts, "put", async (_s: string, doc: RiasecDraftDocument) => doc);
  t.mock.method(repositories.riasecDrafts, "delete", async () => true);
  t.mock.method(repositories.userData, "get", async () => null);
  t.mock.method(repositories.userData, "compareAndSwap", async (_u: string, data: UserData) => data);

  t.mock.method(repositories.assessmentResults, "create", async (rec: AssessmentResultRecord) => {
    storeRecords.set(rec.id, structuredClone(rec));
    return structuredClone(rec);
  });
  t.mock.method(
    repositories.assessmentResults,
    "listByOwner",
    async (owner: { userId?: string | null; subject: string }) => {
      return [...storeRecords.values()]
        .filter((r) => (owner.userId ? r.userId === owner.userId || r.subject === owner.subject : r.userId === null && r.subject === owner.subject))
        .sort((a, b) => Date.parse(b.completedAt) - Date.parse(a.completedAt));
    },
  );
  t.mock.method(
    repositories.assessmentResults,
    "findByIdForOwner",
    async (id: string, owner: { userId?: string | null; subject: string }) => {
      const rec = storeRecords.get(id);
      if (!rec) return null;
      const owns = owner.userId ? rec.userId === owner.userId || rec.subject === owner.subject : rec.userId === null && rec.subject === owner.subject;
      return owns ? structuredClone(rec) : null;
    },
  );
  t.mock.method(
    repositories.assessmentResults,
    "deleteForOwner",
    async (id: string, owner: { userId?: string | null; subject: string }) => {
      const rec = storeRecords.get(id);
      if (!rec) return false;
      const owns = owner.userId ? rec.userId === owner.userId || rec.subject === owner.subject : rec.userId === null && rec.subject === owner.subject;
      if (!owns) return false;
      storeRecords.delete(id);
      return true;
    },
  );
  t.mock.method(
    repositories.assessmentResults,
    "claimGuestResults",
    async (guestSubject: string, userId: string) => {
      let moved = 0;
      for (const rec of storeRecords.values()) {
        if (rec.userId === null && rec.subject === guestSubject) {
          rec.userId = userId;
          rec.subject = `user:${userId}`;
          moved += 1;
        }
      }
      return moved;
    },
  );

  // 1. Nộp bài lần 1 của User A (nghiêng mạnh về I, R, C) — hoạt động hoàn toàn offline không API Key/AI
  const techAnswers = Object.fromEntries(
    RIASEC_QUESTIONS.map((q) => [
      q.id,
      q.type === "I" ? 4 : q.type === "R" ? 3 : q.type === "C" ? 3 : q.type === "E" ? 1 : 0,
    ]),
  );
  const firstRun = await riasecAssessmentService.submitAssessment(techAnswers, {
    userId: "user-A",
    subject: "user:user-A",
  });
  assert.equal(firstRun.ok, true);
  if (!firstRun.ok) return;
  assert.deepEqual(firstRun.result.scores, { R: 30, I: 40, A: 0, S: 0, E: 10, C: 30 });
  assert.equal(firstRun.report.status, "VALID");
  assert.ok(firstRun.report.occupations.length > 0);

  // 2. Làm lại lần 2 (nghiêng S, A) -> tạo bản ghi MỚI, KHÔNG ghi đè bản ghi lần 1
  const socialAnswers = Object.fromEntries(
    RIASEC_QUESTIONS.map((q) => [q.id, q.type === "S" ? 4 : q.type === "A" ? 3 : 1]),
  );
  const secondRun = await riasecAssessmentService.submitAssessment(socialAnswers, {
    userId: "user-A",
    subject: "user:user-A",
  });
  assert.equal(secondRun.ok, true);
  if (!secondRun.ok) return;
  assert.notEqual(secondRun.resultId, firstRun.resultId);

  const historyA = await riasecAssessmentService.listHistory({ userId: "user-A", subject: "user:user-A" });
  assert.equal(historyA.length, 2);

  // 3. Kiểm soát quyền sở hữu: User B KHÔNG được đọc hoặc xóa kết quả của User A
  const crossRead = await riasecAssessmentService.getResultReport(firstRun.resultId, {
    userId: "user-B",
    subject: "user:user-B",
  });
  assert.equal(crossRead, null);

  const crossDelete = await riasecAssessmentService.deleteResult(firstRun.resultId, {
    userId: "user-B",
    subject: "user:user-B",
  });
  assert.equal(crossDelete, false);
  assert.equal(storeRecords.has(firstRun.resultId), true);

  // 4. User A mở lại được kết quả cũ và tự xóa được kết quả của chính mình
  const ownRead = await riasecAssessmentService.getResultReport(firstRun.resultId, {
    userId: "user-A",
    subject: "user:user-A",
  });
  assert.ok(ownRead);
  assert.equal(ownRead.record.id, firstRun.resultId);

  const ownDelete = await riasecAssessmentService.deleteResult(firstRun.resultId, {
    userId: "user-A",
    subject: "user:user-A",
  });
  assert.equal(ownDelete, true);
  assert.equal(storeRecords.has(firstRun.resultId), false);
  assert.equal(storeRecords.has(secondRun.resultId), true);
});
