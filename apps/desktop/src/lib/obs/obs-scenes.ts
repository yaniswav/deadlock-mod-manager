import { RuntimeError } from "@deadlock-mods/common/client-errors";
import { z } from "zod";
import {
  OBS_WIDGET_IDS,
  OVERLAY_CANVAS,
  TIKTOK_GAME_TOP,
  WIDGET_PANEL_WIDTHS,
  WIDGET_SOURCE_SIZES,
} from "@/lib/stream-overlay/constants";
import {
  DEFAULT_OVERLAY_LAYOUTS,
  defaultLayouts,
} from "@/lib/stream-overlay/layout-defaults";
import { stackColumn } from "@/lib/stream-overlay/panel-heights";
import type {
  ObsWidgetId,
  OverlayLayoutPlacements,
  OverlayScenes,
  OverlayWidgetId,
  WidgetPlacement,
} from "@/lib/stream-overlay/types";
import { gameSkinSpot, gameVoteSpot } from "./game-vote";
import {
  OBS_NOT_READY,
  OBS_RESOURCE_NOT_FOUND,
  type ObsClient,
  type ObsData,
  ObsRequestError,
} from "./obs-client";
import { type LandscapeSlot, landscapeLayout } from "./tiktok-layout";

// Ported from the obs_setup_deadlock_stream.py prototype, which was checked
// against OBS 33 with the Aitum Vertical Canvas plugin.

/** DMM's Browser Source per widget; set-up, rebuild and reload find them by these names. */
export const OBS_WIDGET_SOURCES = {
  rank: "DMM rank",
  session: "DMM session",
  live: "DMM live match",
  skin: "DMM skin",
  nextSkin: "DMM next skin",
  vote: "DMM vote",
  tiktokVote: "DMM vote (TikTok)",
  skinPopup: "DMM !skin popup",
} satisfies Record<ObsWidgetId, string>;

export const OBS_SCENES = {
  lobby: "Deadlock Lobby",
  game: "Deadlock In game",
  post: "Deadlock Post-game",
  soon: "Starting soon",
  brb: "Be right back",
} as const;

export const OBS_VERTICAL_SCENES = {
  game: "TikTok Deadlock",
  landscape: "TikTok Deadlock landscape",
  soon: "TikTok Starting soon",
} as const;

/** The scene DMM switches to per phase once set-up made them; the loading screen shows the game capture. */
export const OBS_PHASE_SCENES = {
  menu: OBS_SCENES.lobby,
  queue: OBS_SCENES.lobby,
  loading: OBS_SCENES.game,
  match: OBS_SCENES.game,
  postgame: OBS_SCENES.post,
} satisfies OverlayScenes;

// obs-browser page permission levels; 4 allows scene switching.
const READ_OBS = 1;
const ADVANCED = 4;

/** Canvas px per layout px: the 1920x1080 layout fits whole, so an ultrawide canvas gets space, not taller widgets. */
const layoutUnit = (cw: number, ch: number) =>
  Math.min(
    cw / OVERLAY_CANVAS.horizontal.width,
    ch / OVERLAY_CANVAS.horizontal.height,
  );

/**
 * DMM's default layout, so the scenes look like the full overlay. In the game scene the
 * match and skin cards shrink to fit either side of the game's scoreboard, which spans
 * 17.3% to 82.8% of the width while open; the match card also stays above the game's stats.
 * A vote opens under the skin card, above the minimap: past `gameVoteSizes`' smaller size
 * it covers the end of an open scoreboard.
 */
const mainPlacements = (
  scene: keyof typeof GAME_WIDGETS,
  { fontScale, voteSize }: Pick<SetupOptions, "fontScale" | "voteSize">,
  cw: number,
  ch: number,
): OverlayLayoutPlacements => {
  const { horizontal } = defaultLayouts(fontScale);
  if (scene !== "game") return horizontal;
  const unit = layoutUnit(cw, ch);
  return {
    ...horizontal,
    live: { x: 0.83, y: horizontal.rank.y, scale: 0.72 },
    skin: gameSkinSpot(fontScale),
    vote: gameVoteSpot(fontScale, voteSize, cw / unit, ch / unit),
  };
};

/** A widget's box on a cw x ch main canvas. */
const mainSpot = (
  widget: OverlayWidgetId,
  { x, y, scale }: WidgetPlacement,
  cw: number,
  ch: number,
) =>
  [
    widget,
    (cw * x) / 100,
    (ch * y) / 100,
    WIDGET_PANEL_WIDTHS[widget] * scale * layoutUnit(cw, ch),
  ] as const;

type Spot = readonly [OverlayWidgetId, number, number, number];

// 9:16 for TikTok: x, y in % and width on a 1080-wide canvas, kept left and
// above ~70% height, clear of TikTok's top bar, right-hand buttons and comments.
const V_GAME: readonly Spot[] = [
  ["live", 3.7, 8.0, 527],
  ["skin", 3.7, 24.0, 527],
  ["nextSkin", 3.7, 33.0, 527],
  ["vote", 3.7, 43.0, 527],
  ["skinPopup", 28.7, 25.0, 460],
];

const GAME_WIDGETS = {
  lobby: ["rank", "session", "skin", "nextSkin", "vote", "skinPopup"],
  game: ["live", "skin", "vote", "skinPopup"],
  post: ["rank", "session", "nextSkin", "vote", "skinPopup"],
} satisfies Record<"lobby" | "game" | "post", OverlayWidgetId[]>;

// x, y, width in % of the canvas, for the static scenes.
const SOON_H: readonly Spot[] = [
  ["vote", 37.0, 37.5, 26.0],
  ["rank", 3.0, 4.0, 13.0],
  ["session", 17.0, 4.0, 13.0],
  ["skin", 70.0, 4.0, 27.0],
];
const SOON_V: readonly Spot[] = [
  ["skin", 10.0, 42.0, 80.0],
  ["rank", 10.0, 54.0, 38.0],
  ["session", 52.0, 54.0, 38.0],
];

/** Spots on a cw x ch canvas, in px, with `widthOf` turning a spot's width into px; larger text pushes the ones below down. */
const verticalSpots = (
  spots: readonly Spot[],
  [cw, ch]: readonly [number, number],
  widthOf: (width: number) => number,
  fontScale: number,
): Spot[] => {
  const tops = stackColumn(
    // The !skin popup covers the column for a few seconds, so it pushes nothing.
    spots
      .filter(([widget]) => widget !== "skinPopup")
      .map(([widget, , y, w]) => ({
        widget,
        y: (ch * y) / 100,
        zoom: widthOf(w) / WIDGET_PANEL_WIDTHS[widget],
      })),
    fontScale,
  );
  return spots.map(([widget, x, y, w]) => [
    widget,
    (cw * x) / 100,
    tops.get(widget) ?? (ch * y) / 100,
    widthOf(w),
  ]);
};

