import { create } from 'zustand';

export type GoPremiumFeature = 'interview' | 'export' | 'template' | 'docx';

interface UIState {
  goPremiumFeature: GoPremiumFeature | null;
  openGoPremium: (feature: GoPremiumFeature) => void;
  closeGoPremium: () => void;
}

export const useUIStore = create<UIState>((set) => ({
  goPremiumFeature: null,
  openGoPremium: (goPremiumFeature) => set({ goPremiumFeature }),
  closeGoPremium: () => set({ goPremiumFeature: null }),
}));
