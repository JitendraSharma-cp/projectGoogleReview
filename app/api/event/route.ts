import { json, limited, parseBody } from "@/lib/api";
import { log, safeErr } from "@/lib/env";
import { analyzeEscalation } from "@/lib/gemini";
import { findClient, noteSheets, noteWa } from "@/lib/ops";
import { cleanChips, cleanText } from "@/lib/sanitize";
import { appendEscalationRow, upsertClientRow } from "@/lib/sheets";
import { mutate } from "@/lib/store";
import type { ClientRecord, EscalationRecord } from "@/lib/types";
import { eventSchema } from "@/lib/validation";
import { getWhatsApp } from "@/lib/whatsapp";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 45;

export async function POST(req: Request) {
  const rl = limited(req, "event", 20);
  if (rl) return rl;
  const body = await parseBody(req, eventSchema);
  if (!body.ok) return body.res;
  const ev = body.data;

  try {
    // ---- private_escalation (the private form is the only caller) ----
    const chips = cleanChips(ev.chips);
    const note = cleanText(ev.note, 300);
    if (!chips.length && !note) {
      return json({ ok: false, error: "Please select at least one topic or add a note." }, 400);
    }

    const base = await mutate((s) => {
      const c = findClient(s, ev.projectId);
      return c ? { ...c } : null;
    });
    if (!base) return json({ ok: false, error: "This link is not valid." }, 404);

    // Step 1: Gemini (never throws; falls back to rule-based)
    const ai = await analyzeEscalation({ clientName: base.name, service: base.service, chips, note });

    // Step 2: independent steps in parallel: founder WhatsApp alert + client row to Sheets
    const escalatedClient: ClientRecord = { ...base, status: "Issue Escalated", updatedAt: new Date().toISOString() };
    const [waR, rowR] = await Promise.allSettled([
      getWhatsApp().sendFounderAlert({
        clientName: base.name,
        projectId: base.projectId,
        urgency: ai.urgency,
        summary: ai.summary,
        suggestedReply: ai.suggestedReply,
      }),
      upsertClientRow(escalatedClient),
    ]);
    const waRes = waR.status === "fulfilled" ? waR.value : { ok: false, error: "WhatsApp step crashed" };
    const rowRes = rowR.status === "fulfilled" ? rowR.value : { ok: false, error: "Sheets step crashed" };

    const record: EscalationRecord = {
      id: `ESC-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
      timestamp: new Date().toISOString(),
      projectId: base.projectId,
      clientName: base.name,
      phone: base.phone,
      chips,
      note,
      summary: ai.summary,
      urgency: ai.urgency,
      suggestedReply: ai.suggestedReply,
      clientAck: ai.clientAck,
      aiSource: ai.source,
      aiModel: ai.model,
      founderAlertSent: waRes.ok,
      founderAlertError: waRes.ok ? undefined : waRes.error,
    };

    // Step 3: escalation row to Sheets (needs the alert result) + save state, in parallel
    const [escR, saveR] = await Promise.allSettled([
      appendEscalationRow(record),
      mutate((s) => {
        const c = findClient(s, base.projectId);
        if (c) {
          c.status = "Issue Escalated";
          c.updatedAt = escalatedClient.updatedAt;
        }
        noteWa(s, waRes);
        noteSheets(s, rowRes);
        s.runtime.gemini = {
          lastModel: ai.model,
          lastSource: ai.source,
          lastError: ai.error,
          lastAt: new Date().toISOString(),
        };
        s.escalations.push(record);
        if (s.escalations.length > 100) s.escalations.shift();
      }),
    ]);
    const escRes = escR.status === "fulfilled" ? escR.value : { ok: false, error: "Sheets step crashed" };
    record.sheetsOk = escRes.ok && rowRes.ok;
    await mutate((s) => {
      noteSheets(s, escRes);
      const stored = s.escalations.find((e) => e.id === record.id);
      if (stored) stored.sheetsOk = record.sheetsOk;
    }).catch(() => undefined);

    return json({
      ok: true,
      founderAlertSent: waRes.ok,
      steps: {
        ai: ai.source,
        whatsapp: waRes.ok,
        sheets: record.sheetsOk === true,
        saved: saveR.status === "fulfilled",
      },
    });
  } catch (e) {
    log.warn("event", `Unhandled: ${safeErr(e)}`);
    return json({ ok: false, error: "Something went wrong. Please try again." }, 500);
  }
}
