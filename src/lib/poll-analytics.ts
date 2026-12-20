import { getDb, queryAll, queryOne, withTransaction } from "./db";
import {
  generateId,
  generateInviteCode,
  hashInviteCode,
} from "./crypto";
import { verifyAuditChain } from "./audit-chain";
import { computeInstantRunoff } from "./irv-engine";
import {
  canViewerSeeResults,
  DomainError,
  getPollDetail,
  recordAuditLog,
  type ViewerContext,
} from "./poll-service";
import type {
  AuditChainVerification,
  OptionTally,
  PollResultsDTO,
  PublicUser,
  ReceiptVerificationDTO,
  SegmentBreakdownItem,
  VelocityBucket,
} from "./types";

export const K_ANONYMITY_THRESHOLD = 3;

interface VoteRow {
  id: string;
  poll_id: string;
  receipt_code: string;
  segment_label: string | null;
  prev_hash: string;
  curr_hash: string;
  created_at: string;
}

interface VoteChoiceRow {
  vote_id: string;
  option_id: string;
  rank_position: number | null;
  rating_value: number | null;
}

function buildVelocityBuckets(voteRows: VoteRow[]): VelocityBucket[] {
  if (voteRows.length === 0) return [];
  const timestamps = voteRows.map((v) => Date.parse(v.created_at)).filter((t) => !Number.isNaN(t));
  if (timestamps.length === 0) return [];

  const minMs = Math.min(...timestamps);
  const maxMs = Math.max(...timestamps);
  const spanMs = Math.max(1000 * 60 * 5, maxMs - minMs);
  const bucketCount = Math.min(12, Math.max(4, Math.ceil(voteRows.length / 3)));
  const stepMs = spanMs / bucketCount;

  const counts = Array.from({ length: bucketCount }, () => 0);
  for (const ts of timestamps) {
    const idx = Math.min(bucketCount - 1, Math.floor((ts - minMs) / stepMs));
    counts[idx] += 1;
  }

  let cumulative = 0;
  return counts.map((count, idx) => {
    cumulative += count;
    const bucketTime = new Date(minMs + idx * stepMs);
    const label = new Intl.DateTimeFormat("id-ID", {
      day: "2-digit",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
    }).format(bucketTime);
    return { bucketLabel: label, bucketIso: bucketTime.toISOString(), count, cumulative };
  });
}

