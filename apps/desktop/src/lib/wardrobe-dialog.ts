import { create } from "zustand";

type WardrobeDialogState = {
  open: boolean;
  /** The control that opened the dialog gets focus back when it closes. */
  opener: HTMLElement | null;
  show: (opener?: HTMLElement) => void;
  hide: () => void;
};

/** The one wardrobe, opened from Squads, the Live tab or a keybind. */
export const useWardrobeDialog = create<WardrobeDialogState>()((set) => ({
  open: false,
  opener: null,
  show: (opener) =>
    set((state) => (state.open ? {} : { open: true, opener: opener ?? null })),
  hide: () => set({ open: false }),
}));
