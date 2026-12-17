import { create } from "zustand";

export type VoteTallies = { voteId: string; tallies: readonly number[] };

export const totalVotes = (tallies: readonly number[]) =>
  tallies.reduce((sum, count) => sum + count, 0);

/** Each overlay page counts chat on its own; the fuller count wins. */
export const mergeTallies = (
  current: VoteTallies | null,
  next: VoteTallies,
): VoteTallies =>
  current?.voteId === next.voteId &&
  totalVotes(current.tallies) > totalVotes(next.tallies)
    ? current
    : next;

/** Not persisted: the live count of the open vote, as the overlay reports it. */
export const useStreamVoteTallies = create<{ current: VoteTallies | null }>()(
  () => ({ current: null }),
);

/** A vote that closed without a final result: a non-zero count means chat voted but the result was lost. */
export const closedVoteOutcome = (
  voteId: string,
  counted: VoteTallies | null,
): "noVotes" | "resultLost" =>
  counted?.voteId === voteId && totalVotes(counted.tallies) > 0
    ? "resultLost"
    : "noVotes";
