export type VotingType = "SINGLE" | "MULTIPLE" | "RANKED" | "RATING";
export type AccessMode = "OPEN" | "REGISTERED" | "TOKEN_ONLY";
export type ResultVisibility = "REALTIME" | "AFTER_VOTE" | "SEALED_UNTIL_CLOSE";
export type PollStatus =
  | "DRAFT"
  | "SCHEDULED"
  | "ACTIVE"
  | "PAUSED"
  | "CLOSED"
  | "ARCHIVED";
export type UserRole = "USER" | "ADMIN";

export interface PublicUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  segmentLabel: string | null;
  createdAt: string;
}

export interface PollOptionDTO {
  id: string;
  pollId: string;
  label: string;
  description: string | null;
  colorToken: string;
  sortOrder: number;
}

export interface PollSummaryDTO {
  id: string;
  creatorId: string;
  creatorName: string;
  slug: string;
  joinPin: string;
  title: string;
  description: string | null;
  votingType: VotingType;
  accessMode: AccessMode;
  resultVisibility: ResultVisibility;
  status: PollStatus;
  quorumTarget: number;
  maxChoices: number;
  allowSegmentTag: boolean;
  segmentOptions: string[];
  startsAt: string | null;
  endsAt: string | null;
  createdAt: string;
  totalVotes: number;
  optionCount: number;
}

export interface PollDetailDTO extends PollSummaryDTO {
  options: PollOptionDTO[];
  viewerHasVoted: boolean;
  viewerReceiptCode: string | null;
  canViewResults: boolean;
  isOwner: boolean;
}

export interface VoteChoiceInput {
  optionId: string;
  rankPosition?: number | null;
  ratingValue?: number | null;
}

export interface OptionTally {
  optionId: string;
  label: string;
  description: string | null;
  colorToken: string;
  votes: number;
  percentage: number;
  averageRating?: number;
  ratingDistribution?: Record<number, number>;
}

export interface IrvTransfer {
  toOptionId: string | null;
  count: number;
}

export interface IrvRound {
  roundNumber: number;
  activeBallots: number;
  exhaustedBallots: number;
  majorityThreshold: number;
  standings: Array<{
    optionId: string;
    label: string;
    votes: number;
    percentage: number;
  }>;
  winnerOptionId: string | null;
  eliminatedOptionId: string | null;
  transfers: IrvTransfer[];
}

export interface IrvResult {
  winnerOptionId: string | null;
  totalBallots: number;
  isTie: boolean;
  rounds: IrvRound[];
}

export interface VelocityBucket {
  bucketLabel: string;
  bucketIso: string;
  count: number;
  cumulative: number;
}

export interface SegmentBreakdownItem {
  segment: string;
  totalVotes: number;
  suppressed: boolean;
  options: Array<{
    optionId: string;
    label: string;
    votes: number;
    percentage: number;
  }>;
}

export interface PollResultsDTO {
  pollId: string;
  slug: string;
  title: string;
  votingType: VotingType;
  status: PollStatus;
  resultVisibility: ResultVisibility;
  visible: boolean;
  hiddenReason: string | null;
  totalVotes: number;
  quorumTarget: number;
  quorumReached: boolean;
  updatedAt: string;
  tallies: OptionTally[];
  irv: IrvResult | null;
  velocity: VelocityBucket[];
  segments: SegmentBreakdownItem[];
  kAnonymityThreshold: number;
  headHash: string | null;
}

export interface AuditChainVerification {
  valid: boolean;
  totalChecked: number;
  headHash: string | null;
  brokenAtSequence: number | null;
  brokenReceiptCode: string | null;
  reason: string | null;
  verifiedAt: string;
}

export interface ReceiptVerificationDTO {
  found: boolean;
  receiptCode: string;
  pollSlug: string;
  pollTitle: string;
  sequenceNumber: number | null;
  recordedAt: string | null;
  currHashPrefix: string | null;
  chainIntact: boolean;
}
