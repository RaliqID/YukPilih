import { verifyPollIntegrity } from "@/lib/poll-service";
import { apiOk, handleRouteError } from "@/lib/api-helpers";

export const dynamic = "force-dynamic";

export async function GET(
  _req: Request,
  context: { params: Promise<{ slug: string }> },
) {
  try {
    const { slug } = await context.params;
    const verification = verifyPollIntegrity(slug);
    return apiOk(verification);
  } catch (err) {
    return handleRouteError(err);
  }
}
