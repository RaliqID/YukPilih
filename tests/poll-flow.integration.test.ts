import { after, before, describe, it } from "node:test";
import assert from "node:assert/strict";
import { closeDb, getDb } from "../src/lib/db";
import { generateId, hashPassword } from "../src/lib/crypto";
import {
  castVote,
  createPoll,
  DomainError,
  generateInviteTokens,
  getPollResults,
  K_ANONYMITY_THRESHOLD,
  verifyPollIntegrity,
  verifyReceiptCode,
} from "../src/lib/poll-service";
import type { PublicUser } from "../src/lib/types";

describe("Poll Service Integration (Real SQLite)", () => {
  let creator: PublicUser;

  before(() => {
    process.env.YUKPILIH_DB_PATH = ":memory:";
    closeDb();
    const db = getDb();
    const id = generateId();
    const now = new Date().toISOString();
    db.prepare(
      `INSERT INTO users (id, name, email, password_hash, role, segment_label, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
    ).run(id, "Tester Creator", "tester@yukpilih.id", hashPassword("Rahasia123!"), "ADMIN", "Kelas XII", now);
    creator = {
      id,
      name: "Tester Creator",
      email: "tester@yukpilih.id",
      role: "ADMIN",
      segmentLabel: "Kelas XII",
      createdAt: now,
    };
  });

  after(() => {
    closeDb();
    delete process.env.YUKPILIH_DB_PATH;
  });

  it("memblokir suara ganda (HTTP 409) dan mendukung idempotency key dengan aman", () => {
    const poll = createPoll(creator, {
      title: "Uji Anti Duplikat",
      description: "Test DB UNIQUE constraint",
      votingType: "SINGLE",
      accessMode: "OPEN",
      resultVisibility: "REALTIME",
      status: "ACTIVE",
      quorumTarget: 5,
      maxChoices: 1,
      allowSegmentTag: true,
      segmentOptions: ["Kelas XI", "Kelas XII"],
      options: [{ label: "Opsi Satu" }, { label: "Opsi Dua" }],
    });

    const viewer = { user: null, voterCookieId: "cookie-alpha", fingerprint: "fp-1" };
    const first = castVote(
      poll.slug,
      { choices: [{ optionId: poll.options[0].id }], segmentLabel: "Kelas XI", idempotencyKey: "idem-1" },
      viewer,
    );
    assert.equal(first.totalVotes, 1);
    assert.match(first.receiptCode, /^YP-[A-Z0-9]{4}-[A-Z0-9]{4}$/);

    // Replay with same idempotency key returns identical receipt safely
    const replay = castVote(
      poll.slug,
      { choices: [{ optionId: poll.options[0].id }], idempotencyKey: "idem-1" },
      viewer,
    );
    assert.equal(replay.idempotentReplay, true);
    assert.equal(replay.receiptCode, first.receiptCode);

    // Different request by same voter is rejected with 409
    assert.throws(
      () =>
        castVote(
          poll.slug,
          { choices: [{ optionId: poll.options[1].id }] },
          viewer,
        ),
      (err: unknown) => err instanceof DomainError && err.statusCode === 409 && err.code === "duplicate_vote",
    );

    // Verify receipt lookup & k-anonymity suppression (< 3 votes in Kelas XI)
    const receipt = verifyReceiptCode(poll.slug, first.receiptCode);
    assert.equal(receipt.found, true);
    assert.equal(receipt.chainIntact, true);

    const results = getPollResults(poll.slug, viewer);
    const seg = results.segments.find((s) => s.segment === "Kelas XI");
    assert.ok(seg);
    assert.equal(seg.suppressed, true);
    assert.equal(results.kAnonymityThreshold, K_ANONYMITY_THRESHOLD);
  });

  it("menegakkan token sekali pakai dan mendeteksi tampering langsung pada SQLite", () => {
    const poll = createPoll(creator, {
      title: "Uji Token & Tamper Audit",
      description: "Test token single-use dan SHA-256 chain",
      votingType: "SINGLE",
      accessMode: "TOKEN_ONLY",
      resultVisibility: "AFTER_VOTE",
      status: "ACTIVE",
      quorumTarget: 2,
      maxChoices: 1,
      allowSegmentTag: false,
      segmentOptions: [],
      options: [{ label: "Kandidat X" }, { label: "Kandidat Y" }],
    });

    const tokens = generateInviteTokens(poll.slug, creator, 2, "Kelas XII");
    assert.equal(tokens.length, 2);

    const anon = { user: null, voterCookieId: null, fingerprint: "fp-tok" };
    const v1 = castVote(
      poll.slug,
      { choices: [{ optionId: poll.options[0].id }], inviteCode: tokens[0].code },
      anon,
    );
    assert.equal(v1.totalVotes, 1);

    // Reuse token must fail with 409
    assert.throws(
      () =>
        castVote(
          poll.slug,
          { choices: [{ optionId: poll.options[1].id }], inviteCode: tokens[0].code },
          anon,
        ),
      (err: unknown) => err instanceof DomainError && err.statusCode === 409 && err.code === "invite_code_used",
    );

    // Integrity valid before tampering
    const beforeTamper = verifyPollIntegrity(poll.slug);
    assert.equal(beforeTamper.valid, true);

    // Simulate malicious direct DB edit
    const db = getDb();
    db.prepare("UPDATE vote_choices SET option_id = ? WHERE vote_id = ?").run(
      poll.options[1].id,
      v1.voteId,
    );

    // Integrity verifier MUST detect the tampered row!
    const afterTamper = verifyPollIntegrity(poll.slug);
    assert.equal(afterTamper.valid, false);
    assert.equal(afterTamper.brokenAtSequence, 1);
    assert.equal(afterTamper.brokenReceiptCode, v1.receiptCode);
  });
});
