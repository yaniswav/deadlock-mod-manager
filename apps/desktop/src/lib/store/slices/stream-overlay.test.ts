import { describe, expect, it } from "bun:test";
import { create } from "zustand";
import {
  createStreamOverlaySlice,
  type StreamOverlaySettingsState,
} from "./stream-overlay";

const createTestStore = () =>
  create<StreamOverlaySettingsState>()(createStreamOverlaySlice);

describe("TikTok chat settings", () => {
  it("starts off on TikFinity's default port", () => {
    expect(createTestStore().getState().streamTikTok).toEqual({
      enabled: false,
      port: 21_213,
    });
  });

  it("keeps the port a whole number from 1024 to 65535", () => {
    const store = createTestStore();
    const portAfter = (port: number) => {
      store.getState().setStreamTikTok({ port });
      return store.getState().streamTikTok.port;
    };

    expect(portAfter(8080.6)).toBe(8081);
    expect(portAfter(80)).toBe(1024);
    expect(portAfter(70_000)).toBe(65_535);
    expect(portAfter(Number.NaN)).toBe(21_213);
  });

  it("changes the switch without touching the port", () => {
    const store = createTestStore();
    store.getState().setStreamTikTok({ port: 9000 });
    store.getState().setStreamTikTok({ enabled: true });
    expect(store.getState().streamTikTok).toEqual({
      enabled: true,
      port: 9000,
    });
  });
});
