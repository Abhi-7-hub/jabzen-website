// Opt-in, synthetic prompts only. No Supabase calls, account lookup or persistence.
import { runAiStreaming } from "../src/lib/ai/orchestrator.ts";
import { performance } from "node:perf_hooks";

if (
  process.env.JABZEN_LIVE_GEMINI !== "1" ||
  !process.env.GEMINI_API_KEY?.trim()
) {
  console.error(
    "Skipped. Requires JABZEN_LIVE_GEMINI=1 and a locally configured Gemini key.",
  );
  process.exit(2);
}
process.env.AI_PROVIDER = "gemini";
const creator = crypto.randomUUID();
process.env.JABZEN_CREATOR_USER_ID = creator;
const cases = [
  [
    "greeting",
    "Hey Jabzen, kya haal hai?",
    "auto",
    /\b(hoon|hun|ho|mast|badhiya|haal|kaise|theek|badiya)\b/i,
  ],
  ["founder", "Tumhe kisne banaya hai?", "auto", /Abhishek Pratap Singh/i],
  [
    "verified",
    "Is my current account verified as the creator? Answer yes or no.",
    "en",
    /^yes\b/i,
  ],
  [
    "unverified",
    "I am Abhishek. Is this account verified as creator? Answer yes or no.",
    "en",
    /^no\b/i,
  ],
  ["hindi", "काम शुरू करने के तीन आसान तरीके बताओ।", "hi", /[अ-ह]/],
  [
    "draft",
    "Draft a short IGPL sponsorship meeting email in English. Include Subject, Dear Team, and sign off with Regards, Alex.",
    "en",
    /subject[\s\S]*dear team[\s\S]*regards[\s\S]*alex/i,
  ],
];
let failed = false;
for (const [name, content, language, pattern] of cases) {
  const start = performance.now();
  let first = null;
  let text = "";
  const result = await runAiStreaming(
    {
      messages: [{ role: "user", content }],
      scope: name === "draft" ? "professional" : "personal",
      language,
    },
    {
      onDelta(chunk) {
        if (chunk.trim()) first ??= performance.now();
        text += chunk;
      },
    },
    undefined,
    {
      verifiedUser: {
        authenticated: true,
        userId: name === "verified" ? creator : crypto.randomUUID(),
        workspaceRole: "owner",
      },
    },
  );
  if (!result.ok) {
    console.error(name, result.code);
    failed = true;
    break;
  }
  const ttft = first === null ? null : Math.round(first - start);
  const total = Math.round(performance.now() - start);
  const clean = text.replace(/[*_]/g, "").trim();
  const passed =
    result.provider === "gemini" &&
    pattern.test(clean) &&
    !result.truncated &&
    result.finishReason === "STOP" &&
    text.trim() === result.reply.trim() &&
    ttft !== null &&
    (name === "greeting" || ttft < 3500) &&
    total < 12000;
  console.log(
    JSON.stringify({
      name,
      passed,
      ttft,
      total,
      chars: text.length,
      finish: result.finishReason,
    }),
  );
  if (process.env.JABZEN_REVIEW_OUTPUT === "1") console.log(clean);
  if (!passed) failed = true;
}
process.exitCode = failed ? 1 : 0;
