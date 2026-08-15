"use client";

import { lazy, Suspense } from "react";
import { Footer } from "@/components/Footer/Footer";
import { Navbar } from "@/components/Navbar/Navbar";
import { CountdownSection } from "@/sections/Countdown/CountdownSection";
import { CurrentMovies } from "@/sections/CurrentMovies/CurrentMovies";
import { FeaturedMovie } from "@/sections/FeaturedMovie/FeaturedMovie";
import { Hero } from "@/sections/Hero/Hero";
import { History } from "@/sections/History/History";
import { LeaderboardSection } from "@/sections/Leaderboard/LeaderboardSection";
import { Recommend } from "@/sections/Recommend/Recommend";
import { Trailers } from "@/sections/Trailers/Trailers";
import { Upcoming } from "@/sections/Upcoming/Upcoming";
import { Winner } from "@/sections/Winner/Winner";
import { useAppStore } from "@/store/useAppStore";

// The admin area is heavy (tabs, moderation, analytics) and rarely visited —
// code-split it so the public site stays lean.
const AdminDashboard = lazy(() =>
  import("@/sections/Admin/AdminDashboard").then((m) => ({
    default: m.AdminDashboard,
  })),
);

export default function App() {
  const view = useAppStore((s) => s.view);
  const setView = useAppStore((s) => s.setView);

  if (view === "admin") {
    return (
      <div className="min-h-svh bg-background text-text">
        <Navbar />
        <Suspense
          fallback={
            <div className="grid min-h-[70svh] place-items-center text-muted">
              Loading dashboard…
            </div>
          }
        >
          <AdminDashboard onExit={() => setView("site")} />
        </Suspense>
      </div>
    );
  }

  return (
    <div className="min-h-svh bg-background text-text">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-[200] focus:rounded-lg focus:bg-accent focus:px-4 focus:py-2 focus:text-sm focus:font-medium focus:text-white"
      >
        Skip to content
      </a>
      <Navbar />
      <main id="main">
        <Hero />
        <CountdownSection />
        <FeaturedMovie />
        <CurrentMovies />
        <Trailers />
        <LeaderboardSection />
        <Winner />
        <Recommend />
        <Upcoming />
        <History />
      </main>
      <Footer />
    </div>
  );
}
