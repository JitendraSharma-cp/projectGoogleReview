export const STATUSES = [
  "Pending",
  "Paid",
  "WhatsApp Link Sent",
  "Review Link Opened",
  "Issue Escalated",
] as const;
export type ClientStatus = (typeof STATUSES)[number];

export const SERVICES = [
  "Custom Shopify Store",
  "Shopify Plus Migration",
  "MERN Web Application",
  "UI/UX & CRO Audit",
] as const;

export const ISSUE_CHIPS = [
  "Timeline / Delivery Delay",
  "Communication Gap",
  "Bug / Post-Launch Glitch",
  "Scope / Feature Misalignment",
  "Billing / Invoice Query",
] as const;
export type IssueChip = (typeof ISSUE_CHIPS)[number];

export type Urgency = "low" | "medium" | "high";

export interface ClientRecord {
  projectId: string;
  name: string;
  phone: string; // 91XXXXXXXXXX, fictional in seed data
  service: string;
  status: ClientStatus;
  feedbackLink: string;
  updatedAt: string; // ISO
  /** Client agreed to receive WhatsApp messages. Nothing is sent unless this is true. */
  optIn?: boolean;
  /** true only if the WhatsApp provider really accepted the client-link message */
  waSent?: boolean;
  waNote?: string;
  /** first time "Write a Google review" was opened (does not mean a review was posted) */
  googleOpenedAt?: string;
  /** first time the "Tell us privately" page was opened */
  privateOpenedAt?: string;
}

export interface EscalationRecord {
  id: string;
  timestamp: string; // ISO
  projectId: string;
  clientName: string;
  phone: string;
  chips: string[];
  note: string;
  summary: string;
  urgency: Urgency;
  suggestedReply: string;
  clientAck: string;
  aiSource: "gemini" | "rule-based" | "sheet";
  aiModel: string; // model id or "rule-based"
  founderAlertSent: boolean;
  founderAlertError?: string;
  sheetsOk?: boolean;
}

export interface RuntimeInfo {
  gemini: { lastModel?: string; lastSource?: "gemini" | "rule-based"; lastError?: string; lastAt?: string };
  whatsapp: { lastOk?: boolean; lastError?: string; lastAt?: string };
  sheets: { lastOk?: boolean; lastError?: string; lastAt?: string };
}

export type PmsOutcome = "processing" | "sent" | "preview" | "failed" | "duplicate" | "ignored" | "invalid";

/** One call received from the PMS (or fired from the demo's "sample event" button). */
export interface PmsEventRecord {
  id: string;
  receivedAt: string; // ISO
  source: "pms" | "sample";
  /** The PMS's own unique id for the event/invoice, if it sent one. */
  eventId: string;
  dedupeKey: string;
  clientName: string;
  phoneMasked: string;
  service: string;
  projectId?: string;
  outcome: PmsOutcome;
  note: string;
}

export interface DemoState {
  clients: ClientRecord[];
  escalations: EscalationRecord[];
  runtime: RuntimeInfo;
  pmsEvents: PmsEventRecord[];
}

export interface IntegrationStatusItem {
  id: "redis" | "sheets" | "gemini" | "whatsapp";
  label: string;
  status: "green" | "amber";
  message: string;
  detail?: string;
}

/** Client record as sent to the browser: phone number masked. */
export type PublicClient = Omit<ClientRecord, "phone"> & { phoneMasked: string };
export type PublicEscalation = Omit<EscalationRecord, "phone"> & { phoneMasked: string };
export type PublicPmsEvent = Omit<PmsEventRecord, "dedupeKey">;
