/**
 * SERVICE LAYER — Smart Hybrid RAG & Admission Counseling Engine cho Trợ lý AI Trovio.
 *
 * Kết hợp các thuật toán cốt lõi của nền tảng TriOVO:
 * 1. Trích xuất tín hiệu tự nhiên từ câu hỏi học sinh: Điểm thi (thang 30), Khu vực ưu tiên (KV1, KV2-NT, KV2, KV3),
 *    Đối tượng ưu tiên (UT1, UT2), Ngân sách học phí (triệu/năm), Tổ hợp môn (A00, A01, D01...), Vùng miền (Bắc/Trung/Nam).
 * 2. Tính điểm ưu tiên giảm dần từ mốc 22.5 điểm theo Điều 7 Quy chế tuyển sinh Bộ GD&ĐT.
 * 3. Phân tầng cơ hội trúng tuyển (An toàn Δ >= +1.0 | Vừa sức -0.5 <= Δ < +1.0 | Thử sức -2.5 <= Δ < -0.5).
 * 4. Xếp hạng đa tiêu chí (MCDA + Lexical BM25-lite) trên chỉ mục RAM O(1) để bơm ngữ cảnh chính xác cho WusRouter AI.
 */

import type { ChatItem, ChatSource } from "../domain/chat";
import type { Major, Program, Region, School } from "../domain/types";
import { hasTuitionData } from "../lib/format";
import { normalizeVi } from "../lib/text";
import { cutoffFor, formatMethodScore } from "./scoring.service";

export type AreaPriorityCode = "KV1" | "KV2-NT" | "KV2" | "KV3";
export type ObjectPriorityCode = "UT1" | "UT2";
export type AdmissionFitTier = "an-toan" | "vua-suc" | "thu-suc" | "kho-do";

export interface StudentQuerySignals {
  rawScore: number | null;
  areaCode: AreaPriorityCode | null;
  objectCode: ObjectPriorityCode | null;
  appliedPriority: number;
  effectiveScore: number | null;
  budgetMaxMillion: number | null;
  combos: string[];
  region: Region | null;
  isComparison: boolean;
  isCounseling: boolean;
  isMultiIntent: boolean;
}

export interface SmartCatalogSnapshot {
  majors: Major[];
  schools: School[];
  programs: Program[];
}

export interface SmartRetrievalResult {
  signals: StudentQuerySignals;
  factsText: string;
  items: ChatItem[];
  sources: ChatSource[];
}

const AREA_BONUS: Record<AreaPriorityCode, number> = {
  KV1: 0.75,
  "KV2-NT": 0.5,
  KV2: 0.25,
  KV3: 0,
};

const OBJECT_BONUS: Record<ObjectPriorityCode, number> = {
  UT1: 2.0,
  UT2: 1.0,
};

const REGION_LABEL: Record<Region, string> = {
  bac: "Miền Bắc",
  trung: "Miền Trung",
  nam: "Miền Nam",
};

const QUERY_STOPWORDS = new Set([
  "em", "toi", "minh", "ban", "cho", "hoi", "nganh", "truong", "dai", "hoc", "nao", "gi", "la",
  "co", "khong", "duoc", "voi", "cua", "tai", "trong", "ngoai", "nhung", "cac", "mot", "the",
  "hien", "nay", "bay", "gio", "nam", "diem", "chuan", "phi", "xet", "tuyen", "muon", "nen",
  "chon", "vua", "suc", "an", "toan", "thu", "khoi", "to", "hop", "khu", "vuc", "trieu",
]);

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

/**
 * Công thức giảm dần điểm ưu tiên Bộ GD&ĐT (từ mốc 22.5 điểm trên thang 30):
 * - Tổng < 22.5: hưởng 100% mức ưu tiên gốc.
 * - Tổng >= 22.5: ((30 - Tổng) / 7.5) * mức ưu tiên gốc.
 */
