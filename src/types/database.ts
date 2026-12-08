export type WorkspaceType = "personal" | "professional";

export type MemberRole =
  | "owner"
  | "admin"
  | "manager"
  | "member"
  | "client_approver"
  | "viewer";

export type PersistentMemoryCategory =
  | "personal"
  | "professional"
  | "preference"
  | "conversation"
  | "project"
  | "task"
  | "goal"
  | "routine"
  | "relationship"
  | "decision"
  | "feedback"
  | "confirmed_fact"
  | "unconfirmed_info";

export type ConfirmationStatus = "confirmed" | "unconfirmed" | "ai_inferred" | "rejected";
export type RetentionPolicy = "session" | "temporary_30d" | "temporary_90d" | "persistent";
export type VisibilityScope = "private" | "workspace_team" | "organization";

export interface DbWorkspaceSummary {
  id: string;
  name: string;
  slug: string;
  type: WorkspaceType;
  role: MemberRole;
}

export interface DbMemoryRecord {
  id: string;
  workspace_id: string;
  owner_id: string;
  category: PersistentMemoryCategory;
  title: string;
  content: string;
  source: string;
  confidence: number;
  confirmation_status: ConfirmationStatus;
  visibility: VisibilityScope;
  retention_policy: RetentionPolicy;
  created_at: string;
  updated_at: string;
}

export interface DbUserPreferences {
  user_id: string;
  preferred_language: "auto" | "en" | "hi" | "hinglish";
  voice_enabled: boolean;
  autonomy_level: number;
  proactive_frequency: "quiet" | "balanced" | "proactive";
  reduced_motion: boolean;
  updated_at?: string;
}

export interface DbConsentRecord {
  id: string;
  user_id: string;
  workspace_id: string | null;
  consent_scope: string;
  granted: boolean;
  policy_version: string;
  granted_at: string | null;
  revoked_at: string | null;
  created_at: string;
}

export interface DbAuditLogRecord {
  id: string;
  user_id: string | null;
  workspace_id: string | null;
  action: string;
  resource_type: string;
  resource_id: string | null;
  outcome: string;
  metadata: Record<string, unknown>;
  created_at: string;
}

export interface SessionStatus {
  supabaseConfigured: boolean;
  authenticated: boolean;
  userId: string | null;
  email: string | null;
  workspaces: DbWorkspaceSummary[];
}
