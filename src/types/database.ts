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
  | "communication"
  | "conversation"
  | "project"
  | "task"
  | "goal"
  | "routine"
  | "relationship"
  | "decision"
  | "feedback"
  | "workflow"
  | "team"
  | "behavioural"
  | "confirmed_fact"
  | "unconfirmed_info";

export type EmbeddingStatus = "pending" | "indexed" | "failed" | "lexical_only";
export type MemoryProposalStatus = "pending" | "approved" | "rejected" | "superseded";

export type ConfirmationStatus = "confirmed" | "unconfirmed" | "ai_inferred" | "rejected";
export type RetentionPolicy = "session" | "temporary_30d" | "temporary_90d" | "persistent";
export type VisibilityScope = "private" | "workspace_team" | "organization";
export type ConversationMessageStatus = "streaming" | "completed" | "interrupted" | "error";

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
  importance?: number;
  embedding_status?: EmbeddingStatus;
  embedding_provider?: string | null;
  embedding_model?: string | null;
  embedding_dimension?: number | null;
  embedding_error?: string | null;
  source_conversation_id?: string | null;
  last_retrieved_at?: string | null;
  retrieval_count?: number;
  created_at: string;
  updated_at: string;
  semantic_similarity?: number;
  lexical_score?: number;
  combined_score?: number;
}

export interface DbMemoryProposal {
  id: string;
  workspace_id: string;
  user_id: string;
  source_conversation_id: string | null;
  category: PersistentMemoryCategory;
  title: string;
  content: string;
  rationale: string | null;
  importance: number;
  confidence: number;
  status: MemoryProposalStatus;
  approved_memory_id: string | null;
  created_at: string;
  resolved_at: string | null;
}

export interface DbConversation {
  id: string;
  workspace_id: string;
  user_id: string;
  title: string | null;
  language_mode: "auto" | "en" | "hi" | "hinglish";
  created_at: string;
  updated_at: string;
}

export interface DbConversationMessage {
  id: string;
  conversation_id: string;
  workspace_id: string;
  user_id: string;
  role: "user" | "assistant" | "system";
  content: string;
  provider: string | null;
  model: string | null;
  status?: ConversationMessageStatus;
  client_request_id?: string | null;
  token_usage: Record<string, unknown> | null;
  metadata?: Record<string, unknown> | null;
  created_at: string;
}

export interface DbUserPreferences {
  user_id: string;
  preferred_language: "auto" | "en" | "hi" | "hinglish";
  voice_enabled: boolean;
  autonomy_level: number;
  proactive_frequency: "quiet" | "balanced" | "proactive";
  reduced_motion: boolean;
  communication_formality?: "casual" | "balanced" | "formal";
  response_length?: "concise" | "balanced" | "detailed";
  humor_level?: "off" | "subtle" | "natural";
  friendliness?: "direct" | "warm" | "supportive";
  preferred_style?: string;
  voice_persona?: "neutral" | "female_warm" | "male_calm";
  evolution_autonomy_level?: 0 | 1 | 2;
  updated_at?: string;
}

export type ExperienceEventType =
  | "helpful"
  | "unhelpful"
  | "user_correction"
  | "accepted_output"
  | "rejected_output"
  | "preference_confirmed"
  | "task_outcome"
  | "workflow_failure"
  | "improvement_proposal"
  | "validation_result";

export type ExperienceOutcome = "positive" | "negative" | "neutral" | "pending";

export interface DbExperienceEvent {
  id: string;
  user_id: string;
  workspace_id: string;
  conversation_id: string | null;
  message_id: string | null;
  event_type: ExperienceEventType;
  outcome: ExperienceOutcome;
  signal_summary: string;
  evidence: Record<string, unknown>;
  consent_granted: boolean;
  retention_policy: RetentionPolicy;
  evaluation_status: "pending" | "reviewed" | "promoted" | "dismissed";
  dedup_key: string | null;
  created_at: string;
}

export type EvolutionProposalStatus =
  | "proposed"
  | "validated"
  | "active"
  | "rolled_back"
  | "rejected";

export interface DbEvolutionProposal {
  id: string;
  user_id: string;
  workspace_id: string;
  source_experience_id: string | null;
  constitution_version: string;
  version_tag: string;
  previous_version_id: string | null;
  title: string;
  problem_observed: string;
  supporting_evidence: string;
  proposed_change: string;
  affected_capabilities: string[];
  expected_benefit: string;
  potential_risks: string;
  required_validation: string;
  requires_approval: boolean;
  autonomy_level: number;
  config_patch: Record<string, unknown>;
  previous_snapshot: Record<string, unknown>;
  status: EvolutionProposalStatus;
  validation_notes: string | null;
  rollback_reason: string | null;
  created_at: string;
  activated_at: string | null;
  rolled_back_at: string | null;
}

export interface DbEvaluationRun {
  id: string;
  user_id: string;
  workspace_id: string;
  constitution_version: string;
  evolution_version_tag: string | null;
  suite_name: string;
  baseline_score: number;
  post_change_score: number;
  metrics: Record<string, unknown>;
  created_at: string;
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
