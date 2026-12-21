import { z } from "zod";
import { json, limited, parseBody } from "@/lib/api";
import { handlePmsEvent } from "@/lib/pms";
import { phoneSchema } from "@/lib/validation";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 30;

const schema = z.object({
  name: z.string().trim().min(1).max(80),
  phone: phoneSchema,
  service: z.string().trim().max(80).optional().default("Custom Shopify Store"),
});

/**
 * "Send sample PMS event" button on /demo. Builds a payload shaped like the one we expect from the PMS
 * and runs it through exactly the same code as the real webhook (minus the secret check, which only
 * guards the public URL). Lets the presenter show the flow without the PMS.
 */
export async function POST(req: Request) {
  const rl = limited(req, "pms-test", 30);
  if (rl) return rl;
  const body = await parseBody(req, schema);
  if (!body.ok) return body.res;
  const { name, phone, service } = body.data;

  const payload = {
    event: "invoice.paid",
    event_id: `SAMPLE-${Date.now().toString(36)}`,
    client_name: name,
    whatsapp_number: phone,
    project_name: service,
    timestamp: new Date().toISOString(),
  };
  const r = await handlePmsEvent(payload, req, "sample");
  return json(r.body, r.status);
}
