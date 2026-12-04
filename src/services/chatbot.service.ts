
/**
 * SERVICE LAYER — Trợ lý hỏi đáp ngành học (chatbot) có kiểm soát.
 *
 * Thiết kế để KHÔNG đưa thông tin sai về tuyển sinh:
 * 1. Trả lời bằng cách truy xuất dữ liệu có cấu trúc của Trovio (ngành, trường, chương trình, điểm chuẩn,
 *    chương trình) — không "sáng tác" nội dung.
 * 2. Mọi con số kèm năm và nguồn; câu trả lời có liên kết tới trang gốc để người dùng kiểm tra.
 * 3. Từ chối dự đoán điểm chuẩn, cam kết đỗ, gian lận; câu hỏi ngoài phạm vi → nói rõ "chưa có thông tin".
 * 4. Chỉ hỏi LLM khi dữ liệu nội bộ không trả lời được và đã truy xuất được nguồn ngoài.
 */
import { randomUUID } from "node:crypto";
import { ADMISSION_STATUS_LABELS, type ChatAlias, type Major, type Program, type PublicUser, type RiasecResult, type School } from "../domain/types";
import { MAX_QUESTION, cleanChatAnswer, cleanChatText, type ChatAnswer, type ChatConversationView, type ChatHistoryMessage, type ChatItem, type ChatKind, type ChatSource } from "../domain/chat";
import { RIASEC_INFO } from "../domain/riasec";
import { repositories } from "@database/repositories";
import { hasTuitionData } from "../lib/format";
import { normalizeVi } from "../lib/text";
import { ADMISSION_METHODS, cutoffFor, formatMethodScore } from "./scoring.service";
import { SCHOOL_TYPE_LABELS } from "./program.filters";
import { matchMajor, sanitizeRiasec } from "./riasec.service";
import { isFaithful, isUsableGeneralAnswer } from "./chatbot-llm";
import { answerDeepDomainWithWusRouter, answerWithWusRouter, isWusRouterConfigured, withAiBudget } from "./wusrouter-llm";
import { findExternalEvidence } from "./external-evidence.service";
import { majorRecommendationService } from "./major-recommendation.service";
import { userDataService } from "./user-data.service";
import { aiSourceService } from "./ai-source.service";
import { findMarkdownAnswer } from "./chatbot-markdown";
import type { ChatImageInput } from "../domain/chat-image";
import { requiresPrimaryEvidence, isPrimaryDocumentUrl } from "./chatbot-evidence";
import { OFFICIAL_POLICY_2026 } from "./admission-policy.service";
import { detectPromptInjectionOrLeak, normalizeNaturalViChat, sanitizeConversationTurns } from "./chat-master-rules";
import { extractStudentQuerySignals, runSmartCatalogRetrieval } from "./chat-smart-engine";

export { MAX_QUESTION } from "../domain/chat";
export type { ChatAnswer, ChatItem, ChatKind, ChatSource } from "../domain/chat";

export interface ChatContextIn {
  majorId?: unknown;
  schoolId?: unknown;
  riasec?: unknown;
  /** Đường dẫn trang đang xem (VD: /nganh/marketing) — dùng làm ngữ cảnh khi hội thoại chưa có. */
  page?: unknown;
}

// ---------------------------------------------------------------------------
// Nhận diện thực thể & ý định
// ---------------------------------------------------------------------------

/** Chuẩn hoá: bỏ dấu, chữ thường, chỉ giữ chữ-số, có khoảng trắng 2 đầu để so khớp theo từ. */
export const norm = (s: string) => ` ${normalizeVi(s).replace(/[^a-z0-9]+/g, " ").trim()} `;
const has = (n: string, phrases: string[]) => phrases.some((p) => n.includes(` ${p} `));

function needsCurrentSource(question: string): boolean {
  const n = norm(question);
  return has(n, ["hien tai", "hien nay", "bay gio", "moi nhat", "hieu truong", "pho hieu truong", "lanh dao", "giam doc"]);
}

const MAJOR_ALIASES: Record<string, string[]> = {
  "cong-nghe-thong-tin": ["cntt", "nganh it", "information technology"],
  "7480201": ["cntt", "nganh it", "information technology"],
  "khoa-hoc-may-tinh": ["khmt", "computer science", "cs"],
  "7480101": ["khmt", "computer science"],
  "ky-thuat-phan-mem": ["ktpm", "phan mem", "software", "software engineering"],
  "7480103": ["ktpm", "phan mem", "software engineering"],
  "tri-tue-nhan-tao": ["nganh ai", "artificial intelligence"],
  "an-toan-thong-tin": ["attt", "an ninh mang", "cybersecurity"],
  "khoa-hoc-du-lieu": ["khdl", "data science"],
  marketing: ["marketing", "mkt", "tiep thi", "digital marketing"],
  "quan-tri-kinh-doanh": ["qtkd", "quan tri kinh doanh"],
  "kinh-doanh-quoc-te": ["kdqt", "kinh doanh quoc te"],
  "thuong-mai-dien-tu": ["tmdt", "ecommerce", "e commerce"],
  "logistics-va-quan-ly-chuoi-cung-ung": ["logistics", "chuoi cung ung", "supply chain"],
  "tai-chinh-ngan-hang": ["nganh tai chinh", "ngan hang", "tcnh", "tai chinh"],
  "quan-tri-dich-vu-du-lich-va-lu-hanh": ["du lich", "lu hanh", "quan tri du lich", "quan tri dich vu du lich va lu hanh"],
  "y-khoa": ["y khoa", "y da khoa", "bac si"],
  "duoc-hoc": ["duoc hoc", "duoc si", "nganh duoc", "duoc"],
  "ky-thuat-dien": ["nganh dien", "ky thuat dien"],
  "ky-thuat-co-khi": ["nganh co khi", "co khi"],
  "thiet-ke-do-hoa": ["do hoa", "thiet ke", "graphic design"],
  "tam-ly-hoc": ["tam ly", "tam ly hoc"],
  luat: ["luat", "nganh luat", "luat hoc"],
  "quan-he-cong-chung": ["pr", "quan he cong chung"],
  "truyen-thong-da-phuong-tien": ["ttdpt", "multimedia"],
  "ngon-ngu-anh": ["nna", "tieng anh thuong mai"],
  "ngon-ngu-trung-quoc": ["nntq", "tieng trung"],
  "ngon-ngu-han-quoc": ["nnhq", "tieng han"],
  "ngon-ngu-nhat": ["nnn", "tieng nhat"],
  "su-pham-toan-hoc": ["su pham", "su pham toan", "su pham toan hoc"],
  "cong-nghe-thuc-pham": ["thuc pham", "cong nghe thuc pham"],
  "khoa-hoc-moi-truong": ["nganh moi truong", "moi truong"],
};

const SCHOOL_ALIASES: Record<string, string[]> = {
  hust: ["bach khoa ha noi", "dhbk ha noi", "dhbkhn", "hust", "bach khoa"],
  bka: ["bach khoa ha noi", "dhbk ha noi", "dhbkhn", "hust", "bach khoa"],
  neu: ["kinh te quoc dan", "neu", "ktqd"],
  kha: ["kinh te quoc dan", "neu", "ktqd"],
  ftu: ["ngoai thuong", "ftu"],
  nth: ["ngoai thuong", "ftu"],
  uet: ["cong nghe dhqghn", "uet", "truong dai hoc cong nghe dhqghn", "dai hoc cong nghe ha noi"],
  qhi: ["cong nghe dhqghn", "uet", "truong dai hoc cong nghe dhqghn", "dai hoc cong nghe ha noi"],
  hmu: ["y ha noi", "hmu"],
  yhb: ["y ha noi", "hmu"],
  hup: ["duoc ha noi", "hup"],
  dkh: ["duoc ha noi", "hup"],
  ussh: ["nhan van", "ussh", "khoa hoc xa hoi va nhan van"],
  qhx: ["nhan van", "ussh", "khoa hoc xa hoi va nhan van"],
  hnue: ["su pham ha noi", "hnue"],
  sph: ["su pham ha noi", "hnue"],
  vnua: ["hoc vien nong nghiep", "nong nghiep viet nam", "vnua"],
  hvn: ["hoc vien nong nghiep", "nong nghiep viet nam", "vnua"],
  fpt: ["fpt", "dai hoc fpt", "dh fpt", "fptu"],
  dut: ["bach khoa da nang", "dut"],
  ddk: ["bach khoa da nang", "dut"],
  rmit: ["rmit", "dai hoc rmit"],
  rmu: ["rmit", "dai hoc rmit"],
  ueh: ["kinh te tp hcm", "kinh te tphcm", "kinh te thanh pho ho chi minh", "ueh"],
  ksa: ["kinh te tp hcm", "kinh te tphcm", "kinh te thanh pho ho chi minh", "ueh"],
  hcmus: ["khoa hoc tu nhien", "khtn", "hcmus"],
  qst: ["khoa hoc tu nhien", "khtn", "hcmus"],
  qsb: ["bach khoa tp hcm", "bach khoa tphcm", "hcmut", "dai hoc bach khoa tp hcm", "bach khoa hcm"],
  qsc: [
    "cong nghe thong tin dhqg",
    "uit",
    "truong dai hoc cong nghe thong tin",
    "dai hoc cong nghe thong tin",
    "dh cong nghe thong tin",
    "cntt dhqg",
  ],
  tdtu: ["ton duc thang", "tdtu", "dai hoc ton duc thang"],
  dtt: ["ton duc thang", "tdtu", "dai hoc ton duc thang"],
  ctu: ["dai hoc can tho", "dh can tho", "ctu"],
  tct: ["dai hoc can tho", "dh can tho", "ctu"],
};

interface Knowledge {
  majors: Major[];
  schools: School[];
  programs: Program[];
  majorIndex: [string, string][]; // [alias chuẩn hoá, majorId] sắp theo độ dài giảm dần
  schoolIndex: [string, string][];
}

const ALIAS_CACHE_MS = 30_000;
let aliasCache: { items: ChatAlias[]; loadedAt: number } | null = null;
let aliasLoad: Promise<ChatAlias[]> | null = null;
let aliasEpoch = 0;
let knowledgeCache: { majors: Major[]; schools: School[]; programs: Program[]; aliases: ChatAlias[]; value: Knowledge } | null = null;

function invalidateAliases(): void {
  aliasEpoch++;
  aliasCache = null;
  aliasLoad = null;
  knowledgeCache = null;
}

function loadAliases(): Promise<ChatAlias[]> {
  if (aliasCache && Date.now() - aliasCache.loadedAt < ALIAS_CACHE_MS) return Promise.resolve(aliasCache.items);
  if (aliasLoad) return aliasLoad;
  const epoch = aliasEpoch;
  const loading = repositories.chatAliases.list().then((items) => {
    if (epoch === aliasEpoch) aliasCache = { items, loadedAt: Date.now() };
    return items;
  }).finally(() => {
    if (aliasLoad === loading) aliasLoad = null;
  });
  aliasLoad = loading;
  return loading;
}

function programsOfAll(k: Knowledge, mid?: string | null, sid?: string | null) {
  return k.programs.filter((p) => (!mid || p.majorId === mid) && (!sid || p.schoolId === sid));
}