// Helper sources carry the DMM prefix too, so a streamer's own "Backdrop" is never reused.
const GAME = "DMM Deadlock (game)";
const BACKDROP = "DMM backdrop";
const VERTICAL_BACKDROP = "DMM backdrop 9:16";
const ANIMATED_BACKDROP = "DMM background 9:16";
const SKIN_BANNER = "DMM banner: !skin";
const SCENE_TITLE = { soon: "DMM title: soon", brb: "DMM title: brb" } as const;
const VOTE_PITCH = "DMM pitch: chat vote";
const SKIN_HINT = "DMM hint: !skin";
const VERTICAL_SOON_TITLE = "DMM title: soon 9:16";
const GAME_SETTINGS = {
  capture_mode: "window",
  window: "Deadlock:SDL_app:deadlock.exe",
  priority: 2,
  capture_cursor: true,
};
// OBS colors are ABGR.
const CREAM = 0xffa8d6e8;
const INK = 0xffe0edf4;
const BLACK = 0xff000000;
const BACKDROP_COLOR = 0xff0c0f11;

const READY_TIMEOUT_MS = 60_000;
const READY_RETRY_MS = 500;
// Lets plugins such as the vertical canvas finish loading too.
const READY_SETTLE_MS = 2000;

/** What the scenes write on screen, in the streamer's language. */
type ObsSceneTexts = {
  skinHint: string;
  soonTitle: string;
  brbTitle: string;
  votePitch: string;
  verticalSoonTitle: string;
};

type ObsVerticalSkip = "noCanvasApi" | "noVerticalCanvas" | "canvasIgnored";

type ObsVerticalResult =
  | {
      made: string[];
      existing: string[];
    }
  | { skipped: ObsVerticalSkip }
  | { skipped: "failed"; detail: string };

export type ObsSetupResult = {
  made: string[];
  existing: string[];
  vertical: ObsVerticalResult;
  /** Widget sources that were already there, reused without changing their link. */
  reused: number;
};

type SetupOptions = {
  /** The widget's page; `scenes` lets that page switch OBS scenes. */
  urlOf: (widget: ObsWidgetId, scenes: boolean) => string;
  /** DMM's animated background page. */
  backdropUrl: string;
  texts: ObsSceneTexts;
  /** Main scenes the streamer confirmed to recreate; each must still hold DMM's sources only. */
  rebuild: readonly string[];
  /** Whether the streamer let DMM switch scenes; only then may the !skin popup page. */
  sceneSwitching: boolean;
  /** The overlay theme's font scale; the widgets are laid out for it. */
  fontScale: number;
  /** The streamer's size for an in-game vote. */
  voteSize: number;
};

/** OBS is live or recording, or shows a scene a rebuild would remove. */
export class ObsBusyError extends RuntimeError {
  readonly reason: "streaming" | "recording" | "virtualCam" | "onProgram";

  constructor(reason: "streaming" | "recording" | "virtualCam" | "onProgram") {
    super(`OBS rebuild refused: ${reason}`);
    this.reason = reason;
  }
}

/** A rebuild removed scenes and failed before it made them all again. */
export class ObsRebuildIncompleteError extends RuntimeError {
  readonly missing: string[];

  constructor(missing: string[], cause: unknown) {
    super(`OBS rebuild stopped; not made again: ${missing.join(", ")}`, cause);
    this.missing = missing;
  }
}

/** DMM's TikTok landscape scene is missing, not DMM's, or on no vertical canvas. */
export class ObsArrangeError extends RuntimeError {
  readonly reason: ObsVerticalSkip | "noScene" | "notDmm";

  constructor(reason: ObsVerticalSkip | "noScene" | "notDmm") {
    super(`OBS arrange refused: ${reason}`);
    this.reason = reason;
  }
}

/** A request would change something set-up did not make in this run. */
export class ObsGuardError extends RuntimeError {
  constructor(requestType: string) {
    super(`OBS ${requestType} refused: not made by this set-up`);
  }
}

type SceneRef = { sceneUuid: string };

type Builder = {
  client: GuardedObsClient;
  texts: ObsSceneTexts;
  inputs: Map<string, string>;
  /** Input names OBS had before this run. */
  before: ReadonlySet<string>;
  /** Widget sources that were already there and got placed as they are. */
  reused: Set<string>;
  settingsOf: (widget: ObsWidgetId) => ReturnType<typeof widgetSettings>;
  backdropUrl: string;
  gameKind: string | null;
  /** The game capture to place: the streamer's own when OBS has one, since it already shows the game. */
  gameName: string;
  textKind: string | null;
  colorKind: string;
  fontScale: number;
  voteSize: number;
};

const ack = z.object({});
const sceneList = z.object({
  scenes: z
    .array(z.object({ sceneName: z.string(), sceneUuid: z.string() }))
    .default([]),
});
const inputList = z.object({
  inputs: z
    .array(z.object({ inputName: z.string(), inputUuid: z.string() }))
    .default([]),
});
const sceneItemList = z.object({
  sceneItems: z
    .array(
      z.object({
        sourceName: z.string(),
        sourceUuid: z.string().nullish(),
        sceneItemId: z.number().nullish(),
        isGroup: z.boolean().nullish(),
        sceneItemLocked: z.boolean().nullish(),
        sceneItemTransform: z
          .object({
            rotation: z.number().nullish(),
            cropLeft: z.number().nullish(),
            cropRight: z.number().nullish(),
            cropTop: z.number().nullish(),
            cropBottom: z.number().nullish(),
          })
          .nullish(),
      }),
    )
    .default([]),
});
const outputStatus = z.object({ outputActive: z.boolean() });
const programScene = z.object({
  sceneName: z.string().nullish(),
  sceneUuid: z.string().nullish(),
});
const inputKinds = z.object({
  inputs: z
    .array(
      z.object({
        inputName: z.string(),
        inputUuid: z.string(),
        inputKind: z.string().nullish(),
      }),
    )
    .default([]),
});
// What a create request answers, read for the guard's ledger.
const createdIds = z.object({
  sceneUuid: z.string().optional(),
  inputUuid: z.string().optional(),
  sceneItemId: z.number().optional(),
});
const requestTargets = z.object({
  sceneName: z.string().optional(),
  sceneUuid: z.string().optional(),
  inputUuid: z.string().optional(),
  sceneItemId: z.number().optional(),
});
const sceneItem = z.object({ sceneItemId: z.number() });
const createdInput = z.object({
  inputUuid: z.string(),
  sceneItemId: z.number(),
});
const createdScene = z.object({ sceneUuid: z.string() });
const videoSize = z.object({ baseWidth: z.number(), baseHeight: z.number() });
const inputKindList = z.object({ inputKinds: z.array(z.string()) });
const canvasList = z.object({
  canvases: z
    .array(
      z.object({
        canvasUuid: z.string(),
        canvasVideoSettings: videoSize.nullish().catch(null),
      }),
    )
    .default([]),
});

