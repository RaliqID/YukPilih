import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { canTransitionStatus, evaluateScheduledStatus } from "../src/lib/state-machine";

describe("Poll Lifecycle State Machine", () => {
  it("mengizinkan transisi valid DRAFT -> ACTIVE -> PAUSED -> CLOSED -> ARCHIVED", () => {
    assert.equal(canTransitionStatus("DRAFT", "ACTIVE"), true);
    assert.equal(canTransitionStatus("ACTIVE", "PAUSED"), true);
    assert.equal(canTransitionStatus("PAUSED", "CLOSED"), true);
    assert.equal(canTransitionStatus("CLOSED", "ARCHIVED"), true);
  });

  it("menolak transisi ilegal seperti ARCHIVED -> ACTIVE atau CLOSED -> ACTIVE", () => {
    assert.equal(canTransitionStatus("ARCHIVED", "ACTIVE"), false);
    assert.equal(canTransitionStatus("CLOSED", "ACTIVE"), false);
    assert.equal(canTransitionStatus("ACTIVE", "DRAFT"), false);
  });

  it("mempromosikan SCHEDULED menjadi ACTIVE dan ACTIVE menjadi CLOSED berdasarkan waktu", () => {
    const now = new Date("2026-12-20T12:00:00.000Z");
    assert.equal(
      evaluateScheduledStatus("SCHEDULED", "2026-12-20T11:00:00.000Z", "2026-12-21T12:00:00.000Z", now),
      "ACTIVE",
    );
    assert.equal(
      evaluateScheduledStatus("ACTIVE", "2026-12-19T11:00:00.000Z", "2026-12-20T11:59:00.000Z", now),
      "CLOSED",
    );
  });
});
