import { Link2Off } from "lucide-react";
import { headers } from "next/headers";
import { after } from "next/server";
import Logo from "@/components/Logo";
import NotReady from "@/components/NotReady";
import PrivateForm from "@/components/PrivateForm";
import { isBot, recordOpen } from "@/lib/opens";
import { loadState } from "@/lib/store";

export const dynamic = "force-dynamic";

type SP = Record<string, string | string[] | undefined>;

/** Button 2 in the WhatsApp message ("Tell us privately"): the private feedback form only. */
export default async function PrivatePage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<SP>;
}) {
  const { id } = await params;
  const sp = await searchParams;
  const embed = (Array.isArray(sp.embed) ? sp.embed[0] : sp.embed) === "1";
  const companyName = process.env.NEXT_PUBLIC_COMPANY_NAME || "CreatPix Infotech";
  const projectId = /^[A-Za-z0-9_-]{1,40}$/.test(id) ? id : "";

  let client: { name: string; service: string; status: string; privateOpenedAt?: string } | null = null;
  if (projectId) {
    try {
      const state = await loadState();
      client = state.clients.find((c) => c.projectId === projectId) ?? null;
    } catch {
      /* treated as not found below */
    }
  }

  // Count a real visit to the form. The control center's phone preview (embed=1) is not the client.
  if (client && !embed && !client.privateOpenedAt && client.status !== "Pending" && client.status !== "Paid") {
    const ua = (await headers()).get("user-agent") ?? "";
    if (!isBot(ua)) after(() => recordOpen(projectId, "private"));
  }

  return (
    <main className="mx-auto w-full max-w-md px-4 pb-10 pt-5">
      {!client ? (
        <div className="animate-rise space-y-5 pt-1">
          <div className="flex items-center gap-2">
            <Logo size={30} />
            <span className="text-sm font-semibold text-slate-800">{companyName}</span>
          </div>
          <section className="card flex flex-col items-center gap-3 py-10 text-center">
            <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-50 text-brand-600">
              <Link2Off size={24} aria-hidden />
            </span>
            <h1 className="text-lg font-semibold text-slate-900">This link is not valid</h1>
            <p className="max-w-[16rem] text-sm leading-relaxed text-slate-600">
              Please use the button in our WhatsApp message, or contact us directly.
            </p>
          </section>
        </div>
      ) : client.status === "Pending" || client.status === "Paid" ? (
        <NotReady companyName={companyName} embed={embed} />
      ) : (
        <PrivateForm
          name={client.name}
          service={client.service}
          projectId={projectId}
          companyName={companyName}
          companyUrl={process.env.NEXT_PUBLIC_COMPANY_URL || "https://creatpix.com"}
        />
      )}
    </main>
  );
}
