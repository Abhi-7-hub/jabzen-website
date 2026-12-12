import type { SupabaseClient } from "@supabase/supabase-js";
import { recordAuditEvent } from "@/lib/auth/guards";
import {
  JABZEN_CONSTITUTION,
  validateEvolutionPatchPolicy,
  verifyConstitutionIntegrity,
} from "@/lib/dna/constitution";
import { EvolutionConfigPatchSchema } from "@/lib/validation/phase7";
import type { DbEvolutionProposal } from "@/types/database";

function isMissingEvolutionSchema(err: { code?: string } | null): boolean {
  return Boolean(err && ["42P01", "PGRST205", "42703"].includes(err.code ?? ""));
}

const SNAPSHOT_PREF_KEYS = [
  "preferred_language",
  "proactive_frequency",
  "communication_formality",
  "response_length",
  "humor_level",
  "friendliness",
  "preferred_style",
] as const;

function getDefaultPrefValue(key: (typeof SNAPSHOT_PREF_KEYS)[number]): string {
  if (
    key === "communication_formality" ||
    key === "response_length" ||
    key === "proactive_frequency"
  ) {
    return "balanced";
  }
  if (key === "humor_level") return "subtle";
  if (key === "friendliness") return "warm";
  if (key === "preferred_language") return "auto";
  return "natural";
}

export async function listEvolutionRegistry(
  supabase: SupabaseClient,
  userId: string,
  workspaceId: string
): Promise<{
  proposals: DbEvolutionProposal[];
  activeProposal: DbEvolutionProposal | null;
  migrationPending: boolean;
}> {
  const { data, error } = await supabase
    .from("evolution_proposals")
    .select("*")
    .eq("workspace_id", workspaceId)
    .eq("user_id", userId)
    .order("created_at", { ascending: false })
    .limit(30);

  if (error) {
    if (isMissingEvolutionSchema(error)) {
      return { proposals: [], activeProposal: null, migrationPending: true };
    }
    return { proposals: [], activeProposal: null, migrationPending: false };
  }

  const proposals = (data ?? []) as DbEvolutionProposal[];
  const activeProposal = proposals.find((p) => p.status === "active") ?? null;
  return { proposals, activeProposal, migrationPending: false };
}