export function getPollResults(
  slugOrId: string,
  viewer: ViewerContext,
  optionsOverride?: { forceVisibleForProjector?: boolean },
): PollResultsDTO {
  const detail = getPollDetail(slugOrId, viewer);
  const visibility = canViewerSeeResults(detail, viewer.user, detail.viewerHasVoted);
  const visible = visibility.allowed || Boolean(optionsOverride?.forceVisibleForProjector);

  const db = getDb();
  const voteRows = queryAll<VoteRow>(
    db,
    "SELECT id, poll_id, receipt_code, segment_label, prev_hash, curr_hash, created_at FROM votes WHERE poll_id = ? ORDER BY rowid ASC",
    detail.id,
  );

  const totalVotes = voteRows.length;
  const headHash = totalVotes > 0 ? voteRows[totalVotes - 1].curr_hash : null;

  if (!visible) {
    return {
      pollId: detail.id,
      slug: detail.slug,
      title: detail.title,
      votingType: detail.votingType,
      status: detail.status,
      resultVisibility: detail.resultVisibility,
      visible: false,
      hiddenReason: visibility.reason,
      totalVotes,
      quorumTarget: detail.quorumTarget,
      quorumReached: totalVotes >= detail.quorumTarget,
      updatedAt: new Date().toISOString(),
      tallies: [],
      irv: null,
      velocity: [],
      segments: [],
      kAnonymityThreshold: K_ANONYMITY_THRESHOLD,
      headHash,
    };
  }

  const choiceRows = queryAll<VoteChoiceRow>(
    db,
    `SELECT vc.vote_id, vc.option_id, vc.rank_position, vc.rating_value
     FROM vote_choices vc
     JOIN votes v ON v.id = vc.vote_id
     WHERE v.poll_id = ?
     ORDER BY v.rowid ASC, vc.rank_position ASC`,
    detail.id,
  );

  const choicesByVote = new Map<string, VoteChoiceRow[]>();
  for (const ch of choiceRows) {
    const arr = choicesByVote.get(ch.vote_id) ?? [];
    arr.push(ch);
    choicesByVote.set(ch.vote_id, arr);
  }

  const tallies: OptionTally[] = detail.options.map((opt) => {
    const matching = choiceRows.filter((c) => c.option_id === opt.id);

    if (detail.votingType === "RANKED") {
      const firstChoiceVotes = matching.filter((c) => c.rank_position === 1).length;
      return {
        optionId: opt.id,
        label: opt.label,
        description: opt.description,
        colorToken: opt.colorToken,
        votes: firstChoiceVotes,
        percentage: totalVotes > 0 ? Number(((firstChoiceVotes / totalVotes) * 100).toFixed(1)) : 0,
      };
    }

    if (detail.votingType === "RATING") {
      const dist: Record<number, number> = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
      let sum = 0;
      for (const m of matching) {
        const val = m.rating_value ?? 0;
        if (val >= 1 && val <= 5) {
          dist[val] += 1;
          sum += val;
        }
      }
      const avg = matching.length > 0 ? Number((sum / matching.length).toFixed(2)) : 0;
      return {
        optionId: opt.id,
        label: opt.label,
        description: opt.description,
        colorToken: opt.colorToken,
        votes: matching.length,
        percentage: Number(((avg / 5) * 100).toFixed(1)),
        averageRating: avg,
        ratingDistribution: dist,
      };
    }

    const votes = matching.length;
    return {
      optionId: opt.id,
      label: opt.label,
      description: opt.description,
      colorToken: opt.colorToken,
      votes,
      percentage: totalVotes > 0 ? Number(((votes / totalVotes) * 100).toFixed(1)) : 0,
    };
  });

  tallies.sort((a, b) =>
    detail.votingType === "RATING"
      ? (b.averageRating ?? 0) - (a.averageRating ?? 0)
      : b.votes - a.votes,
  );

  const irv =
    detail.votingType === "RANKED"
      ? computeInstantRunoff(
          detail.options.map((o) => ({ id: o.id, label: o.label })),
          voteRows.map((v) =>
            (choicesByVote.get(v.id) ?? [])
              .slice()
              .sort((a, b) => (a.rank_position ?? 99) - (b.rank_position ?? 99))
              .map((c) => c.option_id),
          ),
        )
      : null;

  const segmentGroups = new Map<string, VoteRow[]>();
  for (const v of voteRows) {
    if (!v.segment_label) continue;
    const list = segmentGroups.get(v.segment_label) ?? [];
    list.push(v);
    segmentGroups.set(v.segment_label, list);
  }

  const segments: SegmentBreakdownItem[] = Array.from(segmentGroups.entries())
    .sort((a, b) => b[1].length - a[1].length)
    .map(([segment, segVotes]) => {
      if (segVotes.length < K_ANONYMITY_THRESHOLD) {
        return { segment, totalVotes: segVotes.length, suppressed: true, options: [] };
      }
      const counts = new Map<string, number>();
      for (const v of segVotes) {
        const ch = choicesByVote.get(v.id) ?? [];
        const primary =
          detail.votingType === "RANKED" ? ch.find((c) => c.rank_position === 1) : ch[0];
        if (primary) {
          counts.set(primary.option_id, (counts.get(primary.option_id) ?? 0) + 1);
        }
      }
      return {
        segment,
        totalVotes: segVotes.length,
        suppressed: false,
        options: detail.options
          .map((opt) => {
            const c = counts.get(opt.id) ?? 0;
            return {
              optionId: opt.id,
              label: opt.label,
              votes: c,
              percentage: Number(((c / segVotes.length) * 100).toFixed(1)),
            };
          })
          .sort((a, b) => b.votes - a.votes),
      };
    });

  return {
    pollId: detail.id,
    slug: detail.slug,
    title: detail.title,
    votingType: detail.votingType,
    status: detail.status,
    resultVisibility: detail.resultVisibility,
    visible: true,
    hiddenReason: null,
    totalVotes,
    quorumTarget: detail.quorumTarget,
    quorumReached: totalVotes >= detail.quorumTarget,
    updatedAt: new Date().toISOString(),
    tallies,
    irv,
    velocity: buildVelocityBuckets(voteRows),
    segments,
    kAnonymityThreshold: K_ANONYMITY_THRESHOLD,
    headHash,
  };
}

