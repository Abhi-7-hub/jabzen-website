import { NextResponse } from "next/server";
import { recordAuditEvent, requireAuthenticatedContext } from "@/lib/auth/guards";
import { UpdatePhase7PreferencesSchema } from "@/lib/validation/phase7";

const PHASE4_COLUMNS =
  "user_id, preferred_language, voice_enabled, autonomy_level, proactive_frequency, reduced_motion, updated_at";
const PHASE7_COLUMNS =
  `${PHASE4_COLUMNS}, communication_formality, response_length, humor_level, friendliness, preferred_style, voice_persona, evolution_autonomy_level`;

function isMissingPhase7PrefColumn(err: { code?: string } | null): boolean {
  return Boolean(err && ["42703", "PGRST204"].includes(err.code ?? ""));
}

export async function GET() {
  const auth = await requireAuthenticatedContext();
  if (!auth.ok) return auth.response;

  const res7 = await auth.supabase
    .from("user_preferences")
    .select(PHASE7_COLUMNS)
    .eq("user_id", auth.user.id)
    .maybeSingle();

  if (!res7.error) {
    return NextResponse.json({
      preferences: res7.data ?? {
        user_id: auth.user.id,
        preferred_language: "auto",
        voice_enabled: false,
        autonomy_level: 2,
        proactive_frequency: "balanced",
        reduced_motion: false,
        communication_formality: "balanced",
        response_length: "balanced",
        humor_level: "subtle",
        friendliness: "warm",
        preferred_style: "natural",
        voice_persona: "neutral",
        evolution_autonomy_level: 1,
      },
    });
  }

  if (isMissingPhase7PrefColumn(res7.error)) {
    const res4 = await auth.supabase
      .from("user_preferences")
      .select(PHASE4_COLUMNS)
      .eq("user_id", auth.user.id)
      .maybeSingle();
    if (!res4.error) {
      return NextResponse.json({
        preferences: res4.data ?? {
          user_id: auth.user.id,
          preferred_language: "auto",
          voice_enabled: false,
          autonomy_level: 2,
          proactive_frequency: "balanced",
          reduced_motion: false,
        },
        phase7PrefsPending: true,
      });
    }
  }

  return NextResponse.json({ error: "Failed to load preferences." }, { status: 500 });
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

  const parsed = UpdatePhase7PreferencesSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid preferences payload." },
      { status: 400 }
    );
  }

  const updates = parsed.data;
  if (Object.keys(updates).length === 0) {
    return NextResponse.json({ error: "No preference fields provided." }, { status: 400 });
  }

  const res7 = await auth.supabase
    .from("user_preferences")
    .upsert({ user_id: auth.user.id, ...updates }, { onConflict: "user_id" })
    .select(PHASE7_COLUMNS)
    .single();

  if (!res7.error && res7.data) {
    await recordAuditEvent(auth.supabase, {
      userId: auth.user.id,
      action: "preferences.updated",
      resourceType: "user_preferences",
      resourceId: auth.user.id,
      metadata: updates,
    });
    return NextResponse.json({ preferences: res7.data });
  }

  if (isMissingPhase7PrefColumn(res7.error)) {
    const phase4Updates: Record<string, unknown> = {};
    for (const k of [
      "preferred_language",
      "voice_enabled",
      "autonomy_level",
      "proactive_frequency",
      "reduced_motion",
    ] as const) {
      if (updates[k] !== undefined) phase4Updates[k] = updates[k];
    }

    if (Object.keys(phase4Updates).length === 0) {
      return NextResponse.json(
        { error: "Apply Phase 7 migration 0008 to persist extended personality preferences." },
        { status: 503 }
      );
    }

    const res4 = await auth.supabase
      .from("user_preferences")
      .upsert({ user_id: auth.user.id, ...phase4Updates }, { onConflict: "user_id" })
      .select(PHASE4_COLUMNS)
      .single();

    if (!res4.error && res4.data) {
      return NextResponse.json({ preferences: res4.data, phase7PrefsPending: true });
    }
  }

  return NextResponse.json({ error: "Unable to save preferences." }, { status: 500 });
}
