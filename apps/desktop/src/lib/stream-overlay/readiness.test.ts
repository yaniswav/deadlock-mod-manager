import { describe, expect, it } from "bun:test";
import { ModStatus } from "@/types/mods";
import {
  installedNsfwSkins,
  type StreamReadyInput,
  streamReadyRows,
} from "./readiness";

const mod = (
  remoteId: string,
  overrides: Partial<{
    hero: string | null;
    status: ModStatus;
    isNSFW: boolean;
    heroOverride: string | null;
  }> = {},
) => ({
  remoteId,
  name: "Untitled",
  hero: "Haze",
  status: ModStatus.Installed,
  isNSFW: true,
  detectedHero: null,
  ...overrides,
});

describe("installedNsfwSkins", () => {
  it("lists enabled NSFW mods by hero, the ones with no known hero last", () => {
    const skins = installedNsfwSkins([
      mod("vindicta", { hero: "Vindicta" }),
      mod("safe", { isNSFW: false }),
      mod("off", { status: ModStatus.Downloaded }),
      mod("no-hero", { hero: null }),
      mod("haze"),
      mod("manual", { hero: null, heroOverride: "Bebop" }),
    ]);
    expect(skins.map((skin) => `${skin.hero}:${skin.mod.remoteId}`)).toEqual([
      "Bebop:manual",
      "Haze:haze",
      "Vindicta:vindicta",
      "null:no-hero",
    ]);
  });
});

const states = (input: StreamReadyInput) =>
  streamReadyRows(input).map(({ id, state }) => `${id}:${state}`);

