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
  | "dna"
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
  | "communication"
  | "workflow"
  | "goal"
  | "routine"
  | "relationship"
  | "feedback"
  | "behavioural"
  | "confirmed_fact"
  | "working";

export interface MemoryRecord {
  id: string;
  category: MemoryCategory;
  title: string;
  content: string;
  source: string;
  timestamp: string;
  updatedAt?: string;
  ownership: string;
  confidence: number;
  confirmationStatus: "confirmed" | "unconfirmed" | "ai_inferred" | "rejected";
  retentionPolicy: "persistent" | "session" | "temporary_30d" | "temporary_90d";
  visibility?: "private" | "workspace_team" | "organization";
  importance?: number;
  embeddingStatus?: "pending" | "indexed" | "failed" | "lexical_only";
  embeddingProvider?: string | null;
  embeddingModel?: string | null;
  embeddingError?: string | null;
  sourceConversationId?: string | null;
  lastRetrievedAt?: string | null;
  retrievalCount?: number;
  semanticSimilarity?: number;
  lexicalScore?: number;
  combinedScore?: number;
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
  pendingRequest?: { key: string; userTurnId: string; language: LanguageMode };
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
