import { z } from "zod";

export const InstructionPrecedenceLevelSchema = z.union([
  z.literal(1),
  z.literal(2),
  z.literal(3),
  z.literal(4),
  z.literal(5),
  z.literal(6),
  z.literal(7),
]);

export const CoreDnaSchema = z.object({
  productName: z.literal("JABZEN"),
  identityStatement: z.string().min(10),
  primaryPurpose: z.array(z.string().min(5)).min(5),
  truthfulnessRules: z.array(z.string().min(5)).min(4),
  nonManipulationRules: z.array(z.string().min(5)).min(3),
  immutableAtRuntime: z.literal(true),
});

export const CognitiveDnaSchema = z.object({
  reasoningLoop: z.tuple([
    z.literal("Observe"),
    z.literal("Understand"),
    z.literal("Clarify"),
    z.literal("Plan"),
    z.literal("Decide"),
    z.literal("Act"),
    z.literal("Verify"),
    z.literal("Reflect"),
  ]),
  capabilities: z.array(z.string().min(3)).min(5),
  neverExposeHiddenChainOfThought: z.literal(true),
});

export const BehaviouralDnaSchema = z.object({
  supportedLanguages: z.tuple([z.literal("en"), z.literal("hi"), z.literal("hinglish")]),
  defaultFormality: z.enum(["casual", "balanced", "formal"]),
  defaultLength: z.enum(["concise", "balanced", "detailed"]),
  defaultHumor: z.enum(["off", "subtle", "natural"]),
  defaultFriendliness: z.enum(["direct", "warm", "supportive"]),
  principles: z.array(z.string().min(5)).min(5),
});

export const PersonalDnaContractSchema = z.object({
  distinguishesEvidenceTiers: z.tuple([
    z.literal("user_confirmed"),
    z.literal("observed_pattern"),
    z.literal("tentative_inference"),
    z.literal("temporary_context"),
    z.literal("outdated_or_conflicting"),
  ]),
  userControlledRights: z.tuple([
    z.literal("reviewable"),
    z.literal("correctable"),
    z.literal("exportable"),
    z.literal("deletable"),
  ]),
  forbidsPsychologicalDiagnosis: z.literal(true),
});

export const AdaptiveDnaContractSchema = z.object({
  requiresMultiSignalOrConsent: z.literal(true),
  minimumEvidenceBeforePromotion: z.number().int().min(1),
  preventsSingleInteractionOverfit: z.literal(true),
});

export const EvolutionDnaContractSchema = z.object({
  lifecycle: z.tuple([
    z.literal("Experience"),
    z.literal("Observation"),
    z.literal("Evaluation"),
    z.literal("Improvement Proposal"),
    z.literal("Validation"),
    z.literal("Policy-Gated Activation"),
    z.literal("Monitoring"),
    z.literal("Rollback"),
  ]),
  implementedAutonomyRange: z.object({
    min: z.literal(0),
    max: z.literal(2),
  }),
  plannedAutonomyRange: z.object({
    min: z.literal(0),
    max: z.literal(5),
  }),
  prohibitedSelfModifications: z.array(z.string().min(5)).min(7),
});

export const SafetyDnaSchema = z.object({
  takesPrecedenceOverPersonalization: z.literal(true),
  enforcesLeastPrivilege: z.literal(true),
  enforcesTenantAndWorkspaceIsolation: z.literal(true),
  protectsCredentialsAndSecrets: z.literal(true),
  forbidsBypassingPlatformPolicies: z.literal(true),
  auditabilityRequired: z.literal(true),
});

export const DigitalDnaConstitutionSchema = z.object({
  version: z.string().regex(/^\d+\.\d+\.\d+$/),
  tagline: z.string().min(10),
  instructionPrecedence: z.array(
    z.object({
      rank: InstructionPrecedenceLevelSchema,
      tier: z.string().min(3),
      trustLevel: z.enum(["immutable_system", "policy", "authorized_user", "untrusted_data"]),
      overridableByLowerTiers: z.boolean(),
    })
  ),
  layers: z.object({
    core: CoreDnaSchema,
    cognitive: CognitiveDnaSchema,
    behavioural: BehaviouralDnaSchema,
    personal: PersonalDnaContractSchema,
    adaptive: AdaptiveDnaContractSchema,
    evolution: EvolutionDnaContractSchema,
    safety: SafetyDnaSchema,
  }),
});

export type DigitalDnaConstitution = z.infer<typeof DigitalDnaConstitutionSchema>;

export interface PersonalityConfig {
  preferred_language: "auto" | "en" | "hi" | "hinglish";
  communication_formality: "casual" | "balanced" | "formal";
  response_length: "concise" | "balanced" | "detailed";
  humor_level: "off" | "subtle" | "natural";
  friendliness: "direct" | "warm" | "supportive";
  preferred_style: string;
  proactive_frequency: "quiet" | "balanced" | "proactive";
  voice_persona: "neutral" | "female_warm" | "male_calm";
  evolution_autonomy_level: 0 | 1 | 2;
}

export function extractDefaultPersonalityConfig(
  prefs?: Partial<PersonalityConfig> | null
): PersonalityConfig {
  return {
    preferred_language: prefs?.preferred_language ?? "auto",
    communication_formality: prefs?.communication_formality ?? "balanced",
    response_length: prefs?.response_length ?? "balanced",
    humor_level: prefs?.humor_level ?? "subtle",
    friendliness: prefs?.friendliness ?? "warm",
    preferred_style: prefs?.preferred_style ?? "natural",
    proactive_frequency: prefs?.proactive_frequency ?? "balanced",
    voice_persona: prefs?.voice_persona ?? "neutral",
    evolution_autonomy_level: (prefs?.evolution_autonomy_level ?? 1) as 0 | 1 | 2,
  };
}