/** Every source set-up makes, by exact name; anything else in a scene is the streamer's. */
const DMM_SOURCES = new Set<string>([
  ...Object.values(OBS_WIDGET_SOURCES),
  GAME,
  BACKDROP,
  VERTICAL_BACKDROP,
  ANIMATED_BACKDROP,
  SKIN_BANNER,
  ...Object.values(SCENE_TITLE),
  VOTE_PITCH,
  SKIN_HINT,
  VERTICAL_SOON_TITLE,
]);

/** Only the !skin popup page switches scenes, for all of them, and only when the streamer allowed it. */
const controlLevel = (widget: ObsWidgetId, sceneSwitching: boolean) =>
  sceneSwitching && widget === "skinPopup" ? ADVANCED : READ_OBS;

// Only set-up makes these; widget sources can also come from a drag into OBS.
// shortcut: an OBS without game capture leaves the game and post-game scenes unmarked, so Rebuild keeps them; mark them too if that OBS shows up.
const DMM_SCENE_MARKERS = new Set<string>([
  GAME,
  BACKDROP,
  VERTICAL_BACKDROP,
  SKIN_BANNER,
]);

/** Browser Source settings; the source renders at least as wide as the widest place it is shown, for sharp text on a 4K canvas. */
export const widgetSettings = (
  url: string,
  widget: ObsWidgetId,
  canvasWidth: number,
  advanced = false,
) => {
  const { width, height } = WIDGET_SOURCE_SIZES[widget];
  const scale =
    widget === "tiktokVote"
      ? 1
      : DEFAULT_OVERLAY_LAYOUTS.horizontal[widget].scale;
  const shown = [
    (WIDGET_PANEL_WIDTHS[widget] * scale * canvasWidth) / 1920,
    ...SOON_H.filter(([spot]) => spot === widget).map(
      ([, , , w]) => (w * canvasWidth) / 100,
    ),
  ];
  const k = Math.max(1, Math.max(...shown) / width);
  return {
    url,
    is_local_file: false,
    width: Math.round(width * k),
    height: Math.round(height * k),
    reroute_audio: false,
    shutdown: false,
    restart_when_active: false,
    webpage_control_level: controlLevel(widget, advanced),
  };
};

/** Centers a source over the whole canvas; `crop` fills it and cuts the overflow. */
export const fill = (cw: number, ch: number, crop: boolean) => ({
  positionX: cw / 2,
  positionY: ch / 2,
  alignment: 0,
  boundsType: crop ? "OBS_BOUNDS_SCALE_OUTER" : "OBS_BOUNDS_SCALE_INNER",
  boundsWidth: cw,
  boundsHeight: ch,
  boundsAlignment: 0,
  cropToBounds: crop,
});

/** A widget's top-left corner at x, y, `w` px wide. */
export const box = (widget: ObsWidgetId, x: number, y: number, w: number) => {
  const { width, height } = WIDGET_SOURCE_SIZES[widget];
  return {
    positionX: x,
    positionY: y,
    alignment: 5,
    boundsType: "OBS_BOUNDS_SCALE_INNER",
    boundsWidth: w,
    boundsHeight: (w * height) / width,
    boundsAlignment: 5,
  };
};

const versionOf = (kind: string) => Number(/_v(\d+)$/.exec(kind)?.[1] ?? 0);

/** "text_gdiplus" -> "text_gdiplus_v3" when that is the newest one OBS has. */
export const latestKind = (kinds: readonly string[], base: string) =>
  kinds
    .filter((kind) => kind === base || new RegExp(`^${base}_v\\d+$`).test(kind))
    .sort((a, b) => versionOf(b) - versionOf(a))[0] ?? null;

const inputSettings = z.object({
  inputSettings: z.object({ window: z.string().nullish() }).default({}),
});

/** A game capture of the streamer's set to Deadlock's window; captures of other games stay out. */
const streamerGame = async (client: ObsClient) => {
  const { inputs } = await client.request(
    "GetInputList",
    undefined,
    inputKinds,
  );
  for (const input of inputs) {
    if (
      input.inputName === GAME ||
      !input.inputKind?.startsWith("game_capture")
    )
      continue;
    const { window } = (
      await client.request(
        "GetInputSettings",
        { inputUuid: input.inputUuid },
        inputSettings,
      )
    ).inputSettings;
    if (window?.toLowerCase().includes("deadlock.exe")) return input.inputName;
  }
  return undefined;
};

const inputsOf = async (client: ObsClient) =>
  new Map(
    (await client.request("GetInputList", undefined, inputList)).inputs.map(
      (input) => [input.inputName, input.inputUuid],
    ),
  );

const sceneNamesOf = async (client: ObsClient, data?: ObsData) =>
  (await client.request("GetSceneList", data, sceneList)).scenes;

const sourcesOf = async (client: ObsClient, scene: SceneRef) =>
  (
    await client.request("GetSceneItemList", scene, sceneItemList)
  ).sceneItems.map((item) => item.sourceName);

/**
 * A scene set-up made holds one of its helper sources, or the streamer's
 * Deadlock capture it placed next to DMM's widgets, and nothing else; a scene
 * holding anything else of the streamer's, or only their capture, stays.
 */
const ownsScene = (sources: readonly string[], game: string | undefined) => {
  const dmm = sources.filter((name) => DMM_SOURCES.has(name));
  return (
    dmm.length > 0 &&
    (dmm.some((name) => DMM_SCENE_MARKERS.has(name)) ||
      (game !== undefined && sources.includes(game))) &&
    sources.every((name) => DMM_SOURCES.has(name) || name === game)
  );
};

const READ_REQUEST = /^Get/;

const itemKey = (sceneUuid: string, sceneItemId: number) =>
  `${sceneUuid}/${sceneItemId}`;

export type GuardedObsClient = ObsClient & {
  /** Lets a rebuild remove a scene it checked it owns. */
  permitRemoval: (sceneUuid: string) => void;
  /** Lets Arrange move these items of a scene, and change nothing else there. */
  permitArrange: (sceneUuid: string, sceneItemIds: readonly number[]) => void;
};

/**
 * Every change set-up sends goes through here: it may add, and change or
 * remove only what it added in this run or a rebuild checked it owns.
 */
