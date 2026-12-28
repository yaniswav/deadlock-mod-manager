import { resolveLocalModHero } from "@/lib/mods/hero-resolution";
import type { BridgeStatus } from "@/types/generated/BridgeStatus";
import { type LocalMod, ModStatus } from "@/types/mods";

type NsfwSkinMod = Pick<
  LocalMod,
  "name" | "hero" | "status" | "isNSFW" | "detectedHero" | "heroOverride"
>;

/** `hero` is null when DMM can't tell the mod's hero: it still shows on stream. */
export type NsfwSkin<T> = { hero: string | null; mod: T };

/** Enabled NSFW mods by hero, the ones with no known hero last: what the game can show on stream. */
const isNsfwOn = (mod: NsfwSkinMod) =>
  mod.status === ModStatus.Installed && mod.isNSFW;

export const countNsfwSkinsOn = (mods: readonly NsfwSkinMod[]) =>
  mods.filter(isNsfwOn).length;

export const installedNsfwSkins = <T extends NsfwSkinMod>(
  mods: readonly T[],
): NsfwSkin<T>[] =>
  mods
    .filter(isNsfwOn)
    .map((mod) => ({ hero: resolveLocalModHero(mod).hero || null, mod }))
    .sort((a, b) =>
      a.hero === null || b.hero === null
        ? Number(a.hero === null) - Number(b.hero === null)
        : a.hero.localeCompare(b.hero),
    );

type StreamReadyId =
  | "overlay"
  | "twitch"
  | "tiktok"
  | "socialStream"
  | "gameRunning"
  | "bridge"
  | "nextMatchSkins"
  | "nsfw"
  | "obs"
  | "scenes";

export type StreamReadyRow = {
  id: StreamReadyId;
  /** "checking" only while the bridge status is still unknown; "info" while Deadlock is closed, no overlay page is open or where next-match skins can't run; "silent" while TikFinity answers but no chat came through. */
  state: "ok" | "warn" | "checking" | "info" | "silent";
};

export type StreamReadyInput = {
  overlayRunning: boolean;
  /** Overlay pages open in OBS or a browser, null while unknown. */
  overlayPages: number | null;
  twitchChannelSet: boolean;
  tiktokEnabled: boolean;
  /** Null while the overlay is off, or before the first answer. */
  tikFinityConnected: boolean | null;
  /** A TikTok message came through since the overlay started listening. */
  tikTokChatRead: boolean;
  socialStreamEnabled: boolean;
  /** On with a session ID DMM can join. */
  socialStreamReady: boolean;
  bridge: BridgeStatus | null;
  bridgeCheckFailed: boolean;
  nextMatchSkinsSupported: boolean;
  nextMatchSkinsOn: boolean;
  streamSafeMode: boolean;
  nsfwSkinsOn: number;
  /** Null until the streamer tries to connect to OBS this session. */
  obsConnected: boolean | null;
  /** Null while scene switching is off or DMM can't tell. */
  sceneSwitchingWorks: boolean | null;
  gameRunning: boolean;
};

const row = (id: StreamReadyId, ok: boolean): StreamReadyRow => ({
  id,
  state: ok ? "ok" : "warn",
});

const bridgeRow = (input: StreamReadyInput): StreamReadyRow => {
  if (input.bridge !== null) return row("bridge", input.bridge === "current");
  return { id: "bridge", state: input.bridgeCheckFailed ? "warn" : "checking" };
};

export const streamReadyRows = (input: StreamReadyInput): StreamReadyRow[] => [
  // Like the closed game, not a set-up problem: OBS may open later.
  input.overlayRunning && input.overlayPages === 0
    ? { id: "overlay", state: "info" }
    : row("overlay", input.overlayRunning),
  ...(input.twitchChannelSet ||
  !(input.tiktokEnabled || input.socialStreamEnabled)
    ? [row("twitch", input.twitchChannelSet)]
    : []),
  ...(input.tiktokEnabled
    ? [
        input.tikFinityConnected === null
          ? ({ id: "tiktok", state: "info" } satisfies StreamReadyRow)
          : input.tikFinityConnected && !input.tikTokChatRead
            ? ({ id: "tiktok", state: "silent" } satisfies StreamReadyRow)
            : row("tiktok", input.tikFinityConnected),
      ]
    : []),
  ...(input.socialStreamEnabled
    ? [row("socialStream", input.socialStreamReady)]
    : []),
  ...(input.obsConnected === null ? [] : [row("obs", input.obsConnected)]),
  ...(input.sceneSwitchingWorks === false ? [row("scenes", false)] : []),
  // Not a set-up problem: the Game pill stays neutral until Deadlock starts.
  { id: "gameRunning", state: input.gameRunning ? "ok" : "info" },
  bridgeRow(input),
  input.nextMatchSkinsSupported
    ? row("nextMatchSkins", input.nextMatchSkinsOn)
    : { id: "nextMatchSkins", state: "info" },
  ...(input.streamSafeMode ? [row("nsfw", input.nsfwSkinsOn === 0)] : []),
];
