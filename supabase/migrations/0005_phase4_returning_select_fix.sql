-- JABZEN AI — Phase 4 Migration 0005: Fix INSERT ... RETURNING RLS Snapshot Check
-- In PostgreSQL, INSERT ... RETURNING evaluates the table's SELECT policy using
-- a statement-start snapshot inside STABLE helper functions (`private.is_workspace_member`
-- and `private.is_org_member`), which cannot yet see a row inserted in the same statement.
-- Checking `owner_id = (select auth.uid())` directly on the new tuple fixes
-- `create_workspace_for_user` and PostgREST `.insert().select()` without weakening RLS.

DROP POLICY IF EXISTS "workspaces_select_member" ON public.workspaces;
CREATE POLICY "workspaces_select_member" ON public.workspaces
  FOR SELECT TO authenticated
  USING (
    owner_id = (select auth.uid())
    OR private.is_workspace_member(id)
  );

DROP POLICY IF EXISTS "orgs_select_member" ON public.organizations;
CREATE POLICY "orgs_select_member" ON public.organizations
  FOR SELECT TO authenticated
  USING (
    owner_id = (select auth.uid())
    OR private.is_org_member(id)
  );
