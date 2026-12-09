-- JABZEN AI — Phase 6 Migration 0007: Semantic Memory, Hybrid Retrieval & Consent Proposals
-- Non-destructive, idempotent schema extension on existing `memory_records`.
-- Preserves all Phase 4 & Phase 5 tables, RLS isolation, and existing indexes.

-- 1. Extend memory_category enum with Phase 6 communication, workflow, team, and behavioural scopes
ALTER TYPE public.memory_category ADD VALUE IF NOT EXISTS 'communication';
ALTER TYPE public.memory_category ADD VALUE IF NOT EXISTS 'workflow';
ALTER TYPE public.memory_category ADD VALUE IF NOT EXISTS 'team';
ALTER TYPE public.memory_category ADD VALUE IF NOT EXISTS 'behavioural';

-- 2. Extend public.memory_records with importance, provenance, embedding tracking & full-text index
ALTER TABLE public.memory_records
  ADD COLUMN IF NOT EXISTS importance smallint NOT NULL DEFAULT 3
    CHECK (importance BETWEEN 1 AND 5);

ALTER TABLE public.memory_records
  ADD COLUMN IF NOT EXISTS embedding_status text NOT NULL DEFAULT 'pending'
    CHECK (embedding_status IN ('pending', 'indexed', 'failed', 'lexical_only'));

ALTER TABLE public.memory_records
  ADD COLUMN IF NOT EXISTS embedding_provider text;

ALTER TABLE public.memory_records
  ADD COLUMN IF NOT EXISTS embedding_model text;

ALTER TABLE public.memory_records
  ADD COLUMN IF NOT EXISTS embedding_dimension smallint
    CHECK (embedding_dimension IS NULL OR embedding_dimension > 0);

ALTER TABLE public.memory_records
  ADD COLUMN IF NOT EXISTS embedding_error text;

ALTER TABLE public.memory_records
  ADD COLUMN IF NOT EXISTS content_hash text;

ALTER TABLE public.memory_records
  ADD COLUMN IF NOT EXISTS last_retrieved_at timestamptz;

ALTER TABLE public.memory_records
  ADD COLUMN IF NOT EXISTS retrieval_count integer NOT NULL DEFAULT 0;

ALTER TABLE public.memory_records
  ADD COLUMN IF NOT EXISTS source_conversation_id uuid
    REFERENCES public.conversations(id) ON DELETE SET NULL;

ALTER TABLE public.memory_records
  ADD COLUMN IF NOT EXISTS search_vector tsvector
    GENERATED ALWAYS AS (
      setweight(to_tsvector('simple', coalesce(title, '')), 'A') ||
      setweight(to_tsvector('simple', coalesce(content, '')), 'B')
    ) STORED;

-- 3. Semantic (pgvector HNSW), lexical (GIN), and covering FK/lookup indexes
CREATE INDEX IF NOT EXISTS idx_memory_embedding_hnsw
  ON public.memory_records
  USING hnsw (embedding extensions.vector_cosine_ops);

CREATE INDEX IF NOT EXISTS idx_memory_search_vector
  ON public.memory_records
  USING gin (search_vector);

CREATE INDEX IF NOT EXISTS idx_memory_source_conv
  ON public.memory_records (source_conversation_id);

CREATE INDEX IF NOT EXISTS idx_memory_ws_status_updated
  ON public.memory_records (workspace_id, confirmation_status, updated_at DESC);

CREATE INDEX IF NOT EXISTS idx_memory_ws_embed_status
  ON public.memory_records (workspace_id, embedding_status);

-- 4. Consent-gated Memory Proposals table (Observe -> Identify -> Propose -> Confirm -> Store)
CREATE TABLE IF NOT EXISTS public.memory_proposals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  source_conversation_id uuid REFERENCES public.conversations(id) ON DELETE SET NULL,
  category public.memory_category NOT NULL,
  title text NOT NULL,
  content text NOT NULL,
  rationale text,
  importance smallint NOT NULL DEFAULT 3 CHECK (importance BETWEEN 1 AND 5),
  confidence numeric(3, 2) NOT NULL DEFAULT 0.75 CHECK (confidence BETWEEN 0 AND 1),
  status text NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'approved', 'rejected', 'superseded')),
  approved_memory_id uuid REFERENCES public.memory_records(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  resolved_at timestamptz
);

