import { create } from "zustand";

export type VoteTallies = { voteId: string; tallies: readonly number[] };

const total = (tallies: readonly number[]) =>
  tallies.reduce((sum, count) => sum + count, 0);

/** Each overlay page counts chat on its own; the fuller count wins. */
export const mergeTallies = (
  current: VoteTallies | null,
  next: VoteTallies,
): VoteTallies =>
  current?.voteId === next.voteId &&
  total(current.tallies) > total(next.tallies)
    ? current
    : next;

/** Not persisted: the live count of the open vote, as the overlay reports it. */
export const useStreamVoteTallies = create<{ current: VoteTallies | null }>()(
  () => ({ current: null }),
);
