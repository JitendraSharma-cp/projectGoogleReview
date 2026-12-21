import { json, limited } from "@/lib/api";
import { handlePmsEvent, pmsSecretOk } from "@/lib/pms";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 30;

/** Health check, so the PMS (or anyone) can confirm the URL is live. Reveals nothing. */
export async function GET() {
  return json({ ok: true, service: "pms-webhook" });
}

/**
 * Called by pms.creatpix.com when an invoice is paid / a project is delivered.
 * Auth: header `x-webhook-secret: <WEBHOOK_SECRET>` (or `Authorization: Bearer <secret>`, or `?secret=`).
 * Always answers 200 for events it understood (including duplicates and ignored events) so the PMS
 * does not retry them; 401 for a bad secret; 422 for a payload we cannot use; 5xx only on our own errors.
 */
export async function POST(req: Request) {
  const rl = limited(req, "pms-webhook", 120);
  if (rl) return rl;
  if (!pmsSecretOk(req)) return json({ ok: false, error: "Unauthorized" }, 401);

  let raw: unknown;
  try {
    const text = await req.text();
    if (text.length > 20_000) return json({ ok: false, error: "Payload too large" }, 413);
    raw = text ? JSON.parse(text) : {};
  } catch {
    return json({ ok: false, error: "Invalid JSON" }, 400);
  }

  const r = await handlePmsEvent(raw, req, "pms");
  return json(r.body, r.status);
}