export function verifyPollIntegrity(slugOrId: string): AuditChainVerification {
  const db = getDb();
  const poll = queryOne<{ id: string }>(
    db,
    "SELECT id FROM polls WHERE slug = ? OR id = ?",
    slugOrId,
    slugOrId,
  );
  if (!poll) throw new DomainError(404, "poll_not_found", "Jajak pendapat tidak ditemukan.");

  const voteRows = queryAll<VoteRow>(
    db,
    "SELECT id, poll_id, receipt_code, segment_label, prev_hash, curr_hash, created_at FROM votes WHERE poll_id = ? ORDER BY rowid ASC",
    poll.id,
  );
  const choiceRows = queryAll<VoteChoiceRow>(
    db,
    `SELECT vc.vote_id, vc.option_id, vc.rank_position, vc.rating_value
     FROM vote_choices vc
     JOIN votes v ON v.id = vc.vote_id
     WHERE v.poll_id = ?`,
    poll.id,
  );

  const choicesByVote = new Map<string, VoteChoiceRow[]>();
  for (const ch of choiceRows) {
    const arr = choicesByVote.get(ch.vote_id) ?? [];
    arr.push(ch);
    choicesByVote.set(ch.vote_id, arr);
  }

  return verifyAuditChain(
    poll.id,
    voteRows.map((v, idx) => ({
      sequenceNumber: idx + 1,
      pollId: v.poll_id,
      receiptCode: v.receipt_code,
      prevHash: v.prev_hash,
      currHash: v.curr_hash,
      createdAt: v.created_at,
      choices: (choicesByVote.get(v.id) ?? []).map((c) => ({
        optionId: c.option_id,
        rankPosition: c.rank_position,
        ratingValue: c.rating_value,
      })),
    })),
  );
}

export function verifyReceiptCode(
  slugOrId: string,
  rawReceiptCode: string,
): ReceiptVerificationDTO {
  const db = getDb();
  const poll = queryOne<{ id: string; slug: string; title: string }>(
    db,
    "SELECT id, slug, title FROM polls WHERE slug = ? OR id = ?",
    slugOrId,
    slugOrId,
  );
  if (!poll) throw new DomainError(404, "poll_not_found", "Jajak pendapat tidak ditemukan.");

  const normalized = rawReceiptCode.trim().toUpperCase();
  const voteRows = queryAll<{
    id: string;
    receipt_code: string;
    curr_hash: string;
    created_at: string;
  }>(
    db,
    "SELECT id, receipt_code, curr_hash, created_at FROM votes WHERE poll_id = ? ORDER BY rowid ASC",
    poll.id,
  );

  const idx = voteRows.findIndex((v) => v.receipt_code === normalized);
  const chainStatus = verifyPollIntegrity(poll.id);

  if (idx === -1) {
    return {
      found: false,
      receiptCode: normalized,
      pollSlug: poll.slug,
      pollTitle: poll.title,
      sequenceNumber: null,
      recordedAt: null,
      currHashPrefix: null,
      chainIntact: chainStatus.valid,
    };
  }

  const match = voteRows[idx];
  return {
    found: true,
    receiptCode: match.receipt_code,
    pollSlug: poll.slug,
    pollTitle: poll.title,
    sequenceNumber: idx + 1,
    recordedAt: match.created_at,
    currHashPrefix: match.curr_hash.slice(0, 16),
    chainIntact: chainStatus.valid,
  };
}

export function generateInviteTokens(
  slugOrId: string,
  actor: PublicUser,
  count: number,
  segmentLabel?: string | null,
): Array<{ id: string; code: string; codePrefix: string; segmentLabel: string | null }> {
  const db = getDb();
  const poll = queryOne<{ id: string; creator_id: string }>(
    db,
    "SELECT id, creator_id FROM polls WHERE slug = ? OR id = ?",
    slugOrId,
    slugOrId,
  );
  if (!poll) throw new DomainError(404, "poll_not_found", "Jajak pendapat tidak ditemukan.");
  if (poll.creator_id !== actor.id && actor.role !== "ADMIN") {
    throw new DomainError(403, "forbidden", "Anda tidak memiliki izin membuat token untuk polling ini.");
  }

  const created: Array<{ id: string; code: string; codePrefix: string; segmentLabel: string | null }> = [];
  const now = new Date().toISOString();

  withTransaction(db, () => {
    const stmt = db.prepare(
      `INSERT INTO invite_tokens (id, poll_id, code_hash, code_prefix, segment_label, created_at)
       VALUES (?, ?, ?, ?, ?, ?)`,
    );
    for (let i = 0; i < count; i += 1) {
      const code = generateInviteCode();
      const id = generateId();
      const codeHash = hashInviteCode(poll.id, code);
      const codePrefix = code.slice(0, 8);
      stmt.run(id, poll.id, codeHash, codePrefix, segmentLabel ?? null, now);
      created.push({ id, code, codePrefix, segmentLabel: segmentLabel ?? null });
    }
    recordAuditLog(poll.id, actor.id, "TOKENS_GENERATED", {
      count,
      segmentLabel: segmentLabel ?? null,
    });
  });

  return created;
}

