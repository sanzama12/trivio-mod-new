import { createHash } from "node:crypto";
import { chatbotQuery } from "@database/chatbot-db";
import {
  CURATED_DOMAIN_RULES,
  CURATED_ENCYCLOPEDIA_ENTRIES,
  ensureChatbotDatabaseSchema,
  syncMassiveChatbotDatabase,
  type ChatbotDomainRuleRow,
  type ChatbotKbCategory,
} from "@database/chatbot-kb-seed";
import type { ChatSource } from "@/domain/chat";
import { normalizeVi } from "@/lib/text";

export interface ChatbotKbRecord {
  id: string;
  category: ChatbotKbCategory;
  entityKind: string | null;
  entityId: string | null;
  title: string;
  questionPatterns: string[];
  keywords: string[];
  answerSummary: string;
  structuredFacts: Record<string, unknown>;
  sourceLabel: string | null;
  sourceHref: string | null;
  priority: number;
  hits: number;
}

export interface ChatbotLexiconEntry {
  aliasNorm: string;
  aliasRaw: string;
  entityKind: "school" | "major" | "combo" | "group";
  entityId: string;
  weight: number;
}

export interface ChatbotDbStats {
  initialized: boolean;
  kbEntries: number;
  lexiconEntries: number;
  domainRules: number;
  cachedAnswers: number;
  byCategory: Array<{ category: string; count: number }>;
}

interface ChatbotRamSnapshot {
  loadedAt: number;
  entries: ChatbotKbRecord[];
  byEntity: Map<string, ChatbotKbRecord>;
  lexicon: ChatbotLexiconEntry[];
  rules: ChatbotDomainRuleRow[];
}

const SNAPSHOT_TTL_MS = 2 * 60 * 1000;
const AI_CACHE_TTL_DAYS = 7;

let ramSnapshot: ChatbotRamSnapshot | null = null;
let loadingPromise: Promise<ChatbotRamSnapshot> | null = null;

export function invalidateChatbotKbCache(): void {
  ramSnapshot = null;
  loadingPromise = null;
}

const norm = (s: string) =>
  ` ${normalizeVi(s)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim()} `;

function buildFallbackSnapshot(): ChatbotRamSnapshot {
  const entries: ChatbotKbRecord[] = CURATED_ENCYCLOPEDIA_ENTRIES.map((row) => ({
    ...row,
    hits: 0,
  }));
  const byEntity = new Map<string, ChatbotKbRecord>();
  for (const e of entries) {
    if (e.entityKind && e.entityId) {
      byEntity.set(`${e.entityKind}:${e.entityId}`, e);
    }
  }
  return {
    loadedAt: Date.now(),
    entries,
    byEntity,
    lexicon: [],
    rules: CURATED_DOMAIN_RULES,
  };
}

async function readChatbotBundleOnce() {
  const [bundle] = await chatbotQuery<{
    entries: Array<{
      id: string;
      category: ChatbotKbCategory;
      entityKind: string | null;
      entityId: string | null;
      title: string;
      questionPatterns: string[] | null;
      keywords: string[] | null;
      answerSummary: string;
      structuredFacts: Record<string, unknown> | null;
      sourceLabel: string | null;
      sourceHref: string | null;
      priority: number;
      hits: number;
    }>;
    lexicon: ChatbotLexiconEntry[];
    rules: ChatbotDomainRuleRow[];
  }>(`
    SELECT
      COALESCE((
        SELECT json_agg(e ORDER BY e.priority DESC, e.id ASC)
        FROM (
          SELECT
            ma AS id,
            danh_muc AS category,
            loai_thuc_the AS "entityKind",
            ma_thuc_the AS "entityId",
            tieu_de AS title,
            mau_cau_hoi AS "questionPatterns",
            tu_khoa AS keywords,
            noi_dung_tra_loi AS "answerSummary",
            du_lieu_cau_truc AS "structuredFacts",
            ten_nguon AS "sourceLabel",
            duong_dan_nguon AS "sourceHref",
            do_uu_tien::int AS priority,
            luot_truy_cap::int AS hits
          FROM trovio_chatbot.kho_tri_thuc
          WHERE kich_hoat = TRUE
        ) e
      ), '[]'::json) AS entries,
      COALESCE((
        SELECT json_agg(l ORDER BY char_length(l."aliasNorm") DESC, l.weight DESC)
        FROM (
          SELECT
            ten_goi_chuan_hoa AS "aliasNorm",
            ten_goi_goc AS "aliasRaw",
            loai_thuc_the AS "entityKind",
            ma_thuc_the AS "entityId",
            trong_so::int AS weight
          FROM trovio_chatbot.tu_dien_thuc_the
        ) l
      ), '[]'::json) AS lexicon,
      COALESCE((
        SELECT json_agg(r ORDER BY r.priority DESC, r."ruleCode" ASC)
        FROM (
          SELECT
            ma_quy_tac AS "ruleCode",
            cap_do AS tier,
            tieu_de AS title,
            tu_khoa_kich_hoat AS "triggerKeywords",
            chi_dan_he_thong AS "systemInstruction",
            do_uu_tien::int AS priority
          FROM trovio_chatbot.quy_tac_chuyen_mon
          WHERE kich_hoat = TRUE
        ) r
      ), '[]'::json) AS rules
  `);
  return {
    entryRows: bundle?.entries ?? [],
    lexiconRows: bundle?.lexicon ?? [],
    ruleRows: bundle?.rules ?? [],
  };
}

