import { getDb, queryAll, queryOne, withTransaction } from "./db";
import {
  computeVoterHash,
  generateId,
  generateJoinPin,
  generateReceiptCode,
  hashInviteCode,
} from "./crypto";
import { computeVoteHash, genesisHash } from "./audit-chain";
import { canTransitionStatus, evaluateScheduledStatus } from "./state-machine";
import { pickOptionColor, slugify } from "./format";
import type {
  AccessMode,
  PollDetailDTO,
  PollOptionDTO,
  PollStatus,
  PollSummaryDTO,
  PublicUser,
  ResultVisibility,
  VoteChoiceInput,
  VotingType,
} from "./types";

export {
  exportPollReport,
  generateInviteTokens,
  getPollResults,
  K_ANONYMITY_THRESHOLD,
  listInviteTokens,
  verifyPollIntegrity,
  verifyReceiptCode,
} from "./poll-analytics";

export class DomainError extends Error {
  statusCode: number;
  code: string;
  details?: Record<string, unknown>;

  constructor(
    statusCode: number,
    code: string,
    message: string,
    details?: Record<string, unknown>,
  ) {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
  }
}

interface PollRow {
  id: string;
  creator_id: string;
  creator_name?: string;
  slug: string;
  join_pin: string;
  title: string;
  description: string | null;
  voting_type: VotingType;
  access_mode: AccessMode;
  result_visibility: ResultVisibility;
  status: PollStatus;
  quorum_target: number;
  max_choices: number;
  allow_segment_tag: number;
  segment_options_json: string;
  starts_at: string | null;
  ends_at: string | null;
  created_at: string;
  total_votes?: number;
  option_count?: number;
}

interface OptionRow {
  id: string;
  poll_id: string;
  label: string;
  description: string | null;
  color_token: string;
  sort_order: number;
}

export interface ViewerContext {
  user: PublicUser | null;
  voterCookieId: string | null;
  fingerprint: string;
}

function parseSegmentOptions(json: string): string[] {
  try {
    const parsed = JSON.parse(json) as unknown;
    return Array.isArray(parsed) ? parsed.filter((v): v is string => typeof v === "string") : [];
  } catch {
    return [];
  }
}

function syncPollSchedule(row: PollRow): PollRow {
  const effective = evaluateScheduledStatus(row.status, row.starts_at, row.ends_at);
  if (effective !== row.status) {
    getDb().prepare("UPDATE polls SET status = ? WHERE id = ?").run(effective, row.id);
    return { ...row, status: effective };
  }
  return row;
}

function mapPollSummary(row: PollRow): PollSummaryDTO {
  const synced = syncPollSchedule(row);
  return {
    id: synced.id,
    creatorId: synced.creator_id,
    creatorName: synced.creator_name ?? "Pembuat Polling",
    slug: synced.slug,
    joinPin: synced.join_pin,
    title: synced.title,
    description: synced.description,
    votingType: synced.voting_type,
    accessMode: synced.access_mode,
    resultVisibility: synced.result_visibility,
    status: synced.status,
    quorumTarget: synced.quorum_target,
    maxChoices: synced.max_choices,
    allowSegmentTag: synced.allow_segment_tag === 1,
    segmentOptions: parseSegmentOptions(synced.segment_options_json),
    startsAt: synced.starts_at,
    endsAt: synced.ends_at,
    createdAt: synced.created_at,
    totalVotes: synced.total_votes ?? 0,
    optionCount: synced.option_count ?? 0,
  };
}

function mapOption(row: OptionRow): PollOptionDTO {
  return {
    id: row.id,
    pollId: row.poll_id,
    label: row.label,
    description: row.description,
    colorToken: row.color_token,
    sortOrder: row.sort_order,
  };
}

export function recordAuditLog(
  pollId: string | null,
  actorId: string | null,
  action: string,
  metadata: Record<string, unknown>,
): void {
  getDb()
    .prepare(
      `INSERT INTO audit_logs (id, poll_id, actor_id, action, metadata_json, created_at)
       VALUES (?, ?, ?, ?, ?, ?)`,
    )
    .run(generateId(), pollId, actorId, action, JSON.stringify(metadata), new Date().toISOString());
}

function generateUniqueSlug(title: string): string {
  const db = getDb();
  const base = slugify(title);
  let candidate = base;
  let suffix = 2;
  while (db.prepare("SELECT 1 FROM polls WHERE slug = ?").get(candidate)) {
    candidate = `${base}-${suffix}`;
    suffix += 1;
  }
  return candidate;
}

