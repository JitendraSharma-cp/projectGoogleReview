import { BellRing, BellOff, Bot, Mail, Cpu } from "lucide-react";
import type { PublicClient, PublicEscalation } from "@/lib/types";
import { StatusBadge, UrgencyBadge } from "./badges";

export function ClientsTable({ clients }: { clients: PublicClient[] }) {
  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm" aria-label="1_Client_Deliveries">
      <h2 className="text-sm font-bold uppercase tracking-wide text-slate-700">Client Deliveries</h2>
      <p className="mb-3 font-mono text-xs text-slate-500">1_Client_Deliveries</p>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[560px] text-left text-xs">
          <thead className="text-slate-600">
            <tr className="border-b border-slate-200">
              <th className="py-2 pr-2 font-semibold">Project_ID</th>
              <th className="py-2 pr-2 font-semibold">Client</th>
              <th className="py-2 pr-2 font-semibold">WhatsApp</th>
              <th className="py-2 pr-2 font-semibold">Service</th>
              <th className="py-2 pr-2 font-semibold">Status</th>
              <th className="py-2 font-semibold">Updated</th>
            </tr>
          </thead>
          <tbody>
            {clients.map((c) => (
              <tr key={c.projectId} className="border-b border-slate-100 align-top">
                <td className="py-2 pr-2 font-mono">{c.projectId}</td>
                <td className="py-2 pr-2 font-medium text-slate-900">{c.name}</td>
                <td className="py-2 pr-2 font-mono text-slate-600">{c.phoneMasked}</td>
                <td className="py-2 pr-2">{c.service}</td>
                <td className="py-2 pr-2">
                  <StatusBadge status={c.status} />
                  {c.reviewSimulated && <div className="mt-1 text-[10px] text-slate-500">review simulated (demo only)</div>}
                  {c.status === "WhatsApp Link Sent" && c.waSent === false && (
                    <div className="mt-1 text-[10px] text-slate-500">not delivered (preview only)</div>
                  )}
                </td>
                <td className="py-2 text-slate-600">{new Date(c.updatedAt).toLocaleTimeString()}</td>
              </tr>
            ))}
            {clients.length === 0 && (
              <tr>
                <td colSpan={6} className="py-4 text-center text-slate-500">No rows</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      <p className="mt-2 text-[11px] text-slate-500">
        &quot;Review Link Opened&quot; means the client opened the Google link. It does not mean a review was posted.
      </p>
    </section>
  );
}

export function Escalations({ items }: { items: PublicEscalation[] }) {
  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm" aria-label="2_Private_Escalations">
      <h2 className="text-sm font-bold uppercase tracking-wide text-slate-700">Private Escalations</h2>
      <p className="mb-3 font-mono text-xs text-slate-500">2_Private_Escalations · {items.length} row{items.length === 1 ? "" : "s"}</p>
      {items.length === 0 && (
        <p className="rounded-lg border border-dashed border-slate-300 p-4 text-center text-sm text-slate-500">
          No escalations yet. Use the phone view to send one.
        </p>
      )}
      <ul className="space-y-3">
        {items.map((e) => (
          <li key={e.id} className="rounded-xl border-2 border-red-300 bg-red-50 p-4" role="alert">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-sm font-bold text-red-900">
                  {e.clientName} <span className="font-mono text-xs font-normal text-red-700">{e.projectId}</span>
                </p>
                <p className="font-mono text-xs text-slate-700">{e.phoneMasked}</p>
              </div>
              <UrgencyBadge urgency={e.urgency} />
            </div>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {e.chips.map((c) => (
                <span key={c} className="rounded-full bg-white px-2 py-0.5 text-xs font-medium text-red-900 ring-1 ring-red-300">
                  {c}
                </span>
              ))}
            </div>
            {e.note && <p className="mt-2 rounded-lg bg-white p-2 text-sm italic text-slate-800">&ldquo;{e.note}&rdquo;</p>}
            <div className="mt-3 space-y-2 text-sm text-slate-900">
              <p className="flex items-start gap-2">
                <Bot size={14} className="mt-0.5 shrink-0" aria-hidden />
                <span>
                  <span className="font-semibold">AI summary: </span>
                  {e.summary}
                </span>
              </p>
              <p className="flex items-start gap-2">
                <Mail size={14} className="mt-0.5 shrink-0" aria-hidden />
                <span>
                  <span className="font-semibold">Suggested first reply (Account Manager): </span>
                  {e.suggestedReply}
                </span>
              </p>
            </div>
            <div className="mt-3 flex flex-wrap items-center gap-2 text-xs">
              {e.founderAlertSent ? (
                <span className="flex items-center gap-1 rounded-full bg-emerald-600 px-2 py-1 font-semibold text-white">
                  <BellRing size={12} aria-hidden /> Founder WhatsApp Alert Sent
                </span>
              ) : e.aiSource === "sheet" ? null : (
                <span
                  className="flex items-center gap-1 rounded-full bg-slate-200 px-2 py-1 font-semibold text-slate-800"
                  title={e.founderAlertError}
                >
                  <BellOff size={12} aria-hidden /> Alert not sent (demo mode)
                </span>
              )}
              <span className="flex items-center gap-1 rounded-full bg-white px-2 py-1 text-slate-700 ring-1 ring-slate-300">
                <Cpu size={12} aria-hidden /> {e.aiSource === "gemini" ? e.aiModel : e.aiSource === "sheet" ? "imported from sheet" : "rule-based fallback"}
              </span>
              <span className="text-slate-500">{new Date(e.timestamp).toLocaleTimeString()}</span>
            </div>
            {!e.founderAlertSent && e.founderAlertError && (
              <p className="mt-2 text-xs text-slate-700">{e.founderAlertError}</p>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
