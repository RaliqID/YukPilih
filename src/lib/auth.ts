import { cookies } from "next/headers";
import type { NextRequest } from "next/server";
import { getDb } from "./db";
import { generateId, signToken, verifySignedToken } from "./crypto";
import type { PublicUser, UserRole } from "./types";

export const SESSION_COOKIE = "yp_session";
export const VOTER_COOKIE = "yp_vid";
const SESSION_TTL_MS = 1000 * 60 * 60 * 24 * 7;

interface SessionPayload extends Record<string, unknown> {
  uid: string;
  role: UserRole;
  exp: number;
}

interface VoterCookiePayload extends Record<string, unknown> {
  vid: string;
}

export function createSessionCookieValue(userId: string, role: UserRole): string {
  return signToken({
    uid: userId,
    role,
    exp: Date.now() + SESSION_TTL_MS,
  });
}

export function createVoterCookieValue(vid = generateId()): { vid: string; signed: string } {
  return {
    vid,
    signed: signToken({ vid }),
  };
}

export function getSessionCookieOptions() {
  return {
    name: SESSION_COOKIE,
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production" && process.env.YUKPILIH_HTTPS === "true",
    path: "/",
    maxAge: Math.floor(SESSION_TTL_MS / 1000),
  };
}

export function getVoterCookieOptions() {
  return {
    name: VOTER_COOKIE,
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production" && process.env.YUKPILIH_HTTPS === "true",
    path: "/",
    maxAge: 60 * 60 * 24 * 365,
  };
}

interface UserRow {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  segment_label: string | null;
  created_at: string;
}

export async function getSessionUser(): Promise<PublicUser | null> {
  const cookieStore = await cookies();
  const raw = cookieStore.get(SESSION_COOKIE)?.value;
  if (!raw) return null;

  const payload = verifySignedToken<SessionPayload>(raw);
  if (!payload || typeof payload.uid !== "string") return null;

  const db = getDb();
  const row = db
    .prepare(
      "SELECT id, name, email, role, segment_label, created_at FROM users WHERE id = ?",
    )
    .get(payload.uid) as UserRow | undefined;

  if (!row) return null;
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    role: row.role,
    segmentLabel: row.segment_label,
    createdAt: row.created_at,
  };
}

export async function getExistingVoterId(): Promise<string | null> {
  const cookieStore = await cookies();
  const raw = cookieStore.get(VOTER_COOKIE)?.value;
  if (!raw) return null;

  const payload = verifySignedToken<VoterCookiePayload>(raw);
  if (!payload || typeof payload.vid !== "string") return null;
  return payload.vid;
}

export function extractClientFingerprint(req: NextRequest): {
  ip: string;
  userAgent: string;
} {
  const forwarded = req.headers.get("x-forwarded-for");
  const ip = forwarded ? forwarded.split(",")[0].trim() : req.headers.get("x-real-ip") ?? "127.0.0.1";
  const userAgent = req.headers.get("user-agent") ?? "unknown";
  return { ip, userAgent };
}