function generateUniquePin(): string {
  const db = getDb();
  for (let i = 0; i < 30; i += 1) {
    const pin = generateJoinPin();
    if (!db.prepare("SELECT 1 FROM polls WHERE join_pin = ?").get(pin)) {
      return pin;
    }
  }
  throw new DomainError(500, "pin_generation_failed", "Gagal menghasilkan PIN unik");
}

export function listPolls(filters: {
  q?: string;
  status?: string;
  votingType?: string;
  creatorId?: string;
  includeDrafts?: boolean;
  page?: number;
  perPage?: number;
}): { items: PollSummaryDTO[]; total: number; page: number; perPage: number } {
  const db = getDb();
  const where: string[] = [];
  const params: Array<string | number> = [];

  if (filters.creatorId) {
    where.push("p.creator_id = ?");
    params.push(filters.creatorId);
  } else if (!filters.includeDrafts) {
    where.push("p.status IN ('ACTIVE', 'SCHEDULED', 'CLOSED')");
  }
  if (filters.status && filters.status !== "ALL") {
    where.push("p.status = ?");
    params.push(filters.status);
  }
  if (filters.votingType && filters.votingType !== "ALL") {
    where.push("p.voting_type = ?");
    params.push(filters.votingType);
  }
  if (filters.q && filters.q.trim().length > 0) {
    where.push("(LOWER(p.title) LIKE ? OR LOWER(COALESCE(p.description, '')) LIKE ? OR p.join_pin LIKE ?)");
    const term = `%${filters.q.trim().toLowerCase()}%`;
    params.push(term, term, term);
  }

  const whereSql = where.length > 0 ? `WHERE ${where.join(" AND ")}` : "";
  const page = Math.max(1, filters.page ?? 1);
  const perPage = Math.min(50, Math.max(1, filters.perPage ?? 20));
  const offset = (page - 1) * perPage;

  const countRow = queryOne<{ total: number }>(
    db,
    `SELECT COUNT(*) AS total FROM polls p ${whereSql}`,
    ...params,
  );
  const rows = queryAll<PollRow>(
    db,
    `SELECT p.*, u.name AS creator_name,
      (SELECT COUNT(*) FROM votes v WHERE v.poll_id = p.id) AS total_votes,
      (SELECT COUNT(*) FROM poll_options o WHERE o.poll_id = p.id) AS option_count
     FROM polls p
     JOIN users u ON u.id = p.creator_id
     ${whereSql}
     ORDER BY
       CASE p.status WHEN 'ACTIVE' THEN 0 WHEN 'SCHEDULED' THEN 1 WHEN 'PAUSED' THEN 2 WHEN 'CLOSED' THEN 3 ELSE 4 END,
       p.created_at DESC
     LIMIT ? OFFSET ?`,
    ...params,
    perPage,
    offset,
  );

  return { items: rows.map(mapPollSummary), total: countRow?.total ?? 0, page, perPage };
}

export function resolvePinToSlug(rawPin: string): { slug: string; title: string; status: PollStatus } {
  const digits = rawPin.replace(/\D/g, "");
  if (digits.length !== 6) {
    throw new DomainError(400, "invalid_pin", "PIN harus terdiri dari 6 digit angka.");
  }
  const row = queryOne<PollRow>(
    getDb(),
    "SELECT slug, title, status, starts_at, ends_at, id FROM polls WHERE join_pin = ?",
    digits,
  );
  if (!row) {
    throw new DomainError(404, "pin_not_found", `Polling dengan PIN ${digits} tidak ditemukan.`);
  }
  const synced = syncPollSchedule(row);
  return { slug: synced.slug, title: synced.title, status: synced.status };
}

function computeViewerCandidateHash(poll: PollRow, viewer: ViewerContext): string | null {
  if (poll.access_mode === "REGISTERED") {
    return viewer.user ? computeVoterHash(poll.id, `user:${viewer.user.id}`) : null;
  }
  if (poll.access_mode === "OPEN") {
    if (viewer.user) return computeVoterHash(poll.id, `user:${viewer.user.id}`);
    const rawId = viewer.voterCookieId ? `cookie:${viewer.voterCookieId}` : `fp:${viewer.fingerprint}`;
    return computeVoterHash(poll.id, rawId);
  }
  return null;
}

