"use client";

import { useCallback, useEffect, useState } from "react";
import { Loader2, RefreshCw, RotateCcw } from "lucide-react";
import type { IntegrationStatusItem, PublicClient, PublicEscalation } from "@/lib/types";
import IntegrationPanel from "./IntegrationPanel";
import PhoneFrame from "./PhoneFrame";
import Simulator from "./Simulator";
import { ClientsTable, Escalations } from "./Tables";

interface StateResponse {
  ok: boolean;
  demoMode: boolean;
  appUrl: string;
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
  const phoneSrc = selected ? `/?projectId=${encodeURIComponent(selected.projectId)}&embed=1` : null;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Client Feedback &amp; Private Escalation Engine</h1>
          <p className="text-sm text-slate-600">Presenter control center · all data is fictional</p>
        </div>
        <div className="flex items-center gap-2">
          {offline && <span className="rounded-full bg-amber-100 px-2 py-1 text-xs font-semibold text-amber-900">Reconnecting...</span>}
          <button
            type="button"
            onClick={() => void syncSheet(false)}
            disabled={syncing}
            className="flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-slate-800 hover:bg-slate-100 disabled:opacity-50"
          >
            {syncing ? <Loader2 size={16} className="animate-spin" aria-hidden /> : <RefreshCw size={16} aria-hidden />}
            Sync from Sheet
          </button>
          <button
            type="button"
            onClick={reset}
            disabled={resetting}
            className="flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-slate-800 hover:bg-slate-100 disabled:opacity-50"
          >
            {resetting ? <Loader2 size={16} className="animate-spin" aria-hidden /> : <RotateCcw size={16} aria-hidden />}
            Reset Demo
          </button>
        </div>
      </div>

      {syncMsg && (
        <p role="status" className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700">
          {syncMsg}
        </p>
      )}

      {data && <IntegrationPanel items={data.integrations} demoMode={data.demoMode} />}

      {!data ? (
        <p className="py-10 text-center text-sm text-slate-500">Loading...</p>
      ) : (
        <div className="grid gap-6 xl:grid-cols-[340px_360px_minmax(0,1fr)]">
          <Simulator
            clients={data.clients}
            delaySeconds={delaySeconds}
            appUrl={data.appUrl}
            selectedId={selectedId}
            onSelect={setSelectedId}
            onChanged={refresh}
          />
          <PhoneFrame src={phoneSrc} reloadKey={reloadKey} />
          <div className="space-y-4">
            <ClientsTable clients={data.clients} />
            <Escalations items={data.escalations} />
          </div>
        </div>
      )}
    </div>
  );
}
