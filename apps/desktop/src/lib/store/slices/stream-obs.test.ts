import { describe, expect, it } from "bun:test";
import { create } from "zustand";
import { createStreamObsSlice, type StreamObsState } from "./stream-obs";

const createTestStore = () => create<StreamObsState>()(createStreamObsSlice);

describe("saved OBS connection", () => {
  it("remembers nothing until the streamer asks", () => {
    expect(createTestStore().getState().streamObsSaved).toBeNull();
  });

  it("keeps the port and password, then forgets them", () => {
    const store = createTestStore();
    store.getState().setStreamObsSaved({ port: 4466, password: "fixture-pw" });
    expect(store.getState().streamObsSaved).toEqual({
      port: 4466,
      password: "fixture-pw",
    });

    store.getState().setStreamObsSaved(null);
    expect(store.getState().streamObsSaved).toBeNull();
  });
});
