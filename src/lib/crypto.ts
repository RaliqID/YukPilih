import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const ALPHABET = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";

const globalCryptoState = globalThis as typeof globalThis & {
  __yukpilihSecret?: string;
};

export function getServerSecret(): string {
  if (globalCryptoState.__yukpilihSecret) {
    return globalCryptoState.__yukpilihSecret;
  }

  if (process.env.YUKPILIH_SECRET && process.env.YUKPILIH_SECRET.length >= 32) {
    globalCryptoState.__yukpilihSecret = process.env.YUKPILIH_SECRET;
    return globalCryptoState.__yukpilihSecret;
  }

  const dataDir = path.join(process.cwd(), "data");
  const secretPath = path.join(dataDir, ".secret");
  fs.mkdirSync(dataDir, { recursive: true });

  if (fs.existsSync(secretPath)) {
    const existing = fs.readFileSync(secretPath, "utf8").trim();
    if (existing.length >= 32) {
      globalCryptoState.__yukpilihSecret = existing;
      return existing;
    }
  }

  const generated = crypto.randomBytes(32).toString("hex");
  fs.writeFileSync(secretPath, generated, { encoding: "utf8", mode: 0o600 });
  globalCryptoState.__yukpilihSecret = generated;
  return generated;
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(":");
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  if (!salt || !keyHex) return false;

  const derived = crypto.scryptSync(password, salt, 64);
  const storedBuf = Buffer.from(keyHex, "hex");
  if (derived.length !== storedBuf.length) return false;
  return crypto.timingSafeEqual(derived, storedBuf);
}

export function sha256Hex(value: string): string {
  return crypto.createHash("sha256").update(value, "utf8").digest("hex");
}

export function hmacSha256Hex(value: string, secret = getServerSecret()): string {
  return crypto.createHmac("sha256", secret).update(value, "utf8").digest("hex");
}

export function signToken(payload: Record<string, unknown>): string {
  const encoded = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  const sig = crypto
    .createHmac("sha256", getServerSecret())
    .update(encoded)
    .digest("base64url");
  return `${encoded}.${sig}`;
}

export function verifySignedToken<T extends Record<string, unknown>>(token: string): T | null {
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  if (!encoded || !sig) return null;

  const expectedSig = crypto
    .createHmac("sha256", getServerSecret())
    .update(encoded)
    .digest("base64url");

  const sigBuf = Buffer.from(sig, "utf8");
  const expectedBuf = Buffer.from(expectedSig, "utf8");
  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    return null;
  }

  try {
    const parsed = JSON.parse(Buffer.from(encoded, "base64url").toString("utf8")) as T;
    if (typeof parsed.exp === "number" && Date.now() > parsed.exp) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function computeVoterHash(pollId: string, rawIdentity: string): string {
  return hmacSha256Hex(`voter:${pollId}:${rawIdentity}`);
}

export function hashInviteCode(pollId: string, rawCode: string): string {
  const normalized = rawCode.trim().toUpperCase().replace(/\s+/g, "");
  return hmacSha256Hex(`invite:${pollId}:${normalized}`);
}

function randomAlphabetString(length: number): string {
  const bytes = crypto.randomBytes(length);
  let out = "";
  for (let i = 0; i < length; i += 1) {
    out += ALPHABET[bytes[i] % ALPHABET.length];
  }
  return out;
}

export function generateReceiptCode(): string {
  return `YP-${randomAlphabetString(4)}-${randomAlphabetString(4)}`;
}

export function generateInviteCode(): string {
  return `TKN-${randomAlphabetString(4)}-${randomAlphabetString(4)}`;
}

export function generateJoinPin(): string {
  const num = crypto.randomInt(100000, 999999);
  return String(num);
}

export function generateId(): string {
  return crypto.randomUUID();
}
