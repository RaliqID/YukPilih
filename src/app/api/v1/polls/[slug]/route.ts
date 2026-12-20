import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import {
  extractClientFingerprint,
  getExistingVoterId,
  getSessionUser,
} from "@/lib/auth";
import { deletePoll, getPollDetail, updatePoll } from "@/lib/poll-service";
import { updatePollSchema } from "@/lib/validation";
import { apiError, apiOk, handleRouteError } from "@/lib/api-helpers";

export const dynamic = "force-dynamic";

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ slug: string }> },
) {
  try {
    const { slug } = await context.params;
    const [user, voterCookieId] = await Promise.all([getSessionUser(), getExistingVoterId()]);
    const fp = extractClientFingerprint(req);
    const detail = getPollDetail(slug, {
      user,
      voterCookieId,
      fingerprint: `${fp.ip}|${fp.userAgent}`,
    });
    return apiOk(detail);
  } catch (err) {
    return handleRouteError(err);
  }
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ slug: string }> },
) {
  try {
    const user = await getSessionUser();
    if (!user) {
      return apiError(401, "unauthorized", "Silakan masuk untuk mengubah polling.");
    }
    const { slug } = await context.params;
    const body = await req.json();
    const parsed = updatePollSchema.parse(body);
    const updated = updatePoll(slug, user, parsed);
    return apiOk(updated);
  } catch (err) {
    return handleRouteError(err);
  }
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ slug: string }> },
) {
  try {
    const user = await getSessionUser();
    if (!user) {
      return apiError(401, "unauthorized", "Silakan masuk untuk menghapus polling.");
    }
    const { slug } = await context.params;
    deletePoll(slug, user);
    return new NextResponse(null, { status: 204 });
  } catch (err) {
    return handleRouteError(err);
  }
}
