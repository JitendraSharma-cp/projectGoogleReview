import { redirect } from "next/navigation";

export const dynamic = "force-dynamic";

type SP = Record<string, string | string[] | undefined>;
const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

/**
 * Client pages live at /p/<projectId> (private form) and /r/<projectId> (Google review redirect).
 * Links from earlier messages used /?projectId=..., so send those to the private form too.
 * With no project ID, open the demo's seeded client.
 */
export default async function Home({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;
  const raw = (first(sp.projectId) ?? "").trim();
  const id = /^[A-Za-z0-9_-]{1,40}$/.test(raw) ? raw : "CPX-204";
  redirect(`/p/${encodeURIComponent(id)}${first(sp.embed) === "1" ? "?embed=1" : ""}`);
}
