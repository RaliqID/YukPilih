import type { NextRequest } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { generateInviteTokens, listInviteTokens } from "@/lib/poll-service";
import { generateTokensSchema } from "@/lib/validation";
import { apiError, apiOk, handleRouteError } from "@/lib/api-helpers";

export const dynamic = "force-dynamic";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ slug: string }> },
) {
  try {
    const user = await getSessionUser();
    if (!user) {
      return apiError(401, "unauthorized", "Silakan masuk untuk melihat daftar token.");
    }
    const { slug } = await context.params;
    const tokens = listInviteTokens(slug, user);
    return apiOk({ tokens });
  } catch (err) {
    return handleRouteError(err);
  }
}

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ slug: string }> },
) {
  try {
    const user = await getSessionUser();
    if (!user) {
      return apiError(401, "unauthorized", "Silakan masuk untuk membuat token undangan.");
    }
    const { slug } = await context.params;
    const body = await req.json();
    const parsed = generateTokensSchema.parse(body);
    const created = generateInviteTokens(slug, user, parsed.count, parsed.segmentLabel ?? null);
    return apiOk({ tokens: created }, 201);
  } catch (err) {
    return handleRouteError(err);
  }
}
