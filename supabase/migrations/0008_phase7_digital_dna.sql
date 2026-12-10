-- JABZEN AI — Phase 7 Migration 0008: Digital DNA Preferences, Experience Events & Evolution Registry
-- Non-destructive, idempotent schema extension reusing existing Phase 4-6 tables (`user_preferences`, `memory_proposals`, `audit_logs`).
-- Preserves all existing RLS isolation, security helpers, and indexes.

-- 1. Extend public.user_preferences with minimal Personality, Voice Persona, and Evolution Autonomy contracts
ALTER TABLE public.user_preferences
  ADD COLUMN IF NOT EXISTS communication_formality text NOT NULL DEFAULT 'balanced'
    CHECK (communication_formality IN ('casual', 'balanced', 'formal'));

ALTER TABLE public.user_preferences
  ADD COLUMN IF NOT EXISTS response_length text NOT NULL DEFAULT 'balanced'
    CHECK (response_length IN ('concise', 'balanced', 'detailed'));

ALTER TABLE public.user_preferences
  ADD COLUMN IF NOT EXISTS humor_level text NOT NULL DEFAULT 'subtle'
    CHECK (humor_level IN ('off', 'subtle', 'natural'));

ALTER TABLE public.user_preferences
  ADD COLUMN IF NOT EXISTS friendliness text NOT NULL DEFAULT 'warm'
    CHECK (friendliness IN ('direct', 'warm', 'supportive'));

ALTER TABLE public.user_preferences
  ADD COLUMN IF NOT EXISTS preferred_style text NOT NULL DEFAULT 'natural';

ALTER TABLE public.user_preferences
  ADD COLUMN IF NOT EXISTS voice_persona text NOT NULL DEFAULT 'neutral'
    CHECK (voice_persona IN ('neutral', 'female_warm', 'male_calm'));

ALTER TABLE public.user_preferences
  ADD COLUMN IF NOT EXISTS evolution_autonomy_level smallint NOT NULL DEFAULT 1
    CHECK (evolution_autonomy_level BETWEEN 0 AND 2);

-- 2. Structured Experience & Feedback Events (references conversations/messages without duplicating raw transcripts)
CREATE TABLE IF NOT EXISTS public.experience_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  conversation_id uuid REFERENCES public.conversations(id) ON DELETE SET NULL,
  message_id uuid REFERENCES public.conversation_messages(id) ON DELETE SET NULL,
  event_type text NOT NULL
    CHECK (event_type IN (
      'helpful',
      'unhelpful',
      'user_correction',
      'accepted_output',
      'rejected_output',
      'preference_confirmed',
      'task_outcome',
      'workflow_failure',
      'improvement_proposal',
      'validation_result'
    )),
  outcome text NOT NULL DEFAULT 'neutral'
    CHECK (outcome IN ('positive', 'negative', 'neutral', 'pending')),
  signal_summary text NOT NULL DEFAULT '',
  evidence jsonb NOT NULL DEFAULT '{}'::jsonb,
  consent_granted boolean NOT NULL DEFAULT true,
  retention_policy public.retention_policy NOT NULL DEFAULT 'temporary_90d',
  evaluation_status text NOT NULL DEFAULT 'pending'
    CHECK (evaluation_status IN ('pending', 'reviewed', 'promoted', 'dismissed')),
  dedup_key text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_experience_events_dedup
  ON public.experience_events (user_id, workspace_id, event_type, dedup_key)
  WHERE dedup_key IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_experience_events_ws_created
  ON public.experience_events (workspace_id, user_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_experience_events_conv
  ON public.experience_events (conversation_id);

CREATE INDEX IF NOT EXISTS idx_experience_events_msg
  ON public.experience_events (message_id);

ALTER TABLE public.experience_events ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.experience_events FROM PUBLIC, anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.experience_events TO authenticated;

DROP POLICY IF EXISTS "experience_events_select_own" ON public.experience_events;
CREATE POLICY "experience_events_select_own" ON public.experience_events
  FOR SELECT TO authenticated
  USING (
    user_id = (select auth.uid())
    AND private.is_workspace_member(workspace_id)
  );

DROP POLICY IF EXISTS "experience_events_insert_own" ON public.experience_events;
CREATE POLICY "experience_events_insert_own" ON public.experience_events
  FOR INSERT TO authenticated
  WITH CHECK (
    user_id = (select auth.uid())
    AND private.is_workspace_member(workspace_id)
  );

DROP POLICY IF EXISTS "experience_events_update_own" ON public.experience_events;
CREATE POLICY "experience_events_update_own" ON public.experience_events
  FOR UPDATE TO authenticated
  USING (
    user_id = (select auth.uid())
    AND private.is_workspace_member(workspace_id)
  )
  WITH CHECK (
    user_id = (select auth.uid())
    AND private.is_workspace_member(workspace_id)
  );

DROP POLICY IF EXISTS "experience_events_delete_own" ON public.experience_events;
CREATE POLICY "experience_events_delete_own" ON public.experience_events
  FOR DELETE TO authenticated
  USING (
    user_id = (select auth.uid())
    AND private.is_workspace_member(workspace_id)
  );

-- 3. Evolution Registry & Versioned Policy Proposals (never permitted to mutate Core DNA or Safety DNA)
CREATE TABLE IF NOT EXISTS public.evolution_proposals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  source_experience_id uuid REFERENCES public.experience_events(id) ON DELETE SET NULL,
  constitution_version text NOT NULL DEFAULT '1.0.0',
  version_tag text NOT NULL,
  previous_version_id uuid REFERENCES public.evolution_proposals(id) ON DELETE SET NULL,
  title text NOT NULL,
  problem_observed text NOT NULL,
  supporting_evidence text NOT NULL,
  proposed_change text NOT NULL,
  affected_capabilities text[] NOT NULL DEFAULT ARRAY['behavioural_dna'],
  expected_benefit text NOT NULL,
  potential_risks text NOT NULL DEFAULT 'Low risk reversible personalization change.',
  required_validation text NOT NULL DEFAULT 'Schema + precedence check + user confirmation.',
  requires_approval boolean NOT NULL DEFAULT true,
  autonomy_level smallint NOT NULL DEFAULT 2 CHECK (autonomy_level BETWEEN 0 AND 2),
  config_patch jsonb NOT NULL DEFAULT '{}'::jsonb
    CHECK (
      NOT (config_patch ? 'core_dna')
      AND NOT (config_patch ? 'safety_dna')
      AND NOT (config_patch ? 'permissions')
      AND NOT (config_patch ? 'disable_audit')
    ),
  previous_snapshot jsonb NOT NULL DEFAULT '{}'::jsonb,
  status text NOT NULL DEFAULT 'proposed'
    CHECK (status IN ('proposed', 'validated', 'active', 'rolled_back', 'rejected')),
  validation_notes text,
  rollback_reason text,
  created_at timestamptz NOT NULL DEFAULT now(),
  activated_at timestamptz,
  rolled_back_at timestamptz
);

