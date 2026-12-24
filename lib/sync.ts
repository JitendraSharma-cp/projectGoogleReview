import { feedbackLink } from "./ops";
import { cleanChips, cleanText } from "./sanitize";
import { isPmsProject } from "./seed";
import type { SheetRow } from "./sheets";
import { STATUSES, type ClientRecord, type ClientStatus, type DemoState, type EscalationRecord } from "./types";

export interface MergeReport {
  clientsAdded: number;
  clientsUpdated: number;
  escalationsAdded: number;
  skipped: number;
  /** app-side clients that are missing or newer than the sheet and should be pushed */
  pushClients: ClientRecord[];
  /** escalations that never reached the sheet */
  pushEscalations: EscalationRecord[];
}

const PHONE_RE = /^91\d{10}$/;
const ID_RE = /^[A-Za-z0-9_-]{1,40}$/;

const cell = (row: SheetRow, key: string, max: number) => cleanText(row[key], max);

export function parseStatus(v: string): ClientStatus | null {
  const hit = STATUSES.find((s) => s.toLowerCase() === v.trim().toLowerCase());
  return hit ?? null;
}

/** Sheet cell -> consent flag. undefined when the cell is empty (column missing or not filled in). */
export function parseOptIn(v: string | undefined): boolean | undefined {
  const t = String(v ?? "").trim().toLowerCase();
  if (!t) return undefined;
  return t === "yes" || t === "y" || t === "true" || t === "1";
}

export function normalizePhone(v: string): string {
  const d = String(v ?? "").replace(/\D/g, "");
  return PHONE_RE.test(d) ? d : "";
}

function ts(v: string | undefined): number {
  const n = v ? Date.parse(v) : NaN;
  return Number.isFinite(n) ? n : NaN;
}

/** Sheet cell -> ISO time, or undefined when empty or unreadable. */
function isoCell(v: string | undefined): string | undefined {
  const n = ts(v);
  return Number.isNaN(n) ? undefined : new Date(n).toISOString();
}

