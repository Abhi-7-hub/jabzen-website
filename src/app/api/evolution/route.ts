import { NextResponse } from "next/server";
import {
  requireAuthenticatedContext,
  requireWorkspaceMembership,
} from "@/lib/auth/guards";
import { runPhase7DeterministicEvaluation } from "@/lib/evolution/evaluator";
import {
  createEvolutionProposalSafe,
  listEvolutionRegistry,
  resolveEvolutionProposalSafe,
} from "@/lib/evolution/registry";
import { UuidSchema } from "@/lib/validation/phase4";
import {
  CreateEvolutionProposalSchema,
  ResolveEvolutionProposalSchema,
} from "@/lib/validation/phase7";

export async function GET(request: Request) {
  const auth = await requireAuthenticatedContext();
  if (!auth.ok) return auth.response;

  const { searchParams } = new URL(request.url);
  const parsedWs = UuidSchema.safeParse(searchParams.get("workspaceId"));
  if (!parsedWs.success) {
    return NextResponse.json({ error: "Valid workspaceId query parameter is required." }, { status: 400 });
  }

  const membership = await requireWorkspaceMembership(auth.supabase, auth.user.id, parsedWs.data);
  if (!membership.ok) return membership.response;

  const registry = await listEvolutionRegistry(auth.supabase, auth.user.id, parsedWs.data);
  return NextResponse.json(registry);
}

export async function POST(request: Request) {
  const auth = await requireAuthenticatedContext();
  if (!auth.ok) return auth.response;

  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  // Optional evaluation snapshot recording
  if (
    rawBody &&
    typeof rawBody === "object" &&
    "action" in rawBody &&
    (rawBody as { action?: unknown }).action === "record_evaluation"
  ) {
    const parsedWs = UuidSchema.safeParse((rawBody as { workspaceId?: unknown }).workspaceId);
    if (!parsedWs.success) {
      return NextResponse.json({ error: "Valid workspaceId is required." }, { status: 400 });
    }
    const membership = await requireWorkspaceMembership(
      auth.supabase,
      auth.user.id,
      parsedWs.data,
      ["owner", "admin", "manager", "member"]
    );
    if (!membership.ok) return membership.response;

    const report = runPhase7DeterministicEvaluation();
    const { data, error } = await auth.supabase
      .from("evaluation_runs")
      .insert({
        user_id: auth.user.id,
        workspace_id: parsedWs.data,
        constitution_version: report.constitutionVersion,
        suite_name: report.suiteName,
        baseline_score: report.baselineScore,
        post_change_score: report.postChangeScore,
        metrics: report.metrics,
      })
      .select("*")
      .single();

    if (error) {
      return NextResponse.json({ report, saved: false, migrationPending: true });
    }
    return NextResponse.json({ report, evaluationRun: data, saved: true }, { status: 201 });
  }

  const parsed = CreateEvolutionProposalSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid evolution proposal." },
      { status: 400 }
    );
  }

  const membership = await requireWorkspaceMembership(
    auth.supabase,
    auth.user.id,
    parsed.data.workspaceId,
    ["owner", "admin", "manager", "member"]
  );
  if (!membership.ok) return membership.response;

  const created = await createEvolutionProposalSafe({
    supabase: auth.supabase,
    userId: auth.user.id,
    workspaceId: parsed.data.workspaceId,
    sourceExperienceId: parsed.data.sourceExperienceId ?? null,
    title: parsed.data.title,
    problemObserved: parsed.data.problemObserved,
    supportingEvidence: parsed.data.supportingEvidence,
    proposedChange: parsed.data.proposedChange,
    affectedCapabilities: parsed.data.affectedCapabilities,
    expectedBenefit: parsed.data.expectedBenefit,
    potentialRisks: parsed.data.potentialRisks,
    requiredValidation: parsed.data.requiredValidation,
    configPatch: parsed.data.configPatch as Record<string, unknown>,
  });

  if (!created.ok) {
    return NextResponse.json({ error: created.error }, { status: created.status });
  }

  return NextResponse.json({ proposal: created.proposal }, { status: 201 });
}

export async function PATCH(request: Request) {
  const auth = await requireAuthenticatedContext();
  if (!auth.ok) return auth.response;

  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const parsed = ResolveEvolutionProposalSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid evolution action payload." },
      { status: 400 }
    );
  }

  const membership = await requireWorkspaceMembership(
    auth.supabase,
    auth.user.id,
    parsed.data.workspaceId,
    ["owner", "admin", "manager", "member"]
  );
  if (!membership.ok) return membership.response;

  const resolved = await resolveEvolutionProposalSafe({
    supabase: auth.supabase,
    userId: auth.user.id,
    workspaceId: parsed.data.workspaceId,
    id: parsed.data.id,
    action: parsed.data.action,
    reason: parsed.data.reason,
  });

  if (!resolved.ok) {
    return NextResponse.json({ error: resolved.error }, { status: resolved.status });
  }

  return NextResponse.json({ proposal: resolved.proposal });
}
