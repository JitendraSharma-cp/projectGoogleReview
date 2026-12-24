import { BellOff, BellRing, Bot, Cpu, MessageSquareReply } from "lucide-react";
import type { PublicClient, PublicEscalation } from "@/lib/types";
import { StatusBadge, UrgencyBadge } from "./badges";

function OpenedCell({ at }: { at?: string }) {
  if (!at) return <span className="text-slate-400">&mdash;</span>;
  const d = new Date(at);
  return (
    <span className="whitespace-nowrap font-medium text-slate-900" title={d.toLocaleString()}>
      {d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
    </span>
  );
}

export function ClientsTable({ clients }: { clients: PublicClient[] }) {
  return (
    <section className="panel flex h-full min-h-0 flex-col" aria-label="1_Client_Deliveries">
      <div className="mb-3 flex shrink-0 items-baseline justify-between">
        <h2 className="text-sm font-semibold text-slate-900">Deliveries</h2>
        <span className="font-mono text-[11px] text-slate-500">1_Client_Deliveries</span>
      </div>
      <div className="scroll-thin -mx-1 min-h-0 flex-1 overflow-auto px-1">
        <table className="w-full min-w-[820px] text-left text-xs">
          <thead className="sticky top-0 z-10 bg-white">
            <tr className="text-[11px] uppercase tracking-wide text-slate-500">
              <th className="pb-2 pr-3 font-semibold">ID</th>
              <th className="pb-2 pr-3 font-semibold">Client</th>
              <th className="pb-2 pr-3 font-semibold">WhatsApp</th>
              <th className="pb-2 pr-3 font-semibold">Service</th>
              <th className="pb-2 pr-3 font-semibold">Status</th>
              <th className="pb-2 pr-3 font-semibold">Google opened</th>
              <th className="pb-2 pr-3 font-semibold">Private opened</th>
              <th className="pb-2 pr-3 font-semibold">Opt-in</th>
              <th className="pb-2 font-semibold">Updated</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {clients.map((c) => (
              <tr key={c.projectId} className="align-top">
                <td className="py-2.5 pr-3 font-mono text-slate-500">{c.projectId}</td>
                <td className="py-2.5 pr-3 font-medium text-slate-900">{c.name}</td>
                <td className="py-2.5 pr-3 font-mono text-slate-600">{c.phoneMasked}</td>
                <td className="py-2.5 pr-3 text-slate-700">{c.service}</td>
                <td className="py-2.5 pr-3">
                  <StatusBadge status={c.status} />
                  {c.status === "WhatsApp Link Sent" && c.waSent === false && (
                    <div className="mt-1 text-[10px] text-slate-500">not delivered (preview only)</div>
                  )}
                </td>
                <td className="py-2.5 pr-3"><OpenedCell at={c.googleOpenedAt} /></td>
                <td className="py-2.5 pr-3"><OpenedCell at={c.privateOpenedAt} /></td>
                <td className="py-2.5 pr-3 text-slate-700">{c.optIn ? "Yes" : <span className="text-amber-800">No</span>}</td>
                <td className="py-2.5 text-slate-500">{new Date(c.updatedAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</td>
              </tr>
            ))}
            {clients.length === 0 && (
              <tr>
                <td colSpan={9} className="py-6 text-center text-slate-500">No rows</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      <p className="mt-3 shrink-0 text-[11px] text-slate-500">
        Opened columns show the first time each button was opened. Opening the Google link does not mean a review was posted.
      </p>
    </section>
  );
}

export function Escalations({ items }: { items: PublicEscalation[] }) {
  return (
    <section className="panel flex h-full min-h-0 flex-col" aria-label="2_Private_Escalations">
      <div className="mb-3 flex shrink-0 items-baseline justify-between">
        <h2 className="text-sm font-semibold text-slate-900">
          Private escalations
          {items.length > 0 && (
            <span className="ml-2 rounded-full bg-red-600 px-2 py-0.5 align-middle text-[11px] font-bold text-white">{items.length}</span>
          )}
        </h2>
        <span className="font-mono text-[11px] text-slate-500">2_Private_Escalations</span>
      </div>
      <div className="scroll-thin -mx-1 min-h-0 flex-1 overflow-y-auto px-1 py-1 pr-2">
      {items.length === 0 && (
        <p className="rounded-xl bg-slate-50 p-5 text-center text-sm text-slate-500">
          Nothing here yet. Escalations sent from the phone appear instantly.
        </p>
      )}
      <ul className="space-y-3">
        {items.map((e) => (
          <li key={e.id} role="alert" className="animate-rise overflow-hidden rounded-2xl bg-white ring-1 ring-red-200">
            <div className="flex items-center justify-between gap-2 bg-red-50 px-4 py-2.5">
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-red-950">
                  {e.clientName} <span className="font-mono text-xs font-normal text-red-700">{e.projectId}</span>
                </p>
                <p className="font-mono text-[11px] text-slate-600">{e.phoneMasked}</p>
              </div>
              <UrgencyBadge urgency={e.urgency} />
            </div>
            <div className="space-y-3 px-4 py-3 text-sm text-slate-800">
              <div className="flex flex-wrap gap-1.5">
                {e.chips.map((c) => (
                  <span key={c} className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-700">
                    {c}
                  </span>
                ))}
              </div>
              {e.note && <p className="border-l-2 border-slate-300 pl-3 italic text-slate-700">&ldquo;{e.note}&rdquo;</p>}
              <div className="rounded-xl bg-slate-50 p-3">
                <p className="mb-1 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                  <Bot size={13} aria-hidden /> AI summary
                </p>
                <p>{e.summary}</p>
              </div>
              <div className="rounded-xl bg-brand-50/60 p-3">
                <p className="mb-1 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-brand-700">
                  <MessageSquareReply size={13} aria-hidden /> Suggested first reply
                </p>
                <p>{e.suggestedReply}</p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2 border-t border-slate-100 px-4 py-2.5 text-xs">
              {e.founderAlertSent ? (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-600 px-2.5 py-1 font-semibold text-white">
                  <BellRing size={12} aria-hidden /> Founder WhatsApp Alert Sent
                </span>
              ) : e.aiSource === "sheet" ? null : (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-200 px-2.5 py-1 font-semibold text-slate-800" title={e.founderAlertError}>
                  <BellOff size={12} aria-hidden /> Alert not sent (demo mode)
                </span>
              )}
              <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-2.5 py-1 text-slate-700">
                <Cpu size={12} aria-hidden />
                {e.aiSource === "gemini" ? e.aiModel : e.aiSource === "sheet" ? "imported from sheet" : "rule-based fallback"}
              </span>
              <span className="ml-auto text-slate-500">{new Date(e.timestamp).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</span>
            </div>
            {!e.founderAlertSent && e.founderAlertError && e.aiSource !== "sheet" && (
              <p className="px-4 pb-3 text-xs text-slate-600">{e.founderAlertError}</p>
            )}
          </li>
        ))}
      </ul>
      </div>
    </section>
  );
}