async function fetchSnapshotFromDb(): Promise<ChatbotRamSnapshot> {
  // Đọc toàn bộ kho tri thức Chatbot trong đúng 1 round-trip CTE duy nhất; chỉ chạy DDL/seed khi bảng trống hoặc chưa khởi tạo.
  let loaded: Awaited<ReturnType<typeof readChatbotBundleOnce>>;
  try {
    loaded = await readChatbotBundleOnce();
  } catch (err) {
    const code = (err as { code?: string } | null)?.code;
    if (code !== "42P01" && code !== "3F000") throw err;
    await ensureChatbotDatabaseSchema();
    await syncMassiveChatbotDatabase();
    loaded = await readChatbotBundleOnce();
  }

  if (loaded.entryRows.length === 0) {
    await syncMassiveChatbotDatabase();
    loaded = await readChatbotBundleOnce();
  }

  const { entryRows, lexiconRows, ruleRows } = loaded;

  const entries: ChatbotKbRecord[] = entryRows.map((r) => ({
    ...r,
    questionPatterns: r.questionPatterns ?? [],
    keywords: r.keywords ?? [],
    structuredFacts: r.structuredFacts ?? {},
  }));

  const byEntity = new Map<string, ChatbotKbRecord>();
  for (const e of entries) {
    if (e.entityKind && e.entityId) {
      byEntity.set(`${e.entityKind}:${e.entityId}`, e);
    }
  }

  return {
    loadedAt: Date.now(),
    entries,
    byEntity,
    lexicon: lexiconRows,
    rules: ruleRows.length > 0 ? ruleRows : CURATED_DOMAIN_RULES,
  };
}

async function getSnapshot(): Promise<ChatbotRamSnapshot> {
  if (ramSnapshot && Date.now() - ramSnapshot.loadedAt < SNAPSHOT_TTL_MS) {
    return ramSnapshot;
  }
  if (loadingPromise) return loadingPromise;

  const task = fetchSnapshotFromDb()
    .then((snap) => {
      ramSnapshot = snap;
      return snap;
    })
    .catch(() => {
      const fallback = buildFallbackSnapshot();
      ramSnapshot = fallback;
      return fallback;
    })
    .finally(() => {
      if (loadingPromise === task) loadingPromise = null;
    });

  loadingPromise = task;
  return ramSnapshot ?? task;
}

function buildCacheKey(normalizedQuestion: string, majorId?: string | null, schoolId?: string | null): string {
  return createHash("sha256")
    .update(`${normalizedQuestion.trim()}|m:${majorId ?? ""}|s:${schoolId ?? ""}`)
    .digest("hex");
}