export function canViewerSeeResults(
  poll: { status: PollStatus; resultVisibility: ResultVisibility; creatorId: string },
  viewerUser: PublicUser | null,
  viewerHasVoted: boolean,
): { allowed: boolean; reason: string | null } {
  const isOwnerOrAdmin =
    viewerUser !== null && (viewerUser.id === poll.creatorId || viewerUser.role === "ADMIN");

  if (poll.status === "CLOSED" || poll.status === "ARCHIVED" || poll.resultVisibility === "REALTIME") {
    return { allowed: true, reason: null };
  }
  if (poll.resultVisibility === "AFTER_VOTE") {
    if (viewerHasVoted || isOwnerOrAdmin) return { allowed: true, reason: null };
    return {
      allowed: false,
      reason: "Hasil disembunyikan hingga Anda mengirim suara untuk mencegah bias ikut-ikutan (bandwagon effect).",
    };
  }
  if (isOwnerOrAdmin) return { allowed: true, reason: null };
  return {
    allowed: false,
    reason: "Mode Terkunci (Sealed) aktif: hasil resmi baru dibuka otomatis setelah jajak pendapat ditutup.",
  };
}

export function getPollDetail(slugOrId: string, viewer: ViewerContext): PollDetailDTO {
  const db = getDb();
  const row = queryOne<PollRow>(
    db,
    `SELECT p.*, u.name AS creator_name,
      (SELECT COUNT(*) FROM votes v WHERE v.poll_id = p.id) AS total_votes,
      (SELECT COUNT(*) FROM poll_options o WHERE o.poll_id = p.id) AS option_count
     FROM polls p
     JOIN users u ON u.id = p.creator_id
     WHERE p.slug = ? OR p.id = ?`,
    slugOrId,
    slugOrId,
  );
  if (!row) throw new DomainError(404, "poll_not_found", "Jajak pendapat tidak ditemukan.");

  const summary = mapPollSummary(row);
  const optionRows = queryAll<OptionRow>(
    db,
    "SELECT * FROM poll_options WHERE poll_id = ? ORDER BY sort_order ASC",
    summary.id,
  );

  let viewerHasVoted = false;
  let viewerReceiptCode: string | null = null;
  const candidateHash = computeViewerCandidateHash(row, viewer);
  if (candidateHash) {
    const existing = queryOne<{ receipt_code: string }>(
      db,
      "SELECT receipt_code FROM votes WHERE poll_id = ? AND voter_hash = ?",
      summary.id,
      candidateHash,
    );
    if (existing) {
      viewerHasVoted = true;
      viewerReceiptCode = existing.receipt_code;
    }
  }

  const visibilityCheck = canViewerSeeResults(summary, viewer.user, viewerHasVoted);
  const isOwner =
    viewer.user !== null &&
    (viewer.user.id === summary.creatorId || viewer.user.role === "ADMIN");

  return {
    ...summary,
    options: optionRows.map(mapOption),
    viewerHasVoted,
    viewerReceiptCode,
    canViewResults: visibilityCheck.allowed,
    isOwner,
  };
}

