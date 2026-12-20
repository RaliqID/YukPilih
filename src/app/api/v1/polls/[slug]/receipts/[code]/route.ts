import { verifyReceiptCode } from "@/lib/poll-service";
import { apiOk, handleRouteError } from "@/lib/api-helpers";

export const dynamic = "force-dynamic";

export async function GET(
  _req: Request,
  context: { params: Promise<{ slug: string; code: string }> },
) {
  try {
    const { slug, code } = await context.params;
    const receipt = verifyReceiptCode(slug, decodeURIComponent(code));
    return apiOk(receipt);
  } catch (err) {
    return handleRouteError(err);
  }
}
