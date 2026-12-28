import {
  type AutoVoteFormat,
  autoVoteHeroes,
  type AutoVoteHeroMode,
  type VoteSkinContext,
  walksHeroList,
} from "./auto-vote";
import type { HeroVote } from "./types";
import { buildVoteQueue, voteQueueHeroes } from "./vote-queue";

type RemoteVoteInput = {
  /** The gate the manual Start vote goes through. */
  ready: boolean;
  /** A vote is open or heroes in turn are running. */
  busy: boolean;
  format: AutoVoteFormat;
  heroMode: AutoVoteHeroMode;
  list: readonly string[];
  /** On screen or just played. */
  liveHero: string | null;
  /** `liveHero`, else the one played most. */
  predicted: string | null;
  lastVoted: string | null;
  skins: VoteSkinContext;
};

type RemoteVotePlan =
  | { kind: "start"; votes: HeroVote[] }
  | { kind: "busy" }
  | { kind: "blocked"; reason: "notReady" | "noHero" | "tooFewSkins" };

/** The votes a Stream Deck key opens, with the settings of automatic votes. */
export const planRemoteVote = ({
  ready,
  busy,
  format,
  heroMode,
  list,
  liveHero,
  predicted,
  lastVoted,
  skins,
}: RemoteVoteInput): RemoteVotePlan => {
  // First: a key pressed twice must not warn about the vote it just opened.
  if (busy) return { kind: "busy" };
  if (!ready) return { kind: "blocked", reason: "notReady" };
  const heroes = walksHeroList(format)
    ? voteQueueHeroes({ list, predicted })
    : autoVoteHeroes({
        mode: heroMode,
        list,
        // As after a match: a hero that is only played often must not stop the rotation.
        predicted: heroMode === "list" ? liveHero : predicted,
        lastVoted,
      });
  if (heroes.length === 0) return { kind: "blocked", reason: "noHero" };
  const votes = buildVoteQueue(heroes, skins);
  if (votes.length === 0) return { kind: "blocked", reason: "tooFewSkins" };
  return {
    kind: "start",
    votes: walksHeroList(format) ? votes : votes.slice(0, 1),
  };
};
