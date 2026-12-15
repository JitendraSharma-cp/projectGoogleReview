import type { ClientStatus, Urgency } from "@/lib/types";

const STATUS_STYLE: Record<ClientStatus, string> = {
  Pending: "bg-slate-100 text-slate-700 ring-slate-300",
  Paid: "bg-emerald-50 text-emerald-800 ring-emerald-300",
  "WhatsApp Link Sent": "bg-sky-50 text-sky-800 ring-sky-300",
  "Review Link Opened": "bg-indigo-50 text-indigo-800 ring-indigo-300",
  "Issue Escalated": "bg-red-50 text-red-800 ring-red-300",
};

export function StatusBadge({ status }: { status: ClientStatus }) {
  return (
    <span
      className={`inline-block whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-semibold ring-1 ${STATUS_STYLE[status]}`}
      title={status === "Review Link Opened" ? "The client opened the Google link. This does not mean a review was posted." : undefined}
    >
      {status}
    </span>
  );
}

const URG: Record<Urgency, string> = {
  low: "bg-slate-100 text-slate-800 ring-slate-300",
  medium: "bg-amber-100 text-amber-900 ring-amber-400",
  high: "bg-red-600 text-white ring-red-700",
};

export function UrgencyBadge({ urgency }: { urgency: Urgency }) {
  return (
    <span className={`rounded-full px-2 py-0.5 text-xs font-bold uppercase ring-1 ${URG[urgency]}`}>
      {urgency} urgency
    </span>
  );
}
