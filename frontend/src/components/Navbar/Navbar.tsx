import { useState } from "react";
import { LayoutDashboard, Menu, X } from "lucide-react";
import { useAppStore } from "@/store/useAppStore";

const navLinks = [
  { label: "Nominees", href: "#nominees" },
  { label: "Trailers", href: "#trailers" },
  { label: "Leaderboard", href: "#leaderboard" },
  { label: "Recommend", href: "#recommend" },
];

export function Navbar() {
  const [isOpen, setIsOpen] = useState(false);
  const view = useAppStore((s) => s.view);
  const setView = useAppStore((s) => s.setView);
  const isAdmin = view === "admin";

  return (
    <header className="sticky top-0 z-50 border-b border-white/5 bg-background/80 backdrop-blur">
      <nav className="mx-auto flex max-w-screen-2xl items-center justify-between px-4 py-3 sm:px-6">
        <a
          href="#home"
          onClick={() => setView("site")}
          className="flex items-center gap-2"
        >
          <span className="grid size-8 place-items-center rounded-lg bg-accent font-display text-lg font-bold text-white">
            C
          </span>
          <span className="font-display text-lg font-bold tracking-tight">
            Cine<span className="text-accent">Vote</span>
          </span>
        </a>

        {!isAdmin && (
          <ul className="hidden items-center gap-6 text-sm text-muted md:flex">
            {navLinks.map((link) => (
              <li key={link.href}>
                <a
                  href={link.href}
                  className="transition-colors hover:text-white"
                >
                  {link.label}
                </a>
              </li>
            ))}
          </ul>
        )}

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setView(isAdmin ? "site" : "admin")}
            className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-medium transition-colors ${
              isAdmin
                ? "bg-accent text-white"
                : "border border-white/10 text-muted hover:text-white"
            }`}
          >
            <LayoutDashboard className="size-4" />
            {isAdmin ? "View Site" : "Admin"}
          </button>

          {!isAdmin && (
            <button
              type="button"
              aria-label="Toggle navigation"
              className="grid size-9 place-items-center rounded-md text-muted md:hidden"
              onClick={() => setIsOpen((open) => !open)}
            >
              {isOpen ? <X className="size-5" /> : <Menu className="size-5" />}
            </button>
          )}
        </div>
      </nav>

      {!isAdmin && isOpen && (
        <div className="border-t border-white/5 md:hidden">
          <ul className="space-y-1 px-4 py-3">
            {navLinks.map((link) => (
              <li key={link.href}>
                <a
                  href={link.href}
                  className="block rounded-md px-3 py-2 text-sm text-muted hover:bg-surface hover:text-white"
                  onClick={() => setIsOpen(false)}
                >
                  {link.label}
                </a>
              </li>
            ))}
          </ul>
        </div>
      )}
    </header>
  );
}
