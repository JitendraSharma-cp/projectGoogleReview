"use client";

import { useCallback, useEffect, useState } from "react";
import { Loader2, RefreshCw, RotateCcw } from "lucide-react";
import Logo from "../Logo";
import TopNav from "../TopNav";
import type { IntegrationStatusItem, PublicClient, PublicEscalation } from "@/lib/types";
import IntegrationPanel from "./IntegrationPanel";
import PhoneFrame from "./PhoneFrame";
import Simulator from "./Simulator";
import { ClientsTable, Escalations } from "./Tables";

interface StateResponse {
  ok: boolean;
  demoMode: boolean;
  appUrl: string;
  clientFlow: "buttons" | "link";
  clients: PublicClient[];
  escalations: PublicEscalation[];
  integrations: IntegrationStatusItem[];
}

export default function DemoClient({ delaySeconds }: { delaySeconds: number }) {
  const [data, setData] = useState<StateResponse | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [resetting, setResetting] = useState(false);
  const [offline, setOffline] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [syncMsg, setSyncMsg] = useState("");

  const refresh = useCallback(async () => {
    try {
      const res = await fetch("/api/state", { cache: "no-store" });
      if (!res.ok) throw new Error(String(res.status));
      setData((await res.json()) as StateResponse);
      setOffline(false);
    } catch {
      setOffline(true);
    }
  }, []);

  useEffect(() => {
    void refresh();
    const t = setInterval(() => void refresh(), 3000);
    return () => clearInterval(t);
  }, [refresh]);

  const syncSheet = useCallback(
    async (auto: boolean) => {
      setSyncing(true);
      if (!auto) setSyncMsg("");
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
          setSyncMsg(j?.error ?? "Sheet sync failed.");
        } else if (j.skipped) {
          if (!auto) setSyncMsg(j.error ?? "Sheets not configured.");
        } else {
          setSyncMsg(
            `Synced: ${j.added} added, ${j.updated} updated from sheet, ${j.pushedToSheet} sent to sheet, ${j.escalationsAdded} escalations imported.${j.pushError ? " " + j.pushError : ""}`,
          );
        }
        await refresh();
      } catch {
        setSyncMsg("Sheet sync failed (network).");
      } finally {
        setSyncing(false);
      }
    },
    [refresh],
  );

  // One automatic sync when the control center opens.
  useEffect(() => {
    void syncSheet(true);
  }, [syncSheet]);

  // Default selection: first client.
  useEffect(() => {
    if (!selectedId && data?.clients.length) setSelectedId(data.clients[0].projectId);
  }, [data, selectedId]);

  async function reset() {
    setResetting(true);
    try {
      setSyncMsg("");
      const res = await fetch("/api/reset", { method: "POST", headers: { "Content-Type": "application/json" }, body: "{}" });
      const j = (await res.json().catch(() => null)) as { ok?: boolean; error?: string; sheets?: { ok: boolean; skipped?: boolean; error?: string } } | null;
      if (!j?.ok) setSyncMsg(j?.error ?? "Reset failed.");
      else if (j.sheets?.skipped) setSyncMsg("Demo reset. Google Sheets not configured, so no sheet was touched.");
      else if (j.sheets?.ok) setSyncMsg("Demo reset: app and both sheets cleared, 3 sample clients written.");
      else setSyncMsg("App reset, but the sheet could not be reset: " + (j.sheets?.error ?? "unknown error"));
      setSelectedId(null);
      setReloadKey((k) => k + 1);
      await refresh();
    } finally {
      setResetting(false);
    }
  }

  const selected = data?.clients.find((c) => c.projectId === selectedId);
  const flow = data?.clientFlow ?? "buttons";
  // Buttons flow: the page behind "Tell us privately" is the private form only.
  const phoneSrc = selected
    ? flow === "buttons"
      ? `/p/${encodeURIComponent(selected.projectId)}?embed=1`
      : `/?projectId=${encodeURIComponent(selected.projectId)}&embed=1`
    : null;

  return (
    <div className="flex flex-col gap-4 xl:h-[calc(100vh-2.5rem)]">
      <header className="flex shrink-0 flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Logo size={36} />
          <div>
            <h1 className="text-base font-bold leading-tight text-slate-900">Feedback Engine</h1>
            <p className="text-xs text-slate-500">CreatPix Infotech · demo data is fictional</p>
          </div>
        </div>
        <TopNav active="demo" />
        <div className="flex items-center gap-2">
          {offline && <span className="rounded-full bg-amber-100 px-2 py-1 text-xs font-semibold text-amber-900">Reconnecting...</span>}
          <button type="button" onClick={() => void syncSheet(false)} disabled={syncing} className="btn-quiet btn-sm" title="Pull from and push to the Google Sheet">
            {syncing ? <Loader2 size={14} className="animate-spin" aria-hidden /> : <RefreshCw size={14} aria-hidden />}
            Sync
          </button>
          <button type="button" onClick={reset} disabled={resetting} className="btn-quiet btn-sm" title="Reset the app and both sheet tabs">
            {resetting ? <Loader2 size={14} className="animate-spin" aria-hidden /> : <RotateCcw size={14} aria-hidden />}
            Reset
          </button>
        </div>
      </header>

      {syncMsg && (
        <p role="status" className="animate-rise shrink-0 rounded-xl bg-white px-3 py-2 text-sm text-slate-700 ring-1 ring-slate-200">
          {syncMsg}
        </p>
      )}

      {data && <IntegrationPanel items={data.integrations} demoMode={data.demoMode} />}

      {!data ? (
        <p className="py-10 text-center text-sm text-slate-500">Loading...</p>
      ) : (
        <div className="grid gap-6 xl:min-h-0 xl:flex-1 xl:grid-cols-[330px_330px_minmax(0,1fr)] xl:grid-rows-1">
          <div className="h-[560px] min-h-0 xl:h-full">
          <Simulator
            clients={data.clients}
            delaySeconds={delaySeconds}
            appUrl={data.appUrl}
            clientFlow={flow}
            selectedId={selectedId}
            onSelect={setSelectedId}
            onChanged={refresh}
          />
          </div>
          <div className="min-h-0 xl:h-full">
            <PhoneFrame caption={flow === "buttons" ? "Page opened by \u201cTell us privately\u201d" : "What the client sees"} src={phoneSrc} reloadKey={reloadKey + (selected?.status === "Pending" || selected?.status === "Paid" ? 0 : 1000)} />
          </div>
          <div className="flex min-h-0 flex-col gap-5 xl:h-full">
            <div className="h-[300px] min-h-0 xl:h-auto xl:flex-[2]">
              <ClientsTable clients={data.clients} />
            </div>
            <div className="h-[520px] min-h-0 xl:h-auto xl:flex-[3]">
              <Escalations items={data.escalations} />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
