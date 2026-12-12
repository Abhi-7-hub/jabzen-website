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

  const rollback = input.action === "rollback";
  if (rollback ? prop.status !== "active" : !["proposed", "validated"].includes(prop.status)) {
    return {
      ok: false,
      status: 409,
      error: rollback
        ? "Only active evolution proposals can be rolled back"
        : "Proposal already resolved.",
    };
  }
  if (input.action !== "reject") {
    if (!verifyConstitutionIntegrity().valid)
      return { ok: false, status: 500, error: "Invalid constitution." };
    for (const patch of rollback ? [prop.config_patch, prop.previous_snapshot] : [prop.config_patch]) {
      const parsed = EvolutionConfigPatchSchema.safeParse(patch);
      if (
        !parsed.success ||
        !Object.keys(parsed.data).length ||
        !validateEvolutionPatchPolicy(parsed.data).allowed
      )
        return { ok: false, status: 400, error: "Invalid behavioural patch or snapshot." };
    }
  }
  const { data, error } = await input.supabase
    .rpc("transition_evolution", {
      ws: input.workspaceId,
      proposal: prop.id,
      operation: input.action,
      expected: prop.config_patch,
      reason: input.reason ?? null,
    })
    .single();
  if (error || !data)
    return error?.code === "40001"
      ? { ok: false, status: 409, error: "Preferences or proposal changed. Refresh before continuing." }
      : { ok: false, status: 503, error: "Could not confirm the transaction. Refresh the registry." };
  return { ok: true, status: 200, proposal: data as DbEvolutionProposal };
}
