import Link from "next/link";
import { MonitorSmartphone, LayoutDashboard } from "lucide-react";

export default function TopNav({ active }: { active: "phone" | "demo" }) {
  const base = "inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition";
  const on = "bg-brand-600 text-white";
  const off = "text-slate-700 hover:bg-slate-200";
  return (
    <nav className="flex items-center gap-1 rounded-xl border border-slate-200 bg-white p-1 shadow-sm" aria-label="Primary">
      <Link href="/" className={`${base} ${active === "phone" ? on : off}`}>
        <MonitorSmartphone size={16} aria-hidden /> Client Phone View
      </Link>
      <Link href="/demo" className={`${base} ${active === "demo" ? on : off}`}>
        <LayoutDashboard size={16} aria-hidden /> Live Demo Control Center
      </Link>
    </nav>
  );
}
