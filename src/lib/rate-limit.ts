interface Bucket {
  timestamps: number[];
}

const globalRateState = globalThis as typeof globalThis & {
  __yukpilihRateLimits?: Map<string, Bucket>;
};

function getStore(): Map<string, Bucket> {
  if (!globalRateState.__yukpilihRateLimits) {
    globalRateState.__yukpilihRateLimits = new Map();
  }
  return globalRateState.__yukpilihRateLimits;
}

export interface RateLimitResult {
  allowed: boolean;
  limit: number;
  remaining: number;
  retryAfterSeconds: number;
}

export function checkRateLimit(
  key: string,
  limit: number,
  windowMs: number,
): RateLimitResult {
  const store = getStore();
  const now = Date.now();
  const cutoff = now - windowMs;

  const bucket = store.get(key) ?? { timestamps: [] };
  bucket.timestamps = bucket.timestamps.filter((ts) => ts > cutoff);

  if (bucket.timestamps.length >= limit) {
    const oldest = bucket.timestamps[0] ?? now;
    const retryAfterSeconds = Math.max(1, Math.ceil((oldest + windowMs - now) / 1000));
    store.set(key, bucket);
    return {
      allowed: false,
      limit,
      remaining: 0,
      retryAfterSeconds,
    };
  }

  bucket.timestamps.push(now);
  store.set(key, bucket);

  if (store.size > 5000) {
    for (const [k, b] of store.entries()) {
      if (b.timestamps.every((ts) => ts <= cutoff)) {
        store.delete(k);
      }
    }
  }

  return {
    allowed: true,
    limit,
    remaining: Math.max(0, limit - bucket.timestamps.length),
    retryAfterSeconds: 0,
  };
}