export function listInviteTokens(
  slugOrId: string,
  actor: PublicUser,
): Array<{
  id: string;
  codePrefix: string;
  segmentLabel: string | null;
  usedAt: string | null;
  createdAt: string;
}> {
  const db = getDb();
  const poll = queryOne<{ id: string; creator_id: string }>(
    db,
    "SELECT id, creator_id FROM polls WHERE slug = ? OR id = ?",
    slugOrId,
    slugOrId,
  );
  if (!poll) throw new DomainError(404, "poll_not_found", "Jajak pendapat tidak ditemukan.");
  if (poll.creator_id !== actor.id && actor.role !== "ADMIN") {
    throw new DomainError(403, "forbidden", "Anda tidak memiliki izin melihat daftar token.");
  }

  const rows = queryAll<{
    id: string;
    code_prefix: string;
    segment_label: string | null;
    used_at: string | null;
    created_at: string;
  }>(
    db,
    "SELECT id, code_prefix, segment_label, used_at, created_at FROM invite_tokens WHERE poll_id = ? ORDER BY created_at DESC",
    poll.id,
  );

  return rows.map((r) => ({
    id: r.id,
    codePrefix: r.code_prefix,
    segmentLabel: r.segment_label,
    usedAt: r.used_at,
    createdAt: r.created_at,
  }));
}

function escapeCsvCell(value: string | number | null | undefined): string {
  const str = value === null || value === undefined ? "" : String(value);
  return /[",\r\n]/.test(str) ? `"${str.replace(/"/g, '""')}"` : str;
}

export function exportPollReport(
  slugOrId: string,
  actor: PublicUser,
  format: "csv" | "json",
): { filename: string; contentType: string; body: string } {
  const detail = getPollDetail(slugOrId, { user: actor, voterCookieId: null, fingerprint: "" });
  if (!detail.isOwner) {
    throw new DomainError(403, "forbidden", "Hanya pembuat polling atau admin yang dapat mengekspor laporan.");
  }

  const results = getPollResults(
    detail.slug,
    { user: actor, voterCookieId: null, fingerprint: "" },
    { forceVisibleForProjector: true },
  );
  const integrity = verifyPollIntegrity(detail.slug);

  if (format === "json") {
    return {
      filename: `yukpilih-${detail.slug}-laporan.json`,
      contentType: "application/json; charset=utf-8",
      body: JSON.stringify(
        { exportedAt: new Date().toISOString(), poll: detail, results, integrity },
        null,
        2,
      ),
    };
  }

  const lines: string[] = [
    ["Peringkat", "Opsi", "Jumlah Suara", "Persentase (%)", "Rata-rata Rating"].map(escapeCsvCell).join(","),
    ...results.tallies.map((t, idx) =>
      [idx + 1, t.label, t.votes, t.percentage, t.averageRating ?? ""].map(escapeCsvCell).join(","),
    ),
    "",
    ["Ringkasan Audit", "Nilai"].map(escapeCsvCell).join(","),
    ["Judul Polling", detail.title].map(escapeCsvCell).join(","),
    ["Total Suara", results.totalVotes].map(escapeCsvCell).join(","),
    ["Target Kuorum", results.quorumTarget].map(escapeCsvCell).join(","),
    ["Status Integritas SHA-256", integrity.valid ? "TERVERIFIKASI" : "TERINDIKASI PERUBAHAN"].map(escapeCsvCell).join(","),
    ["Head Hash", integrity.headHash ?? "-"].map(escapeCsvCell).join(","),
  ];

  return {
    filename: `yukpilih-${detail.slug}-rekap.csv`,
    contentType: "text/csv; charset=utf-8",
    body: lines.join("\r\n"),
  };
}