export function computePriorityBonus2026(
  rawScore: number,
  area: AreaPriorityCode | null,
  object: ObjectPriorityCode | null,
): { baseBonus: number; appliedBonus: number; effectiveScore: number } {
  const baseBonus = (area ? AREA_BONUS[area] : 0) + (object ? OBJECT_BONUS[object] : 0);
  if (baseBonus <= 0 || rawScore >= 30) {
    return { baseBonus, appliedBonus: 0, effectiveScore: Math.min(30, round2(rawScore)) };
  }
  const appliedBonus =
    rawScore < 22.5 ? baseBonus : round2(((30 - rawScore) / 7.5) * baseBonus);
  const effectiveScore = Math.min(30, round2(rawScore + Math.max(0, appliedBonus)));
  return { baseBonus, appliedBonus: Math.max(0, appliedBonus), effectiveScore };
}

export function classifyAdmissionTier(effectiveScore: number, cutoffScore: number): {
  tier: AdmissionFitTier;
  label: string;
  delta: number;
} {
  const delta = round2(effectiveScore - cutoffScore);
  if (delta >= 1.0) return { tier: "an-toan", label: "An toàn", delta };
  if (delta >= -0.5) return { tier: "vua-suc", label: "Vừa sức", delta };
  if (delta >= -2.5) return { tier: "thu-suc", label: "Thử sức", delta };
  return { tier: "kho-do", label: "Chênh lệch lớn", delta };
}

export function extractStudentQuerySignals(rawQuestion: string, normQuestion: string): StudentQuerySignals {
  const lowerRaw = rawQuestion.toLowerCase().normalize("NFC");
  const n = ` ${normQuestion.trim()} `;

  // 1. Trích xuất điểm thi thang 30 (VD: "25.5 điểm", "24,75đ", "được 26 điểm", tránh nhầm "30 triệu" hay "2026")
  let rawScore: number | null = null;
  const scoreRegex = /(?:được\s+|mức\s+|tầm\s+|khoảng\s+|có\s+)?(\d{1,2}(?:[.,]\d{1,2})?)\s*(?:điểm|diem|đ\b)(?!\s*(?:triệu|tr\b|%|ưu\s*tiên|cộng))/iu;
  const scoreMatch = scoreRegex.exec(lowerRaw);
  if (scoreMatch) {
    const val = Number.parseFloat(scoreMatch[1].replace(",", "."));
    if (Number.isFinite(val) && val >= 12 && val <= 30) {
      rawScore = val;
    }
  }

  // 2. Khu vực & Đối tượng ưu tiên
  let areaCode: AreaPriorityCode | null = null;
  if (/\bkv2\s*[-_]?\s*nt\b/i.test(lowerRaw) || n.includes(" kv2 nt ")) areaCode = "KV2-NT";
  else if (/\bkv1\b/i.test(lowerRaw) || n.includes(" khu vuc 1 ")) areaCode = "KV1";
  else if (/\bkv2\b/i.test(lowerRaw) || n.includes(" khu vuc 2 ")) areaCode = "KV2";
  else if (/\bkv3\b/i.test(lowerRaw) || n.includes(" khu vuc 3 ")) areaCode = "KV3";

  let objectCode: ObjectPriorityCode | null = null;
  if (/\but1\b/i.test(lowerRaw) || n.includes(" doi tuong 01 ") || n.includes(" doi tuong 1 ")) objectCode = "UT1";
  else if (/\but2\b/i.test(lowerRaw) || n.includes(" doi tuong 04 ") || n.includes(" doi tuong 2 ")) objectCode = "UT2";

  let appliedPriority = 0;
  let effectiveScore = rawScore;
  if (rawScore !== null && (areaCode || objectCode)) {
    const calc = computePriorityBonus2026(rawScore, areaCode, objectCode);
    appliedPriority = calc.appliedBonus;
    effectiveScore = calc.effectiveScore;
  }

  // 3. Ngân sách học phí tối đa (triệu đồng/năm): VD "dưới 30 triệu", "tầm 25tr/năm", "học phí 20 triệu"
  let budgetMaxMillion: number | null = null;
  const budgetMatch = /(?:dưới|tối\s*đa|tầm|khoảng|không\s*quá|học\s*phí\s*(?:dưới|tầm|khoảng)?)\s*(\d{1,3}(?:[.,]\d+)?)\s*(?:triệu|tr\b|củ\b)/iu.exec(
    lowerRaw,
  );
  if (budgetMatch) {
    const val = Number.parseFloat(budgetMatch[1].replace(",", "."));
    if (Number.isFinite(val) && val >= 5 && val <= 500) {
      budgetMaxMillion = val;
    }
  } else if (n.includes(" hoc phi thap ") || n.includes(" hoc phi re ") || n.includes(" mien hoc phi ")) {
    budgetMaxMillion = 25;
  }

  // 4. Tổ hợp xét tuyển (A00, A01, B00, C00, D01, D07, D14, D15...)
  const combos = Array.from(
    new Set(
      Array.from(rawQuestion.toUpperCase().matchAll(/\b([ABCD]\d{2}|H0\d|V0\d|M0\d|T0\d)\b/g), (m) => m[1]),
    ),
  ).slice(0, 4);

  // 5. Vùng miền địa lý
  let region: Region | null = null;
  if (
    /\b(ha noi|mien bac|phia bac|hai phong|thai nguyen)\b/.test(n)
  ) {
    region = "bac";
  } else if (
    /\b(tp hcm|tphcm|sai gon|ho chi minh|mien nam|phia nam|can tho|binh duong|thu duc)\b/.test(n)
  ) {
    region = "nam";
  } else if (
    /\b(da nang|mien trung|hue|nghe an|quy nhon|nha trang)\b/.test(n)
  ) {
    region = "trung";
  }

  // 6. Ý định so sánh, tư vấn sâu & đa ý định (multi-intent)
  const isComparison = /\b(so sanh|khac nhau|khac gi|nen chon|hay la|chon truong nao|tot hon)\b/.test(n);
  const isCounseling =
    /\b(lo trinh|ky nang|co hoi viec lam|ra truong lam gi|muc luong|luong bao nhieu|co kho khong|co de xin viec|trien vong|xu huong|nen hoc|tu van|phu hop|hop voi|review|danh gia|uu nhuoc diem|thuc tap|trai nganh|lien thong|van bang 2|song nganh|chuyen nganh|chuyen truong|cao dang len dai hoc|bang cach nao|lam sao de|dieu kien)\b/.test(
      n,
    );

  let intentBuckets = 0;
  if (/\b(diem chuan|lay bao nhieu diem)\b/.test(n)) intentBuckets++;
  if (/\b(hoc phi|bao nhieu tien|chi phi)\b/.test(n)) intentBuckets++;
  if (/\b(chi tieu|to hop|phuong thuc)\b/.test(n)) intentBuckets++;
  if (isComparison || isCounseling) intentBuckets++;
  const isMultiIntent = intentBuckets >= 2;

  return {
    rawScore,
    areaCode,
    objectCode,
    appliedPriority,
    effectiveScore,
    budgetMaxMillion,
    combos,
    region,
    isComparison,
    isCounseling,
    isMultiIntent,
  };
}

