import { VOTE_GRACE_MS } from "./constants";
import type { OpenVote, VoteDecision } from "./types";

export const openVote = ({
  id,
  heroKey,
  remoteIds,
  durationS,
  now,
}: {
  id: string;
  heroKey: string;
  remoteIds: string[];
  durationS: number;
  now: number;
}): OpenVote => ({ id, heroKey, remoteIds, endsAt: now + durationS * 1000 });

/** Past this, no result can still arrive for the vote. */
export const voteClosesAt = (vote: OpenVote) => vote.endsAt + VOTE_GRACE_MS;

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
  if (!nextMatchOn) return { kind: "reject", reason: "notNextMatch" };
  if (!isSkin(remoteId)) return { kind: "reject", reason: "notASkin" };
  return { kind: "apply", remoteId };
};
