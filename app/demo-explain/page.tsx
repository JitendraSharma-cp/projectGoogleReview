import Image from "next/image";
import Link from "next/link";
import { ArrowRight, ExternalLink, ShieldCheck } from "lucide-react";
import DemoNav from "@/components/demo/DemoNav";

export const metadata = { title: "How the demo works | CreatPix Infotech" };

const FLOW = [
  { n: 1, title: "Invoice paid", text: "Click Mark paid in the control center, or type Paid in the Google Sheet." },
  { n: 2, title: "Short wait", text: "5 seconds in the demo, about 2 hours in production." },
  { n: 3, title: "One WhatsApp message", text: "Sent only to clients who opted in. It carries two equal buttons." },
  { n: 4, title: "Two paths", text: "Write a Google review opens Google's own form. Tell us privately opens a short private form." },
  { n: 5, title: "Gemini, private path only", text: "Summary, urgency and a suggested first reply for the account manager." },
  { n: 6, title: "Alert and log", text: "The founder gets a WhatsApp alert. A row is added to Google Sheets." },
];

const SCRIPT = [
  { title: "Reset", text: "Open the control center and click Reset. Both sheet tabs are cleared and 3 sample clients are written." },
  { title: "Mark paid", text: "Click Mark paid on realJitendra. A short countdown runs, then the WhatsApp message is sent." },
  { title: "Read the message", text: "The preview and the phone show the same text with two equal buttons." },
  { title: "Tell us privately", text: "Tap it, pick one or more topics, add an optional note and press Send." },
  { title: "Watch the alert", text: "An escalation card appears with the AI summary and a suggested reply. The founder gets a WhatsApp alert and the sheet gets a new row." },
  { title: "Write a Google review", text: "Tap it to see that it opens Google's own review form in the client's browser. Stop there. Do not post test reviews." },
];

// Class names are written out in full so Tailwind can see them.
const CALLOUTS = [
  { n: 1, badge: "bg-indigo-600", title: "Integration status", text: "Green means live. Amber means not set, or the last call failed. Redis, Sheets, Gemini and WhatsApp work independently, so one failing never stops the flow." },
  { n: 2, badge: "bg-cyan-600", title: "Clients and opt-in", text: "Mark paid starts the wait, then sends the WhatsApp message. A client without opt-in is tagged and gets nothing." },
  { n: 3, badge: "bg-green-600", title: "The WhatsApp message", text: "Same text and the same two buttons for every client. Write a Google review opens Google. Tell us privately opens the private form." },
  { n: 4, badge: "bg-purple-600", title: "Page behind Tell us privately", text: "Topics and an optional note. It is private and is not posted anywhere." },
  { n: 5, badge: "bg-orange-600", title: "Live status table", text: "Pending, Paid, WhatsApp Link Sent, then Review Link Opened or Issue Escalated. Opened only means the button was tapped. Google never says whether a review was posted." },
  { n: 6, badge: "bg-red-600", title: "Private escalation card", text: "Topics, note, AI summary, urgency and a suggested first reply for the account manager." },
  { n: 7, badge: "bg-teal-600", title: "Founder alert", text: "With keys set, the founder gets this on WhatsApp at once and a row is added to the sheet. In the capture it shows not sent, because no keys were used." },
];

