import type { OpenVote } from "./types";

/** A cancelled vote comes back only into an empty slot and only while it still runs. */
export const canRestoreVote = (
  cancelled: OpenVote,
  current: OpenVote | null,
  now: number,
): boolean => current === null && now < cancelled.endsAt;