export function createPoll(
  creator: PublicUser,
  input: {
    title: string;
    description?: string | null;
    votingType: VotingType;
    accessMode: AccessMode;
    resultVisibility: ResultVisibility;
    status: "DRAFT" | "SCHEDULED" | "ACTIVE";
    quorumTarget: number;
    maxChoices: number;
    allowSegmentTag: boolean;
    segmentOptions: string[];
    startsAt?: string | null;
    endsAt?: string | null;
    options: Array<{ label: string; description?: string | null; colorToken?: string }>;
  },
): PollDetailDTO {
  const db = getDb();
  const pollId = generateId();
  const slug = generateUniqueSlug(input.title);
  const joinPin = generateUniquePin();
  const now = new Date().toISOString();
  const maxChoices =
    input.votingType === "MULTIPLE"
      ? Math.min(input.maxChoices, input.options.length)
      : input.votingType === "RANKED" || input.votingType === "RATING"
        ? input.options.length
        : 1;

  withTransaction(db, () => {
    db.prepare(
      `INSERT INTO polls (
        id, creator_id, slug, join_pin, title, description, voting_type,
        access_mode, result_visibility, status, quorum_target, max_choices,
        allow_segment_tag, segment_options_json, starts_at, ends_at, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      pollId,
      creator.id,
      slug,
      joinPin,
      input.title,
      input.description ?? null,
      input.votingType,
      input.accessMode,
      input.resultVisibility,
      input.status,
      input.quorumTarget,
      maxChoices,
      input.allowSegmentTag ? 1 : 0,
      JSON.stringify(input.segmentOptions),
      input.startsAt ?? null,
      input.endsAt ?? null,
      now,
    );

    const insertOpt = db.prepare(
      `INSERT INTO poll_options (id, poll_id, label, description, color_token, sort_order)
       VALUES (?, ?, ?, ?, ?, ?)`,
    );
    input.options.forEach((opt, idx) => {
      insertOpt.run(
        generateId(),
        pollId,
        opt.label,
        opt.description ?? null,
        opt.colorToken ?? pickOptionColor(idx),
        idx,
      );
    });

    recordAuditLog(pollId, creator.id, "POLL_CREATED", {
      slug,
      votingType: input.votingType,
      accessMode: input.accessMode,
    });
  });

  return getPollDetail(slug, { user: creator, voterCookieId: null, fingerprint: "" });
}

export function updatePoll(
  slugOrId: string,
  actor: PublicUser,
  patch: {
    title?: string;
    description?: string | null;
    resultVisibility?: ResultVisibility;
    quorumTarget?: number;
    endsAt?: string | null;
  },
): PollDetailDTO {
  const db = getDb();
  const poll = queryOne<PollRow>(db, "SELECT * FROM polls WHERE slug = ? OR id = ?", slugOrId, slugOrId);
  if (!poll) throw new DomainError(404, "poll_not_found", "Jajak pendapat tidak ditemukan.");
  if (poll.creator_id !== actor.id && actor.role !== "ADMIN") {
    throw new DomainError(403, "forbidden", "Anda tidak memiliki izin mengubah polling ini.");
  }

  db.prepare(
    `UPDATE polls
     SET title = COALESCE(?, title),
         description = ?,
         result_visibility = COALESCE(?, result_visibility),
         quorum_target = COALESCE(?, quorum_target),
         ends_at = ?
     WHERE id = ?`,
  ).run(
    patch.title ?? null,
    patch.description !== undefined ? patch.description : poll.description,
    patch.resultVisibility ?? null,
    patch.quorumTarget ?? null,
    patch.endsAt !== undefined ? patch.endsAt : poll.ends_at,
    poll.id,
  );

  recordAuditLog(poll.id, actor.id, "POLL_UPDATED", patch);
  return getPollDetail(poll.slug, { user: actor, voterCookieId: null, fingerprint: "" });
}

export function changePollStatus(
  slugOrId: string,
  actor: PublicUser,
  nextStatus: PollStatus,
): PollDetailDTO {
  const db = getDb();
  const row = queryOne<PollRow>(db, "SELECT * FROM polls WHERE slug = ? OR id = ?", slugOrId, slugOrId);
  if (!row) throw new DomainError(404, "poll_not_found", "Jajak pendapat tidak ditemukan.");
  if (row.creator_id !== actor.id && actor.role !== "ADMIN") {
    throw new DomainError(403, "forbidden", "Anda tidak memiliki izin mengubah status polling ini.");
  }

  const synced = syncPollSchedule(row);
  if (!canTransitionStatus(synced.status, nextStatus)) {
    throw new DomainError(
      409,
      "invalid_status_transition",
      `Transisi status dari ${synced.status} ke ${nextStatus} tidak diizinkan.`,
    );
  }

  db.prepare("UPDATE polls SET status = ? WHERE id = ?").run(nextStatus, synced.id);
  recordAuditLog(synced.id, actor.id, "POLL_STATUS_CHANGED", { from: synced.status, to: nextStatus });
  return getPollDetail(synced.slug, { user: actor, voterCookieId: null, fingerprint: "" });
}

export function deletePoll(slugOrId: string, actor: PublicUser): void {
  const db = getDb();
  const poll = queryOne<{ id: string; creator_id: string }>(
    db,
    "SELECT id, creator_id FROM polls WHERE slug = ? OR id = ?",
    slugOrId,
    slugOrId,
  );
  if (!poll) throw new DomainError(404, "poll_not_found", "Jajak pendapat tidak ditemukan.");
  if (poll.creator_id !== actor.id && actor.role !== "ADMIN") {
    throw new DomainError(403, "forbidden", "Anda tidak memiliki izin menghapus polling ini.");
  }
  db.prepare("DELETE FROM polls WHERE id = ?").run(poll.id);
}

function validateVoteChoices(
  votingType: VotingType,
  maxChoices: number,
  validOptionIds: Set<string>,
  choices: VoteChoiceInput[],
): Array<{ optionId: string; rankPosition: number | null; ratingValue: number | null }> {
  const seen = new Set<string>();
  for (const ch of choices) {
    if (!validOptionIds.has(ch.optionId)) {
      throw new DomainError(422, "invalid_option", "Terdapat opsi pilihan yang tidak valid.");
    }
    if (seen.has(ch.optionId)) {
      throw new DomainError(422, "duplicate_option", "Opsi yang sama tidak boleh dipilih dua kali.");
    }
    seen.add(ch.optionId);
  }

  if (votingType === "SINGLE") {
    if (choices.length !== 1) {
      throw new DomainError(422, "single_choice_required", "Polling ini hanya menerima tepat 1 pilihan.");
    }
    return [{ optionId: choices[0].optionId, rankPosition: 1, ratingValue: null }];
  }
  if (votingType === "MULTIPLE") {
    if (choices.length < 1 || choices.length > maxChoices) {
      throw new DomainError(422, "multiple_choice_limit", `Pilih minimal 1 dan maksimal ${maxChoices} opsi.`);
    }
    return choices.map((c, idx) => ({ optionId: c.optionId, rankPosition: idx + 1, ratingValue: null }));
  }
  if (votingType === "RANKED") {
    const normalized = choices.map((c, idx) => ({
      optionId: c.optionId,
      rankPosition: c.rankPosition ?? idx + 1,
      ratingValue: null,
    }));
    if (new Set(normalized.map((c) => c.rankPosition)).size !== normalized.length) {
      throw new DomainError(422, "duplicate_rank", "Setiap opsi harus memiliki nomor peringkat unik.");
    }
    normalized.sort((a, b) => a.rankPosition - b.rankPosition);
    return normalized.map((c, idx) => ({ ...c, rankPosition: idx + 1 }));
  }
  return choices.map((c) => {
    if (typeof c.ratingValue !== "number" || c.ratingValue < 1 || c.ratingValue > 5) {
      throw new DomainError(422, "invalid_rating", "Nilai rating harus berupa angka 1 hingga 5.");
    }
    return { optionId: c.optionId, rankPosition: null, ratingValue: c.ratingValue };
  });
}

export interface CastVoteResult {
  voteId: string;
  pollSlug: string;
  receiptCode: string;
  currHash: string;
  recordedAt: string;
  totalVotes: number;
  idempotentReplay: boolean;
}

export function castVote(
  slugOrId: string,
  input: {
    choices: VoteChoiceInput[];
    inviteCode?: string | null;
    segmentLabel?: string | null;
    idempotencyKey?: string | null;
  },
  viewer: ViewerContext,
): CastVoteResult {
  const db = getDb();
  const row = queryOne<PollRow>(db, "SELECT * FROM polls WHERE slug = ? OR id = ?", slugOrId, slugOrId);
  if (!row) throw new DomainError(404, "poll_not_found", "Jajak pendapat tidak ditemukan.");

  const poll = syncPollSchedule(row);
  if (poll.status !== "ACTIVE") {
    throw new DomainError(
      409,
      "poll_not_active",
      `Jajak pendapat sedang berstatus ${poll.status} dan tidak menerima suara saat ini.`,
    );
  }

  const options = queryAll<{ id: string }>(db, "SELECT id FROM poll_options WHERE poll_id = ?", poll.id);
  const normalizedChoices = validateVoteChoices(
    poll.voting_type,
    poll.max_choices,
    new Set(options.map((o) => o.id)),
    input.choices,
  );

  let effectiveSegment: string | null = null;
  if (poll.allow_segment_tag === 1) {
    const allowedSegments = parseSegmentOptions(poll.segment_options_json);
    const chosen = input.segmentLabel?.trim() || viewer.user?.segmentLabel || null;
    if (chosen && (allowedSegments.length === 0 || allowedSegments.includes(chosen))) {
      effectiveSegment = chosen;
    }
  }

  return withTransaction(db, () => {
    if (input.idempotencyKey) {
      const existingIdem = queryOne<{ id: string; receipt_code: string; curr_hash: string; created_at: string }>(
        db,
        "SELECT id, receipt_code, curr_hash, created_at FROM votes WHERE poll_id = ? AND idempotency_key = ?",
        poll.id,
        input.idempotencyKey,
      );
      if (existingIdem) {
        const countRow = queryOne<{ total: number }>(db, "SELECT COUNT(*) AS total FROM votes WHERE poll_id = ?", poll.id);
        return {
          voteId: existingIdem.id,
          pollSlug: poll.slug,
          receiptCode: existingIdem.receipt_code,
          currHash: existingIdem.curr_hash,
          recordedAt: existingIdem.created_at,
          totalVotes: countRow?.total ?? 0,
          idempotentReplay: true,
        };
      }
    }

    let voterHash: string;
    let tokenId: string | null = null;
    const userId: string | null = viewer.user?.id ?? null;

    if (poll.access_mode === "REGISTERED") {
      if (!viewer.user) {
        throw new DomainError(401, "auth_required", "Polling ini memerlukan akun terdaftar. Silakan masuk terlebih dahulu.");
      }
      voterHash = computeVoterHash(poll.id, `user:${viewer.user.id}`);
    } else if (poll.access_mode === "TOKEN_ONLY") {
      const rawCode = input.inviteCode?.trim();
      if (!rawCode) {
        throw new DomainError(400, "invite_code_required", "Polling ini memerlukan Kode Token Undangan sekali pakai.");
      }
      const codeHash = hashInviteCode(poll.id, rawCode);
      const tokenRow = queryOne<{ id: string; used_at: string | null; segment_label: string | null }>(
        db,
        "SELECT id, used_at, segment_label FROM invite_tokens WHERE poll_id = ? AND code_hash = ?",
        poll.id,
        codeHash,
      );
      if (!tokenRow) throw new DomainError(403, "invalid_invite_code", "Kode token tidak valid untuk polling ini.");
      if (tokenRow.used_at !== null) throw new DomainError(409, "invite_code_used", "Kode token ini sudah pernah digunakan.");

      const updated = db
        .prepare("UPDATE invite_tokens SET used_at = ? WHERE id = ? AND used_at IS NULL")
        .run(new Date().toISOString(), tokenRow.id);
      if (updated.changes !== 1) throw new DomainError(409, "invite_code_used", "Kode token baru saja dipakai.");

      tokenId = tokenRow.id;
      if (!effectiveSegment && tokenRow.segment_label) effectiveSegment = tokenRow.segment_label;
      voterHash = computeVoterHash(poll.id, `invite:${tokenRow.id}`);
    } else {
      const rawId = viewer.user
        ? `user:${viewer.user.id}`
        : viewer.voterCookieId
          ? `cookie:${viewer.voterCookieId}`
          : `fp:${viewer.fingerprint}`;
      voterHash = computeVoterHash(poll.id, rawId);
    }

    const lastVote = queryOne<{ curr_hash: string }>(
      db,
      "SELECT curr_hash FROM votes WHERE poll_id = ? ORDER BY rowid DESC LIMIT 1",
      poll.id,
    );
    const prevHash = lastVote ? lastVote.curr_hash : genesisHash(poll.id);
    const voteId = generateId();
    const receiptCode = generateReceiptCode();
    const createdAt = new Date().toISOString();
    const currHash = computeVoteHash({
      prevHash,
      pollId: poll.id,
      receiptCode,
      createdAt,
      choices: normalizedChoices,
    });

    try {
      db.prepare(
        `INSERT INTO votes (
          id, poll_id, user_id, token_id, voter_hash, receipt_code,
          segment_label, prev_hash, curr_hash, idempotency_key, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      ).run(
        voteId,
        poll.id,
        userId,
        tokenId,
        voterHash,
        receiptCode,
        effectiveSegment,
        prevHash,
        currHash,
        input.idempotencyKey ?? null,
        createdAt,
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (msg.includes("UNIQUE") || msg.includes("uq_votes_poll_voter")) {
        throw new DomainError(
          409,
          "duplicate_vote",
          "Suara Anda sudah tercatat pada jajak pendapat ini. Setiap pemilih hanya dapat memilih satu kali.",
        );
      }
      throw err;
    }

    const insertChoice = db.prepare(
      `INSERT INTO vote_choices (id, vote_id, option_id, rank_position, rating_value)
       VALUES (?, ?, ?, ?, ?)`,
    );
    for (const ch of normalizedChoices) {
      insertChoice.run(generateId(), voteId, ch.optionId, ch.rankPosition, ch.ratingValue);
    }

    const countRow = queryOne<{ total: number }>(db, "SELECT COUNT(*) AS total FROM votes WHERE poll_id = ?", poll.id);
    return {
      voteId,
      pollSlug: poll.slug,
      receiptCode,
      currHash,
      recordedAt: createdAt,
      totalVotes: countRow?.total ?? 0,
      idempotentReplay: false,
    };
  });
}
