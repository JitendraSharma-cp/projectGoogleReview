import { json, limited, parseBody } from "@/lib/api";
import { sendLinkFlow } from "@/lib/flow";
import { feedbackLink, findClient, newProjectId, noteSheets, toPublicClient } from "@/lib/ops";
import { upsertClientRow } from "@/lib/sheets";
import { mutate } from "@/lib/store";
import { triggerSchema } from "@/lib/validation";
import { cleanText } from "@/lib/sanitize";
import { log, safeErr } from "@/lib/env";
import type { ClientRecord } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 30;

export async function POST(req: Request) {
  const rl = limited(req, "trigger", 40);
  if (rl) return rl;
  const body = await parseBody(req, triggerSchema);
  if (!body.ok) return body.res;
  const input = body.data;

  try {
    if (input.action === "create_client") {
      const client = await mutate((s) => {
        if (s.clients.length >= 50) return null;
        const projectId = newProjectId(s);
        const c: ClientRecord = {
          projectId,
          name: cleanText(input.name, 80),
          phone: input.phone,
          service: input.service,
          status: input.invoiceStatus,
          feedbackLink: feedbackLink(projectId, req),
          updatedAt: new Date().toISOString(),
          optIn: input.optIn,
        };
        s.clients.push(c);
        return c;
      });
      if (!client) return json({ ok: false, error: "Client limit reached. Use Reset Demo." }, 409);
      const sh = await upsertClientRow(client);
      await mutate((s) => noteSheets(s, sh));
      return json({ ok: true, client: toPublicClient(client), sheetsOk: sh.ok });
    }

    if (input.action === "mark_paid") {
      const client = await mutate((s) => {
        const c = findClient(s, input.projectId);
        if (!c) return null;
        if (c.status === "Pending") {
          c.status = "Paid";
          c.feedbackLink = feedbackLink(c.projectId, req);
          c.updatedAt = new Date().toISOString();
        }
        return { ...c };
      });
      if (!client) return json({ ok: false, error: "Client not found" }, 404);
      const sh = await upsertClientRow(client);
      await mutate((s) => noteSheets(s, sh));
      return json({ ok: true, client: toPublicClient(client), sheetsOk: sh.ok });
    }

    // send_link
    const r = await sendLinkFlow(input.projectId, req);
    if (!r.ok) return json({ ok: false, error: r.error }, r.code);
    return json({
      ok: true,
      client: toPublicClient(r.client),
      whatsappSent: r.whatsappSent,
      whatsappNote: r.whatsappNote,
      sheetsOk: r.sheetsOk,
      preview: r.preview,
    });
  } catch (e) {
    log.warn("trigger", `Unhandled: ${safeErr(e)}`);
    return json({ ok: false, error: "Something went wrong. Please try again." }, 500);
  }
}
