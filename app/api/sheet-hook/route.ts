import { createHash, timingSafeEqual } from "node:crypto";
import { z } from "zod";
import { json, limited, parseBody } from "@/lib/api";
import { env, log, safeErr } from "@/lib/env";
import { sendLinkFlow } from "@/lib/flow";
import { feedbackLink, findClient } from "@/lib/ops";
import { cleanText } from "@/lib/sanitize";
import { mutate } from "@/lib/store";
import { normalizePhone, parseOptIn, parseStatus } from "@/lib/sync";
import { projectIdSchema } from "@/lib/validation";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 30;

const hookSchema = z.object({
  secret: z.string().max(200),
  /** Header names of the columns the person actually edited (from the Apps Script trigger). */
  changed: z.array(z.string().max(60)).max(30).optional(),
  row: z.object({
    Project_ID: projectIdSchema,
    Client_Name: z.string().max(200).optional().default(""),
    WhatsApp_Number: z.union([z.string(), z.number()]).optional().default(""),
    Service_Delivered: z.string().max(200).optional().default(""),
    Invoice_Status: z.string().max(60).optional().default(""),
    Status_Updated_At: z.string().max(60).optional().default(""),
    WhatsApp_Opt_In: z.string().max(20).optional().default(""),
  }),
});

function secretMatches(given: string): boolean {
  const want = env.webhookSecret;
  if (!want) return false; // never accept an empty secret
  const a = createHash("sha256").update(given).digest();
  const b = createHash("sha256").update(want).digest();
  return timingSafeEqual(a, b);
}

/**
 * Called by the Apps Script onEdit trigger when someone edits a row in 1_Client_Deliveries.
 * Upserts the client and, when Invoice_Status becomes "Paid", runs the same
 * WhatsApp-link flow as the demo button.
 */
export async function POST(req: Request) {
  const rl = limited(req, "sheet-hook", 60);
  if (rl) return rl;
  const body = await parseBody(req, hookSchema);
  if (!body.ok) return body.res;
  if (!secretMatches(body.data.secret)) return json({ ok: false, error: "Unauthorized" }, 401);

  const row = body.data.row;
  const name = cleanText(row.Client_Name, 80);
  if (!name) return json({ ok: true, ignored: "no client name" });

  try {
    const phone = normalizePhone(String(row.WhatsApp_Number));
    // Only trust the sheet's status when that cell was edited; otherwise it may be stale
    // (for example the app has already moved it to "WhatsApp Link Sent").
    const changed = body.data.changed;
    const statusEdited = !changed || changed.includes("Invoice_Status");
    const status = statusEdited ? parseStatus(row.Invoice_Status) : null;
    const service = cleanText(row.Service_Delivered, 80) || "Custom Shopify Store";
    // Consent recorded in the sheet. An empty cell changes nothing (new rows start as not opted in).
    const optInCell = parseOptIn(row.WhatsApp_Opt_In);

    const result = await mutate((s) => {
      const existing = findClient(s, row.Project_ID);
      const prev = existing?.status;
      const prevOptIn = Boolean(existing?.optIn);
      if (!existing && s.clients.length >= 50) return { full: true as const };
      const c =
        existing ??
        (() => {
          const created = {
            projectId: row.Project_ID,
            name,
            phone,
            service,
            status: "Pending" as const,
            feedbackLink: feedbackLink(row.Project_ID, req),
            updatedAt: new Date().toISOString(),
            optIn: false,
          };
          s.clients.push(created);
          return created;
        })();
      c.name = name;
      c.service = service;
      if (phone) c.phone = phone;
      if (status) c.status = status;
      if (optInCell !== undefined) c.optIn = optInCell;
      c.updatedAt = new Date().toISOString();
      return {
        full: false as const,
        prev,
        now: c.status,
        hasPhone: Boolean(c.phone),
        optIn: Boolean(c.optIn),
        optInGranted: Boolean(c.optIn) && !prevOptIn,
      };
    });
    if (result.full) return json({ ok: false, error: "Client limit reached" }, 409);

    // Pending (or brand new) -> Paid in the sheet, or opt-in newly set to Yes on a Paid row: send the link.
    const becamePaid = result.now === "Paid" && (result.prev === undefined || result.prev === "Pending");
    const grantedWhilePaid = result.now === "Paid" && result.optInGranted;
    if (becamePaid || grantedWhilePaid) {
      if (!result.optIn) {
        return json({ ok: true, action: "not_sent", note: "Client has not opted in (WhatsApp_Opt_In must be Yes)." });
      }
      const r = await sendLinkFlow(row.Project_ID, req);
      return json({
        ok: true,
        action: r.ok ? "link_sent" : "not_sent",
        whatsappSent: r.ok ? r.whatsappSent : false,
        note: r.ok ? r.whatsappNote : r.error,
      });
    }
    return json({ ok: true, action: "updated" });
  } catch (e) {
    log.warn("sheet-hook", `Unhandled: ${safeErr(e)}`);
    return json({ ok: false, error: "Something went wrong." }, 500);
  }
}
