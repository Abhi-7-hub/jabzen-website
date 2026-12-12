import test from "node:test";
import assert from "node:assert/strict";
import {
  detectConversationalMemoryIntent as intent,
  handleConversationalMemoryAction,
} from "../src/lib/ai/memory-lifecycle.ts";
import { StreamChatSchema, CreateConversationSchema } from "../src/lib/validation/phase5.ts";
import { resolveLearningConsent } from "../src/lib/auth/guards.ts";
import { geminiProvider } from "../src/lib/ai/providers/gemini.ts";
import { generateEmbedding } from "../src/lib/ai/embeddings/index.ts";
import { runAiCompletion } from "../src/lib/ai/orchestrator.ts";
import { finishTurn } from "../src/lib/ai/message-persistence.ts";
import { isVerifiedCreatorAccount } from "../src/lib/ai/cognitive-pipeline.ts";
import { checkRateLimit } from "../src/lib/ai/rate-limit.ts";

const workspaceId = crypto.randomUUID(),
  userId = crypto.randomUUID();
const req = { scope: "personal", language: "auto", messages: [{ role: "user", content: "Hello" }] };
process.env.GEMINI_API_KEY = "synthetic";
process.env.AI_PROVIDER = "gemini";
test("credential screening precedes title storage, embedding and provider dispatch", async (t) => {
  const secret = "otp: 123456";
  const fetch = t.mock.method(globalThis, "fetch", () => {
    throw Error("unexpected network");
  });
  assert.equal(StreamChatSchema.safeParse({ workspaceId, message: secret }).success, false);
  assert.equal(CreateConversationSchema.safeParse({ workspaceId, title: secret }).success, false);
  assert.equal(
    StreamChatSchema.safeParse({ workspaceId, message: "How does password hashing work?" }).success,
    true,
  );
  assert.equal(
    (await generateEmbedding({ text: secret, rateLimitKey: userId, taskType: "query" })).ok,
    false,
  );
  const result = await runAiCompletion(
    { ...req, messages: [{ role: "assistant", content: secret }, ...req.messages] },
    userId,
  );
  assert.equal(result.code, "invalid_request");
  assert.equal(fetch.mock.callCount(), 0);
});

