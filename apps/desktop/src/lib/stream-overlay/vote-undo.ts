import type { OpenVote } from "./types";

type RestoreContext = {
  current: OpenVote | null;
  /** The id of the last vote started since the cancel, or the cancelled one's. */
  latestStartedId: string;
  /** The Stream overlay is still on, so something counts the vote. */
  overlayOn: boolean;
  now: number;
};

/**
 * A cancelled vote comes back only into an empty slot no other vote took
 * meanwhile, only while the overlay runs, and only while it still runs.
 */
export const canRestoreVote = (
  cancelled: OpenVote,
  { current, latestStartedId, overlayOn, now }: RestoreContext,
): boolean =>
  current === null &&
  latestStartedId === cancelled.id &&
  overlayOn &&
  now < cancelled.endsAt;
