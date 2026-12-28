import { describe, expect, it } from "bun:test";
import { create } from "zustand";
import {
  DEFAULT_OVERLAY_LAYOUTS,
  defaultLayouts,
} from "@/lib/stream-overlay/layout-defaults";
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

describe("Text size and widget places", () => {
  it("moves the widgets left at their default place, and only those", () => {
    const store = createTestStore();
    const placed = { x: 40, y: 60, scale: 1 };
    store.getState().setWidgetPlacement("horizontal", "vote", placed);

    store.getState().setStreamOverlayTheme({ fontScale: 1.4 });
    const { horizontal } = store.getState().streamOverlayLayouts;
    expect(horizontal.live.y).toBeGreaterThan(
      DEFAULT_OVERLAY_LAYOUTS.horizontal.live.y,
    );
    expect(horizontal.vote).toEqual(placed);

    store.getState().resetStreamOverlayTheme();
    expect(store.getState().streamOverlayLayouts.horizontal).toEqual({
      ...DEFAULT_OVERLAY_LAYOUTS.horizontal,
      vote: placed,
    });
  });

  it("resets a layout to the places that fit the text size", () => {
    const store = createTestStore();
    store.getState().setStreamOverlayTheme({ fontScale: 1.4 });
    store
      .getState()
      .setWidgetPlacement("horizontal", "live", { x: 5, y: 5, scale: 1 });
    store.getState().resetStreamOverlayLayout("horizontal");
    expect(store.getState().streamOverlayLayouts.horizontal).toEqual(
      defaultLayouts(1.4).horizontal,
    );
  });
});
