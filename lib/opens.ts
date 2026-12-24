import { log, safeErr } from "./env";
import { findClient, noteSheets } from "./ops";
import { bumpStat, upsertClientRow } from "./sheets";
import { mutate } from "./store";

// Link-preview and scanner requests are not a person tapping the button.
const BOT_RE = /bot|crawl|spider|preview|facebookexternalhit|whatsapp\/|slurp|headless|curl|wget/i;

export const isBot = (userAgent: string) => BOT_RE.test(userAgent);

/**
 * Records that a client opened one of the two WhatsApp buttons. Each button keeps its own first-open
 * time, so one never hides the other. Only the Google button also moves the status.
 */
export async function recordOpen(projectId: string, button: "google" | "private"): Promise<void> {
  try {
    let firstGoogleOpen = false;
    const client = await mutate((s) => {
      const c = findClient(s, projectId);
      if (!c) return null;
      const now = new Date().toISOString();
      let changed = false;
      if (button === "google") {
        if (!c.googleOpenedAt) {
          c.googleOpenedAt = now;
          firstGoogleOpen = true;
          changed = true;
        }
        if (c.status === "Pending" || c.status === "Paid" || c.status === "WhatsApp Link Sent") {
          c.status = "Review Link Opened";
          c.updatedAt = now;
          changed = true;
        }
      } else if (!c.privateOpenedAt) {
        c.privateOpenedAt = now;
        changed = true;
      }
      return changed ? { ...c } : null;
    });
    if (client) {
      if (firstGoogleOpen) await bumpStat(projectId, "Google_Opened");
      const sh = await upsertClientRow(client);
      await mutate((s) => noteSheets(s, sh));
    }
  } catch (e) {
    log.warn("opens", `Could not record ${button} open: ${safeErr(e)}`);
  }
}
