import { CheckCircle2, AlertTriangle } from "lucide-react";
import type { IntegrationStatusItem } from "@/lib/types";

export default function IntegrationPanel({
  items,
  demoMode,
}: {
  items: IntegrationStatusItem[];
  demoMode: boolean;
}) {
  return (
    <section aria-label="Integration Status" className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
      <div className="mb-3 flex items-center justify-between gap-2">
        <h2 className="text-sm font-bold uppercase tracking-wide text-slate-700">Integration Status</h2>
        {demoMode && (
          <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-semibold text-amber-900">Demo Mode</span>
        )}
      </div>
      <ul className="grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
        {items.map((i) => (
          <li
            key={i.id}
            className={`rounded-xl border p-3 text-sm ${
              i.status === "green" ? "border-emerald-300 bg-emerald-50" : "border-amber-300 bg-amber-50"
            }`}
          >
            <div className="flex items-center gap-2 font-semibold text-slate-900">
              {i.status === "green" ? (
                <CheckCircle2 size={16} className="text-emerald-600" aria-label="OK" />
              ) : (
                <AlertTriangle size={16} className="text-amber-600" aria-label="Needs attention" />
              )}
              {i.label}
            </div>
            <p className="mt-1 text-slate-800">{i.message}</p>
            {i.detail && <p className="mt-1 text-xs text-slate-600">{i.detail}</p>}
          </li>
        ))}
      </ul>
    </section>
  );
}
