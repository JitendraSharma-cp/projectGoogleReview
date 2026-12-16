"use client";

import { useState } from "react";
import { Check, CheckCircle2, Loader2, Lock, Send } from "lucide-react";
import Logo from "./Logo";
import { ISSUE_CHIPS } from "@/lib/types";

interface Props {
  name: string;
  service: string;
  projectId: string;
  companyName: string;
  companyUrl: string;
}

const MAX_NOTE = 300;

/** The page behind the "Tell us privately" button in the WhatsApp message. */
export default function PrivateForm(p: Props) {
  const [chips, setChips] = useState<string[]>([]);
  const [note, setNote] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState<null | { founderAlertSent: boolean }>(null);

  function toggleChip(c: string) {
    setChips((cur) => (cur.includes(c) ? cur.filter((x) => x !== c) : [...cur, c]));
  }

  async function submit() {
    if (submitting) return;
    if (!chips.length && !note.trim()) {
      setError("Please choose at least one topic or add a note.");
      return;
    }
    setSubmitting(true);
    setError("");
    try {
      const res = await fetch("/api/event", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ type: "private_escalation", projectId: p.projectId, chips, note: note.trim() }),
      });
      const data = (await res.json().catch(() => null)) as {
        ok?: boolean;
        error?: string;
        founderAlertSent?: boolean;
      } | null;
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
    <div className="space-y-5">
      <header className="animate-rise space-y-3 pt-1">
        <div className="flex items-center gap-2">
          <Logo size={30} />
          <span className="text-sm font-semibold text-slate-800">{p.companyName}</span>
        </div>
        <h1 className="text-[26px] font-bold leading-tight tracking-tight text-slate-900">Thank you, {p.name}!</h1>
        <p className="text-[15px] leading-relaxed text-slate-600">
          If anything needs fixing, tell our leadership team directly. Your message is private and is not posted anywhere.
        </p>
        <span className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1 text-xs font-medium text-slate-700 ring-1 ring-slate-200">
          <CheckCircle2 size={14} className="text-brand-600" aria-hidden />
          Delivered: {p.service}
        </span>
      </header>

      <section className="card animate-rise" aria-labelledby="private-title">
        <div className="flex items-start gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-brand-50 text-brand-600">
            <Lock size={20} aria-hidden />
          </span>
          <div className="min-w-0">
            <h2 id="private-title" className="text-base font-semibold text-slate-900">
              Private message to our team
            </h2>
            <p className="mt-0.5 text-sm leading-snug text-slate-600">
              Something not right? Tell our leadership team directly. It is not posted anywhere.
            </p>
          </div>
        </div>

        <div className="mt-4 space-y-4">
          {done ? (
            <div
              role="status"
              className="animate-rise flex items-start gap-3 rounded-2xl bg-emerald-50 p-4 text-sm leading-relaxed text-emerald-900 ring-1 ring-emerald-200"
            >
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-emerald-600 text-white">
                <Check size={16} aria-hidden />
              </span>
              <span>
                {done.founderAlertSent
                  ? "Thank you. Our Project Lead has been alerted on WhatsApp and will reach out to resolve this immediately."
                  : "Thank you. Our Project Lead has been notified."}
              </span>
            </div>
          ) : (
            <>
              <div>
                <p className="mb-2 text-xs font-medium text-slate-600">What was it about? Pick any that apply.</p>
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
                        className={`inline-flex items-center gap-1.5 rounded-full px-3 py-2 text-[13px] font-medium ring-1 transition ${
                          on
                            ? "bg-brand-600 text-white ring-brand-600"
                            : "bg-white text-slate-700 ring-slate-300 hover:bg-slate-50"
                        }`}
                      >
                        {on && <Check size={13} aria-hidden />}
                        {c}
                      </button>
                    );
                  })}
                </div>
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
                  className="field resize-none"
                />
                <p className="mt-1 text-right text-xs text-slate-500">
                  {note.length}/{MAX_NOTE}
                </p>
              </div>
              {error && (
                <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-800 ring-1 ring-red-200">
                  {error}
                </p>
              )}
              <button type="button" className="btn-primary min-h-12 w-full text-[15px]" onClick={submit} disabled={submitting}>
                {submitting ? <Loader2 size={17} className="animate-spin" aria-hidden /> : <Send size={17} aria-hidden />}
                {submitting ? "Sending..." : "Send"}
              </button>
            </>
          )}
        </div>
      </section>

      <footer className="pb-2 pt-1 text-center text-xs text-slate-500">
        <a href={p.companyUrl} target="_blank" rel="noopener noreferrer" className="underline decoration-slate-300 underline-offset-2">
          {p.companyName}
        </a>
      </footer>
    </div>
  );
}
