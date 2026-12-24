import { createHash, timingSafeEqual } from "node:crypto";
import { env, log, safeErr } from "./env";
import { sendLinkFlow } from "./flow";
import { feedbackLink } from "./ops";
import { cleanText, maskPhone } from "./sanitize";
import { nextPmsProjectId } from "./seed";
import { mutate } from "./store";
import type { ClientRecord, PmsEventRecord, PmsOutcome } from "./types";

/**
 * PMS bridge: turns a call from the PMS (pms.creatpix.com) into the same flow the demo button runs.
 *
 * The real PMS payload is not known yet, so field names are matched loosely (see the alias lists
 * below). When the PMS team sends their sample JSON, only these alias lists need to change.
 *
 * Expected shape (our assumption, also what the demo's "sample event" button sends):
 *   { "event": "invoice.paid", "event_id": "INV-2043", "client_name": "Ananya Desai",
 *     "whatsapp_number": "919876543210", "project_name": "Custom Shopify Store",
 *     "timestamp": "2026-12-21T10:42:00Z" }
 */

type Obj = Record<string, unknown>;

const EVENT_ID_KEYS = ["event_id", "eventId", "invoice_id", "invoiceId", "invoice_number", "invoiceNumber", "project_id", "projectId", "reference", "uuid", "id"];
const NAME_KEYS = ["client_name", "clientName", "customer_name", "customerName", "client.name", "customer.name", "name"];
const PHONE_KEYS = ["whatsapp_number", "whatsappNumber", "whatsapp", "client.whatsapp", "client.phone", "customer.phone", "phone", "mobile", "contact_number", "contactNumber"];
const SERVICE_KEYS = ["project_name", "projectName", "service_name", "serviceName", "service", "project.name", "project", "title"];
const TRIGGER_KEYS = ["event", "event_type", "eventType", "type", "status", "invoice_status", "invoiceStatus", "project_status", "projectStatus"];
/** An event/status value that means "paid or delivered". If the PMS sends none of these fields, every call counts. */
const TRIGGER_RE = /paid|deliver|complet|done|success|settled|closed/i;

const isObj = (v: unknown): v is Obj => typeof v === "object" && v !== null && !Array.isArray(v);

function get(o: Obj, path: string): unknown {
  return path.split(".").reduce<unknown>((a, k) => (isObj(a) ? a[k] : undefined), o);
}

function scalar(v: unknown): string {
  if (typeof v === "string") return v.trim();
  if (typeof v === "number" && Number.isFinite(v)) return String(v);
  return "";
}

function pick(roots: Obj[], paths: string[]): string {
  for (const r of roots) for (const p of paths) {
    const v = scalar(get(r, p));
    if (v) return v;
  }
  return "";
}

/** Indian WhatsApp number as 91XXXXXXXXXX, or "" if it cannot be read as one. */
export function toWhatsAppNumber(v: string): string {
  let d = String(v ?? "").replace(/\D/g, "");
  if (d.startsWith("00")) d = d.slice(2);
  if (d.length === 10) d = "91" + d;
  else if (d.length === 11 && d.startsWith("0")) d = "91" + d.slice(1);
  return /^91\d{10}$/.test(d) ? d : "";
}

export interface PmsFields {
  eventId: string;
  name: string;
  phone: string;
  rawPhoneGiven: boolean;
  service: string;
  triggers: boolean;
  eventLabel: string;
}

export function extractPmsFields(raw: unknown): PmsFields {
  const top: Obj = isObj(raw) ? raw : {};
  const roots = [top, top.data, top.payload, top.body, top.object].filter(isObj);
  const labels: string[] = [];
  for (const r of roots) for (const k of TRIGGER_KEYS) {
    const v = scalar(get(r, k));
    if (v) labels.push(v);
  }
  const rawPhone = pick(roots, PHONE_KEYS);
  return {
    eventId: cleanText(pick(roots, EVENT_ID_KEYS), 60),
    name: cleanText(pick(roots, NAME_KEYS), 80),
    phone: toWhatsAppNumber(rawPhone),
    rawPhoneGiven: Boolean(rawPhone),
    service: cleanText(pick(roots, SERVICE_KEYS), 80),
    triggers: labels.length === 0 || labels.some((l) => TRIGGER_RE.test(l)),
    eventLabel: labels.join(", ").slice(0, 80),
  };
}

/** Constant-time check of the shared secret (header, bearer token, or ?secret=). */
export function pmsSecretOk(req: Request): boolean {
  const want = env.webhookSecret;
  if (!want) return false; // never accept an empty secret
  const auth = req.headers.get("authorization") ?? "";
  const bearer = /^Bearer\s+(.+)$/i.exec(auth)?.[1] ?? "";
  let query = "";
  try {
    query = new URL(req.url).searchParams.get("secret") ?? "";
  } catch {
    /* ignore */
  }
  const given =
    req.headers.get("x-webhook-secret") || req.headers.get("x-pms-secret") || bearer || query || "";
  const a = createHash("sha256").update(given).digest();
  const b = createHash("sha256").update(want).digest();
  return timingSafeEqual(a, b);
}