export const guardObsClient = (client: ObsClient): GuardedObsClient => {
  const scenes = new Set<string>();
  const items = new Set<string>();
  const arranged = new Set<string>();
  const inputs = new Set<string>();

  const allowed = (
    type: string,
    data: ObsData | undefined,
    target: ReturnType<typeof requestTargets.safeParse>,
  ) => {
    if (READ_REQUEST.test(type) || type === "CreateScene") return true;
    // obs-websocket resolves a name, per canvas, before a uuid: changes go by uuid alone.
    if (
      !target.success ||
      target.data.sceneName !== undefined ||
      data?.canvasUuid !== undefined
    )
      return false;
    const { sceneUuid, sceneItemId, inputUuid } = target.data;
    const ownScene = sceneUuid !== undefined && scenes.has(sceneUuid);
    switch (type) {
      case "CreateInput":
      case "CreateSceneItem":
      case "RemoveScene":
        return ownScene;
      case "SetSceneItemTransform":
        if (
          sceneUuid !== undefined &&
          sceneItemId !== undefined &&
          arranged.has(itemKey(sceneUuid, sceneItemId))
        )
          return true;
        return (
          ownScene &&
          sceneItemId !== undefined &&
          items.has(itemKey(sceneUuid, sceneItemId))
        );
      case "SetInputSettings":
        return inputUuid !== undefined && inputs.has(inputUuid);
      default:
        return false;
    }
  };

  return {
    close: () => client.close(),
    permitRemoval: (sceneUuid) => scenes.add(sceneUuid),
    permitArrange: (sceneUuid, sceneItemIds) => {
      for (const id of sceneItemIds) arranged.add(itemKey(sceneUuid, id));
    },
    request: async (type, data, schema) => {
      const target = requestTargets.safeParse(data ?? {});
      if (!allowed(type, data, target)) throw new ObsGuardError(type);
      const answer = await client.request(type, data, schema);
      if (READ_REQUEST.test(type)) return answer;
      const made = createdIds.safeParse(answer);
      if (made.success) {
        const { sceneUuid, inputUuid, sceneItemId } = made.data;
        if (type === "CreateScene" && sceneUuid) scenes.add(sceneUuid);
        if (type === "CreateInput" && inputUuid) inputs.add(inputUuid);
        const into = target.success ? target.data.sceneUuid : undefined;
        if (
          (type === "CreateInput" || type === "CreateSceneItem") &&
          into !== undefined &&
          sceneItemId !== undefined
        )
          items.add(itemKey(into, sceneItemId));
      }
      return answer;
    },
  };
};

const MAIN_SCENE_NAMES = new Set<string>(Object.values(OBS_SCENES));

/** Scene names another scene shows as a source; removing one would cut it out of that scene. */
const nestedSceneNames = async (
  client: ObsClient,
  listed: readonly { sceneName: string; sceneUuid: string }[],
) => {
  const nested = new Set<string>();
  const seen = new Set(listed.map((scene) => scene.sceneUuid));
  const others = (await otherCanvasScenes(client)).filter(
    (scene) => !seen.has(scene.sceneUuid),
  );
  for (const scene of [...listed, ...others]) {
    const { sceneItems } = await client.request(
      "GetSceneItemList",
      { sceneUuid: scene.sceneUuid },
      sceneItemList,
    );
    for (const item of sceneItems) {
      nested.add(item.sourceName);
      if (!item.isGroup) continue;
      // Names resolve on the main canvas only; a group is a scene with its own uuid.
      if (!item.sourceUuid) continue;
      const group = await client.request(
        "GetGroupSceneItemList",
        { sceneUuid: item.sourceUuid },
        sceneItemList,
      );
      for (const inner of group.sceneItems) nested.add(inner.sourceName);
    }
  }
  return nested;
};

/** Scenes on every canvas OBS lists; an OBS without canvas requests has the main one only. */
const otherCanvasScenes = async (client: ObsClient) => {
  let canvases: z.infer<typeof canvasList>["canvases"];
  try {
    ({ canvases } = await client.request(
      "GetCanvasList",
      undefined,
      canvasList,
    ));
  } catch (error) {
    if (error instanceof ObsRequestError && error.status !== null) return [];
    throw error;
  }
  const scenes: { sceneName: string; sceneUuid: string }[] = [];
  for (const { canvasUuid } of canvases)
    scenes.push(...(await sceneNamesOf(client, { canvasUuid })));
  return scenes;
};

const ownedScenes = async (
  client: ObsClient,
  listed: readonly { sceneName: string; sceneUuid: string }[],
) => {
  const nested = await nestedSceneNames(client, listed);
  const game = await streamerGame(client);
  const sources = new Map<string, string[]>();
  for (const { sceneUuid } of [...listed, ...(await otherCanvasScenes(client))])
    sources.set(sceneUuid, await sourcesOf(client, { sceneUuid }));
  const owning = (capture: string | undefined) =>
    listed.filter(
      (scene) =>
        MAIN_SCENE_NAMES.has(scene.sceneName) &&
        !nested.has(scene.sceneName) &&
        ownsScene(sources.get(scene.sceneUuid) ?? [], capture),
    );
  const owned = owning(game);
  if (game === undefined) return owned;
  // OBS deletes an input with the last scene that shows it: the streamer's capture must outlive the rebuild.
  const removing = new Set(owned.map((scene) => scene.sceneUuid));
  const survives = [...sources].some(
    ([sceneUuid, names]) => !removing.has(sceneUuid) && names.includes(game),
  );
  return survives ? owned : owning(undefined);
};

/** The main scenes Set up would add and those it leaves alone, from the scene list alone. */
export const planObsAdd = async (client: ObsClient) => {
  const names = new Set(
    (await sceneNamesOf(client)).map((scene) => scene.sceneName),
  );
  const all = Object.values(OBS_SCENES);
  return {
    create: all.filter((name) => !names.has(name)),
    keep: all.filter((name) => names.has(name)),
  };
};

/**
 * What set-up would do, read without changing anything: the scenes it adds,
 * the same-named ones it leaves alone, and those a rebuild would recreate.
 */
export const planObsSetup = async (client: ObsClient) => {
  const listed = await sceneNamesOf(client);
  const names = new Set(listed.map((scene) => scene.sceneName));
  const rebuilt = new Set(
    (await ownedScenes(client, listed)).map((scene) => scene.sceneName),
  );
  const all = Object.values(OBS_SCENES);
  return {
    create: all.filter((name) => !names.has(name)),
    keep: all.filter((name) => names.has(name) && !rebuilt.has(name)),
    rebuild: all.filter((name) => rebuilt.has(name)),
  };
};