export default function DemoExplainPage() {
  return (
    <main className="mx-auto w-full max-w-[1200px] space-y-8 px-4 py-5 sm:px-6">
      <DemoNav active="explain" />

      <section className="space-y-3">
        <h2 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">How the demo works</h2>
        <p className="max-w-3xl text-sm leading-relaxed text-slate-600 sm:text-base">
          A client pays, gets one WhatsApp message with two equal buttons, and either leaves a public Google review or tells the
          leadership team privately. Only the private path uses AI.
        </p>
        <div className="flex flex-wrap gap-2 pt-1">
          <Link href="/demo" className="btn-primary">
            Open the control center
            <ArrowRight size={16} aria-hidden />
          </Link>
          <a href="/p/CPX-204" target="_blank" rel="noopener noreferrer" className="btn-quiet">
            Open the client page
            <ExternalLink size={14} aria-hidden />
          </a>
        </div>
      </section>

      <section aria-labelledby="flow-h" className="space-y-3">
        <h3 id="flow-h" className="text-sm font-bold uppercase tracking-wide text-slate-500">The flow</h3>
        <ol className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {FLOW.map((s) => (
            <li key={s.n} className="panel flex gap-3">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-slate-900 text-xs font-bold text-white">{s.n}</span>
              <div>
                <p className="text-sm font-bold text-slate-900">{s.title}</p>
                <p className="mt-0.5 text-sm leading-relaxed text-slate-600">{s.text}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>

      <section aria-labelledby="script-h" className="space-y-3">
        <h3 id="script-h" className="text-sm font-bold uppercase tracking-wide text-slate-500">Run it live in six steps</h3>
        <ol className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {SCRIPT.map((s, i) => (
            <li key={s.title} className="panel">
              <p className="text-xs font-bold text-brand-600">Step {i + 1}</p>
              <p className="mt-0.5 text-sm font-bold text-slate-900">{s.title}</p>
              <p className="mt-1 text-sm leading-relaxed text-slate-600">{s.text}</p>
            </li>
          ))}
        </ol>
      </section>

      <section aria-labelledby="screen-h" className="space-y-3">
        <h3 id="screen-h" className="text-sm font-bold uppercase tracking-wide text-slate-500">The control center, annotated</h3>
        <a href="/demo-walkthrough.png" target="_blank" rel="noopener noreferrer" className="block overflow-hidden rounded-2xl ring-1 ring-slate-200" title="Open the full size image">
          <Image
            src="/demo-walkthrough.png"
            alt="The control center with seven numbered callouts. They are explained in the list below."
            width={2600}
            height={2050}
            sizes="(min-width: 1200px) 1152px, 100vw"
            className="h-auto w-full"
            priority
          />
        </a>
        <p className="text-xs text-slate-500">Tap the image to open it full size. Real screen, fictional clients, captured with no API keys.</p>
        <ol className="grid gap-3 sm:grid-cols-2">
          {CALLOUTS.map((c) => (
            <li key={c.n} className="panel flex gap-3">
              <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold text-white ${c.badge}`}>{c.n}</span>
              <div>
                <p className="text-sm font-bold text-slate-900">{c.title}</p>
                <p className="mt-0.5 text-sm leading-relaxed text-slate-600">{c.text}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>

      <section className="grid gap-3 md:grid-cols-3">
        <div className="panel">
          <p className="flex items-center gap-1.5 text-sm font-bold text-slate-900">
            <ShieldCheck size={16} className="text-emerald-600" aria-hidden />
            Rules built in
          </p>
          <ul className="mt-2 list-disc space-y-1.5 pl-5 text-sm leading-relaxed text-slate-600">
            <li>Both buttons look and work the same for every client. No gating, no rewards.</li>
            <li>We never write, suggest or edit review text. Gemini runs only on the private path.</li>
            <li>Only opted-in clients are messaged. Check Google&apos;s current review policies before real use.</li>
          </ul>
        </div>
        <div className="panel">
          <p className="text-sm font-bold text-slate-900">What runs where</p>
          <ul className="mt-2 list-disc space-y-1.5 pl-5 text-sm leading-relaxed text-slate-600">
            <li>Next.js app on Vercel: the client pages and this control center.</li>
            <li>Upstash Redis keeps one shared state across every device.</li>
            <li>Google Sheets through Apps Script, synced both ways.</li>
            <li>Gemini for escalations. Meta WhatsApp Cloud API with approved templates.</li>
          </ul>
        </div>
        <div className="panel">
          <p className="text-sm font-bold text-slate-900">Good to know</p>
          <ul className="mt-2 list-disc space-y-1.5 pl-5 text-sm leading-relaxed text-slate-600">
            <li>Each service fails on its own. The status pills show which one has a problem.</li>
            <li>Reviews are posted by the client, on their own device, straight to Google. Our server never sees them.</li>
            <li>Sync pulls rows from the sheet. Reset clears the app and both sheet tabs.</li>
          </ul>
        </div>
      </section>
    </main>
  );
}