export interface PmsResult {
  status: number;
  body: Record<string, unknown>;
}

const MAX_EVENTS = 100;
const NO_ID_DEDUPE_MS = 10 * 60_000;

function pushEvent(events: PmsEventRecord[], e: PmsEventRecord) {
  events.push(e);
  while (events.length > MAX_EVENTS) events.shift();
}

/** Handle one PMS call: validate, ignore duplicates, create the client as Paid, send the WhatsApp link. */
export async function handlePmsEvent(raw: unknown, req: Request, source: "pms" | "sample"): Promise<PmsResult> {
  const f = extractPmsFields(raw);
  const id = `PMS-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
  const now = new Date().toISOString();
  const service = f.service || "Project";
  const dedupeKey = f.eventId || `${f.phone}|${service}`;
  const base: PmsEventRecord = {
    id,
    receivedAt: now,
    source,
    eventId: f.eventId,
    dedupeKey,
    clientName: f.name || "(no name)",
    phoneMasked: f.phone ? maskPhone(f.phone) : f.rawPhoneGiven ? "invalid" : "—",
    service,
    outcome: "processing",
    note: "",
  };
  const record = (outcome: PmsOutcome, note: string, extra?: Partial<PmsEventRecord>) =>
    mutate((s) => pushEvent(s.pmsEvents, { ...base, ...extra, outcome, note }));

  try {
    if (!f.triggers) {
      await record("ignored", `Ignored: "${f.eventLabel}" is not a paid or delivered event.`);
      return { status: 200, body: { ok: true, action: "ignored", reason: "event is not paid/delivered" } };
    }
    if (!f.name) {
      await record("invalid", "Rejected: no client name found in the payload.");
      return { status: 422, body: { ok: false, error: "client name missing" } };
    }
    if (!f.phone) {
      await record(
        "invalid",
        f.rawPhoneGiven
          ? "Rejected: WhatsApp number is not a valid India number (needs 91 + 10 digits)."
          : "Rejected: no WhatsApp number found in the payload.",
      );
      return { status: 422, body: { ok: false, error: "valid WhatsApp number (91XXXXXXXXXX) missing" } };
    }

    // One step: duplicate check, then create the client (already Paid) and log the event as processing.
    const created = await mutate((s) => {
      const dup = s.pmsEvents.find(
        (e) =>
          e.dedupeKey === dedupeKey &&
          ["processing", "sent", "preview"].includes(e.outcome) &&
          (f.eventId !== "" || Date.now() - Date.parse(e.receivedAt) < NO_ID_DEDUPE_MS),
      );
      if (dup) {
        pushEvent(s.pmsEvents, { ...base, outcome: "duplicate", note: "Duplicate: this event was already handled, nothing sent.", projectId: dup.projectId });
        return { kind: "duplicate" as const, projectId: dup.projectId };
      }
      if (s.clients.length >= 50) {
        pushEvent(s.pmsEvents, { ...base, outcome: "failed", note: "Demo is full (50 clients). Use Reset Demo." });
        return { kind: "full" as const };
      }
      const projectId = nextPmsProjectId(s.clients);
      const c: ClientRecord = {
        projectId,
        name: f.name,
        phone: f.phone,
        service,
        status: "Paid",
        feedbackLink: feedbackLink(projectId, req),
        updatedAt: now,
        // Consent is covered by the agreement with the PMS owner, so the PMS flow has no opt-in step.
        optIn: true,
      };
      s.clients.push(c);
      pushEvent(s.pmsEvents, { ...base, projectId, outcome: "processing", note: "Received, sending WhatsApp message…" });
      return { kind: "created" as const, projectId };
    });

    if (created.kind === "duplicate") {
      return { status: 200, body: { ok: true, action: "duplicate", projectId: created.projectId } };
    }
    if (created.kind === "full") {
      return { status: 409, body: { ok: false, error: "client limit reached" } };
    }

    const r = await sendLinkFlow(created.projectId, req);
    const outcome: PmsOutcome = r.ok ? (r.whatsappSent ? "sent" : "preview") : "failed";
    const note = r.ok
      ? r.whatsappSent
        ? "WhatsApp message sent (two buttons)."
        : `Not delivered, preview only: ${r.whatsappNote ?? "WhatsApp not configured"}`
      : r.error;
    await mutate((s) => {
      const e = s.pmsEvents.find((x) => x.id === id);
      if (e) {
        e.outcome = outcome;
        e.note = note;
      }
    });
    return {
      status: 200,
      body: { ok: true, action: "link_sent", projectId: created.projectId, whatsappSent: r.ok ? r.whatsappSent : false },
    };
  } catch (e) {
    log.warn("pms", `Unhandled: ${safeErr(e)}`);
    await mutate((s) => {
      const ev = s.pmsEvents.find((x) => x.id === id);
      if (ev && ev.outcome === "processing") {
        ev.outcome = "failed";
        ev.note = "Something went wrong while processing this event.";
      }
    }).catch(() => undefined);
    return { status: 500, body: { ok: false, error: "Something went wrong." } };
  }
}
