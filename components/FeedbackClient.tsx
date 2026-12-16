"use client";

import { useState } from "react";
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  ChevronDown,
  ExternalLink,
  Loader2,
  Lock,
  Mic,
  Send,
  Star,
} from "lucide-react";
import Logo from "./Logo";
import { ISSUE_CHIPS } from "@/lib/types";

interface Props {
  name: string;
  service: string;
  projectId: string;
  placeId: string;
  companyName: string;
  companyUrl: string;
  fallbackIdentity: boolean;
  /** "private": only the private form (opened from the WhatsApp button). Default shows both options. */
  mode?: "both" | "private";
}

const PROMPTS = [
  "How did the design and build of your store/website turn out for you?",
  "What was communication and delivery timing like?",
  "How did you find our technical support and responsiveness?",
];

const MAX_NOTE = 300;

/** Both options use this exact structure and button style, so neither is visually favoured. */
function OptionCard({
  icon,
  title,
  text,
  children,
  labelId,
}: {
  icon: React.ReactNode;
  title: string;
  text: string;
  children: React.ReactNode;
  labelId: string;
}) {
  return (
    <section className="card animate-rise" aria-labelledby={labelId}>
      <div className="flex items-start gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-brand-50 text-brand-600">
          {icon}
        </span>
        <div className="min-w-0">
          <h2 id={labelId} className="text-base font-semibold text-slate-900">
            {title}
          </h2>
          <p className="mt-0.5 text-sm leading-snug text-slate-600">{text}</p>
        </div>
      </div>
      <div className="mt-4 space-y-3">{children}</div>
    </section>
  );
}

export default function FeedbackClient(p: Props) {
  const placeOk = /^[A-Za-z0-9_-]{5,}$/.test(p.placeId);
  const privateOnly = p.mode === "private";
  const [simulated, setSimulated] = useState(false);
  const [open, setOpen] = useState(privateOnly);
  const [chips, setChips] = useState<string[]>([]);
  const [note, setNote] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState<null | { founderAlertSent: boolean }>(null);

  const identity = p.fallbackIdentity ? { name: p.name, service: p.service } : {};

  function postEvent(body: Record<string, unknown>) {
    return fetch("/api/event", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ projectId: p.projectId, ...identity, ...body }),
      keepalive: true,
    });
  }

  // The button is a real link (target=_blank), so popup blockers never stop it and it never
  // navigates this frame (Google blocks embedding). We only record that the link was opened.
  const googleUrl = "https://search.google.com/local/writereview?placeid=" + encodeURIComponent(p.placeId);

  function onGoogleClick() {
    postEvent({ type: "google_review_link_opened" }).catch(() => undefined);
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
        <h1 className="text-[26px] font-bold leading-tight tracking-tight text-slate-900">
          Thank you, {p.name}!
        </h1>
        <p className="text-[15px] leading-relaxed text-slate-600">
          {privateOnly
            ? "If anything needs fixing, tell our leadership team directly. Your message is private and is not posted anywhere."
            : "Thank you for partnering with CreatPix on your project. We would love to hear how it went."}
        </p>
        <span className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1 text-xs font-medium text-slate-700 ring-1 ring-slate-200">
          <CheckCircle2 size={14} className="text-brand-600" aria-hidden />
          Delivered: {p.service}
        </span>
      </header>

      {!privateOnly && (
        <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Choose how you would like to share</p>
      )}

      {/* Option 1: public Google review */}
      {!privateOnly && (
      <OptionCard
        labelId="opt-google"
        icon={<Star size={20} aria-hidden />}
        title="Public Google review"
        text="Share your experience on Google, in your own words."
      >
        <details className="group rounded-xl bg-slate-50 ring-1 ring-slate-200/70">
          <summary className="flex cursor-pointer list-none items-center justify-between px-3 py-2.5 text-sm font-medium text-slate-700">
            Need ideas? Things you could mention
            <ChevronDown size={16} className="transition group-open:rotate-180" aria-hidden />
          </summary>
          <div className="space-y-3 px-3 pb-3 text-sm text-slate-700">
            <ul className="list-disc space-y-1.5 pl-5">
              {PROMPTS.map((q) => (
                <li key={q}>{q}</li>
              ))}
            </ul>
            <p className="flex items-start gap-2 text-slate-600">
              <Mic size={15} className="mt-0.5 shrink-0" aria-hidden />
              <span>Tip: tap the microphone on your keyboard and just say it. The words are always yours.</span>
            </p>
          </div>
        </details>

        {!placeOk && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-xl bg-amber-50 p-3 text-sm text-amber-900 ring-1 ring-amber-200"
          >
            <AlertTriangle size={16} className="mt-0.5 shrink-0" aria-hidden />
            <span>Google Place ID not configured</span>
          </div>
        )}

        {placeOk ? (
          <a
            href={googleUrl}
            target="_blank"
            rel="noopener noreferrer"
            onClick={onGoogleClick}
            className="btn-primary min-h-12 w-full text-[15px]"
          >
            <ExternalLink size={17} aria-hidden /> Write a Google review
          </a>
        ) : (
          <button type="button" className="btn-primary min-h-12 w-full text-[15px]" disabled>
            <ExternalLink size={17} aria-hidden /> Write a Google review
          </button>
        )}

        {!placeOk && (
          <label className="flex cursor-pointer items-start gap-2.5 text-sm text-slate-700">
            <input
              type="checkbox"
              className="mt-0.5 h-4 w-4 accent-brand-600"
              checked={simulated}
              onChange={(e) => toggleSimulated(e.target.checked)}
            />
            <span>
              Simulate Completed Google Review
              <span className="block text-xs text-slate-500">Demo only: Google does not confirm posted reviews</span>
            </span>
          </label>
        )}
      </OptionCard>
      )}

      {/* Option 2: private escalation */}
      <OptionCard
        labelId="opt-private"
        icon={<Lock size={20} aria-hidden />}
        title="Private message to our team"
        text="Something not right? Tell our leadership team directly. It is not posted anywhere."
      >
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
        ) : !open ? (
          <button type="button" className="btn-primary min-h-12 w-full text-[15px]" onClick={() => setOpen(true)} aria-expanded={false}>
            <Lock size={17} aria-hidden /> Tell us privately
          </button>
        ) : (
          <div className="animate-rise space-y-4">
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
            <div className="flex gap-2">
              {!privateOnly && (
                <button
                  type="button"
                  className="btn-quiet min-h-12 shrink-0 px-4"
                  onClick={() => {
                    setOpen(false);
                    setError("");
                  }}
                  disabled={submitting}
                >
                  Cancel
                </button>
              )}
              <button type="button" className="btn-primary min-h-12 flex-1 text-[15px]" onClick={submitPrivate} disabled={submitting}>
                {submitting ? <Loader2 size={17} className="animate-spin" aria-hidden /> : <Send size={17} aria-hidden />}
                {submitting ? "Sending..." : "Send"}
              </button>
            </div>
          </div>
        )}
      </OptionCard>

      <footer className="pb-2 pt-1 text-center text-xs text-slate-500">
        <a href={p.companyUrl} target="_blank" rel="noopener noreferrer" className="underline decoration-slate-300 underline-offset-2">
          {p.companyName}
        </a>
        {!privateOnly && <span> · Both options are open to every client.</span>}
      </footer>
    </div>
  );
}
