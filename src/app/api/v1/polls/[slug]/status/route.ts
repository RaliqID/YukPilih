import type { NextRequest } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { changePollStatus } from "@/lib/poll-service";
import { publishPollEvent } from "@/lib/sse-hub";
import { statusChangeSchema } from "@/lib/validation";
import { apiError, apiOk, handleRouteError } from "@/lib/api-helpers";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ slug: string }> },
) {
  try {
    const user = await getSessionUser();
    if (!user) {
      return apiError(401, "unauthorized", "Silakan masuk untuk mengubah status polling.");
    }
    const { slug } = await context.params;
    const body = await req.json();
    const parsed = statusChangeSchema.parse(body);
    const updated = changePollStatus(slug, user, parsed.status);

    publishPollEvent({
      type: "status_changed",
      pollSlug: updated.slug,
      status: updated.status,
      totalVotes: updated.totalVotes,
      timestamp: new Date().toISOString(),
    });

    return apiOk(updated);
  } catch (err) {
    return handleRouteError(err);
  }
}
