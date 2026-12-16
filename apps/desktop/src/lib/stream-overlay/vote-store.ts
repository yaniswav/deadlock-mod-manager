import { create } from "zustand";
import { DEFAULT_VOTE_DURATION_S } from "./constants";
import type { OpenVote } from "./types";

/** Not persisted: a vote never outlives the app session. */
export const useStreamVote = create<{ vote: OpenVote | null }>()(() => ({
  vote: null,
}));

type VoteDraft = {
  hero: string | null;
  selected: readonly string[];
  durationS: number;
};

/** The manual vote being set up, kept across tabs until it starts. */
export const useStreamVoteDraft = create<VoteDraft>()(() => ({
  hero: null,
  selected: [],
  durationS: DEFAULT_VOTE_DURATION_S,
}));
