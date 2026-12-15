import { describe, expect, it } from "bun:test";
import { create } from "zustand";
import type { StreamSuggestion } from "@/lib/stream-overlay/suggestion-rules";
import { type LocalMod, ModStatus } from "@/types/mods";
import {
  createStreamSuggestionsSlice,
  type StreamSuggestionsState,
} from "./stream-suggestions";

type TestState = StreamSuggestionsState & {
  localMods: Pick<LocalMod, "remoteId" | "status">[];
};

const createTestStore = (localMods: TestState["localMods"] = []) =>
  create<TestState>()((...a) => ({
    localMods,
    ...createStreamSuggestionsSlice(...a),
  }));

const suggestion = (remoteId: string): StreamSuggestion => ({
  remoteId,
  hero: "Haze",
  name: "Fixture skin",
  image: null,
  by: "Fixture Viewer",
  platform: "twitch",
  at: 0,
  status: "pending",
});

const ids = (store: ReturnType<typeof createTestStore>) =>
  store.getState().streamSuggestions.map((item) => item.remoteId);

describe("stream suggestions slice", () => {
  it("starts empty with manual approval", () => {
    const state = createTestStore().getState();
    expect(state.streamSuggestions).toEqual([]);
    expect(state.streamSuggestionsAutoApprove).toBe(false);
  });

  it("adds a mod once, and never one already in the library", () => {
    const store = createTestStore([
      { remoteId: "owned", status: ModStatus.Downloaded },
    ]);
    store.getState().addStreamSuggestion(suggestion("1"));
    store.getState().addStreamSuggestion(suggestion("1"));
    store.getState().addStreamSuggestion(suggestion("owned"));
    expect(ids(store)).toEqual(["1"]);
  });

  it("stops at 10 open suggestions", () => {
    const store = createTestStore();
    for (let index = 0; index < 12; index += 1) {
      store.getState().addStreamSuggestion(suggestion(String(index)));
    }
    expect(ids(store)).toHaveLength(10);

    store.getState().setStreamSuggestionStatus("0", "rejected");
    store.getState().addStreamSuggestion(suggestion("new"));
    expect(ids(store)).toContain("new");
  });

  it("dismisses, then clears what it is told to", () => {
    const store = createTestStore();
    store.getState().addStreamSuggestion(suggestion("1"));
    store.getState().addStreamSuggestion(suggestion("2"));
    store.getState().setStreamSuggestionStatus("1", "rejected");
    expect(store.getState().streamSuggestions[0].status).toBe("rejected");

    store.getState().dropStreamSuggestions(["1"]);
    expect(ids(store)).toEqual(["2"]);
  });
});
