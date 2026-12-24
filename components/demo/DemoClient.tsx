"use client";

import { useCallback, useEffect, useState } from "react";
import type { IntegrationStatusItem, PublicClient, PublicEscalation, PublicPmsEvent } from "@/lib/types";
import DemoNav from "./DemoNav";
import IntegrationPanel from "./IntegrationPanel";
import PhoneFrame from "./PhoneFrame";
import PmsPanel from "./PmsPanel";
import Simulator from "./Simulator";
import { ClientsTable, Escalations } from "./Tables";

interface StateResponse {
  ok: boolean;
  demoMode: boolean;
  appUrl: string;
  clients: PublicClient[];
  escalations: PublicEscalation[];
  integrations: IntegrationStatusItem[];
  pmsEvents: PublicPmsEvent[];
  pmsSecretSet: boolean;
}

export default function DemoClient({ delaySeconds }: { delaySeconds: number }) {
  const [data, setData] = useState<StateResponse | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [offline, setOffline] = useState(false);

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

  // Default selection: first client.
  useEffect(() => {
    if (!selectedId && data?.clients.length) setSelectedId(data.clients[0].projectId);
  }, [data, selectedId]);

  const selected = data?.clients.find((c) => c.projectId === selectedId);
  // The page behind the "Tell us privately" button: the private form only.
  const phoneSrc = selected ? `/p/${encodeURIComponent(selected.projectId)}?embed=1` : null;

  return (
    <div className="flex flex-col gap-4 xl:h-[calc(100vh-2.5rem)]">
      <DemoNav
        active="demo"
        autoSync
        offline={offline}
        onChanged={refresh}
        onReset={() => {
          setSelectedId(null);
          setReloadKey((k) => k + 1);
        }}
      />

      {data && <IntegrationPanel items={data.integrations} demoMode={data.demoMode} />}

      {data && (
        <PmsPanel appUrl={data.appUrl} secretSet={data.pmsSecretSet} events={data.pmsEvents ?? []} onChanged={refresh} />
      )}

      {!data ? (
        <p className="py-10 text-center text-sm text-slate-500">Loading...</p>
      ) : (
        <div className="grid gap-6 xl:min-h-0 xl:flex-1 xl:grid-cols-[330px_330px_minmax(0,1fr)] xl:grid-rows-1">
          <div className="h-[560px] min-h-0 xl:h-full">
          <Simulator
            clients={data.clients}
            delaySeconds={delaySeconds}
            appUrl={data.appUrl}
            selectedId={selectedId}
            onSelect={setSelectedId}
            onChanged={refresh}
          />
          </div>
          <div className="min-h-0 xl:h-full">
            <PhoneFrame src={phoneSrc} reloadKey={reloadKey + (selected?.status === "Pending" || selected?.status === "Paid" ? 0 : 1000)} />
          </div>
          <div className="scroll-thin flex min-h-0 flex-col gap-5 xl:h-full xl:overflow-y-auto">
            <div className="h-[420px] shrink-0">
              <ClientsTable clients={data.clients} />
            </div>
            <div className="h-[520px] min-h-0 xl:h-auto xl:min-h-[320px] xl:flex-1">
              <Escalations items={data.escalations} />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
