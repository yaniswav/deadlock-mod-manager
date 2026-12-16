import { create } from "zustand";
import type { VoteDecision } from "./types";

export type StreamActivityRejection =
  | Extract<VoteDecision, { kind: "reject" }>["reason"]
  | "unavailable";

/** What happened this session; never names a viewer. */
export type StreamActivity = { at: number; hero: string } & (
  | { kind: "voteStarted"; auto: boolean }
  | { kind: "voteWon"; skin: string; votes: number; total: number }
  | { kind: "voteNoVotes" }
  | { kind: "voteRejected"; reason: StreamActivityRejection }
  | { kind: "suggestion" }
);

export const ACTIVITY_LIMIT = 20;

export const withActivity = (
  log: readonly StreamActivity[],
  entry: StreamActivity,
): StreamActivity[] => [entry, ...log].slice(0, ACTIVITY_LIMIT);

/** Not persisted: the log covers the app session only. */
export const useStreamActivity = create<{ log: StreamActivity[] }>()(() => ({
  log: [],
}));

export const logStreamActivity = (entry: StreamActivity) =>
  useStreamActivity.setState(({ log }) => ({ log: withActivity(log, entry) }));
