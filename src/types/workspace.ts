export type CoreActivityState =
  | "idle"
  | "listening"
  | "thinking"
  | "speaking"
  | "executing"
  | "completed"
  | "attention"
  | "error"
  | "offline";

export type WorkspaceScope = "personal" | "professional";

export type LanguageMode = "auto" | "en" | "hi" | "hinglish";

export type AutonomyLevel = 1 | 2 | 3 | 4 | 5;

export type WorkspacePanelId =
  | "conversation"
  | "tasks"
  | "projects"
  | "team"
  | "content"
  | "approvals"
  | "calendar"
  | "reports"
  | "memory"
  | "integrations"
  | "automation"
  | "settings";

export type MemoryCategory =
  | "personal"
  | "professional"
  | "conversation"
  | "project"
  | "organization"
  | "team"
  | "brand"
  | "decision"
  | "preference"
  | "feedback"
  | "behavioural"
  | "working";

export interface MemoryRecord {
  id: string;
  category: MemoryCategory;
  title: string;
  content: string;
  source: string;
  timestamp: string;
  ownership: string;
  confidence: number;
  confirmationStatus: "confirmed" | "ai_inferred";
  retentionPolicy: "persistent" | "session";
}

export interface TaskRecord {
  id: string;
  title: string;
  project: string;
  owner: string;
  status: "open" | "blocked" | "completed";
  verifiedBy: string;
  isDemo: true;
}

export interface ApprovalRecord {
  id: string;
  title: string;
  workspace: string;
  requestedBy: string;
  status: "pending" | "approved" | "revision_requested";
  isDemo: true;
}

export interface ChatTurn {
  id: string;
  role: "user" | "assistant";
  content: string;
  timestamp: string;
  status?: "streaming" | "completed" | "interrupted" | "error";
  provider?: string | null;
  model?: string | null;
  memoriesUsedCount?: number;
  isPreview?: boolean;
}
