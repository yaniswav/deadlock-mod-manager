import { create } from "zustand";
import type { OpenVote } from "./types";

/** Not persisted: a vote never outlives the app session. */
export const useStreamVote = create<{ vote: OpenVote | null }>()(() => ({
  vote: null,
}));

type VoteDraft = {
  hero: string | null;
  selected: readonly string[];
};

/** The manual vote being set up, kept across tabs until it starts. */
export const useStreamVoteDraft = create<VoteDraft>()(() => ({
  hero: null,
  selected: [],
}));
