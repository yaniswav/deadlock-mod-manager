import { z } from "zod";
import {
  OVERLAY_WIDGET_IDS,
  WIDGET_SOURCE_SIZES,
} from "@/lib/stream-overlay/constants";
import type {
  OverlayScenes,
  OverlayWidgetId,
} from "@/lib/stream-overlay/types";
import {
  OBS_NOT_READY,
  OBS_RESOURCE_NOT_FOUND,
  type ObsClient,
  type ObsData,
  ObsRequestError,
} from "./obs-client";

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
  skinPopup: "DMM !skin popup",
} satisfies Record<OverlayWidgetId, string>;

export const OBS_SCENES = {
  lobby: "Deadlock Lobby",
  game: "Deadlock In game",
  post: "Deadlock Post-game",
  soon: "Starting soon",
  brb: "Be right back",
} as const;

export const OBS_VERTICAL_SCENES = {
  game: "TikTok Deadlock",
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

// Widget width on a 1920-wide canvas and top-left corner in % of the canvas
// (DMM's default 16:9 layout, so it looks like the full overlay).
const H_WIDTH = {
  rank: 204,
  session: 204,
  live: 420,
  skinPopup: 420,
  skin: 440,
  nextSkin: 440,
  vote: 440,
} satisfies Record<OverlayWidgetId, number>;

const H_POS = {
  rank: [1.88, 13.89],
  session: [13.13, 13.89],
  live: [1.88, 24.48],
  skin: [75.21, 13.89],
  nextSkin: [75.21, 25.43],
  vote: [75.21, 36.97],
  skinPopup: [1.88, 44.27],
} satisfies Record<OverlayWidgetId, readonly [number, number]>;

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

// Helper sources carry the DMM prefix too, so a streamer's own "Backdrop" is never reused.
const GAME = "DMM Deadlock (game)";
const BACKDROP = "DMM backdrop";
const VERTICAL_BACKDROP = "DMM backdrop 9:16";
const SKIN_BANNER = "DMM banner: !skin";
const GAME_SETTINGS = {
  capture_mode: "window",
  window: "Deadlock::deadlock.exe",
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
  | { made: string[]; existing: string[] }
  | { skipped: ObsVerticalSkip }
  | { skipped: "failed"; detail: string };

export type ObsSetupResult = {
  made: string[];
  existing: string[];
  vertical: ObsVerticalResult;
};

type SetupOptions = {
  /** The widget's page; `scenes` lets that page switch OBS scenes. */
  urlOf: (widget: OverlayWidgetId, scenes: boolean) => string;
  texts: ObsSceneTexts;
  /** Recreates the scenes that hold DMM sources. */
  rebuild: boolean;
};

type SceneRef = { sceneName: string } | { sceneUuid: string };

type Builder = {
  client: ObsClient;
  texts: ObsSceneTexts;
  inputs: Map<string, string>;
  settingsOf: (widget: OverlayWidgetId) => ReturnType<typeof widgetSettings>;
  gameKind: string | null;
  textKind: string | null;
  colorKind: string;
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
  sceneItems: z.array(z.object({ sourceName: z.string() })).default([]),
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
  widget: OverlayWidgetId,
  canvasWidth: number,
) => {
  const { width, height } = WIDGET_SOURCE_SIZES[widget];
  const shown = [
    (H_WIDTH[widget] * canvasWidth) / 1920,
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
    // This one page switches scenes for all of them.
    webpage_control_level: widget === "skinPopup" ? ADVANCED : READ_OBS,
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
export const box = (
  widget: OverlayWidgetId,
  x: number,
  y: number,
  w: number,
) => {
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

const inputsOf = async (client: ObsClient) =>
  new Map(
    (await client.request("GetInputList", undefined, inputList)).inputs.map(
      (input) => [input.inputName, input.inputUuid],
    ),
  );

const sceneNamesOf = async (client: ObsClient, data?: ObsData) =>
  (await client.request("GetSceneList", data, sceneList)).scenes;

/** A scene set-up made holds one of its helper sources; same-named scenes of the streamer's stay. */
const ownsScene = async (client: ObsClient, scene: SceneRef) =>
  (
    await client.request("GetSceneItemList", scene, sceneItemList)
  ).sceneItems.some((item) => DMM_SCENE_MARKERS.has(item.sourceName));

/**
 * Adds the input to the scene, creating it with `settings` once; one that
 * exists gets `update`, or is left as it is when that is null. Uuids, not
 * names: obs-websocket looks names up per canvas.
 */
const ensureInput = async (
  b: Builder,
  scene: SceneRef,
  name: string,
  kind: string,
  settings: ObsData,
  update: ObsData | null = settings,
) => {
  const uuid = b.inputs.get(name);
  if (uuid) {
    try {
      if (update)
        await b.client.request(
          "SetInputSettings",
          { inputUuid: uuid, inputSettings: update, overlay: true },
          ack,
        );
      const item = await b.client.request(
        "CreateSceneItem",
        { ...scene, sourceUuid: uuid },
        sceneItem,
      );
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
  [widget, x, y, w]: Spot,
) =>
  place(
    b,
    scene,
    // Set-up already pointed every existing widget source at the current link.
    await ensureInput(
      b,
      scene,
      OBS_WIDGET_SOURCES[widget],
      "browser_source",
      b.settingsOf(widget),
      null,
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
  };
  const item = await ensureInput(b, scene, name, b.textKind, settings);
  await place(b, scene, item, { positionX: x, positionY: y, alignment: 0 });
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
  const item = await ensureInput(b, scene, GAME, b.gameKind, GAME_SETTINGS);
  await place(b, scene, item, fill(cw, ch, crop));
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

const buildMain = async (
  b: Builder,
  cw: number,
  ch: number,
  existing: ReadonlySet<string>,
) => {
  const made: string[] = [];
  for (const key of ["lobby", "game", "post"] as const) {
    const name = OBS_SCENES[key];
    if (existing.has(name)) continue;
    await b.client.request("CreateScene", { sceneName: name }, ack);
    const scene = { sceneName: name };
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
          [cw / 2, ch * 0.93],
        );
      }
      for (const widget of GAME_WIDGETS[key]) {
        const [x, y] = H_POS[widget];
        await addWidget(b, scene, [
          widget,
          (cw * x) / 100,
          (ch * y) / 100,
          (H_WIDTH[widget] * cw) / 1920,
        ]);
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
    await b.client.request("CreateScene", { sceneName: name }, ack);
    const scene = { sceneName: name };
    await fillNewScene(b, scene, async () => {
      await addBackdrop(b, scene, BACKDROP, cw, ch);
      await addText(
        b,
        scene,
        `DMM title: ${key}`,
        title,
        Math.round(ch * 0.085),
        CREAM,
        [cw / 2, ch * 0.24],
      );
      await addText(
        b,
        scene,
        "DMM pitch: chat vote",
        b.texts.votePitch,
        Math.round(ch * 0.034),
        INK,
        [cw / 2, ch * 0.325],
      );
      await addText(
        b,
        scene,
        "DMM hint: !skin",
        b.texts.skinHint,
        Math.round(ch * 0.028),
        INK,
        [cw / 2, ch * 0.92],
      );
      for (const [widget, x, y, w] of SOON_H) {
        await addWidget(b, scene, [
          widget,
          (cw * x) / 100,
          (ch * y) / 100,
          (cw * w) / 100,
        ]);
      }
    });
    made.push(name);
  }
  return made;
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

const buildVertical = async (
  b: Builder,
  rebuild: boolean,
): Promise<ObsVerticalResult> => {
  const canvas = await verticalCanvas(b.client);
  if ("skipped" in canvas) return canvas;
  const { uuid, cw, ch } = canvas;
  const mainNames = new Set(
    (await sceneNamesOf(b.client)).map((scene) => scene.sceneName),
  );
  const listed = await sceneNamesOf(b.client, { canvasUuid: uuid });
  // An obs-websocket that ignores canvasUuid lists the Twitch scenes again.
  if (
    listed.length === mainNames.size &&
    listed.every((scene) => mainNames.has(scene.sceneName))
  )
    return { skipped: "canvasIgnored" };
  const byName = new Map(listed.map((s) => [s.sceneName, s.sceneUuid]));

  if (rebuild) {
    for (const name of Object.values(OBS_VERTICAL_SCENES)) {
      const sceneUuid = byName.get(name);
      if (sceneUuid && (await ownsScene(b.client, { sceneUuid }))) {
        await b.client.request("RemoveScene", { sceneUuid }, ack);
        byName.delete(name);
      }
    }
    // Removing a scene deletes the inputs only it used.
    b.inputs = await inputsOf(b.client);
  }

  const made: string[] = [];
  const existing: string[] = [];
  for (const key of ["game", "soon"] as const) {
    const name = OBS_VERTICAL_SCENES[key];
    if (byName.has(name)) {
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
        for (const [widget, x, y, w] of V_GAME) {
          await addWidget(b, scene, [
            widget,
            (cw * x) / 100,
            (ch * y) / 100,
            (w * cw) / 1080,
          ]);
        }
        return;
      }
      await addBackdrop(b, scene, VERTICAL_BACKDROP, cw, ch);
      await addText(
        b,
        scene,
        "DMM title: soon 9:16",
        b.texts.verticalSoonTitle,
        Math.round(ch * 0.05),
        CREAM,
        [cw / 2, ch * 0.2],
      );
      for (const [widget, x, y, w] of SOON_V) {
        await addWidget(b, scene, [
          widget,
          (cw * x) / 100,
          (ch * y) / 100,
          (cw * w) / 100,
        ]);
      }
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

/** Reloads DMM's widget pages so OBS runs the overlay's latest code; returns how many it reloaded. */
export const reloadObsSources = async (client: ObsClient) => {
  const inputs = await inputsOf(client);
  let reloaded = 0;
  for (const name of Object.values(OBS_WIDGET_SOURCES)) {
    const inputUuid = inputs.get(name);
    if (!inputUuid) continue;
    await client.request(
      "PressInputPropertiesButton",
      { inputUuid, propertyName: "refreshnocache" },
      ack,
    );
    reloaded += 1;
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
  { urlOf, texts, rebuild }: SetupOptions,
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
  const b: Builder = {
    client,
    texts,
    inputs: await inputsOf(client),
    settingsOf: (widget) =>
      widgetSettings(urlOf(widget, widget === "skinPopup"), widget, cw),
    gameKind: latestKind(inputKinds, "game_capture"),
    textKind:
      latestKind(inputKinds, "text_gdiplus") ??
      latestKind(inputKinds, "text_ft2_source"),
    colorKind: latestKind(inputKinds, "color_source") ?? "color_source",
  };

  const existing = new Set(
    (await sceneNamesOf(client)).map((scene) => scene.sceneName),
  );
  if (rebuild) {
    for (const name of Object.values(OBS_SCENES)) {
      if (
        !existing.has(name) ||
        !(await ownsScene(client, { sceneName: name }))
      )
        continue;
      await client.request("RemoveScene", { sceneName: name }, ack);
      existing.delete(name);
    }
    b.inputs = await inputsOf(client);
  }
  // Existing sources pick up the current link but keep their size, which a
  // streamer may have set on a source they dragged in.
  for (const widget of OVERLAY_WIDGET_IDS) {
    const inputUuid = b.inputs.get(OBS_WIDGET_SOURCES[widget]);
    if (!inputUuid) continue;
    const { url, webpage_control_level } = b.settingsOf(widget);
    await client.request(
      "SetInputSettings",
      {
        inputUuid,
        inputSettings: { url, webpage_control_level },
        overlay: true,
      },
      ack,
    );
  }

  const made = await buildMain(b, cw, ch, existing);
  await reloadObsSources(client);

  let vertical: ObsVerticalResult;
  try {
    vertical = await buildVertical(b, rebuild);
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
  };
};
