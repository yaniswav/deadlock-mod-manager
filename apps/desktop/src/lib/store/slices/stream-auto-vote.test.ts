import { describe, expect, it } from "bun:test";
import { create } from "zustand";
import {
  createStreamAutoVoteSlice,
  type StreamAutoVoteState,
} from "./stream-auto-vote";

const createTestStore = () =>
  create<StreamAutoVoteState>()(createStreamAutoVoteSlice);

describe("automatic vote settings", () => {
  it("starts off, guessing the hero from what the streamer plays", () => {
    expect(createTestStore().getState().streamAutoVote).toEqual({
      enabled: false,
      durationS: 60,
      options: 3,
      heroes: [],
      heroMode: "predicted",
    });
  });

  it("clamps what it saves", () => {
    const store = createTestStore();
    store.getState().setStreamAutoVote({ durationS: 1000, options: 0 });
    expect(store.getState().streamAutoVote).toMatchObject({
      durationS: 180,
      options: 2,
    });
  });

  it("forgets a hero's approved skins once none is left", () => {
    const store = createTestStore();
    store.getState().setStreamVoteSkins("Haze", ["1", "2", "2"]);
    store.getState().setStreamVoteSkins("Mina", ["3"]);
    expect(store.getState().streamVoteSkins).toEqual({
      Haze: ["1", "2"],
      Mina: ["3"],
    });
    store.getState().setStreamVoteSkins("Haze", []);
    expect(store.getState().streamVoteSkins).toEqual({ Mina: ["3"] });
  });

  it("tallies finished matches per hero", () => {
    const store = createTestStore();
    store.getState().recordStreamHeroPlayed("Haze", 10);
    store.getState().recordStreamHeroPlayed("Haze", 20);
    expect(store.getState().streamHeroTally).toEqual({
      Haze: { count: 2, lastPlayedAt: 20 },
    });
  });
});
