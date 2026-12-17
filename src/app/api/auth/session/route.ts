import { NextResponse } from "next/server";
import { getVerifiedSession } from "@/lib/auth/session";

export async function GET() {
  const session = await getVerifiedSession();
  return NextResponse.json(session, { headers: { "Cache-Control": "private, no-store" } });
}
