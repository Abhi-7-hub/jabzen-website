import { z } from "zod";
import { RetentionPolicySchema, UuidSchema } from "@/lib/validation/phase4";

export const CommunicationFormalitySchema = z.enum(["casual", "balanced", "formal"]);
export const ResponseLengthSchema = z.enum(["concise", "balanced", "detailed"]);
export const HumorLevelSchema = z.enum(["off", "subtle", "natural"]);
export const FriendlinessSchema = z.enum(["direct", "warm", "supportive"]);
export const VoicePersonaSchema = z.enum(["neutral", "female_warm", "male_calm"]);

export const UpdatePhase7PreferencesSchema = z.object({
  preferred_language: z.enum(["auto", "en", "hi", "hinglish"]).optional(),
  voice_enabled: z.boolean().optional(),
  autonomy_level: z.number().int().min(1).max(5).optional(),
  proactive_frequency: z.enum(["quiet", "balanced", "proactive"]).optional(),
  reduced_motion: z.boolean().optional(),
  communication_formality: CommunicationFormalitySchema.optional(),
  response_length: ResponseLengthSchema.optional(),
  humor_level: HumorLevelSchema.optional(),
  friendliness: FriendlinessSchema.optional(),
  preferred_style: z.string().trim().min(2).max(60).optional(),
  voice_persona: VoicePersonaSchema.optional(),
  evolution_autonomy_level: z.number().int().min(0).max(2).optional(),
});

export const ExperienceEventTypeSchema = z.enum([
  "helpful",
  "unhelpful",
  "user_correction",
  "accepted_output",
  "rejected_output",
  "preference_confirmed",
  "task_outcome",
  "workflow_failure",
  "improvement_proposal",
  "validation_result",
]);

export const CreateExperienceEventSchema = z.object({
  workspaceId: UuidSchema,
  conversationId: UuidSchema.nullable().optional(),
  messageId: UuidSchema.nullable().optional(),
  eventType: ExperienceEventTypeSchema,
  outcome: z.enum(["positive", "negative", "neutral", "pending"]).optional(),
  signalSummary: z.string().trim().max(300).default(""),
  suggestedChange: z.string().trim().max(240).optional(),
  dedupKey: z.string().trim().max(120).optional(),
  retentionPolicy: RetentionPolicySchema.default("temporary_90d"),
});

export const EvolutionConfigPatchSchema = z
  .object({
    communication_formality: CommunicationFormalitySchema.optional(),
    response_length: ResponseLengthSchema.optional(),
    humor_level: HumorLevelSchema.optional(),
    friendliness: FriendlinessSchema.optional(),
    preferred_style: z.string().trim().min(2).max(60).optional(),
    proactive_frequency: z.enum(["quiet", "balanced", "proactive"]).optional(),
    preferred_language: z.enum(["auto", "en", "hi", "hinglish"]).optional(),
  })
  .strict();

export const CreateEvolutionProposalSchema = z.object({
  workspaceId: UuidSchema,
  sourceExperienceId: UuidSchema.nullable().optional(),
  title: z.string().trim().min(3).max(120),
  problemObserved: z.string().trim().min(5).max(400),
  supportingEvidence: z.string().trim().min(3).max(400),
  proposedChange: z.string().trim().min(5).max(400),
  affectedCapabilities: z.array(z.string().trim().min(2).max(60)).min(1).max(6).default(["behavioural_dna"]),
  expectedBenefit: z.string().trim().min(3).max(300),
  potentialRisks: z.string().trim().min(3).max(300).default("Low risk reversible behavioural preference adjustment."),
  requiredValidation: z.string().trim().min(3).max(300).default("Schema validation, precedence check, and user approval."),
  configPatch: EvolutionConfigPatchSchema,
});

export const ResolveEvolutionProposalSchema = z.object({
  id: UuidSchema,
  workspaceId: UuidSchema,
  action: z.enum(["approve_apply", "reject", "rollback"]),
  reason: z.string().trim().max(240).optional(),
});
