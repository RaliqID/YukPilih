import { getDb } from "@/lib/db";
import { apiOk, handleRouteError } from "@/lib/api-helpers";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const db = getDb();
    const row = db.prepare("SELECT 1 AS ok").get() as { ok: number };
    const counts = db
      .prepare(
        "SELECT (SELECT COUNT(*) FROM polls) AS polls, (SELECT COUNT(*) FROM votes) AS votes",
      )
      .get() as { polls: number; votes: number };

    return apiOk({
      status: row.ok === 1 ? "healthy" : "degraded",
      timestamp: new Date().toISOString(),
      stats: counts,
    });
  } catch (err) {
    return handleRouteError(err);
  }
}
