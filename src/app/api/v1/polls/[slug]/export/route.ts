import type { NextRequest } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { exportPollReport } from "@/lib/poll-service";
import { apiError, handleRouteError } from "@/lib/api-helpers";

export const dynamic = "force-dynamic";

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ slug: string }> },
) {
  try {
    const user = await getSessionUser();
    if (!user) {
      return apiError(401, "unauthorized", "Silakan masuk untuk mengekspor laporan polling.");
    }
    const { slug } = await context.params;
    const formatParam = req.nextUrl.searchParams.get("format") === "json" ? "json" : "csv";
    const file = exportPollReport(slug, user, formatParam);

    return new Response(file.body, {
      status: 200,
      headers: {
        "Content-Type": file.contentType,
        "Content-Disposition": `attachment; filename="${file.filename}"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (err) {
    return handleRouteError(err);
  }
}