describe("streamReadyRows", () => {
  const ready: StreamReadyInput = {
    overlayRunning: true,
    overlayPages: 1,
    twitchChannelSet: true,
    tiktokEnabled: false,
    tikFinityConnected: true,
    tikTokChatRead: true,
    socialStreamEnabled: false,
    socialStreamReady: false,
    bridge: "current",
    bridgeCheckFailed: false,
    nextMatchSkinsSupported: true,
    nextMatchSkinsOn: true,
    streamSafeMode: true,
    nsfwSkinsOn: 0,
    obsConnected: null,
    sceneSwitchingWorks: null,
    gameRunning: true,
  };

  it("shows scene switching only when DMM can tell it fails", () => {
    const scenesRow = (sceneSwitchingWorks: boolean | null) =>
      states({ ...ready, obsConnected: true, sceneSwitchingWorks }).filter(
        (entry) => entry.startsWith("scenes"),
      );
    expect(scenesRow(null)).toEqual([]);
    expect(scenesRow(true)).toEqual([]);
    expect(scenesRow(false)).toEqual(["scenes:warn"]);
  });

  it("is all ok when everything is set up", () => {
    expect(states(ready)).toEqual([
      "overlay:ok",
      "twitch:ok",
      "gameRunning:ok",
      "bridge:ok",
      "nextMatchSkins:ok",
      "nsfw:ok",
    ]);
  });

  it("warns for each missing piece", () => {
    expect(
      states({
        overlayRunning: false,
        overlayPages: null,
        twitchChannelSet: false,
        tiktokEnabled: false,
        tikFinityConnected: null,
        tikTokChatRead: false,
        socialStreamEnabled: false,
        socialStreamReady: false,
        bridge: "notInstalled",
        bridgeCheckFailed: false,
        nextMatchSkinsSupported: true,
        nextMatchSkinsOn: false,
        streamSafeMode: true,
        nsfwSkinsOn: 2,
        obsConnected: null,
        sceneSwitchingWorks: null,
        gameRunning: true,
      }),
    ).toEqual([
      "overlay:warn",
      "twitch:warn",
      "gameRunning:ok",
      "bridge:warn",
      "nextMatchSkins:warn",
      "nsfw:warn",
    ]);
  });

  it("tells a running overlay nothing shows from one on screen", () => {
    expect(states({ ...ready, overlayPages: 0 })).toContain("overlay:info");
    expect(states({ ...ready, overlayPages: null })).toContain("overlay:ok");
    expect(
      states({ ...ready, overlayRunning: false, overlayPages: 0 }),
    ).toContain("overlay:warn");
  });

  it("only counts a current bridge as ready, and waits on an unknown one", () => {
    expect(states({ ...ready, bridge: "outdated" })).toContain("bridge:warn");
    expect(states({ ...ready, bridge: "incompatible" })).toContain(
      "bridge:warn",
    );
    expect(states({ ...ready, bridge: null })).toContain("bridge:checking");
    expect(
      states({ ...ready, bridge: null, bridgeCheckFailed: true }),
    ).toContain("bridge:warn");
  });

  it("only informs about next-match skins where they can't run", () => {
    expect(
      states({
        ...ready,
        nextMatchSkinsSupported: false,
        nextMatchSkinsOn: false,
      }),
    ).toContain("nextMatchSkins:info");
  });

  it("follows the TikFinity connection, and only informs before there is one", () => {
    const tiktok = { ...ready, tiktokEnabled: true };
    expect(states({ ...tiktok, tikFinityConnected: false })).toContain(
      "tiktok:warn",
    );
    expect(states({ ...tiktok, tikFinityConnected: null })).toContain(
      "tiktok:info",
    );
  });

  it("only confirms TikTok chat once a message was read", () => {
    const tiktok = { ...ready, tiktokEnabled: true, tikFinityConnected: true };
    expect(states({ ...tiktok, tikTokChatRead: false })).toContain(
      "tiktok:silent",
    );
    expect(states({ ...tiktok, tikTokChatRead: true })).toContain("tiktok:ok");
  });

  it("lists TikTok chat after Twitch while it is on", () => {
    expect(states({ ...ready, tiktokEnabled: true })).toEqual([
      "overlay:ok",
      "twitch:ok",
      "tiktok:ok",
      "gameRunning:ok",
      "bridge:ok",
      "nextMatchSkins:ok",
      "nsfw:ok",
    ]);
  });

  it("lists Social Stream Ninja after TikTok while it is on, warning without a session", () => {
    expect(
      states({
        ...ready,
        tiktokEnabled: true,
        socialStreamEnabled: true,
        socialStreamReady: true,
      }),
    ).toEqual([
      "overlay:ok",
      "twitch:ok",
      "tiktok:ok",
      "socialStream:ok",
      "gameRunning:ok",
      "bridge:ok",
      "nextMatchSkins:ok",
      "nsfw:ok",
    ]);
    expect(states({ ...ready, socialStreamEnabled: true })).toContain(
      "socialStream:warn",
    );
  });

  it("leaves the Twitch row out when another chat source is on and no channel is set", () => {
    const noTwitch = { ...ready, twitchChannelSet: false };
    expect(states({ ...noTwitch, tiktokEnabled: true })).not.toContain(
      "twitch:warn",
    );
    expect(states({ ...noTwitch, socialStreamEnabled: true })).not.toContain(
      "twitch:warn",
    );
    expect(states({ ...ready, tiktokEnabled: true })).toContain("twitch:ok");
  });

  it("drops the NSFW row when stream-safe mode is off", () => {
    expect(
      states({ ...ready, streamSafeMode: false, nsfwSkinsOn: 3 }),
    ).not.toContain("nsfw:warn");
    expect(streamReadyRows({ ...ready, streamSafeMode: false })).toHaveLength(
      5,
    );
  });

  it("informs while Deadlock is closed, apart from the set-up rows", () => {
    expect(states({ ...ready, gameRunning: false })).toEqual([
      "overlay:ok",
      "twitch:ok",
      "gameRunning:info",
      "bridge:ok",
      "nextMatchSkins:ok",
      "nsfw:ok",
    ]);
  });

  it("lists OBS only once the streamer tried to connect", () => {
    expect(states(ready).some((s) => s.startsWith("obs:"))).toBe(false);
    expect(states({ ...ready, obsConnected: true })).toContain("obs:ok");
    expect(states({ ...ready, obsConnected: false })).toContain("obs:warn");
  });
});
