import { describe, it } from "node:test";
import assert from "node:assert";
import { SessionStore } from "./store";

describe("SessionStore", () => {
  it("creates a session with unique ID and waiting phase", () => {
    const store = new SessionStore();
    const session = store.create();

    assert.ok(session.id, "session should have an ID");
    assert.strictEqual(session.phase, "waiting");
    assert.strictEqual(session.slots.left, null);
    assert.strictEqual(session.slots.right, null);
  });

  it("allows users to join different slots", () => {
    const store = new SessionStore();
    const session = store.create();

    const leftResult = store.joinSlot(session.id, "left", "user1");
    assert.ok(leftResult?.success, "should join left slot");

    const rightResult = store.joinSlot(session.id, "right", "user2");
    assert.ok(rightResult?.success, "should join right slot");

    const updated = store.get(session.id);
    assert.strictEqual(updated?.slots.left?.userId, "user1");
    assert.strictEqual(updated?.slots.right?.userId, "user2");
  });

  it("prevents joining an already taken slot", () => {
    const store = new SessionStore();
    const session = store.create();

    store.joinSlot(session.id, "left", "user1");
    const result = store.joinSlot(session.id, "left", "user2");

    assert.strictEqual(result?.success, false);
  });

  it("transitions from waiting to confirming when both slots filled", () => {
    const store = new SessionStore();
    const session = store.create();

    const leftResult = store.joinSlot(session.id, "left", "user1");
    assert.strictEqual(leftResult?.phase, "waiting");

    const rightResult = store.joinSlot(session.id, "right", "user2");
    assert.strictEqual(rightResult?.phase, "confirming");

    const updated = store.get(session.id);
    assert.strictEqual(updated?.phase, "confirming");
  });

  it("transitions from confirming to active when both users confirm", () => {
    const store = new SessionStore();
    const session = store.create();

    store.joinSlot(session.id, "left", "user1");
    store.joinSlot(session.id, "right", "user2");

    const confirm1 = store.confirmPresence(session.id, "user1");
    assert.strictEqual(confirm1?.phase, "confirming");

    const confirm2 = store.confirmPresence(session.id, "user2");
    assert.strictEqual(confirm2?.phase, "active");

    const updated = store.get(session.id);
    assert.strictEqual(updated?.phase, "active");
  });

  it("returns null for non-existent session", () => {
    const store = new SessionStore();

    assert.strictEqual(store.get("nonexistent"), undefined);
    assert.strictEqual(store.joinSlot("nonexistent", "left", "user1"), null);
    assert.strictEqual(store.confirmPresence("nonexistent", "user1"), null);
  });

  it("confirms presence fails for user not in session", () => {
    const store = new SessionStore();
    const session = store.create();

    store.joinSlot(session.id, "left", "user1");

    const result = store.confirmPresence(session.id, "unknown");
    assert.strictEqual(result?.success, false);
  });
});
