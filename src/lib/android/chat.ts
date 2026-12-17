import { visibleTurnStatus } from "@/lib/ai/turn-status";
import { createHash } from "node:crypto";
import { z } from "zod";
import { POST as streamTurn } from "@/app/api/ai/chat/stream/route";
import { ChatKey, LanguageModeSchema } from "@/lib/validation/phase5";
import { proposeAction } from "@/lib/capabilities/device-actions";
import { fail, json, type Scope } from "./http";

const input = z.object({
  message: z.string().trim().min(1).max(4000),
  language: LanguageModeSchema,
  conversation_id: z
    .union([z.literal("primary"), z.string().uuid()])
    .default("primary"),
  stream: z.boolean().default(false),
  client_message_id: ChatKey.nullish(),
  attachment_uri: z.string().url().startsWith("https://").nullish(),
  context_notifications: z.array(z.string().max(512)).max(4).nullish(),
});

export async function chat(
  request: Request,
  body: unknown,
  { db, user, ws }: Scope,
) {
  const b = input.parse(body);
  const header = ChatKey.nullable().parse(
    request.headers.get("X-Idempotency-Key"),
  );
  if (header && b.client_message_id && header !== b.client_message_id)
    return fail(409, "Inconsistent turn identifiers.");
  const key = header ?? b.client_message_id;
  if (!key) return fail(400, "A client message ID is required.");
  if (b.attachment_uri)
    return fail(400, "Remote attachments are not supported.");
  let id = b.conversation_id;
  if (id === "primary") {
    // Stable per account and workspace, including concurrent first requests.
    const hex = createHash("sha256")
      .update("android-primary:" + user + ":" + ws)
      .digest("hex");
    id = [
      hex.slice(0, 8),
      hex.slice(8, 12),
      "5" + hex.slice(13, 16),
      "a" + hex.slice(17, 20),
      hex.slice(20, 32),
    ].join("-");
    const { error } = await db.from("conversations").upsert(
      {
        id,
        user_id: user,
        workspace_id: ws,
        title: "Android",
        language_mode: b.language,
      },
      { onConflict: "id", ignoreDuplicates: true },
    );
    if (error) return fail(503);
  }
  const start = (retryAssistantMessageId?: string) =>
    streamTurn(
      new Request(request.url, {
        method: "POST",
        signal: request.signal,
        headers: {
          authorization: request.headers.get("authorization")!,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          workspaceId: ws,
          conversationId: id,
          language: b.language,
          message: b.message,
          ...(retryAssistantMessageId
            ? { retryAssistantMessageId }
            : { client_message_id: key }),
          notificationSummaries: b.context_notifications,
        }),
      }),
    );
  let response = await start();
  // A disconnected client retries the original key. Reuse the same persisted
  // assistant slot only for a matching failed turn. Active claims still return 409.
  if (response.status === 409) {
    const { data: messages, error } = await db
      .from("conversation_messages")
      .select("id,role,status,content,metadata,client_request_id,created_at")
      .match({ conversation_id: id, workspace_id: ws, user_id: user })
      .in("client_request_id", [key, "asst-" + key]);
    if (error) return fail(503);
    const prompt = messages?.find(
      (m) => m.role === "user" && m.client_request_id === key,
    );
    const answer = messages?.find(
      (m) => m.role === "assistant" && m.client_request_id === "asst-" + key,
    );
    if (
      prompt?.content === b.message &&
      prompt.metadata?.language === b.language &&
      answer &&
      ["interrupted", "error"].includes(visibleTurnStatus(answer.status, answer.created_at, answer.metadata))
    ) {
      response = await start(answer.id);
    }
  }
  if (!response.ok || !response.body)
    return fail(response.status, "Unable to start chat.");
  let reply = "",
    buffer = "",
    complete = false,
    replay = false;
  const output = response.body.pipeThrough(new TextDecoderStream()).pipeThrough(
    new TransformStream<string, Uint8Array>({
      transform(chunk, controller) {
        buffer += chunk;
        const frames = buffer.split("\n\n");
        buffer = frames.pop()!;
        for (const frame of frames) {
          const [event, data] = frame.split("\ndata: ");
          if (!data) continue;
          const payload = JSON.parse(data);
          const send = (value: unknown) =>
            controller.enqueue(
              new TextEncoder().encode(
                "data: " + JSON.stringify(value) + "\n\n",
              ),
            );
          if (event === "event: meta") replay = payload.replay === true;
          if (event === "event: delta") {
            reply += payload.text;
            send({ delta: payload.text, done: false });
          }
          if (
            event === "event: done" &&
            payload.status === "completed" &&
            !payload.truncated &&
            reply
          ) {
            complete = true;
            send({
              delta: "",
              done: true,
              final_response: {
                message_id: payload.messageId,
                conversation_id: id,
                reply,
                reply_language: b.language,
                proposed_action: replay ? null : proposeAction(b.message),
                memory_captured: [],
              },
            });
            controller.enqueue(new TextEncoder().encode("data: [DONE]\n\n"));
          }
        }
      },
      flush(controller) {
        if (!complete) controller.error(new Error("Incomplete chat"));
      },
    }),
  );
  if (b.stream)
    return new Response(output, {
      headers: {
        "Content-Type": "text/event-stream; charset=utf-8",
        "Cache-Control": "no-store, no-transform",
      },
    });
  try {
    const frames = await new Response(output).text();
    const line = frames
      .split("\n")
      .findLast((line) => line.startsWith("data: {"));
    return line ? json(JSON.parse(line.slice(6)).final_response) : fail(503);
  } catch {
    return fail(503);
  }
}
