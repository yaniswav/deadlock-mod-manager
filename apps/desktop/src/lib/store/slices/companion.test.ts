import { describe, expect, it } from "bun:test";
import { create } from "zustand";
import {
  COMPANION_RATED_MATCHES,
  type CompanionState,
  createCompanionSlice,
} from "./companion";

const createTestStore = () => create<CompanionState>()(createCompanionSlice);

describe("companion slice", () => {
  it("shows the live cards until they are switched off", () => {
    const store = createTestStore();
    expect(store.getState().companionLiveCards).toBe(true);
    store.getState().setCompanionLiveCards(false);
    expect(store.getState().companionLiveCards).toBe(false);
  });

  it("keeps each card's rating per match", () => {
    const store = createTestStore();
    store.getState().rateCompanion("m1", "build", true);
    store.getState().rateCompanion("m1", "nextBuy", false);
    store.getState().rateCompanion("m1", "build", false);
    expect(store.getState().companionUseful).toEqual({
      m1: { build: false, nextBuy: false },
    });
  });

  it("keeps only the newest rated matches", () => {
    const store = createTestStore();
    for (let match = 0; match <= COMPANION_RATED_MATCHES; match += 1) {
      store.getState().rateCompanion(`m${match}`, "build", true);
    }
    const kept = Object.keys(store.getState().companionUseful);
    expect(kept).toHaveLength(COMPANION_RATED_MATCHES);
    expect(kept).not.toContain("m0");
    expect(kept).toContain(`m${COMPANION_RATED_MATCHES}`);
  });

  it("notes a match the cards showed without touching its answers", () => {
    const store = createTestStore();
    store.getState().noteCompanionMatch("m1");
    expect(store.getState().companionUseful).toEqual({ m1: {} });
    store.getState().rateCompanion("m1", "build", true);
    store.getState().noteCompanionMatch("m1");
    expect(store.getState().companionUseful).toEqual({ m1: { build: true } });
  });
});
