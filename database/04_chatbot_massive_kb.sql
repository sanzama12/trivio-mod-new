-- ============================================================================
-- TRIOVO DEDICATED CHATBOT KNOWLEDGE DATABASE (SCHEMA: trovio_chatbot)
-- Kho cơ sở dữ liệu chuyên biệt khổng lồ cho Trợ lý Tuyển sinh & Hướng nghiệp:
--   1. trovio_chatbot.kb_entries       — Bách khoa tri thức trường, ngành, tổ hợp, quy chế, so sánh cặp ngành & lộ trình nghề nghiệp
--   2. trovio_chatbot.entity_lexicon   — Từ điển nhận diện thực thể (mã trường, tên viết tắt, mã ngành 7 số, từ đồng nghĩa)
--   3. trovio_chatbot.domain_rules     — Bộ quy tắc chuyên môn & ranh giới định tuyến (Hệ thống vs AI ngoài)
--   4. trovio_chatbot.ai_answer_cache  — Bộ nhớ đệm câu trả lời tư vấn sâu đã qua kiểm định
-- ============================================================================

CREATE SCHEMA IF NOT EXISTS trovio_chatbot;

CREATE TABLE IF NOT EXISTS trovio_chatbot.kb_entries (
  id                TEXT PRIMARY KEY,
  category          TEXT NOT NULL CHECK (
    category IN (
      'school_profile',
      'major_profile',
      'major_comparison',
      'admission_policy',
      'exam_combo',
      'group_overview',
      'career_roadmap',
      'study_skills',
      'tuition_scholarship',
      'riasec_guide'
    )
  ),
  entity_kind       TEXT CHECK (entity_kind IN ('school', 'major', 'combo', 'group', 'policy')),
  entity_id         TEXT,
  title             TEXT NOT NULL,
  question_patterns TEXT[] NOT NULL DEFAULT '{}',
  keywords          TEXT[] NOT NULL DEFAULT '{}',
  answer_summary    TEXT NOT NULL,
  structured_facts  JSONB NOT NULL DEFAULT '{}'::jsonb,
  source_label      TEXT,
  source_href       TEXT,
  priority          SMALLINT NOT NULL DEFAULT 5,
  enabled           BOOLEAN NOT NULL DEFAULT TRUE,
  hits              INTEGER NOT NULL DEFAULT 0,
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_chatbot_kb_category
  ON trovio_chatbot.kb_entries (category) WHERE enabled = TRUE;

CREATE INDEX IF NOT EXISTS idx_chatbot_kb_entity
  ON trovio_chatbot.kb_entries (entity_kind, entity_id) WHERE enabled = TRUE;

CREATE INDEX IF NOT EXISTS idx_chatbot_kb_keywords_gin
  ON trovio_chatbot.kb_entries USING GIN (keywords);

CREATE INDEX IF NOT EXISTS idx_chatbot_kb_patterns_gin
  ON trovio_chatbot.kb_entries USING GIN (question_patterns);

CREATE TABLE IF NOT EXISTS trovio_chatbot.entity_lexicon (
  alias_norm  TEXT NOT NULL,
  alias_raw   TEXT NOT NULL,
  entity_kind TEXT NOT NULL CHECK (entity_kind IN ('school', 'major', 'combo', 'group')),
  entity_id   TEXT NOT NULL,
  weight      SMALLINT NOT NULL DEFAULT 5,
  PRIMARY KEY (alias_norm, entity_kind, entity_id)
);

CREATE INDEX IF NOT EXISTS idx_chatbot_lexicon_alias
  ON trovio_chatbot.entity_lexicon (alias_norm);

CREATE TABLE IF NOT EXISTS trovio_chatbot.domain_rules (
  rule_code          TEXT PRIMARY KEY,
  tier               TEXT NOT NULL CHECK (
    tier IN ('safety_refusal', 'system_strict', 'deep_domain_ai', 'scope_boundary')
  ),
  title              TEXT NOT NULL,
  trigger_keywords   TEXT[] NOT NULL DEFAULT '{}',
  system_instruction TEXT NOT NULL,
  priority           SMALLINT NOT NULL DEFAULT 5,
  enabled            BOOLEAN NOT NULL DEFAULT TRUE,
  updated_at         TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS trovio_chatbot.ai_answer_cache (
  cache_key           TEXT PRIMARY KEY,
  normalized_question TEXT NOT NULL,
  major_id            TEXT,
  school_id           TEXT,
  answer_text         TEXT NOT NULL,
  sources             JSONB NOT NULL DEFAULT '[]'::jsonb,
  hits                INTEGER NOT NULL DEFAULT 1,
  created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  expires_at          TIMESTAMPTZ NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_chatbot_ai_cache_expires
  ON trovio_chatbot.ai_answer_cache (expires_at);
