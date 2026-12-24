"use client";

import { useEffect, useState } from "react";
import type { WeekStats } from "@/lib/stats";

interface StatsResponse {
  ok: boolean;
  error?: string;
  reviewsEnabled: boolean;
  totalReviews?: number | null;
  weeks?: WeekStats[];
}

const weekLabel = (week: string) =>
  new Date(`${week}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });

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
  const weeks = data.weeks ?? [];

  return (
    <section className="panel" aria-label="Weekly numbers">
      <div className="mb-2 flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-sm font-semibold text-slate-900">Weekly numbers</h2>
        {data.reviewsEnabled && data.totalReviews != null && (
          <span className="text-xs text-slate-600">
            Total Google reviews: <strong className="text-slate-900">{data.totalReviews}</strong>
          </span>
        )}
      </div>
      {!data.ok ? (
        <p className="text-xs text-slate-500">{data.error}</p>
      ) : (
        <div className="scroll-thin overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="text-[11px] uppercase tracking-wide text-slate-500">
                <th className="pb-1.5 pr-3 font-semibold">Week from</th>
                <th className="pb-1.5 pr-3 font-semibold">Messages sent</th>
                <th className="pb-1.5 pr-3 font-semibold">Google link opened</th>
                {data.reviewsEnabled && <th className="pb-1.5 font-semibold">New reviews</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {weeks.map((w) => (
                <tr key={w.week}>
                  <td className="py-1.5 pr-3 text-slate-700">{weekLabel(w.week)}</td>
                  <td className="py-1.5 pr-3 font-medium text-slate-900">{w.sent}</td>
                  <td className="py-1.5 pr-3 font-medium text-slate-900">{w.googleOpened}</td>
                  {data.reviewsEnabled && (
                    <td className="py-1.5 font-medium text-slate-900">{w.newReviews ?? <span className="text-slate-400">&mdash;</span>}</td>
                  )}
                </tr>
              ))}
              {weeks.length === 0 && (
                <tr>
                  <td colSpan={data.reviewsEnabled ? 4 : 3} className="py-3 text-center text-slate-500">
                    No messages counted yet
                  </td>
                </tr>
              )}
            </tbody>
          </table>
          {data.reviewsEnabled && (
            <p className="mt-2 text-[11px] text-slate-500">
              New reviews is the change in the Google profile total, so it can include reviews that did not come from these messages.
            </p>
          )}
        </div>
      )}
    </section>
  );
}
