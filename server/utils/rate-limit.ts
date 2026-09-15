import "server-only";

type Bucket = { count: number; resetAt: number };

const globalBuckets = globalThis as typeof globalThis & {
  __rateLimitBuckets?: Map<string, Bucket>;
};

const buckets = globalBuckets.__rateLimitBuckets ?? new Map<string, Bucket>();
globalBuckets.__rateLimitBuckets = buckets;

export class RateLimit {
  /**
   * Fixed-window limiter. Returns true when the call is allowed.
   * key examples: `admin-login:ip`, `bot-create:userId`
   */
  static allow(key: string, limit: number, windowMs: number) {
    const now = Date.now();
    const current = buckets.get(key);
    if (!current || current.resetAt <= now) {
      buckets.set(key, { count: 1, resetAt: now + windowMs });
      return true;
    }
    if (current.count >= limit) return false;
    current.count += 1;
    return true;
  }

  static clientKey(req: Request, prefix: string) {
    const forwarded = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
    const realIp = req.headers.get("x-real-ip")?.trim();
    const ip = forwarded || realIp || "unknown";
    return `${prefix}:${ip}`;
  }
}
