# JABZEN AI — Phase 4 Local Setup Guide (₹0 Free Tier)

**Security Rule:** Never paste API keys, passwords, or database credentials into AI chat. Configure all secrets exclusively inside `.env.local` on your Mac.

## Step 1: Create `.env.local`
```sh
cp .env.example .env.local
```

## Step 2: Configure Free Supabase (Database + Auth + pgvector)
1. Create a free account at [supabase.com](https://supabase.com/) and create a new project (choose a nearby region such as Mumbai `ap-south-1`).
2. In **Project Settings → API**, copy:
   - `Project URL` → `NEXT_PUBLIC_SUPABASE_URL`
   - `anon public` key → `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `service_role` key → `SUPABASE_SERVICE_ROLE_KEY` (keep strictly server-only)
3. Open **SQL Editor** in your Supabase dashboard, paste the full contents of `supabase/migrations/0001_phase4_foundation.sql`, and run it.

## Step 3: Configure Free AI Provider (Choose Cloud Free Tier or Local Ollama)

### Option A (Recommended for MacBook Air M1 8GB): Google Gemini Free Tier
1. Create a free API key in [Google AI Studio](https://aistudio.google.com/).
2. In `.env.local`, set:
   ```env
   AI_PROVIDER="gemini"
   GEMINI_API_KEY="your-key-here"
   GEMINI_MODEL="gemini-2.5-flash"
   ```

### Option B (100% Offline & Private): Local Ollama
1. Install Ollama for macOS from [ollama.com](https://ollama.com/) only when ready to download models.
2. Pull a lightweight quantized model suited to 8 GB unified memory (~1.0–2.2 GB RAM):
   ```sh
   ollama pull qwen2.5:3b
   ```
3. In `.env.local`, set:
   ```env
   AI_PROVIDER="ollama"
   OLLAMA_BASE_URL="http://127.0.0.1:11434"
   OLLAMA_MODEL="qwen2.5:3b"
   ```

## Step 4: Restart Local Server & Verify
```sh
npm run dev
```
Check `http://localhost:3000/api/health` to confirm `supabase: "configured"` and `aiProviderConfigured: true`.
