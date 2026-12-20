import type { NextRequest } from "next/server";
import {
  extractClientFingerprint,
  getExistingVoterId,
  getSessionUser,
} from "@/lib/auth";
import { getPollDetail, getPollResults } from "@/lib/poll-service";
import { apiOk, handleRouteError } from "@/lib/api-helpers";

export const dynamic = "force-dynamic";

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ slug: string }> },
) {
  try {
    const { slug } = await context.params;
    const [user, voterCookieId] = await Promise.all([getSessionUser(), getExistingVoterId()]);
    const fp = extractClientFingerprint(req);
    const viewer = {
      user,
      voterCookieId,
      fingerprint: `${fp.ip}|${fp.userAgent}`,
    };

    const projectorRequested = req.nextUrl.searchParams.get("projector") === "1";
    const detail = getPollDetail(slug, viewer);
    const allowProjectorOverride =
      projectorRequested && (detail.resultVisibility === "REALTIME" || detail.isOwner);

    const results = getPollResults(slug, viewer, {
      forceVisibleForProjector: allowProjectorOverride,
    });
    return apiOk(results);
  } catch (err) {
    return handleRouteError(err);
  }
}
