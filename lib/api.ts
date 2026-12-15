import { NextResponse } from "next/server";
import type { ZodTypeAny, z } from "zod";
import { rateLimit } from "./ratelimit";

export function json(data: unknown, status = 200) {
  return NextResponse.json(data, { status, headers: { "Cache-Control": "no-store" } });
}

/** Returns a 429 response if over the limit, else null. */
export function limited(req: Request, bucket: string, limit: number) {
  const r = rateLimit(req, bucket, limit);
  if (r.ok) return null;
  return NextResponse.json(
    { ok: false, error: "Too many requests. Please slow down." },
    { status: 429, headers: { "Retry-After": String(r.retryAfter), "Cache-Control": "no-store" } },
  );
}

/** Parse + validate a JSON body with zod. */
export async function parseBody<S extends ZodTypeAny>(
  req: Request,
  schema: S,
): Promise<{ ok: true; data: z.infer<S> } | { ok: false; res: NextResponse }> {
  let raw: unknown = {};
  try {
    const text = await req.text();
    if (text.length > 20_000) {
      return { ok: false, res: json({ ok: false, error: "Payload too large" }, 413) };
    }
    raw = text ? JSON.parse(text) : {};
  } catch {
    return { ok: false, res: json({ ok: false, error: "Invalid JSON" }, 400) };
  }
  const parsed = schema.safeParse(raw);
  if (!parsed.success) {
    const msg = parsed.error.issues[0]?.message ?? "Invalid input";
    return { ok: false, res: json({ ok: false, error: msg }, 400) };
  }
  return { ok: true, data: parsed.data };
}