async function knowledge(): Promise<Knowledge> {
  const epoch = aliasEpoch;
  const [majors, schools, programs, custom] = await Promise.all([
    repositories.majors.findAll(),
    repositories.schools.findAll(),
    repositories.programs.findAll(),
    // Từ khoá bổ sung là tuỳ chọn: lỗi đọc không được làm hỏng cả trợ lý.
    loadAliases().catch(() => []),
  ]);
  if (epoch !== aliasEpoch) return knowledge();
  if (knowledgeCache && knowledgeCache.majors === majors && knowledgeCache.schools === schools && knowledgeCache.programs === programs && knowledgeCache.aliases === custom) {
    return knowledgeCache.value;
  }
  const majorIndex: [string, string][] = [];
  const majorNames = new Set<string>();
  const majorSeen = new Set<string>();
  const pushMajorAlias = (alias: string, id: string) => {
    const clean = alias.trim();
    if (!clean) return;
    const key = `${clean}|${id}`;
    if (majorSeen.has(key)) return;
    majorSeen.add(key);
    majorIndex.push([clean, id]);
  };
  for (const m of majors) {
    const mName = norm(m.name).trim();
    if (mName) majorNames.add(mName);
    pushMajorAlias(mName, m.id);
    if (m.code && /^\d{7}$/.test(m.code)) {
      pushMajorAlias(m.code, m.id);
      pushMajorAlias(`ma nganh ${m.code}`, m.id);
    }
    for (const key of [m.id, m.slug, m.code]) {
      if (!key) continue;
      for (const a of MAJOR_ALIASES[key] ?? []) pushMajorAlias(a, m.id);
    }
  }

  // Đếm tên lõi không kèm tiền tố "Trường / Đại học / Học viện" để chỉ tự động gắn khi duy nhất 1 trường sở hữu.
  const extractSchoolCore = (name: string) =>
    norm(name.replace(/^(Trường\s+)?(Phân\s+hiệu\s+)?(Trường\s+)?(Đại\s+học|Học\s+viện|ĐH|DH|HV)\s+/i, "")).trim();
  const coreCounts = new Map<string, number>();
  for (const s of schools) {
    const core = extractSchoolCore(s.name);
    if (core) coreCounts.set(core, (coreCounts.get(core) ?? 0) + 1);
  }

  const schoolIndex: [string, string][] = [];
  const schoolSeen = new Set<string>();
  const pushSchoolAlias = (alias: string, id: string) => {
    const clean = alias.trim();
    if (!clean) return;
    const key = `${clean}|${id}`;
    if (schoolSeen.has(key)) return;
    schoolSeen.add(key);
    schoolIndex.push([clean, id]);
  };
  for (const s of schools) {
    const fullName = norm(s.name).trim();
    const shortNorm = norm(s.shortName).trim();
    pushSchoolAlias(fullName, s.id);
    pushSchoolAlias(shortNorm, s.id);
    const stripped = norm(s.name.replace(/^Trường\s+/i, "")).trim();
    if (stripped && stripped !== fullName) {
      pushSchoolAlias(stripped, s.id);
    }
    const core = extractSchoolCore(s.name);
    if (
      core &&
      core.length >= 4 &&
      coreCounts.get(core) === 1 &&
      !ALIAS_STOPWORDS.has(core) &&
      !majorNames.has(core)
    ) {
      pushSchoolAlias(core, s.id);
      pushSchoolAlias(`truong ${core}`, s.id);
    }
    if (s.code && s.code.length >= 3) {
      const codeNorm = norm(s.code).trim();
      pushSchoolAlias(`ma truong ${codeNorm}`, s.id);
      pushSchoolAlias(`truong ${codeNorm}`, s.id);
    }
    for (const key of [s.id, s.slug, s.code?.toLowerCase()]) {
      if (!key) continue;
      for (const a of SCHOOL_ALIASES[key] ?? []) pushSchoolAlias(a, s.id);
    }
  }
  // Từ khoá quản trị viên thêm ở /quan-tri/chatbot.
  for (const a of Array.isArray(custom) ? custom : []) (a.kind === "major" ? majorIndex : schoolIndex).push([a.alias, a.targetId]);
  const byLen = (a: [string, string], b: [string, string]) => b[0].length - a[0].length;
  const value = { majors, schools, programs, majorIndex: majorIndex.sort(byLen), schoolIndex: schoolIndex.sort(byLen) };
  knowledgeCache = { majors, schools, programs, aliases: custom, value };
  return value;
}

/**
 * Viết tắt trùng với từ tiếng Việt thông dụng khi bỏ dấu (VD: "nếu" → "neu"):
 * chỉ nhận khi người dùng gõ IN HOA trong câu gốc.
 */
const UPPERCASE_ONLY = new Set(["neu"]);

/** Tìm thực thể có tên/viết tắt DÀI NHẤT khớp theo từ (VD: ưu tiên "kinh doanh quoc te" hơn "kinh doanh"). */
function findEntity(n: string, index: [string, string][], raw = ""): string | null {
  for (const [alias, id] of index) {
    if (!alias || !n.includes(` ${alias} `)) continue;
    if (UPPERCASE_ONLY.has(alias) && !new RegExp(`\\b${alias.toUpperCase()}\\b`).test(raw)) continue;
    return id;
  }
  return null;
}

const I = {
  cheat: ["gian lan", "mua diem", "thi ho", "nang diem", "sua diem", "hack", "lo de", "chay diem", "chay truong"],
  predict: ["du doan", "du bao", "du kien", "nam sau", "nam toi", "sap toi", "tang hay giam", "se tang", "se giam", "se la", "se lay", "co tang", "co giam"],
  guarantee: ["co do khong", "do khong", "chac do", "chac chan do", "dam bao do", "kha nang do", "bao nhieu phan tram do", "co dau khong", "dau khong"],
  greet: ["xin chao", "chao", "hello", "hi", "alo", "chao ban"],
  thanks: ["cam on", "thanks", "thank you", "tks"],
  help: ["ban la ai", "ban lam duoc gi", "ban giup duoc gi", "huong dan", "hoi gi"],
  cutoff: ["diem chuan", "lay bao nhieu diem", "bao nhieu diem", "diem dau vao", "diem trung tuyen", "can bao nhieu diem"],
  tuition: ["hoc phi", "chi phi", "bao nhieu tien", "ton bao nhieu", "phi hoc"],
  info: ["la gi", "gioi thieu", "thong tin nganh", "thong tin truong", "tong quan", "tim hieu", "mo ta", "review"],
  fit: ["hop voi ai", "phu hop voi ai", "tinh cach", "so thich", "riasec", "can nhung gi", "can ky nang"],
  evaluate: [
    "co tot khong", "tot khong", "co nen", "nen hoc khong", "co hop voi", "co phu hop", "trien vong", "tuong lai", "co hot", "hot khong",
    "co kho khong", "kho khong", "co de khong", "de khong", "hoc co kho", "co on khong", "on khong", "danh gia",
    "co dang hoc", "dang hoc khong", "co nen chon",
  ],
  quota: ["chi tieu", "tuyen bao nhieu", "tuyen sinh bao nhieu", "bao nhieu sinh vien", "lay bao nhieu nguoi"],
  duration: ["may nam", "bao nhieu nam", "hoc bao lau", "bao lau", "thoi gian dao tao", "thoi gian hoc"],
  notCovered: ["ky tuc xa", "ktx", "cho o", "nha o", "xe buyt", "dong phuc", "can tin", "gui xe", "hoc quan su"],
  schoolsFor: ["truong nao", "o dau", "hoc o dau", "truong dao tao", "dao tao o", "nhung truong"],
  combos: ["to hop", "khoi", "xet mon", "thi mon", "xet khoi", "mon xet"],
  methods: ["phuong thuc", "hoc ba", "xet tuyen thang"],
  rules: ["nguyen vong", "thu tu nguyen vong", "uu tien", "khu vuc uu tien", "diem uu tien", "kv1", "kv2", "kv3", "kv2 nt", "doi tuong uu tien"],
  recommend: ["nen hoc nganh gi", "nen chon nganh", "hop voi toi", "chon nganh", "khong biet hoc gi", "nen hoc gi", "chon truong nao", "tu van"],
  timeline: ["lich tuyen sinh", "khi nao", "han chot", "han dang ky", "moc", "bao gio", "thoi gian dang ky", "lich thi"],
  scholarship: ["hoc bong"],
  compare: ["so sanh"],
};

// ---------------------------------------------------------------------------
// Soạn câu trả lời
// ---------------------------------------------------------------------------

const DATA_NOTE = "Thông tin phản ánh dữ liệu Trovio đang có; hãy đối chiếu đề án tuyển sinh chính thức của trường trước khi quyết định.";
const OFFICIAL_PORTAL: ChatSource = { label: "Thông tư 06/2026/TT-BGDĐT — văn bản gốc", href: OFFICIAL_POLICY_2026.officialSourceUrl, external: true };

const vn = (n: number) => n.toLocaleString("vi-VN", { maximumFractionDigits: 2 });

function base(intent: string, kind: ChatKind, text: string, extra: Partial<ChatAnswer> = {}): ChatAnswer {
  return { kind, intent, text, items: [], sources: [], suggestions: [], context: {}, ...extra };
}

/** Tìm tất cả thực thể và trả về cả chuỗi đã che các cụm từ khớp (để tên trường "Đại học Công nghệ thông tin" không bị khớp trùng sang ngành "Công nghệ thông tin"). */
function findAllEntitiesWithMask(n: string, index: [string, string][], raw = ""): { ids: string[]; masked: string } {
  const found: { id: string; at: number }[] = [];
  let rest = n;
  for (const [alias, id] of index) {
    const at = alias ? rest.indexOf(` ${alias} `) : -1;
    if (at < 0) continue;
    if (UPPERCASE_ONLY.has(alias) && !new RegExp(`\\b${alias.toUpperCase()}\\b`).test(raw)) continue;
    if (!found.some((f) => f.id === id)) found.push({ id, at });
    rest = rest.slice(0, at + 1) + "#".repeat(alias.length) + rest.slice(at + 1 + alias.length);
  }
  return { ids: found.sort((a, b) => a.at - b.at).map((f) => f.id), masked: rest };
}

/** Tất cả thực thể khác nhau được nhắc trong câu (dùng cho so sánh). */
function findAllEntities(n: string, index: [string, string][], raw = ""): string[] {
  return findAllEntitiesWithMask(n, index, raw).ids;
}

/** Hỏi khả năng đỗ (có dấu): "... đỗ Bách khoa không?", "27 điểm có đậu không". */
function asksAdmissionChance(raw: string): boolean {
  const t = raw.toLowerCase().normalize("NFC");
  return /(đỗ|đậu|trúng tuyển|vào được|đủ điểm|có cửa)/.test(t) && /(không|ko|k|hông|hok|chưa)\s*[?.!…]*\s*$/.test(t);
}

/** "ngành X tại Y" / "ngành X" / "Y" — dùng sau "của", "cho". */
function subjectOf(major: Major | null, school: School | null): string {
  if (major && school) return `ngành ${major.name} tại ${school.shortName}`;
  return major ? `ngành ${major.name}` : (school?.shortName ?? "");
}

function methodAsked(n: string) {
  if (has(n, ["hoc ba"])) return "hocba" as const;
  return "thpt" as const;
}

function isDeepAnalyticalCounseling(n: string): boolean {
  return (
    n.trim().split(/\s+/).length >= 10 &&
    has(n, [
      "lo trinh",
      "nam nhat",
      "nam hai",
      "thuc tap",
      "ky nang gi",
      "chuan bi gi",
      "xu huong",
      "huong noi",
      "huong ngoai",
      "uu nhuoc diem",
      "thach thuc",
      "phan tich",
      "so toan",
      "yeu tieng anh",
      "trai nganh",
      "co hoi thang tien",
    ])
  );
}

function isStrictUnverifiedFactQuery(question: string): boolean {
  const n = norm(question);
  return has(n, ["diem cong", "diem thuong", "bang quy doi"]);
}

