import { create } from "zustand";
import { voteSessionOf } from "./vote-group";

export type VoteTallies = { voteId: string; tallies: readonly number[] };

/** Live counts by vote id; an "all at once" vote has one per hero. */
export type CountedVotes = Readonly<Record<string, VoteTallies>>;

export const totalVotes = (tallies: readonly number[]) =>
  tallies.reduce((sum, count) => sum + count, 0);

/** A tie keeps the current skin, as the widget says; without one, the first tied option wins. */
export const leadingOption = (
  tallies: readonly number[],
  champion: boolean,
) => {
  const most = Math.max(...tallies);
  const first = tallies.indexOf(most);
  return champion && tallies.lastIndexOf(most) !== first ? 0 : first;
};

/** Each overlay page counts chat on its own; the fuller count wins. A new vote starts over. */
export const mergeTallies = (counted: CountedVotes, next: VoteTallies) => {
  const session = voteSessionOf(next.voteId);
  const kept = Object.fromEntries(
    Object.entries(counted).filter(
      ([voteId]) => voteSessionOf(voteId) === session,
    ),
  );
  const current = kept[next.voteId];
  const keepsCurrent =
    current !== undefined &&
    (totalVotes(current.tallies) > totalVotes(next.tallies) ||
      current.tallies.join() === next.tallies.join());
  // Unchanged counts keep the same object, so the live panel does not re-render.
  if (
    keepsCurrent &&
    Object.keys(kept).length === Object.keys(counted).length
  ) {
    return counted;
  }
  return { ...kept, [next.voteId]: keepsCurrent ? current : next };
};

/** One vote's live count, empty before any came in. */
export const talliesOf = (counted: CountedVotes, voteId: string) =>
  counted[voteId]?.tallies ?? [];

/** Not persisted: the live count of the open vote, as the overlay reports it. */
export const useStreamVoteTallies = create<{ counted: CountedVotes }>()(() => ({
  counted: {},
}));
