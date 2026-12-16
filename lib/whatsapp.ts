import { clientFlow, env, log, redact, safeErr } from "./env";
import { clientLinkMessage, clientLinksText, founderAlertMessage } from "./messages";
import { templateParam } from "./sanitize";

export interface WAResult {
  ok: boolean;
  /** true when nothing was attempted (provider not configured / no recipient) */
  skipped?: boolean;
  /** plain-language reason, safe to show in UI */
  error?: string;
  code?: number;
}

export interface ClientLinkParams {
  to: string;
  clientName: string;
  service: string;
  /** legacy single link (page with both options) */
  link: string;
  projectId: string;
  /** buttons flow: link that records the click and opens Google, and the private-form page */
  reviewLink: string;
  privateLink: string;
}
export interface FounderAlertParams {
  clientName: string;
  projectId: string;
  urgency: string;
  summary: string;
  suggestedReply: string;
}

export interface WhatsAppProvider {
  readonly name: string;
  isConfigured(): boolean;
  sendClientLink(p: ClientLinkParams): Promise<WAResult>;
  sendFounderAlert(p: FounderAlertParams): Promise<WAResult>;
}

/** Plain-language mapping for common Meta Cloud API error codes. */
export function explainMetaError(code?: number, status?: number): string {
  switch (code) {
    case 100:
      return "Access token and phone number ID do not match (error 100). Use the phone number ID from the same Meta app as the token.";
    case 190:
      return "Access token expired or invalid (error 190). Generate a fresh token.";
    case 131030:
      return "Recipient number is not in the allowed list (error 131030). Add it under API Setup > To in the Meta dashboard.";
    case 131047:
      return "24-hour window closed (error 131047). The recipient must message the business number first, or use an approved template.";
    case 132001:
      return "Template not found (error 132001). Check the template name and that its language is en_US.";
    default:
      if (code) return `WhatsApp request failed (error ${code}).`;
      return `WhatsApp request failed (HTTP ${status ?? "unknown"}).`;
  }
}

const PHONE_RE = /^\d{10,15}$/;
const LANG_CANDIDATES = ["en_US", "en", "en_GB"];
let workingLang = "en_US";

class MetaCloudProvider implements WhatsAppProvider {
  readonly name = "meta-cloud-api";

  isConfigured(): boolean {
    return Boolean(env.waPhoneNumberId && env.waToken);
  }