export const postgresChatbotKbRepository = {
  invalidateCache(): void {
    ramSnapshot = null;
    loadingPromise = null;
  },

  async syncFromSystemCatalog(): Promise<{ kbCount: number; lexiconCount: number; ruleCount: number }> {
    const res = await syncMassiveChatbotDatabase();
    this.invalidateCache();
    return res;
  },

  async listLexicon(): Promise<ChatbotLexiconEntry[]> {
    const snap = await getSnapshot();
    return snap.lexicon;
  },

  async listDomainRules(): Promise<ChatbotDomainRuleRow[]> {
    const snap = await getSnapshot();
    return snap.rules;
  },

  async getEntityEntry(entityKind: "school" | "major" | "combo" | "group", entityId: string): Promise<ChatbotKbRecord | null> {
    const snap = await getSnapshot();
    return snap.byEntity.get(`${entityKind}:${entityId}`) ?? null;
  },

  /**
   * Truy vấn Kho Tri Thức Chuyên Đề (`major_comparison`, `admission_policy`, `tuition_scholarship`, `career_roadmap`, `riasec_guide`, `study_skills`).
   * Chấm điểm theo độ khớp cụm câu hỏi chuẩn hoá + tổ hợp từ khoá chuyên ngành.
   */
  async findBestTopicMatch(question: string): Promise<{ entry: ChatbotKbRecord; score: number } | null> {
    const snap = await getSnapshot();
    const q = norm(question);
    const qTokens = new Set(q.trim().split(" ").filter((w) => w.length >= 3));
    if (qTokens.size === 0) return null;

    let best: { entry: ChatbotKbRecord; score: number } | null = null;

    for (const entry of snap.entries) {
      // Hồ sơ đơn lẻ của trường/ngành đã có bộ trả lời cấu trúc riêng xử lý chi tiết theo từng intent
      if (entry.category === "school_profile" || entry.category === "major_profile") continue;

      let score = 0;
      for (const pat of entry.questionPatterns) {
        if (!pat) continue;
        if (q.includes(` ${pat} `)) {
          score += 14 + pat.split(" ").length * 2;
        } else {
          const patWords = pat.split(" ").filter((w) => w.length >= 3);
          const hitCount = patWords.filter((w) => qTokens.has(w)).length;
          if (patWords.length >= 3 && hitCount / patWords.length >= 0.75) {
            score += 9 + hitCount;
          }
        }
      }

      let matchedKw = 0;
      for (const kw of entry.keywords) {
        if (!kw || kw.length < 2) continue;
        if (q.includes(` ${kw} `)) {
          matchedKw++;
          score += 3 + Math.min(4, kw.split(" ").length);
        }
      }

      // Bài so sánh cặp ngành cần ít nhất 2 từ khoá khớp để không bắt nhầm câu hỏi 1 ngành đơn lẻ
      if (entry.category === "major_comparison" && matchedKw < 2 && score < 14) {
        continue;
      }

      score += Math.floor(entry.priority / 3);
      if (score >= 10 && (!best || score > best.score)) {
        best = { entry, score };
      }
    }

    if (best) {
      void chatbotQuery(`UPDATE trovio_chatbot.kho_tri_thuc SET luot_truy_cap = luot_truy_cap + 1 WHERE ma = $1`, [best.entry.id]).catch(
        () => undefined,
      );
    }

    return best;
  },

  /**
   * Thu thập gói ngữ cảnh sự thật đã xác minh từ `trovio_chatbot` để truyền vào AI ngoài khi trả lời câu nâng cao.
   */
  async buildGroundedContextForAi(params: {
    question: string;
    majorIds?: string[];
    schoolIds?: string[];
  }): Promise<{ factsText: string; sources: ChatSource[] }> {
    const snap = await getSnapshot();
    const snippets: string[] = [];
    const sources: ChatSource[] = [];
    const seenHref = new Set<string>();

    const addEntry = (entry: ChatbotKbRecord | undefined | null) => {
      if (!entry) return;
      const factsJson = Object.keys(entry.structuredFacts).length
        ? ` | Dữ liệu hệ thống: ${JSON.stringify(entry.structuredFacts)}`
        : "";
      snippets.push(`• [${entry.title}]: ${entry.answerSummary}${factsJson}`);
      if (entry.sourceHref && entry.sourceLabel && !seenHref.has(entry.sourceHref)) {
        seenHref.add(entry.sourceHref);
        sources.push({
          label: entry.sourceLabel,
          href: entry.sourceHref,
          external: entry.sourceHref.startsWith("https://"),
        });
      }
    };

    for (const mid of (params.majorIds ?? []).slice(0, 3)) {
      addEntry(snap.byEntity.get(`major:${mid}`));
    }
    for (const sid of (params.schoolIds ?? []).slice(0, 3)) {
      addEntry(snap.byEntity.get(`school:${sid}`));
    }

    const topicMatch = await this.findBestTopicMatch(params.question);
    if (topicMatch) {
      addEntry(topicMatch.entry);
    }

    return {
      factsText: snippets.slice(0, 5).join("\n"),
      sources: sources.slice(0, 4),
    };
  },

  async getCachedAiAnswer(
    normalizedQuestion: string,
    majorId?: string | null,
    schoolId?: string | null,
  ): Promise<{ answerText: string; sources: ChatSource[] } | null> {
    try {
      const key = buildCacheKey(normalizedQuestion, majorId, schoolId);
      const rows = await chatbotQuery<{ answerText: string; sources: ChatSource[] | null }>(
        `UPDATE trovio_chatbot.bo_nho_dem_ai
         SET luot_truy_cap = luot_truy_cap + 1
         WHERE khoa_dem = $1 AND ngay_het_han > NOW()
         RETURNING noi_dung_tra_loi AS "answerText", nguon_tham_khao AS sources`,
        [key],
      );
      if (!rows[0]) return null;
      return {
        answerText: rows[0].answerText,
        sources: Array.isArray(rows[0].sources) ? rows[0].sources : [],
      };
    } catch {
      return null;
    }
  },

  async saveCachedAiAnswer(input: {
    normalizedQuestion: string;
    majorId?: string | null;
    schoolId?: string | null;
    answerText: string;
    sources: ChatSource[];
  }): Promise<void> {
    try {
      const key = buildCacheKey(input.normalizedQuestion, input.majorId, input.schoolId);
      await chatbotQuery(
        `INSERT INTO trovio_chatbot.bo_nho_dem_ai (
           khoa_dem, cau_hoi_chuan_hoa, ma_nganh_id, ma_truong_id, noi_dung_tra_loi, nguon_tham_khao, luot_truy_cap, ngay_tao, ngay_het_han
         )
         VALUES ($1, $2, $3, $4, $5, $6::jsonb, 1, NOW(), NOW() + ($7 || ' days')::interval)
         ON CONFLICT (khoa_dem) DO UPDATE SET
           noi_dung_tra_loi = EXCLUDED.noi_dung_tra_loi,
           nguon_tham_khao = EXCLUDED.nguon_tham_khao,
           ngay_het_han = EXCLUDED.ngay_het_han`,
        [
          key,
          input.normalizedQuestion.slice(0, 500),
          input.majorId ?? null,
          input.schoolId ?? null,
          input.answerText,
          JSON.stringify(input.sources),
          String(AI_CACHE_TTL_DAYS),
        ],
      );
    } catch {
      // Cache là lớp tăng tốc tuỳ chọn; không làm gián đoạn phản hồi người dùng.
    }
  },

  async getStats(): Promise<ChatbotDbStats> {
    try {
      await getSnapshot();
      const [counts, categories] = await Promise.all([
        chatbotQuery<{
          kbEntries: number;
          lexiconEntries: number;
          domainRules: number;
          cachedAnswers: number;
        }>(
          `SELECT
             (SELECT COUNT(*)::int FROM trovio_chatbot.kho_tri_thuc WHERE kich_hoat = TRUE) AS "kbEntries",
             (SELECT COUNT(*)::int FROM trovio_chatbot.tu_dien_thuc_the) AS "lexiconEntries",
             (SELECT COUNT(*)::int FROM trovio_chatbot.quy_tac_chuyen_mon WHERE kich_hoat = TRUE) AS "domainRules",
             (SELECT COUNT(*)::int FROM trovio_chatbot.bo_nho_dem_ai WHERE ngay_het_han > NOW()) AS "cachedAnswers"`,
        ),
        chatbotQuery<{ category: string; count: number }>(
          `SELECT danh_muc AS category, COUNT(*)::int AS count
           FROM trovio_chatbot.kho_tri_thuc
           WHERE kich_hoat = TRUE
           GROUP BY danh_muc
           ORDER BY count DESC`,
        ),
      ]);

      return {
        initialized: true,
        kbEntries: counts[0]?.kbEntries ?? 0,
        lexiconEntries: counts[0]?.lexiconEntries ?? 0,
        domainRules: counts[0]?.domainRules ?? 0,
        cachedAnswers: counts[0]?.cachedAnswers ?? 0,
        byCategory: categories,
      };
    } catch {
      return {
        initialized: false,
        kbEntries: CURATED_ENCYCLOPEDIA_ENTRIES.length,
        lexiconEntries: 0,
        domainRules: CURATED_DOMAIN_RULES.length,
        cachedAnswers: 0,
        byCategory: [],
      };
    }
  },
};
