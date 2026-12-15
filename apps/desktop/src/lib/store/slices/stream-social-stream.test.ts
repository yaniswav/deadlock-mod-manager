import { describe, expect, it } from "bun:test";
import { create } from "zustand";
import {
  createStreamSocialStreamSlice,
  type StreamSocialStreamState,
} from "./stream-social-stream";

const createTestStore = () =>
  create<StreamSocialStreamState>()(createStreamSocialStreamSlice);

describe("Social Stream Ninja settings", () => {
  it("starts off, hosted, without a session, on the app's default port", () => {
    expect(createTestStore().getState().streamSocialStream).toEqual({
      enabled: false,
      mode: "hosted",
      session: "",
      port: 3003,
    });
  });

  it("saves the session ID as Social Stream Ninja joins it and keeps the last one over anything else", () => {
    const store = createTestStore();
    const sessionAfter = (session: string) => {
      store.getState().setStreamSocialStream({ session });
      return store.getState().streamSocialStream.session;
    };

    expect(sessionAfter(" Fixture_Ses-1 ")).toBe("Fixture_Ses_1");
    expect(sessionAfter("has space")).toBe("Fixture_Ses_1");
    expect(sessionAfter("https://socialstream.ninja/dock.html?session=x")).toBe(
      "Fixture_Ses_1",
    );
    expect(sessionAfter("s".repeat(81))).toBe("Fixture_Ses_1");
    expect(sessionAfter("s".repeat(80))).toBe("s".repeat(80));
    expect(sessionAfter("   ")).toBe("");
  });

  it("keeps the port a whole number from 1024 to 65535", () => {
    const store = createTestStore();
    const portAfter = (port: number) => {
      store.getState().setStreamSocialStream({ port });
      return store.getState().streamSocialStream.port;
    };

    expect(portAfter(3000.6)).toBe(3001);
    expect(portAfter(80)).toBe(1024);
    expect(portAfter(70_000)).toBe(65_535);
    expect(portAfter(Number.NaN)).toBe(3003);
  });

  it("changes the switch and mode without touching the rest", () => {
    const store = createTestStore();
    store.getState().setStreamSocialStream({ session: "abc", port: 3000 });
    store.getState().setStreamSocialStream({ enabled: true, mode: "local" });
    expect(store.getState().streamSocialStream).toEqual({
      enabled: true,
      mode: "local",
      session: "abc",
      port: 3000,
    });
  });
});
