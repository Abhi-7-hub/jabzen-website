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

export interface DbWorkspaceSummary {
  id: string;
  name: string;
  slug: string;
  type: WorkspaceType;
  role: MemberRole;
}

export interface SessionStatus {
  supabaseConfigured: boolean;
  authenticated: boolean;
  userId: string | null;
  workspaces: DbWorkspaceSummary[];
}
