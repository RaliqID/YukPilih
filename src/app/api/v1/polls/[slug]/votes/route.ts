import type { NextRequest } from "next/server";
import {
  createVoterCookieValue,
  extractClientFingerprint,
  getExistingVoterId,
  getSessionUser,
  getVoterCookieOptions,
} from "@/lib/auth";
import { checkRateLimit } from "@/lib/rate-limit";
import { castVote } from "@/lib/poll-service";
import { publishPollEvent } from "@/lib/sse-hub";
import { castVoteSchema } from "@/lib/validation";
import { apiError, apiOk, handleRouteError } from "@/lib/api-helpers";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ slug: string }> },
) {
  try {
    const { slug } = await context.params;
    const fp = extractClientFingerprint(req);
    const rl = checkRateLimit(`vote:${slug}:${fp.ip}`, 30, 60_000);
    if (!rl.allowed) {
      return apiError(
        429,
        "rate_limit_exceeded",
        `Batas pengiriman suara sementara tercapai. Coba lagi dalam ${rl.retryAfterSeconds} detik.`,
        undefined,
        { "Retry-After": String(rl.retryAfterSeconds) },
      );
    }

    const body = await req.json();
    const parsed = castVoteSchema.parse(body);

    const [user, existingVid] = await Promise.all([getSessionUser(), getExistingVoterId()]);
    const issuedCookie = existingVid ? null : createVoterCookieValue();
    const voterCookieId = existingVid ?? issuedCookie?.vid ?? null;
    const idempotencyKey = req.headers.get("idempotency-key")?.trim() || null;

    const result = castVote(
      slug,
      {
        choices: parsed.choices,
        inviteCode: parsed.inviteCode ?? null,
        segmentLabel: parsed.segmentLabel ?? null,
        idempotencyKey,
      },
      {
        user,
        voterCookieId,
        fingerprint: `${fp.ip}|${fp.userAgent}`,
      },
    );

    if (!result.idempotentReplay) {
      publishPollEvent({
        type: "vote_recorded",
        pollSlug: result.pollSlug,
        totalVotes: result.totalVotes,
        timestamp: result.recordedAt,
      });
    }

    const res = apiOk(result, result.idempotentReplay ? 200 : 201);
    if (issuedCookie) {
      const opts = getVoterCookieOptions();
      res.cookies.set(opts.name, issuedCookie.signed, opts);
    }
    return res;
  } catch (err) {
    return handleRouteError(err);
  }
}
