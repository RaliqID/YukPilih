import { ACCESS_MODE_LABELS, STATUS_LABELS, VOTING_TYPE_LABELS } from "@/lib/format";
import type { AccessMode, PollStatus, VotingType } from "@/lib/types";

const STATUS_STYLES: Record<PollStatus, string> = {
  ACTIVE: "border-[#1b4d3e]/25 bg-[#e6f0ec] text-[#133a2e]",
  SCHEDULED: "border-[#b86b29]/30 bg-[#f7efe5] text-[#8a4c16]",
  PAUSED: "border-[#b86b29]/30 bg-[#f7efe5] text-[#8a4c16]",
  CLOSED: "border-[#d3ccbe] bg-[#eeebe3] text-[#57534e]",
  DRAFT: "border-[#e5e0d5] bg-[#fffdf9] text-[#78716c]",
  ARCHIVED: "border-[#e5e0d5] bg-[#f6f4ef] text-[#78716c]",
};

export function PollStatusBadge({ status }: { status: PollStatus }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold tracking-wide ${STATUS_STYLES[status]}`}
    >
      <span
        className={`h-1.5 w-1.5 rounded-full ${
          status === "ACTIVE"
            ? "bg-[#1b4d3e]"
            : status === "PAUSED" || status === "SCHEDULED"
              ? "bg-[#b86b29]"
              : "bg-[#78716c]"
        }`}
        aria-hidden="true"
      />
      {STATUS_LABELS[status]}
    </span>
  );
}

export function VotingTypeBadge({ type }: { type: VotingType }) {
  return (
    <span className="inline-flex items-center rounded-full border border-[#e5e0d5] bg-[#f6f4ef] px-2.5 py-0.5 text-[11px] font-medium text-[#57534e]">
      {VOTING_TYPE_LABELS[type]}
    </span>
  );
}

export function AccessModeBadge({ mode }: { mode: AccessMode }) {
  const isToken = mode === "TOKEN_ONLY";
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${
        isToken
          ? "border-[#b86b29]/30 bg-[#f7efe5] text-[#8a4c16]"
          : "border-[#e5e0d5] bg-[#fffdf9] text-[#57534e]"
      }`}
    >
      {ACCESS_MODE_LABELS[mode]}
    </span>
  );
}
