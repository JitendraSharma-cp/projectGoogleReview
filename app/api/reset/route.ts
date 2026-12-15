import { emptyBodySchema } from "@/lib/validation";
import { json, limited, parseBody } from "@/lib/api";
import { resetState } from "@/lib/store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const rl = limited(req, "reset", 6);
  if (rl) return rl;
  const body = await parseBody(req, emptyBodySchema);
  if (!body.ok) return body.res;
  const s = await resetState();
  return json({ ok: true, clients: s.clients.length });
}
