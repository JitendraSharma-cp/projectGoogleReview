import { json, limited, parseBody } from "@/lib/api";
import { env, log, safeErr } from "@/lib/env";
import { noteSheets } from "@/lib/ops";
import { appendEscalationRows, listClientRows, listEscalationRows, upsertClientRows } from "@/lib/sheets";
import { mutate } from "@/lib/store";
import { mergeFromSheet } from "@/lib/sync";
import { emptyBodySchema } from "@/lib/validation";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 30;

/** Two-way merge between the app state and the Google Sheet. Newer Status_Updated_At wins. */
export async function POST(req: Request) {
  const rl = limited(req, "sync", 10);
  if (rl) return rl;
  const body = await parseBody(req, emptyBodySchema);
  if (!body.ok) return body.res;

  if (!env.sheetsUrl) {
    return json({ ok: false, skipped: true, error: "Google Sheets is not configured (GOOGLE_SHEETS_WEBAPP_URL)." });
  }

  try {
    const [c, e] = await Promise.all([listClientRows(), listEscalationRows()]);
    if (!c.ok || !e.ok) {
      const error = c.error ?? e.error ?? "Could not read the sheet.";
      await mutate((s) => noteSheets(s, { ok: false, error }));
      return json({ ok: false, error });
    }

    const report = await mutate((s) => mergeFromSheet(s, c.rows ?? [], e.rows ?? [], req));

    // Push app-side changes back (batched: one Apps Script call each).
    const [pc, pe] = await Promise.all([
      report.pushClients.length ? upsertClientRows(report.pushClients) : Promise.resolve({ ok: true }),
      report.pushEscalations.length ? appendEscalationRows(report.pushEscalations) : Promise.resolve({ ok: true }),
    ]);
    await mutate((s) => {
      noteSheets(s, { ok: pc.ok && pe.ok, error: pc.ok && pe.ok ? undefined : "Push to sheet failed" });
      if (pe.ok) {
        for (const p of report.pushEscalations) {
          const stored = s.escalations.find((x) => x.id === p.id);
          if (stored) stored.sheetsOk = true;
        }
      }
    });

    return json({
      ok: true,
      added: report.clientsAdded,
      updated: report.clientsUpdated,
      escalationsAdded: report.escalationsAdded,
      pushedToSheet: pc.ok ? report.pushClients.length : 0,
      skipped: report.skipped,
      pushError: pc.ok && pe.ok ? null : "Some app changes could not be written to the sheet.",
    });
  } catch (err) {
    log.warn("sync", `Unhandled: ${safeErr(err)}`);
    return json({ ok: false, error: "Sync failed. Please try again." }, 500);
  }
}
