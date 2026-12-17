"use client";

import { createBrowserClient } from "@supabase/ssr";

export function createSupabaseBrowserClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!url || !anonKey) {
    return null;
  }

  // Enable per-flow correlation only on hosts whose Supabase redirect rules
  // accept sb_flow_id. Exact callback entries can otherwise lose their path.
  return createBrowserClient(url, anonKey, {
    auth: {
      experimental: {
        appendPkceFlowIdToRedirects: process.env.NEXT_PUBLIC_JABZEN_PKCE_FLOW_IDS === "true",
      },
    },
  });
}