test("workspace denial, revocation, purpose separation and unavailable consent", async () => {
  const records = Array.from({ length: 15 }, () => ({
    workspace_id: null,
    consent_scope: "memory_learning",
    granted: true,
  }));
  records.push({ workspace_id: workspaceId, consent_scope: "memory_learning", granted: false });
  const db = {
    from(table) {
      let rows = records;
      return {
        select() {
          return this;
        },
        eq(k, v) {
          if (k !== "user_id") rows = rows.filter((r) => r[k] === v);
          return this;
        },
        is(k, v) {
          return this.eq(k, v);
        },
        order() {
          return this;
        },
        limit() {
          return this;
        },
        maybeSingle() {
          return { data: rows[0] };
        },
        single() {
          assert.equal(table, "workspaces");
          return { data: { type: "personal" } };
        },
      };
    },
  };
  const check = (purpose = "memory_learning") =>
    resolveLearningConsent(db, { workspaceId, userId, purpose });
  assert.equal(await check(), false);
  records.pop();
  assert.equal(await check(), true);
  assert.equal(await check("evolution_learning"), false);
  records.unshift({ workspace_id: workspaceId, consent_scope: "memory_professional", granted: false });
  assert.equal(await check(), true);
  records.unshift({
    workspace_id: workspaceId,
    consent_scope: "memory_learning",
    granted: true,
    revoked_at: "yesterday",
  });
  assert.equal(await check(), false);
  db.from = () => {
    throw Error("offline");
  };
  assert.equal(await check(), false);
});
test("chat scope, negation, editing and reminders have no memory side effects", async () => {
  for (const message of [
    "Delete the last paragraph",
    "Remove this sentence",
    "Remember to collect the package",
    "Yaad rakhna ki kal call karna",
    "Mera naam Kabir hai, isko yaad rakhna is chat mein. Aur short Hinglish mein reply do.",
    "Sirf is chat ke liye mera naam Rahul samjho.",
    "Do not remember this permanently.",
    "इसे याद मत रखना",
    "Last paragraph delete karo",
  ]) {
    assert.equal(intent(message).type, "none", message);
    assert.equal((await handleConversationalMemoryAction({ message })).event, null);
  }
  assert.equal(intent("याद रखना कि मुझे चाय पसंद है।").extractedContent, "मुझे चाय पसंद है।");
  assert.equal(
    intent("Remember that I prefer concise emails.").extractedContent,
    "I prefer concise emails.",
  );
  assert.equal(intent("Meri saved coffee preference bhool jao.").type, "forget");
  const q = {
    select() {
      return this;
    },
    eq() {
      return this;
    },
    ilike() {
      return this;
    },
    limit() {
      return { data: [{ title: "coffee preferences" }] };
    },
  };
  const r = await handleConversationalMemoryAction({
    message: "Forget my saved preference about coffee",
    supabase: { from: () => q },
  });
  assert.equal(r.event.action, "needs_clarification");
});
test("creator matches only the authenticated configured UUID", () => {
  delete process.env.JABZEN_CREATOR_USER_ID;
  assert.equal(isVerifiedCreatorAccount(userId, true), false);
  process.env.JABZEN_CREATOR_USER_ID = userId;
  assert.equal(isVerifiedCreatorAccount(userId, true), true);
  assert.equal(isVerifiedCreatorAccount(userId, false), false);
  assert.equal(isVerifiedCreatorAccount(workspaceId, true), false);
  assert.equal(isVerifiedCreatorAccount("Abhishek Pratap Singh", true), false);
});
test("quota windows are independent", () => {
  assert.equal(checkRateLimit("chat:a", 1).allowed, true);
  assert.equal(checkRateLimit("chat:a", 1).allowed, false);
  assert.equal(checkRateLimit("embed:a", 1).allowed, true);
});
test("failed storage never claims partial persistence, retry preserves old answer", async () => {
  let update;
  const db = {
    from() {
      return this;
    },
    update(fields) {
      update = fields;
      return this;
    },
    eq() {
      return this;
    },
    select() {
      return this;
    },
    single() {
      return { data: null, error: {} };
    },
  };
  assert.equal(
    await finishTurn(
      db,
      userId,
      workspaceId,
      { text: "original", prior: "completed" },
      "error",
      "partial",
      {},
    ),
    "unconfirmed",
  );
  assert.equal(update.content, undefined);
  assert.equal(update.status, "completed");
});
test("provider requires STOP, preserves split UTF-8, rejects damaged and blocked terminal frames", async (t) => {
  let suffix;
  const frame =
    "data: " + JSON.stringify({ candidates: [{ content: { parts: [{ text: "नमस्ते" }] } }] }) + "\n\n";
  const fetch = t.mock.method(
    globalThis,
    "fetch",
    () =>
      new Response(
        new ReadableStream({
          start(c) {
            for (const b of new TextEncoder().encode(frame + suffix)) c.enqueue(Uint8Array.of(b));
            c.close();
          },
        }),
      ),
  );
  for (const reason of ["STOP", "MAX_TOKENS", "SAFETY", "missing", "corrupt"]) {
    suffix =
      reason === "missing"
        ? ""
        : reason === "corrupt"
          ? "data: {"
          : "data: " + JSON.stringify({ candidates: [{ finishReason: reason }] });
    let text = "";
    const result = await geminiProvider.streamComplete(req, 5000, { onDelta: (d) => (text += d) });
    assert.equal(text, "नमस्ते");
    if (reason === "SAFETY") assert.equal(result.code, "content_blocked");
    else assert.equal(result.truncated, reason !== "STOP");
  }
  assert.equal(fetch.mock.callCount(), 5);
});

import {searchWorkspaceMemories as recall} from "../src/lib/ai/memory-retrieval.ts";
test("chat recall finds confirmed scoped facts without embeddings across languages", async()=>{
  for(const query of ["Which color do I prefer?", "Mera favourite colour kya hai?", "मेरा पसंदीदा रंग क्या है?", "Mere liye kaunsa rang sahi hai?"]){
    const filters = {};
    const row={id:"x",title:"Preference",content:"My favourite colour is midnight blue.",confirmation_status:"confirmed",category:"confirmed_fact"};
    const db={rpc:async()=>({data:[]}),from:()=>db,select:()=>db,eq:(k,v)=>{filters[k]=v; return db},or:s=>{if(s.includes("ilike"))assert.match(s,/colour/);return db},order:()=>db,limit:async()=>({data:[row]})};
    const params={supabase:db,userId:"u",workspaceId:"p",query,skipSemanticEmbedding:true};
    assert.equal((await recall(params)).memories.length,0);
    assert.equal((await recall({...params,chatRecall:true})).memories[0].content,row.content);
    assert.deepEqual(filters,{workspace_id:"p",owner_id:"u",confirmation_status:"confirmed"});
  }
});
