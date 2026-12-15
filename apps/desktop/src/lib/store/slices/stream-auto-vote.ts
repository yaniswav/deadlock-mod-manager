import type { StateCreator } from "zustand";
import {
  clampAutoVote,
  DEFAULT_STREAM_AUTO_VOTE,
  type StreamAutoVote,
} from "@/lib/stream-overlay/auto-vote";
import {
  type HeroTally,
  recordHeroPlayed,
} from "@/lib/stream-overlay/hero-tally";

export type StreamAutoVoteState = {
  streamAutoVote: StreamAutoVote;
  /** Matches finished per hero while the overlay ran; predicts the next vote's hero. */
  streamHeroTally: HeroTally;
  /** Per hero key, the skins chat may get in an auto vote; none listed allows every clean one. */
  streamVoteSkins: Record<string, string[]>;
  setStreamAutoVote: (settings: Partial<StreamAutoVote>) => void;
  recordStreamHeroPlayed: (hero: string, at: number) => void;
  setStreamVoteSkins: (hero: string, remoteIds: string[]) => void;
};

export const streamAutoVoteDeepMergeKeys = [
  "streamAutoVote",
] as const satisfies readonly (keyof StreamAutoVoteState)[];

export const createStreamAutoVoteSlice: StateCreator<
  StreamAutoVoteState,
  [],
  [],
  StreamAutoVoteState
> = (set) => ({
  streamAutoVote: DEFAULT_STREAM_AUTO_VOTE,
  streamHeroTally: {},
  streamVoteSkins: {},

  setStreamAutoVote: (settings) =>
    set((state) => ({
      streamAutoVote: clampAutoVote({ ...state.streamAutoVote, ...settings }),
    })),

  recordStreamHeroPlayed: (hero, at) =>
    set((state) => ({
      streamHeroTally: recordHeroPlayed(state.streamHeroTally, hero, at),
    })),

  setStreamVoteSkins: (hero, remoteIds) =>
    set((state) => {
      const { [hero]: _previous, ...rest } = state.streamVoteSkins;
      return {
        streamVoteSkins: remoteIds.length
          ? { ...rest, [hero]: [...new Set(remoteIds)] }
          : rest,
      };
    }),
});
