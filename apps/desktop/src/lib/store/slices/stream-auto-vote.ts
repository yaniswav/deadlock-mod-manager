import type { StateCreator } from "zustand";
import {
  clampAutoVote,
  DEFAULT_STREAM_AUTO_VOTE,
  recordSkinOffers,
  type SkinOffer,
  type StreamAutoVote,
} from "@/lib/stream-overlay/auto-vote";
import {
  type HeroTally,
  recordHeroPlayed,
} from "@/lib/stream-overlay/hero-tally";

/** A pick a chat vote banked for a hero; `id` is the vote's. */
type StreamChatPick = { id: string; remoteId: string; at: number };

export type StreamAutoVoteState = {
  streamAutoVote: StreamAutoVote;
  /** Matches finished per hero while the overlay ran; predicts the next vote's hero. */
  streamHeroTally: HeroTally;
  /** Per hero key, the skins the streamer unticked; every other clean one may be in a vote, new downloads included. */
  streamUntickedSkins: Record<string, string[]>;
  /** Per remote id, how often votes offered the skin; challengers go least shown first. */
  streamSkinOffers: Record<string, SkinOffer>;
  /** Where the "list" mode rotation goes on from. */
  streamLastVotedHero: string | null;
  /** Per hero key, the pick chat voted in, revealed in that hero's next match. */
  streamChatPicks: Record<string, StreamChatPick>;
  setStreamAutoVote: (settings: Partial<StreamAutoVote>) => void;
  recordStreamHeroPlayed: (hero: string, at: number) => void;
  setStreamUntickedSkins: (hero: string, remoteIds: string[]) => void;
  recordStreamSkinOffers: (remoteIds: readonly string[], at: number) => void;
  setStreamLastVotedHero: (hero: string) => void;
  setStreamChatPick: (hero: string, pick: StreamChatPick) => void;
  /** Drops the hero's pick if banked before `before`, so a pick from mid-match lasts to the next one. */
  clearStreamChatPick: (hero: string, before: number) => void;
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
  streamUntickedSkins: {},
  streamSkinOffers: {},
  streamLastVotedHero: null,
  streamChatPicks: {},

  setStreamAutoVote: (settings) =>
    set((state) => ({
      streamAutoVote: clampAutoVote({ ...state.streamAutoVote, ...settings }),
    })),

  recordStreamHeroPlayed: (hero, at) =>
    set((state) => ({
      streamHeroTally: recordHeroPlayed(state.streamHeroTally, hero, at),
    })),

  setStreamUntickedSkins: (hero, remoteIds) =>
    set((state) => {
      const { [hero]: _previous, ...rest } = state.streamUntickedSkins;
      return {
        streamUntickedSkins: remoteIds.length
          ? { ...rest, [hero]: [...new Set(remoteIds)] }
          : rest,
      };
    }),

  recordStreamSkinOffers: (remoteIds, at) =>
    set((state) => ({
      streamSkinOffers: recordSkinOffers(state.streamSkinOffers, remoteIds, at),
    })),

  setStreamLastVotedHero: (hero) => set({ streamLastVotedHero: hero }),

  setStreamChatPick: (hero, pick) =>
    set((state) => ({
      streamChatPicks: { ...state.streamChatPicks, [hero]: pick },
    })),

  clearStreamChatPick: (hero, before) =>
    set((state) => {
      const { [hero]: pick, ...rest } = state.streamChatPicks;
      return pick && pick.at < before ? { streamChatPicks: rest } : state;
    }),
});
