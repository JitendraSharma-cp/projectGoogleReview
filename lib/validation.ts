import { z } from "zod";
import { SERVICES, STATUSES } from "./types";

export const projectIdSchema = z.string().regex(/^[A-Za-z0-9_-]{1,40}$/, "Invalid project id");

export const phoneSchema = z
  .string()
  .transform((s) => s.replace(/[\s+\-()]/g, ""))
  .pipe(z.string().regex(/^91\d{10}$/, "WhatsApp number must be 91XXXXXXXXXX"));

export const triggerSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("create_client"),
    name: z.string().trim().min(1).max(80),
    phone: phoneSchema,
    service: z.enum(SERVICES),
    invoiceStatus: z.enum(["Pending", "Paid"]),
    /** Client agreed to receive WhatsApp messages. Defaults to false: nothing is sent without it. */
    optIn: z.boolean().default(false),
  }),
  z.object({ action: z.literal("mark_paid"), projectId: projectIdSchema }),
  z.object({ action: z.literal("send_link"), projectId: projectIdSchema }),
]);

const eventBase = {
  projectId: projectIdSchema,
  // Demo-only fallbacks for direct opens where no stored record exists.
  name: z.string().max(80).optional(),
  service: z.string().max(80).optional(),
};

export const eventSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("google_review_link_opened"), ...eventBase }),
  z.object({ type: z.literal("google_review_simulated_complete"), ...eventBase }),
  z.object({
    type: z.literal("private_escalation"),
    ...eventBase,
    chips: z.array(z.string().max(60)).max(10).default([]),
    note: z.string().max(2000).optional().default(""),
  }),
]);

export const emptyBodySchema = z.object({}).passthrough();

export const statusSchema = z.enum(STATUSES);

export const geminiOutputSchema = z.object({
  summary: z.string().trim().min(1).max(400),
  urgency: z.preprocess(
    (v) => (typeof v === "string" ? v.trim().toLowerCase() : v),
    z.enum(["low", "medium", "high"]),
  ),
  suggested_reply: z.string().trim().min(1).max(800),
  client_ack: z.string().trim().min(1).max(300),
});
