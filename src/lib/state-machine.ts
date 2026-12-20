import type { PollStatus } from "./types";

const ALLOWED_TRANSITIONS: Record<PollStatus, PollStatus[]> = {
  DRAFT: ["SCHEDULED", "ACTIVE", "ARCHIVED"],
  SCHEDULED: ["ACTIVE", "DRAFT", "CLOSED"],
  ACTIVE: ["PAUSED", "CLOSED"],
  PAUSED: ["ACTIVE", "CLOSED"],
  CLOSED: ["ARCHIVED"],
  ARCHIVED: [],
};

export function canTransitionStatus(from: PollStatus, to: PollStatus): boolean {
  if (from === to) return false;
  return ALLOWED_TRANSITIONS[from].includes(to);
}

export function getAllowedNextStatuses(status: PollStatus): PollStatus[] {
  return [...ALLOWED_TRANSITIONS[status]];
}

export function evaluateScheduledStatus(
  status: PollStatus,
  startsAt: string | null,
  endsAt: string | null,
  now = new Date(),
): PollStatus {
  const nowMs = now.getTime();
  const startMs = startsAt ? Date.parse(startsAt) : null;
  const endMs = endsAt ? Date.parse(endsAt) : null;

  if (status === "SCHEDULED" && startMs !== null && !Number.isNaN(startMs) && nowMs >= startMs) {
    if (endMs !== null && !Number.isNaN(endMs) && nowMs >= endMs) {
      return "CLOSED";
    }
    return "ACTIVE";
  }

  if (status === "ACTIVE" && endMs !== null && !Number.isNaN(endMs) && nowMs >= endMs) {
    return "CLOSED";
  }

  return status;
}
