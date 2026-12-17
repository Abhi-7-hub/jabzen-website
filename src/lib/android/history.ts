import { visibleTurnStatus } from "@/lib/ai/turn-status";
import { z } from "zod";
import { fail, json, type Scope } from "./http";

// Traverse immutable IDs, then sort by timestamp in Room. Repeat full pulls
// to reconcile deletes and updates, including edits to old conversations.
export async function historyPage(
  req: Request,
  path: "conversations" | "messages",
  { db, user, ws }: Scope,
) {
  const params = new URL(req.url).searchParams;
  const id = z.string().uuid();
  const after = id.nullable().parse(params.get("after"));
  const size = path === "messages" ? 25 : 100;
  let query =
    path === "messages"
      ? db
          .from("conversation_messages")
          .select(
            "id,conversation_id,workspace_id,role,content,status,client_request_id,created_at,metadata",
          )
          .eq("conversation_id", id.parse(params.get("conversation_id")))
          .in("role", ["user", "assistant"])
      : db
          .from("conversations")
          .select("id,workspace_id,title,language_mode,created_at,updated_at");
  query = query.eq("workspace_id", ws).eq("user_id", user);
  if (after) query = query.gt("id", after);
  const { data, error } = await query.order("id").limit(size + 1);
  if (error || !data) return fail(503);
  return json({
    user_id: user,
    workspace_id: ws,
    items: data.slice(0, size).map((row) => {
      if (!("metadata" in row)) return row;
      const { metadata, ...message } = row;
      return { ...message, status: visibleTurnStatus(message.status, message.created_at, metadata) };
    }),
    next: data.length > size ? data[size - 1].id : null,
  });
}