/** A rebuild never runs while OBS is live or recording, nor removes the scene on program. */
const assertNotBusy = async (
  client: ObsClient,
  removing: ReadonlySet<string>,
) => {
  if (
    (await client.request("GetStreamStatus", undefined, outputStatus))
      .outputActive
  )
    throw new ObsBusyError("streaming");
  if (
    (await client.request("GetRecordStatus", undefined, outputStatus))
      .outputActive
  )
    throw new ObsBusyError("recording");
  // The virtual camera is how many streamers feed TikTok LIVE Studio.
  const virtualCam = await client
    .request("GetVirtualCamStatus", undefined, outputStatus)
    .catch((error) => {
      // An OBS without a virtual camera answers with an error status.
      if (error instanceof ObsRequestError && error.status !== null)
        return { outputActive: false };
      throw error;
    });
  if (virtualCam.outputActive) throw new ObsBusyError("virtualCam");
  const program = await client.request(
    "GetCurrentProgramScene",
    undefined,
    programScene,
  );
  if (
    removing.has(program.sceneUuid ?? "") ||
    removing.has(program.sceneName ?? "")
  )
    throw new ObsBusyError("onProgram");
};

/**
 * Adds the input to the scene, creating it with `settings` once; one that
 * exists is shown as it is, never changed. Uuids, not names: obs-websocket
 * looks names up per canvas.
 */
const ensureInput = async (
  b: Builder,
  scene: SceneRef,
  name: string,
  kind: string,
  settings: ObsData,
) => {
  const uuid = b.inputs.get(name);
  if (uuid) {
    try {
      const item = await b.client.request(
        "CreateSceneItem",
        { ...scene, sourceUuid: uuid },
        sceneItem,
      );
      if (kind === "browser_source" && b.before.has(name)) b.reused.add(name);
      return item.sceneItemId;
    } catch (error) {
      // 600: the input is gone; make it again.
      if (
        !(error instanceof ObsRequestError) ||
        error.status !== OBS_RESOURCE_NOT_FOUND
      )
        throw error;
    }
  }
  const created = await b.client.request(
    "CreateInput",
    {
      ...scene,
      inputName: name,
      inputKind: kind,
      inputSettings: settings,
      sceneItemEnabled: true,
    },
    createdInput,
  );
  b.inputs.set(name, created.inputUuid);
  return created.sceneItemId;
};

const place = (b: Builder, scene: SceneRef, item: number, transform: ObsData) =>
  b.client.request(
    "SetSceneItemTransform",
    { ...scene, sceneItemId: item, sceneItemTransform: transform },
    ack,
  );

const addWidget = async (
  b: Builder,
  scene: SceneRef,
  [widget, x, y, w]: readonly [ObsWidgetId, number, number, number],
) =>
  place(
    b,
    scene,
    await ensureInput(
      b,
      scene,
      OBS_WIDGET_SOURCES[widget],
      "browser_source",
      b.settingsOf(widget),
    ),
    box(widget, x, y, w),
  );

const addText = async (
  b: Builder,
  scene: SceneRef,
  name: string,
  value: string,
  size: number,
  color: number,
  [x, y]: readonly [number, number],
  overGame = false,
) => {
  // shortcut: an OBS with neither text source kind gets no banners; upgrade if one shows up.
  if (!b.textKind) return;
  const settings = {
    text: value,
    font: { face: "Segoe UI", size, style: "Bold", flags: 1 },
    color,
    outline: true,
    outline_size: Math.max(2, Math.floor(size / 25)),
    outline_color: BLACK,
    align: "center",
    // Readable over a bright game too; only the Windows text source has a background.
    ...(overGame && { bk_color: BLACK, bk_opacity: 80 }),
  };
  const item = await ensureInput(b, scene, name, b.textKind, settings);
  await place(b, scene, item, {
    positionX: x,
    positionY: y,
    alignment: overGame ? 5 : 0,
  });
};

const addBackdrop = async (
  b: Builder,
  scene: SceneRef,
  name: string,
  cw: number,
  ch: number,
) => {
  const item = await ensureInput(b, scene, name, b.colorKind, {
    color: BACKDROP_COLOR,
    width: cw,
    height: ch,
  });
  await place(b, scene, item, { positionX: 0, positionY: 0, alignment: 5 });
};

const addGame = async (
  b: Builder,
  scene: SceneRef,
  cw: number,
  ch: number,
  crop: boolean,
) => {
  // An OBS without game capture (not Windows) gets the widgets alone.
  if (!b.gameKind) return;
  const item = await ensureInput(
    b,
    scene,
    b.gameName,
    b.gameKind,
    GAME_SETTINGS,
  );
  await place(b, scene, item, fill(cw, ch, crop));
};

const addAnimatedBackdrop = async (
  b: Builder,
  scene: SceneRef,
  cw: number,
  ch: number,
) => {
  const item = await ensureInput(
    b,
    scene,
    ANIMATED_BACKDROP,
    "browser_source",
    {
      url: b.backdropUrl,
      is_local_file: false,
      width: cw,
      height: ch,
      reroute_audio: false,
      shutdown: false,
      restart_when_active: false,
    },
  );
  await place(b, scene, item, { positionX: 0, positionY: 0, alignment: 5 });
};

/** The game at full width and 16:9, nothing cut, in a band from TIKTOK_GAME_TOP. */
const addLandscapeGame = async (
  b: Builder,
  scene: SceneRef,
  cw: number,
  ch: number,
) => {
  if (!b.gameKind) return;
  const item = await ensureInput(
    b,
    scene,
    b.gameName,
    b.gameKind,
    GAME_SETTINGS,
  );
  const height = (cw * 9) / 16;
  await place(b, scene, item, {
    ...fill(cw, height, false),
    positionY: (ch * TIKTOK_GAME_TOP) / 100 + height / 2,
  });
};

/** Fills a scene this run created; a failure removes it again, so the next set-up builds it whole. */
const fillNewScene = async (
  b: Builder,
  scene: SceneRef,
  build: () => Promise<void>,
) => {
  try {
    await build();
  } catch (error) {
    await b.client.request("RemoveScene", scene, ack).catch(() => undefined);
    throw error;
  }
};

