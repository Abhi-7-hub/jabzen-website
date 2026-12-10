import type { SupabaseClient } from "@supabase/supabase-js";
import { inspectSensitiveMemoryContent } from "@/lib/ai/embeddings/credential-guard";
import { validateEvolutionPatchPolicy } from "@/lib/dna/constitution";
import { recordAuditEvent } from "@/lib/auth/guards";
import type {
  DbEvolutionProposal,
  DbExperienceEvent,
  ExperienceEventType,
  ExperienceOutcome,
  RetentionPolicy,
} from "@/types/database";

function isMissingPhase7Table(err: { code?: string } | null): boolean {
  return Boolean(err && ["42P01", "PGRST205", "42703"].includes(err.code ?? ""));
}

export function deriveOutcome(
  eventType: ExperienceEventType,
  explicit?: ExperienceOutcome
): ExperienceOutcome {
  if (explicit) return explicit;
  if (eventType === "helpful" || eventType === "accepted_output" || eventType === "preference_confirmed") {
    return "positive";
  }
  if (eventType === "unhelpful" || eventType === "rejected_output" || eventType === "workflow_failure") {
    return "negative";
  }
  return "neutral";
}

export function inferLowRiskPatchFromFeedback(text: string): {
  title: string;
  proposedChange: string;
  configPatch: Record<string, unknown>;
} | null {
  const lower = text.toLowerCase();
  if (!lower.trim()) return null;

  if (/\b(?:shorter|concise|brief|too\s+long|short\s+replies|kam\s+likho)\b/.test(lower)) {
    return {
      title: "Prefer concise response length",
      proposedChange: "Set default response_length to 'concise' for this user.",
      configPatch: { response_length: "concise" },
    };
  }
  if (/\b(?:detailed|more\s+detail|in-depth|elaborate|detail\s+mein)\b/.test(lower)) {
    return {
      title: "Prefer detailed explanations",
      proposedChange: "Set default response_length to 'detailed' for this user.",
      configPatch: { response_length: "detailed" },
    };
  }
  if (/\b(?:casual|friendly|informal)\b/.test(lower)) {
    return {
      title: "Use casual conversational tone",
      proposedChange: "Set communication_formality to 'casual'.",
      configPatch: { communication_formality: "casual" },
    };
  }
  if (/\b(?:formal|strictly\s+professional|executive)\b/.test(lower)) {
    return {
      title: "Use formal executive tone",
      proposedChange: "Set communication_formality to 'formal'.",
      configPatch: { communication_formality: "formal" },
    };
  }
  if (/\b(?:hinglish)\b/.test(lower)) {
    return {
      title: "Prefer Hinglish language mode",
      proposedChange: "Set preferred_language to 'hinglish'.",
      configPatch: { preferred_language: "hinglish" },
    };
  }
  return null;
}

