import { emptyBodySchema } from "@/lib/validation";
import { json, limited, parseBody } from "@/lib/api";
import { env } from "@/lib/env";
import { feedbackLink, noteSheets } from "@/lib/ops";
import { resetSheets } from "@/lib/sheets";
import { mutate, resetState } from "@/lib/store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 30;

export async function POST(req: Request) {
  const rl = limited(req, "reset", 6);
  if (rl) return rl;
  const body = await parseBody(req, emptyBodySchema);
  if (!body.ok) return body.res;

  await resetState();
  const clients = await mutate((s) => {
    for (const c of s.clients) c.feedbackLink = feedbackLink(c.projectId, req);
    return s.clients.map((c) => ({ ...c }));
  });

  // Reset the sheet too (clears both tabs, writes the seed clients) when Sheets is configured.
  let sheets: { ok: boolean; skipped?: boolean; error?: string } = { ok: false, skipped: true };
  if (env.sheetsUrl) {
    sheets = await resetSheets(clients);
    await mutate((s) => noteSheets(s, sheets));
  }
  return json({ ok: true, clients: clients.length, sheets });
}
