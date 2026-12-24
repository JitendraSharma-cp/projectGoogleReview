"use client";

import { Check, ChevronDown, ChevronUp, Copy, Send } from "lucide-react";
import { useState } from "react";
import type { PmsOutcome, PublicPmsEvent } from "@/lib/types";

const OUTCOME: Record<PmsOutcome, { label: string; cls: string }> = {
  processing: { label: "Processing", cls: "bg-slate-100 text-slate-700" },
  sent: { label: "WhatsApp sent", cls: "bg-emerald-50 text-emerald-800" },
  preview: { label: "Preview only", cls: "bg-amber-50 text-amber-900" },
  failed: { label: "Failed", cls: "bg-red-50 text-red-800" },
  duplicate: { label: "Duplicate", cls: "bg-slate-100 text-slate-700" },
  ignored: { label: "Ignored", cls: "bg-slate-100 text-slate-700" },
  invalid: { label: "Rejected", cls: "bg-red-50 text-red-800" },
};

export default function PmsPanel({
  appUrl,
  secretSet,
  events,
  onChanged,
}: {
  appUrl: string;
  secretSet: boolean;
  events: PublicPmsEvent[];
  onChanged: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("Ananya Desai");
  const [phone, setPhone] = useState("91");
  const [service, setService] = useState("Custom Shopify Store");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const url = `${appUrl}/api/pms-webhook`;

  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      /* clipboard blocked: the URL is selectable text */
    }
  }

  async function sendSample() {
    setBusy(true);
    setMsg(null);
    try {
      const res = await fetch("/api/pms-test", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, phone, service }),
      });
      const data = (await res.json()) as { ok?: boolean; error?: string; action?: string };
      if (!res.ok || data.ok === false) setMsg(data.error ?? "Could not send the sample event.");
      onChanged();
    } catch {
      setMsg("Could not reach the server.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section aria-label="PMS connection" className="panel space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="text-sm font-semibold text-slate-900">PMS connection</h2>
        <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-600">pms.creatpix.com</span>
        {!secretSet && (
          <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-900 ring-1 ring-amber-200">
            WEBHOOK_SECRET not set: the PMS will get 401
          </span>
        )}
        <button
          type="button"
          onClick={() => setOpen(!open)}
          className="ml-auto inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-slate-800"
          aria-expanded={open}
        >
          {open ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
          {open ? "Hide" : "Show"}
        </button>
      </div>

      {open && (
        <div className="grid gap-4 lg:grid-cols-2">
          <div className="space-y-3">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Webhook URL (POST, JSON)</p>
              <div className="mt-1 flex items-center gap-2">
                <code className="min-w-0 flex-1 truncate rounded-lg bg-slate-50 px-2.5 py-1.5 font-mono text-xs text-slate-800 ring-1 ring-slate-200">
                  {url}
                </code>
                <button type="button" onClick={copy} className="btn-quiet btn-sm !min-h-8 shrink-0" aria-label="Copy webhook URL">
                  {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                  {copied ? "Copied" : "Copy"}
                </button>
              </div>
              <p className="mt-1 text-[11px] text-slate-500">
                Header <span className="font-mono">x-webhook-secret</span> with the shared secret. Fields it looks for: event_id,
                client_name, whatsapp_number, project_name, event/status.
              </p>
            </div>

            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Send a sample PMS event</p>
              <div className="mt-1 grid gap-2 sm:grid-cols-3">
                <input value={name} onChange={(e) => setName(e.target.value)} maxLength={80} placeholder="Client name" className="field !py-1.5 text-xs" aria-label="Client name" />
                <input value={phone} onChange={(e) => setPhone(e.target.value)} inputMode="numeric" placeholder="91XXXXXXXXXX" className="field !py-1.5 text-xs" aria-label="WhatsApp number" />
                <input value={service} onChange={(e) => setService(e.target.value)} maxLength={80} placeholder="Project" className="field !py-1.5 text-xs" aria-label="Project name" />
              </div>
              <div className="mt-2 flex items-center gap-3">
                <button type="button" onClick={sendSample} disabled={busy} className="btn-primary btn-sm">
                  <Send className="h-3.5 w-3.5" />
                  {busy ? "Sending..." : "Send sample event"}
                </button>
                {msg && <span className="text-xs text-red-700">{msg}</span>}
              </div>
            </div>
          </div>

          <div className="min-w-0">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Recent PMS events</p>
            <ul className="mt-1 max-h-[170px] space-y-1.5 overflow-auto pr-1">
              {events.length === 0 && <li className="py-3 text-xs text-slate-500">Nothing received yet.</li>}
              {events.slice(0, 6).map((e) => (
                <li key={e.id} className="rounded-lg bg-slate-50 px-2.5 py-1.5 text-xs ring-1 ring-slate-200">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                    <span className="font-medium text-slate-900">{e.clientName}</span>
                    <span className="font-mono text-slate-500">{e.phoneMasked}</span>
                    <span className="text-slate-500">{e.service}</span>
                    <span className={`ml-auto rounded-full px-2 py-0.5 text-[10px] font-semibold ${OUTCOME[e.outcome].cls}`}>
                      {OUTCOME[e.outcome].label}
                    </span>
                  </div>
                  <div className="mt-0.5 flex items-center gap-2 text-[11px] text-slate-500">
                    <span>{new Date(e.receivedAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" })}</span>
                    <span>{e.source === "sample" ? "sample" : "from PMS"}</span>
                    {e.eventId && <span className="font-mono">{e.eventId}</span>}
                  </div>
                  <div className="mt-0.5 text-[11px] text-slate-600">{e.note}</div>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}
    </section>
  );
}