function lexicalTokens(normText: string): string[] {
  return normText
    .split(/\s+/)
    .filter((w) => w.length >= 3 && !QUERY_STOPWORDS.has(w));
}

/**
 * Truy xuất đa tiêu chí thông minh trên chỉ mục RAM của Trovio:
 * Kết hợp khớp thực thể + từ khóa mờ (BM25-lite) + lọc vùng miền / tổ hợp / học phí + phân tầng Δ điểm chuẩn.
 */
export function runSmartCatalogRetrieval(params: {
  rawQuestion: string;
  normQuestion: string;
  catalog: SmartCatalogSnapshot;
  majorIds: string[];
  schoolIds: string[];
}): SmartRetrievalResult {
  const { rawQuestion, normQuestion, catalog, majorIds, schoolIds } = params;
  const signals = extractStudentQuerySignals(rawQuestion, normQuestion);

  const schoolById = new Map(catalog.schools.map((s) => [s.id, s]));
  const majorById = new Map(catalog.majors.map((m) => [m.id, m]));
  const qTokens = lexicalTokens(normQuestion);

  // Nếu câu hỏi chưa khớp trực tiếp ID ngành nhưng có từ khóa ngữ nghĩa (VD: "lập trình", "thiết kế", "kinh doanh", "y dược")
  const matchedMajorSet = new Set(majorIds);
  if (matchedMajorSet.size === 0 && qTokens.length > 0) {
    const scoredMajors = catalog.majors
      .map((m) => {
        const doc = normalizeVi(`${m.name} ${m.summary}`).toLowerCase();
        const hits = qTokens.filter((t) => doc.includes(t)).length;
        return { id: m.id, hits };
      })
      .filter((x) => x.hits >= 2)
      .sort((a, b) => b.hits - a.hits)
      .slice(0, 3);
    for (const m of scoredMajors) matchedMajorSet.add(m.id);
  }

  const matchedSchoolSet = new Set(schoolIds);

  const hasSearchConstraint =
    matchedMajorSet.size > 0 ||
    matchedSchoolSet.size > 0 ||
    signals.effectiveScore !== null ||
    signals.budgetMaxMillion !== null ||
    signals.combos.length > 0;

  if (!hasSearchConstraint) {
    return { signals, factsText: "", items: [], sources: [] };
  }

  // Lọc và chấm điểm chương trình theo đa tiêu chí (MCDA)
  const scoredPrograms: Array<{
    program: Program;
    school: School;
    major: Major | undefined;
    cutoff: { year: number; score: number } | null;
    tierInfo: ReturnType<typeof classifyAdmissionTier> | null;
    mcdaScore: number;
  }> = [];

  for (const p of catalog.programs) {
    const school = schoolById.get(p.schoolId);
    if (!school) continue;
    const major = majorById.get(p.majorId);

    if (matchedMajorSet.size > 0 && !matchedMajorSet.has(p.majorId)) continue;
    if (matchedSchoolSet.size > 0 && !matchedSchoolSet.has(p.schoolId)) continue;
    if (signals.region && matchedSchoolSet.size === 0 && school.region !== signals.region) continue;
    if (
      signals.combos.length > 0 &&
      p.combos.length > 0 &&
      !signals.combos.some((c) => p.combos.includes(c))
    ) {
      continue;
    }
    if (
      signals.budgetMaxMillion !== null &&
      hasTuitionData(p.tuitionMin, p.tuitionMax) &&
      p.tuitionMin > signals.budgetMaxMillion
    ) {
      continue;
    }

    const cutoff = cutoffFor(p, "thpt");
    let tierInfo: ReturnType<typeof classifyAdmissionTier> | null = null;
    let mcdaScore = 0;

    if (matchedMajorSet.has(p.majorId)) mcdaScore += 35;
    if (matchedSchoolSet.has(p.schoolId)) mcdaScore += 40;
    if (signals.region && school.region === signals.region) mcdaScore += 15;
    if (signals.combos.length > 0 && signals.combos.some((c) => p.combos.includes(c))) mcdaScore += 12;

    if (signals.effectiveScore !== null && cutoff) {
      tierInfo = classifyAdmissionTier(signals.effectiveScore, cutoff.score);
      if (tierInfo.tier === "kho-do" && matchedSchoolSet.size === 0) continue;
      // Ưu tiên cao nhất cho vùng Vừa sức & An toàn gần điểm thí sinh
      const distancePenalty = Math.abs(tierInfo.delta) * 6;
      const tierBoost =
        tierInfo.tier === "vua-suc" ? 36 : tierInfo.tier === "an-toan" ? 28 : 16;
      mcdaScore += Math.max(2, tierBoost - distancePenalty);
    } else if (cutoff) {
      mcdaScore += 8;
    }

    if (signals.budgetMaxMillion !== null && hasTuitionData(p.tuitionMin, p.tuitionMax)) {
      mcdaScore += Math.max(2, 15 - p.tuitionMin * 0.2);
    }

    if (qTokens.length > 0) {
      const pDoc = normalizeVi(`${p.name} ${school.name} ${school.shortName}`).toLowerCase();
      const lexicalHits = qTokens.filter((t) => pDoc.includes(t)).length;
      mcdaScore += lexicalHits * 5;
    }

    scoredPrograms.push({ program: p, school, major, cutoff, tierInfo, mcdaScore });
  }

  scoredPrograms.sort((a, b) => b.mcdaScore - a.mcdaScore);
  const topPrograms = scoredPrograms.slice(0, 8);

  const lines: string[] = [];

  if (signals.rawScore !== null) {
    if (signals.areaCode || signals.objectCode) {
      const tags = [signals.areaCode, signals.objectCode].filter(Boolean).join(" + ");
      lines.push(
        `• [Tính điểm xét tuyển Bộ GD&ĐT]: Điểm gốc ${signals.rawScore.toLocaleString("vi-VN")}đ (${tags}) → Điểm ưu tiên áp dụng +${signals.appliedPriority.toLocaleString("vi-VN")}đ (theo công thức giảm dần từ mốc 22,5đ) → Tổng điểm xét tuyển = **${signals.effectiveScore!.toLocaleString("vi-VN")} điểm**.`,
      );
    } else {
      lines.push(
        `• [Mốc điểm thí sinh cung cấp]: **${signals.rawScore.toLocaleString("vi-VN")} điểm** (chưa tính cộng ưu tiên khu vực/đối tượng nếu có).`,
      );
    }
  }

  const filterTags = [
    signals.region ? `Khu vực: ${REGION_LABEL[signals.region]}` : null,
    signals.combos.length ? `Tổ hợp: ${signals.combos.join(", ")}` : null,
    signals.budgetMaxMillion !== null ? `Trần học phí: ≤ ${signals.budgetMaxMillion} triệu/năm` : null,
  ].filter(Boolean);
  if (filterTags.length > 0) {
    lines.push(`• [Bộ lọc truy vấn thông minh]: ${filterTags.join(" · ")} (khớp ${scoredPrograms.length} chương trình trên Trovio).`);
  }

  for (const row of topPrograms) {
    const { program: p, school, cutoff, tierInfo } = row;
    const cutoffStr = cutoff
      ? `Điểm chuẩn THPT ${cutoff.year}: ${formatMethodScore(cutoff.score)}đ`
      : "Chưa công bố điểm chuẩn THPT";
    const feeStr = hasTuitionData(p.tuitionMin, p.tuitionMax)
      ? p.tuitionMin === p.tuitionMax
        ? `Học phí: ${p.tuitionMin.toLocaleString("vi-VN")} triệu/năm`
        : `Học phí: ${p.tuitionMin.toLocaleString("vi-VN")}–${p.tuitionMax.toLocaleString("vi-VN")} triệu/năm`
      : "Học phí: chưa có dữ liệu";
    const comboStr = p.combos.length ? `Tổ hợp: ${p.combos.slice(0, 4).join(", ")}` : "";
    const tierStr = tierInfo
      ? ` → Phân tầng [${tierInfo.label.toUpperCase()}] (Δ = ${tierInfo.delta >= 0 ? "+" : ""}${tierInfo.delta.toLocaleString("vi-VN")}đ)`
      : "";
    lines.push(
      `• ${p.name} — ${school.name} (${school.city || REGION_LABEL[school.region]}) | ${cutoffStr}${tierStr} | ${feeStr}${comboStr ? ` | ${comboStr}` : ""}`,
    );
  }

  const items: ChatItem[] = topPrograms.slice(0, 6).map(({ program: p, school, cutoff, tierInfo }) => ({
    title: `${p.name} – ${school.shortName}`,
    meta: [
      tierInfo ? `${tierInfo.label} (${tierInfo.delta >= 0 ? "+" : ""}${tierInfo.delta.toLocaleString("vi-VN")}đ)` : null,
      cutoff ? `Điểm chuẩn ${cutoff.year}: ${formatMethodScore(cutoff.score)}` : null,
      hasTuitionData(p.tuitionMin, p.tuitionMax)
        ? `Học phí ${p.tuitionMin === p.tuitionMax ? p.tuitionMin.toLocaleString("vi-VN") : `${p.tuitionMin.toLocaleString("vi-VN")}–${p.tuitionMax.toLocaleString("vi-VN")}`} tr/năm`
        : null,
      school.city || null,
    ]
      .filter(Boolean)
      .join(" · "),
    href: `/chuong-trinh/${p.slug}`,
    programId: p.id,
  }));

  const sources: ChatSource[] = [];
  for (const mid of [...matchedMajorSet].slice(0, 2)) {
    const m = majorById.get(mid);
    if (m) sources.push({ label: `Ngành ${m.name}`, href: `/nganh/${m.slug}` });
  }
  for (const sid of [...matchedSchoolSet].slice(0, 2)) {
    const s = schoolById.get(sid);
    if (s) sources.push({ label: `Trường ${s.shortName}`, href: `/truong/${s.slug}` });
  }
  if (sources.length === 0 && topPrograms.length > 0) {
    sources.push({ label: "Tra cứu chương trình đào tạo trên Trovio", href: "/chuong-trinh" });
  }

  return {
    signals,
    factsText: lines.join("\n"),
    items,
    sources,
  };
}
