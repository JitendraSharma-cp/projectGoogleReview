import { ISSUE_CHIPS } from "./types";

/** Strip control chars, collapse whitespace, trim, cap length. */
export function cleanText(input: unknown, max: number): string {
  if (typeof input !== "string") return "";
  return input
    .replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028\u2029]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, max);
}

export function cleanChips(input: unknown): string[] {
  if (!Array.isArray(input)) return [];
  const allowed = new Set<string>(ISSUE_CHIPS);
  const out: string[] = [];
  for (const c of input) {
    if (typeof c === "string" && allowed.has(c) && !out.includes(c)) out.push(c);
  }
  return out;
}

/** WhatsApp template parameters: no newlines/tabs/repeated spaces, ~200 chars. */
export function templateParam(input: string, max = 200): string {
  const s = input.replace(/[\r\n\t]+/g, " ").replace(/ {2,}/g, " ").trim();
  if (!s) return "-";
  return s.length > max ? s.slice(0, max - 1).trimEnd() + "…" : s;
}

export function maskPhone(phone: string): string {
  const d = phone.replace(/\D/g, "");
  if (d.length < 7) return d ? "••••" : "—";
  return `${d.slice(0, 4)}${"•".repeat(d.length - 7)}${d.slice(-3)}`;
}
