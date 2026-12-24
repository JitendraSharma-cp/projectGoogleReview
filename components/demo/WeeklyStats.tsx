"use client";

import { useEffect, useState } from "react";
import { weekStart, type WeekStats } from "@/lib/stats";

interface StatsResponse {
  ok: boolean;
  error?: string;
  reviewsEnabled: boolean;
  totalReviews?: number | null;
  weeks?: WeekStats[];
}

const weekLabel = (week: string) =>
  new Date(`${week}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });

function StatBox({ label, value, note }: { label: string; value: number | null; note: string }) {
  return (
    <div className="rounded-xl bg-slate-50 p-3 ring-1 ring-slate-200">
      <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">{label}</p>
      <p className="mt-1 text-2xl font-bold text-slate-900">{value ?? <span className="text-slate-400">&mdash;</span>}</p>
      <p className="text-[11px] text-slate-500">{note}</p>
    </div>
  );
}

export default function WeeklyStats() {
  const [data, setData] = useState<StatsResponse | null>(null);

  useEffect(() => {
    const load = async () => {
      try {
        const res = await fetch("/api/stats", { cache: "no-store" });
        if (res.ok) setData((await res.json()) as StatsResponse);
      } catch {
        /* keep the last numbers */
      }
    };
    void load();
    const t = setInterval(() => void load(), 60_000);
    return () => clearInterval(t);
  }, []);

  if (!data) return null;
  const thisKey = weekStart(new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" }));
  const lastKey = weekStart(new Date(Date.parse(`${thisKey}T00:00:00Z`) - 86_400_000).toISOString().slice(0, 10));
  const thisWeek = data.weeks?.find((w) => w.week === thisKey);
  const lastWeek = data.weeks?.find((w) => w.week === lastKey);

  return (
    <section className="panel" aria-label="Weekly numbers">
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-sm font-semibold text-slate-900">Weekly numbers</h2>
        <span className="text-xs text-slate-500">Week from {weekLabel(thisKey)}</span>
      </div>
      {!data.ok ? (
        <p className="text-xs text-slate-500">{data.error}</p>
      ) : (
        <>
          <div className={`grid gap-3 sm:grid-cols-2 ${data.reviewsEnabled ? "lg:grid-cols-4" : ""}`}>
            <StatBox label="Messages sent" value={thisWeek?.sent ?? 0} note={`Last week: ${lastWeek?.sent ?? 0}`} />
            <StatBox label="Google link opened" value={thisWeek?.googleOpened ?? 0} note={`Last week: ${lastWeek?.googleOpened ?? 0}`} />
            {data.reviewsEnabled && (
              <>
                <StatBox label="New reviews" value={thisWeek?.newReviews ?? null} note={`Last week: ${lastWeek?.newReviews ?? "\u2014"}`} />
                <StatBox label="Total Google reviews" value={data.totalReviews ?? null} note="On the Google profile" />
              </>
            )}
          </div>
          {data.reviewsEnabled && (
            <p className="mt-2 text-[11px] text-slate-500">
              New reviews is the change in the Google profile total, so it can include reviews that did not come from these messages.
            </p>
          )}
        </>
      )}
    </section>
  );
}
