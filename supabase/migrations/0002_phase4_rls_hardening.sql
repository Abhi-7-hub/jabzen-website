-- JABZEN AI — Phase 4 Migration 0002: Non-Destructive RLS Hardening & Helper RPCs
-- Idempotent, safe to apply immediately after 0001_phase4_foundation.sql.
-- Zero destructive DDL (no DROP TABLE, no TRUNCATE, no data deletion).
-- Incorporates Supabase security & performance best practices:
--   - SET search_path = '' on SECURITY DEFINER / INVOKER functions
--   - TO authenticated + (select auth.uid()) InitPlan caching on every RLS policy
--   - Revoke PUBLIC execute on SECURITY DEFINER helpers in public schema

-- 1. Harden SECURITY DEFINER functions with empty search_path and restricted EXECUTE
CREATE OR REPLACE FUNCTION public.touch_updated_at()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.is_workspace_member(ws_id uuid)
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

CREATE OR REPLACE FUNCTION public.has_workspace_role(ws_id uuid, allowed_roles public.member_role[])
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

CREATE OR REPLACE FUNCTION public.is_org_member(org_id uuid)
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

CREATE OR REPLACE FUNCTION public.is_org_admin(org_id uuid)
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

REVOKE ALL ON FUNCTION public.is_workspace_member(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_workspace_member(uuid) TO authenticated;

REVOKE ALL ON FUNCTION public.has_workspace_role(uuid, public.member_role[]) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.has_workspace_role(uuid, public.member_role[]) TO authenticated;

REVOKE ALL ON FUNCTION public.is_org_member(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_org_member(uuid) TO authenticated;

REVOKE ALL ON FUNCTION public.is_org_admin(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_org_admin(uuid) TO authenticated;

CREATE OR REPLACE FUNCTION public.handle_new_user()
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

-- 2. Updated-at triggers on mutable tables
DO $$
DECLARE
  tbl text;
BEGIN
  FOREACH tbl IN ARRAY ARRAY[
    'profiles',
    'organizations',
    'workspaces',
    'user_preferences',
    'integration_permissions',
    'conversations',
    'projects',
    'tasks',
    'goals',
    'relationships',
    'memory_records'
  ]
  LOOP
    EXECUTE format('DROP TRIGGER IF EXISTS trg_%I_updated_at ON public.%I;', tbl, tbl);
    EXECUTE format(
      'CREATE TRIGGER trg_%I_updated_at BEFORE UPDATE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();',
      tbl,
      tbl
    );
  END LOOP;
END $$;

-- 3. Tighten RLS policies: TO authenticated + (select auth.uid()) + strict WITH CHECK

-- Profiles
DROP POLICY IF EXISTS "profiles_select_own" ON public.profiles;
CREATE POLICY "profiles_select_own" ON public.profiles
  FOR SELECT TO authenticated
  USING (id = (select auth.uid()));

DROP POLICY IF EXISTS "profiles_update_own" ON public.profiles;
CREATE POLICY "profiles_update_own" ON public.profiles
  FOR UPDATE TO authenticated
  USING (id = (select auth.uid()))
  WITH CHECK (id = (select auth.uid()));

-- Preferences, Consent & Integrations
DROP POLICY IF EXISTS "prefs_all_own" ON public.user_preferences;
CREATE POLICY "prefs_all_own" ON public.user_preferences
  FOR ALL TO authenticated
  USING (user_id = (select auth.uid()))
  WITH CHECK (user_id = (select auth.uid()));

DROP POLICY IF EXISTS "consent_all_own" ON public.consent_records;
CREATE POLICY "consent_all_own" ON public.consent_records
  FOR ALL TO authenticated
  USING (user_id = (select auth.uid()))
  WITH CHECK (
    user_id = (select auth.uid())
    AND (workspace_id IS NULL OR public.is_workspace_member(workspace_id))
  );

DROP POLICY IF EXISTS "integrations_all_own" ON public.integration_permissions;
CREATE POLICY "integrations_all_own" ON public.integration_permissions
  FOR ALL TO authenticated
  USING (user_id = (select auth.uid()) AND public.is_workspace_member(workspace_id))
  WITH CHECK (user_id = (select auth.uid()) AND public.is_workspace_member(workspace_id));

-- Organizations & Memberships
DROP POLICY IF EXISTS "orgs_select_member" ON public.organizations;
CREATE POLICY "orgs_select_member" ON public.organizations
  FOR SELECT TO authenticated
  USING (public.is_org_member(id));

DROP POLICY IF EXISTS "orgs_insert_owner" ON public.organizations;
CREATE POLICY "orgs_insert_owner" ON public.organizations
  FOR INSERT TO authenticated
  WITH CHECK (owner_id = (select auth.uid()));

DROP POLICY IF EXISTS "orgs_update_owner" ON public.organizations;
CREATE POLICY "orgs_update_owner" ON public.organizations
  FOR UPDATE TO authenticated
  USING (owner_id = (select auth.uid()))
  WITH CHECK (owner_id = (select auth.uid()));

DROP POLICY IF EXISTS "org_members_select" ON public.organization_memberships;
CREATE POLICY "org_members_select" ON public.organization_memberships
  FOR SELECT TO authenticated
  USING (public.is_org_member(organization_id));

DROP POLICY IF EXISTS "org_members_manage_admin" ON public.organization_memberships;
CREATE POLICY "org_members_manage_admin" ON public.organization_memberships
  FOR ALL TO authenticated
  USING (public.is_org_admin(organization_id))
  WITH CHECK (public.is_org_admin(organization_id));

-- Teams & Team Memberships (RLS was enabled in 0001 with zero policies)
DROP POLICY IF EXISTS "teams_select_member" ON public.teams;
CREATE POLICY "teams_select_member" ON public.teams
  FOR SELECT TO authenticated
  USING (
    public.is_org_member(organization_id)
    OR (workspace_id IS NOT NULL AND public.is_workspace_member(workspace_id))
  );

DROP POLICY IF EXISTS "teams_manage_admin" ON public.teams;
CREATE POLICY "teams_manage_admin" ON public.teams
  FOR ALL TO authenticated
  USING (public.is_org_admin(organization_id))
  WITH CHECK (
    public.is_org_admin(organization_id)
    AND (workspace_id IS NULL OR public.is_workspace_member(workspace_id))
  );

DROP POLICY IF EXISTS "team_members_select_member" ON public.team_memberships;
CREATE POLICY "team_members_select_member" ON public.team_memberships
  FOR SELECT TO authenticated
  USING (
    user_id = (select auth.uid())
    OR EXISTS (
      SELECT 1 FROM public.teams t
      WHERE t.id = team_id AND public.is_org_member(t.organization_id)
    )
  );

DROP POLICY IF EXISTS "team_members_manage_admin" ON public.team_memberships;
CREATE POLICY "team_members_manage_admin" ON public.team_memberships
  FOR ALL TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.teams t
      WHERE t.id = team_id AND public.is_org_admin(t.organization_id)
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.teams t
      WHERE t.id = team_id AND public.is_org_admin(t.organization_id)
    )
  );

-- Workspaces & Memberships: prevent cross-tenant organization_id attachment
DROP POLICY IF EXISTS "workspaces_select_member" ON public.workspaces;
CREATE POLICY "workspaces_select_member" ON public.workspaces
  FOR SELECT TO authenticated
  USING (public.is_workspace_member(id));

DROP POLICY IF EXISTS "workspaces_insert_owner" ON public.workspaces;
CREATE POLICY "workspaces_insert_owner" ON public.workspaces
  FOR INSERT TO authenticated
  WITH CHECK (
    owner_id = (select auth.uid())
    AND (organization_id IS NULL OR public.is_org_admin(organization_id))
  );

DROP POLICY IF EXISTS "workspaces_update_admin" ON public.workspaces;
CREATE POLICY "workspaces_update_admin" ON public.workspaces
  FOR UPDATE TO authenticated
  USING (
    public.has_workspace_role(id, ARRAY['owner','admin']::public.member_role[])
  )
  WITH CHECK (
    public.has_workspace_role(id, ARRAY['owner','admin']::public.member_role[])
    AND (organization_id IS NULL OR public.is_org_admin(organization_id))
  );

DROP POLICY IF EXISTS "workspaces_delete_owner" ON public.workspaces;
CREATE POLICY "workspaces_delete_owner" ON public.workspaces
  FOR DELETE TO authenticated
  USING (owner_id = (select auth.uid()));

DROP POLICY IF EXISTS "ws_members_select" ON public.workspace_memberships;
CREATE POLICY "ws_members_select" ON public.workspace_memberships
  FOR SELECT TO authenticated
  USING (public.is_workspace_member(workspace_id));

DROP POLICY IF EXISTS "ws_members_manage_admin" ON public.workspace_memberships;
CREATE POLICY "ws_members_manage_admin" ON public.workspace_memberships
  FOR ALL TO authenticated
  USING (
    public.has_workspace_role(workspace_id, ARRAY['owner','admin']::public.member_role[])
  )
  WITH CHECK (
    public.has_workspace_role(workspace_id, ARRAY['owner','admin']::public.member_role[])
  );

-- Conversations & Messages: conversation_id must belong to same user & workspace
DROP POLICY IF EXISTS "conversations_member" ON public.conversations;
CREATE POLICY "conversations_member" ON public.conversations
  FOR ALL TO authenticated
  USING (user_id = (select auth.uid()) AND public.is_workspace_member(workspace_id))
  WITH CHECK (user_id = (select auth.uid()) AND public.is_workspace_member(workspace_id));

DROP POLICY IF EXISTS "conv_messages_member" ON public.conversation_messages;
CREATE POLICY "conv_messages_member" ON public.conversation_messages
  FOR ALL TO authenticated
  USING (
    user_id = (select auth.uid()) AND public.is_workspace_member(workspace_id)
  )
  WITH CHECK (
    user_id = (select auth.uid())
    AND public.is_workspace_member(workspace_id)
    AND EXISTS (
      SELECT 1 FROM public.conversations c
      WHERE c.id = conversation_id
        AND c.workspace_id = workspace_id
        AND c.user_id = (select auth.uid())
    )
  );

-- Projects & Tasks: project_id if supplied must belong to same workspace
DROP POLICY IF EXISTS "projects_select_member" ON public.projects;
CREATE POLICY "projects_select_member" ON public.projects
  FOR SELECT TO authenticated
  USING (public.is_workspace_member(workspace_id));

DROP POLICY IF EXISTS "projects_write_editor" ON public.projects;
CREATE POLICY "projects_write_editor" ON public.projects
  FOR ALL TO authenticated
  USING (
    public.has_workspace_role(workspace_id, ARRAY['owner','admin','manager','member']::public.member_role[])
  )
  WITH CHECK (
    public.has_workspace_role(workspace_id, ARRAY['owner','admin','manager','member']::public.member_role[])
  );

DROP POLICY IF EXISTS "tasks_select_member" ON public.tasks;
CREATE POLICY "tasks_select_member" ON public.tasks
  FOR SELECT TO authenticated
  USING (public.is_workspace_member(workspace_id));

DROP POLICY IF EXISTS "tasks_write_editor" ON public.tasks;
CREATE POLICY "tasks_write_editor" ON public.tasks
  FOR ALL TO authenticated
  USING (
    public.has_workspace_role(workspace_id, ARRAY['owner','admin','manager','member']::public.member_role[])
  )
  WITH CHECK (
    public.has_workspace_role(workspace_id, ARRAY['owner','admin','manager','member']::public.member_role[])
    AND (
      project_id IS NULL OR EXISTS (
        SELECT 1 FROM public.projects p
        WHERE p.id = project_id AND p.workspace_id = workspace_id
      )
    )
  );

-- Goals, Routines, Relationships: enforce workspace membership inside WITH CHECK too
DROP POLICY IF EXISTS "goals_own" ON public.goals;
CREATE POLICY "goals_own" ON public.goals
  FOR ALL TO authenticated
  USING (owner_id = (select auth.uid()) AND public.is_workspace_member(workspace_id))
  WITH CHECK (owner_id = (select auth.uid()) AND public.is_workspace_member(workspace_id));

DROP POLICY IF EXISTS "routines_own" ON public.daily_routines;
CREATE POLICY "routines_own" ON public.daily_routines
  FOR ALL TO authenticated
  USING (owner_id = (select auth.uid()) AND public.is_workspace_member(workspace_id))
  WITH CHECK (owner_id = (select auth.uid()) AND public.is_workspace_member(workspace_id));

DROP POLICY IF EXISTS "relationships_own" ON public.relationships;
CREATE POLICY "relationships_own" ON public.relationships
  FOR ALL TO authenticated
  USING (owner_id = (select auth.uid()) AND public.is_workspace_member(workspace_id))
  WITH CHECK (owner_id = (select auth.uid()) AND public.is_workspace_member(workspace_id));

-- Memory Records: strict workspace + owner/visibility isolation on every verb
DROP POLICY IF EXISTS "memory_select_scoped" ON public.memory_records;
CREATE POLICY "memory_select_scoped" ON public.memory_records
  FOR SELECT TO authenticated
  USING (
    public.is_workspace_member(workspace_id)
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
    AND public.is_workspace_member(workspace_id)
    AND (organization_id IS NULL OR public.is_org_member(organization_id))
  );

DROP POLICY IF EXISTS "memory_update_own" ON public.memory_records;
CREATE POLICY "memory_update_own" ON public.memory_records
  FOR UPDATE TO authenticated
  USING (
    owner_id = (select auth.uid()) AND public.is_workspace_member(workspace_id)
  )
  WITH CHECK (
    owner_id = (select auth.uid())
    AND public.is_workspace_member(workspace_id)
    AND (organization_id IS NULL OR public.is_org_member(organization_id))
  );

DROP POLICY IF EXISTS "memory_delete_own" ON public.memory_records;
CREATE POLICY "memory_delete_own" ON public.memory_records
  FOR DELETE TO authenticated
  USING (
    owner_id = (select auth.uid()) AND public.is_workspace_member(workspace_id)
  );

-- Audit Logs: immutable append-only for authenticated self within own/member workspace
DROP POLICY IF EXISTS "audit_select_scoped" ON public.audit_logs;
CREATE POLICY "audit_select_scoped" ON public.audit_logs
  FOR SELECT TO authenticated
  USING (
    user_id = (select auth.uid())
    OR (workspace_id IS NOT NULL AND public.has_workspace_role(workspace_id, ARRAY['owner','admin']::public.member_role[]))
  );

DROP POLICY IF EXISTS "audit_insert_self" ON public.audit_logs;
CREATE POLICY "audit_insert_self" ON public.audit_logs
  FOR INSERT TO authenticated
  WITH CHECK (
    user_id = (select auth.uid())
    AND (workspace_id IS NULL OR public.is_workspace_member(workspace_id))
    AND (organization_id IS NULL OR public.is_org_member(organization_id))
  );

-- 4. Atomic Workspace Creation RPC (creates workspace + owner membership + audit entry)
CREATE OR REPLACE FUNCTION public.create_workspace_for_user(
  p_name text,
  p_type public.workspace_type DEFAULT 'professional',
  p_org_id uuid DEFAULT NULL
)
RETURNS public.workspaces
LANGUAGE plpgsql
SECURITY DEFINER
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

  IF p_org_id IS NOT NULL AND NOT public.is_org_admin(p_org_id) THEN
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

REVOKE ALL ON FUNCTION public.create_workspace_for_user(text, public.workspace_type, uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.create_workspace_for_user(text, public.workspace_type, uuid) TO authenticated;

-- 5. RLS-Enforced Semantic Memory Search RPC (SECURITY INVOKER preserves caller RLS)
CREATE OR REPLACE FUNCTION public.match_memory_records(
  p_workspace_id uuid,
  p_query_embedding vector(768),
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
    1 - (m.embedding OPERATOR(public.<=>) p_query_embedding) AS similarity
  FROM public.memory_records m
  WHERE m.workspace_id = p_workspace_id
    AND m.embedding IS NOT NULL
    AND m.confirmation_status <> 'rejected'::public.confirmation_status
    AND (m.expires_at IS NULL OR m.expires_at > now())
  ORDER BY m.embedding OPERATOR(public.<=>) p_query_embedding
  LIMIT GREATEST(1, LEAST(p_match_count, 25));
$$;

REVOKE ALL ON FUNCTION public.match_memory_records(uuid, vector, int) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.match_memory_records(uuid, vector, int) TO authenticated;
