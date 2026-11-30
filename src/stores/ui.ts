import { create } from "zustand";

/** Local UI state only. Server data lives in TanStack Query, shareable state in the URL. */
type UiState = {
  paletteOpen: boolean;
  drawerOpen: boolean;
  setPaletteOpen: (open: boolean) => void;
  setDrawerOpen: (open: boolean) => void;
};

export const useUi = create<UiState>()((set) => ({
  paletteOpen: false,
  drawerOpen: false,
  setPaletteOpen: (paletteOpen) => set({ paletteOpen }),
  setDrawerOpen: (drawerOpen) => set({ drawerOpen }),
}));
