import { json, limited } from "@/lib/api";
import { appUrlFor, env } from "@/lib/env";
import { integrationStatus } from "@/lib/integrations";
import { toPublicClient, toPublicEscalation } from "@/lib/ops";
import { loadState } from "@/lib/store";
import { redisConfigured } from "@/lib/store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const rl = limited(req, "state", 120);
  if (rl) return rl;
  const state = await loadState();
  const integrations = integrationStatus(state);
  const demoMode = !(
    redisConfigured() ||
    env.sheetsUrl ||
    env.geminiKey ||
    (env.waPhoneNumberId && env.waToken)
  );
  return json({
    ok: true,
    demoMode,
    appUrl: appUrlFor(req),
    clients: state.clients.map(toPublicClient),
    escalations: [...state.escalations].reverse().map(toPublicEscalation),
    pmsEvents: [...state.pmsEvents].reverse().slice(0, 20).map(({ dedupeKey: _k, ...e }) => e),
    pmsSecretSet: Boolean(env.webhookSecret),
    integrations,
  });
}
