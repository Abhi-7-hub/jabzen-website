-- JABZEN AI — Phase 4 Migration 0004: Least-Privilege Table & Schema Grants
-- Required because Supabase Data API separates SQL GRANT privileges from RLS policies:
-- newly created tables in this project inherited only TRUNCATE/TRIGGER/REFERENCES for
-- anon/authenticated and lacked SELECT/INSERT/UPDATE/DELETE for `authenticated`.
--
-- Non-destructive, least-privilege:
--   - Revokes ALL table privileges (including TRUNCATE/TRIGGER/REFERENCES) from PUBLIC & anon
--   - Grants only required row verbs to `authenticated` (RLS enforces tenant isolation)
--   - Keeps `audit_logs` append-only (`SELECT, INSERT` only) and `profiles` `SELECT, UPDATE` only

GRANT USAGE ON SCHEMA public TO authenticated, service_role;

-- Clear default table grants (TRUNCATE, TRIGGER, REFERENCES) across all 19 tables
REVOKE ALL ON ALL TABLES IN SCHEMA public FROM PUBLIC, anon, authenticated;

-- Re-grant strictly scoped DML verbs to `authenticated` (service_role keeps full admin access)
GRANT SELECT, UPDATE ON TABLE public.profiles TO authenticated;

GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE
  public.user_preferences,
  public.consent_records,
  public.integration_permissions,
  public.organization_memberships,
  public.workspaces,
  public.workspace_memberships,
  public.teams,
  public.team_memberships,
  public.conversations,
  public.conversation_messages,
  public.projects,
  public.tasks,
  public.goals,
  public.daily_routines,
  public.relationships,
  public.memory_records
TO authenticated;

GRANT SELECT, INSERT, UPDATE ON TABLE public.organizations TO authenticated;

-- Audit logs are strictly immutable/append-only for authenticated users
GRANT SELECT, INSERT ON TABLE public.audit_logs TO authenticated;

-- Trigger-only helper should not be directly callable over RPC
REVOKE ALL ON FUNCTION public.touch_updated_at() FROM PUBLIC, anon, authenticated;
