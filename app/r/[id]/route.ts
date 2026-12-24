import { after, NextResponse } from "next/server";
import { googleReviewUrl } from "@/lib/env";
import { isBot, recordOpen } from "@/lib/opens";
import { rateLimit } from "@/lib/ratelimit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 30;

const ID_RE = /^[A-Za-z0-9_-]{1,40}$/;

/** Same Google page for every client, whatever their status. */
function redirect() {
  const to = googleReviewUrl();
  if (!to) {
    return new NextResponse("The Google review link is not configured yet (NEXT_PUBLIC_GOOGLE_PLACE_ID).", {
      status: 503,
      headers: { "Cache-Control": "no-store", "Content-Type": "text/plain; charset=utf-8" },
    });
  }
  return NextResponse.redirect(to, { status: 302, headers: { "Cache-Control": "no-store" } });
}

/**
 * Button 1 in the WhatsApp message ("Write a Google review"). Records that the link was opened,
 * then sends the client to Google's review page. It never gates, delays or changes where anyone goes.
 * "Review Link Opened" does not mean a review was posted: Google does not tell us that.
 */
export async function GET(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  // No usable project ID (for example a template saved without its variable): we cannot record the
  // tap, but the Google page is the same for everyone, so still send the person there.
  if (!ID_RE.test(id)) return redirect();

  const ua = req.headers.get("user-agent") ?? "";
  if (!isBot(ua) && rateLimit(req, "review-redirect", 60).ok) {
    after(() => recordOpen(id, "google"));
  }
  return redirect();
}

/** Scanners often send HEAD first: redirect, record nothing. */
export async function HEAD() {
  return redirect();
}
