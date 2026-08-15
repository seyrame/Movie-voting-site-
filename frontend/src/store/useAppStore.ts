import { create } from "zustand";

type View = "site" | "admin";

interface AppState {
  view: View;
  setView: (view: View) => void;
  isRecommendModalOpen: boolean;
  openRecommendModal: () => void;
  closeRecommendModal: () => void;
}

export const useAppStore = create<AppState>((set) => ({
  view: "site",
  setView: (view) => set({ view }),
  isRecommendModalOpen: false,
  openRecommendModal: () => set({ isRecommendModalOpen: true }),
  closeRecommendModal: () => set({ isRecommendModalOpen: false }),
}));
