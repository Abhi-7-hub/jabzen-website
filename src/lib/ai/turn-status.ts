// Match the claim_chat_turn lease. A cancelled regeneration keeps the
// previous answer visible until a new attempt commits successfully.
export function visibleTurnStatus(
  status: string,
  createdAt: string,
  metadata?: { started?: string; prior?: string } | null,
  now = Date.now(),
) {
  if (status !== "streaming") return status;
  const started = Date.parse(metadata?.started ?? createdAt);
  if (!Number.isFinite(started) || now - started < 90_000) return status;
  return metadata?.prior === "completed" || metadata?.prior === "error"
    ? metadata.prior
    : "interrupted";
}
