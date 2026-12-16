import { after, NextResponse } from "next/server";
import { appUrlFor, googleReviewUrl, log, safeErr } from "@/lib/env";
import { cleanProjectId } from "@/lib/ids";
import { findClient, noteSheets } from "@/lib/ops";
import { rateLimit } from "@/lib/ratelimit";
import { upsertClientRow } from "@/lib/sheets";
import { mutate } from "@/lib/store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 30;

const ID_RE = /^[A-Za-z0-9_-]{1,40}$/;
// Link-preview and scanner requests are not a person tapping the button.
const BOT_RE = /bot|crawl|spider|preview|facebookexternalhit|whatsapp\/|slurp|headless|curl|wget/i;

function target(req: Request, id: string): string {
  // Same Google page for every client, whatever their status. Without a Place ID, fall back to the
  // page that shows the "Place ID not configured" warning.
  return googleReviewUrl() ?? `${appUrlFor(req)}/?projectId=${encodeURIComponent(id)}`;
}

function redirect(to: string) {
  return NextResponse.redirect(to, { status: 302, headers: { "Cache-Control": "no-store" } });
}

/**
 * Button 1 in the WhatsApp message ("Write a Google review"). Records that the link was opened,
 * then sends the client to Google's review page. It never gates, delays or changes where anyone goes.
 * "Review Link Opened" does not mean a review was posted: Google does not tell us that.
 */
export async function GET(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const id = cleanProjectId((await ctx.params).id);
  // No usable project ID (for example a template saved without its variable): we cannot record the
  // tap, but the Google page is the same for everyone, so still send the person there.
  if (!ID_RE.test(id)) return redirect(googleReviewUrl() ?? appUrlFor(req));
  const to = target(req, id);

  const ua = req.headers.get("user-agent") ?? "";
  if (!BOT_RE.test(ua) && rateLimit(req, "review-redirect", 60).ok) {
    after(async () => {
      try {
        const client = await mutate((s) => {
          const c = findClient(s, id);
          if (!c) return null; // unknown id: still redirect, nothing to record
          if (c.status === "Pending" || c.status === "Paid" || c.status === "WhatsApp Link Sent") {
            c.status = "Review Link Opened";
            c.updatedAt = new Date().toISOString();
          }
          return { ...c };
        });
        if (client) {
          const sh = await upsertClientRow(client);
          await mutate((s) => noteSheets(s, sh));
        }
      } catch (e) {
        log.warn("review-redirect", `Could not record click: ${safeErr(e)}`);
      }
    });
  }
  return redirect(to);
}

/** Scanners often send HEAD first: redirect, record nothing. */
export async function HEAD(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const id = cleanProjectId((await ctx.params).id);
  return redirect(ID_RE.test(id) ? target(req, id) : googleReviewUrl() ?? appUrlFor(req));
}
