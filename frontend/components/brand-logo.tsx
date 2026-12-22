export function BrandLogo({ dark = false }: { dark?: boolean }) {
  return (
    <div className="flex items-center gap-3">
      <div
        aria-hidden="true"
        className="relative h-12 w-12 shrink-0 rounded-2xl bg-gradient-to-br from-violet-400 to-violet-700 shadow-lg shadow-violet-500/25"
      >
        <div className="absolute left-1/2 top-1/2 h-7 w-5 -translate-x-1/2 -translate-y-1/2 rounded border-2 border-white">
          <div className="absolute left-1 top-2 h-1.5 w-2.5 -rotate-45 border-b-2 border-l-2 border-white" />
        </div>
      </div>

      <div>
        <p
          className={`text-[9px] font-semibold tracking-[0.25em] ${
            dark ? "text-violet-300" : "text-violet-600"
          }`}
        >
          CORPORATE
        </p>

        <p
          className={`text-base font-semibold tracking-tight ${
            dark ? "text-white" : "text-zinc-900"
          }`}
        >
          Contract Audit
        </p>
      </div>
    </div>
  );
}
