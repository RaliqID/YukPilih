import type { NextRequest } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { createPoll, listPolls } from "@/lib/poll-service";
import { createPollSchema } from "@/lib/validation";
import { apiError, apiOk, handleRouteError } from "@/lib/api-helpers";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const url = req.nextUrl;
    const mine = url.searchParams.get("mine") === "true";
    const user = await getSessionUser();

    if (mine && !user) {
      return apiError(401, "unauthorized", "Silakan masuk untuk melihat daftar polling milik Anda.");
    }

    const result = listPolls({
      q: url.searchParams.get("q") ?? undefined,
      status: url.searchParams.get("status") ?? undefined,
      votingType: url.searchParams.get("votingType") ?? undefined,
      creatorId: mine && user ? (user.role === "ADMIN" && url.searchParams.get("all") === "true" ? undefined : user.id) : undefined,
      includeDrafts: mine,
      page: Number(url.searchParams.get("page") || 1),
      perPage: Number(url.searchParams.get("perPage") || 20),
    });

    return apiOk(result);
  } catch (err) {
    return handleRouteError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await getSessionUser();
    if (!user) {
      return apiError(401, "unauthorized", "Silakan masuk terlebih dahulu untuk membuat jajak pendapat.");
    }

    const body = await req.json();
    const parsed = createPollSchema.parse(body);
    const created = createPoll(user, parsed);

    return apiOk(created, 201, {
      Location: `/api/v1/polls/${created.slug}`,
    });
  } catch (err) {
    return handleRouteError(err);
  }
}
