import { create } from "zustand";

/** Whether the settings editor holds edits not yet applied. They live in component state, so neither is this persisted. */
export const useUnappliedDrafts = create<{ unapplied: boolean }>()(() => ({
  unapplied: false,
}));
