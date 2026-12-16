import type { SheetsResult } from "./sheets";
import type { WAResult } from "./whatsapp";
import type { ClientRecord, DemoState, PublicClient, PublicEscalation } from "./types";
import { maskPhone } from "./sanitize";
import { nextProjectId } from "./seed";
import { appUrlFor } from "./env";

/** Link opened by "Write a Google review": records the click, then opens Google. Same Google page for everyone. */
export function reviewLink(projectId: string, req?: Request): string {
  return `${appUrlFor(req)}/r/${encodeURIComponent(projectId)}`;
}

/** Link opened by "Tell us privately": the private feedback form only. */
export function privateLink(projectId: string, req?: Request): string {
  return `${appUrlFor(req)}/p/${encodeURIComponent(projectId)}`;
}

/** Link stored on the client (Feedback_Link column): the private form. */
export function feedbackLink(projectId: string, req?: Request): string {
  return privateLink(projectId, req);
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
