import { clientFlow, env } from "./env";
import { redisConfigured, redisLastError } from "./store";
import { whatsappMode } from "./whatsapp";
import type { DemoState, IntegrationStatusItem } from "./types";

export function integrationStatus(state: DemoState): IntegrationStatusItem[] {
  const rt = state.runtime;
  const items: IntegrationStatusItem[] = [];

  // Redis
  if (!redisConfigured()) {
    items.push({
      id: "redis",
      label: "Redis",
      status: "amber",
      message: "Not configured: in-memory state",
      detail: "State resets on cold start and is not shared between serverless instances. Add Upstash for a deployed demo.",
    });
  } else if (redisLastError()) {
    items.push({
      id: "redis",
      label: "Redis",
      status: "amber",
      message: "Configured but failing: using in-memory state",
      detail: redisLastError(),
    });
  } else {
    items.push({ id: "redis", label: "Redis", status: "green", message: "Connected (Upstash)" });
  }

  // Sheets
  if (!env.sheetsUrl) {
    items.push({ id: "sheets", label: "Google Sheets", status: "amber", message: "Not configured: rows are not exported" });
  } else if (rt.sheets.lastOk === false) {
    items.push({
      id: "sheets",
      label: "Google Sheets",
      status: "amber",
      message: "Last write failed",
      detail: rt.sheets.lastError,
    });
  } else {
    items.push({
      id: "sheets",
      label: "Google Sheets",
      status: "green",
      message: rt.sheets.lastOk ? "Last write succeeded" : "Configured (no writes yet)",
      detail: env.webhookSecret ? undefined : "WEBHOOK_SECRET is empty: it must match the constant in Code.gs.",
    });
  }

  // Gemini
  if (!env.geminiKey) {
    items.push({
      id: "gemini",
      label: "Gemini",
      status: "amber",
      message: "Not configured: rule-based summaries",
    });
  } else if (rt.gemini.lastSource === "rule-based") {
    items.push({
      id: "gemini",
      label: "Gemini",
      status: "amber",
      message: "Last escalation used the rule-based fallback",
      detail: rt.gemini.lastError,
    });
  } else {
    items.push({
      id: "gemini",
      label: "Gemini",
      status: "green",
      message: rt.gemini.lastModel ? `Last answered by ${rt.gemini.lastModel}` : "Configured (no escalations yet)",
      detail: `Primary ${env.geminiModel}, fallback ${env.geminiFallbackModel}`,
    });
  }

  // WhatsApp
  const waConfigured = Boolean(env.waPhoneNumberId && env.waToken);
  if (!waConfigured) {
    items.push({
      id: "whatsapp",
      label: "WhatsApp",
      status: "amber",
      message: "Not configured: messages are previewed only",
    });
  } else {
    const mode = whatsappMode();
    const notes: string[] = [];
    const clientTpl = clientFlow() === "buttons" ? env.waTemplateClientButtons : env.waTemplateClientLink;
    if (!clientTpl || !env.waTemplateFounderAlert) {
      notes.push(
        "Free-form text is used where a template is not set. It only delivers inside the 24-hour window after the recipient messages the business number (have each phone send \"Hi\" first).",
      );
    }
    if (!env.founderNumber) notes.push("FOUNDER_WHATSAPP_NUMBER is not set: founder alerts will not send.");
    if (rt.whatsapp.lastOk === false) {
      items.push({
        id: "whatsapp",
        label: "WhatsApp",
        status: "amber",
        message: `Last send failed: ${rt.whatsapp.lastError ?? "unknown error"}`,
        detail: notes.join(" ") || undefined,
      });
    } else {
      items.push({
        id: "whatsapp",
        label: "WhatsApp",
        status: notes.length ? "amber" : "green",
        message: rt.whatsapp.lastOk
          ? `Last send succeeded (${mode} mode)`
          : `Configured, ${mode === "template" ? "templates" : "free-form text"} (no sends yet)`,
        detail: notes.join(" ") || undefined,
      });
    }
  }
  return items;
}
