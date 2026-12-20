import type { NextRequest } from "next/server";
import { getDb } from "@/lib/db";
import { generateId, hashPassword } from "@/lib/crypto";
import {
  createSessionCookieValue,
  extractClientFingerprint,
  getSessionCookieOptions,
} from "@/lib/auth";
import { checkRateLimit } from "@/lib/rate-limit";
import { registerSchema } from "@/lib/validation";
import { apiError, apiOk, handleRouteError } from "@/lib/api-helpers";

export async function POST(req: NextRequest) {
  try {
    const { ip } = extractClientFingerprint(req);
    const rl = checkRateLimit(`auth:register:${ip}`, 15, 60_000);
    if (!rl.allowed) {
      return apiError(
        429,
        "rate_limit_exceeded",
        `Terlalu banyak permintaan registrasi. Coba lagi dalam ${rl.retryAfterSeconds} detik.`,
        undefined,
        { "Retry-After": String(rl.retryAfterSeconds) },
      );
    }

    const body = await req.json();
    const parsed = registerSchema.parse(body);
    const emailNormalized = parsed.email.toLowerCase();

    const db = getDb();
    const existing = db
      .prepare("SELECT id FROM users WHERE LOWER(email) = ?")
      .get(emailNormalized) as { id: string } | undefined;

    if (existing) {
      return apiError(409, "email_taken", "Email sudah terdaftar. Silakan masuk dengan akun tersebut.");
    }

    const userId = generateId();
    const createdAt = new Date().toISOString();
    const passwordHash = hashPassword(parsed.password);
    const segmentLabel = parsed.segmentLabel?.trim() || null;

    db.prepare(
      `INSERT INTO users (id, name, email, password_hash, role, segment_label, created_at)
       VALUES (?, ?, ?, ?, 'USER', ?, ?)`,
    ).run(userId, parsed.name, emailNormalized, passwordHash, segmentLabel, createdAt);

    const res = apiOk(
      {
        user: {
          id: userId,
          name: parsed.name,
          email: emailNormalized,
          role: "USER" as const,
          segmentLabel,
          createdAt,
        },
      },
      201,
    );

    const opts = getSessionCookieOptions();
    res.cookies.set(opts.name, createSessionCookieValue(userId, "USER"), opts);
    return res;
  } catch (err) {
    return handleRouteError(err);
  }
}
