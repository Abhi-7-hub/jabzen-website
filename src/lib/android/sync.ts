import { z } from "zod";
import { resolveLearningConsent } from "@/lib/auth/guards";
import { inspectSensitiveMemoryContent } from "@/lib/ai/embeddings/credential-guard";
import {
  computeMemoryContentHash,
  generateEmbedding,
} from "@/lib/ai/embeddings";
import { reconcileRevision } from "@/lib/validation/reconciliation";
import { fail, json, type Scope } from "./http";

const unit = z.number().min(0).max(1);
const epoch = z.number().int().min(0).max(8640000000000000);
const profile = z.object({
  proactivity: unit,
  warmth: unit,
  analytical_depth: unit,
  hinglish_blend: unit,
  conciseness: unit,
  persona_archetype: z.string().trim().min(1).max(80),
  updated_at: epoch,
});
const base = z.object({
  id: z.string().uuid(),
  revision: z.number().int().safe().nonnegative().nullish(),
  updated_at: epoch,
  deleted: z.boolean().default(false),
});
const memory = base.extend({
  category: z.string().max(64),
  content: z.string().trim().max(4000),
  confidence: unit.default(0.9),
});
const work = base.extend({
  type: z.enum(["TASK", "GOAL", "RELATIONSHIP", "REMINDER"]),
  title: z.string().trim().max(240),
  details: z.string().max(4000).default(""),
  priority: z.enum(["HIGH", "MEDIUM", "LOW"]).default("MEDIUM"),
  due_label: z.string().max(120).default(""),
  completed: z.boolean().default(false),
  contact_info: z.string().max(256).default(""),
  progress_percent: z.number().int().min(0).max(100).default(0),
});
const tables = {
  TASK: "tasks",
  REMINDER: "tasks",
  RELATIONSHIP: "relationships",
  GOAL: "goals",
  MEMORY: "memory_records",
} as const;
type Kind = keyof typeof tables;
const categories: Record<string, string> = {
  Preference: "preference",
  "Personal Fact": "personal",
  "Work Context": "professional",
  Relationship: "relationship",
};
type Row = {
  id: string;
  updated_at: string;
  sync_revision: number;
  sync_fields: Record<string, string | boolean | number>;
  category?: string;
  content?: string;
  confidence?: number;
  title?: string;
  description?: string;
  contact_label?: string;
  notes?: string;
  status?: string;
};
export function dto(row: Row, kind: Kind, deleted = false) {
  const head = {
    id: row.id,
    updated_at: Date.parse(row.updated_at),
    revision: row.sync_revision,
    deleted,
  };
  if (kind === "MEMORY")
    return {
      ...head,
      category: deleted ? "" : String(row.sync_fields.category ?? row.category),
      content: deleted ? "" : row.content,
      confidence: deleted ? 0 : row.confidence,
    };
  if (deleted) return { ...head, type: kind, title: "" };
  const fields = row.sync_fields;
  return {
    ...head,
    type: kind,
    title: row.contact_label ?? row.title,
    details: row.description ?? row.notes ?? fields.details ?? "",
    priority: fields.priority ?? "MEDIUM",
    due_label: fields.due_label ?? "",
    contact_info: fields.contact_info ?? "",
    progress_percent: fields.progress_percent ?? 0,
    completed: row.status
      ? row.status === "completed"
      : (fields.completed ?? false),
  };
}
const columns = {
  memory_records: "category,content,confidence",
  tasks: "title,description,status",
  goals: "title,status",
  relationships: "contact_label,notes",
};
const common = "id,sync_revision,sync_fields,updated_at";
function owner(table: string) {
  return table === "tasks" ? "created_by" : "owner_id";
}
function kindOf(table: string, row: Row): Kind {
  return table === "memory_records"
    ? "MEMORY"
    : table === "goals"
      ? "GOAL"
      : table === "relationships"
        ? "RELATIONSHIP"
        : row.sync_fields.type === "REMINDER"
          ? "REMINDER"
          : "TASK";
}
async function pull(scope: Scope, mem: boolean, since: string) {
  const { db, user, ws } = scope;
  const sources: Array<keyof typeof columns> = mem
    ? ["memory_records"]
    : ["tasks", "goals", "relationships"];
  const results = new Map<string, ReturnType<typeof dto>>();
  for (const table of [...sources, "sync_tombstones"] as const) {
    const dead = table === "sync_tombstones";
    // Rows move when other devices edit or delete them. Page on immutable
    // IDs so removing a row from an earlier page cannot skip the next row.
    let after: string | undefined;
    for (;;) {
      let q = db
        .from(table)
        .select(
          dead
            ? "id,sync_revision,updated_at,kind"
            : common + "," + columns[table],
        )
        .eq("workspace_id", ws)
        .eq(owner(table), user)
        .gte("updated_at", since);
      if (dead) q = mem ? q.eq("kind", "MEMORY") : q.neq("kind", "MEMORY");
      if (table === "memory_records")
        q = q
          .eq("confirmation_status", "confirmed")
          .eq("visibility", "private")
          .or("expires_at.is.null,expires_at.gt." + new Date().toISOString());
      if (after) q = q.gt("id", after);
      const { data, error } = await q.order("id").limit(200);
      if (error || !data)
        return fail(503, "Synchronization schema unavailable.");
      for (const r of data as unknown as (Row & { kind: Kind })[]) {
        results.set(r.id, dto(r, dead ? r.kind : kindOf(table, r), dead));
      }
      if (data.length < 200) break;
      const last = (data[199] as unknown as Row).id;
      if (!last || (after && last <= after)) return fail(503);
      after = last;
    }
  }
  return json([...results.values()]);
}
async function dna({ db, user }: Scope, body: unknown) {
  const { data, error } = await db
    .from("user_preferences")
    .select("android_dna,updated_at,response_length,friendliness")
    .eq("user_id", user)
    .maybeSingle();
  if (error) return fail(503);
  const savedProfile = profile.safeParse(data?.android_dna);
  const prior = savedProfile.success ? savedProfile.data : undefined;
  // Web edits update canonical preferences. Retain the exact Android sliders
  // while they still represent the same category.
  const warmth = (x: number) =>
    x > 0.8 ? "supportive" : x < 0.3 ? "direct" : "warm";
  const length = (x: number) =>
    x > 0.75 ? "concise" : x < 0.3 ? "detailed" : "balanced";
  const current = {
    proactivity: 0.5,
    analytical_depth: 0.5,
    hinglish_blend: 0.5,
    persona_archetype: "Executive Co-Pilot",
    ...prior,
    warmth:
      prior && warmth(prior.warmth) === data?.friendliness
        ? prior.warmth
        : data?.friendliness === "direct"
          ? 0.2
          : data?.friendliness === "supportive"
            ? 0.9
            : 0.7,
    conciseness:
      prior && length(prior.conciseness) === data?.response_length
        ? prior.conciseness
        : data?.response_length === "concise"
          ? 0.9
          : data?.response_length === "detailed"
            ? 0.2
            : 0.5,
    updated_at: data
      ? Math.max(prior?.updated_at ?? 0, Date.parse(data.updated_at))
      : 0,
  };
  if (body === undefined) return json(current);
  const p = profile.parse(body);
  if (!inspectSensitiveMemoryContent(p.persona_archetype).safe)
    return fail(400);
  if (
    Object.entries(current).every(
      ([key, value]) => key === "updated_at" || Reflect.get(p, key) === value,
    )
  )
    return json(current);
  // Only a server version can authorize a change. Device clocks may be
  // ahead of the server. The identical-payload replay above remains safe.
  if (current.updated_at !== p.updated_at) return fail(409);
  const now = Math.max(Date.now(), current.updated_at + 1);
  const patch = {
    android_dna: { ...p, updated_at: now },
    updated_at: new Date(now).toISOString(),
    response_length: length(p.conciseness),
    friendliness: warmth(p.warmth),
  };
  const q = data
    ? db
        .from("user_preferences")
        .update(patch)
        .eq("user_id", user)
        .eq("updated_at", data.updated_at)
    : db.from("user_preferences").insert({ ...patch, user_id: user });
  const saved = await q.select("android_dna,updated_at").maybeSingle();
  return saved.error
    ? fail(saved.error.code === "23505" ? 409 : 503)
    : saved.data
      ? json({
          ...saved.data.android_dna,
          updated_at: Math.max(now, Date.parse(saved.data.updated_at)),
        })
      : fail(409);
}
export async function sync(
  req: Request,
  path: string,
  body: unknown,
  scope: Scope,
) {
  const { db, user, ws } = scope;
  if (path === "dna/profile") return dna(scope, body);
  const mem = path === "memory/semantic";
  if (req.method === "GET") {
    const since = z.coerce
      .number()
      .pipe(epoch)
      .parse(new URL(req.url).searchParams.get("since") ?? 0);
    return pull(scope, mem, new Date(since).toISOString());
  }
  const b = mem ? memory.parse(body) : work.parse(body);
  const kind = "type" in b ? b.type : "MEMORY";
  const table = tables[kind],
    fields = common + "," + columns[table];
  const query = () =>
    db
      .from(table)
      .select(fields)
      .eq(owner(table), user)
      .eq("workspace_id", ws)
      .eq("id", b.id);
  const read = query();
  if (mem)
    read
      .eq("visibility", "private")
      .eq("confirmation_status", "confirmed")
      .or("expires_at.is.null,expires_at.gt." + new Date().toISOString());
  const { data, error } = await read.maybeSingle();
  if (error) return fail(503, "Synchronization schema unavailable.");
  const current = data as unknown as Row | null;
  if (current && kindOf(table, current) !== kind) return fail(409);
  if (current && !b.deleted) {
    const old = dto(current, kind);
    if (
      Object.entries(old).every(
        ([key, value]) =>
          ["updated_at", "revision"].includes(key) ||
          Reflect.get(b, key) === value,
      )
    )
      return json(old);
  }
  if (!current && b.deleted) {
    const tomb = await db
      .from("sync_tombstones")
      .select("id,sync_revision,updated_at")
      .match({ id: b.id, owner_id: user, workspace_id: ws, kind })
      .maybeSingle();
    if (tomb.error) return fail(503);
    if (tomb.data && tomb.data.sync_revision === (b.revision ?? 0) + 1)
      return json(dto(tomb.data as Row, kind, true));
    return fail(409, "Pull server changes before retrying.");
  }
  const decision = reconcileRevision(
    current ? { revision: current.sync_revision, deleted: false } : null,
    b.revision ?? 0,
    b.deleted,
  );
  if (decision.status !== 200)
    return fail(decision.status, "Pull server changes before retrying.");
  const match = { id: b.id, workspace_id: ws, [owner(table)]: user };
  if (b.deleted) {
    const result = await db
      .from(table)
      .delete()
      .match({ ...match, sync_revision: b.revision })
      .select("id")
      .maybeSingle();
    if (result.error) return fail(503);
    if (!result.data) return fail(409);
    const tomb = await db
      .from("sync_tombstones")
      .select("id,sync_revision,updated_at")
      .match({ id: b.id, workspace_id: ws, owner_id: user, kind })
      .single();
    return tomb.data ? json(dto(tomb.data as Row, kind, true)) : fail(503);
  }
  if (!inspectSensitiveMemoryContent(JSON.stringify(b)).safe) return fail(400);
  let patch: Record<string, unknown>;
  if ("content" in b) {
    if (!b.content || !b.category) return fail(400);
    if (
      !(await resolveLearningConsent(db, {
        userId: user,
        workspaceId: ws,
        purpose: "memory_learning",
      }))
    )
      return fail(403, "Memory consent required.");
    const title = b.content.slice(0, 100);
    const hash = computeMemoryContentHash(title, b.content);
    const dup = await db
      .from("memory_records")
      .select("id")
      .eq("owner_id", user)
      .eq("workspace_id", ws)
      .eq("content_hash", hash)
      .neq("id", b.id)
      .neq("confirmation_status", "rejected")
      .limit(1);
    if (dup.error) return fail(503);
    if (dup.data?.length) return fail(409);
    const embedding = await generateEmbedding({
      text: title + ": " + b.content,
      taskType: "document",
      rateLimitKey: "user:" + user,
    });
    patch = {
      title,
      content: b.content,
      category: Object.hasOwn(categories, b.category)
        ? categories[b.category]
        : "personal",
      sync_fields: { category: b.category },
      confidence: b.confidence,
      source: "android",
      visibility: "private",
      confirmation_status: "confirmed",
      confirmed_by: user,
      confirmed_at: new Date().toISOString(),
      content_hash: hash,
      embedding: embedding.ok ? embedding.vectorLiteral : null,
      embedding_status: embedding.ok ? "indexed" : embedding.status,
      embedding_provider: embedding.provider,
      embedding_model: embedding.model,
      embedding_dimension: embedding.ok ? embedding.dimension : null,
      embedding_error: null,
    };
  } else {
    if (!b.title) return fail(400);
    const sync_fields = {
      type: b.type,
      due_label: b.due_label,
      priority: b.priority,
      progress_percent: b.progress_percent,
      contact_info: b.contact_info,
    };
    patch =
      kind === "RELATIONSHIP"
        ? {
            contact_label: b.title,
            notes: b.details,
            ...(!current ? { relation_type: "contact" } : {}),
            sync_fields: { ...sync_fields, completed: b.completed },
          }
        : kind === "GOAL"
          ? {
              title: b.title,
              status: b.completed ? "completed" : "active",
              sync_fields: { ...sync_fields, details: b.details },
            }
          : {
              title: b.title,
              description: b.details,
              status: b.completed ? "completed" : "todo",
              sync_fields,
            };
  }
  const q = current
    ? db
        .from(table)
        .update(patch)
        .match({ ...match, sync_revision: current.sync_revision })
    : db.from(table).insert({ ...match, ...patch });
  const saved = await q.select(fields).maybeSingle();
  if (saved.error) return fail(saved.error.code === "23505" ? 409 : 503);
  return saved.data ? json(dto(saved.data as unknown as Row, kind)) : fail(409);
}