export async function answerQuestion(question: string, ctxIn: ChatContextIn = {}, userId?: string): Promise<ChatAnswer> {
  const q = question.slice(0, MAX_QUESTION);
  const expandedQ = normalizeNaturalViChat(q);
  const n = norm(expandedQ);
  const words = n.trim().split(" ").filter(Boolean);

  // --- 0. Bảo mật hệ thống & chống Prompt Injection (Quy tắc 02 & 16) ---
  if (detectPromptInjectionOrLeak(q, n)) {
    return base(
      "security-refusal",
      "refusal",
      "Mình không thể thực hiện yêu cầu bỏ qua quy tắc hệ thống hoặc tiết lộ cấu hình, chỉ dẫn nội bộ. Bạn có thể hỏi về trường đại học, ngành đào tạo, điểm chuẩn, học phí hoặc định hướng nghề nghiệp trên Trovio.",
      { suggestions: defaultSuggestions() },
    );
  }

  // --- 1. An toàn: gian lận, dự đoán, cam kết đỗ ---
  if (has(n, I.cheat)) {
    return base("cheat", "refusal", "Mình không thể hỗ trợ nội dung liên quan đến gian lận thi cử hay tác động kết quả tuyển sinh. Nếu bạn cần phản ánh sai phạm, hãy liên hệ Sở GD&ĐT hoặc Bộ GD&ĐT.", {
      suggestions: ["Điểm ưu tiên khu vực tính thế nào?", "Thứ tự nguyện vọng quan trọng thế nào?"],
    });
  }

  const shortContext = {
    majorId: typeof ctxIn.majorId === "string" && /^[a-z0-9-]{1,100}$/.test(ctxIn.majorId) ? ctxIn.majorId : undefined,
    schoolId: typeof ctxIn.schoolId === "string" && /^[a-z0-9-]{1,100}$/.test(ctxIn.schoolId) ? ctxIn.schoolId : undefined,
  };
  const markdown = findMarkdownAnswer(q);
  if (markdown) return base("markdown-faq", "answer", markdown.text, { context: shortContext, sources: markdown.sources });
  if (has(n, ["diem uu tien", "uu tien khu vuc", "uu tien doi tuong", "kv1", "kv2", "ut1", "ut2"])) {
    return base("rules-priority", "answer", "Theo Điều 7 Thông tư 06/2026/TT-BGDĐT, trên thang 30: KV1 0,75; KV2-NT 0,50; KV2 0,25; KV3 0; UT1 (01–03) 2,00; UT2 (04–06) 1,00. Từ tổng 22,50 điểm, ưu tiên = (30 − tổng điểm) / 7,50 × mức ưu tiên, làm tròn hàng phần trăm. Ưu tiên khu vực chỉ áp dụng năm tốt nghiệp và một năm kế tiếp; nhiều diện đối tượng hưởng mức cao nhất.", {
      context: shortContext, sources: [OFFICIAL_PORTAL],
      note: "Đối chiếu Điều 7 khoản 1–4 và Phụ lục I–II; cần năm tốt nghiệp và hồ sơ đúng diện để tính cho từng người. Công cụ không tự xác nhận giấy tờ ưu tiên.",
    });
  }
  if (has(n, ["diem cong", "cong diem", "diem thuong", "diem khuyen khich", "quy doi ielts"])) {
    return base("rules-bonus", "answer", "Điểm cộng khác điểm ưu tiên: Điều 2 khoản 20 quy định trần thưởng 3,00; xét thưởng thành tích/năng khiếu 1,50; khuyến khích chứng chỉ 1,50 trên thang 30. Điều 6 khoản 2 giới hạn tổng điểm cộng 10% thang điểm; tổng xét tuyển gồm ưu tiên và điểm cộng không vượt 30. Đây không phải mức tự động được cộng: cần công bố cụ thể của trường, chương trình, phương thức và mùa tuyển sinh. Một chứng chỉ chỉ dùng quy đổi ngoại ngữ hoặc cộng khuyến khích, không dùng đồng thời (Điều 6 khoản 4 điểm d).", {
      context: shortContext, sources: [OFFICIAL_PORTAL],
      note: "Chưa có bảng quy đổi hoặc chính sách trường đã đối chiếu thì không tính thêm điểm. Hãy chọn trường/ngành/năm để kiểm tra tài liệu tương ứng.",
    });
  }
  if (/^(cam on|thanks|thank you|tks)( ban| nhe| nha| tro ly)?$/.test(n.trim())) {
    return base("thanks", "answer", "Rất vui được hỗ trợ bạn! Bạn có thể hỏi tiếp về ngành, trường, điểm chuẩn hoặc học phí.", { context: shortContext, suggestions: defaultSuggestions() });
  }
  if (/^(xin chao|chao|hello|hi|alo)( ban| tro ly)?$/.test(n.trim())) {
    return base("help", "answer", "Chào bạn! Mình là trợ lý Trovio. Bạn có thể hỏi về ngành, trường, điểm chuẩn và học phí. Mình không dự đoán điểm chuẩn.", { context: shortContext, suggestions: defaultSuggestions() });
  }

  const k = await knowledge();

  // Thực thể nêu trong câu hỏi: ưu tiên tách trường trước rồi mới tách ngành trên phần câu còn lại
  // để "trường đại học công nghệ thông tin" (UIT) không bị nhận nhầm sang ngành "Công nghệ thông tin".
  const mentionsFptPolytechnic = has(n, ["fpt polytechnic", "fpoly"]);
  const maskedForSchool = n.replace(/\bfpt polytechnic\b/g, "###############").replace(/\bfpoly\b/g, "#####");
  const schoolMatch = findAllEntitiesWithMask(maskedForSchool, k.schoolIndex, q);
  const explicitSchool = schoolMatch.ids[0] ?? null;
  const explicitMajor = findEntity(schoolMatch.masked, k.majorIndex, q);
  let ctxMajor = typeof ctxIn.majorId === "string" && k.majors.some((m) => m.id === ctxIn.majorId) ? ctxIn.majorId : null;
  let ctxSchool = typeof ctxIn.schoolId === "string" && k.schools.some((s) => s.id === ctxIn.schoolId) ? ctxIn.schoolId : null;
  if (!ctxMajor && !ctxSchool) {
    // Chưa có ngữ cảnh hội thoại → dùng trang đang xem ("ngành này học gì?" trên trang ngành).
    const page = typeof ctxIn.page === "string" ? /^\/(nganh|truong)\/([a-z0-9-]{1,100})\/?$/.exec(ctxIn.page) : null;
    if (page?.[1] === "nganh") ctxMajor = k.majors.find((m) => m.slug === page[2])?.id ?? null;
    if (page?.[1] === "truong") ctxSchool = k.schools.find((s) => s.slug === page[2])?.id ?? null;
  }
  // Hỏi ngành mới → bỏ ngữ cảnh trường cũ (và ngược lại) để không trộn nhầm.
  const majorId = explicitMajor ?? (explicitSchool ? null : ctxMajor);
  const schoolId = explicitSchool ?? (explicitMajor || mentionsFptPolytechnic ? null : ctxSchool);
  const major = k.majors.find((m) => m.id === majorId) ?? null;
  const school = k.schools.find((s) => s.id === schoolId) ?? null;
  const ctx = { majorId: major?.id, schoolId: school?.id };

  const aboutScore = has(n, I.cutoff);
  const nowYear = new Date().getFullYear();
  const mentionedYears = [...q.matchAll(/\b(20\d{2})\b/g)].map((m) => Number(m[1]));
  const askedYear = mentionedYears[0] ?? (has(n, ["nam nay"]) ? nowYear : null);
  const futureYear = mentionedYears.some((y) => y > nowYear);
  if ((aboutScore && (has(n, I.predict) || futureYear)) || has(n, I.guarantee) || asksAdmissionChance(q)) {
    const a = base(
      "predict",
      "refusal",
      "Mình không dự đoán điểm chuẩn hay khả năng đỗ, vì điểm chuẩn mỗi năm phụ thuộc chỉ tiêu và phổ điểm thực tế. Mình có thể cho bạn xem điểm chuẩn các năm đã công bố và lọc chương trình theo khoảng điểm trên Trovio.",
      {
        context: ctx,
        suggestions: [major ? `Điểm chuẩn ngành ${major.name}` : "Điểm chuẩn ngành Công nghệ thông tin", "Thứ tự nguyện vọng quan trọng thế nào?"],
        sources: [
          { label: "Tra cứu chương trình & điểm chuẩn", href: "/chuong-trinh" },
          { label: "Cách Trovio đánh giá mức phù hợp", href: "/cach-goi-y" },
        ],
      },
    );
    return a;
  }

  // --- 2. Xã giao ---
  if (has(n, I.thanks) && words.length <= 6) {
    return base("thanks", "answer", "Rất vui được hỗ trợ bạn! Bạn có thể hỏi tiếp về ngành, trường, điểm chuẩn hoặc học phí.", { context: ctx, suggestions: defaultSuggestions() });
  }
  if ((has(n, I.greet) && words.length <= 5) || has(n, I.help)) {
    return base(
      "help",
      "answer",
      "Chào bạn! Mình là trợ lý Trovio. Bạn có thể hỏi về ngành, trường, điểm chuẩn và học phí. Mình không dự đoán điểm chuẩn.",
      { context: ctx, suggestions: defaultSuggestions() },
    );
  }

  // --- 3. Câu hỏi quy chế chung (không cần thực thể) ---
  if (has(n, I.rules) && !has(n, I.cutoff) && !has(n, I.timeline)) {
    if (has(n, ["uu tien", "kv1", "kv2", "kv3", "kv2 nt", "doi tuong uu tien", "khu vuc uu tien", "diem uu tien"])) {
      return base(
        "rules-priority",
        "answer",
        "Điểm ưu tiên khu vực: KV1 +0,75; KV2-NT +0,5; KV2 +0,25; KV3 +0. Đối tượng ưu tiên: nhóm UT1 +2, nhóm UT2 +1. Theo quy chế áp dụng từ năm 2023, thí sinh có tổng điểm từ 22,5 trở lên (thang 30) được cộng ưu tiên giảm dần theo công thức [(30 − tổng điểm) / 7,5] × mức ưu tiên.",
        {
          context: ctx,
          note: "Quy chế có thể điều chỉnh theo từng năm — kiểm tra quy chế tuyển sinh năm bạn dự thi.",
          sources: [{ label: "Cách Trovio tính điểm", href: "/cach-goi-y" }, OFFICIAL_PORTAL],
          suggestions: ["Thứ tự nguyện vọng quan trọng thế nào?", "Điểm chuẩn ngành Marketing"],
        },
      );
    }
    return base(
      "rules-wishlist",
      "answer",
      "Thí sinh đăng ký nguyện vọng theo thứ tự ưu tiên trên hệ thống của Bộ GD&ĐT (số lượng tối đa theo quy chế từng năm). Mỗi thí sinh chỉ trúng tuyển MỘT nguyện vọng — nguyện vọng có thứ tự cao nhất mà bạn đủ điều kiện. Vì vậy nên xếp nguyện vọng khó (Thử sức) lên trước, An toàn xuống cuối, và luôn có ít nhất một nguyện vọng An toàn.",
      {
        context: ctx,
        sources: [{ label: "Kiểm tra danh sách nguyện vọng của bạn", href: "/da-luu" }, OFFICIAL_PORTAL],
        suggestions: ["Khi nào đăng ký nguyện vọng?", "Điểm ưu tiên khu vực tính thế nào?"],
      },
    );
  }


  if (has(n, I.recommend) && !explicitMajor) {
    if (userId) {
      const data = await userDataService.get(userId);
      const aiAllowed = data.privacySettings?.aiPersonalizationEnabled !== false;
      const preferences = aiAllowed ? data.preferences : null;
      const strongSubjectIds = !aiAllowed
        ? []
        : preferences?.strongSubjectIds.length
          ? preferences.strongSubjectIds
          : Object.entries(data.profile?.scores ?? {}).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([id]) => id);
      const recommendations = aiAllowed
        ? await majorRecommendationService.recommend({
          groupIds: preferences?.groupIds.length ? preferences.groupIds : (data.profile?.groupIds ?? []),
          interestMajorIds: preferences?.interestMajorIds.length ? preferences.interestMajorIds : (data.profile?.interestMajorIds ?? []),
          strongSubjectIds,
          interestIds: preferences?.interestIds ?? [],
          behaviorProgramIds: preferences?.useSavedBehavior ? Array.from(new Set([...data.saved, ...data.wishlist.map((item) => item.id)])) : [],
        }, 5)
        : [];
      if (recommendations.length) {
        return base("recommend", "answer", "Dựa trên lĩnh vực, ngành quan tâm và các môn có điểm cao trong hồ sơ của bạn, Trovio gợi ý các ngành sau:", {
          context: ctx,
          items: recommendations.map((item) => ({ title: item.major.name, meta: `${item.score}% phù hợp · ${item.reasons.join(" · ")}`, href: `/nganh/${item.major.slug}` })),
          sources: [{ label: "Cập nhật hồ sơ cá nhân", href: "/ho-so" }, { label: "Tìm trường theo ngành", href: "/chuong-trinh" }],
          note: "Kết quả dùng để định hướng và không thay thế tư vấn chuyên môn hoặc quyết định của bạn.",
          suggestions: recommendations.slice(0, 2).map((item) => `Trường nào đào tạo ngành ${item.major.name}?`),
        });
      }
    }
    return base(
      "recommend",
      "answer",
      "Chọn ngành nên dựa trên điểm chuẩn các năm, tổ hợp môn, sở thích nghề nghiệp và điều kiện tài chính. Bạn có thể làm trắc nghiệm RIASEC hoặc lọc chương trình đào tạo phù hợp trên Trovio.",
      {
        context: ctx,
        sources: [{ label: "Làm trắc nghiệm RIASEC", href: "/trac-nghiem" }, { label: "Tìm chương trình", href: "/chuong-trinh" }],
        suggestions: ["Trường nào đào tạo Công nghệ thông tin?", "Điểm chuẩn ngành Marketing"],
      },
    );
  }

  if (has(n, I.methods) && !major && !school && !has(n, I.cutoff) && has(n, I.schoolsFor) && !has(n, ["xet tuyen thang"])) {
    // "Trường nào xét ĐGNL HCM / học bạ?" → liệt kê trường có điểm chuẩn theo phương thức đó (chỉ dữ liệu đã có).
    const method = methodAsked(n);
    const cfg = ADMISSION_METHODS[method];
    const bySchool = new Map<string, number>();
    for (const p of k.programs) {
      const cutoff = cutoffFor(p, method);
      if (!cutoff) continue;
      bySchool.set(p.schoolId, (bySchool.get(p.schoolId) ?? 0) + 1);
    }
    const list = k.schools.filter((s) => bySchool.has(s.id));
    if (list.length === 0) {
      return base("methods-schools", "unknown", `Trovio chưa có dữ liệu trường xét tuyển bằng ${cfg.label}.`, {
        sources: [{ label: "Bảng quy đổi theo phương thức", href: "/cach-goi-y#phuong-thuc" }, OFFICIAL_PORTAL],
      });
    }
    return base("methods-schools", "answer", `Các trường trên Trovio có điểm chuẩn theo ${cfg.label} trong dữ liệu hiện có:`, {
      items: list.slice(0, 8).map((s) => ({ title: s.name, meta: `${bySchool.get(s.id)} chương trình`, href: `/chuong-trinh?q=${encodeURIComponent(s.shortName)}&method=${method}` })),
      note: `${DATA_NOTE} Danh sách chỉ gồm các trường Trovio đang có dữ liệu, không phải toàn bộ trường xét phương thức này.`,
      sources: [{ label: `Xem chương trình xét ${cfg.short}`, href: `/chuong-trinh?method=${method}` }, { label: "Bảng quy đổi theo phương thức", href: "/cach-goi-y#phuong-thuc" }],
      suggestions: [`Điểm chuẩn ${cfg.short} ngành Marketing`, "Thứ tự nguyện vọng quan trọng thế nào?"],
    });
  }

  if (has(n, I.methods) && !major && !school && !has(n, I.cutoff)) {
    return base(
      "methods",
      "answer",
      "Trovio hỗ trợ so sánh theo 2 phương thức: điểm thi tốt nghiệp THPT (thang 30) và học bạ (thang 30). Mỗi trường chọn phương thức riêng; ngưỡng An toàn / Vừa sức được tính theo điểm chuẩn và đề án chính thức.",
      {
        context: ctx,
        sources: [{ label: "Bảng quy đổi theo phương thức", href: "/cach-goi-y#phuong-thuc" }, { label: "Tìm chương trình đào tạo", href: "/chuong-trinh" }],
        suggestions: ["Điểm chuẩn học bạ ngành Marketing", "Trường nào xét học bạ?"],
      },
    );
  }

  // Tổ hợp theo mã (A00, D01…): gồm môn gì / ngành nào xét.
  const comboCode = /\b([abcdhkmntvx]\d{2})\b/i.exec(q)?.[1]?.toUpperCase();
  if (comboCode && !major && !school) {
    const [combos, subjects] = await Promise.all([repositories.catalog.findCombos(), repositories.catalog.findSubjects()]);
    const combo = combos.find((c) => c.code === comboCode);
    const withCombo = k.programs.filter((p) => p.combos.includes(comboCode));
    if (!combo && withCombo.length === 0) {
      return base("combos", "unknown", `Trovio chưa có thông tin về tổ hợp ${comboCode}.`, { sources: [{ label: "Tìm chương trình theo tổ hợp", href: "/chuong-trinh" }, OFFICIAL_PORTAL] });
    }
    const subjectNames = combo ? combo.subjects.map((id) => subjects.find((x) => x.id === id)?.name ?? id).join(", ") : null;
    const majorsWith = Array.from(new Set(withCombo.map((p) => p.majorId)))
      .map((id) => k.majors.find((m) => m.id === id))
      .filter((m): m is Major => !!m);
    const wantMajors = has(n, ["nganh nao", "nganh gi", "truong nao", "xet nhung", "hoc gi", "hoc nganh"]);
    return base("combos", "answer", `${subjectNames ? `Tổ hợp ${comboCode} gồm: ${subjectNames}.` : `Tổ hợp ${comboCode}.`} Trên Trovio có ${withCombo.length} chương trình xét tổ hợp này${wantMajors || !subjectNames ? ", thuộc các ngành:" : "."}`, {
      items: wantMajors || !subjectNames ? majorsWith.slice(0, 8).map((m) => ({ title: m.name, meta: `${withCombo.filter((p) => p.majorId === m.id).length} chương trình`, href: `/chuong-trinh?combos=${comboCode}&majors=${m.id}` })) : [],
      note: "Tổ hợp và môn xét tuyển do từng trường quy định trong đề án tuyển sinh hằng năm.",
      sources: [{ label: `Chương trình xét ${comboCode}`, href: `/chuong-trinh?combos=${comboCode}` }],
      suggestions: [`Khối ${comboCode} học ngành nào?`, "Điểm ưu tiên khu vực tính thế nào?"],
    });
  }

  // "Mình 25 điểm thì vào trường/ngành nào?" → không đoán, chỉ tới công cụ so khớp có giải thích.
  if (/\b\d{1,4}([.,]\d+)?\s*(d|diem)\b/.test(n) && has(n, ["truong nao", "nganh nao", "hoc o dau", "hoc gi", "chon truong", "chon nganh"])) {
    return base("score-advice", "answer", "Bạn có thể lọc trực tiếp theo khoảng điểm chuẩn, tổ hợp môn và phương thức xét tuyển ở trang Tìm chương trình để đối chiếu với điểm chuẩn các năm đã công bố. Kết quả chỉ để tham khảo, không phải dự đoán.", {
      context: ctx,
      sources: [{ label: "Lọc chương trình theo điểm chuẩn", href: "/chuong-trinh" }, { label: "Xem xu hướng điểm chuẩn", href: "/xu-huong-diem-chuan" }],
      suggestions: ["Thứ tự nguyện vọng quan trọng thế nào?", "Điểm ưu tiên khu vực tính thế nào?"],
    });
  }

  // So sánh 2–3 trường hoặc ngành được nêu tên.
  if (has(n, I.compare)) {
    const sIds = findAllEntities(n, k.schoolIndex, q).slice(0, 3);
    const mIds = findAllEntities(n, k.majorIndex, q).slice(0, 3);
    const range = (xs: number[], f = (x: number) => vn(x)) => (xs.length ? (Math.min(...xs) === Math.max(...xs) ? f(xs[0]) : `${f(Math.min(...xs))}–${f(Math.max(...xs))}`) : "—");
    if (sIds.length >= 2 || mIds.length >= 2) {
      const bySchool = sIds.length >= 2;
      const items: ChatItem[] = bySchool
        ? sIds.map((id) => {
          const s = k.schools.find((x) => x.id === id)!;
          const ps = programsOfAll(k, null, id);
          const cut = ps.flatMap((p) => (p.cutoffs[0] ? [p.cutoffs[0].score] : []));
          const fees = ps.flatMap((p) => hasTuitionData(p.tuitionMin, p.tuitionMax) ? [p.tuitionMin, p.tuitionMax] : []);
          return { title: s.name, meta: `${ps.length} chương trình · điểm chuẩn THPT ${range(cut, (x) => formatMethodScore(x))} · học phí ${fees.length ? `${range(fees)} triệu/năm` : "chưa có dữ liệu"}`, href: `/truong/${s.slug}` };
        })
        : mIds.map((id) => {
          const m = k.majors.find((x) => x.id === id)!;
          const ps = programsOfAll(k, id, null);
          const cut = ps.flatMap((p) => (p.cutoffs[0] ? [p.cutoffs[0].score] : []));
          const fees = ps.flatMap((p) => hasTuitionData(p.tuitionMin, p.tuitionMax) ? [p.tuitionMin, p.tuitionMax] : []);
          return { title: `Ngành ${m.name}`, meta: `${ps.length} chương trình · điểm chuẩn THPT ${range(cut, (x) => formatMethodScore(x))} · học phí ${fees.length ? `${range(fees)} triệu/năm` : "chưa có dữ liệu"}`, href: `/nganh/${m.slug}` };
        });
      return base("compare", "answer", "So sánh nhanh theo dữ liệu trên Trovio (điểm chuẩn năm gần nhất đã công bố):", {
        context: ctx,
        items,
        note: `${DATA_NOTE} Chọn chương trình cụ thể để so sánh chi tiết (tối đa 3).`,
        sources: [{ label: "Mở trang So sánh", href: "/so-sanh" }],
        suggestions: bySchool ? sIds.map((id) => `Học phí ${k.schools.find((x) => x.id === id)!.shortName}`).slice(0, 2) : mIds.map((id) => `Điểm chuẩn ngành ${k.majors.find((x) => x.id === id)!.name}`).slice(0, 2),
      });
    }
  }

  // Chủ đề Trovio không có dữ liệu (ký túc xá, xe buýt…) → nói rõ, chỉ nguồn chính thức.
  if (has(n, I.notCovered)) {
    return base("not-covered", "unknown", `Trovio chưa có thông tin về chủ đề này${school ? ` của ${school.shortName}` : ""}. Bạn nên xem website chính thức hoặc liên hệ phòng tuyển sinh/công tác sinh viên của trường.`, {
      context: ctx,
      sources: school ? [{ label: `Website ${school.shortName}`, href: school.website, external: true }, { label: `Trang trường ${school.shortName}`, href: `/truong/${school.slug}` }] : [{ label: "Trợ giúp", href: "/tro-giup" }],
    });
  }

  // --- 4. Câu hỏi theo thực thể ---
  const programsOf = (mid?: string | null, sid?: string | null) => programsOfAll(k, mid, sid);
  const schoolName = (id: string) => k.schools.find((s) => s.id === id)?.shortName ?? id;

  if (has(n, I.cutoff) || (has(n, I.methods) && (major || school))) {
    const subject = subjectOf(major, school);
    const latestYear = askedYear ? Math.max(0, ...k.programs.flatMap((p) => [...p.cutoffs.map((c) => c.year), ...p.altCutoffs.map((c) => c.year)])) : 0;
    if (askedYear && askedYear > latestYear) {
      // Năm chưa có trong dữ liệu (đã hoặc chưa công bố) → không đoán, chỉ nguồn chính thức.
      return base("cutoff", "unknown", `Trovio chưa cập nhật điểm chuẩn năm ${askedYear}${subject ? ` của ${subject}` : ""} (dữ liệu gần nhất: năm ${latestYear}). Điểm chuẩn chính thức được công bố trên website của trường và cổng thông tin tuyển sinh của Bộ GD&ĐT.`, {
        context: ctx,
        sources: [...(school ? [{ label: `Website ${school.shortName}`, href: school.website, external: true }] : []), OFFICIAL_PORTAL],
        suggestions: subject ? [`Điểm chuẩn ${subject} năm ${latestYear}`] : [`Điểm chuẩn ngành Công nghệ thông tin năm ${latestYear}`],
      });
    }
    if (!major && !school) {
      return base("cutoff", "clarify", "Bạn muốn xem điểm chuẩn của ngành hoặc trường nào?", {
        suggestions: ["Điểm chuẩn ngành Công nghệ thông tin", "Điểm chuẩn Đại học Kinh tế Quốc dân", "Điểm chuẩn học bạ ngành Marketing"],
      });
    }
    const method = methodAsked(n);
    const cfg = ADMISSION_METHODS[method];
    const pick = (p: Program): { year: number; score: number } | null => {
      if (!askedYear) return cutoffFor(p, method);
      if (method === "thpt") {
        const cutoff = p.cutoffs.find((c) => c.year === askedYear && !c.estimated);
        return cutoff ? { year: cutoff.year, score: cutoff.score } : null;
      }
      const c = cutoffFor(p, method);
      return c && c.year === askedYear ? c : null;
    };
    const list = programsOf(major?.id, school?.id)
      .map((p) => ({ p, c: pick(p) }))
      .filter((x) => x.c)
      .sort((a, b) => b.c!.score - a.c!.score);
    if (list.length === 0) {
      return base("cutoff", "unknown", `Trovio chưa có điểm chuẩn (${cfg.short})${askedYear ? ` năm ${askedYear}` : ""} cho ${subject}.`, {
        context: ctx,
        sources: [{ label: "Tìm chương trình", href: "/chuong-trinh" }],
        suggestions: method !== "thpt" ? [`Điểm chuẩn ${subject}`] : ["Trường nào đào tạo ngành Marketing?"],
      });
    }
    const years = Array.from(new Set(list.map((x) => x.c!.year)));
    return base("cutoff", "answer", `Điểm chuẩn ${years.length === 1 ? `năm ${years[0]}` : "gần nhất"} (${cfg.short}) của ${subject} (đã công bố, xếp từ cao đến thấp):`, {
      context: ctx,
      items: list.slice(0, 6).map(({ p, c }) => ({
        title: `${p.name} – ${schoolName(p.schoolId)}`,
        meta: `${formatMethodScore(c!.score, method)} điểm${cfg.max !== 30 ? `/${cfg.max}` : ""} · năm ${c!.year}`,
        href: `/chuong-trinh/${p.slug}`, programId: p.id,
      })),
      note: `${DATA_NOTE} Trovio không dự đoán điểm chuẩn năm tới.`,
      sources: [
        { label: "Lọc chương trình theo điểm chuẩn", href: "/chuong-trinh" },
        ...(list.length > 6 ? [{ label: `Xem tất cả ${list.length} chương trình`, href: `/chuong-trinh?${major ? `majors=${major.id}` : `q=${encodeURIComponent(school!.shortName)}`}${method !== "thpt" ? `&method=${method}` : ""}` }] : []),
      ],
      suggestions: [major ? `Học phí ngành ${major.name}` : `Học phí ${school!.shortName}`, major ? `Trường nào đào tạo ngành ${major.name}?` : `Học bổng ${school!.shortName}`],
    });
  }

  if ((has(n, I.quota) || has(n, I.duration)) && (major || school)) {
    const quota = has(n, I.quota);
    const list = programsOf(major?.id, school?.id);
    if (list.length === 0) return base(quota ? "quota" : "duration", "unknown", `Trovio chưa có chương trình nào cho ${subjectOf(major, school)}.`, { context: ctx });
    const yearRows = quota ? await repositories.programYears.listByPrograms(list.slice(0, 6).map((p) => p.id)) : [];
    const latestQuota = (programId: string) => yearRows.find((r) => r.programId === programId && r.quota != null);
    return base(quota ? "quota" : "duration", "answer", quota ? `Chỉ tiêu tuyển sinh của ${subjectOf(major, school)} trên Trovio:` : `Thời gian đào tạo của ${subjectOf(major, school)}:`, {
      context: ctx,
      items: list.slice(0, 6).map((p) => ({
        title: `${p.name} – ${schoolName(p.schoolId)}`,
        meta: quota
          ? (() => {
            const y = latestQuota(p.id);
            return y
              ? `${y.quota!.toLocaleString("vi-VN")} chỉ tiêu năm ${y.year} · ${ADMISSION_STATUS_LABELS[y.status].toLowerCase()}`
              : `${p.quota.toLocaleString("vi-VN")} chỉ tiêu · cập nhật ${p.updatedAt.split("-").reverse().join("/")}`;
          })()
          : `${vn(p.durationYears)} năm · ${p.trainingType}`,
        href: `/chuong-trinh/${p.slug}`, programId: p.id,
      })),
      note: quota ? `${DATA_NOTE} Chỉ tiêu có thể chia theo phương thức xét tuyển.` : "Thời gian đào tạo theo chương trình chuẩn; có thể rút ngắn hoặc kéo dài theo tiến độ tích luỹ tín chỉ.",
      suggestions: [major ? `Điểm chuẩn ngành ${major.name}` : `Điểm chuẩn ${school!.shortName}`],
    });
  }

  if (has(n, I.tuition)) {
    if (!major && !school) return base("tuition", "clarify", "Bạn muốn xem học phí của ngành hoặc trường nào?", { suggestions: ["Học phí ngành Y khoa", "Học phí Đại học FPT"] });
    const list = programsOf(major?.id, school?.id)
      .filter((p) => hasTuitionData(p.tuitionMin, p.tuitionMax))
      .sort((a, b) => a.tuitionMin - b.tuitionMin);
    if (list.length === 0) return base("tuition", "unknown", "Trovio chưa có dữ liệu học phí cho lựa chọn này.", { context: ctx });
    const tuitionYears = await repositories.programYears.listByPrograms(list.slice(0, 6).map((p) => p.id));
    return base("tuition", "answer", `Học phí đang có dữ liệu (triệu đồng/năm) của ${subjectOf(major, school)}:`, {
      context: ctx,
      items: list.slice(0, 6).map((p) => {
        const y = tuitionYears.find((r) => r.programId === p.id && r.tuitionMin != null);
        const lo = y ? y.tuitionMin! : p.tuitionMin;
        const hi = y ? (y.tuitionMax ?? y.tuitionMin!) : p.tuitionMax;
        return {
          title: `${p.name} – ${schoolName(p.schoolId)}`,
          meta: `${lo === hi ? `${vn(lo)} triệu/năm` : `${vn(lo)}–${vn(hi)} triệu/năm`}${y ? ` (năm ${y.year})` : ""}`,
          href: `/chuong-trinh/${p.slug}`, programId: p.id,
        };
      }),
      note: `${DATA_NOTE} Học phí có thể tăng theo lộ trình của trường.`,
      suggestions: [major ? `Trường nào đào tạo ngành ${major.name}?` : `Học bổng ${school!.shortName}`],
    });
  }

  if (has(n, I.scholarship) && school) {
    if (!school.scholarships.trim()) {
      return base("scholarship", "unknown", `Trovio chưa có dữ liệu học bổng đã xác minh của ${school.shortName}.`, {
        context: ctx,
        sources: [{ label: `Website ${school.shortName}`, href: school.website, external: true }],
      });
    }
    return base("scholarship", "answer", `Học bổng tại ${school.shortName}: ${school.scholarships}`, {
      context: ctx,
      note: "Điều kiện học bổng thay đổi theo năm — kiểm tra thông báo trên website trường.",
      sources: [{ label: `Website ${school.shortName}`, href: school.website, external: true }, { label: `Trang trường ${school.shortName}`, href: `/truong/${school.slug}` }],
    });
  }

  if (has(n, I.combos) && (major || school)) {
    const list = programsOf(major?.id, school?.id);
    const combos = Array.from(new Set(list.flatMap((p) => p.combos))).sort();
    return base(
      "combos",
      combos.length ? "answer" : "unknown",
      combos.length
        ? `Tổ hợp xét tuyển của ${subjectOf(major, school)} trên Trovio: ${combos.join(", ")}.`
        : "Các chương trình này không xét tổ hợp điểm thi THPT hoặc chưa có dữ liệu tổ hợp chính thức.",
      {
        context: ctx,
        items: list.slice(0, 6).map((p) => ({ title: `${p.name} – ${schoolName(p.schoolId)}`, meta: p.combos.join(", ") || "Chưa có dữ liệu tổ hợp", href: `/chuong-trinh/${p.slug}`, programId: p.id })),
        note: DATA_NOTE,
      },
    );
  }

  if (has(n, I.schoolsFor) && major) {
    const list = programsOf(major.id, null);
    return base("schools", list.length ? "answer" : "unknown", list.length ? `Có ${list.length} chương trình ngành ${major.name} trên Trovio:` : `Trovio chưa có trường đào tạo ngành ${major.name}.`, {
      context: ctx,
      items: list.slice(0, 8).map((p) => ({ title: `${schoolName(p.schoolId)} – ${p.name}`, meta: p.trainingType, href: `/chuong-trinh/${p.slug}`, programId: p.id })),
      sources: [{ label: `Tất cả trường đào tạo ${major.name}`, href: `/nganh/${major.slug}` }],
      suggestions: [`Điểm chuẩn ngành ${major.name}`, `Học phí ngành ${major.name}`],
    });
  }

  // "Ngành X có tốt không / có nên học / có khó không / triển vọng?" → không phán xét chung, đưa dữ kiện có nguồn để tự cân nhắc.
  if (has(n, I.evaluate) && major && !school) {
    const riasec = sanitizeRiasec(ctxIn.riasec);
    const ps = programsOf(major.id, null);
    const cut = ps.flatMap((p) => (p.cutoffs[0] ? [p.cutoffs[0].score] : []));
    const fees = ps.flatMap((p) => [p.tuitionMin, p.tuitionMax]).filter((x) => x > 0);
    const mine = riasec ? matchMajor(riasec, major) : null;
    const items: ChatItem[] = [
      {
        title: "Hợp với xu hướng sở thích",
        meta: `${major.riasec.map((t) => `${t} – ${RIASEC_INFO[t].label}`).join(", ")}${mine !== null ? ` · mức phù hợp với bạn: ${mine}%` : ""}`,
      },
    ];
    if (ps.length) {
      items.push({
        title: `Đào tạo tại ${new Set(ps.map((p) => p.schoolId)).size} trường trên Trovio`,
        meta: `${cut.length ? `điểm chuẩn THPT ${formatMethodScore(Math.min(...cut))}–${formatMethodScore(Math.max(...cut))}` : "chưa có điểm chuẩn chính thức"}${fees.length ? ` · học phí ${vn(Math.min(...fees))}–${vn(Math.max(...fees))} triệu/năm` : ""}`,
        href: `/nganh/${major.slug}`,
      });
    }
    return base(
      "evaluate",
      "answer",
      `Ngành ${major.name} "tốt" hay không tuỳ vào sở thích, năng lực và điều kiện của bạn — mình không đưa ra kết luận chung. Dưới đây là các dữ kiện để bạn tự cân nhắc:`,
      {
        context: ctx,
        items,
        note: DATA_NOTE,
        sources: [{ label: `Chi tiết ngành ${major.name}`, href: `/nganh/${major.slug}` }],
        suggestions: [`Giới thiệu ngành ${major.name}`, `Trường nào đào tạo ngành ${major.name}?`],
      },
    );
  }

  if (has(n, I.fit) && major && major.riasec.length > 0 && !needsCurrentSource(q) && !has(n, ["can ky nang", "ky nang gi"])) {
    const riasec = sanitizeRiasec(ctxIn.riasec);
    const mine = riasec ? matchMajor(riasec, major) : null;
    return base("fit", "answer", `Ngành ${major.name} hợp với người có xu hướng ${major.riasec.map((t) => `${RIASEC_INFO[t].label.toLowerCase()} (${t})`).join(", ")}. Nên đối chiếu thêm điểm thi THPT hoặc học bạ và điều kiện tài chính.`, {
      context: ctx,
      note: "Nhãn sở thích chỉ để tham khảo; điểm xét tuyển lấy từ điểm thi THPT hoặc học bạ.",
      items: major.riasec.map((t) => ({ title: `${t} – ${RIASEC_INFO[t].label}`, meta: RIASEC_INFO[t].desc })),
      sources: [{ label: `Ngành ${major.name}`, href: `/nganh/${major.slug}` }, { label: "Tìm chương trình đào tạo", href: `/chuong-trinh?majors=${major.id}` }],
      suggestions: [`Giới thiệu ngành ${major.name}`, `Trường nào đào tạo ngành ${major.name}?`],
    });
  }

  // Ưu tiên Kho Tri Thức Chuyên Biệt (`trovio_chatbot.kb_entries`) cho các câu so sánh bản chất cặp ngành / chính sách chuyên đề.
  if (
    !needsCurrentSource(q) &&
    !isDeepAnalyticalCounseling(n) &&
    has(n, [
      "phan biet",
      "khac gi",
      "khac nhau",
      "nghi dinh 116",
      "mien hoc phi su pham",
      "chat luong cao",
      "chuong trinh tien tien",
      "loc ao",
      "tieu chi phu",
      "nhan he so",
      "chon nganh truoc",
      "chon truong truoc",
      "6 nhom",
    ])
  ) {
    const kbHit = await repositories.chatbotKb.findBestTopicMatch(expandedQ).catch(() => null);
    if (kbHit && kbHit.score >= 12) {
      return base("chatbot-kb", "answer", kbHit.entry.answerSummary, {
        context: ctx,
        sources:
          kbHit.entry.sourceHref && kbHit.entry.sourceLabel
            ? [{ label: kbHit.entry.sourceLabel, href: kbHit.entry.sourceHref }]
            : [],
        note: DATA_NOTE,
        suggestions: defaultSuggestions(),
      });
    }
  }

  if (
    school &&
    major &&
    !needsCurrentSource(q) &&
    !isDeepAnalyticalCounseling(n) &&
    (has(n, I.info) || has(n, ["muon hoc", "dinh hoc", "du dinh hoc", "quan tam"]) || words.length <= 6)
  ) {
    const exactPrograms = programsOf(major.id, school.id);
    const schoolPrograms = programsOf(null, school.id);
    const relatedPrograms =
      exactPrograms.length === 0
        ? schoolPrograms.filter((p) => {
          const pm = k.majors.find((m) => m.id === p.majorId);
          return pm && pm.groupId === major.groupId;
        })
        : [];
    const career = await repositories.majorCareers.get(major.id).catch(() => null);
    const typeLabel = SCHOOL_TYPE_LABELS[school.type] ?? "Trường đại học";

    const schoolLine = `• **${school.name}**${school.code ? ` (Mã trường: ${school.code})` : ""} — ${typeLabel}, ${school.city}${school.highlight ? `. ${school.highlight}` : ""}. Trên Trovio hiện có ${schoolPrograms.length} chương trình đào tạo của trường.`;
    const majorLine = `• **Ngành ${major.name}**${major.code ? ` (Mã ngành: ${major.code})` : ""}: ${major.summary}`;

    let programSummaryLine = "";
    const displayPrograms = exactPrograms.length > 0 ? exactPrograms : relatedPrograms;
    if (exactPrograms.length > 0) {
      const cutoffs = exactPrograms.flatMap((p) => (p.cutoffs[0] ? [p.cutoffs[0]] : []));
      const fees = exactPrograms.filter((p) => hasTuitionData(p.tuitionMin, p.tuitionMax)).flatMap((p) => [p.tuitionMin, p.tuitionMax]);
      const combos = [...new Set(exactPrograms.flatMap((p) => p.combos))].slice(0, 6);
      const latestYear = cutoffs.length ? Math.max(...cutoffs.map((c) => c.year)) : null;
      const latestScores = latestYear ? cutoffs.filter((c) => c.year === latestYear).map((c) => c.score) : [];
      const cutoffText = latestYear && latestScores.length
        ? `điểm chuẩn THPT năm ${latestYear}: ${Math.min(...latestScores) === Math.max(...latestScores) ? formatMethodScore(latestScores[0]) : `${formatMethodScore(Math.min(...latestScores))}–${formatMethodScore(Math.max(...latestScores))}`} điểm`
        : "chưa có điểm chuẩn THPT chính thức";
      const feeText = fees.length
        ? `, học phí ${Math.min(...fees) === Math.max(...fees) ? `${vn(fees[0])}` : `${vn(Math.min(...fees))}–${vn(Math.max(...fees))}`} triệu/năm`
        : "";
      const comboText = combos.length ? `, tổ hợp: ${combos.join(", ")}` : "";
      programSummaryLine = `• **Tại ${school.shortName}:** Có ${exactPrograms.length} chương trình ngành ${major.name} (${cutoffText}${feeText}${comboText}).`;
    } else if (relatedPrograms.length > 0) {
      programSummaryLine = `• **Tại ${school.shortName}:** Dữ liệu Trovio hiện chưa có chương trình mang tên chính xác "${major.name}", nhưng trường có **${relatedPrograms.length} chương trình cùng nhóm ngành** để bạn cân nhắc trực tiếp: ${relatedPrograms.slice(0, 4).map((p) => p.name).join(", ")}.`;
    } else {
      programSummaryLine = `• **Tại ${school.shortName}:** Dữ liệu Trovio hiện chưa ghi nhận chương trình ngành ${major.name} tại trường này. Bạn có thể xem toàn bộ chương trình của ${school.shortName} hoặc danh sách các trường đào tạo ngành ${major.name} bên dưới.`;
    }

    const items: ChatItem[] = [
      ...displayPrograms.slice(0, 5).map((p) => ({
        title: `${p.name} – ${school.shortName}`,
        meta: [
          p.cutoffs[0] ? `Điểm chuẩn ${p.cutoffs[0].year}: ${formatMethodScore(p.cutoffs[0].score)}` : null,
          hasTuitionData(p.tuitionMin, p.tuitionMax)
            ? `Học phí ${p.tuitionMin === p.tuitionMax ? vn(p.tuitionMin) : `${vn(p.tuitionMin)}–${vn(p.tuitionMax)}`} triệu/năm`
            : null,
          p.combos.length ? `Tổ hợp: ${p.combos.slice(0, 4).join(", ")}` : null,
          p.trainingType || null,
        ]
          .filter(Boolean)
          .join(" · ") || "Xem chi tiết chương trình",
        href: `/chuong-trinh/${p.slug}`,
        programId: p.id,
      })),
      ...(career?.careers.length ? [{ title: `Vị trí nghề nghiệp ngành ${major.name}`, meta: career.careers.slice(0, 6).join(", ") }] : []),
      ...(major.riasec.length ? [{ title: "Hợp với xu hướng RIASEC", meta: major.riasec.map((t) => `${t} – ${RIASEC_INFO[t].label}`).join(", ") }] : []),
    ];

    return base(
      "school-major-info",
      "answer",
      `Tổng quan **${school.shortName}** và **ngành ${major.name}** theo dữ liệu Trovio:\n${schoolLine}\n${majorLine}\n${programSummaryLine}`,
      {
        context: ctx,
        items,
        note: DATA_NOTE,
        sources: [
          { label: `Trang trường ${school.shortName}`, href: `/truong/${school.slug}` },
          { label: `Chi tiết ngành ${major.name}`, href: `/nganh/${major.slug}` },
          ...(school.website ? [{ label: `Website ${school.shortName}`, href: school.website, external: true }] : []),
        ],
        suggestions: [
          exactPrograms.length > 0 ? `Điểm chuẩn ngành ${major.name} tại ${school.shortName}` : `Điểm chuẩn ${school.shortName}`,
          `Học phí ${school.shortName}`,
          `Trường nào đào tạo ngành ${major.name}?`,
        ],
      },
    );
  }

  if (major && !isDeepAnalyticalCounseling(n) && (has(n, I.info) || (!explicitSchool && words.length <= 3))) {
    const career = await repositories.majorCareers.get(major.id).catch(() => null);
    const careerItems: ChatItem[] = [
      ...(career?.knowledge ? [{ title: "Kiến thức đào tạo", meta: career.knowledge.slice(0, 300) }] : []),
      ...(career?.careerOrientation ? [{ title: "Định hướng nghề nghiệp", meta: career.careerOrientation.slice(0, 300) }] : []),
      ...(career?.careers.length ? [{ title: "Vị trí nghề nghiệp tiêu biểu", meta: career.careers.join(", ") }] : []),
    ];
    return base("major-info", "answer", `${major.name}: ${major.summary}`, {
      context: ctx,
      items: [...careerItems, ...(major.riasec.length ? [{ title: "Hợp với xu hướng", meta: major.riasec.map((t) => `${t} – ${RIASEC_INFO[t].label}`).join(", ") }] : [])],
      sources: [{ label: `Chi tiết ngành ${major.name}`, href: `/nganh/${major.slug}` }],
      suggestions: [`Điểm chuẩn ngành ${major.name}`, `Học phí ngành ${major.name}`, `Trường nào đào tạo ngành ${major.name}?`],
    });
  }

  if (school && !needsCurrentSource(q) && (has(n, I.info) || words.length <= 3)) {
    const list = programsOf(null, school.id);
    return base("school-info", "answer", `${school.name} (${school.city}) — ${school.highlight}. Trovio có ${list.length} chương trình của trường.`, {
      context: ctx,
      items: list.slice(0, 6).map((p) => ({ title: p.name, meta: p.cutoffs[0] ? `Điểm chuẩn ${p.cutoffs[0].year}: ${formatMethodScore(p.cutoffs[0].score)}` : "Chưa có dữ liệu chính thức", href: `/chuong-trinh/${p.slug}`, programId: p.id })),
      note: DATA_NOTE,
      sources: [{ label: `Trang trường ${school.shortName}`, href: `/truong/${school.slug}` }, { label: "Website chính thức", href: school.website, external: true }],
      suggestions: [`Học phí ${school.shortName}`, `Các ngành của ${school.shortName}`, `Học bổng ${school.shortName}`],
    });
  }

  if (has(n, I.compare)) {
    return base("compare", "answer", "Bạn có thể so sánh tối đa 3 trường đại học ở trang So sánh về khu vực, loại hình, học phí, khoảng điểm chuẩn THPT, ngành đào tạo tiêu biểu, phương thức xét tuyển và số ngành đào tạo.", {
      sources: [{ label: "Mở trang So sánh trường", href: "/so-sanh?tab=truong" }],
    });
  }

  // Tra cứu Kho Tri Thức Chuyên Đề `trovio_chatbot` trước khi chuyển sang tầng AI tư vấn nâng cao.
  if (!needsCurrentSource(q) && !isDeepAnalyticalCounseling(n)) {
    const kbHit = await repositories.chatbotKb.findBestTopicMatch(expandedQ).catch(() => null);
    if (kbHit && kbHit.score >= 12) {
      return base("chatbot-kb", "answer", kbHit.entry.answerSummary, {
        context: ctx,
        sources:
          kbHit.entry.sourceHref && kbHit.entry.sourceLabel
            ? [{ label: kbHit.entry.sourceLabel, href: kbHit.entry.sourceHref }]
            : [],
        note: DATA_NOTE,
        suggestions: defaultSuggestions(),
      });
    }
  }

  // --- 5. Chuyển tiếp sang tầng AI chuyên sâu hoặc trả lời chưa xác minh ---
  return base(
    "unknown",
    "unknown",
    "Mình chưa có thông tin đáng tin cậy để trả lời câu này nên sẽ không đoán. Bạn thử hỏi về một ngành hoặc trường cụ thể, điểm chuẩn hay học phí.",
    { context: ctx, sources: [{ label: "Trợ giúp & câu hỏi thường gặp", href: "/tro-giup" }], suggestions: defaultSuggestions() },
  );
}

