import { NextResponse } from "next/server";
import { recordAuditEvent, requireAuthenticatedContext } from "@/lib/auth/guards";
import { UpdatePreferencesSchema } from "@/lib/validation/phase4";

export async function GET() {
  const auth = await requireAuthenticatedContext();
  if (!auth.ok) return auth.response;

  const { data, error } = await auth.supabase
    .from("user_preferences")
    .select(
      "user_id, preferred_language, voice_enabled, autonomy_level, proactive_frequency, reduced_motion, updated_at"
    )
    .eq("user_id", auth.user.id)
    .maybeSingle();

  if (error) {
    return NextResponse.json({ error: "Failed to load preferences." }, { status: 500 });
  }

  return NextResponse.json({
    preferences: data ?? {
      user_id: auth.user.id,
      preferred_language: "auto",
      voice_enabled: false,
      autonomy_level: 2,
      proactive_frequency: "balanced",
      reduced_motion: false,
    },
  });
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

  const parsed = UpdatePreferencesSchema.safeParse(rawBody);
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

  const { data, error } = await auth.supabase
    .from("user_preferences")
    .upsert(
      {
        user_id: auth.user.id,
        ...updates,
      },
      { onConflict: "user_id" }
    )
    .select(
      "user_id, preferred_language, voice_enabled, autonomy_level, proactive_frequency, reduced_motion, updated_at"
    )
    .single();

  if (error || !data) {
    return NextResponse.json({ error: "Unable to save preferences." }, { status: 500 });
  }

  await recordAuditEvent(auth.supabase, {
    userId: auth.user.id,
    action: "preferences.updated",
    resourceType: "user_preferences",
    resourceId: auth.user.id,
    metadata: updates,
  });

  return NextResponse.json({ preferences: data });
}
