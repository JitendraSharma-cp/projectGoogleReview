import TopNav from "@/components/TopNav";
import DemoClient from "@/components/demo/DemoClient";

export const dynamic = "force-dynamic";

export const metadata = { title: "Live Demo Control Center | CreatPix Infotech" };

export default function DemoPage() {
  const n = Number(process.env.NEXT_PUBLIC_DEMO_DELAY_SECONDS);
  const delay = Number.isFinite(n) && n >= 0 && n <= 120 ? Math.round(n) : 5;
  return (
    <main className="mx-auto w-full max-w-[1500px] space-y-4 px-4 py-4">
      <TopNav active="demo" />
      <DemoClient delaySeconds={delay} />
    </main>
  );
}
