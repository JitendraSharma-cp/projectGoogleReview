"use client";

import { useState } from "react";
import { AlertTriangle, CheckCircle2, ExternalLink, Loader2, Lock, Mic, Send, Star } from "lucide-react";
import { ISSUE_CHIPS } from "@/lib/types";

interface Props {
  name: string;
  service: string;
  projectId: string;
  placeId: string;
  companyName: string;
  companyUrl: string;
  fallbackIdentity: boolean;
}

const QUESTIONS = [
  "How did the design and build of your store/website turn out for you?",
  "What was communication and delivery timing like?",
  "How did you find our technical support and responsiveness?",
];

const MAX_NOTE = 300;

// Both cards share exactly the same container + button styling so neither is visually favoured.
const cardCls = "rounded-2xl border border-slate-300 bg-white p-5 shadow-sm";
const btnCls =
  "flex w-full min-h-12 items-center justify-center gap-2 rounded-xl bg-brand-600 px-4 py-3 text-base font-semibold text-white transition hover:bg-brand-700 disabled:cursor-not-allowed disabled:opacity-50";

export default function FeedbackClient(p: Props) {
  const placeOk = /^[A-Za-z0-9_-]{5,}$/.test(p.placeId);
  const [simulated, setSimulated] = useState(false);
  const [open, setOpen] = useState(false);
  const [chips, setChips] = useState<string[]>([]);
  const [note, setNote] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState<null | { founderAlertSent: boolean }>(null);
  const [linkBusy, setLinkBusy] = useState(false);

  const identity = p.fallbackIdentity ? { name: p.name, service: p.service } : {};

  function postEvent(body: Record<string, unknown>) {
    return fetch("/api/event", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ projectId: p.projectId, ...identity, ...body }),
      keepalive: true,
    });
  }

  function openGoogle() {
    if (!placeOk || linkBusy) return;
    setLinkBusy(true);
    // Fire-and-forget event (keepalive), then open a NEW tab synchronously so popup blockers allow it.
    // Never navigate this frame: it can run inside an iframe and Google blocks embedding.
    postEvent({ type: "google_review_link_opened" })
      .catch(() => undefined)
      .finally(() => setLinkBusy(false));
    window.open(
      "https://search.google.com/local/writereview?placeid=" + encodeURIComponent(p.placeId),
      "_blank",
      "noopener",
    );
  }

  function toggleSimulated(on: boolean) {
    setSimulated(on);
    if (on) postEvent({ type: "google_review_simulated_complete" }).catch(() => undefined);
  }

  function toggleChip(c: string) {
    setChips((cur) => (cur.includes(c) ? cur.filter((x) => x !== c) : [...cur, c]));
  }

  async function submitPrivate() {
    if (submitting) return;
    if (!chips.length && !note.trim()) {
      setError("Please choose at least one topic or add a note.");
      return;
    }
    setSubmitting(true);
    setError("");
    try {
      const res = await postEvent({ type: "private_escalation", chips, note: note.trim() });
      const data = (await res.json().catch(() => null)) as { ok?: boolean; error?: string; founderAlertSent?: boolean } | null;
      if (!res.ok || !data?.ok) {
        setError(data?.error || "We could not send your message. Please try again in a moment.");
      } else {
        setDone({ founderAlertSent: Boolean(data.founderAlertSent) });
      }
    } catch {
      setError("Network problem. Please check your connection and try again.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-4">
      <header className="space-y-3 text-center">
        <p className="text-xs font-semibold uppercase tracking-wider text-brand-600">{p.companyName}</p>
        <h1 className="text-2xl font-bold leading-tight text-slate-900">
          Thank you for partnering with CreatPix, {p.name}!
        </h1>
        <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-50 px-3 py-1 text-sm font-medium text-brand-700 ring-1 ring-brand-100">
          <CheckCircle2 size={14} aria-hidden /> Delivered: {p.service}
        </span>
        <p className="text-sm text-slate-600">Two ways to share feedback. Pick whichever suits you.</p>
      </header>

      {/* Card A: public Google review */}
      <section className={cardCls} aria-labelledby="card-a">
        <h2 id="card-a" className="flex items-center gap-2 text-lg font-bold text-slate-900">
          <Star size={18} aria-hidden /> Public Google Review
        </h2>
        <p className="mt-1 text-sm text-slate-600">Some things you may want to cover in your own words:</p>
        <ul className="mt-3 list-disc space-y-1.5 pl-5 text-sm text-slate-800">
          {QUESTIONS.map((q) => (
            <li key={q}>{q}</li>
          ))}
        </ul>
        <p className="mt-3 flex items-start gap-2 rounded-lg bg-slate-50 p-3 text-sm text-slate-700">
          <Mic size={16} className="mt-0.5 shrink-0" aria-hidden />
          <span>Tip: tap the microphone on your keyboard and just say it. The words are always yours.</span>
        </p>

        {!placeOk && (
          <div role="alert" className="mt-3 flex items-start gap-2 rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
            <AlertTriangle size={16} className="mt-0.5 shrink-0" aria-hidden />
            <span>Google Place ID not configured</span>
          </div>
        )}

        <button type="button" className={`${btnCls} mt-4`} onClick={openGoogle} disabled={!placeOk || linkBusy}>
          <ExternalLink size={18} aria-hidden /> Post Public Google Review
        </button>

        {!placeOk && (
          <label className="mt-3 flex cursor-pointer items-start gap-2 text-sm text-slate-700">
            <input
              type="checkbox"
              className="mt-1 h-4 w-4"
              checked={simulated}
              onChange={(e) => toggleSimulated(e.target.checked)}
            />
            <span>
              Simulate Completed Google Review
              <span className="block text-xs text-slate-500">Demo only: Google does not confirm posted reviews</span>
            </span>
          </label>
        )}
      </section>

      {/* Card B: private escalation (same container + button styling as Card A) */}
      <section className={cardCls} aria-labelledby="card-b">
        <h2 id="card-b" className="flex items-center gap-2 text-lg font-bold text-slate-900">
          <Lock size={18} aria-hidden /> Private Leadership Escalation
        </h2>
        <p className="mt-1 text-sm text-slate-600">
          Prefer to talk to us directly? Your message goes only to our leadership team, not to Google.
        </p>

        {done ? (
          <div role="status" className="mt-4 flex items-start gap-2 rounded-xl border border-emerald-300 bg-emerald-50 p-4 text-sm text-emerald-900">
            <CheckCircle2 size={18} className="mt-0.5 shrink-0" aria-hidden />
            <span>
              {done.founderAlertSent
                ? "Thank you. Our Project Lead has been alerted on WhatsApp and will reach out to resolve this immediately."
                : "Thank you. Our Project Lead has been notified."}
            </span>
          </div>
        ) : !open ? (
          <button type="button" className={`${btnCls} mt-4`} onClick={() => setOpen(true)} aria-expanded={false}>
            Faced an Issue? Tell Our Leadership Team Privately
          </button>
        ) : (
          <div className="mt-4 space-y-4">
            <div role="group" aria-label="Issue topics" className="flex flex-wrap gap-2">
              {ISSUE_CHIPS.map((c) => {
                const on = chips.includes(c);
                return (
                  <button
                    key={c}
                    type="button"
                    aria-pressed={on}
                    onClick={() => toggleChip(c)}
                    disabled={submitting}
                    className={`chip-focus rounded-full border px-3 py-2 text-sm font-medium transition ${
                      on
                        ? "border-brand-600 bg-brand-600 text-white"
                        : "border-slate-300 bg-white text-slate-800 hover:bg-slate-100"
                    }`}
                  >
                    {c}
                  </button>
                );
              })}
            </div>
            <div>
              <label htmlFor="note" className="sr-only">
                Note (optional)
              </label>
              <textarea
                id="note"
                value={note}
                onChange={(e) => setNote(e.target.value.slice(0, MAX_NOTE))}
                maxLength={MAX_NOTE}
                rows={4}
                disabled={submitting}
                placeholder="Tell us what we can fix right away (Optional)..."
                className="w-full rounded-xl border border-slate-300 p-3 text-sm text-slate-900 placeholder:text-slate-500"
              />
              <p className="mt-1 text-right text-xs text-slate-500">
                {note.length}/{MAX_NOTE}
              </p>
            </div>
            {error && (
              <p role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">
                {error}
              </p>
            )}
            <button type="button" className={btnCls} onClick={submitPrivate} disabled={submitting}>
              {submitting ? <Loader2 size={18} className="animate-spin" aria-hidden /> : <Send size={18} aria-hidden />}
              {submitting ? "Sending..." : "Send Privately to Leadership"}
            </button>
          </div>
        )}
      </section>

      <footer className="pt-2 text-center text-xs text-slate-500">
        <a href={p.companyUrl} target="_blank" rel="noopener noreferrer" className="underline">
          {p.companyName}
        </a>
        <span> · Both options are open to every client.</span>
      </footer>
    </div>
  );
}
