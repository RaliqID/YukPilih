import { getSessionUser } from "@/lib/auth";
import { apiOk, handleRouteError } from "@/lib/api-helpers";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const user = await getSessionUser();
    return apiOk({ user });
  } catch (err) {
    return handleRouteError(err);
  }
}
