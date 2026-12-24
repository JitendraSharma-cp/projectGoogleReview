import { env, log, safeErr } from "./env";
import { isPmsProject } from "./seed";
import type { ClientRecord, EscalationRecord } from "./types";

export type SheetRow = Record<string, string>;

export interface SheetsResult {
  ok: boolean;
  skipped?: boolean;
  error?: string;
  rows?: SheetRow[];
}

async function callWebApp(body: Record<string, unknown>): Promise<SheetsResult> {
  const url = env.sheetsUrl;
  if (!url) return { ok: false, skipped: true, error: "GOOGLE_SHEETS_WEBAPP_URL not set" };
  if (!/^https:\/\/script\.google(usercontent)?\.com\//.test(url)) {
    const error = "GOOGLE_SHEETS_WEBAPP_URL should be the https://script.google.com/.../exec URL";
    log.warn("sheets", error);
    return { ok: false, error };
  }
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 12000);
  try {
    // Apps Script cannot read custom headers, so the shared secret travels in the JSON body.
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify({ secret: env.webhookSecret, ...body }),
      redirect: "follow",
      signal: ctrl.signal,
      cache: "no-store",
    });
    const text = await res.text();
    let json: { ok?: boolean; error?: string; rows?: unknown } | null = null;
    try {
      json = JSON.parse(text);
    } catch {
      /* not JSON */
    }
    if (!json) {
      const error =
        "Apps Script did not return JSON. Check the deployment: Execute as Me, Access Anyone, and use the /exec URL.";
      log.warn("sheets", error);
      return { ok: false, error };
    }
    if (!json.ok) {
      const error = `Apps Script rejected the request: ${String(json.error ?? "unknown").slice(0, 120)}`;
      log.warn("sheets", error);
      return { ok: false, error };
    }
    const rows = Array.isArray(json.rows) ? (json.rows as SheetRow[]) : undefined;
    return { ok: true, rows };
  } catch (e) {
    const error =
      e instanceof Error && e.name === "AbortError" ? "Sheets request timed out." : `Sheets error: ${safeErr(e)}`;
    log.warn("sheets", error);
    return { ok: false, error };
  } finally {
    clearTimeout(timer);
  }
}

export function clientToRow(c: ClientRecord): SheetRow {
  return {
    Project_ID: c.projectId,
    Client_Name: c.name,
    WhatsApp_Number: c.phone,
    Service_Delivered: c.service,
    Invoice_Status: c.status,
    Feedback_Link: c.feedbackLink,
    Status_Updated_At: c.updatedAt,
    WhatsApp_Opt_In: c.optIn ? "Yes" : "No",
    Google_Opened_At: c.googleOpenedAt ?? "",
    Private_Opened_At: c.privateOpenedAt ?? "",
  };
}

export function escalationToRow(e: EscalationRecord): SheetRow {
  return {
    Timestamp: e.timestamp,
    Project_ID: e.projectId,
    Client_Name: e.clientName,
    WhatsApp_Number: e.phone,
    Issue_Chips: e.chips.join("; "),
    Note: e.note,
    AI_Summary: e.summary,
    Urgency: e.urgency,
    Suggested_Reply: e.suggestedReply,
    Founder_Alert_Sent: e.founderAlertSent ? "Yes" : "No",
  };
}

/** PMS webhook records stay out of the sheet: reported as skipped, not as a failure. */
const PMS_SKIPPED: SheetsResult = { ok: true, skipped: true };

export function upsertClientRow(c: ClientRecord): Promise<SheetsResult> {
  if (isPmsProject(c.projectId)) return Promise.resolve(PMS_SKIPPED);
  return callWebApp({ action: "upsert_client", row: clientToRow(c) });
}

export function appendEscalationRow(e: EscalationRecord): Promise<SheetsResult> {
  if (isPmsProject(e.projectId)) return Promise.resolve(PMS_SKIPPED);
  return callWebApp({ action: "append_escalation", row: escalationToRow(e) });
}

// ---- daily stats (3_Daily_Stats tab) ----

export type StatField = "Messages_Sent" | "Google_Opened";

/** Calendar date in India, YYYY-MM-DD. */
export const statDate = (d = new Date()) => d.toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });

/** Adds 1 to today's counter. PMS webhook records are not counted. */
export function bumpStat(projectId: string, field: StatField): Promise<SheetsResult> {
  if (isPmsProject(projectId)) return Promise.resolve(PMS_SKIPPED);
  return callWebApp({ action: "bump_stat", date: statDate(), field });
}

export function setReviewTotal(date: string, total: number): Promise<SheetsResult> {
  return callWebApp({ action: "set_review_total", date, total });
}

export function listStatRows(): Promise<SheetsResult> {
  return callWebApp({ action: "list_stats" });
}

// ---- two-way sync helpers ----

export function listClientRows(): Promise<SheetsResult> {
  return callWebApp({ action: "list_clients" });
}

export function listEscalationRows(): Promise<SheetsResult> {
  return callWebApp({ action: "list_escalations" });
}

export function upsertClientRows(clients: ClientRecord[]): Promise<SheetsResult> {
  return callWebApp({ action: "upsert_clients", rows: clients.map(clientToRow) });
}

export function appendEscalationRows(items: EscalationRecord[]): Promise<SheetsResult> {
  return callWebApp({ action: "append_escalations", rows: items.map(escalationToRow) });
}

/** Clears both tabs (keeps headers) and writes the given clients. Used by Reset Demo. */
export function resetSheets(clients: ClientRecord[]): Promise<SheetsResult> {
  return callWebApp({ action: "reset_sheets", rows: clients.map(clientToRow) });
}
