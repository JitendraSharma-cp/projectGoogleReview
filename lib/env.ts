/**
 * Server-side env access + safe logging helpers.
 * Never import this file from a client component (it reads secrets).
 */

function clean(v: string | undefined): string {
  return (v ?? "").trim();
}

export const env = {
  get appUrl() {
    return clean(process.env.APP_URL).replace(/\/+$/, "");
  },
  get webhookSecret() {
    return clean(process.env.WEBHOOK_SECRET);
  },
  get redisUrl() {
    return clean(process.env.UPSTASH_REDIS_REST_URL) || clean(process.env.KV_REST_API_URL);
  },
  get redisToken() {
    return clean(process.env.UPSTASH_REDIS_REST_TOKEN) || clean(process.env.KV_REST_API_TOKEN);
  },
  get sheetsUrl() {
    return clean(process.env.GOOGLE_SHEETS_WEBAPP_URL);
  },
  get geminiKey() {
    return clean(process.env.GEMINI_API_KEY);
  },
  get geminiModel() {
    return clean(process.env.GEMINI_MODEL) || "gemini-3.1-flash-lite";
  },
  get geminiFallbackModel() {
    return clean(process.env.GEMINI_FALLBACK_MODEL) || "gemini-flash-lite-latest";
  },
  get waVersion() {
    return clean(process.env.WHATSAPP_API_VERSION) || "v25.0";
  },
  get waPhoneNumberId() {
    return clean(process.env.WHATSAPP_PHONE_NUMBER_ID);
  },
  get waToken() {
    return clean(process.env.WHATSAPP_ACCESS_TOKEN);
  },
  get founderNumber() {
    return clean(process.env.FOUNDER_WHATSAPP_NUMBER).replace(/\D/g, "");
  },
  get waTemplateClientLink() {
    return clean(process.env.WA_TEMPLATE_CLIENT_LINK);
  },
  get waTemplateFounderAlert() {
    return clean(process.env.WA_TEMPLATE_FOUNDER_ALERT);
  },
  /** Approved template with two URL buttons (Google review + Tell us privately). */
  get waTemplateClientButtons() {
    return clean(process.env.WA_TEMPLATE_CLIENT_BUTTONS);
  },
  get googlePlaceId() {
    return clean(process.env.NEXT_PUBLIC_GOOGLE_PLACE_ID);
  },
  get demoDelaySeconds() {
    const n = Number(clean(process.env.NEXT_PUBLIC_DEMO_DELAY_SECONDS));
    return Number.isFinite(n) && n >= 0 && n <= 120 ? Math.round(n) : 5;
  },
};

/**
 * "buttons": the client gets two options in the WhatsApp message (Google review + Tell us privately)
 * and the page is only the private form. "link": the older single-link message to a page with both
 * options. The older flow is used only while the old template is configured and the new one is not.
 */
export type ClientFlow = "buttons" | "link";
export function clientFlow(): ClientFlow {
  return env.waTemplateClientLink && !env.waTemplateClientButtons ? "link" : "buttons";
}

/** Google review URL for a valid Place ID (the same for every client), else null. */
export function googleReviewUrl(placeId: string = env.googlePlaceId): string | null {
  return /^[A-Za-z0-9_-]{5,}$/.test(placeId)
    ? "https://search.google.com/local/writereview?placeid=" + encodeURIComponent(placeId)
    : null;
}

export function appUrlFor(req?: Request): string {
  const configured = env.appUrl;
  let origin = "";
  if (req) {
    try {
      origin = new URL(req.url).origin;
    } catch {
      /* ignore */
    }
  }
  const isLocal = (u: string) => /^https?:\/\/(localhost|127\.0\.0\.1)(:|\/|$)/.test(u);
  // A localhost APP_URL left in a deployed environment would produce unusable client links:
  // prefer the real request origin in that case.
  if (configured && !(isLocal(configured) && origin && !isLocal(origin))) return configured;
  return origin || "http://localhost:3000";
}

/** Remove any configured secret value from a string before logging/returning it. */
export function redact(text: string): string {
  let out = text;
  const secrets = [
    env.webhookSecret,
    env.redisToken,
    env.geminiKey,
    env.waToken,
    process.env.UPSTASH_REDIS_REST_TOKEN,
    process.env.KV_REST_API_TOKEN,
  ];
  for (const s of secrets) {
    const v = (s ?? "").trim();
    if (v.length >= 6) out = out.split(v).join("[redacted]");
  }
  return out;
}

export function safeErr(e: unknown): string {
  const raw = e instanceof Error ? `${e.name}: ${e.message}` : String(e);
  return redact(raw).slice(0, 200);
}

export const log = {
  warn(scope: string, msg: string) {
    console.warn(`[creatpix:${scope}] ${redact(msg).slice(0, 300)}`);
  },
  info(scope: string, msg: string) {
    console.log(`[creatpix:${scope}] ${redact(msg).slice(0, 300)}`);
  },
};
