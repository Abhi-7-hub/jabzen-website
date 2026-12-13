import test from "node:test";
import assert from "node:assert/strict";
import { DeviceAction } from "../src/lib/capabilities/device-actions.ts";
import { reconcileRevision } from "../src/lib/validation/reconciliation.ts";

test("device action discriminator rejects arbitrary instructions", () => {
  for (const name of [
    "OPEN_CAMERA",
    "SET_TIMER",
    "MAPS_NAVIGATE",
    "YOUTUBE_SEARCH",
  ])
    assert.equal(DeviceAction.parse(name), name);
  for (const value of ["SEND_NOTIFICATION", "OPEN_CAMERA;UPLOAD", null, {}])
    assert.equal(DeviceAction.safeParse(value).success, false);
});

test("only server state advances revisions and tombstones cannot resurrect", () => {
  const first = reconcileRevision(null, 0, false).next;
  assert.deepEqual(first, { revision: 1, deleted: false });
  const second = reconcileRevision(first, 1, false).next;
  assert.equal(second.revision, 2);
  for (const expected of [1, 99])
    assert.deepEqual(reconcileRevision(second, expected, true), {
      status: 409,
      current: second,
    });
  const tombstone = reconcileRevision(second, 2, true).next;
  assert.deepEqual(tombstone, { revision: 3, deleted: true });
  for (const expected of [2, 3])
    assert.deepEqual(
      reconcileRevision({ ...tombstone, text: "private" }, expected, false),
      { status: 409, current: tombstone },
    );
  assert.equal(reconcileRevision(null, 0, true).status, 409);
  assert.equal(reconcileRevision(first, 1.5, false).status, 400);
});

import { proposeAction } from "../src/lib/capabilities/device-actions.ts";
test("proposals use explicit commands and Android targets", () => {
  assert.equal(proposeAction("कैमरा खोलो").type, "OPEN_CAMERA");
  assert.equal(proposeAction("5 minute ka timer lagao").target, "300");
  assert.equal(proposeAction("set timer for 25 hours"), null);
  assert.equal(proposeAction("navigate to New Delhi").target, "New Delhi");
  assert.equal(
    proposeAction("search YouTube for maths").type,
    "YOUTUBE_SEARCH",
  );
  assert.equal(proposeAction("Do not open camera"), null);
});