/** Adds the main scenes that are missing, naming each in `made` once it is whole. */
const buildMain = async (
  b: Builder,
  cw: number,
  ch: number,
  existing: ReadonlySet<string>,
  made: string[],
) => {
  // The match card's place, free in the lobby: under rank and session, off the game's abilities.
  const banner = defaultLayouts(b.fontScale).horizontal.live;
  const unit = layoutUnit(cw, ch);
  for (const key of ["lobby", "game", "post"] as const) {
    const placements = mainPlacements(key, b, cw, ch);
    const name = OBS_SCENES[key];
    if (existing.has(name)) continue;
    const scene = await b.client.request(
      "CreateScene",
      { sceneName: name },
      createdScene,
    );
    await fillNewScene(b, scene, async () => {
      await addGame(b, scene, cw, ch, false);
      if (key === "lobby") {
        await addText(
          b,
          scene,
          SKIN_BANNER,
          b.texts.skinHint,
          Math.round(ch * 0.032),
          INK,
          [(cw * banner.x) / 100, (ch * banner.y) / 100],
          true,
        );
      }
      for (const widget of GAME_WIDGETS[key]) {
        await addWidget(b, scene, mainSpot(widget, placements[widget], cw, ch));
      }
    });
    made.push(name);
  }

  for (const [key, title] of [
    ["soon", b.texts.soonTitle],
    ["brb", b.texts.brbTitle],
  ] as const) {
    const name = OBS_SCENES[key];
    if (existing.has(name)) continue;
    const scene = await b.client.request(
      "CreateScene",
      { sceneName: name },
      createdScene,
    );
    await fillNewScene(b, scene, async () => {
      await addBackdrop(b, scene, BACKDROP, cw, ch);
      await addText(
        b,
        scene,
        SCENE_TITLE[key],
        title,
        Math.round(ch * 0.085),
        CREAM,
        [cw / 2, ch * 0.24],
      );
      await addText(
        b,
        scene,
        VOTE_PITCH,
        b.texts.votePitch,
        Math.round(ch * 0.034),
        INK,
        [cw / 2, ch * 0.325],
      );
      await addText(
        b,
        scene,
        SKIN_HINT,
        b.texts.skinHint,
        Math.round(ch * 0.028),
        INK,
        [cw / 2, ch * 0.92],
      );
      for (const [widget, x, y, w] of SOON_H) {
        const width = (w * OVERLAY_CANVAS.horizontal.width * unit) / 100;
        await addWidget(b, scene, [
          widget,
          (cw * (x + w / 2)) / 100 - width / 2,
          (ch * y) / 100,
          width,
        ]);
      }
    });
    made.push(name);
  }
};

const verticalCanvas = async (
  client: ObsClient,
): Promise<
  { skipped: ObsVerticalSkip } | { uuid: string; cw: number; ch: number }
> => {
  let canvases: z.infer<typeof canvasList>["canvases"];
  try {
    ({ canvases } = await client.request(
      "GetCanvasList",
      undefined,
      canvasList,
    ));
  } catch (error) {
    // An OBS that answers but has no canvas requests.
    if (error instanceof ObsRequestError && error.status !== null)
      return { skipped: "noCanvasApi" };
    throw error;
  }
  for (const { canvasUuid, canvasVideoSettings: video } of canvases) {
    if (video && video.baseHeight > video.baseWidth)
      return { uuid: canvasUuid, cw: video.baseWidth, ch: video.baseHeight };
  }
  return { skipped: "noVerticalCanvas" };
};

/** The vertical canvas and its scenes, with the main canvas's scene names. */
const verticalScenes = async (client: ObsClient) => {
  const canvas = await verticalCanvas(client);
  if ("skipped" in canvas) return canvas;
  const mainNames = new Set(
    (await sceneNamesOf(client)).map((scene) => scene.sceneName),
  );
  const listed = await sceneNamesOf(client, { canvasUuid: canvas.uuid });
  // An obs-websocket that ignores canvasUuid lists the Twitch scenes again.
  if (
    listed.length === mainNames.size &&
    listed.every((scene) => mainNames.has(scene.sceneName))
  )
    return { skipped: "canvasIgnored" as const };
  return { ...canvas, mainNames, listed };
};

/** Adds the TikTok scenes that are missing; a vertical canvas may be live on its own outputs, so none is ever removed. */
const buildVertical = async (b: Builder): Promise<ObsVerticalResult> => {
  const found = await verticalScenes(b.client);
  if ("skipped" in found) return found;
  const { uuid, cw, ch, mainNames, listed } = found;
  const byName = new Map(listed.map((s) => [s.sceneName, s.sceneUuid]));

  const made: string[] = [];
  const existing: string[] = [];
  for (const key of ["game", "landscape", "soon"] as const) {
    const name = OBS_VERTICAL_SCENES[key];
    const found = byName.get(name);
    if (found !== undefined) {
      existing.push(name);
      continue;
    }
    const { sceneUuid } = await b.client.request(
      "CreateScene",
      { sceneName: name, canvasUuid: uuid },
      createdScene,
    );
    const landedOnMain =
      !mainNames.has(name) &&
      (await sceneNamesOf(b.client)).some((scene) => scene.sceneName === name);
    if (landedOnMain) {
      await b.client.request("RemoveScene", { sceneUuid }, ack);
      return { skipped: "canvasIgnored" };
    }
    const scene = { sceneUuid };
    await fillNewScene(b, scene, async () => {
      if (key === "game") {
        await addGame(b, scene, cw, ch, true);
        for (const spot of verticalSpots(
          V_GAME,
          [cw, ch],
          (w) => (w * cw) / 1080,
          b.fontScale,
        ))
          await addWidget(b, scene, spot);
        return;
      }
      if (key === "landscape") {
        await addBackdrop(b, scene, VERTICAL_BACKDROP, cw, ch);
        await addAnimatedBackdrop(b, scene, cw, ch);
        await addLandscapeGame(b, scene, cw, ch);
        for (const { widget, x, y, width } of landscapeLayout(
          cw,
          ch,
          b.fontScale,
        )) {
          await addWidget(b, scene, [widget, x, y, width]);
        }
        return;
      }
      await addBackdrop(b, scene, VERTICAL_BACKDROP, cw, ch);
      await addText(
        b,
        scene,
        VERTICAL_SOON_TITLE,
        b.texts.verticalSoonTitle,
        Math.round(ch * 0.05),
        CREAM,
        [cw / 2, ch * 0.2],
      );
      for (const spot of verticalSpots(
        SOON_V,
        [cw, ch],
        (w) => (cw * w) / 100,
        b.fontScale,
      ))
        await addWidget(b, scene, spot);
    });
    made.push(name);
  }
  return { made, existing };
};

/** OBS answers 207 "not ready" while it loads a scene collection; waits up to a minute. */
const waitUntilObsReady = async (
  client: ObsClient,
  wait: (ms: number) => Promise<void>,
  now: () => number,
) => {
  const deadline = now() + READY_TIMEOUT_MS;
  for (;;) {
    try {
      await client.request("GetSceneCollectionList", undefined, ack);
      await client.request("GetSceneList", undefined, ack);
      await client.request("GetVideoSettings", undefined, ack);
      await wait(READY_SETTLE_MS);
      return;
    } catch (error) {
      const notReady =
        error instanceof ObsRequestError && error.status === OBS_NOT_READY;
      if (!notReady || now() >= deadline) throw error;
      await wait(READY_RETRY_MS);
    }
  }
};

/** DMM's widget sources that are Browser Sources; a non-browser input named like one is left alone. */
const widgetBrowserSources = async (client: ObsClient) => {
  const { inputs } = await client.request(
    "GetInputList",
    undefined,
    inputKinds,
  );
  return OBS_WIDGET_IDS.flatMap((widget) => {
    const input = inputs.find(
      (entry) =>
        entry.inputName === OBS_WIDGET_SOURCES[widget] &&
        entry.inputKind?.startsWith("browser_source"),
    );
    return input ? [{ widget, inputUuid: input.inputUuid }] : [];
  });
};

