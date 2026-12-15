import { json, limited, parseBody } from "@/lib/api";
import { clientLinkMessage } from "@/lib/messages";
import { feedbackLink, findClient, newProjectId, noteSheets, noteWa, toPublicClient } from "@/lib/ops";
import { upsertClientRow } from "@/lib/sheets";
import { mutate } from "@/lib/store";
import { triggerSchema } from "@/lib/validation";
import { getWhatsApp } from "@/lib/whatsapp";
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
    const prepared = await mutate((s) => {
      const c = findClient(s, input.projectId);
      if (!c) return { error: "Client not found", code: 404 as const };
      if (c.status !== "Paid" && c.status !== "WhatsApp Link Sent") {
        return { error: "Invoice must be Paid before the link is sent", code: 409 as const };
      }
      c.status = "WhatsApp Link Sent";
      c.feedbackLink = feedbackLink(c.projectId, req);
      c.updatedAt = new Date().toISOString();
      return { client: { ...c } };
    });
    if ("error" in prepared) return json({ ok: false, error: prepared.error }, prepared.code);
    const client = prepared.client;

    const wa = getWhatsApp();
    const [waR, shR] = await Promise.allSettled([
      wa.sendClientLink({
        to: client.phone,
        clientName: client.name,
        service: client.service,
        link: client.feedbackLink,
      }),
      upsertClientRow(client),
    ]);
    const waRes = waR.status === "fulfilled" ? waR.value : { ok: false, error: "WhatsApp step crashed" };
    const shRes = shR.status === "fulfilled" ? shR.value : { ok: false, error: "Sheets step crashed" };

    const updated = await mutate((s) => {
      noteWa(s, waRes);
      noteSheets(s, shRes);
      const c = findClient(s, client.projectId);
      if (c) {
        c.waSent = waRes.ok;
        c.waNote = waRes.ok ? undefined : waRes.error;
        return { ...c };
      }
      return client;
    });

    return json({
      ok: true,
      client: toPublicClient(updated),
      whatsappSent: waRes.ok,
      whatsappNote: waRes.ok ? null : waRes.error ?? null,
      sheetsOk: shRes.ok,
      preview: {
        text: clientLinkMessage({ name: client.name, service: client.service, link: client.feedbackLink }),
        link: client.feedbackLink,
      },
    });
  } catch (e) {
    log.warn("trigger", `Unhandled: ${safeErr(e)}`);
    return json({ ok: false, error: "Something went wrong. Please try again." }, 500);
  }
}
