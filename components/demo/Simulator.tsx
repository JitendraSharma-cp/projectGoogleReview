"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { CheckCheck, ExternalLink, Loader2, Lock, Plus, Send, Timer, X } from "lucide-react";
import { SERVICES, type PublicClient } from "@/lib/types";
import { BUTTON_LABELS, clientButtonsBody, clientLinkMessage } from "@/lib/messages";
import { StatusBadge } from "./badges";

interface Props {
  clients: PublicClient[];
  delaySeconds: number;
  appUrl: string;
  clientFlow: "buttons" | "link";
  selectedId: string | null;
  onSelect: (id: string) => void;
  onChanged: () => void;
}

interface Preview {
  flow: "buttons" | "link";
  text: string;
  link: string;
  reviewLink: string;
  privateLink: string;
  whatsappSent: boolean;
  note: string | null;
}

/**
 * The preview buttons open the page on the site you are using right now. The real WhatsApp message
 * uses APP_URL (the deployed site), which may not have the newest routes while you test locally.
 */
function samePath(url: string): string {
  try {
    const u = new URL(url);
    return u.pathname + u.search;
  } catch {
    return url;
  }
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

export default function Simulator({ clients, delaySeconds, appUrl, clientFlow, selectedId, onSelect, onChanged }: Props) {
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("91");
  const [service, setService] = useState<string>(SERVICES[0]);
  const [invoice, setInvoice] = useState<"Pending" | "Paid">("Pending");
  const [optIn, setOptIn] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [adding, setAdding] = useState(false);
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
            flow: r.data.preview.flow,
            text: r.data.preview.text,
            link: r.data.preview.link,
            reviewLink: r.data.preview.reviewLink,
            privateLink: r.data.preview.privateLink,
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
    const c = clients.find((x) => x.projectId === projectId);
    if (c && !c.optIn) {
      setError(`${c.name} is marked paid, but has not opted in to WhatsApp messages, so no message will be sent.`);
      return;
    }
    startCountdown(projectId);
  }

  async function addClient(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setError("");
    const cleanPhone = phone.replace(/[\s+\-()]/g, "");
    const r = await api({ action: "create_client", name, phone: cleanPhone, service, invoiceStatus: invoice, optIn });
    setBusy(false);
    if (!r.ok) {
      setError(r.data?.error ?? "Could not add client.");
      return;
    }
    setName("");
    setPhone("91");
    setAdding(false);
    const id: string = r.data.client.projectId;
    onSelect(id);
    onChanged();
    if (invoice === "Paid") {
      if (optIn) startCountdown(id);
      else setError("Client added as Paid, but without WhatsApp opt-in, so no message will be sent.");
    }
    setOptIn(false);
  }

  const selected = clients.find((c) => c.projectId === selectedId) ?? null;
  const preview: Preview | null = selected
    ? previews[selected.projectId] ??
      (["WhatsApp Link Sent", "Review Link Opened", "Issue Escalated"].includes(selected.status)
        ? {
            flow: clientFlow,
            text:
              clientFlow === "buttons"
                ? clientButtonsBody({ name: selected.name, service: selected.service })
                : clientLinkMessage({
                    name: selected.name,
                    service: selected.service,
                    link: selected.feedbackLink || `${appUrl}/?projectId=${selected.projectId}`,
                  }),
            link: selected.feedbackLink || `${appUrl}/?projectId=${selected.projectId}`,
            reviewLink: `${appUrl}/r/${selected.projectId}`,
            privateLink: `${appUrl}/p/${selected.projectId}`,
            whatsappSent: Boolean(selected.waSent),
            note: selected.waNote ?? null,
          }
        : null)
    : null;

  return (
    <div className="flex h-full min-h-0 flex-col gap-3">
    <section className="panel flex min-h-0 flex-1 flex-col" aria-label="Client Delivery and Billing Simulator">
      <div className="mb-3 flex shrink-0 items-center justify-between">
        <div>
          <h2 className="text-sm font-semibold text-slate-900">Clients</h2>
          <p className="font-mono text-[11px] text-slate-500">1_Client_Deliveries</p>
        </div>
        <button type="button" className="btn-quiet btn-sm" onClick={() => setAdding((a) => !a)} aria-expanded={adding}>
          {adding ? <X size={14} aria-hidden /> : <Plus size={14} aria-hidden />}
          {adding ? "Close" : "Add client"}
        </button>
      </div>

      <div className="scroll-thin -mx-1 min-h-0 flex-1 space-y-3 overflow-y-auto px-1 py-1 pr-2">
      {adding && (
        <form onSubmit={addClient} className="animate-rise space-y-3 rounded-2xl bg-slate-50 p-3 ring-1 ring-slate-200/70">
          <div>
            <label htmlFor="cname" className="label">Client name</label>
            <input id="cname" className="field" value={name} onChange={(e) => setName(e.target.value)} maxLength={80} required />
          </div>
          <div>
            <label htmlFor="cphone" className="label">WhatsApp number (91XXXXXXXXXX)</label>
            <input
              id="cphone"
              className="field"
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
              <label htmlFor="csvc" className="label">Service</label>
              <select id="csvc" className="field" value={service} onChange={(e) => setService(e.target.value)}>
                {SERVICES.map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="cinv" className="label">Invoice</label>
              <select id="cinv" className="field" value={invoice} onChange={(e) => setInvoice(e.target.value as "Pending" | "Paid")}>
                <option>Pending</option>
                <option>Paid</option>
              </select>
            </div>
          </div>
          <label className="flex cursor-pointer items-start gap-2.5 text-sm text-slate-700">
            <input
              type="checkbox"
              className="mt-0.5 h-4 w-4 accent-brand-600"
              checked={optIn}
              onChange={(e) => setOptIn(e.target.checked)}
            />
            <span>
              Client agreed to receive WhatsApp messages
              <span className="block text-xs text-slate-500">Nothing is sent unless this is ticked.</span>
            </span>
          </label>
          <button type="submit" disabled={busy} className="btn-primary w-full">
            {busy && <Loader2 size={15} className="animate-spin" aria-hidden />}
            Add
          </button>
        </form>
      )}

      {error && (
        <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-800 ring-1 ring-red-200">
          {error}
        </p>
      )}

      <ul className="space-y-2">
        {clients.map((c) => {
          const cd = countdown[c.projectId];
          const isSel = c.projectId === selectedId;
          return (
            <li
              key={c.projectId}
              className={`rounded-2xl bg-white p-3 ring-1 transition ${
                isSel ? "ring-2 ring-brand-500 shadow-sm" : "ring-slate-200 hover:ring-slate-300"
              }`}
            >
              <button type="button" onClick={() => onSelect(c.projectId)} className="flex w-full items-start gap-3 text-left" aria-pressed={isSel}>
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand-50 text-sm font-semibold text-brand-700">
                  {c.name.trim().charAt(0).toUpperCase() || "?"}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-center justify-between gap-2">
                    <span className="truncate text-sm font-semibold text-slate-900">{c.name}</span>
                    <span className="font-mono text-[11px] text-slate-500">{c.projectId}</span>
                  </span>
                  <span className="block truncate text-xs text-slate-600">{c.service}</span>
                  <span className="mt-1.5 flex flex-wrap items-center gap-1.5">
                    <StatusBadge status={c.status} />
                    {!c.optIn && (
                      <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-900 ring-1 ring-amber-200">
                        No WhatsApp opt-in
                      </span>
                    )}
                  </span>
                </span>
              </button>
              {(c.status === "Pending" || (c.status === "Paid" && cd === undefined && !sending[c.projectId]) || cd !== undefined || sending[c.projectId]) && (
                <div className="mt-2.5 flex flex-wrap items-center gap-2 pl-12">
                  {c.status === "Pending" && (
                    <button type="button" onClick={() => markPaid(c.projectId)} className="btn-primary btn-sm">
                      Mark paid
                    </button>
                  )}
                  {c.status === "Paid" && cd === undefined && !sending[c.projectId] && (
                    <button type="button" onClick={() => sendLink(c.projectId)} className="btn-primary btn-sm">
                      <Send size={12} aria-hidden /> Send now
                    </button>
                  )}
                  {cd !== undefined && (
                    <span className="inline-flex items-center gap-1.5 rounded-lg bg-amber-50 px-2.5 py-1.5 text-xs font-semibold text-amber-900 ring-1 ring-amber-200">
                      <Timer size={12} aria-hidden /> Sending in {cd}s
                    </span>
                  )}
                  {sending[c.projectId] && (
                    <span className="inline-flex items-center gap-1.5 text-xs text-slate-600">
                      <Loader2 size={12} className="animate-spin" aria-hidden /> Sending...
                    </span>
                  )}
                </div>
              )}
            </li>
          );
        })}
        {clients.length === 0 && (
          <li className="rounded-xl bg-slate-50 p-4 text-center text-sm text-slate-500">No clients yet. Add one, or press Reset.</li>
        )}
      </ul>
      </div>
    </section>

      {selected && preview && (
        <div className="scroll-thin animate-rise max-h-[270px] shrink-0 overflow-y-auto rounded-2xl ring-1 ring-slate-200" aria-label="WhatsApp message preview">
          <div className="flex items-center gap-2 bg-[#075e54] px-3 py-2 text-xs font-medium text-white">
            <span className="flex h-6 w-6 items-center justify-center rounded-full bg-white/20 text-[11px] font-bold">
              {selected.name.trim().charAt(0).toUpperCase()}
            </span>
            WhatsApp to {selected.name}
          </div>
          <div className="bg-[#e7ded5] p-3">
            <div className="max-w-[92%]">
              <div className="rounded-xl rounded-tl-sm bg-white p-3 text-sm text-slate-900 shadow-sm">
                {preview.flow === "buttons" ? (
                  <p className="whitespace-pre-wrap break-words">{preview.text}</p>
                ) : (
                  <p className="whitespace-pre-wrap break-words">
                    {preview.text.replace(preview.link, "").trimEnd()}{" "}
                    <a href={preview.link} target="_blank" rel="noopener noreferrer" className="break-all text-sky-700 underline">
                      {preview.link}
                    </a>
                  </p>
                )}
                <p className="mt-1 flex items-center justify-end gap-1 text-[10px] text-slate-500">
                  now <CheckCheck size={12} className={preview.whatsappSent ? "text-sky-500" : ""} aria-hidden />
                </p>
              </div>
              {preview.flow === "buttons" && (
                <div className="mt-1 space-y-1">
                  {/* Both buttons use identical styling: neither is favoured. */}
                  <a
                    href={samePath(preview.reviewLink)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center justify-center gap-1.5 rounded-xl bg-white py-2 text-sm font-medium text-sky-700 shadow-sm"
                  >
                    <ExternalLink size={14} aria-hidden /> {BUTTON_LABELS.review}
                  </a>
                  <a
                    href={samePath(preview.privateLink)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center justify-center gap-1.5 rounded-xl bg-white py-2 text-sm font-medium text-sky-700 shadow-sm"
                  >
                    <Lock size={14} aria-hidden /> {BUTTON_LABELS.private}
                  </a>
                </div>
              )}
            </div>
          </div>
          <p className={`px-3 py-2 text-xs ${preview.whatsappSent ? "bg-emerald-50 text-emerald-900" : "bg-slate-50 text-slate-700"}`}>
            {preview.whatsappSent
              ? "Delivered to WhatsApp via Meta Cloud API."
              : `Preview only, not delivered${preview.note ? `: ${preview.note}` : " (WhatsApp not configured)."}`}
          </p>
        </div>
      )}
    </div>
  );
}
