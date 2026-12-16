import { create } from "zustand";

/** What happened this session; never names a viewer. */
export type StreamActivity = { at: number; hero: string } & (
  | { kind: "voteStarted"; auto: boolean }
  | { kind: "voteWon"; skin: string; votes: number; total: number }
  | { kind: "voteKept"; votes: number; total: number }
  | { kind: "voteNoVotes" }
  | { kind: "voteRejected" }
  | { kind: "suggestion" }
);

type LoggedActivity = StreamActivity & { id: number };

export const ACTIVITY_LIMIT = 20;

export const withActivity = <T extends StreamActivity>(
  log: readonly T[],
  entry: T,
): T[] => [entry, ...log].slice(0, ACTIVITY_LIMIT);

let nextId = 0;

/** Not persisted: the log covers the app session only. */
export const useStreamActivity = create<{ log: LoggedActivity[] }>()(() => ({
  log: [],
}));

export const logStreamActivity = (entry: StreamActivity) => {
  nextId += 1;
  const logged = { ...entry, id: nextId };
  useStreamActivity.setState(({ log }) => ({ log: withActivity(log, logged) }));
};
