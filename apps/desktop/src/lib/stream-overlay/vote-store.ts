import { create } from "zustand";
import type { OpenVote } from "./types";

/** Not persisted: a vote never outlives the app session. */
export const useStreamVote = create<{ vote: OpenVote | null }>()(() => ({
  vote: null,
}));
