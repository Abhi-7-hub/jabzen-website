-- JABZEN AI — Phase 4: Free-First Secure Intelligence Foundation
-- Target: Supabase Managed PostgreSQL 15+ with pgvector & Auth (RLS-enforced)
-- Zero personal information or hardcoded identities included.

-- 1. Extensions
CREATE EXTENSION IF NOT EXISTS "pgcrypto";
CREATE EXTENSION IF NOT EXISTS "vector";

-- 2. Enumerated Types
DO $$ BEGIN
  CREATE TYPE public.workspace_type AS ENUM ('personal', 'professional');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.member_role AS ENUM (
    'owner',
    'admin',
    'manager',
    'member',
    'client_approver',
    'viewer'
  );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.memory_category AS ENUM (
    'personal',
    'professional',
    'preference',
    'conversation',
    'project',
    'task',
    'goal',
    'routine',
    'relationship',
    'decision',
    'feedback',
    'confirmed_fact',
    'unconfirmed_info'
  );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.confirmation_status AS ENUM (
    'confirmed',
    'unconfirmed',
    'ai_inferred',
    'rejected'
  );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.retention_policy AS ENUM (
    'session',
    'temporary_30d',
    'temporary_90d',
    'persistent'
  );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.visibility_scope AS ENUM (
    'private',
    'workspace_team',
    'organization'
  );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.task_status AS ENUM (
    'todo',
    'in_progress',
    'blocked',
    'awaiting_approval',
    'completed',
    'cancelled'
  );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- 3. Core Identity & Organization Tables
CREATE TABLE IF NOT EXISTS public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  display_name text,
  avatar_url text,
  timezone text NOT NULL DEFAULT 'UTC',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.organizations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  slug text NOT NULL UNIQUE,
  owner_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  plan_tier text NOT NULL DEFAULT 'free',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.organization_memberships (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  role public.member_role NOT NULL DEFAULT 'member',
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (organization_id, user_id)
);

CREATE TABLE IF NOT EXISTS public.workspaces (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  slug text NOT NULL,
  type public.workspace_type NOT NULL DEFAULT 'personal',
  owner_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  organization_id uuid REFERENCES public.organizations(id) ON DELETE CASCADE,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (owner_id, slug)
);

