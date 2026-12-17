import { VOTE_GRACE_MS, VOTE_RECOVERY_MS } from "./constants";
import type { OpenVote, VoteDecision } from "./types";

export const openVote = ({
  id,
  heroKey,
  remoteIds,
  durationS,
  now,
  champion = false,
}: {
  id: string;
  heroKey: string;
  remoteIds: string[];
  durationS: number;
  now: number;
  champion?: boolean;
}): OpenVote => ({
  id,
  heroKey,
  remoteIds,
  endsAt: now + durationS * 1000,
  champion,
});

/** A manual vote's rows: a ticked current skin leads as the champion. */
export const withChampion = (
  picked: readonly string[],
  current: string | null,
) =>
  current !== null && picked.includes(current)
    ? {
        remoteIds: [current, ...picked.filter((id) => id !== current)],
        champion: true,
      }
    : { remoteIds: [...picked], champion: false };

/** The options that are not the current skin. */
export const challengers = (vote: Pick<OpenVote, "champion" | "remoteIds">) =>
  vote.champion ? vote.remoteIds.slice(1) : vote.remoteIds;

/** Past this, no result can still arrive for the vote. */
export const voteClosesAt = (vote: OpenVote) =>
  vote.endsAt + (vote.restored ? VOTE_RECOVERY_MS : VOTE_GRACE_MS);

/**
 * A vote saved before the app restarted, or null once no result can reach it.
 * The page keeps counting and retries its result while the app is down, so a
 * restored vote waits longer for it.
 */
export const restoreVote = (saved: OpenVote, now: number): OpenVote | null => {
  const restored = { ...saved, restored: true };
  return now < voteClosesAt(restored) ? restored : null;
};

/**
 * What to do with a result the overlay page posted. A result for no open vote
 * (a second page, a vote already closed) is ignored; anything else that does
 * not hold is rejected without touching the game.
 */
export const acceptVoteResult = (
  vote: OpenVote | null,
  result: { voteId: string; option: number },
  {
    now,
    nextMatchOn,
    isSkin,
  }: {
    now: number;
    /** The game runs and picks go into the next match. */
    nextMatchOn: boolean;
    /** Still a skin of the vote's hero the user can wear. */
    isSkin: (remoteId: string) => boolean;
  },
): VoteDecision => {
  if (!vote || result.voteId !== vote.id) return { kind: "ignore" };
  if (now > voteClosesAt(vote)) return { kind: "reject", reason: "expired" };
  const remoteId = Number.isInteger(result.option)
    ? vote.remoteIds[result.option]
    : undefined;
  if (remoteId === undefined) return { kind: "reject", reason: "badOption" };
  if (vote.champion && result.option === 0) return { kind: "keep" };
  if (!nextMatchOn) return { kind: "reject", reason: "notNextMatch" };
  if (!isSkin(remoteId)) return { kind: "reject", reason: "notASkin" };
  return { kind: "apply", remoteId };
};
