import { describe, expect, it } from "bun:test";
import { create } from "zustand";
import {
  createStreamAutoVoteSlice,
  type StreamAutoVoteState,
} from "./stream-auto-vote";

const createTestStore = () =>
  create<StreamAutoVoteState>()(createStreamAutoVoteSlice);

describe("automatic vote settings", () => {
  it("starts off, guessing the hero, after real matches only", () => {
    expect(createTestStore().getState().streamAutoVote).toEqual({
      enabled: false,
      durationS: 60,
      options: 3,
      heroes: [],
      heroMode: "predicted",
      modes: ["standard", "streetBrawl", "unknown"],
      format: "single",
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

  it("forgets a hero's unticked skins once none is left", () => {
    const store = createTestStore();
    store.getState().setStreamUntickedSkins("Haze", ["1", "2", "2"]);
    store.getState().setStreamUntickedSkins("Mina", ["3"]);
    expect(store.getState().streamUntickedSkins).toEqual({
      Haze: ["1", "2"],
      Mina: ["3"],
    });
    store.getState().setStreamUntickedSkins("Haze", []);
    expect(store.getState().streamUntickedSkins).toEqual({ Mina: ["3"] });
  });

  it("tallies finished matches per hero", () => {
    const store = createTestStore();
    store.getState().recordStreamHeroPlayed("Haze", 10);
    store.getState().recordStreamHeroPlayed("Haze", 20);
    expect(store.getState().streamHeroTally).toEqual({
      Haze: { count: 2, lastPlayedAt: 20 },
    });
  });

  it("counts the skins votes offered, for least-shown picks", () => {
    const store = createTestStore();
    store.getState().recordStreamSkinOffers(["1", "2"], 10);
    store.getState().recordStreamSkinOffers(["1"], 20);
    expect(store.getState().streamSkinOffers).toEqual({
      "1": { count: 2, lastAt: 20 },
      "2": { count: 1, lastAt: 10 },
    });
  });

  it("remembers the hero voted on last across sessions", () => {
    const store = createTestStore();
    expect(store.getState().streamLastVotedHero).toBeNull();
    store.getState().setStreamLastVotedHero("Mina");
    expect(store.getState().streamLastVotedHero).toBe("Mina");
  });

  it("keeps one chat pick per hero until a match that began after it ends", () => {
    const store = createTestStore();
    const pick = { id: "vote-1", remoteId: "7", at: 5 };
    store.getState().setStreamChatPick("Haze", pick);
    store.getState().setStreamChatPick("Mina", { ...pick, id: "vote-2" });
    expect(store.getState().streamChatPicks.Haze).toEqual(pick);
    store.getState().clearStreamChatPick("Haze", 5);
    expect(store.getState().streamChatPicks.Haze).toEqual(pick);
    store.getState().clearStreamChatPick("Haze", 6);
    expect(Object.keys(store.getState().streamChatPicks)).toEqual(["Mina"]);
  });
});
