import { sha256Hex } from "./crypto";
import type { AuditChainVerification } from "./types";

export interface AuditChoiceRecord {
  optionId: string;
  rankPosition: number | null;
  ratingValue: number | null;
}

export interface AuditVoteRecord {
  sequenceNumber: number;
  pollId: string;
  receiptCode: string;
  prevHash: string;
  currHash: string;
  createdAt: string;
  choices: AuditChoiceRecord[];
}

export function genesisHash(pollId: string): string {
  return `GENESIS:${pollId}`;
}

export function canonicalVotePayload(input: {
  prevHash: string;
  pollId: string;
  receiptCode: string;
  createdAt: string;
  choices: AuditChoiceRecord[];
}): string {
  const sortedChoices = [...input.choices]
    .map((c) => ({
      optionId: c.optionId,
      rankPosition: c.rankPosition ?? null,
      ratingValue: c.ratingValue ?? null,
    }))
    .sort((a, b) => {
      if (a.optionId !== b.optionId) return a.optionId.localeCompare(b.optionId);
      return (a.rankPosition ?? 0) - (b.rankPosition ?? 0);
    });

  return JSON.stringify({
    prevHash: input.prevHash,
    pollId: input.pollId,
    receiptCode: input.receiptCode,
    createdAt: input.createdAt,
    choices: sortedChoices,
  });
}

export function computeVoteHash(input: {
  prevHash: string;
  pollId: string;
  receiptCode: string;
  createdAt: string;
  choices: AuditChoiceRecord[];
}): string {
  return sha256Hex(canonicalVotePayload(input));
}

export function verifyAuditChain(
  pollId: string,
  records: AuditVoteRecord[],
): AuditChainVerification {
  let expectedPrev = genesisHash(pollId);
  let headHash: string | null = null;

  for (let idx = 0; idx < records.length; idx += 1) {
    const rec = records[idx];
    const seq = idx + 1;

    if (rec.prevHash !== expectedPrev) {
      return {
        valid: false,
        totalChecked: seq,
        headHash,
        brokenAtSequence: seq,
        brokenReceiptCode: rec.receiptCode,
        reason: `Tautan prev_hash terputus pada suara ke-${seq} (${rec.receiptCode}).`,
        verifiedAt: new Date().toISOString(),
      };
    }

    const recomputed = computeVoteHash({
      prevHash: rec.prevHash,
      pollId: rec.pollId,
      receiptCode: rec.receiptCode,
      createdAt: rec.createdAt,
      choices: rec.choices,
    });

    if (recomputed !== rec.currHash) {
      return {
        valid: false,
        totalChecked: seq,
        headHash,
        brokenAtSequence: seq,
        brokenReceiptCode: rec.receiptCode,
        reason: `Hash tidak cocok pada suara ke-${seq} (${rec.receiptCode}): terindikasi perubahan data langsung di database.`,
        verifiedAt: new Date().toISOString(),
      };
    }

    expectedPrev = rec.currHash;
    headHash = rec.currHash;
  }

  return {
    valid: true,
    totalChecked: records.length,
    headHash,
    brokenAtSequence: null,
    brokenReceiptCode: null,
    reason: null,
    verifiedAt: new Date().toISOString(),
  };
}