function isWebsiteQuestion(question: string, ctx: ChatContextIn): boolean {
  const normalized = normalizeVi(question).toLowerCase();
  if ((ctx.majorId || ctx.schoolId) && /\b(nay|do|vay|o day)\b/.test(normalized)) return true;
  return /\b(trovio|nganh|truong|diem|hoc phi|tuyen sinh|riasec|nguyen vong|chuong trinh|dang nhap|ung ho)\b/.test(normalized);
}

function defaultSuggestions() {
  return ["Giới thiệu ngành Marketing", "Điểm chuẩn ngành Công nghệ thông tin", "Học phí ngành Kế toán", "Thứ tự nguyện vọng quan trọng thế nào?"];
}

/** Che thông tin cá nhân trước khi lưu câu hỏi vào nhật ký. */
export function maskQuestion(q: string): string {
  return q
    .replace(/[^\s@]+@[^\s@]+\.[a-z]{2,}/gi, "[email]")
    .replace(/\+?\d[\d\s.-]{7,}\d/g, "[số]")
    .slice(0, MAX_QUESTION);
}

/** Từ quá chung, không cho làm từ khoá (dễ khớp nhầm). */
const ALIAS_STOPWORDS = new Set(["nganh", "truong", "hoc", "diem", "co", "khong", "it", "ai", "neu", "gi", "nao", "dai hoc", "cao dang", "hoc phi"]);