CREATE INDEX IF NOT EXISTS idx_evolution_proposals_ws_status
  ON public.evolution_proposals (workspace_id, user_id, status, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_evolution_proposals_user
  ON public.evolution_proposals (user_id);

CREATE INDEX IF NOT EXISTS idx_evolution_proposals_source_exp
  ON public.evolution_proposals (source_experience_id);

CREATE INDEX IF NOT EXISTS idx_evolution_proposals_prev_ver
  ON public.evolution_proposals (previous_version_id);

ALTER TABLE public.evolution_proposals ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.evolution_proposals FROM PUBLIC, anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.evolution_proposals TO authenticated;

DROP POLICY IF EXISTS "evolution_proposals_select_own" ON public.evolution_proposals;
CREATE POLICY "evolution_proposals_select_own" ON public.evolution_proposals
  FOR SELECT TO authenticated
  USING (
    user_id = (select auth.uid())
    AND private.is_workspace_member(workspace_id)
  );

DROP POLICY IF EXISTS "evolution_proposals_insert_own" ON public.evolution_proposals;
CREATE POLICY "evolution_proposals_insert_own" ON public.evolution_proposals
  FOR INSERT TO authenticated
  WITH CHECK (
    user_id = (select auth.uid())
    AND private.is_workspace_member(workspace_id)
  );

DROP POLICY IF EXISTS "evolution_proposals_update_own" ON public.evolution_proposals;
CREATE POLICY "evolution_proposals_update_own" ON public.evolution_proposals
  FOR UPDATE TO authenticated
  USING (
    user_id = (select auth.uid())
    AND private.is_workspace_member(workspace_id)
  )
  WITH CHECK (
    user_id = (select auth.uid())
    AND private.is_workspace_member(workspace_id)
  );

DROP POLICY IF EXISTS "evolution_proposals_delete_own" ON public.evolution_proposals;
CREATE POLICY "evolution_proposals_delete_own" ON public.evolution_proposals
  FOR DELETE TO authenticated
  USING (
    user_id = (select auth.uid())
    AND private.is_workspace_member(workspace_id)
  );

-- 4. Reproducible Evaluation Runs (stores synthetic/benchmark comparison metrics cleanly)
CREATE TABLE IF NOT EXISTS public.evaluation_runs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  constitution_version text NOT NULL,
  evolution_version_tag text,
  suite_name text NOT NULL DEFAULT 'phase7_baseline_vs_dna',
  baseline_score numeric(5, 4) NOT NULL CHECK (baseline_score BETWEEN 0 AND 1),
  post_change_score numeric(5, 4) NOT NULL CHECK (post_change_score BETWEEN 0 AND 1),
  metrics jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_evaluation_runs_ws_created
  ON public.evaluation_runs (workspace_id, user_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_evaluation_runs_user
  ON public.evaluation_runs (user_id);

ALTER TABLE public.evaluation_runs ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.evaluation_runs FROM PUBLIC, anon;
GRANT SELECT, INSERT, DELETE ON TABLE public.evaluation_runs TO authenticated;

DROP POLICY IF EXISTS "evaluation_runs_select_own" ON public.evaluation_runs;
CREATE POLICY "evaluation_runs_select_own" ON public.evaluation_runs
  FOR SELECT TO authenticated
  USING (
    user_id = (select auth.uid())
    AND private.is_workspace_member(workspace_id)
  );

DROP POLICY IF EXISTS "evaluation_runs_insert_own" ON public.evaluation_runs;
CREATE POLICY "evaluation_runs_insert_own" ON public.evaluation_runs
  FOR INSERT TO authenticated
  WITH CHECK (
    user_id = (select auth.uid())
    AND private.is_workspace_member(workspace_id)
  );

DROP POLICY IF EXISTS "evaluation_runs_delete_own" ON public.evaluation_runs;
CREATE POLICY "evaluation_runs_delete_own" ON public.evaluation_runs
  FOR DELETE TO authenticated
  USING (
    user_id = (select auth.uid())
    AND private.is_workspace_member(workspace_id)
  );