const pageSettings = z.object({
  inputSettings: z.object({
    url: z.string().default(""),
    webpage_control_level: z.number().default(READ_OBS),
  }),
});

/** Never log the settings: DMM's links carry the token. */
const pageSwitches = async (client: ObsClient, inputUuid: string) => {
  const { url, webpage_control_level } = (
    await client.request("GetInputSettings", { inputUuid }, pageSettings)
  ).inputSettings;
  return webpage_control_level >= ADVANCED && url.includes("scenes=1");
};

export type ObsSceneSwitching = {
  /** The main canvas's scenes, the only ones DMM switches. */
  scenes: string[];
  /** Null without the source DMM switches scenes from: a pasted link may do it instead. */
  canSwitch: boolean | null;
};

export const readObsSceneSwitching = async (
  client: ObsClient,
): Promise<ObsSceneSwitching> => {
  const scenes = (await sceneNamesOf(client)).map((scene) => scene.sceneName);
  const { inputs } = await client.request(
    "GetInputList",
    undefined,
    inputKinds,
  );
  const pages = inputs.filter((input) =>
    input.inputKind?.startsWith("browser_source"),
  );
  const popup = pages.find(
    (input) => input.inputName === OBS_WIDGET_SOURCES.skinPopup,
  );
  if (!popup) return { scenes, canSwitch: null };
  if (await pageSwitches(client, popup.inputUuid))
    return { scenes, canSwitch: true };
  for (const page of pages) {
    if (page !== popup && (await pageSwitches(client, page.inputUuid)))
      return { scenes, canSwitch: null };
  }
  return { scenes, canSwitch: false };
};

const animatedBackdropInputs = async (client: ObsClient) =>
  (await client.request("GetInputList", undefined, inputKinds)).inputs.filter(
    (input) =>
      input.inputName === ANIMATED_BACKDROP &&
      input.inputKind?.startsWith("browser_source"),
  );

/** Reloads DMM's widget pages so OBS runs the overlay's latest code; returns how many it reloaded. */
export const reloadObsSources = async (client: ObsClient) => {
  let reloaded = 0;
  for (const { inputUuid } of [
    ...(await widgetBrowserSources(client)),
    ...(await animatedBackdropInputs(client)),
  ]) {
    try {
      await client.request(
        "PressInputPropertiesButton",
        { inputUuid, propertyName: "refreshnocache" },
        ack,
      );
      reloaded += 1;
    } catch (error) {
      // One source failing to refresh does not stop the others.
      if (!(error instanceof ObsRequestError)) throw error;
    }
  }
  return reloaded;
};

/**
 * Creates DMM's scenes and per-widget Browser Sources in the current scene
 * collection; scenes that exist stay as they are unless `rebuild` is set.
 * The TikTok scenes need a vertical canvas, so they are skipped quietly without one.
 */
export const setUpObsScenes = async (
  client: ObsClient,
  {
    urlOf,
    backdropUrl,
    texts,
    rebuild,
    sceneSwitching,
    fontScale,
    voteSize,
  }: SetupOptions,
  wait: (ms: number) => Promise<void>,
  now: () => number = Date.now,
): Promise<ObsSetupResult> => {
  await waitUntilObsReady(client, wait, now);
  const { baseWidth: cw, baseHeight: ch } = await client.request(
    "GetVideoSettings",
    undefined,
    videoSize,
  );
  // CreateInput needs the versioned kind ids.
  const { inputKinds } = await client.request(
    "GetInputKindList",
    { unversioned: false },
    inputKindList,
  );
  const guarded = guardObsClient(client);
  const before = await inputsOf(client);
  const b: Builder = {
    client: guarded,
    texts,
    inputs: before,
    before: new Set(before.keys()),
    reused: new Set(),
    settingsOf: (widget) => {
      const advanced = controlLevel(widget, sceneSwitching) === ADVANCED;
      return widgetSettings(urlOf(widget, advanced), widget, cw, advanced);
    },
    backdropUrl,
    gameKind: latestKind(inputKinds, "game_capture"),
    gameName: (await streamerGame(client)) ?? GAME,
    textKind:
      latestKind(inputKinds, "text_gdiplus") ??
      latestKind(inputKinds, "text_ft2_source"),
    colorKind: latestKind(inputKinds, "color_source") ?? "color_source",
    fontScale,
    voteSize,
  };

  const listed = await sceneNamesOf(client);
  const existing = new Set(listed.map((scene) => scene.sceneName));
  const made: string[] = [];
  let owned: typeof listed = [];
  if (rebuild.length > 0) {
    owned = (await ownedScenes(client, listed)).filter((scene) =>
      rebuild.includes(scene.sceneName),
    );
    // Checked before anything goes: a refused rebuild leaves OBS untouched.
    await assertNotBusy(
      client,
      new Set(owned.flatMap((scene) => [scene.sceneName, scene.sceneUuid])),
    );
  }

  const asked: string[] = [];
  const removed: string[] = [];
  try {
    for (const { sceneName, sceneUuid } of owned) {
      guarded.permitRemoval(sceneUuid);
      asked.push(sceneName);
      await guarded.request("RemoveScene", { sceneUuid }, ack);
      existing.delete(sceneName);
      removed.push(sceneName);
    }
    if (removed.length > 0) b.inputs = await inputsOf(client);
    await buildMain(b, cw, ch, existing, made);
  } catch (error) {
    if (asked.length === 0) throw error;
    // OBS still lists a scene for a moment after confirming its removal, so its
    // list decides only for a removal it never confirmed.
    const remaining = await sceneNamesOf(client).catch(() => null);
    const missing = asked.filter((name) =>
      removed.includes(name)
        ? !made.includes(name)
        : remaining?.every((scene) => scene.sceneName !== name),
    );
    if (missing.length === 0) throw error;
    throw new ObsRebuildIncompleteError(missing, error);
  }

  let vertical: ObsVerticalResult;
  try {
    vertical = await buildVertical(b);
  } catch (error) {
    vertical = {
      skipped: "failed",
      detail: error instanceof Error ? error.message : String(error),
    };
  }
  return {
    made,
    existing: Object.values(OBS_SCENES).filter((name) => existing.has(name)),
    vertical,
    reused: b.reused.size,
  };
};

/**
 * Points DMM's widget Browser Sources at the current overlay link and sets
 * whether the !skin popup may switch scenes; sizes never change. Returns how many.
 */