export async function createEvolutionProposalSafe(input: {
  supabase: SupabaseClient;
  userId: string;
  workspaceId: string;
  sourceExperienceId?: string | null;
  title: string;
  problemObserved: string;
  supportingEvidence: string;
  proposedChange: string;
  affectedCapabilities: string[];
  expectedBenefit: string;
  potentialRisks: string;
  requiredValidation: string;
  configPatch: Record<string, unknown>;
}): Promise<{
  ok: boolean;
  status: number;
  proposal?: DbEvolutionProposal;
  error?: string;
}> {
  const integrity = verifyConstitutionIntegrity();
  if (!integrity.valid) {
    return { ok: false, status: 500, error: integrity.reason || "Constitution integrity invalid." };
  }

  const policy = validateEvolutionPatchPolicy(input.configPatch);
  if (!policy.allowed) {
    return { ok: false, status: 400, error: policy.reason || "Forbidden evolution patch." };
  }

  const parsedPatch = EvolutionConfigPatchSchema.safeParse(input.configPatch);
  if (!parsedPatch.success) {
    return {
      ok: false,
      status: 400,
      error: parsedPatch.error.issues[0]?.message || "Invalid behavioural config patch.",
    };
  }

  const { data: prevActive } = await input.supabase
    .from("evolution_proposals")
    .select("id")
    .eq("workspace_id", input.workspaceId)
    .eq("user_id", input.userId)
    .eq("status", "active")
    .order("activated_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  const versionTag = `v${JABZEN_CONSTITUTION.version}-ev.${Date.now().toString().slice(-6)}`;

  const { data, error } = await input.supabase
    .from("evolution_proposals")
    .insert({
      user_id: input.userId,
      workspace_id: input.workspaceId,
      source_experience_id: input.sourceExperienceId ?? null,
      constitution_version: integrity.version,
      version_tag: versionTag,
      previous_version_id: prevActive?.id ?? null,
      title: input.title,
      problem_observed: input.problemObserved,
      supporting_evidence: input.supportingEvidence,
      proposed_change: input.proposedChange,
      affected_capabilities: input.affectedCapabilities,
      expected_benefit: input.expectedBenefit,
      potential_risks: input.potentialRisks,
      required_validation: input.requiredValidation,
      requires_approval: true,
      autonomy_level: 2,
      config_patch: parsedPatch.data,
      status: "proposed",
    })
    .select("*")
    .single();

  if (error || !data) {
    const missing = isMissingEvolutionSchema(error);
    return {
      ok: false,
      status: missing ? 503 : 500,
      error: missing
        ? "Apply Phase 7 migration 0008 before saving evolution proposals."
        : "Unable to create evolution proposal.",
    };
  }

  await recordAuditEvent(input.supabase, {
    userId: input.userId,
    workspaceId: input.workspaceId,
    action: "evolution.proposed",
    resourceType: "evolution_proposal",
    resourceId: data.id,
    metadata: { versionTag, affectedCapabilities: input.affectedCapabilities },
  });

  return { ok: true, status: 201, proposal: data as DbEvolutionProposal };
}

export async function resolveEvolutionProposalSafe(input: {
  supabase: SupabaseClient;
  userId: string;
  workspaceId: string;
  id: string;
  action: "approve_apply" | "reject" | "rollback";
  reason?: string;
}): Promise<{
  ok: boolean;
  status: number;
  proposal?: DbEvolutionProposal;
  error?: string;
}> {
  const { data: prop, error: loadErr } = await input.supabase
    .from("evolution_proposals")
    .select("*")
    .eq("id", input.id)
    .eq("workspace_id", input.workspaceId)
    .eq("user_id", input.userId)
    .maybeSingle();

  if (loadErr || !prop) {
    return { ok: false, status: 404, error: "Evolution proposal not found or forbidden." };
  }

  if (input.action === "reject") {
    if (prop.status !== "proposed" && prop.status !== "validated") {
      return {
        ok: false,
        status: 409,
        error: `Cannot reject proposal in '${prop.status}' state.`,
      };
    }

    const { data: rejected, error: rejErr } = await input.supabase
      .from("evolution_proposals")
      .update({
        status: "rejected",
        validation_notes: input.reason || "Rejected by user review.",
      })
      .eq("id", prop.id)
      .eq("user_id", input.userId)
      .select("*")
      .single();

    if (rejErr || !rejected) {
      return { ok: false, status: 500, error: "Unable to reject evolution proposal." };
    }

    await recordAuditEvent(input.supabase, {
      userId: input.userId,
      workspaceId: input.workspaceId,
      action: "evolution.rejected",
      resourceType: "evolution_proposal",
      resourceId: prop.id,
    });

    return { ok: true, status: 200, proposal: rejected as DbEvolutionProposal };
  }

  if (input.action === "approve_apply") {
    if (prop.status !== "proposed" && prop.status !== "validated") {
      return {
        ok: false,
        status: 409,
        error: `Cannot apply proposal in '${prop.status}' state.`,
      };
    }

    const integrity = verifyConstitutionIntegrity();
    if (!integrity.valid) {
      return { ok: false, status: 500, error: "Constitution integrity check failed." };
    }

    const patch = (prop.config_patch ?? {}) as Record<string, unknown>;
    const policy = validateEvolutionPatchPolicy(patch);
    if (!policy.allowed) {
      return { ok: false, status: 400, error: policy.reason || "Policy check failed." };
    }

    // Snapshot existing user_preferences before applying patch for clean deterministic rollback
    const { data: currentPrefs } = await input.supabase
      .from("user_preferences")
      .select(SNAPSHOT_PREF_KEYS.join(", "))
      .eq("user_id", input.userId)
      .maybeSingle();

    const snapshot: Record<string, unknown> = {};
    const prefRecord = (currentPrefs ?? {}) as Record<string, unknown>;
    for (const key of SNAPSHOT_PREF_KEYS) {
      if (key in patch) {
        snapshot[key] = prefRecord[key] ?? getDefaultPrefValue(key);
      }
    }

    const { error: upsertErr } = await input.supabase
      .from("user_preferences")
      .upsert(
        {
          user_id: input.userId,
          ...patch,
        },
        { onConflict: "user_id" }
      );

    if (upsertErr) {
      return { ok: false, status: 500, error: "Unable to apply behavioural configuration." };
    }

    const { data: activeRow, error: actErr } = await input.supabase
      .from("evolution_proposals")
      .update({
        status: "active",
        previous_snapshot: snapshot,
        validation_notes: "Constitution integrity & policy checks passed; approved by user.",
        activated_at: new Date().toISOString(),
      })
      .eq("id", prop.id)
      .eq("user_id", input.userId)
      .select("*")
      .single();

    if (actErr || !activeRow) {
      return { ok: false, status: 500, error: "Preferences updated, but version record failed." };
    }

    await recordAuditEvent(input.supabase, {
      userId: input.userId,
      workspaceId: input.workspaceId,
      action: "evolution.activated",
      resourceType: "evolution_proposal",
      resourceId: prop.id,
      metadata: { versionTag: prop.version_tag, patchKeys: Object.keys(patch) },
    });

    return { ok: true, status: 200, proposal: activeRow as DbEvolutionProposal };
  }

  // Rollback action: only active proposals may be rolled back
  if (prop.status !== "active") {
    return {
      ok: false,
      status: 409,
      error: `Only active evolution proposals can be rolled back (current state: '${prop.status}').`,
    };
  }

  const rawSnapshot = (prop.previous_snapshot ?? {}) as Record<string, unknown>;
  const patch = (prop.config_patch ?? {}) as Record<string, unknown>;
  const rollbackFields: Record<string, unknown> = { ...rawSnapshot };

  // Guarantee fallback defaults if previous_snapshot was missing keys modified by config_patch
  if (Object.keys(rollbackFields).length === 0) {
    for (const key of SNAPSHOT_PREF_KEYS) {
      if (key in patch) {
        rollbackFields[key] = getDefaultPrefValue(key);
      }
    }
  }

  const policyRollback =
    Object.keys(rollbackFields).length === 0
      ? { allowed: true }
      : validateEvolutionPatchPolicy(rollbackFields);
  if (!policyRollback.allowed) {
    return { ok: false, status: 400, error: "Rollback snapshot invalid." };
  }

  if (Object.keys(rollbackFields).length > 0) {
    const { error: restoreErr } = await input.supabase
      .from("user_preferences")
      .upsert({ user_id: input.userId, ...rollbackFields }, { onConflict: "user_id" });

    if (restoreErr) {
      return { ok: false, status: 500, error: "Failed to restore previous preferences snapshot." };
    }
  }

  const { data: rolledBack, error: rbErr } = await input.supabase
    .from("evolution_proposals")
    .update({
      status: "rolled_back",
      rollback_reason: input.reason || "Rolled back by user.",
      rolled_back_at: new Date().toISOString(),
    })
    .eq("id", prop.id)
    .eq("user_id", input.userId)
    .select("*")
    .single();

  if (rbErr || !rolledBack) {
    return { ok: false, status: 500, error: "Preferences restored, but rollback status update failed." };
  }

  await recordAuditEvent(input.supabase, {
    userId: input.userId,
    workspaceId: input.workspaceId,
    action: "evolution.rolled_back",
    resourceType: "evolution_proposal",
    resourceId: prop.id,
    metadata: { versionTag: prop.version_tag },
  });

  return { ok: true, status: 200, proposal: rolledBack as DbEvolutionProposal };
}
