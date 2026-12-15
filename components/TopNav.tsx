import Link from "next/link";

export default function TopNav({ active }: { active: "phone" | "demo" }) {
  const base = "rounded-full px-4 py-1.5 text-sm font-medium transition";
  const on = "bg-white text-slate-900 shadow-sm ring-1 ring-slate-200";
  const off = "text-slate-600 hover:text-slate-900";
  return (
    <nav className="inline-flex rounded-full bg-slate-200/60 p-1" aria-label="Primary">
      <Link href="/" className={`${base} ${active === "phone" ? on : off}`}>
        Phone view
      </Link>
      <Link href="/demo" className={`${base} ${active === "demo" ? on : off}`}>
        Control center
      </Link>
    </nav>
  );
}
