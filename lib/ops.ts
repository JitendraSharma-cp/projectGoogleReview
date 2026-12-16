import type { SheetsResult } from "./sheets";
import type { WAResult } from "./whatsapp";
import type { ClientRecord, DemoState, PublicClient, PublicEscalation } from "./types";
import { maskPhone } from "./sanitize";
import { cleanText } from "./sanitize";
import { nextProjectId } from "./seed";
import { appUrlFor, clientFlow } from "./env";

/** Link opened by "Write a Google review": records the click, then opens Google. Same Google page for everyone. */
export function reviewLink(projectId: string, req?: Request): string {
  return `${appUrlFor(req)}/r/${encodeURIComponent(projectId)}`;
}

/** Link opened by "Tell us privately": the private feedback form only. */
export function privateLink(projectId: string, req?: Request): string {
  return `${appUrlFor(req)}/p/${encodeURIComponent(projectId)}`;
}

/** Link stored on the client (Feedback_Link column): the private form, or the older both-options page. */
export function feedbackLink(projectId: string, req?: Request): string {
  return clientFlow() === "buttons"
    ? privateLink(projectId, req)
    : `${appUrlFor(req)}/?projectId=${encodeURIComponent(projectId)}`;
}

export function noteWa(s: DemoState, r: WAResult) {
  if (r.skipped) return;
  s.runtime.whatsapp = {
    lastOk: r.ok,
    lastError: r.ok ? undefined : r.error,
    lastAt: new Date().toISOString(),
  };
}

export function noteSheets(s: DemoState, r: SheetsResult) {
  if (r.skipped) return;
  s.runtime.sheets = {
    lastOk: r.ok,
    lastError: r.ok ? undefined : r.error,
    lastAt: new Date().toISOString(),
  };
}

export function findClient(s: DemoState, projectId: string): ClientRecord | undefined {
  return s.clients.find((c) => c.projectId === projectId);
}

/** Direct-open fallback (demo only): create a record for an unknown projectId. */
export function ensureClient(
  s: DemoState,
  projectId: string,
  name: string | undefined,
  service: string | undefined,
  req?: Request,
): ClientRecord {
  const existing = findClient(s, projectId);
  if (existing) return existing;
  const c: ClientRecord = {
    projectId,
    name: cleanText(name, 80) || "Rohan Shah",
    phone: "",
    service: cleanText(service, 80) || "Custom Shopify Store",
    status: "WhatsApp Link Sent",
    feedbackLink: feedbackLink(projectId, req),
    updatedAt: new Date().toISOString(),
  };
  if (s.clients.length < 60) s.clients.push(c);
  return c;
}

export function newProjectId(s: DemoState) {
  return nextProjectId(s.clients);
}

export function toPublicClient(c: ClientRecord): PublicClient {
  const { phone, ...rest } = c;
  return { ...rest, phoneMasked: maskPhone(phone) };
}

export function toPublicEscalation(e: DemoState["escalations"][number]): PublicEscalation {
  const { phone, ...rest } = e;
  return { ...rest, phoneMasked: maskPhone(phone) };
}
