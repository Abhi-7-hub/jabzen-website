import { NextResponse } from "next/server";
import { getActiveAiAvailability } from "@/lib/ai/orchestrator";
import { requireAuthenticatedContext } from "@/lib/auth/guards";
import { buildLiveCapabilityRegistry } from "@/lib/capabilities/registry";
import {
  JABZEN_CONSTITUTION,
  verifyConstitutionIntegrity,
} from "@/lib/dna/constitution";
import { runPhase7DeterministicEvaluation } from "@/lib/evolution/evaluator";

export async function GET() {
  const auth = await requireAuthenticatedContext();
  if (!auth.ok) return auth.response;

  const [aiAvailability, integrity] = await Promise.all([
    getActiveAiAvailability(),
    Promise.resolve(verifyConstitutionIntegrity()),
  ]);

  return NextResponse.json({
    integrity,
    constitution: {
      version: JABZEN_CONSTITUTION.version,
      tagline: JABZEN_CONSTITUTION.tagline,
      instructionPrecedence: JABZEN_CONSTITUTION.instructionPrecedence,
      reasoningLoop: JABZEN_CONSTITUTION.layers.cognitive.reasoningLoop,
      evolutionLifecycle: JABZEN_CONSTITUTION.layers.evolution.lifecycle,
      implementedAutonomyRange: JABZEN_CONSTITUTION.layers.evolution.implementedAutonomyRange,
      prohibitedSelfModifications: JABZEN_CONSTITUTION.layers.evolution.prohibitedSelfModifications,
    },
    capabilities: buildLiveCapabilityRegistry(aiAvailability),
    evaluationSummary: runPhase7DeterministicEvaluation(),
  });
}