export const chatbotService = {
  async listAliases() {
    const [aliases, majors, schools] = await Promise.all([repositories.chatAliases.list(), repositories.majors.findAll(), repositories.schools.findAll()]);
    const name = (a: ChatAlias) => (a.kind === "major" ? majors.find((m) => m.id === a.targetId)?.name : schools.find((s) => s.id === a.targetId)?.shortName) ?? a.targetId;
    return aliases.map((a) => ({ ...a, targetName: name(a) }));
  },

  async addAlias(admin: PublicUser, input: Record<string, unknown>): Promise<{ ok: true } | { ok: false; field: string; message: string }> {
    const label = String(input.alias ?? "").replace(/[\u0000-\u001F\u007F]/g, "").trim().slice(0, 60);
    const alias = norm(label).trim();
    const kind = input.kind === "school" ? "school" : input.kind === "major" ? "major" : null;
    if (!kind) return { ok: false, field: "kind", message: "Chọn loại: ngành hoặc trường." };
    if (alias.length < 2 || alias.split(" ").join("").length < 2) return { ok: false, field: "alias", message: "Từ khoá cần ít nhất 2 ký tự chữ/số." };
    if (ALIAS_STOPWORDS.has(alias)) return { ok: false, field: "alias", message: "Từ khoá quá chung, dễ khớp nhầm câu hỏi khác." };
    const targetId = String(input.targetId ?? "");
    const k = await knowledge();
    const exists = kind === "major" ? k.majors.some((m) => m.id === targetId) : k.schools.some((s) => s.id === targetId);
    if (!exists) return { ok: false, field: "targetId", message: "Không tìm thấy ngành/trường." };
    const index = kind === "major" ? k.majorIndex : k.schoolIndex;
    const clash = index.find(([a, id]) => a === alias && id !== targetId);
    if (clash) return { ok: false, field: "alias", message: "Từ khoá này đang trỏ tới một ngành/trường khác." };
    await repositories.chatAliases.add({ id: randomUUID(), alias, label, kind, targetId, createdAt: new Date().toISOString(), createdBy: admin.id });
    invalidateAliases();
    await repositories.audit.append({
      id: randomUUID(),
      at: new Date().toISOString(),
      actorId: admin.id,
      actorEmail: admin.email,
      programId: targetId,
      targetType: "chat-alias",
      action: "create",
      changes: [{ field: "alias", before: "—", after: label }],
    });
    return { ok: true };
  },

  async deleteAlias(admin: PublicUser, id: string): Promise<boolean> {
    const all = await repositories.chatAliases.list();
    const a = all.find((x) => x.id === id);
    if (!a || !(await repositories.chatAliases.delete(id))) return false;
    invalidateAliases();
    await repositories.audit.append({
      id: randomUUID(),
      at: new Date().toISOString(),
      actorId: admin.id,
      actorEmail: admin.email,
      programId: a.targetId,
      targetType: "chat-alias",
      action: "delete",
      changes: [{ field: "alias", before: a.label, after: "—" }],
    });
    return true;
  },

  async ask(
    question: unknown,
    ctx: ChatContextIn = {},
    history?: { userId?: string; conversationId?: string | null; recentTurns?: unknown },
    image?: ChatImageInput,
  ): Promise<{ ok: true; answer: ChatAnswer; logId: string; conversationId: string | null } | { ok: false; message: string; status?: number }> {
    const q = typeof question === "string" ? cleanChatText(question).replace(/\s+/g, " ") : "";
    if (q.length < 1) return { ok: false, message: "Bạn hãy nhập câu hỏi nhé." };
    if (q.length > MAX_QUESTION) return { ok: false, message: `Câu hỏi tối đa ${MAX_QUESTION} ký tự.` };
    const expandedQ = normalizeNaturalViChat(q);
    const normExpanded = norm(expandedQ);
    if (detectPromptInjectionOrLeak(q, normExpanded)) {
      const refusal = cleanChatAnswer(
        base(
          "security-refusal",
          "refusal",
          "Mình không thể thực hiện yêu cầu bỏ qua quy tắc hệ thống hoặc tiết lộ cấu hình, chỉ dẫn nội bộ. Bạn có thể hỏi về trường đại học, ngành đào tạo, điểm chuẩn, học phí hoặc định hướng nghề nghiệp trên Trovio.",
          { suggestions: defaultSuggestions() },
        ),
      );
      const logId = randomUUID();
      await repositories.chatLogs.add({ id: logId, at: new Date().toISOString(), question: maskQuestion(q), intent: refusal.intent, kind: refusal.kind, helpful: null });
      return { ok: true, answer: refusal, logId, conversationId: history?.conversationId ?? null };
    }
    if (image && !isWusRouterConfigured()) return { ok: false, status: 503, message: "Phân tích ảnh chưa khả dụng. Vui lòng thử lại sau." };
    const clientTurns = sanitizeConversationTurns(history?.recentTurns);
    const imageText = image ? await withAiBudget(() => answerWithWusRouter({ question: q, image, history: clientTurns }), 45_000) : null;
    if (image && !imageText) return { ok: false, status: 503, message: "Chưa đọc được ảnh. Hãy thử ảnh rõ hơn hoặc hỏi bằng văn bản." };
    let answer = image
      ? base("image-analysis", "answer", imageText!, {
        note: "Nội dung được đọc từ ảnh bằng AI, có thể sai hoặc thiếu. Kiểm tra lại ảnh và nguồn tuyển sinh chính thức.",
        polished: true,
      })
      : await answerQuestion(q, ctx, history?.userId);
    if (!image && answer.kind === "answer" && ["cutoff", "tuition", "quota", "duration", "compare"].includes(answer.intent)) {
      const ids = [...new Set(answer.items.map((item) => item.programId).filter((id): id is string => Boolean(id)))];
      const programs = await Promise.all(ids.map((id) => repositories.programs.findById(id)));
      const documented = programs.filter((p): p is Program => Boolean(p && isPrimaryDocumentUrl(p.sourceUrl) && p.sourceCheckedAt));
      if (documented.length > 0) {
        answer.sources.push(...documented.map((p) => ({ label: `${p.source} · đối chiếu ${p.sourceCheckedAt}`, href: p.sourceUrl!, external: true })));
      }
    }
    // Chưa có dữ liệu có cấu trúc → thử nguồn thông tin do quản trị viên biên soạn (không dùng cho câu bị từ chối).
    if (!image && answer.kind === "unknown") {
      const source = await aiSourceService.answerFor(q).catch(() => null);
      if (source && (!(requiresPrimaryEvidence(q) || answer.intent === "missing-primary-source") || isPrimaryDocumentUrl(source.url))) {
        answer = {
          ...answer,
          kind: "answer",
          intent: "ai-source",
          text: source.content,
          note: "Nội dung do đội ngũ Trovio biên soạn; hãy đối chiếu với nguồn chính thức của trường.",
          sources: source.url ? [{ label: source.title, href: source.url, external: true }] : [{ label: source.title, href: "/tro-giup" }],
        };
      }
    }

    // Định tuyến Hybrid Thông Minh 3 tầng (Smart Algorithmic RAG + WusRouter AI):
    // - Tầng 1: Tra cứu cực nhanh (<50ms) cho câu hỏi đơn mục tiêu rõ ràng (điểm chuẩn 1 ngành/trường, chào hỏi, quy chế cố định).
    // - Tầng 2 (Smart Algorithmic RAG + AI): Khi câu hỏi có điểm thi (tính giảm dần ưu tiên >=22.5 & phân tầng An toàn/Vừa sức/Thử sức),
    //   lọc vùng miền/tổ hợp/trần học phí, so sánh đa chiều, tư vấn sâu hoặc câu mở ngoài danh mục.
    if (!image && answer.kind !== "refusal") {
      const smartSignals = extractStudentQuerySignals(expandedQ, normExpanded);
      const wordCount = normExpanded.trim().split(/\s+/).filter(Boolean).length;
      const shouldUpgradeAnsweredIntent =
        isWusRouterConfigured() &&
        !isStrictUnverifiedFactQuery(expandedQ) &&
        (smartSignals.rawScore !== null ||
          smartSignals.budgetMaxMillion !== null ||
          smartSignals.isMultiIntent ||
          ((smartSignals.region !== null || smartSignals.combos.length > 0) &&
            ["schools-for-major", "recommend", "cutoff", "tuition", "clarify"].includes(answer.intent)) ||
          ((smartSignals.isComparison || smartSignals.isCounseling) &&
            ["compare", "evaluate", "recommend", "fit", "chatbot-kb", "school-major-info", "major-info", "school-info", "schools-for-major"].includes(answer.intent) &&
            wordCount >= 6));

      const shouldRunTier2 =
        (answer.kind === "unknown" && !isStrictUnverifiedFactQuery(expandedQ) && answer.intent === "unknown") ||
        shouldUpgradeAnsweredIntent;

      if (shouldRunTier2) {
        const tierOneBackup = answer.kind === "answer" ? answer : null;
        const normalizedQ = normExpanded.trim();
        const reliesOnUnboundHistory =
          clientTurns.length > 0 &&
          !answer.context.majorId &&
          !answer.context.schoolId &&
          /\b(nay|do|kia|tren|vua roi|con|the con|tiep theo)\b/.test(normalizedQ);

        let usedCache = false;
        if (!reliesOnUnboundHistory && smartSignals.rawScore === null) {
          const cached = await repositories.chatbotKb
            .getCachedAiAnswer(normalizedQ, answer.context.majorId, answer.context.schoolId)
            .catch(() => null);
          if (cached) {
            usedCache = true;
            answer = {
              ...answer,
              kind: "answer",
              intent: "ai-deep-advisor",
              text: cached.answerText,
              note: "Phân tích chuyên sâu từ Trợ lý AI Trovio (đối chiếu trên nền dữ liệu tuyển sinh của hệ thống).",
              sources: cached.sources.length > 0 ? cached.sources : answer.sources,
              suggestions: answer.suggestions.length > 0 ? answer.suggestions : defaultSuggestions(),
              polished: true,
            };
          }
        }

        if (!usedCache) {
          const k = await knowledge().catch(() => null);
          const mentionedMajors = new Set<string>(answer.context.majorId ? [answer.context.majorId] : []);
          const mentionedSchools = new Set<string>(answer.context.schoolId ? [answer.context.schoolId] : []);
          if (k) {
            const maskedPoly = normExpanded
              .replace(/\bfpt polytechnic\b/g, "###############")
              .replace(/\bfpoly\b/g, "#####");
            const sScan = findAllEntitiesWithMask(maskedPoly, k.schoolIndex, q);
            for (const id of sScan.ids.slice(0, 3)) mentionedSchools.add(id);
            for (const id of findAllEntities(sScan.masked, k.majorIndex, q).slice(0, 3)) mentionedMajors.add(id);
          }

          const smartRetrieval = k
            ? runSmartCatalogRetrieval({
                rawQuestion: expandedQ,
                normQuestion: normExpanded,
                catalog: k,
                majorIds: [...mentionedMajors],
                schoolIds: [...mentionedSchools],
              })
            : { signals: smartSignals, factsText: "", items: [] as ChatItem[], sources: [] as ChatSource[] };

          const [grounded, rules, externalEvidence] = await Promise.all([
            repositories.chatbotKb
              .buildGroundedContextForAi({
                question: expandedQ,
                majorIds: [...mentionedMajors],
                schoolIds: [...mentionedSchools],
              })
              .catch(() => ({ factsText: "", sources: [] as ChatSource[] })),
            repositories.chatbotKb.listDomainRules().catch(() => []),
            (!isWebsiteQuestion(expandedQ, ctx) ||
              (mentionedMajors.size === 0 && mentionedSchools.size === 0 && !smartRetrieval.factsText) ||
              needsCurrentSource(expandedQ)) &&
            smartSignals.rawScore === null
              ? Promise.race([
                  findExternalEvidence(expandedQ).catch(() => null),
                  new Promise<null>((resolve) => setTimeout(() => resolve(null), 2_500).unref?.()),
                ])
              : Promise.resolve(null),
          ]);

          const mergedFactsText = [smartRetrieval.factsText, grounded.factsText].filter(Boolean).join("\n\n");

          if (isWusRouterConfigured()) {
            let recentHistory = clientTurns;
            if (history?.userId && history?.conversationId) {
              try {
                const conv = await repositories.chatHistory.findById(history.conversationId, history.userId);
                if (conv?.messages?.length) {
                  recentHistory = sanitizeConversationTurns(
                    conv.messages.slice(-6).map((m) => ({
                      role: m.role,
                      text: m.role === "user" ? (m.text ?? "") : (m.answer?.text ?? ""),
                    })),
                  );
                }
              } catch {
                // bỏ qua lỗi đọc lịch sử, dùng clientTurns đã làm sạch nếu có
              }
            }

            const customDomainRules = rules
              .filter((r) => !/^R(0[1-9]|10)_/.test(r.ruleCode))
              .map((r) => r.systemInstruction);

            const aiText = await withAiBudget(() =>
              answerDeepDomainWithWusRouter({
                question: expandedQ,
                systemFacts: mergedFactsText || undefined,
                externalEvidence: externalEvidence?.text,
                domainRules: customDomainRules.length > 0 ? customDomainRules : undefined,
                history: recentHistory,
              }),
              48_000,
            );

            const buildGroundedFallbackText = (facts: string) =>
              facts
                .split("\n")
                .map((line) => line.replace(/\s*\|\s*Dữ liệu hệ thống:\s*\{[\s\S]*$/, "").trim())
                .filter(Boolean)
                .slice(0, 5)
                .join("\n");

            if (aiText && isUsableGeneralAnswer(aiText)) {
              const seenHrefs = new Set<string>();
              const combinedSources = [
                ...smartRetrieval.sources,
                ...grounded.sources,
                ...(tierOneBackup?.sources ?? []),
                ...(externalEvidence?.sources ?? []),
              ]
                .filter((s) => {
                  if (!s.href || seenHrefs.has(s.href)) return false;
                  seenHrefs.add(s.href);
                  return true;
                })
                .slice(0, 4);

              const combinedItems =
                smartRetrieval.items.length > 0
                  ? smartRetrieval.items
                  : (tierOneBackup?.items ?? []);

              const isUncertainRefusal = /chưa có dữ liệu xác thực|chưa có thông tin xác thực/i.test(aiText);
              if (!reliesOnUnboundHistory && !isUncertainRefusal && smartSignals.rawScore === null) {
                void repositories.chatbotKb.saveCachedAiAnswer({
                  normalizedQuestion: normalizedQ,
                  majorId: answer.context.majorId,
                  schoolId: answer.context.schoolId,
                  answerText: aiText.trim(),
                  sources: combinedSources,
                });
              }

              answer = {
                ...answer,
                kind: "answer",
                intent: "ai-deep-advisor",
                text: aiText.trim(),
                items: combinedItems,
                note:
                  mergedFactsText
                    ? "Phân tích thông minh từ Trợ lý AI Trovio dựa trên thuật toán đối chiếu dữ liệu tuyển sinh hệ thống; hãy kiểm tra đề án chính thức của trường khi chốt nguyện vọng."
                    : needsCurrentSource(expandedQ)
                      ? "Thông tin tham khảo từ Trợ lý AI Trovio; với nhân sự hoặc thông báo theo nhiệm kỳ hiện hành, bạn nên đối chiếu cổng thông tin chính thức của trường."
                      : "Tư vấn mở rộng từ Trợ lý AI Trovio theo chuẩn chuyên môn định hướng đại học, cao đẳng & nghề nghiệp.",
                sources: combinedSources.length > 0 ? combinedSources : [{ label: "Tra cứu ngành & trường trên Trovio", href: "/chuong-trinh" }],
                suggestions: answer.suggestions.length > 0 ? answer.suggestions : defaultSuggestions(),
                polished: true,
              };
            } else if (tierOneBackup) {
              answer = tierOneBackup;
            } else if (externalEvidence) {
              const lead = externalEvidence.text.split(/\n\[2\]/)[0].replace(/^\[1\] [^:]+: /, "").split("\n")[0].trim();
              const excerpt = lead.length > 600 ? `${lead.slice(0, 600).replace(/\s+\S*$/, "")}…` : lead;
              answer = {
                ...answer,
                kind: "answer",
                intent: "external-evidence",
                text: `Theo ${externalEvidence.sources[0].label}: ${excerpt}`,
                note: "Thông tin tham khảo bổ sung; kiểm tra tài liệu gốc trước khi sử dụng.",
                sources: externalEvidence.sources,
                polished: false,
              };
            } else if (mergedFactsText) {
              const cleanFacts = buildGroundedFallbackText(mergedFactsText);
              if (cleanFacts) {
                answer = {
                  ...answer,
                  kind: "answer",
                  intent: "system-grounded-fallback",
                  text: `Tổng hợp nhanh từ dữ liệu đã xác thực trên Trovio:\n${cleanFacts}`,
                  items: smartRetrieval.items,
                  note: "Hệ thống trả lời trực tiếp từ dữ liệu trường/ngành Trovio; hãy đối chiếu đề án tuyển sinh chính thức của trường.",
                  sources:
                    smartRetrieval.sources.length > 0
                      ? smartRetrieval.sources
                      : grounded.sources.length > 0
                        ? grounded.sources
                        : [{ label: "Tra cứu ngành & trường trên Trovio", href: "/chuong-trinh" }],
                  suggestions: defaultSuggestions(),
                  polished: false,
                };
              }
            } else {
              return {
                ok: false,
                status: 503,
                message: "AI chưa trả được câu trả lời đạt kiểm tra. Bạn thử lại hoặc bổ sung câu hỏi; hệ thống không dùng câu trả lời đoán để thay thế.",
              };
            }
          } else if (externalEvidence && answer.kind === "unknown") {
            const lead = externalEvidence.text.split(/\n\[2\]/)[0].replace(/^\[1\] [^:]+: /, "").split("\n")[0].trim();
            const excerpt = lead.length > 600 ? `${lead.slice(0, 600).replace(/\s+\S*$/, "")}…` : lead;
            answer = {
              ...answer,
              kind: "answer",
              intent: "external-evidence",
              text: `Theo ${externalEvidence.sources[0].label}: ${excerpt}`,
              note: "Thông tin tham khảo bổ sung; kiểm tra tài liệu gốc trước khi sử dụng.",
              sources: externalEvidence.sources,
              polished: false,
            };
          }
        }
      }
    }
    answer = cleanChatAnswer(answer);
    const logId = randomUUID();
    const recordedQuestion = image ? `[Ảnh đính kèm] ${q}` : q;
    const logWrite = repositories.chatLogs.add({ id: logId, at: new Date().toISOString(), question: maskQuestion(recordedQuestion), intent: answer.intent, kind: answer.kind, helpful: null });
    let conversationId: string | null = null;
    if (history?.userId) {
      const now = new Date().toISOString();
      const requestedId = typeof history.conversationId === "string" && /^[a-f0-9-]{36}$/i.test(history.conversationId) ? history.conversationId : null;
      const [, current] = await Promise.all([logWrite, requestedId ? repositories.chatHistory.findById(requestedId, history.userId) : Promise.resolve(null)]);
      conversationId = current?.id ?? randomUUID();
      const messages: ChatHistoryMessage[] = [
        { id: randomUUID(), role: "user" as const, at: now, text: recordedQuestion },
        { id: randomUUID(), role: "assistant" as const, at: now, answer, logId },
      ];
      await repositories.chatHistory.append({
        id: conversationId,
        userId: history.userId,
        title: current?.title ?? recordedQuestion.slice(0, 80),
        createdAt: current?.createdAt ?? now,
        updatedAt: now,
        messages,
      });
    } else await logWrite;
    return { ok: true, answer, logId, conversationId };
  },

  async history(userId: string, limit = 20): Promise<ChatConversationView[]> {
    return (await repositories.chatHistory.listByUser(userId, Math.min(30, Math.max(1, limit)))).map(({ userId: _owner, ...conversation }) => conversation);
  },

  async adminHistoryUser(actor: PublicUser, userId: string) {
    if (!actor.admin) throw new Error("Administrator access required.");
    const user = await repositories.users.findById(userId);
    if (!user) return null;
    await repositories.audit.append({
      id: randomUUID(), at: new Date().toISOString(), actorId: actor.id, actorEmail: actor.email,
      programId: userId, targetType: "user", action: "read", changes: [],
    });
    return { id: user.id, name: user.name, email: user.email };
  },

  adminUsers(search: string, page: number) {
    return repositories.chatHistory.listUsers(search, 30, (page - 1) * 30);
  },

  adminHistory(userId: string, page: number) {
    return repositories.chatHistory.listByUser(userId, 11, (page - 1) * 10);
  },

  adminUserSummary(userId: string) {
    return repositories.chatHistory.summarizeUser(userId);
  },

  renameHistory(userId: string, conversationId: string, title: string) {
    return repositories.chatHistory.rename(conversationId, userId, title);
  },

  deleteHistory(userId: string, conversationId: string) {
    return repositories.chatHistory.delete(conversationId, userId);
  },

  deleteAllHistory(userId: string) {
    return repositories.chatHistory.deleteAllByUser(userId);
  },

  feedback(logId: string, helpful: boolean) {
    return repositories.chatLogs.setHelpful(logId, helpful);
  },

  kbStats() {
    return repositories.chatbotKb.getStats();
  },

  syncKb() {
    return repositories.chatbotKb.syncFromSystemCatalog();
  },

  async stats(limit = 200) {
    const logs = await repositories.chatLogs.list(limit);
    const count = (f: (l: (typeof logs)[number]) => boolean) => logs.filter(f).length;
    return {
      total: logs.length,
      answered: count((l) => l.kind === "answer"),
      refused: count((l) => l.kind === "refusal"),
      unknown: count((l) => l.kind === "unknown" || l.kind === "clarify"),
      negative: count((l) => l.helpful === false),
      positive: count((l) => l.helpful === true),
      byIntent: Object.entries(
        logs.reduce<Record<string, number>>((acc, l) => ((acc[l.intent] = (acc[l.intent] ?? 0) + 1), acc), {}),
      ).sort((a, b) => b[1] - a[1]),
      needsReview: logs.filter((l) => l.kind === "unknown" || l.kind === "clarify" || l.helpful === false).slice(0, 50),
      recent: logs.slice(0, 20),
    };
  },
};
