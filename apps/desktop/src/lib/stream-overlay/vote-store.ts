import { create } from "zustand";
import { z } from "zod";
import type { OpenVote } from "./types";
import { restoreVote } from "./vote";

const SAVED_VOTE_KEY = "dmm-stream-open-vote";

const heroVoteSchema = z.object({
  heroKey: z.string(),
  remoteIds: z.array(z.string()),
  champion: z.boolean(),
});

const savedVoteSchema = heroVoteSchema.extend({
  id: z.string(),
  endsAt: z.number(),
  group: z
    .object({ heroes: z.array(heroVoteSchema), done: z.array(z.string()) })
    .optional(),
});

const savedVote = (): OpenVote | null => {
  if (typeof localStorage === "undefined") return null;
  const raw = localStorage.getItem(SAVED_VOTE_KEY);
  if (raw === null) return null;
  try {
    const parsed = savedVoteSchema.safeParse(JSON.parse(raw));
    return parsed.success ? restoreVote(parsed.data, Date.now()) : null;
  } catch {
    return null;
  }
};

/**
 * Kept in localStorage so a vote survives an app restart mid-count: the page
 * keeps counting and sends its result once the app is back.
 */
export const useStreamVote = create<{ vote: OpenVote | null }>()(() => ({
  vote: savedVote(),
}));

if (typeof localStorage !== "undefined") {
  useStreamVote.subscribe(({ vote }) => {
    if (vote) localStorage.setItem(SAVED_VOTE_KEY, JSON.stringify(vote));
    else localStorage.removeItem(SAVED_VOTE_KEY);
  });
}

type VoteDraft = {
  hero: string | null;
  selected: readonly string[];
};

/** The manual vote being set up, kept across tabs until it starts. */
export const useStreamVoteDraft = create<VoteDraft>()(() => ({
  hero: null,
  selected: [],
}));
