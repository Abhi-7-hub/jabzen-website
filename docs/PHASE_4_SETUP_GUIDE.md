# JABZEN AI — Phase 4 Local Setup Guide (₹0 Free Tier)

**Security Rule:** Never paste API keys, passwords, Personal Access Tokens (PATs), or `service_role` keys into AI chat. Configure all secrets exclusively inside `.env.local` on your Mac.

## Step 1: Connect Official Supabase Plugin / MCP in Antigravity IDE (Optional, Recommended)
- **Compatibility:** Antigravity IDE natively supports the official Supabase Marketplace plugin (`antigravity-plugins-partners/plugin/supabase`) and Supabase's remote OAuth MCP server (`https://mcp.supabase.com/mcp`).
- **Secure Installation & Authorization:**
  1. Install the **Supabase** plugin from the Marketplace card in chat or Customizations panel.
  2. Authorize via Supabase's **browser OAuth 2.1** prompt when Antigravity connects (avoid sharing raw PATs in chat).
  3. **Project & Read-Only Scoping:** If configuring the MCP endpoint directly (`mcp_config.json`), scope it strictly to your single JABZEN project and keep `read_only=true` during exploration:
     ```json
     {
       "mcpServers": {
         "supabase": {
           "type": "http",
           "url": "https://mcp.supabase.com/mcp?project_ref=<YOUR_PROJECT_REF>&read_only=true&features=database,docs"
         }
       }
     }
     ```
  4. Apply schema migrations either by pasting SQL into your **Supabase SQL Editor** or temporarily allowing migrations on a scoped dev project after reviewing every statement.

## Step 2: Create `.env.local`
```sh
cp .env.example .env.local
```

## Step 3: Connect Your Existing Free Supabase Project
1. Open your Supabase project → **Project Settings → API**:
   - `Project URL` → `NEXT_PUBLIC_SUPABASE_URL`
   - `anon public` key → `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `service_role` key → `SUPABASE_SERVICE_ROLE_KEY` *(server-only; used only by admin verification tools such as `npm run verify:rls`, never exposed to browser code)*
2. In **Authentication → URL Configuration**:
   - Set **Site URL** to `http://localhost:3000`
   - Add `http://localhost:3000/auth/callback` under **Redirect URLs**
3. **SQL Migrations Status (Project `nppfnoymlbnrfgprfehe`):**
   - All 5 Phase 4 migrations are applied and verified remotely: `0001_phase4_foundation.sql`, `0002_phase4_rls_hardening.sql`, `0003_phase4_advisor_hardening.sql`, `0004_phase4_table_grants.sql`, and `0005_phase4_returning_select_fix.sql`.
   - Security & Performance Advisors report `0` warnings (`0` security lints, `41` expected `unused_index` `INFO` notices on empty tables).

## Step 4: Verify Security & Multi-Tenant Isolation
```sh
npm run test:security
npm run verify:rls
```
`npm run verify:rls` provisions two temporary synthetic users, verifies cross-tenant RLS blocks (`workspaces`, `memory_records`, `projects`, `audit_logs`), tests private vs shared visibility, and removes the temporary users automatically.

## Step 5: AI Provider Status (Gemini Free Tier Verified)
- Tested active free-tier model: `gemini-3.5-flash-lite` (`AI_PROVIDER="gemini"`, `GEMINI_MODEL="gemini-3.5-flash-lite"`), after Google deprecated `gemini-2.5-flash` for new keys (`HTTP 404`).
- If `GEMINI_API_KEY` is blank or quota-limited, `/api/ai/chat` fails closed cleanly without simulated replies.
- All Supabase Auth, Workspaces, Memory, Preferences, Consent, and Audit Log features work completely independently at ₹0 cost.
