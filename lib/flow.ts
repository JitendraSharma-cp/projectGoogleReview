import { clientFlow } from "./env";
import { clientButtonsBody, clientLinkMessage } from "./messages";
import { feedbackLink, findClient, noteSheets, noteWa, privateLink, reviewLink } from "./ops";
import { upsertClientRow } from "./sheets";
import { mutate } from "./store";
import type { ClientRecord } from "./types";
import { getWhatsApp } from "./whatsapp";

export type SendLinkOutcome =
  | { ok: false; error: string; code: 404 | 409 }
  | {
      ok: true;
      client: ClientRecord;
      whatsappSent: boolean;
      whatsappNote: string | null;
      sheetsOk: boolean;
      preview: {
        flow: "buttons" | "link";
        text: string;
        /** legacy flow: the single link in the message */
        link: string;
        /** buttons flow: the two button targets */
        reviewLink: string;
        privateLink: string;
      };
    };

/**
 * Paid -> "WhatsApp Link Sent": send the WhatsApp message and write the new status to Sheets.
 * Shared by the demo UI (/api/trigger) and by edits made directly in the sheet (/api/sheet-hook).
 */
export async function sendLinkFlow(projectId: string, req?: Request): Promise<SendLinkOutcome> {
  const prepared = await mutate((s) => {
    const c = findClient(s, projectId);
    if (!c) return { error: "Client not found", code: 404 as const };
    if (!c.optIn) {
      return { error: "This client has not opted in to WhatsApp messages, so nothing was sent.", code: 409 as const };
    }
    if (c.status !== "Paid" && c.status !== "WhatsApp Link Sent") {
      return { error: "Invoice must be Paid before the link is sent", code: 409 as const };
    }
    c.status = "WhatsApp Link Sent";
    c.feedbackLink = feedbackLink(c.projectId, req);
    c.updatedAt = new Date().toISOString();
    return { client: { ...c } };
  });
  if (!prepared.client) return { ok: false, error: prepared.error ?? "Client not found", code: prepared.code ?? 404 };
  const client = prepared.client;

  const [waR, shR] = await Promise.allSettled([
    getWhatsApp().sendClientLink({
      to: client.phone,
      clientName: client.name,
      service: client.service,
      link: client.feedbackLink,
      projectId: client.projectId,
      reviewLink: reviewLink(client.projectId, req),
      privateLink: privateLink(client.projectId, req),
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

  return {
    ok: true,
    client: updated,
    whatsappSent: waRes.ok,
    whatsappNote: waRes.ok ? null : waRes.error ?? null,
    sheetsOk: shRes.ok,
    preview: {
      flow: clientFlow(),
      text:
        clientFlow() === "buttons"
          ? clientButtonsBody({ name: client.name, service: client.service })
          : clientLinkMessage({ name: client.name, service: client.service, link: client.feedbackLink }),
      link: client.feedbackLink,
      reviewLink: reviewLink(client.projectId, req),
      privateLink: privateLink(client.projectId, req),
    },
  };
}
