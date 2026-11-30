import { create } from "zustand";
import { workspaces } from "@/config/workspaces";

/** Local UI state only. Server data lives in TanStack Query, shareable state in the URL. */
type UiState = {
  paletteOpen: boolean;
  drawerOpen: boolean;
  workspaceId: string;
  setPaletteOpen: (open: boolean) => void;
  setDrawerOpen: (open: boolean) => void;
  setWorkspaceId: (id: string) => void;
};

export const useUi = create<UiState>()((set) => ({
  paletteOpen: false,
  drawerOpen: false,
  workspaceId: workspaces[0].id,
  setPaletteOpen: (paletteOpen) => set({ paletteOpen }),
  setDrawerOpen: (drawerOpen) => set({ drawerOpen }),
  setWorkspaceId: (workspaceId) => set({ workspaceId }),
}));
