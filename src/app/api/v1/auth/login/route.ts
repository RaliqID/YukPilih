import type { NextRequest } from "next/server";
import { getDb } from "@/lib/db";
import { verifyPassword } from "@/lib/crypto";
import {
  createSessionCookieValue,
  extractClientFingerprint,
  getSessionCookieOptions,
} from "@/lib/auth";
import { checkRateLimit } from "@/lib/rate-limit";
import { loginSchema } from "@/lib/validation";
import { apiError, apiOk, handleRouteError } from "@/lib/api-helpers";
import type { UserRole } from "@/lib/types";

interface UserLoginRow {
  id: string;
  name: string;
  email: string;
  password_hash: string;
  role: UserRole;
  segment_label: string | null;
  created_at: string;
}

export async function POST(req: NextRequest) {
  try {
    const { ip } = extractClientFingerprint(req);
    const rl = checkRateLimit(`auth:login:${ip}`, 20, 60_000);
    if (!rl.allowed) {
      return apiError(
        429,
        "rate_limit_exceeded",
        `Terlalu banyak percobaan masuk. Coba lagi dalam ${rl.retryAfterSeconds} detik.`,
        undefined,
        { "Retry-After": String(rl.retryAfterSeconds) },
      );
    }

    const body = await req.json();
    const parsed = loginSchema.parse(body);
    const emailNormalized = parsed.email.toLowerCase();

    const db = getDb();
    const row = db
      .prepare(
        "SELECT id, name, email, password_hash, role, segment_label, created_at FROM users WHERE LOWER(email) = ?",
      )
      .get(emailNormalized) as UserLoginRow | undefined;

    if (!row || !verifyPassword(parsed.password, row.password_hash)) {
      return apiError(401, "invalid_credentials", "Email atau kata sandi tidak cocok.");
    }

    const res = apiOk({
      user: {
        id: row.id,
        name: row.name,
        email: row.email,
        role: row.role,
        segmentLabel: row.segment_label,
        createdAt: row.created_at,
      },
    });

    const opts = getSessionCookieOptions();
    res.cookies.set(opts.name, createSessionCookieValue(row.id, row.role), opts);
    return res;
  } catch (err) {
    return handleRouteError(err);
  }
}
