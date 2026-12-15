"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { CheckCheck, Loader2, Plus, Send, Timer } from "lucide-react";
import { SERVICES, type PublicClient } from "@/lib/types";
import { clientLinkMessage } from "@/lib/messages";
import { StatusBadge } from "./badges";

interface Props {
  clients: PublicClient[];
  delaySeconds: number;
  appUrl: string;
  selectedId: string | null;
  onSelect: (id: string) => void;
  onChanged: () => void;
}

interface Preview {
  text: string;
  link: string;
  whatsappSent: boolean;
  note: string | null;
}

async function api(body: unknown) {
  const res = await fetch("/api/trigger", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => null);
  return { ok: res.ok && data?.ok, data };
}

export default function Simulator({ clients, delaySeconds, appUrl, selectedId, onSelect, onChanged }: Props) {
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("91");
  const [service, setService] = useState<string>(SERVICES[0]);
  const [invoice, setInvoice] = useState<"Pending" | "Paid">("Pending");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [countdown, setCountdown] = useState<Record<string, number>>({});
  const [sending, setSending] = useState<Record<string, boolean>>({});
  const [previews, setPreviews] = useState<Record<string, Preview>>({});
  const countdownRef = useRef(countdown);
  countdownRef.current = countdown;

  const sendLink = useCallback(
    async (projectId: string) => {
      setSending((s) => ({ ...s, [projectId]: true }));
      const r = await api({ action: "send_link", projectId });
      setSending((s) => ({ ...s, [projectId]: false }));
      if (r.ok) {
        setPreviews((p) => ({
          ...p,
          [projectId]: {
            text: r.data.preview.text,
            link: r.data.preview.link,
            whatsappSent: r.data.whatsappSent,
            note: r.data.whatsappNote,
          },
        }));
      } else {
        setError(r.data?.error ?? "Could not send the link.");
      }
      onChanged();
    },
    [onChanged],
  );

  // Single 1s ticker for all running countdowns.
  const active = Object.keys(countdown).length > 0;
  useEffect(() => {
    if (!active) return;
    const t = setInterval(() => {
      const cur = countdownRef.current;
      const next: Record<string, number> = {};
      const fire: string[] = [];
      for (const [id, n] of Object.entries(cur)) {
        if (n <= 1) fire.push(id);
        else next[id] = n - 1;
      }
      setCountdown(next);
      fire.forEach((id) => void sendLink(id));
    }, 1000);
    return () => clearInterval(t);
  }, [active, sendLink]);

  function startCountdown(projectId: string) {
    if (delaySeconds <= 0) void sendLink(projectId);
    else setCountdown((c) => ({ ...c, [projectId]: delaySeconds }));
  }

  async function markPaid(projectId: string) {
    setError("");
    const r = await api({ action: "mark_paid", projectId });
    if (!r.ok) {
      setError(r.data?.error ?? "Could not mark paid.");
      return;
    }
    onChanged();
    startCountdown(projectId);
  }

  async function addClient(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setError("");
    const cleanPhone = phone.replace(/[\s+\-()]/g, "");
    const r = await api({ action: "create_client", name, phone: cleanPhone, service, invoiceStatus: invoice });
    setBusy(false);
    if (!r.ok) {
      setError(r.data?.error ?? "Could not add client.");
      return;
    }
    setName("");
    setPhone("91");
    const id: string = r.data.client.projectId;
    onSelect(id);
    onChanged();
    if (invoice === "Paid") startCountdown(id);
  }

  const selected = clients.find((c) => c.projectId === selectedId) ?? null;
  const preview: Preview | null = selected
    ? previews[selected.projectId] ??
      (["WhatsApp Link Sent", "Review Link Opened", "Issue Escalated"].includes(selected.status)
        ? {
            text: clientLinkMessage({
              name: selected.name,
              service: selected.service,
              link: selected.feedbackLink || `${appUrl}/?projectId=${selected.projectId}`,
            }),
            link: selected.feedbackLink || `${appUrl}/?projectId=${selected.projectId}`,
            whatsappSent: Boolean(selected.waSent),
            note: selected.waNote ?? null,
          }
        : null)
    : null;

  const input = "w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900";

  return (
    <section className="space-y-4" aria-label="Client Delivery and Billing Simulator">
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <h2 className="text-sm font-bold uppercase tracking-wide text-slate-700">Client Delivery &amp; Billing Simulator</h2>
        <p className="mb-3 font-mono text-xs text-slate-500">1_Client_Deliveries</p>
        <form onSubmit={addClient} className="space-y-3">
          <div>
            <label htmlFor="cname" className="mb-1 block text-xs font-medium text-slate-700">Client Name</label>
            <input id="cname" className={input} value={name} onChange={(e) => setName(e.target.value)} maxLength={80} required />
          </div>
          <div>
            <label htmlFor="cphone" className="mb-1 block text-xs font-medium text-slate-700">
              WhatsApp Number (91XXXXXXXXXX)
            </label>
            <input
              id="cphone"
              className={input}
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              inputMode="numeric"
              pattern="\+?91[\s\d\-]{10,14}"
              title="91 followed by 10 digits"
              required
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="csvc" className="mb-1 block text-xs font-medium text-slate-700">Service Delivered</label>
              <select id="csvc" className={input} value={service} onChange={(e) => setService(e.target.value)}>
                {SERVICES.map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="cinv" className="mb-1 block text-xs font-medium text-slate-700">Invoice_Status</label>
              <select
                id="cinv"
                className={input}
                value={invoice}
                onChange={(e) => setInvoice(e.target.value as "Pending" | "Paid")}
              >
                <option>Pending</option>
                <option>Paid</option>
              </select>
            </div>
          </div>
          <button
            type="submit"
            disabled={busy}
            className="flex w-full items-center justify-center gap-2 rounded-lg bg-brand-600 px-3 py-2 text-sm font-semibold text-white hover:bg-brand-700 disabled:opacity-50"
          >
            {busy ? <Loader2 size={16} className="animate-spin" aria-hidden /> : <Plus size={16} aria-hidden />}
            Add Client
          </button>
        </form>
        {error && (
          <p role="alert" className="mt-3 rounded-lg border border-red-200 bg-red-50 p-2 text-sm text-red-800">
            {error}
          </p>
        )}
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-2 shadow-sm">
        <ul className="divide-y divide-slate-100">
          {clients.map((c) => {
            const cd = countdown[c.projectId];
            const isSel = c.projectId === selectedId;
            return (
              <li key={c.projectId} className={`rounded-xl p-2 ${isSel ? "bg-brand-50" : ""}`}>
                <button type="button" onClick={() => onSelect(c.projectId)} className="w-full text-left" aria-pressed={isSel}>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-semibold text-slate-900">
                      {c.name} <span className="font-mono text-xs font-normal text-slate-500">{c.projectId}</span>
                    </span>
                    <StatusBadge status={c.status} />
                  </div>
                  <div className="text-xs text-slate-600">{c.service}</div>
                </button>
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  {c.status === "Pending" && (
                    <button
                      type="button"
                      onClick={() => markPaid(c.projectId)}
                      className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
                    >
                      Mark Invoice Paid
                    </button>
                  )}
                  {c.status === "Paid" && cd === undefined && !sending[c.projectId] && (
                    <button
                      type="button"
                      onClick={() => sendLink(c.projectId)}
                      className="flex items-center gap-1 rounded-lg bg-brand-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-brand-700"
                    >
                      <Send size={12} aria-hidden /> Send link now
                    </button>
                  )}
                  {cd !== undefined && (
                    <span className="flex items-center gap-1 rounded-lg bg-amber-100 px-2 py-1 text-xs font-semibold text-amber-900">
                      <Timer size={12} aria-hidden /> Sending WhatsApp link in {cd}s
                    </span>
                  )}
                  {sending[c.projectId] && (
                    <span className="flex items-center gap-1 text-xs text-slate-600">
                      <Loader2 size={12} className="animate-spin" aria-hidden /> Sending...
                    </span>
                  )}
                </div>
              </li>
            );
          })}
          {clients.length === 0 && <li className="p-3 text-sm text-slate-500">No clients. Add one above or Reset Demo.</li>}
        </ul>
      </div>

      {selected && preview && (
        <div className="rounded-2xl border border-slate-200 bg-[#e5ddd5] p-3 shadow-sm" aria-label="WhatsApp message preview">
          <p className="mb-2 text-xs font-semibold text-slate-700">WhatsApp preview to {selected.name}</p>
          <div className="max-w-[92%] rounded-xl rounded-tl-sm bg-white p-3 text-sm text-slate-900 shadow">
            <p className="whitespace-pre-wrap break-words">
              {preview.text.replace(preview.link, "").trimEnd()}{" "}
              <a href={preview.link} target="_blank" rel="noopener noreferrer" className="break-all text-sky-700 underline">
                {preview.link}
              </a>
            </p>
            <p className="mt-1 flex items-center justify-end gap-1 text-[10px] text-slate-500">
              now <CheckCheck size={12} aria-hidden />
            </p>
          </div>
          <p className={`mt-2 text-xs ${preview.whatsappSent ? "text-emerald-800" : "text-slate-700"}`}>
            {preview.whatsappSent
              ? "Delivered to WhatsApp via Meta Cloud API."
              : `Preview only, not delivered${preview.note ? `: ${preview.note}` : " (WhatsApp not configured)."}`}
          </p>
        </div>
      )}
    </section>
  );
}