  private async post(to: string, payload: Record<string, unknown>): Promise<WAResult> {
    if (!this.isConfigured()) return { ok: false, skipped: true, error: "WhatsApp not configured" };
    if (!PHONE_RE.test(to)) return { ok: false, skipped: true, error: "Recipient number missing or invalid" };
    const version = /^v\d+\.\d+$/.test(env.waVersion) ? env.waVersion : "v25.0";
    const phoneId = env.waPhoneNumberId.replace(/\D/g, "");
    if (!phoneId) return { ok: false, error: "WHATSAPP_PHONE_NUMBER_ID must be numeric" };
    const url = `https://graph.facebook.com/${version}/${phoneId}/messages`;
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 8000);
    try {
      const res = await fetch(url, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${env.waToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ messaging_product: "whatsapp", to, ...payload }),
        signal: ctrl.signal,
        cache: "no-store",
      });
      if (res.ok) return { ok: true };
      let code: number | undefined;
      try {
        const j = (await res.json()) as { error?: { code?: number } };
        code = typeof j?.error?.code === "number" ? j.error.code : undefined;
      } catch {
        /* non-JSON error body */
      }
      const error = explainMetaError(code, res.status);
      log.warn("whatsapp", error);
      return { ok: false, error, code };
    } catch (e) {
      const error =
        e instanceof Error && e.name === "AbortError"
          ? "WhatsApp request timed out."
          : `WhatsApp network error: ${safeErr(e)}`;
      log.warn("whatsapp", error);
      return { ok: false, error: redact(error) };
    } finally {
      clearTimeout(timer);
    }
  }

  /**
   * Templates are matched by name AND language. The spec says en_US, but a template created as plain
   * "English" has code "en" (and "English (UK)" is en_GB). On error 132001 we try the others and
   * remember whichever one Meta accepts.
   */
  private async template(
    to: string,
    name: string,
    params: string[],
    /** One value per URL button, in button order. Each fills the {{1}} at the end of that button's URL. */
    buttonParams: string[] = [],
  ): Promise<WAResult> {
    const order = [workingLang, ...LANG_CANDIDATES.filter((l) => l !== workingLang)];
    let last: WAResult = { ok: false, error: "No template language tried" };
    for (const code of order) {
      last = await this.post(to, {
        type: "template",
        template: {
          name,
          language: { code },
          components: [
            {
              type: "body",
              parameters: params.map((p) => ({ type: "text", text: templateParam(p) })),
            },
            ...buttonParams.map((value, index) => ({
              type: "button",
              sub_type: "url",
              index: String(index),
              parameters: [{ type: "text", text: templateParam(value, 100) }],
            })),
          ],
        },
      });
      if (last.ok) {
        workingLang = code;
        return last;
      }
      if (last.code !== 132001) return last; // other errors will not be fixed by another language
    }
    return {
      ...last,
      error:
        "Template not found (error 132001) in en_US, en or en_GB. Check the template name, that its status is Active, and that it belongs to the same WhatsApp Business Account as WHATSAPP_PHONE_NUMBER_ID.",
    };
  }

  private text(to: string, body: string) {
    return this.post(to, { type: "text", text: { preview_url: true, body: body.slice(0, 1500) } });
  }

  sendClientLink(p: ClientLinkParams): Promise<WAResult> {
    if (clientFlow() === "buttons") {
      const btn = env.waTemplateClientButtons;
      // Two URL buttons (Google review, Tell us privately). Both take the project ID as their URL suffix.
      if (btn) return this.template(p.to, btn, [p.clientName, p.service], [p.projectId, p.projectId]);
      return this.text(
        p.to,
        clientLinksText({ name: p.clientName, service: p.service, reviewLink: p.reviewLink, privateLink: p.privateLink }),
      );
    }
    const tpl = env.waTemplateClientLink;
    if (tpl) return this.template(p.to, tpl, [p.clientName, p.service, p.link]);
    return this.text(p.to, clientLinkMessage({ name: p.clientName, service: p.service, link: p.link }));
  }

  sendFounderAlert(p: FounderAlertParams): Promise<WAResult> {
    const to = env.founderNumber;
    if (!to) return Promise.resolve({ ok: false, skipped: true, error: "FOUNDER_WHATSAPP_NUMBER not set" });
    const tpl = env.waTemplateFounderAlert;
    if (tpl) {
      return this.template(to, tpl, [p.clientName, p.projectId, p.urgency, p.summary, p.suggestedReply]);
    }
    return this.text(to, founderAlertMessage(p));
  }
}

/*
 * Twilio provider stub (not wired in). To use, implement WhatsAppProvider with
 * Twilio's Messages API (From: "whatsapp:+14155238886", To: "whatsapp:+91...")
 * and return it from getWhatsApp() below.
 *
 * class TwilioProvider implements WhatsAppProvider {
 *   readonly name = "twilio";
 *   isConfigured() { return Boolean(process.env.TWILIO_ACCOUNT_SID && process.env.TWILIO_AUTH_TOKEN); }
 *   async sendClientLink(p) { ... POST https://api.twilio.com/2010-04-01/Accounts/{sid}/Messages.json ... }
 *   async sendFounderAlert(p) { ... }
 * }
 */

let provider: WhatsAppProvider | null = null;
export function getWhatsApp(): WhatsAppProvider {
  if (!provider) provider = new MetaCloudProvider();
  return provider;
}

export function whatsappMode(): "template" | "text" {
  const clientTpl = clientFlow() === "buttons" ? env.waTemplateClientButtons : env.waTemplateClientLink;
  return clientTpl && env.waTemplateFounderAlert ? "template" : "text";
}
