import { json, limited } from "@/lib/api";
import { env } from "@/lib/env";
import { fetchReviewTotal } from "@/lib/places";
import { listStatRows, setReviewTotal, statDate } from "@/lib/sheets";
import { weeklyStats } from "@/lib/stats";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 45;

/**
 * Weekly numbers for the control center. Also takes today's review-total reading if it is missing,
 * which is why the daily Vercel cron (vercel.json) calls this route.
 */
export async function GET(req: Request) {
  const rl = limited(req, "stats", 20);
  if (rl) return rl;

  const reviewsEnabled = Boolean(env.placesKey && env.googlePlaceId);
  if (!env.sheetsUrl) return json({ ok: false, reviewsEnabled, error: "Connect Google Sheets to see weekly numbers." });

  const res = await listStatRows();
  if (!res.ok) {
    const error = res.error?.includes("Unknown action")
      ? "Deploy a new version of Code.gs in Apps Script to see weekly numbers."
      : "Could not read the sheet.";
    return json({ ok: false, reviewsEnabled, error });
  }

  const rows = res.rows ?? [];
  let totalReviews: number | null = null;
  if (reviewsEnabled) {
    const today = statDate();
    let row = rows.find((r) => r.Date === today);
    if (!row?.Review_Total) {
      const total = await fetchReviewTotal();
      if (total !== null && (await setReviewTotal(today, total)).ok) {
        if (!row) rows.push((row = { Date: today }));
        row.Review_Total = String(total);
      }
    }
    const latest = rows.filter((r) => r.Review_Total).sort((a, b) => a.Date.localeCompare(b.Date)).pop();
    totalReviews = latest ? Number(latest.Review_Total) : null;
  }

  return json({ ok: true, reviewsEnabled, totalReviews, weeks: weeklyStats(rows) });
}
