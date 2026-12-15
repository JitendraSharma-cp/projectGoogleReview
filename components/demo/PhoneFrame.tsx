export default function PhoneFrame({ src, reloadKey }: { src: string | null; reloadKey: number }) {
  return (
    <div className="mx-auto w-[340px] shrink-0">
      <div className="rounded-[44px] bg-slate-900 p-3 shadow-2xl ring-1 ring-slate-700">
        <div className="relative overflow-hidden rounded-[32px] bg-white">
          <div className="absolute left-1/2 top-2 z-10 h-5 w-24 -translate-x-1/2 rounded-full bg-slate-900" aria-hidden />
          {src ? (
            <iframe
              key={`${src}-${reloadKey}`}
              src={src}
              title="Client phone view"
              className="block h-[680px] w-full border-0 pt-4"
            />
          ) : (
            <div className="flex h-[680px] items-center justify-center p-6 text-center text-sm text-slate-500">
              Select a client to preview their phone view.
            </div>
          )}
        </div>
      </div>
      <p className="mt-2 text-center text-xs text-slate-500">Live view of the client link</p>
    </div>
  );
}
