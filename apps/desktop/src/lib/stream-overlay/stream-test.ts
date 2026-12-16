import type { OverlayMomentKind, OverlayPhase, OverlayTestKind } from "./types";

const TEST_VOTE_PREFIX = "test-";

/** The vote id a test vote carries on the page; its results are never applied. */
export const testVoteId = (testId: string) => `${TEST_VOTE_PREFIX}${testId}`;

export const isTestVote = (voteId: string) =>
  voteId.startsWith(TEST_VOTE_PREFIX);

const IN_MATCH: ReadonlySet<OverlayPhase> = new Set([
  "loading",
  "match",
  "postgame",
]);

/** A test never covers real data: no fake match over a real one, no fake vote over a real vote. */
export const testAllowed = (
  kind: OverlayTestKind,
  { phase, voteOpen }: { phase: OverlayPhase; voteOpen: boolean },
) => {
  if (kind === "skin") return true;
  if (kind === "vote") return !voteOpen;
  return !IN_MATCH.has(phase);
};

/** The moment a test also shows, through the same banner a real one uses. */
export const TEST_MOMENTS = {
  match: "matchStart",
  vote: null,
  skin: null,
  kill: "kill",
  assist: "assist",
  death: "death",
} as const satisfies Record<OverlayTestKind, OverlayMomentKind | null>;
