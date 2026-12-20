import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { computeVoteHash, genesisHash, verifyAuditChain, type AuditVoteRecord } from "../src/lib/audit-chain";

function makeValidChain(pollId: string): AuditVoteRecord[] {
  const rec1Choices = [{ optionId: "opt-1", rankPosition: 1, ratingValue: null }];
  const prev1 = genesisHash(pollId);
  const hash1 = computeVoteHash({
    prevHash: prev1,
    pollId,
    receiptCode: "YP-AAAA-1111",
    createdAt: "2026-12-20T10:00:00.000Z",
    choices: rec1Choices,
  });

  const rec2Choices = [{ optionId: "opt-2", rankPosition: 1, ratingValue: null }];
  const hash2 = computeVoteHash({
    prevHash: hash1,
    pollId,
    receiptCode: "YP-BBBB-2222",
    createdAt: "2026-12-20T10:01:00.000Z",
    choices: rec2Choices,
  });

  return [
    {
      sequenceNumber: 1,
      pollId,
      receiptCode: "YP-AAAA-1111",
      prevHash: prev1,
      currHash: hash1,
      createdAt: "2026-12-20T10:00:00.000Z",
      choices: rec1Choices,
    },
    {
      sequenceNumber: 2,
      pollId,
      receiptCode: "YP-BBBB-2222",
      prevHash: hash1,
      currHash: hash2,
      createdAt: "2026-12-20T10:01:00.000Z",
      choices: rec2Choices,
    },
  ];
}

describe("SHA-256 Tamper-Evident Audit Chain", () => {
  it("lolos verifikasi pada rantai suara yang utuh", () => {
    const records = makeValidChain("poll-1");
    const result = verifyAuditChain("poll-1", records);
    assert.equal(result.valid, true);
    assert.equal(result.totalChecked, 2);
    assert.equal(result.headHash, records[1].currHash);
  });

  it("mendeteksi manipulasi langsung pada pilihan suara (tampering)", () => {
    const records = makeValidChain("poll-1");
    records[0].choices[0].optionId = "opt-2";
    const result = verifyAuditChain("poll-1", records);
    assert.equal(result.valid, false);
    assert.equal(result.brokenAtSequence, 1);
    assert.equal(result.brokenReceiptCode, "YP-AAAA-1111");
  });

  it("mendeteksi pemutusan tautan prev_hash ketika baris dihapus atau disisipkan", () => {
    const records = makeValidChain("poll-1");
    records[1].prevHash = "0000000000000000";
    const result = verifyAuditChain("poll-1", records);
    assert.equal(result.valid, false);
    assert.equal(result.brokenAtSequence, 2);
  });
});
