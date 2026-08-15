export function Footer() {
  return (
    <footer className="border-t border-white/5 bg-surface/40">
      <div className="mx-auto max-w-screen-2xl px-4 py-8 sm:px-6">
        <div className="flex flex-col items-center justify-between gap-4 text-sm text-muted sm:flex-row">
          <p>
            <span className="font-display font-bold text-white">
              Cine<span className="text-accent">Vote</span>
            </span>{" "}
            — Community Movie Night
          </p>
          <p className="flex items-center gap-1.5">
            Built by{" "}
            <span className="font-display font-bold text-white">Komla</span>
          </p>
        </div>
      </div>
    </footer>
  );
}
