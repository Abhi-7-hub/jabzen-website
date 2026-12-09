-- JABZEN AI — Phase 4 Migration 0003: Advisor Security & Performance Hardening
-- Non-destructive, idempotent hardening applied after 0001 and 0002.
-- Does NOT remove existing useful indexes (requirement: preserve indexes on empty DB).
-- Fixes:
--   1. Move pgvector extension cleanly from `public` to `extensions` + update match_memory_records
--   2. Move internal SECURITY DEFINER helpers & auth trigger to non-exposed `private` schema
--   3. Convert create_workspace_for_user to SECURITY INVOKER (enforces caller RLS on every table)
--   4. Split FOR ALL RLS policies on 6 tables to eliminate multiple permissive SELECT policies
--   5. Add all 34 covering foreign-key indexes reported by Performance Advisor

-- 1. Non-exposed private schema for internal RLS & Auth trigger helpers
CREATE SCHEMA IF NOT EXISTS private;
REVOKE ALL ON SCHEMA private FROM PUBLIC, anon;
GRANT USAGE ON SCHEMA private TO authenticated, service_role;

CREATE OR REPLACE FUNCTION private.is_workspace_member(ws_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT auth.uid() IS NOT NULL AND (
    EXISTS (
      SELECT 1 FROM public.workspaces w
      WHERE w.id = ws_id AND w.owner_id = auth.uid()
    ) OR EXISTS (
      SELECT 1 FROM public.workspace_memberships wm
      WHERE wm.workspace_id = ws_id AND wm.user_id = auth.uid()
    )
  );
$$;

CREATE OR REPLACE FUNCTION private.has_workspace_role(ws_id uuid, allowed_roles public.member_role[])
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT auth.uid() IS NOT NULL AND (
    EXISTS (
      SELECT 1 FROM public.workspaces w
      WHERE w.id = ws_id AND w.owner_id = auth.uid()
    ) OR EXISTS (
      SELECT 1 FROM public.workspace_memberships wm
      WHERE wm.workspace_id = ws_id
        AND wm.user_id = auth.uid()
        AND wm.role = ANY(allowed_roles)
    )
  );
$$;

CREATE OR REPLACE FUNCTION private.is_org_member(org_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT auth.uid() IS NOT NULL AND (
    EXISTS (
      SELECT 1 FROM public.organizations o
      WHERE o.id = org_id AND o.owner_id = auth.uid()
    ) OR EXISTS (
      SELECT 1 FROM public.organization_memberships om
      WHERE om.organization_id = org_id AND om.user_id = auth.uid()
    )
  );
$$;

CREATE OR REPLACE FUNCTION private.is_org_admin(org_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT auth.uid() IS NOT NULL AND (
    EXISTS (
      SELECT 1 FROM public.organizations o
      WHERE o.id = org_id AND o.owner_id = auth.uid()
    ) OR EXISTS (
      SELECT 1 FROM public.organization_memberships om
      WHERE om.organization_id = org_id
        AND om.user_id = auth.uid()
        AND om.role IN ('owner'::public.member_role, 'admin'::public.member_role)
    )
  );
$$;

CREATE OR REPLACE FUNCTION private.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  default_ws_id uuid;
BEGIN
  INSERT INTO public.profiles (id, display_name)
  VALUES (NEW.id, COALESCE(NULLIF(trim(NEW.raw_user_meta_data ->> 'full_name'), ''), 'User'))
  ON CONFLICT (id) DO NOTHING;

  INSERT INTO public.user_preferences (user_id)
  VALUES (NEW.id)
  ON CONFLICT (user_id) DO NOTHING;

  SELECT id INTO default_ws_id
  FROM public.workspaces
  WHERE owner_id = NEW.id AND slug = 'personal'
  LIMIT 1;

  IF default_ws_id IS NULL THEN
    INSERT INTO public.workspaces (name, slug, type, owner_id)
    VALUES ('Personal Intelligence', 'personal', 'personal'::public.workspace_type, NEW.id)
    RETURNING id INTO default_ws_id;
  END IF;

  INSERT INTO public.workspace_memberships (workspace_id, user_id, role)
  VALUES (default_ws_id, NEW.id, 'owner'::public.member_role)
  ON CONFLICT (workspace_id, user_id) DO NOTHING;

  RETURN NEW;
END;
$$;

-- Least-privilege execution permissions on private helpers
REVOKE ALL ON FUNCTION private.is_workspace_member(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.is_workspace_member(uuid) TO authenticated, service_role;

REVOKE ALL ON FUNCTION private.has_workspace_role(uuid, public.member_role[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.has_workspace_role(uuid, public.member_role[]) TO authenticated, service_role;

REVOKE ALL ON FUNCTION private.is_org_member(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.is_org_member(uuid) TO authenticated, service_role;

REVOKE ALL ON FUNCTION private.is_org_admin(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.is_org_admin(uuid) TO authenticated, service_role;

-- Auth trigger function must NOT be callable directly by anon or authenticated via RPC
REVOKE ALL ON FUNCTION private.handle_new_user() FROM PUBLIC, anon, authenticated;

-- Rebind auth.users trigger to private.handle_new_user()
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION private.handle_new_user();

-- 2. Relocate pgvector from public -> extensions safely and update match_memory_records
CREATE SCHEMA IF NOT EXISTS extensions;
GRANT USAGE ON SCHEMA extensions TO anon, authenticated, service_role;

DROP FUNCTION IF EXISTS public.match_memory_records(uuid, public.vector, int);

DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM pg_extension e
    JOIN pg_namespace n ON n.oid = e.extnamespace
    WHERE e.extname = 'vector' AND n.nspname = 'public'
  ) THEN
    ALTER EXTENSION vector SET SCHEMA extensions;
  END IF;
END $$;

CREATE OR REPLACE FUNCTION public.match_memory_records(
  p_workspace_id uuid,
  p_query_embedding extensions.vector(768),
  p_match_count int DEFAULT 8
)
RETURNS TABLE (
  id uuid,
  category public.memory_category,
  title text,
  content text,
  source text,
  confidence numeric,
  confirmation_status public.confirmation_status,
  similarity float
)
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = ''
AS $$
  SELECT
    m.id,
    m.category,
    m.title,
    m.content,
    m.source,
    m.confidence,
    m.confirmation_status,
    1 - (m.embedding OPERATOR(extensions.<=>) p_query_embedding) AS similarity
  FROM public.memory_records m
  WHERE m.workspace_id = p_workspace_id
    AND m.embedding IS NOT NULL
    AND m.confirmation_status <> 'rejected'::public.confirmation_status
    AND (m.expires_at IS NULL OR m.expires_at > now())
  ORDER BY m.embedding OPERATOR(extensions.<=>) p_query_embedding
  LIMIT GREATEST(1, LEAST(p_match_count, 25));
$$;

REVOKE ALL ON FUNCTION public.match_memory_records(uuid, extensions.vector, int) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.match_memory_records(uuid, extensions.vector, int) TO authenticated;

-- 3. Update RLS policies to reference private.* helpers and split overlapping FOR ALL policies

-- Consent & Integrations
DROP POLICY IF EXISTS "consent_all_own" ON public.consent_records;
CREATE POLICY "consent_all_own" ON public.consent_records
  FOR ALL TO authenticated
  USING (user_id = (select auth.uid()))
  WITH CHECK (
    user_id = (select auth.uid())
    AND (workspace_id IS NULL OR private.is_workspace_member(workspace_id))
  );

DROP POLICY IF EXISTS "integrations_all_own" ON public.integration_permissions;
CREATE POLICY "integrations_all_own" ON public.integration_permissions
  FOR ALL TO authenticated
  USING (user_id = (select auth.uid()) AND private.is_workspace_member(workspace_id))
  WITH CHECK (user_id = (select auth.uid()) AND private.is_workspace_member(workspace_id));

-- Organizations & Memberships (split FOR ALL -> INSERT/UPDATE/DELETE to avoid duplicate SELECT)
DROP POLICY IF EXISTS "orgs_select_member" ON public.organizations;
CREATE POLICY "orgs_select_member" ON public.organizations
  FOR SELECT TO authenticated
  USING (private.is_org_member(id));

DROP POLICY IF EXISTS "org_members_select" ON public.organization_memberships;
CREATE POLICY "org_members_select" ON public.organization_memberships
  FOR SELECT TO authenticated
  USING (private.is_org_member(organization_id));

DROP POLICY IF EXISTS "org_members_manage_admin" ON public.organization_memberships;
DROP POLICY IF EXISTS "org_members_insert_admin" ON public.organization_memberships;
CREATE POLICY "org_members_insert_admin" ON public.organization_memberships
  FOR INSERT TO authenticated
  WITH CHECK (private.is_org_admin(organization_id));

DROP POLICY IF EXISTS "org_members_update_admin" ON public.organization_memberships;
CREATE POLICY "org_members_update_admin" ON public.organization_memberships
  FOR UPDATE TO authenticated
  USING (private.is_org_admin(organization_id))
  WITH CHECK (private.is_org_admin(organization_id));

DROP POLICY IF EXISTS "org_members_delete_admin" ON public.organization_memberships;
CREATE POLICY "org_members_delete_admin" ON public.organization_memberships
  FOR DELETE TO authenticated
  USING (private.is_org_admin(organization_id));

-- Teams & Team Memberships (split FOR ALL -> INSERT/UPDATE/DELETE)
DROP POLICY IF EXISTS "teams_select_member" ON public.teams;
CREATE POLICY "teams_select_member" ON public.teams
  FOR SELECT TO authenticated
  USING (
    private.is_org_member(organization_id)
    OR (workspace_id IS NOT NULL AND private.is_workspace_member(workspace_id))
  );

DROP POLICY IF EXISTS "teams_manage_admin" ON public.teams;
DROP POLICY IF EXISTS "teams_insert_admin" ON public.teams;
CREATE POLICY "teams_insert_admin" ON public.teams
  FOR INSERT TO authenticated
  WITH CHECK (
    private.is_org_admin(organization_id)
    AND (workspace_id IS NULL OR private.is_workspace_member(workspace_id))
  );

DROP POLICY IF EXISTS "teams_update_admin" ON public.teams;
CREATE POLICY "teams_update_admin" ON public.teams
  FOR UPDATE TO authenticated
  USING (private.is_org_admin(organization_id))
  WITH CHECK (
    private.is_org_admin(organization_id)
    AND (workspace_id IS NULL OR private.is_workspace_member(workspace_id))
  );

DROP POLICY IF EXISTS "teams_delete_admin" ON public.teams;
CREATE POLICY "teams_delete_admin" ON public.teams
  FOR DELETE TO authenticated
  USING (private.is_org_admin(organization_id));

DROP POLICY IF EXISTS "team_members_select_member" ON public.team_memberships;
CREATE POLICY "team_members_select_member" ON public.team_memberships
  FOR SELECT TO authenticated
  USING (
    user_id = (select auth.uid())
    OR EXISTS (
      SELECT 1 FROM public.teams t
      WHERE t.id = team_id AND private.is_org_member(t.organization_id)
    )
  );

DROP POLICY IF EXISTS "team_members_manage_admin" ON public.team_memberships;
DROP POLICY IF EXISTS "team_members_insert_admin" ON public.team_memberships;
CREATE POLICY "team_members_insert_admin" ON public.team_memberships
  FOR INSERT TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.teams t
      WHERE t.id = team_id AND private.is_org_admin(t.organization_id)
    )
  );

DROP POLICY IF EXISTS "team_members_update_admin" ON public.team_memberships;
CREATE POLICY "team_members_update_admin" ON public.team_memberships
  FOR UPDATE TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.teams t
      WHERE t.id = team_id AND private.is_org_admin(t.organization_id)
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.teams t
      WHERE t.id = team_id AND private.is_org_admin(t.organization_id)
    )
  );

DROP POLICY IF EXISTS "team_members_delete_admin" ON public.team_memberships;
CREATE POLICY "team_members_delete_admin" ON public.team_memberships
  FOR DELETE TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.teams t
      WHERE t.id = team_id AND private.is_org_admin(t.organization_id)
    )
  );

-- Workspaces & Memberships (split FOR ALL -> INSERT/UPDATE/DELETE)
DROP POLICY IF EXISTS "workspaces_select_member" ON public.workspaces;
CREATE POLICY "workspaces_select_member" ON public.workspaces
  FOR SELECT TO authenticated
  USING (private.is_workspace_member(id));

DROP POLICY IF EXISTS "workspaces_insert_owner" ON public.workspaces;
CREATE POLICY "workspaces_insert_owner" ON public.workspaces
  FOR INSERT TO authenticated
  WITH CHECK (
    owner_id = (select auth.uid())
    AND (organization_id IS NULL OR private.is_org_admin(organization_id))
  );

DROP POLICY IF EXISTS "workspaces_update_admin" ON public.workspaces;
CREATE POLICY "workspaces_update_admin" ON public.workspaces
  FOR UPDATE TO authenticated
  USING (
    private.has_workspace_role(id, ARRAY['owner','admin']::public.member_role[])
  )
  WITH CHECK (
    private.has_workspace_role(id, ARRAY['owner','admin']::public.member_role[])
    AND (organization_id IS NULL OR private.is_org_admin(organization_id))
  );

DROP POLICY IF EXISTS "ws_members_select" ON public.workspace_memberships;
CREATE POLICY "ws_members_select" ON public.workspace_memberships
  FOR SELECT TO authenticated
  USING (private.is_workspace_member(workspace_id));

DROP POLICY IF EXISTS "ws_members_manage_admin" ON public.workspace_memberships;
DROP POLICY IF EXISTS "ws_members_insert_admin" ON public.workspace_memberships;
CREATE POLICY "ws_members_insert_admin" ON public.workspace_memberships
  FOR INSERT TO authenticated
  WITH CHECK (
    private.has_workspace_role(workspace_id, ARRAY['owner','admin']::public.member_role[])
  );

DROP POLICY IF EXISTS "ws_members_update_admin" ON public.workspace_memberships;
CREATE POLICY "ws_members_update_admin" ON public.workspace_memberships
  FOR UPDATE TO authenticated
  USING (
    private.has_workspace_role(workspace_id, ARRAY['owner','admin']::public.member_role[])
  )
  WITH CHECK (
    private.has_workspace_role(workspace_id, ARRAY['owner','admin']::public.member_role[])
  );

DROP POLICY IF EXISTS "ws_members_delete_admin" ON public.workspace_memberships;
CREATE POLICY "ws_members_delete_admin" ON public.workspace_memberships
  FOR DELETE TO authenticated
  USING (
    private.has_workspace_role(workspace_id, ARRAY['owner','admin']::public.member_role[])
  );

-- Conversations & Messages
DROP POLICY IF EXISTS "conversations_member" ON public.conversations;
CREATE POLICY "conversations_member" ON public.conversations
  FOR ALL TO authenticated
  USING (user_id = (select auth.uid()) AND private.is_workspace_member(workspace_id))
  WITH CHECK (user_id = (select auth.uid()) AND private.is_workspace_member(workspace_id));

DROP POLICY IF EXISTS "conv_messages_member" ON public.conversation_messages;
CREATE POLICY "conv_messages_member" ON public.conversation_messages
  FOR ALL TO authenticated
  USING (
    user_id = (select auth.uid()) AND private.is_workspace_member(workspace_id)
  )
  WITH CHECK (
    user_id = (select auth.uid())
    AND private.is_workspace_member(workspace_id)
    AND EXISTS (
      SELECT 1 FROM public.conversations c
      WHERE c.id = conversation_id
        AND c.workspace_id = workspace_id
        AND c.user_id = (select auth.uid())
    )
  );

-- Projects & Tasks (split FOR ALL -> INSERT/UPDATE/DELETE)
DROP POLICY IF EXISTS "projects_select_member" ON public.projects;
CREATE POLICY "projects_select_member" ON public.projects
  FOR SELECT TO authenticated
  USING (private.is_workspace_member(workspace_id));

DROP POLICY IF EXISTS "projects_write_editor" ON public.projects;
DROP POLICY IF EXISTS "projects_insert_editor" ON public.projects;
CREATE POLICY "projects_insert_editor" ON public.projects
  FOR INSERT TO authenticated
  WITH CHECK (
    private.has_workspace_role(workspace_id, ARRAY['owner','admin','manager','member']::public.member_role[])
  );

DROP POLICY IF EXISTS "projects_update_editor" ON public.projects;
CREATE POLICY "projects_update_editor" ON public.projects
  FOR UPDATE TO authenticated
  USING (
    private.has_workspace_role(workspace_id, ARRAY['owner','admin','manager','member']::public.member_role[])
  )
  WITH CHECK (
    private.has_workspace_role(workspace_id, ARRAY['owner','admin','manager','member']::public.member_role[])
  );

DROP POLICY IF EXISTS "projects_delete_editor" ON public.projects;
CREATE POLICY "projects_delete_editor" ON public.projects
  FOR DELETE TO authenticated
  USING (
    private.has_workspace_role(workspace_id, ARRAY['owner','admin','manager','member']::public.member_role[])
  );

DROP POLICY IF EXISTS "tasks_select_member" ON public.tasks;
CREATE POLICY "tasks_select_member" ON public.tasks
  FOR SELECT TO authenticated
  USING (private.is_workspace_member(workspace_id));

DROP POLICY IF EXISTS "tasks_write_editor" ON public.tasks;
DROP POLICY IF EXISTS "tasks_insert_editor" ON public.tasks;
CREATE POLICY "tasks_insert_editor" ON public.tasks
  FOR INSERT TO authenticated
  WITH CHECK (
    private.has_workspace_role(workspace_id, ARRAY['owner','admin','manager','member']::public.member_role[])
    AND (
      project_id IS NULL OR EXISTS (
        SELECT 1 FROM public.projects p
        WHERE p.id = project_id AND p.workspace_id = workspace_id
      )
    )
  );

DROP POLICY IF EXISTS "tasks_update_editor" ON public.tasks;
CREATE POLICY "tasks_update_editor" ON public.tasks
  FOR UPDATE TO authenticated
  USING (
    private.has_workspace_role(workspace_id, ARRAY['owner','admin','manager','member']::public.member_role[])
  )
  WITH CHECK (
    private.has_workspace_role(workspace_id, ARRAY['owner','admin','manager','member']::public.member_role[])
    AND (
      project_id IS NULL OR EXISTS (
        SELECT 1 FROM public.projects p
        WHERE p.id = project_id AND p.workspace_id = workspace_id
      )
    )
  );

DROP POLICY IF EXISTS "tasks_delete_editor" ON public.tasks;
CREATE POLICY "tasks_delete_editor" ON public.tasks
  FOR DELETE TO authenticated
  USING (
    private.has_workspace_role(workspace_id, ARRAY['owner','admin','manager','member']::public.member_role[])
  );

-- Goals, Routines, Relationships
DROP POLICY IF EXISTS "goals_own" ON public.goals;
CREATE POLICY "goals_own" ON public.goals
  FOR ALL TO authenticated
  USING (owner_id = (select auth.uid()) AND private.is_workspace_member(workspace_id))
  WITH CHECK (owner_id = (select auth.uid()) AND private.is_workspace_member(workspace_id));

DROP POLICY IF EXISTS "routines_own" ON public.daily_routines;
CREATE POLICY "routines_own" ON public.daily_routines
  FOR ALL TO authenticated
  USING (owner_id = (select auth.uid()) AND private.is_workspace_member(workspace_id))
  WITH CHECK (owner_id = (select auth.uid()) AND private.is_workspace_member(workspace_id));

DROP POLICY IF EXISTS "relationships_own" ON public.relationships;
CREATE POLICY "relationships_own" ON public.relationships
  FOR ALL TO authenticated
  USING (owner_id = (select auth.uid()) AND private.is_workspace_member(workspace_id))
  WITH CHECK (owner_id = (select auth.uid()) AND private.is_workspace_member(workspace_id));

-- Memory Records
DROP POLICY IF EXISTS "memory_select_scoped" ON public.memory_records;
CREATE POLICY "memory_select_scoped" ON public.memory_records
  FOR SELECT TO authenticated
  USING (
    private.is_workspace_member(workspace_id)
    AND (
      owner_id = (select auth.uid())
      OR visibility IN ('workspace_team'::public.visibility_scope, 'organization'::public.visibility_scope)
    )
  );

DROP POLICY IF EXISTS "memory_insert_own" ON public.memory_records;
CREATE POLICY "memory_insert_own" ON public.memory_records
  FOR INSERT TO authenticated
  WITH CHECK (
    owner_id = (select auth.uid())
    AND private.is_workspace_member(workspace_id)
    AND (organization_id IS NULL OR private.is_org_member(organization_id))
  );

DROP POLICY IF EXISTS "memory_update_own" ON public.memory_records;
CREATE POLICY "memory_update_own" ON public.memory_records
  FOR UPDATE TO authenticated
  USING (
    owner_id = (select auth.uid()) AND private.is_workspace_member(workspace_id)
  )
  WITH CHECK (
    owner_id = (select auth.uid())
    AND private.is_workspace_member(workspace_id)
    AND (organization_id IS NULL OR private.is_org_member(organization_id))
  );

DROP POLICY IF EXISTS "memory_delete_own" ON public.memory_records;
CREATE POLICY "memory_delete_own" ON public.memory_records
  FOR DELETE TO authenticated
  USING (
    owner_id = (select auth.uid()) AND private.is_workspace_member(workspace_id)
  );

-- Audit Logs
DROP POLICY IF EXISTS "audit_select_scoped" ON public.audit_logs;
CREATE POLICY "audit_select_scoped" ON public.audit_logs
  FOR SELECT TO authenticated
  USING (
    user_id = (select auth.uid())
    OR (workspace_id IS NOT NULL AND private.has_workspace_role(workspace_id, ARRAY['owner','admin']::public.member_role[]))
  );

DROP POLICY IF EXISTS "audit_insert_self" ON public.audit_logs;
CREATE POLICY "audit_insert_self" ON public.audit_logs
  FOR INSERT TO authenticated
  WITH CHECK (
    user_id = (select auth.uid())
    AND (workspace_id IS NULL OR private.is_workspace_member(workspace_id))
    AND (organization_id IS NULL OR private.is_org_member(organization_id))
  );

-- 4. Convert create_workspace_for_user to SECURITY INVOKER (enforces caller RLS directly)
CREATE OR REPLACE FUNCTION public.create_workspace_for_user(
  p_name text,
  p_type public.workspace_type DEFAULT 'professional',
  p_org_id uuid DEFAULT NULL
)
RETURNS public.workspaces
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_clean_name text;
  v_base_slug text;
  v_slug text;
  v_suffix int := 1;
  v_ws public.workspaces;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  v_clean_name := left(trim(COALESCE(p_name, '')), 80);
  IF length(v_clean_name) < 2 THEN
    RAISE EXCEPTION 'Workspace name must be at least 2 characters';
  END IF;

  IF p_org_id IS NOT NULL AND NOT private.is_org_admin(p_org_id) THEN
    RAISE EXCEPTION 'Insufficient organization permissions';
  END IF;

  v_base_slug := regexp_replace(lower(v_clean_name), '[^a-z0-9]+', '-', 'g');
  v_base_slug := trim(BOTH '-' FROM v_base_slug);
  IF length(v_base_slug) = 0 THEN
    v_base_slug := 'workspace';
  END IF;

  v_slug := left(v_base_slug, 48);
  WHILE EXISTS (
    SELECT 1 FROM public.workspaces w WHERE w.owner_id = v_uid AND w.slug = v_slug
  ) LOOP
    v_suffix := v_suffix + 1;
    v_slug := left(v_base_slug, 40) || '-' || v_suffix::text;
  END LOOP;

  INSERT INTO public.workspaces (name, slug, type, owner_id, organization_id)
  VALUES (v_clean_name, v_slug, p_type, v_uid, p_org_id)
  RETURNING * INTO v_ws;

  INSERT INTO public.workspace_memberships (workspace_id, user_id, role)
  VALUES (v_ws.id, v_uid, 'owner'::public.member_role)
  ON CONFLICT (workspace_id, user_id) DO NOTHING;

  INSERT INTO public.audit_logs (user_id, organization_id, workspace_id, action, resource_type, resource_id, metadata)
  VALUES (
    v_uid,
    p_org_id,
    v_ws.id,
    'workspace.created',
    'workspace',
    v_ws.id::text,
    jsonb_build_object('type', p_type::text, 'slug', v_slug)
  );

  RETURN v_ws;
END;
$$;

REVOKE ALL ON FUNCTION public.create_workspace_for_user(text, public.workspace_type, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.create_workspace_for_user(text, public.workspace_type, uuid) TO authenticated;

-- 5. Remove deprecated public SECURITY DEFINER wrappers now replaced by private.*
DROP FUNCTION IF EXISTS public.handle_new_user();
DROP FUNCTION IF EXISTS public.is_workspace_member(uuid);
DROP FUNCTION IF EXISTS public.has_workspace_role(uuid, public.member_role[]);
DROP FUNCTION IF EXISTS public.is_org_member(uuid);
DROP FUNCTION IF EXISTS public.is_org_admin(uuid);

-- 6. Covering Foreign Key Indexes (keeps all existing indexes intact)
CREATE INDEX IF NOT EXISTS idx_audit_logs_org ON public.audit_logs(organization_id);
CREATE INDEX IF NOT EXISTS idx_audit_logs_user ON public.audit_logs(user_id);

CREATE INDEX IF NOT EXISTS idx_consent_records_user ON public.consent_records(user_id);
CREATE INDEX IF NOT EXISTS idx_consent_records_workspace ON public.consent_records(workspace_id);

CREATE INDEX IF NOT EXISTS idx_conv_messages_conversation ON public.conversation_messages(conversation_id);
CREATE INDEX IF NOT EXISTS idx_conv_messages_user ON public.conversation_messages(user_id);
CREATE INDEX IF NOT EXISTS idx_conv_messages_workspace ON public.conversation_messages(workspace_id);

CREATE INDEX IF NOT EXISTS idx_conversations_user ON public.conversations(user_id);
CREATE INDEX IF NOT EXISTS idx_conversations_workspace ON public.conversations(workspace_id);

CREATE INDEX IF NOT EXISTS idx_daily_routines_owner ON public.daily_routines(owner_id);
CREATE INDEX IF NOT EXISTS idx_daily_routines_workspace ON public.daily_routines(workspace_id);

CREATE INDEX IF NOT EXISTS idx_goals_owner ON public.goals(owner_id);
CREATE INDEX IF NOT EXISTS idx_goals_workspace ON public.goals(workspace_id);

CREATE INDEX IF NOT EXISTS idx_integrations_consent ON public.integration_permissions(consent_id);
CREATE INDEX IF NOT EXISTS idx_integrations_user ON public.integration_permissions(user_id);

CREATE INDEX IF NOT EXISTS idx_memory_confirmed_by ON public.memory_records(confirmed_by);
CREATE INDEX IF NOT EXISTS idx_memory_consent_id ON public.memory_records(consent_id);
CREATE INDEX IF NOT EXISTS idx_memory_org ON public.memory_records(organization_id);

CREATE INDEX IF NOT EXISTS idx_org_members_user ON public.organization_memberships(user_id);
CREATE INDEX IF NOT EXISTS idx_organizations_owner ON public.organizations(owner_id);

CREATE INDEX IF NOT EXISTS idx_projects_created_by ON public.projects(created_by);
CREATE INDEX IF NOT EXISTS idx_projects_org ON public.projects(organization_id);
CREATE INDEX IF NOT EXISTS idx_projects_owner ON public.projects(owner_id);

CREATE INDEX IF NOT EXISTS idx_relationships_consent ON public.relationships(consent_id);
CREATE INDEX IF NOT EXISTS idx_relationships_owner ON public.relationships(owner_id);
CREATE INDEX IF NOT EXISTS idx_relationships_workspace ON public.relationships(workspace_id);

CREATE INDEX IF NOT EXISTS idx_tasks_assigned_to ON public.tasks(assigned_to);
CREATE INDEX IF NOT EXISTS idx_tasks_created_by ON public.tasks(created_by);
CREATE INDEX IF NOT EXISTS idx_tasks_project ON public.tasks(project_id);
CREATE INDEX IF NOT EXISTS idx_tasks_verified_by ON public.tasks(verified_by);

CREATE INDEX IF NOT EXISTS idx_team_members_user ON public.team_memberships(user_id);
CREATE INDEX IF NOT EXISTS idx_teams_org ON public.teams(organization_id);
CREATE INDEX IF NOT EXISTS idx_teams_workspace ON public.teams(workspace_id);

CREATE INDEX IF NOT EXISTS idx_workspaces_org ON public.workspaces(organization_id);
