import { resolvePinToSlug } from "@/lib/poll-service";
import { apiOk, handleRouteError } from "@/lib/api-helpers";

export const dynamic = "force-dynamic";

export async function GET(
  _req: Request,
  context: { params: Promise<{ pin: string }> },
) {
  try {
    const { pin } = await context.params;
    const resolved = resolvePinToSlug(pin);
    return apiOk(resolved);
  } catch (err) {
    return handleRouteError(err);
  }
}
