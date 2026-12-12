type State = Readonly<{ revision: number; deleted: boolean }>;

// Internal policy only. Call under a storage lock after authorization and replay lookup.
// A missing record has revision zero. Never echo record content in a conflict.
export function reconcileRevision(current: State | null, expected: number, remove: boolean) {
  const revision = current?.revision ?? 0;
  if (current && (!Number.isSafeInteger(revision) || revision < 1))
    throw new Error("Invalid stored revision");
  if (!Number.isSafeInteger(expected) || expected < 0)
    return { status: 400 } as const;
  if (revision !== expected || current?.deleted || (!current && remove))
    return {
      status: 409,
      current: current ? { revision, deleted: current.deleted } : null,
    } as const;
  if (revision === Number.MAX_SAFE_INTEGER) throw new Error("Revision exhausted");
  return { status: 200, next: { revision: revision + 1, deleted: remove } } as const;
}
