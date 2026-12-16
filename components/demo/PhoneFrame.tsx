/** Follows the window height so the whole control center fits on one screen. */
const PHONE_H = "clamp(520px, calc(100vh - 210px), 740px)";

export default function PhoneFrame({
  src,
  reloadKey,
  caption = "What the client sees",
}: {
  src: string | null;
  reloadKey: number;
  caption?: string;
}) {
  return (
    <div className="mx-auto w-[330px] shrink-0">
      <div className="rounded-[46px] bg-slate-900 p-2.5 shadow-[0_30px_60px_-20px_rgba(15,23,42,0.45)]">
        <div className="relative overflow-hidden rounded-[38px] bg-[#f5f6fb]">
          <div className="absolute left-1/2 top-2.5 z-10 h-5 w-20 -translate-x-1/2 rounded-full bg-slate-900" aria-hidden />
          {src ? (
            <iframe
              key={`${src}-${reloadKey}`}
              src={src}
              title="Client phone view"
              style={{ height: PHONE_H }} className="block w-full border-0 pt-6"
            />
          ) : (
            <div style={{ height: PHONE_H }} className="flex items-center justify-center p-6 text-center text-sm text-slate-500">
              Select a client to preview their phone.
            </div>
          )}
        </div>
      </div>
      <p className="mt-3 text-center text-xs text-slate-500">{caption}</p>
    </div>
  );
}
