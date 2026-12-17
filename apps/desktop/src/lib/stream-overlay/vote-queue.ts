import {
  type AutoVoteHeroMode,
  autoVoteHeroes,
  heroVoteSkins,
  type VoteSkinContext,
} from "./auto-vote";
import type { VoteStep } from "./types";

/** Between one hero's vote closing and the next one opening. */
export const QUEUE_PAUSE_MS = 6000;

export type QueuedVote = {
  heroKey: string;
  remoteIds: string[];
  champion: boolean;
};

// shortcut: the queue lives in memory and a restart drops its remaining heroes, persist it if streamers ask
/** "Heroes in turn": one vote per hero, one after another. */
export type VoteQueue = {
  votes: QueuedVote[];
  /** The open vote's, or during the pause the next one's. */
  index: number;
  /** The open vote's id; null before the first opens and during the pause. */
  voteId: string | null;
  /** Unix ms the next vote opens, during the pause. */
  nextAt: number | null;
  /** Started after a match rather than from the Live panel. */
  auto: boolean;
};

export type VoteQueueEvent =
  | { kind: "opened"; voteId: string }
  | { kind: "voteClosed"; voteId: string; at: number }
  | { kind: "cancel" }
  | { kind: "leftHideout" }
  | { kind: "nobodyListening" };

/** The list in turn, from the hero just played; without a list, the single vote's heroes. */
export const voteQueueHeroes = (args: {
  mode: AutoVoteHeroMode;
  list: readonly string[];
  predicted: string | null;
  lastVoted: string | null;
}): string[] =>
  autoVoteHeroes({ ...args, mode: args.list.length ? "list" : args.mode });

/** Each hero's vote, in order; heroes without enough clean skins are left out. */
export const buildVoteQueue = (
  heroes: readonly string[],
  ctx: VoteSkinContext,
): QueuedVote[] =>
  heroes.flatMap((heroKey) => {
    const skins = heroVoteSkins(heroKey, ctx);
    return skins ? [{ heroKey, ...skins }] : [];
  });

export const startVoteQueue = (
  votes: QueuedVote[],
  auto: boolean,
): VoteQueue => ({ votes, index: 0, voteId: null, nextAt: null, auto });

/** The queue after `event`, or null once it has no vote left to run. */
export const advanceVoteQueue = (
  queue: VoteQueue | null,
  event: VoteQueueEvent,
): VoteQueue | null => {
  if (!queue) return null;
  switch (event.kind) {
    case "opened":
      return { ...queue, voteId: event.voteId, nextAt: null };
    case "voteClosed":
      if (event.voteId !== queue.voteId) return queue;
      return queue.index + 1 < queue.votes.length
        ? {
            ...queue,
            index: queue.index + 1,
            voteId: null,
            nextAt: event.at + QUEUE_PAUSE_MS,
          }
        : null;
    case "cancel":
      return null;
    case "leftHideout":
    case "nobodyListening":
      // The open vote still counts; no other follows it.
      return queue.voteId === null
        ? null
        : { ...queue, votes: queue.votes.slice(0, queue.index + 1) };
  }
};

/** Where the vote `voteId` sits among several heroes in turn; null outside a queue or in one of a single vote. */
export const queueStep = (
  queue: VoteQueue | null,
  voteId: string,
): VoteStep | null =>
  queue && queue.voteId === voteId && queue.votes.length > 1
    ? {
        index: queue.index + 1,
        total: queue.votes.length,
        next: queue.votes[queue.index + 1]?.heroKey ?? null,
      }
    : null;
