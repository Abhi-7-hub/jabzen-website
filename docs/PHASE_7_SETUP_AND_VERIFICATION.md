# JABZEN AI — Phase 7 Setup, Migration Review & Verification Guide

## 1. Proposed Migration `0008_phase7_digital_dna.sql`

Non-destructive, idempotent extension reusing `user_preferences`, `consent_records`, `memory_proposals`, and `audit_logs`:
- **Extends `public.user_preferences`:** `communication_formality`, `response_length`, `humor_level`, `friendliness`, `preferred_style`, `voice_persona`, `evolution_autonomy_level` (`0..2`).
- **New Table `public.experience_events`:** Stores structured feedback (`helpful`, `unhelpful`, `user_correction`, etc.), sanitized short summaries, dedup index `idx_experience_events_dedup`, FK indexes, strict owner+workspace RLS, and `authenticated`-only grants.
- **New Table `public.evolution_proposals`:** Stores versioned improvement proposals, evidence, risks, snapshots (`previous_snapshot`), rollback tracking, DB `CHECK` blocking `core_dna`/`safety_dna`/`permissions`/`disable_audit` keys in `config_patch`, FK indexes, strict RLS.
- **New Table `public.evaluation_runs`:** Stores baseline vs post-change synthetic benchmark runs (`0..1` scores, JSON metrics) with RLS.

### Security Impact, Rollback & Free-Tier Estimates
- **Security Impact:** Additive only; all tables enforce RLS + `(select auth.uid())`; Core/Safety DNA protected at both Zod policy layer and PostgreSQL `CHECK` layer; zero service-role bypasses.
- **Rollback Strategy:** Drop `public.evaluation_runs`, `public.evolution_proposals`, `public.experience_events`, and the 7 added preference columns while leaving Phases 4–6 intact.
- **Estimated Storage (Free Tier 500 MB):** ~0.5–1 KB per experience/evolution record (`1,000` records < `1 MB`, `< 0.2%` of Free Tier storage); deterministic evaluation consumes `₹0` LLM credits.

## 2. Verification Commands

```bash
npm run test:security
npm run test:phase5
npm run test:phase6
npm run test:phase7
npm run typecheck
npm run lint
npm run build
npm run verify:rls
npm run verify:phase5
npm run verify:phase6
npm run verify:phase7
```
