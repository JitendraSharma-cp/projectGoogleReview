/** Per-IP, per-bucket in-memory rate limiter (per serverless instance; best effort). */

const hits = new Map<string, number[]>();
let lastSweep = 0;

export function clientIp(req: Request): string {
  const xff = req.headers.get("x-forwarded-for");
  if (xff) return xff.split(",")[0].trim().slice(0, 64) || "unknown";
  return (req.headers.get("x-real-ip") || "unknown").slice(0, 64);
}

export function rateLimit(
  req: Request,
  bucket: string,
  limit: number,
  windowMs = 60_000,
): { ok: boolean; retryAfter: number } {
  const now = Date.now();
  if (now - lastSweep > 5 * 60_000) {
    lastSweep = now;
    for (const [k, arr] of hits) {
      if (!arr.length || now - arr[arr.length - 1] > 10 * 60_000) hits.delete(k);
    }
  }
  const key = `${bucket}:${clientIp(req)}`;
  const arr = (hits.get(key) ?? []).filter((t) => now - t < windowMs);
  if (arr.length >= limit) {
    hits.set(key, arr);
    return { ok: false, retryAfter: Math.max(1, Math.ceil((windowMs - (now - arr[0])) / 1000)) };
  }
  arr.push(now);
  hits.set(key, arr);
  return { ok: true, retryAfter: 0 };
}