export const updateObsSourceLinks = async (
  client: ObsClient,
  urlOf: (widget: ObsWidgetId) => string,
  sceneSwitching: boolean,
  backdropUrl?: string,
) => {
  const sources = await widgetBrowserSources(client);
  if (backdropUrl !== undefined) {
    const [background] = await animatedBackdropInputs(client);
    if (background)
      await client.request(
        "SetInputSettings",
        {
          inputUuid: background.inputUuid,
          inputSettings: { url: backdropUrl },
          overlay: true,
        },
        ack,
      );
  }
  for (const { widget, inputUuid } of sources) {
    const inputSettings: ObsData =
      widget === "skinPopup"
        ? {
            url: urlOf(widget),
            webpage_control_level: controlLevel(widget, sceneSwitching),
          }
        : { url: urlOf(widget) };
    await client.request(
      "SetInputSettings",
      { inputUuid, inputSettings, overlay: true },
      ack,
    );
  }
  return sources.length;
};

/** What Arrange moves and leaves in DMM's TikTok landscape scene, by source name. */
export type ObsArrangePlan = {
  move: string[];
  /** Locked by the streamer in OBS. */
  locked: string[];
  /** Copies after the first of a widget the scene lists twice. */
  duplicates: string[];
  /** Rotated or cropped by the streamer; DMM's own widgets are neither. */
  transformed: string[];
  /** The shared narrow vote, in a scene made before TikTok had a wide one. */
  oldVote: string[];
};

const rotatedOrCropped = (
  transform: z.infer<
    typeof sceneItemList
  >["sceneItems"][number]["sceneItemTransform"],
) =>
  [
    transform?.rotation,
    transform?.cropLeft,
    transform?.cropRight,
    transform?.cropTop,
    transform?.cropBottom,
  ].some((value) => (value ?? 0) !== 0);

/**
 * DMM's widget sources in its TikTok landscape scene and where the layout puts
 * each, read without changing anything. Only the scene by that name on the
 * vertical canvas that holds DMM's plain backdrop is DMM's.
 */
const landscapeMoves = async (client: ObsClient, fontScale: number) => {
  const found = await verticalScenes(client);
  if ("skipped" in found) throw new ObsArrangeError(found.skipped);
  const scene = found.listed.find(
    (entry) => entry.sceneName === OBS_VERTICAL_SCENES.landscape,
  );
  if (!scene) throw new ObsArrangeError("noScene");
  const { sceneItems } = await client.request(
    "GetSceneItemList",
    { sceneUuid: scene.sceneUuid },
    sceneItemList,
  );
  if (!sceneItems.some((item) => item.sourceName === VERTICAL_BACKDROP))
    throw new ObsArrangeError("notDmm");
  const sources = await widgetBrowserSources(client);
  const plan: ObsArrangePlan = {
    move: [],
    locked: [],
    duplicates: [],
    transformed: [],
    oldVote: [],
  };
  const moves: { sceneItemId: number; slot: LandscapeSlot }[] = [];
  const shows = (widget: ObsWidgetId) =>
    sceneItems.some((item) => item.sourceName === OBS_WIDGET_SOURCES[widget]);
  const narrowVote = shows("vote") && !shows("tiktokVote");
  if (narrowVote) plan.oldVote.push(OBS_WIDGET_SOURCES.vote);
  for (const slot of landscapeLayout(
    found.cw,
    found.ch,
    fontScale,
    narrowVote,
  )) {
    const source = sources.find((entry) => entry.widget === slot.widget);
    const copies = sceneItems.filter(
      (item) => source && item.sourceUuid === source.inputUuid,
    );
    const first = copies.find((item) => item.sceneItemId != null);
    if (!first || first.sceneItemId == null) continue;
    const name = OBS_WIDGET_SOURCES[slot.widget];
    if (copies.length > 1) plan.duplicates.push(name);
    if (first.sceneItemLocked) plan.locked.push(name);
    else if (rotatedOrCropped(first.sceneItemTransform))
      plan.transformed.push(name);
    else {
      plan.move.push(name);
      moves.push({ sceneItemId: first.sceneItemId, slot });
    }
  }
  return { sceneUuid: scene.sceneUuid, plan, moves };
};

/** What Arrange would move and leave in DMM's TikTok landscape scene, changing nothing. */
export const planObsArrange = async (client: ObsClient, fontScale: number) =>
  (await landscapeMoves(client, fontScale)).plan;

/**
 * Moves and resizes DMM's widget sources in its TikTok landscape scene to the
 * layout for the theme's font scale; what the streamer locked, rotated or
 * cropped stays, and nothing else there is changed, added or removed.
 */
export const arrangeObsLandscape = async (
  client: ObsClient,
  fontScale: number,
) => {
  await assertNotBusy(client, new Set());
  const { sceneUuid, plan, moves } = await landscapeMoves(client, fontScale);
  const guarded = guardObsClient(client);
  guarded.permitArrange(
    sceneUuid,
    moves.map(({ sceneItemId }) => sceneItemId),
  );
  for (const { sceneItemId, slot } of moves)
    await guarded.request(
      "SetSceneItemTransform",
      {
        sceneUuid,
        sceneItemId,
        sceneItemTransform: box(slot.widget, slot.x, slot.y, slot.width),
      },
      ack,
    );
  return plan;
};

/**
 * Moves DMM's vote in its in-game scene to where set-up would put it at this
 * size, and changes nothing else; one the streamer locked, rotated or cropped stays.
 */
export const resizeObsGameVote = async (
  client: ObsClient,
  fontScale: number,
  voteSize: number,
): Promise<"resized" | "missing" | "kept"> => {
  await assertNotBusy(client, new Set());
  const scene = (await sceneNamesOf(client)).find(
    (entry) => entry.sceneName === OBS_SCENES.game,
  );
  const source = (await widgetBrowserSources(client)).find(
    (entry) => entry.widget === "vote",
  );
  if (!scene || !source) return "missing";
  const { sceneUuid } = scene;
  const { sceneItems } = await client.request(
    "GetSceneItemList",
    { sceneUuid },
    sceneItemList,
  );
  const item = sceneItems.find(
    (entry) =>
      entry.sourceUuid === source.inputUuid && entry.sceneItemId != null,
  );
  if (item?.sceneItemId == null) return "missing";
  if (item.sceneItemLocked || rotatedOrCropped(item.sceneItemTransform))
    return "kept";
  const { baseWidth: cw, baseHeight: ch } = await client.request(
    "GetVideoSettings",
    undefined,
    videoSize,
  );
  const { vote } = mainPlacements("game", { fontScale, voteSize }, cw, ch);
  const guarded = guardObsClient(client);
  guarded.permitArrange(sceneUuid, [item.sceneItemId]);
  await guarded.request(
    "SetSceneItemTransform",
    {
      sceneUuid,
      sceneItemId: item.sceneItemId,
      sceneItemTransform: box(...mainSpot("vote", vote, cw, ch)),
    },
    ack,
  );
  return "resized";
};
