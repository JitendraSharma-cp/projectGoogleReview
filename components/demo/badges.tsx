import type { ClientStatus, Urgency } from "@/lib/types";

const STATUS_STYLE: Record<ClientStatus, { pill: string; dot: string }> = {
  Pending: { pill: "bg-slate-100 text-slate-700", dot: "bg-slate-400" },
  Paid: { pill: "bg-emerald-50 text-emerald-800", dot: "bg-emerald-500" },
  "WhatsApp Link Sent": { pill: "bg-sky-50 text-sky-800", dot: "bg-sky-500" },
  "Review Link Opened": { pill: "bg-indigo-50 text-indigo-800", dot: "bg-indigo-500" },
  "Issue Escalated": { pill: "bg-red-50 text-red-800", dot: "bg-red-500" },
};

export function StatusBadge({ status }: { status: ClientStatus }) {
  const s = STATUS_STYLE[status];
  return (
    <span
      className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2 py-0.5 text-[11px] font-semibold ${s.pill}`}
      title={status === "Review Link Opened" ? "The client opened the Google link. This does not mean a review was posted." : undefined}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${s.dot}`} aria-hidden />
      {status}
    </span>
  );
}

const URG: Record<Urgency, string> = {
  low: "bg-slate-100 text-slate-700",
  medium: "bg-amber-100 text-amber-900",
  high: "bg-red-600 text-white",
};

export function UrgencyBadge({ urgency }: { urgency: Urgency }) {
  return (
    <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wide ${URG[urgency]}`}>
      {urgency}
    </span>
  );
}
