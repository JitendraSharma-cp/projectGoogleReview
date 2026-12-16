import TopNav from "@/components/TopNav";
import FeedbackClient from "@/components/FeedbackClient";
import NotReady from "@/components/NotReady";
import { clientFlow } from "@/lib/env";
import { loadState } from "@/lib/store";

export const dynamic = "force-dynamic";

type SP = Record<string, string | string[] | undefined>;
const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
const clip = (v: string | undefined, max: number) => (v ?? "").replace(/[\u0000-\u001f]/g, " ").trim().slice(0, max);

export default async function Home({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;
  const rawId = clip(first(sp.projectId), 40);
  const projectId = /^[A-Za-z0-9_-]+$/.test(rawId) ? rawId : "";
  const embed = first(sp.embed) === "1";

  let name = "";
  let service = "";
  let pending = false;
  if (projectId) {
    try {
      const state = await loadState();
      const c = state.clients.find((x) => x.projectId === projectId);
      if (c) {
        name = c.name;
        service = c.service;
        pending = c.status === "Pending" || c.status === "Paid"; // link has not been sent yet
      }
    } catch {
      /* fall through to defaults */
    }
  }
  // Demo-only fallback for direct opens: query params, then defaults.
  if (!name) name = clip(first(sp.name), 80) || "Rohan Shah";
  if (!service) service = clip(first(sp.service), 80) || "Custom Shopify Store";
  const finalId = projectId || "CPX-204";

  // Buttons flow: the page behind "Tell us privately" is the private form only. A direct open of "/"
  // (the demo's Phone view) shows that page. Older links with ?projectId= keep both options.
  const privateOnly = clientFlow() === "buttons" && !projectId;

  const showNav = !embed && !projectId; // real client links (with projectId) never show demo navigation

  return (
    <main className="mx-auto w-full max-w-md px-4 pb-10 pt-5">
      {showNav && (
        <div className="mb-4 flex justify-center">
          <TopNav active="phone" />
        </div>
      )}
      {pending ? (
        <NotReady companyName={process.env.NEXT_PUBLIC_COMPANY_NAME || "CreatPix Infotech"} embed={embed} />
      ) : (
      <FeedbackClient
        mode={privateOnly ? "private" : "both"}
        name={name}
        service={service}
        projectId={finalId}
        placeId={(process.env.NEXT_PUBLIC_GOOGLE_PLACE_ID ?? "").trim()}
        companyName={process.env.NEXT_PUBLIC_COMPANY_NAME || "CreatPix Infotech"}
        companyUrl={process.env.NEXT_PUBLIC_COMPANY_URL || "https://creatpix.com"}
        fallbackIdentity={!projectId}
      />
      )}
    </main>
  );
}
