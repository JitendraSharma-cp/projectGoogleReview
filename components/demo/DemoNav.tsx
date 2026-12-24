"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { ExternalLink, LayoutDashboard, Loader2, Presentation, RefreshCw, RotateCcw, Smartphone } from "lucide-react";
import Logo from "../Logo";

interface Props {
  active: "demo" | "explain";
  /** Run one sheet sync when the page opens (control center only). */
  autoSync?: boolean;
  /** Shown as a small "Reconnecting" tag when polling fails. */
  offline?: boolean;
  /** Called after a sync or reset so the page can refresh its data. */
  onChanged?: () => void | Promise<void>;
  /** Called after a reset, so the page can clear its selection. */
  onReset?: () => void;
  /** Phone preview toggle (control center only). */
  showPhone?: boolean;
  onTogglePhone?: () => void;
  /** When given, sync and reset messages go to the page instead of showing under the header. */
  onMessage?: (message: string) => void;
}

const DEMO_CLIENT_ID = "CPX-204";

export default function DemoNav({ active, autoSync = false, offline = false, onChanged, onReset, showPhone, onTogglePhone, onMessage }: Props) {
  const [syncing, setSyncing] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [msg, setMsg] = useState("");

  useEffect(() => {
    onMessage?.(msg);
  }, [msg, onMessage]);

  const syncSheet = useCallback(
    async (auto: boolean) => {
      setSyncing(true);
      if (!auto) setMsg("");
      try {
        const res = await fetch("/api/sync", { method: "POST", headers: { "Content-Type": "application/json" }, body: "{}" });
        const j = (await res.json().catch(() => null)) as {
          ok?: boolean;
          skipped?: boolean;
          error?: string;
          added?: number;
          updated?: number;
          escalationsAdded?: number;
          pushedToSheet?: number;
          pushError?: string | null;
        } | null;
        if (!j || (!j.ok && !j.skipped)) {
          setMsg(j?.error ?? "Sheet sync failed.");
        } else if (j.skipped) {
          if (!auto) setMsg(j.error ?? "Sheets not configured.");
        } else {
          setMsg(
            `Synced: ${j.added} added, ${j.updated} updated from sheet, ${j.pushedToSheet} sent to sheet, ${j.escalationsAdded} escalations imported.${j.pushError ? " " + j.pushError : ""}`,
          );
        }
        await onChanged?.();
      } catch {
        setMsg("Sheet sync failed (network).");
      } finally {
        setSyncing(false);
      }
    },
    [onChanged],
  );

  // One automatic sync when the control center opens.
  useEffect(() => {
    if (autoSync) void syncSheet(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoSync]);

  async function reset() {
    setResetting(true);
    try {
      setMsg("");
      const res = await fetch("/api/reset", { method: "POST", headers: { "Content-Type": "application/json" }, body: "{}" });
      const j = (await res.json().catch(() => null)) as { ok?: boolean; error?: string; sheets?: { ok: boolean; skipped?: boolean; error?: string } } | null;
      if (!j?.ok) setMsg(j?.error ?? "Reset failed.");
      else if (j.sheets?.skipped) setMsg("Demo reset. Google Sheets not configured, so no sheet was touched.");
      else if (j.sheets?.ok) setMsg("Demo reset: app and both sheets cleared, 3 sample clients written.");
      else setMsg("App reset, but the sheet could not be reset: " + (j.sheets?.error ?? "unknown error"));
      onReset?.();
      await onChanged?.();
    } finally {
      setResetting(false);
    }
  }

  const tab = (on: boolean) =>
    `inline-flex min-h-8 items-center gap-1.5 rounded-lg px-3 text-xs font-semibold transition ${
      on ? "bg-brand-600 text-white shadow-sm" : "text-slate-600 hover:bg-slate-100"
    }`;

  return (
    <div className="shrink-0 space-y-3">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Logo size={36} />
          <div>
            <h1 className="text-base font-bold leading-tight text-slate-900">Feedback Engine</h1>
            <p className="text-xs text-slate-500">CreatPix Infotech · demo data is fictional</p>
          </div>
        </div>

        <nav aria-label="Demo pages" className="flex flex-wrap items-center gap-2">
          {offline && <span className="rounded-full bg-amber-100 px-2 py-1 text-xs font-semibold text-amber-900">Reconnecting...</span>}
          <div className="flex items-center gap-1 rounded-xl bg-white p-1 ring-1 ring-slate-200">
            <Link href="/demo" className={tab(active === "demo")} aria-current={active === "demo" ? "page" : undefined}>
              <LayoutDashboard size={14} aria-hidden />
              Control center
            </Link>
            <Link href="/demo-explain" className={tab(active === "explain")} aria-current={active === "explain" ? "page" : undefined}>
              <Presentation size={14} aria-hidden />
              Explainer
            </Link>
            <a href={`/p/${DEMO_CLIENT_ID}`} target="_blank" rel="noopener noreferrer" className={tab(false)} title="The page a client sees after tapping Tell us privately">
              <Smartphone size={14} aria-hidden />
              Client page
              <ExternalLink size={11} aria-hidden />
            </a>
          </div>
          {onTogglePhone && (
            <button type="button" onClick={onTogglePhone} aria-pressed={showPhone} className="btn-quiet btn-sm">
              <Smartphone size={14} aria-hidden />
              {showPhone ? "Hide phone" : "Show phone"}
            </button>
          )}
          <button type="button" onClick={() => void syncSheet(false)} disabled={syncing} className="btn-quiet btn-sm" title="Pull from and push to the Google Sheet">
            {syncing ? <Loader2 size={14} className="animate-spin" aria-hidden /> : <RefreshCw size={14} aria-hidden />}
            Sync
          </button>
          <button type="button" onClick={reset} disabled={resetting} className="btn-quiet btn-sm" title="Reset the app and both sheet tabs">
            {resetting ? <Loader2 size={14} className="animate-spin" aria-hidden /> : <RotateCcw size={14} aria-hidden />}
            Reset
          </button>
        </nav>
      </header>

      {msg && !onMessage && (
        <p role="status" className="animate-rise rounded-xl bg-white px-3 py-2 text-sm text-slate-700 ring-1 ring-slate-200">
          {msg}
        </p>
      )}
    </div>
  );
}
