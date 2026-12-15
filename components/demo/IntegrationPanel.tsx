"use client";

import { useState } from "react";
import type { IntegrationStatusItem } from "@/lib/types";

export default function IntegrationPanel({
  items,
  demoMode,
}: {
  items: IntegrationStatusItem[];
  demoMode: boolean;
}) {
  const [openId, setOpenId] = useState<string | null>(null);
  const open = items.find((i) => i.id === openId);
  return (
    <section aria-label="Integration Status" className="space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <span className="mr-1 text-xs font-semibold uppercase tracking-wider text-slate-500">Integrations</span>
        {items.map((i) => (
          <button
            key={i.id}
            type="button"
            onClick={() => setOpenId(openId === i.id ? null : i.id)}
            aria-expanded={openId === i.id}
            className={`inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-xs font-semibold ring-1 transition ${
              i.status === "green"
                ? "bg-emerald-50 text-emerald-900 ring-emerald-200 hover:bg-emerald-100"
                : "bg-amber-50 text-amber-900 ring-amber-200 hover:bg-amber-100"
            } ${openId === i.id ? "ring-2" : ""}`}
          >
            <span
              className={`h-2 w-2 rounded-full ${i.status === "green" ? "bg-emerald-500" : "bg-amber-500"}`}
              aria-label={i.status === "green" ? "OK" : "Needs attention"}
            />
            {i.label}
          </button>
        ))}
        {demoMode && (
          <span className="rounded-full bg-slate-900 px-2.5 py-1 text-[11px] font-semibold text-white">Demo mode</span>
        )}
      </div>
      {open && (
        <div
          className={`animate-rise rounded-2xl p-3 text-sm ring-1 ${
            open.status === "green" ? "bg-emerald-50/60 ring-emerald-200" : "bg-amber-50/70 ring-amber-200"
          }`}
        >
          <p className="font-semibold text-slate-900">
            {open.label}: <span className="font-medium">{open.message}</span>
          </p>
          {open.detail && <p className="mt-1 text-xs leading-relaxed text-slate-700">{open.detail}</p>}
        </div>
      )}
    </section>
  );
}
