import { Clock } from "lucide-react";
import Logo from "./Logo";

/** Shown instead of the feedback page while a client is still "Pending" (link not sent yet). */
export default function NotReady({ companyName, embed }: { companyName: string; embed: boolean }) {
  return (
    <div className="animate-rise space-y-5 pt-1">
      <div className="flex items-center gap-2">
        <Logo size={30} />
        <span className="text-sm font-semibold text-slate-800">{companyName}</span>
      </div>
      <section className="card flex flex-col items-center gap-3 py-10 text-center">
        <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-50 text-brand-600">
          <Clock size={24} aria-hidden />
        </span>
        <h1 className="text-lg font-semibold text-slate-900">This page is not open yet</h1>
        <p className="max-w-[16rem] text-sm leading-relaxed text-slate-600">
          We will send you a WhatsApp message with your feedback link once your project is complete.
        </p>
        {embed && (
          <p className="mt-1 rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-500">
            Demo: mark the invoice paid to send the link. This screen then updates.
          </p>
        )}
      </section>
    </div>
  );
}
