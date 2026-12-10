import { z } from "zod";

export const UuidSchema = z.string().uuid("Invalid UUID identifier.");

/**
 * Accepts canonical lowercase ("personal" | "professional") as well as legacy
 * mixed-case values (e.g. "Personal" | "Professional") cleanly via normalization.
 */
export const WorkspaceScopeSchema = z.preprocess(
  (value) => (typeof value === "string" ? value.trim().toLowerCase() : value),
  z.enum(["personal", "professional"])
);

export const CreateWorkspaceSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Workspace name must be at least 2 characters.")
    .max(80, "Workspace name must be at most 80 characters."),
  type: WorkspaceScopeSchema.default("professional"),
});

export const MemoryCategorySchema = z.enum([
  "personal",
  "professional",
  "preference",
  "communication",
  "conversation",
  "project",
  "task",
  "goal",
  "routine",
  "relationship",
  "decision",
  "feedback",
  "workflow",
  "team",
  "behavioural",
  "confirmed_fact",
  "unconfirmed_info",
]);

export const ConfirmationStatusSchema = z.enum([
  "confirmed",
  "unconfirmed",
  "ai_inferred",
  "rejected",
]);

export const RetentionPolicySchema = z.enum([
  "session",
  "temporary_30d",
  "temporary_90d",
  "persistent",
]);

export const VisibilityScopeSchema = z.enum([
  "private",
  "workspace_team",
  "organization",
]);

export const CreateMemorySchema = z.object({
  workspaceId: UuidSchema,
  category: MemoryCategorySchema,
  title: z.string().trim().min(1, "Title is required.").max(120, "Title too long."),
  content: z.string().trim().min(1, "Content is required.").max(4000, "Content too long."),
  source: z.string().trim().min(1).max(80).default("User Confirmed"),
  confirmationStatus: ConfirmationStatusSchema.default("confirmed"),
  visibility: VisibilityScopeSchema.default("private"),
  retentionPolicy: RetentionPolicySchema.default("persistent"),
  importance: z.coerce.number().int().min(1).max(5).default(3),
  sourceConversationId: UuidSchema.nullable().optional(),
});

export const UpdateMemorySchema = z.object({
  id: UuidSchema,
  workspaceId: UuidSchema,
  category: MemoryCategorySchema.optional(),
  title: z.string().trim().min(1).max(120).optional(),
  content: z.string().trim().min(1).max(4000).optional(),
  confirmationStatus: ConfirmationStatusSchema.optional(),
  visibility: VisibilityScopeSchema.optional(),
  retentionPolicy: RetentionPolicySchema.optional(),
  importance: z.coerce.number().int().min(1).max(5).optional(),
});

export const UpdatePreferencesSchema = z.object({
  preferred_language: z.enum(["auto", "en", "hi", "hinglish"]).optional(),
  voice_enabled: z.boolean().optional(),
  autonomy_level: z.number().int().min(1).max(5).optional(),
  proactive_frequency: z.enum(["quiet", "balanced", "proactive"]).optional(),
  reduced_motion: z.boolean().optional(),
});

export const RecordConsentSchema = z.object({
  workspaceId: UuidSchema.nullable().optional(),
  consentScope: z
    .string()
    .trim()
    .min(2)
    .max(64)
    .regex(/^[a-z0-9_]+$/, "Consent scope must be lowercase alphanumeric/underscore."),
  granted: z.boolean(),
  policyVersion: z.string().trim().min(1).max(16).default("1.0"),
});