CREATE INDEX IF NOT EXISTS idx_memory_proposals_ws_status
  ON public.memory_proposals (workspace_id, status, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_memory_proposals_user
  ON public.memory_proposals (user_id);

CREATE INDEX IF NOT EXISTS idx_memory_proposals_source_conv
  ON public.memory_proposals (source_conversation_id);

CREATE INDEX IF NOT EXISTS idx_memory_proposals_approved_mem
  ON public.memory_proposals (approved_memory_id);

ALTER TABLE public.memory_proposals ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.memory_proposals FROM PUBLIC, anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.memory_proposals TO authenticated;

DROP POLICY IF EXISTS "memory_proposals_select_own" ON public.memory_proposals;
CREATE POLICY "memory_proposals_select_own" ON public.memory_proposals
  FOR SELECT TO authenticated
  USING (
    user_id = (select auth.uid())
    AND private.is_workspace_member(workspace_id)
  );

DROP POLICY IF EXISTS "memory_proposals_insert_own" ON public.memory_proposals;
CREATE POLICY "memory_proposals_insert_own" ON public.memory_proposals
  FOR INSERT TO authenticated
  WITH CHECK (
    user_id = (select auth.uid())
    AND private.is_workspace_member(workspace_id)
  );

DROP POLICY IF EXISTS "memory_proposals_update_own" ON public.memory_proposals;
CREATE POLICY "memory_proposals_update_own" ON public.memory_proposals
  FOR UPDATE TO authenticated
  USING (
    user_id = (select auth.uid())
    AND private.is_workspace_member(workspace_id)
  )
  WITH CHECK (
    user_id = (select auth.uid())
    AND private.is_workspace_member(workspace_id)
  );

DROP POLICY IF EXISTS "memory_proposals_delete_own" ON public.memory_proposals;
CREATE POLICY "memory_proposals_delete_own" ON public.memory_proposals
  FOR DELETE TO authenticated
  USING (
    user_id = (select auth.uid())
    AND private.is_workspace_member(workspace_id)
  );

-- 5. SECURITY INVOKER Hybrid Retrieval RPC (semantic cosine + full-text + importance + recency + confirmed priority)
-- Runs with caller RLS enforced automatically; never mixes incompatible embedding models.
CREATE OR REPLACE FUNCTION public.search_memories_hybrid(
  p_workspace_id uuid,
  p_query_text text DEFAULT '',
  p_query_embedding extensions.vector(768) DEFAULT NULL,
  p_embedding_model text DEFAULT NULL,
  p_category text DEFAULT NULL,
  p_match_count integer DEFAULT 8,
  p_min_similarity double precision DEFAULT 0.35
)
RETURNS TABLE (
  id uuid,
  workspace_id uuid,
  owner_id uuid,
  category public.memory_category,
  title text,
  content text,
  source text,
  confidence numeric,
  confirmation_status public.confirmation_status,
  visibility public.visibility_scope,
  retention_policy public.retention_policy,
  importance smallint,
  embedding_status text,
  embedding_provider text,
  embedding_model text,
  source_conversation_id uuid,
  last_retrieved_at timestamptz,
  retrieval_count integer,
  created_at timestamptz,
  updated_at timestamptz,
  semantic_similarity double precision,
  lexical_score double precision,
  combined_score double precision
)
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = ''
AS $$
  WITH query_ctx AS (
    SELECT plainto_tsquery('simple', nullif(trim(coalesce(p_query_text, '')), '')) AS tsq
  ),
  scored AS (
    SELECT
      m.id,
      m.workspace_id,
      m.owner_id,
      m.category,
      m.title,
      m.content,
      m.source,
      m.confidence,
      m.confirmation_status,
      m.visibility,
      m.retention_policy,
      m.importance,
      m.embedding_status,
      m.embedding_provider,
      m.embedding_model,
      m.source_conversation_id,
      m.last_retrieved_at,
      m.retrieval_count,
      m.created_at,
      m.updated_at,
      CASE
        WHEN p_query_embedding IS NOT NULL
          AND m.embedding IS NOT NULL
          AND (p_embedding_model IS NULL OR m.embedding_model IS NULL OR m.embedding_model = p_embedding_model)
        THEN 1.0 - (m.embedding OPERATOR(extensions.<=>) p_query_embedding)
        ELSE 0.0
      END AS semantic_similarity,
      CASE
        WHEN q.tsq IS NOT NULL THEN coalesce(ts_rank_cd(m.search_vector, q.tsq), 0.0)::double precision
        ELSE 0.0
      END AS lexical_score
    FROM public.memory_records m
    CROSS JOIN query_ctx q
    WHERE m.workspace_id = p_workspace_id
      AND m.confirmation_status <> 'rejected'::public.confirmation_status
      AND (m.expires_at IS NULL OR m.expires_at > now())
      AND (p_category IS NULL OR m.category::text = p_category)
  )
  SELECT
    s.id,
    s.workspace_id,
    s.owner_id,
    s.category,
    s.title,
    s.content,
    s.source,
    s.confidence,
    s.confirmation_status,
    s.visibility,
    s.retention_policy,
    s.importance,
    s.embedding_status,
    s.embedding_provider,
    s.embedding_model,
    s.source_conversation_id,
    s.last_retrieved_at,
    s.retrieval_count,
    s.created_at,
    s.updated_at,
    s.semantic_similarity,
    s.lexical_score,
    (
      (s.semantic_similarity * 0.62) +
      (least(s.lexical_score, 2.0) * 0.16) +
      (CASE WHEN s.confirmation_status = 'confirmed'::public.confirmation_status THEN 0.12 ELSE 0.0 END) +
      (((coalesce(s.importance, 3)::double precision) / 5.0) * 0.06) +
      (0.04 / (1.0 + greatest(extract(epoch FROM (now() - s.updated_at)) / 86400.0, 0.0) / 30.0))
    ) AS combined_score
  FROM scored s
  WHERE
    (
      p_query_embedding IS NULL
      AND nullif(trim(coalesce(p_query_text, '')), '') IS NULL
    )
    OR (s.semantic_similarity >= p_min_similarity)
    OR (s.lexical_score > 0.0)
  ORDER BY combined_score DESC, s.updated_at DESC
  LIMIT GREATEST(1, LEAST(coalesce(p_match_count, 8), 25));
$$;

REVOKE ALL ON FUNCTION public.search_memories_hybrid(uuid, text, extensions.vector, text, text, integer, double precision) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.search_memories_hybrid(uuid, text, extensions.vector, text, text, integer, double precision) TO authenticated;

-- 6. SECURITY INVOKER retrieval tracking helper (updates last_retrieved_at for owner rows only)
CREATE OR REPLACE FUNCTION public.mark_memories_retrieved(
  p_workspace_id uuid,
  p_memory_ids uuid[]
)
RETURNS integer
LANGUAGE plpgsql
VOLATILE
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_updated integer := 0;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  IF p_memory_ids IS NULL OR cardinality(p_memory_ids) = 0 THEN
    RETURN 0;
  END IF;

  UPDATE public.memory_records m
  SET
    last_retrieved_at = now(),
    retrieval_count = coalesce(m.retrieval_count, 0) + 1
  WHERE m.workspace_id = p_workspace_id
    AND m.owner_id = v_uid
    AND m.id = ANY(p_memory_ids);

  GET DIAGNOSTICS v_updated = ROW_COUNT;
  RETURN v_updated;
END;
$$;

REVOKE ALL ON FUNCTION public.mark_memories_retrieved(uuid, uuid[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.mark_memories_retrieved(uuid, uuid[]) TO authenticated;