CREATE TABLE IF NOT EXISTS public.teams (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  workspace_id uuid REFERENCES public.workspaces(id) ON DELETE SET NULL,
  name text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.team_memberships (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  team_id uuid NOT NULL REFERENCES public.teams(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  role public.member_role NOT NULL DEFAULT 'member',
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (team_id, user_id)
);

CREATE TABLE IF NOT EXISTS public.workspace_memberships (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  role public.member_role NOT NULL DEFAULT 'member',
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (workspace_id, user_id)
);

-- 4. Preferences, Consent, Integrations & Audit Logs
CREATE TABLE IF NOT EXISTS public.user_preferences (
  user_id uuid PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  preferred_language text NOT NULL DEFAULT 'auto',
  voice_enabled boolean NOT NULL DEFAULT false,
  autonomy_level smallint NOT NULL DEFAULT 2 CHECK (autonomy_level BETWEEN 1 AND 5),
  proactive_frequency text NOT NULL DEFAULT 'balanced',
  reduced_motion boolean NOT NULL DEFAULT false,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.consent_records (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  workspace_id uuid REFERENCES public.workspaces(id) ON DELETE CASCADE,
  consent_scope text NOT NULL, -- e.g., 'microphone', 'memory_personal', 'integration_gmail'
  granted boolean NOT NULL DEFAULT false,
  policy_version text NOT NULL DEFAULT '1.0',
  granted_at timestamptz,
  revoked_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.integration_permissions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  provider text NOT NULL, -- gmail, google_calendar, google_sheets, google_drive, whatsapp, instagram, facebook, linkedin, mobile_phone, etc.
  status text NOT NULL DEFAULT 'disconnected',
  allowed_scopes text[] NOT NULL DEFAULT '{}',
  autonomy_level smallint NOT NULL DEFAULT 2 CHECK (autonomy_level BETWEEN 1 AND 5),
  consent_id uuid REFERENCES public.consent_records(id) ON DELETE SET NULL,
  last_verified_at timestamptz,
  revoked_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (workspace_id, user_id, provider)
);

CREATE TABLE IF NOT EXISTS public.audit_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  organization_id uuid REFERENCES public.organizations(id) ON DELETE SET NULL,
  workspace_id uuid REFERENCES public.workspaces(id) ON DELETE SET NULL,
  action text NOT NULL,
  resource_type text NOT NULL,
  resource_id text,
  outcome text NOT NULL DEFAULT 'success',
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 5. Persistent Intelligence Memory & Work Tables
CREATE TABLE IF NOT EXISTS public.conversations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  title text,
  language_mode text NOT NULL DEFAULT 'auto',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.conversation_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id uuid NOT NULL REFERENCES public.conversations(id) ON DELETE CASCADE,
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  role text NOT NULL CHECK (role IN ('user', 'assistant', 'system')),
  content text NOT NULL,
  provider text,
  model text,
  token_usage jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.projects (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  organization_id uuid REFERENCES public.organizations(id) ON DELETE SET NULL,
  created_by uuid NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  owner_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  name text NOT NULL,
  purpose text,
  status text NOT NULL DEFAULT 'active',
  pause_reason text,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  last_activity_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.tasks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  project_id uuid REFERENCES public.projects(id) ON DELETE SET NULL,
  created_by uuid NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  assigned_to uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  title text NOT NULL,
  description text,
  status public.task_status NOT NULL DEFAULT 'todo',
  blocker_reason text,
  due_at timestamptz,
  verified_at timestamptz,
  verified_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  verification_evidence text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.goals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  owner_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  title text NOT NULL,
  horizon text,
  status text NOT NULL DEFAULT 'active',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.daily_routines (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  owner_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  title text NOT NULL,
  cadence text NOT NULL DEFAULT 'daily',
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.relationships (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  owner_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  contact_label text NOT NULL,
  relation_type text NOT NULL, -- family, friend, client, teammate, collaborator
  notes text,
  consent_id uuid REFERENCES public.consent_records(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.memory_records (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  organization_id uuid REFERENCES public.organizations(id) ON DELETE CASCADE,
  category public.memory_category NOT NULL,
  title text NOT NULL,
  content text NOT NULL,
  source text NOT NULL,
  confidence numeric(3, 2) NOT NULL DEFAULT 0.80 CHECK (confidence BETWEEN 0 AND 1),
  confirmation_status public.confirmation_status NOT NULL DEFAULT 'unconfirmed',
  visibility public.visibility_scope NOT NULL DEFAULT 'private',
  retention_policy public.retention_policy NOT NULL DEFAULT 'persistent',
  consent_id uuid REFERENCES public.consent_records(id) ON DELETE SET NULL,
  confirmed_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  confirmed_at timestamptz,
  expires_at timestamptz,
  embedding vector(768),
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- Indexes for tenant queries & future semantic retrieval
CREATE INDEX IF NOT EXISTS idx_workspaces_owner ON public.workspaces(owner_id);
CREATE INDEX IF NOT EXISTS idx_workspace_members_user ON public.workspace_memberships(user_id);
CREATE INDEX IF NOT EXISTS idx_tasks_workspace_status ON public.tasks(workspace_id, status);
CREATE INDEX IF NOT EXISTS idx_projects_workspace ON public.projects(workspace_id);
CREATE INDEX IF NOT EXISTS idx_memory_workspace_cat ON public.memory_records(workspace_id, category);
CREATE INDEX IF NOT EXISTS idx_memory_owner ON public.memory_records(owner_id);
CREATE INDEX IF NOT EXISTS idx_audit_logs_workspace ON public.audit_logs(workspace_id, created_at DESC);
-- Enable once populated with embeddings:
-- CREATE INDEX idx_memory_embedding_hnsw ON public.memory_records USING hnsw (embedding vector_cosine_ops);

-- 6. Helper Functions for Tenant Isolation & RBAC
CREATE OR REPLACE FUNCTION public.is_workspace_member(ws_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.workspaces w
    WHERE w.id = ws_id AND w.owner_id = auth.uid()
  ) OR EXISTS (
    SELECT 1 FROM public.workspace_memberships wm
    WHERE wm.workspace_id = ws_id AND wm.user_id = auth.uid()
  );
$$;

CREATE OR REPLACE FUNCTION public.has_workspace_role(ws_id uuid, allowed_roles public.member_role[])
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.workspaces w
    WHERE w.id = ws_id AND w.owner_id = auth.uid()
  ) OR EXISTS (
    SELECT 1 FROM public.workspace_memberships wm
    WHERE wm.workspace_id = ws_id
      AND wm.user_id = auth.uid()
      AND wm.role = ANY(allowed_roles)
  );
$$;

-- 7. Row-Level Security (RLS)
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.organizations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.organization_memberships ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.workspaces ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.teams ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.team_memberships ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.workspace_memberships ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_preferences ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.consent_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.integration_permissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.conversations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.conversation_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.projects ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tasks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.goals ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.daily_routines ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.relationships ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.memory_records ENABLE ROW LEVEL SECURITY;

-- Profiles: strict owner-only
CREATE POLICY "profiles_select_own" ON public.profiles FOR SELECT USING (id = auth.uid());
CREATE POLICY "profiles_update_own" ON public.profiles FOR UPDATE USING (id = auth.uid()) WITH CHECK (id = auth.uid());

-- Preferences & Consent: strict owner-only
CREATE POLICY "prefs_all_own" ON public.user_preferences FOR ALL USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());
CREATE POLICY "consent_all_own" ON public.consent_records FOR ALL USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());
CREATE POLICY "integrations_all_own" ON public.integration_permissions FOR ALL USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());

-- Organizations & Memberships
CREATE POLICY "orgs_select_member" ON public.organizations FOR SELECT USING (
  owner_id = auth.uid() OR EXISTS (
    SELECT 1 FROM public.organization_memberships om WHERE om.organization_id = id AND om.user_id = auth.uid()
  )
);
CREATE POLICY "orgs_insert_owner" ON public.organizations FOR INSERT WITH CHECK (owner_id = auth.uid());
CREATE POLICY "orgs_update_owner" ON public.organizations FOR UPDATE USING (owner_id = auth.uid()) WITH CHECK (owner_id = auth.uid());

CREATE POLICY "org_members_select" ON public.organization_memberships FOR SELECT USING (user_id = auth.uid());

-- Workspaces & Memberships
CREATE POLICY "workspaces_select_member" ON public.workspaces FOR SELECT USING (public.is_workspace_member(id));
CREATE POLICY "workspaces_insert_owner" ON public.workspaces FOR INSERT WITH CHECK (owner_id = auth.uid());
CREATE POLICY "workspaces_update_admin" ON public.workspaces FOR UPDATE USING (public.has_workspace_role(id, ARRAY['owner','admin']::public.member_role[]));
CREATE POLICY "workspaces_delete_owner" ON public.workspaces FOR DELETE USING (owner_id = auth.uid());

CREATE POLICY "ws_members_select" ON public.workspace_memberships FOR SELECT USING (public.is_workspace_member(workspace_id));
CREATE POLICY "ws_members_manage_admin" ON public.workspace_memberships FOR ALL USING (
  public.has_workspace_role(workspace_id, ARRAY['owner','admin']::public.member_role[])
) WITH CHECK (
  public.has_workspace_role(workspace_id, ARRAY['owner','admin']::public.member_role[])
);

-- Conversations & Messages: strictly scoped to owner + workspace membership
CREATE POLICY "conversations_member" ON public.conversations FOR ALL USING (
  user_id = auth.uid() AND public.is_workspace_member(workspace_id)
) WITH CHECK (
  user_id = auth.uid() AND public.is_workspace_member(workspace_id)
);

CREATE POLICY "conv_messages_member" ON public.conversation_messages FOR ALL USING (
  user_id = auth.uid() AND public.is_workspace_member(workspace_id)
) WITH CHECK (
  user_id = auth.uid() AND public.is_workspace_member(workspace_id)
);

-- Projects & Tasks: tenant isolated by workspace membership & role
CREATE POLICY "projects_select_member" ON public.projects FOR SELECT USING (public.is_workspace_member(workspace_id));
CREATE POLICY "projects_write_editor" ON public.projects FOR ALL USING (
  public.has_workspace_role(workspace_id, ARRAY['owner','admin','manager','member']::public.member_role[])
) WITH CHECK (
  public.has_workspace_role(workspace_id, ARRAY['owner','admin','manager','member']::public.member_role[])
);

CREATE POLICY "tasks_select_member" ON public.tasks FOR SELECT USING (public.is_workspace_member(workspace_id));
CREATE POLICY "tasks_write_editor" ON public.tasks FOR ALL USING (
  public.has_workspace_role(workspace_id, ARRAY['owner','admin','manager','member']::public.member_role[])
) WITH CHECK (
  public.has_workspace_role(workspace_id, ARRAY['owner','admin','manager','member']::public.member_role[])
);

-- Goals, Routines, Relationships: private to owner inside workspace
CREATE POLICY "goals_own" ON public.goals FOR ALL USING (owner_id = auth.uid() AND public.is_workspace_member(workspace_id)) WITH CHECK (owner_id = auth.uid());
CREATE POLICY "routines_own" ON public.daily_routines FOR ALL USING (owner_id = auth.uid() AND public.is_workspace_member(workspace_id)) WITH CHECK (owner_id = auth.uid());
CREATE POLICY "relationships_own" ON public.relationships FOR ALL USING (owner_id = auth.uid() AND public.is_workspace_member(workspace_id)) WITH CHECK (owner_id = auth.uid());

-- Memory Records: private memories visible ONLY to owner; shared memories visible to workspace members
CREATE POLICY "memory_select_scoped" ON public.memory_records FOR SELECT USING (
  owner_id = auth.uid()
  OR (visibility IN ('workspace_team', 'organization') AND public.is_workspace_member(workspace_id))
);
CREATE POLICY "memory_insert_own" ON public.memory_records FOR INSERT WITH CHECK (
  owner_id = auth.uid() AND public.is_workspace_member(workspace_id)
);
CREATE POLICY "memory_update_own" ON public.memory_records FOR UPDATE USING (owner_id = auth.uid()) WITH CHECK (owner_id = auth.uid());
CREATE POLICY "memory_delete_own" ON public.memory_records FOR DELETE USING (owner_id = auth.uid());

-- Audit Logs: users can read own/workspace logs; inserts performed via authenticated user or service role
CREATE POLICY "audit_select_scoped" ON public.audit_logs FOR SELECT USING (
  user_id = auth.uid() OR (workspace_id IS NOT NULL AND public.has_workspace_role(workspace_id, ARRAY['owner','admin']::public.member_role[]))
);
CREATE POLICY "audit_insert_self" ON public.audit_logs FOR INSERT WITH CHECK (user_id = auth.uid());

-- 8. Automatic Personal Workspace Provisioning on Sign-Up
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  default_ws_id uuid;
BEGIN
  INSERT INTO public.profiles (id, display_name)
  VALUES (NEW.id, COALESCE(NEW.raw_user_meta_data ->> 'full_name', 'User'));

  INSERT INTO public.user_preferences (user_id)
  VALUES (NEW.id);

  INSERT INTO public.workspaces (name, slug, type, owner_id)
  VALUES ('Personal Intelligence', 'personal', 'personal', NEW.id)
  RETURNING id INTO default_ws_id;

  INSERT INTO public.workspace_memberships (workspace_id, user_id, role)
  VALUES (default_ws_id, NEW.id, 'owner');

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();