/** Merge sheet rows into state (mutates state). Newer Status_Updated_At wins; ties keep the app copy. */
export function mergeFromSheet(
  state: DemoState,
  clientRows: SheetRow[],
  escalationRows: SheetRow[],
  req?: Request,
): MergeReport {
  const report: MergeReport = {
    clientsAdded: 0,
    clientsUpdated: 0,
    escalationsAdded: 0,
    skipped: 0,
    pushClients: [],
    pushEscalations: [],
  };
  const seenIds = new Set<string>();

  for (const row of clientRows) {
    const projectId = cell(row, "Project_ID", 40);
    const name = cell(row, "Client_Name", 80);
    if (!ID_RE.test(projectId) || !name) {
      report.skipped++;
      continue;
    }
    seenIds.add(projectId);
    const sheetStatus = parseStatus(cell(row, "Invoice_Status", 40)) ?? "Pending";
    const sheetPhone = normalizePhone(row.WhatsApp_Number);
    const sheetService = cell(row, "Service_Delivered", 80) || "Custom Shopify Store";
    const sheetTs = ts(row.Status_Updated_At);
    const sheetOptIn = parseOptIn(row.WhatsApp_Opt_In);
    const existing = state.clients.find((c) => c.projectId === projectId);
    const sheetGoogle = isoCell(row.Google_Opened_At);
    const sheetPrivate = isoCell(row.Private_Opened_At);

    if (!existing) {
      if (state.clients.length >= 50) {
        report.skipped++;
        continue;
      }
      state.clients.push({
        projectId,
        name,
        phone: sheetPhone,
        service: sheetService,
        status: sheetStatus,
        feedbackLink: feedbackLink(projectId, req),
        updatedAt: Number.isNaN(sheetTs) ? new Date().toISOString() : new Date(sheetTs).toISOString(),
        optIn: sheetOptIn ?? false,
        googleOpenedAt: sheetGoogle,
        privateOpenedAt: sheetPrivate,
      });
      report.clientsAdded++;
      continue;
    }

    // Open times are only ever set once, so whichever side has one fills the other.
    existing.googleOpenedAt ??= sheetGoogle;
    existing.privateOpenedAt ??= sheetPrivate;
    const opensMissing = Boolean(
      (existing.googleOpenedAt && !sheetGoogle) || (existing.privateOpenedAt && !sheetPrivate),
    );

    const appTs = ts(existing.updatedAt);
    const sheetWins = !Number.isNaN(sheetTs) && (Number.isNaN(appTs) || sheetTs > appTs);
    const differs =
      existing.name !== name ||
      existing.service !== sheetService ||
      existing.status !== sheetStatus ||
      (sheetPhone !== "" && existing.phone !== sheetPhone) ||
      (sheetOptIn !== undefined && Boolean(existing.optIn) !== sheetOptIn);
    if (!differs) {
      if (opensMissing) report.pushClients.push({ ...existing });
      continue;
    }
    if (sheetWins) {
      existing.name = name;
      existing.service = sheetService;
      existing.status = sheetStatus;
      if (sheetPhone) existing.phone = sheetPhone;
      if (sheetOptIn !== undefined) existing.optIn = sheetOptIn;
      existing.updatedAt = new Date(sheetTs).toISOString();
      report.clientsUpdated++;
    } else {
      report.pushClients.push({ ...existing });
    }
  }

  // App-only clients go to the sheet.
  for (const c of state.clients) {
    if (!seenIds.has(c.projectId) && !report.pushClients.some((p) => p.projectId === c.projectId)) {
      report.pushClients.push({ ...c });
    }
  }

  // Escalations: key = timestamp + project id.
  const key = (t: string, p: string) => `${Date.parse(t) || t}|${p}`;
  const known = new Set(state.escalations.map((e) => key(e.timestamp, e.projectId)));
  const sheetKeys = new Set<string>();
  for (const row of escalationRows) {
    const projectId = cell(row, "Project_ID", 40);
    const timestamp = cell(row, "Timestamp", 40);
    if (!ID_RE.test(projectId) || !timestamp) {
      report.skipped++;
      continue;
    }
    const k = key(timestamp, projectId);
    sheetKeys.add(k);
    if (known.has(k)) continue;
    const urgency = cell(row, "Urgency", 10).toLowerCase();
    const chips = cleanChips(
      String(row.Issue_Chips ?? "")
        .split(";")
        .map((s) => s.trim()),
    );
    state.escalations.push({
      id: `SHEET-${Date.parse(timestamp) || Date.now()}-${projectId}`,
      timestamp: Number.isNaN(Date.parse(timestamp)) ? new Date().toISOString() : new Date(timestamp).toISOString(),
      projectId,
      clientName: cell(row, "Client_Name", 80) || "Unknown",
      phone: normalizePhone(row.WhatsApp_Number),
      chips,
      note: cell(row, "Note", 300),
      summary: cell(row, "AI_Summary", 400) || "(no summary in sheet)",
      urgency: urgency === "high" || urgency === "medium" ? urgency : "low",
      suggestedReply: cell(row, "Suggested_Reply", 800),
      clientAck: "",
      aiSource: "sheet",
      aiModel: "imported from sheet",
      founderAlertSent: /^y/i.test(cell(row, "Founder_Alert_Sent", 5)),
      sheetsOk: true,
    });
    known.add(k);
    report.escalationsAdded++;
  }
  // PMS webhook records are never written to the sheet.
  report.pushClients = report.pushClients.filter((c) => !isPmsProject(c.projectId));

  state.escalations.sort((a, b) => Date.parse(a.timestamp) - Date.parse(b.timestamp));
  if (state.escalations.length > 100) state.escalations.splice(0, state.escalations.length - 100);

  for (const e of state.escalations) {
    if (!isPmsProject(e.projectId) && e.aiSource !== "sheet" && e.sheetsOk === false && !sheetKeys.has(key(e.timestamp, e.projectId))) {
      report.pushEscalations.push({ ...e });
    }
  }
  return report;
}