export async function recordExperienceEvent(input: {
  supabase: SupabaseClient;
  userId: string;
  workspaceId: string;
  conversationId?: string | null;
  messageId?: string | null;
  eventType: ExperienceEventType;
  outcome?: ExperienceOutcome;
  signalSummary: string;
  suggestedChange?: string;
  dedupKey?: string;
  retentionPolicy?: RetentionPolicy;
}): Promise<{
  ok: boolean;
  status: number;
  duplicate?: boolean;
  migrationPending?: boolean;
  event?: DbExperienceEvent;
  generatedProposal?: DbEvolutionProposal | null;
  error?: string;
}> {
  const combinedText = `${input.signalSummary}\n${input.suggestedChange || ""}`.trim();
  const guard = inspectSensitiveMemoryContent(combinedText);
  if (!guard.safe) {
    return {
      ok: false,
      status: 400,
      error: guard.reason || "Feedback containing secrets or credentials is rejected.",
    };
  }

  const { data: consentRow } = await input.supabase
    .from("consent_records")
    .select("granted")
    .eq("user_id", input.userId)
    .in("consent_scope", ["memory_learning", "evolution_learning"])
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  const consentGranted = consentRow ? Boolean(consentRow.granted) : true;
  const computedDedupKey =
    input.dedupKey ||
    (input.messageId ? `msg:${input.messageId}:${input.eventType}` : null);

  if (computedDedupKey) {
    const existing = await input.supabase
      .from("experience_events")
      .select("*")
      .eq("user_id", input.userId)
      .eq("workspace_id", input.workspaceId)
      .eq("event_type", input.eventType)
      .eq("dedup_key", computedDedupKey)
      .maybeSingle();

    if (existing.error && isMissingPhase7Table(existing.error)) {
      return {
        ok: false,
        status: 503,
        migrationPending: true,
        error: "Apply Phase 7 migration 0008 to persist experience events.",
      };
    }

    if (existing.data) {
      return {
        ok: true,
        status: 200,
        duplicate: true,
        event: existing.data as DbExperienceEvent,
        generatedProposal: null,
      };
    }
  }

  const outcome = deriveOutcome(input.eventType, input.outcome);
  const { data: createdEvent, error: insertErr } = await input.supabase
    .from("experience_events")
    .insert({
      user_id: input.userId,
      workspace_id: input.workspaceId,
      conversation_id: input.conversationId ?? null,
      message_id: input.messageId ?? null,
      event_type: input.eventType,
      outcome,
      signal_summary: input.signalSummary.trim().slice(0, 300),
      evidence: input.suggestedChange
        ? { suggested_change: input.suggestedChange.slice(0, 240) }
        : {},
      consent_granted: consentGranted,
      retention_policy: input.retentionPolicy ?? "temporary_90d",
      evaluation_status: "pending",
      dedup_key: computedDedupKey,
    })
    .select("*")
    .single();

  if (insertErr) {
    if (isMissingPhase7Table(insertErr)) {
      return {
        ok: false,
        status: 503,
        migrationPending: true,
        error: "Apply Phase 7 migration 0008 to persist experience events.",
      };
    }
    if (insertErr.code === "23505" && computedDedupKey) {
      const retryExisting = await input.supabase
        .from("experience_events")
        .select("*")
        .eq("user_id", input.userId)
        .eq("workspace_id", input.workspaceId)
        .eq("event_type", input.eventType)
        .eq("dedup_key", computedDedupKey)
        .maybeSingle();
      if (retryExisting.data) {
        return {
          ok: true,
          status: 200,
          duplicate: true,
          event: retryExisting.data as DbExperienceEvent,
          generatedProposal: null,
        };
      }
    }
    return { ok: false, status: 500, error: "Unable to record experience event." };
  }

  await recordAuditEvent(input.supabase, {
    userId: input.userId,
    workspaceId: input.workspaceId,
    action: "experience.recorded",
    resourceType: "experience_event",
    resourceId: createdEvent.id,
    metadata: { eventType: input.eventType, outcome },
  });

  // Never auto-modify active behaviour or Core DNA: convert actionable feedback into a reviewable proposal only
  let generatedProposal: DbEvolutionProposal | null = null;
  if (
    consentGranted &&
    (input.eventType === "user_correction" || input.eventType === "unhelpful")
  ) {
    const inferred = inferLowRiskPatchFromFeedback(
      `${input.signalSummary} ${input.suggestedChange || ""}`
    );
    if (inferred && validateEvolutionPatchPolicy(inferred.configPatch).allowed) {
      const versionTag = `v1.0.${Date.now().toString().slice(-6)}`;
      const { data: prop } = await input.supabase
        .from("evolution_proposals")
        .insert({
          user_id: input.userId,
          workspace_id: input.workspaceId,
          source_experience_id: createdEvent.id,
          constitution_version: "1.0.0",
          version_tag: versionTag,
          title: inferred.title,
          problem_observed: input.signalSummary.trim() || `User marked reply ${input.eventType}.`,
          supporting_evidence: `Experience event ${createdEvent.id} (${input.eventType}).`,
          proposed_change: inferred.proposedChange,
          affected_capabilities: ["behavioural_dna"],
          expected_benefit: "Aligns response style/length with observed user correction.",
          potential_risks: "Low risk reversible behavioural preference update.",
          required_validation: "Policy check + user approval required before activation.",
          requires_approval: true,
          autonomy_level: 2,
          config_patch: inferred.configPatch,
          status: "proposed",
        })
        .select("*")
        .single();

      if (prop) {
        generatedProposal = prop as DbEvolutionProposal;
      }
    }
  }

  return {
    ok: true,
    status: 201,
    event: createdEvent as DbExperienceEvent,
    generatedProposal,
  };
}
