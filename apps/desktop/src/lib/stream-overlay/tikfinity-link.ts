import { create } from "zustand";

/** Whether DMM's own TikFinity connection is up; null while it isn't listening. */
export const useTikFinityLink = create<{ connected: boolean | null }>()(() => ({
  connected: null,
}));
