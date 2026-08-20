export function Footer() {
  return (
    <footer className="border-t border-white/5 bg-surface/40">
      <div className="mx-auto max-w-screen-2xl px-4 py-10 sm:px-6">
        <div className="flex flex-col items-center justify-between gap-6 text-sm text-muted sm:flex-row sm:items-center">
          <p className="flex flex-col items-center gap-1 sm:items-start">
            <span className="font-display text-lg font-extrabold tracking-tight text-white">
              Cine<span className="text-accent">Vote</span>
            </span>
            <span className="text-xs uppercase tracking-[0.25em] text-muted/70">
              Community Movie Night
            </span>
          </p>

          <div className="flex flex-col items-center gap-1.5 text-center sm:items-end sm:text-right">
            <p className="text-sm">
              <span className="text-muted/70">Built by </span>
              <span className="font-display font-bold text-white">Komla</span>
            </p>
            <p className="flex items-center gap-2">
              <span className="h-px w-8 bg-gradient-to-r from-transparent to-rating/50" />
              <span className="text-muted/70">Powered by </span>
              <span className="font-display font-bold text-white">
                The Innovation Centre
              </span>
              <span className="h-px w-8 bg-gradient-to-l from-transparent to-rating/50" />
            </p>
          </div>
        </div>
      </div>
    </footer>
  );
}