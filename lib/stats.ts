import type { SheetRow } from "./sheets";

export interface WeekStats {
  /** Monday of the week, YYYY-MM-DD */
  week: string;
  sent: number;
  googleOpened: number;
  /** null until there are two readings to compare */
  newReviews: number | null;
}

export function weekStart(date: string): string {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7));
  return d.toISOString().slice(0, 10);
}

/**
 * Daily rows -> weeks, newest first. Each day's review total is read at the start of the day, so a
 * week's new reviews are the next week's first reading minus this week's first reading (for the
 * running week: latest reading minus first reading).
 */
export function weeklyStats(rows: SheetRow[], limit = 6): WeekStats[] {
  const weeks = new Map<string, { sent: number; googleOpened: number; totals: number[] }>();
  const days = rows
    .filter((r) => /^\d{4}-\d{2}-\d{2}$/.test(r.Date ?? ""))
    .sort((a, b) => a.Date.localeCompare(b.Date));
  for (const r of days) {
    const key = weekStart(r.Date);
    const w = weeks.get(key) ?? { sent: 0, googleOpened: 0, totals: [] };
    w.sent += Number(r.Messages_Sent) || 0;
    w.googleOpened += Number(r.Google_Opened) || 0;
    if (r.Review_Total) w.totals.push(Number(r.Review_Total));
    weeks.set(key, w);
  }
  const list = [...weeks.entries()];
  return list
    .map(([week, w], i) => {
      const first = w.totals[0];
      const next = list[i + 1]?.[1].totals[0];
      const end = next ?? (w.totals.length > 1 ? w.totals[w.totals.length - 1] : undefined);
      return {
        week,
        sent: w.sent,
        googleOpened: w.googleOpened,
        newReviews: first === undefined || end === undefined ? null : end - first,
      };
    })
    .reverse()
    .slice(0, limit);
}
