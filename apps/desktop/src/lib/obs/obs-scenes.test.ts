import { describe, expect, it } from "bun:test";
import {
  OVERLAY_WIDGET_IDS,
  TIKTOK_GAME_BOTTOM,
  TIKTOK_GAME_TOP,
  WIDGET_PANEL_WIDTHS,
} from "@/lib/stream-overlay/constants";
import { defaultLayouts } from "@/lib/stream-overlay/layout-defaults";
import { PANEL_HEIGHT } from "@/lib/stream-overlay/panel-heights";
import type { OverlayWidgetId } from "@/lib/stream-overlay/types";
import { z } from "zod";
import { type ObsClient, ObsRequestError } from "./obs-client";
import {
  arrangeObsLandscape,
  box,
  fill,
  latestKind,
  OBS_SCENES,
  OBS_VERTICAL_SCENES,
  OBS_WIDGET_SOURCES,
  guardObsClient,
  ObsBusyError,
  ObsRebuildIncompleteError,
  ObsArrangeError,
  ObsGuardError,
  planObsArrange,
  planObsSetup,
  readObsSceneSwitching,
  reloadObsSources,
  resizeObsGameVote,
  setUpObsScenes,
  updateObsSourceLinks,
  widgetSettings,
} from "./obs-scenes";
import { landscapeLayout } from "./tiktok-layout";

type FakeScene = {
  name: string;
  uuid: string;
  canvas: string;
  items: string[];
};
type FakeCanvas = {
  canvasUuid: string;
  canvasVideoSettings: { baseWidth: number; baseHeight: number };
};

const MAIN = "main-canvas";
const VERTICAL: FakeCanvas = {
  canvasUuid: "vertical-canvas",
  canvasVideoSettings: { baseWidth: 1080, baseHeight: 1920 },
};

const TEXTS = {
  skinHint: "skin hint",
  soonTitle: "soon",
  brbTitle: "brb",
  votePitch: "pitch",
  verticalSoonTitle: "soon 9:16",
};

// The request fields the fake OBS reads.
const fakeRequest = z.object({
  sceneName: z.string().optional(),
  sceneUuid: z.string().optional(),
  canvasUuid: z.string().optional(),
  inputName: z.string().optional(),
  inputKind: z.string().optional(),
  inputUuid: z.string().optional(),
  sourceUuid: z.string().optional(),
  inputSettings: z.looseObject({}).default({}),
  sceneItemId: z.number().optional(),
  sceneItemTransform: z.looseObject({}).optional(),
});

type FakeRequest = z.infer<typeof fakeRequest>;
type FakeInput = {
  uuid: string;
  kind: string;
  settings: FakeRequest["inputSettings"];
};

type FakeOptions = {
  /** Null: an obs-websocket without canvas requests. */
  canvases?: FakeCanvas[] | null;
  notReadyFor?: number;
  /** An obs-websocket that ignores canvasUuid. */
  canvasIgnored?: boolean;
  streaming?: boolean;
  recording?: boolean;
  /** Null: an OBS without a virtual camera. */
  virtualCam?: boolean | null;
  /** The scene on program, by name. */
  program?: string;
  /** The main canvas. */
  video?: { baseWidth: number; baseHeight: number };
};

const fail = (type: string, code: number): never => {
  throw new ObsRequestError(type, code);
};

/**
 * A tiny obs-websocket: scenes per canvas, inputs shared by every canvas, and
 * inputs deleted with the last scene that used them, as OBS does.
 */
const fakeObs = ({
  canvases = [VERTICAL],
  notReadyFor = 0,
  canvasIgnored = false,
  streaming = false,
  recording = false,
  virtualCam = false,
  program = "Just chatting",
  video = { baseWidth: 3840, baseHeight: 2160 },
}: FakeOptions = {}) => {
  const scenes: FakeScene[] = [];
  const inputs = new Map<string, FakeInput>();
  const items = new Map<number, { scene: string; input: string }>();
  const transforms = new Map<string, FakeRequest["sceneItemTransform"]>();
  /** What the streamer did to an item in OBS, by source name. */
  const itemState = new Map<
    string,
    {
      sceneItemLocked?: boolean;
      sceneItemTransform?: Record<string, number>;
    }
  >();
  const pressed: string[] = [];
  const requests: string[] = [];
  const log: { type: string; data: FakeRequest }[] = [];
  let notReady = notReadyFor;
  let lastId = 0;
  const nextId = () => {
    lastId += 1;
    return lastId;
  };
  const canvasOf = (data: FakeRequest) =>
    canvasIgnored ? MAIN : (data.canvasUuid ?? MAIN);
  const sceneOf = (type: string, data: FakeRequest) =>
    scenes.find((scene) =>
      data.sceneUuid
        ? scene.uuid === data.sceneUuid
        : scene.canvas === MAIN && scene.name === data.sceneName,
    ) ?? fail(type, 600);
  const inputByUuid = (type: string, uuid: string | undefined) =>
    [...inputs].find(([, input]) => input.uuid === uuid) ?? fail(type, 600);
  // Items a test put in a scene by hand get their id on first listing; a
  // source listed twice gets one per copy.
  const itemIdOf = (scene: FakeScene, input: string, copy = 0) => {
    const found = [...items].filter(
      ([, item]) => item.scene === scene.uuid && item.input === input,
    )[copy];
    if (found) return found[0];
    const id = nextId();
    items.set(id, { scene: scene.uuid, input });
    return id;
  };
  const addItem = (scene: FakeScene, input: string) => {
    const id = nextId();
    scene.items.push(input);
    items.set(id, { scene: scene.uuid, input });
    return id;
  };

  const handle = (type: string, data: FakeRequest) => {
    switch (type) {
      case "GetSceneCollectionList":
      case "GetSceneList":
      case "GetVideoSettings":
        if (notReady > 0) {
          notReady -= 1;
          return fail(type, 207);
        }
        if (type === "GetSceneList") {
          const canvas = canvasOf(data);
          return {
            scenes: scenes
              .filter((scene) => scene.canvas === canvas)
              .map((scene) => ({
                sceneName: scene.name,
                sceneUuid: scene.uuid,
              })),
          };
        }
        return video;
      case "GetInputKindList":
        return {
          inputKinds: [
            "browser_source",
            "game_capture",
            "text_gdiplus_v2",
            "text_gdiplus_v3",
            "color_source_v3",
          ],
        };
      case "GetInputList":
        return {
          inputs: [...inputs].map(([inputName, { uuid, kind }]) => ({
            inputName,
            inputUuid: uuid,
            inputKind: kind,
          })),
        };
      case "GetCanvasList":
        return canvases ? { canvases } : fail(type, 204);
      case "CreateScene": {
        const scene = {
          name: data.sceneName ?? "",
          uuid: `scene-${nextId()}`,
          canvas: canvasOf(data),
          items: [],
        };
        scenes.push(scene);
        return { sceneUuid: scene.uuid };
      }
      case "RemoveScene": {
        const removed = sceneOf(type, data);
        scenes.splice(scenes.indexOf(removed), 1);
        for (const input of removed.items) {
          if (!scenes.some((scene) => scene.items.includes(input)))
            inputs.delete(input);
        }
        return {};
      }
      case "GetSceneItemList": {
        const scene = sceneOf(type, data);
        return {
          sceneItems: scene.items.map((sourceName, index) =>
            Object.assign(
              {
                sourceName,
                sourceUuid: inputs.get(sourceName)?.uuid,
                sceneItemId: itemIdOf(
                  scene,
                  sourceName,
                  scene.items
                    .slice(0, index)
                    .filter((name) => name === sourceName).length,
                ),
              },
              itemState.get(sourceName),
            ),
          ),
        };
      }
      case "GetInputSettings": {
        const [, input] = inputByUuid(type, data.inputUuid);
        return { inputSettings: input.settings };
      }
      case "CreateInput": {
        const name = data.inputName ?? "";
        const uuid = `input-${nextId()}`;
        inputs.set(name, {
          uuid,
          kind: data.inputKind ?? "",
          settings: data.inputSettings,
        });
        return {
          inputUuid: uuid,
          sceneItemId: addItem(sceneOf(type, data), name),
        };
      }
      case "SetInputSettings": {
        const [, input] = inputByUuid(type, data.inputUuid);
        input.settings = { ...input.settings, ...data.inputSettings };
        return {};
      }
      case "CreateSceneItem": {
        const [name] = inputByUuid(type, data.sourceUuid);
        return { sceneItemId: addItem(sceneOf(type, data), name) };
      }
      case "SetSceneItemTransform": {
        const item = items.get(data.sceneItemId ?? -1);
        if (item)
          transforms.set(
            `${item.scene}/${item.input}`,
            data.sceneItemTransform,
          );
        return {};
      }
      case "GetStreamStatus":
        return { outputActive: streaming };
      case "GetRecordStatus":
        return { outputActive: recording };
      case "GetVirtualCamStatus":
        return virtualCam === null
          ? fail(type, 604)
          : { outputActive: virtualCam };
      case "GetCurrentProgramScene": {
        const scene = scenes.find((entry) => entry.name === program);
        return {
          sceneName: program,
          sceneUuid: scene?.uuid ?? "program-scene",
        };
      }
      case "PressInputPropertiesButton":
        pressed.push(data.inputUuid ?? "");
        return {};
      default:
        return fail(type, 204);
    }
  };

  const client: ObsClient = {
    request: async (type, data, schema) => {
      requests.push(type);
      const parsed = fakeRequest.parse(data ?? {});
      log.push({ type, data: parsed });
      return schema.parse(handle(type, parsed));
    },
    close: () => {},
  };
  const sceneNamed = (name: string) =>
    scenes.find((scene) => scene.name === name);
  return {
    client,
    scenes,
    inputs,
    pressed,
    requests,
    log,
    sceneNamed,
    itemState,
    transformOf: (scene: string, input: string) =>
      transforms.get(`${sceneNamed(scene)?.uuid}/${input}`),
  };
};

const waits: number[] = [];
let clock = 0;
const now = () => clock;
const wait = async (ms: number) => {
  waits.push(ms);
  clock += ms;
};

const setUp = (
  obs: ReturnType<typeof fakeObs>,
  {
    rebuild = false,
    token = "TOKEN",
    sceneSwitching = true,
    fontScale = 1,
    voteSize = 0.95,
  } = {},
) =>
  setUpObsScenes(
    obs.client,
    {
      urlOf: (widget, scenes) =>
        `http://127.0.0.1:43130/?t=${token}&layout=horizontal&widget=${widget}&scenes=${scenes ? 1 : 0}&demo=0`,
      backdropUrl: `http://127.0.0.1:43130/?t=${token}&backdrop=1`,
      texts: TEXTS,
      rebuild: rebuild ? Object.values(OBS_SCENES) : [],
      sceneSwitching,
      fontScale,
      voteSize,
    },
    wait,
    now,
  );

const MUTATING = /^(Set|Remove|Create|Press)/;
const mutations = (obs: ReturnType<typeof fakeObs>, from: number) =>
  obs.log.slice(from).filter((entry) => MUTATING.test(entry.type));

const MAIN_NAMES = Object.values(OBS_SCENES);

const sizes = (cw: number) =>
  OVERLAY_WIDGET_IDS.map((widget) => {
    const settings = widgetSettings("u", widget, cw, widget === "skinPopup");
    return [settings.width, settings.height, settings.webpage_control_level];
  });
const VERTICAL_NAMES = Object.values(OBS_VERTICAL_SCENES);

describe("layout math, against the Python prototype's output", () => {
  it("renders Browser Sources wide enough for the canvas", () => {
    expect(sizes(1920)).toEqual([
      [440, 300, 1],
      [440, 300, 1],
      [640, 410, 1],
      [660, 230, 1],
      [660, 230, 1],
      [600, 620, 1],
      [560, 560, 4],
    ]);
    expect(sizes(3840)).toEqual([
      [499, 340, 1],
      [499, 340, 1],
      [840, 538, 1],
      [1037, 361, 1],
      [880, 307, 1],
      [1056, 1091, 1],
      [840, 840, 4],
    ]);
  });

  it("places and fills like the prototype", () => {
    expect(
      box(
        "vote",
        (3840 * 75.21) / 100,
        (2160 * 36.97) / 100,
        (440 * 3840) / 1920,
      ),
    ).toEqual({
      positionX: 2888.064,
      positionY: 798.552,
      alignment: 5,
      boundsType: "OBS_BOUNDS_SCALE_INNER",
      boundsWidth: 880,
      boundsHeight: 909.3333333333334,
      boundsAlignment: 5,
    });
    expect(fill(1080, 1920, true)).toEqual({
      positionX: 540,
      positionY: 960,
      alignment: 0,
      boundsType: "OBS_BOUNDS_SCALE_OUTER",
      boundsWidth: 1080,
      boundsHeight: 1920,
      boundsAlignment: 0,
      cropToBounds: true,
    });
  });

  it("picks the newest versioned input kind", () => {
    const kinds = [
      "text_gdiplus",
      "text_gdiplus_v2",
      "text_gdiplus_v10",
      "color_source",
    ];
    expect(latestKind(kinds, "text_gdiplus")).toBe("text_gdiplus_v10");
    expect(latestKind(kinds, "color_source")).toBe("color_source");
    expect(latestKind(kinds, "text_ft2_source")).toBeNull();
  });
});

describe("setUpObsScenes", () => {
  it("builds both canvases with one shared Browser Source per widget", async () => {
    const obs = fakeObs();
    const result = await setUp(obs);

    expect(result).toEqual({
      made: MAIN_NAMES,
      existing: [],
      vertical: { made: VERTICAL_NAMES, existing: [] },
      reused: 0,
    });
    expect(obs.scenes.map((scene) => [scene.name, scene.canvas])).toEqual([
      ...MAIN_NAMES.map((name) => [name, MAIN]),
      ...VERTICAL_NAMES.map((name) => [name, VERTICAL.canvasUuid]),
    ]);
    const browsers = [...obs.inputs].filter(
      ([, input]) => input.kind === "browser_source",
    );
    expect(browsers.map(([name]) => name).sort()).toEqual(
      [...Object.values(OBS_WIDGET_SOURCES), "DMM background 9:16"].sort(),
    );
    // OBS never finds a window whose class, the middle part, is empty.
    expect(obs.inputs.get("DMM Deadlock (game)")?.settings).toMatchObject({
      window: "Deadlock:SDL_app:deadlock.exe",
    });
    expect(obs.inputs.get("DMM banner: !skin")).toMatchObject({
      kind: "text_gdiplus_v3",
      settings: { bk_color: 0xff000000, bk_opacity: 80 },
    });
    // Under rank and session: the game draws the abilities at the bottom.
    expect(
      obs.transformOf(OBS_SCENES.lobby, "DMM banner: !skin"),
    ).toMatchObject({ positionX: 72.192, positionY: 535.896, alignment: 5 });
    expect(obs.inputs.get("DMM backdrop")?.kind).toBe("color_source_v3");
    expect(
      obs.inputs.get(OBS_WIDGET_SOURCES.skinPopup)?.settings,
    ).toMatchObject({
      url: expect.stringContaining("widget=skinPopup&scenes=1"),
      webpage_control_level: 4,
    });
    expect(obs.inputs.get(OBS_WIDGET_SOURCES.vote)?.settings).toMatchObject({
      url: expect.stringContaining("widget=vote&scenes=0"),
      webpage_control_level: 1,
    });
    expect(
      obs.transformOf(OBS_SCENES.lobby, OBS_WIDGET_SOURCES.vote),
    ).toMatchObject({
      positionX: expect.closeTo(2712.192, 3),
      positionY: 798.552,
      boundsWidth: 1056,
    });
    // The game's scoreboard, open: 332 to 1589 px on a 1920-wide screen.
    const card = obs.transformOf(OBS_SCENES.game, OBS_WIDGET_SOURCES.live);
    const skin = obs.transformOf(OBS_SCENES.game, OBS_WIDGET_SOURCES.skin);
    expect(Number(card?.positionX)).toBeGreaterThan(0);
    expect(card?.positionY).toBe(300.024);
    expect(Number(card?.positionX) + Number(card?.boundsWidth)).toBeLessThan(
      332 * 2,
    );
    expect(Number(skin?.positionX)).toBeGreaterThan(1589 * 2);
    expect(Number(skin?.positionX) + Number(skin?.boundsWidth)).toBeLessThan(
      1920 * 2,
    );
    expect(
      obs.transformOf(OBS_VERTICAL_SCENES.game, OBS_WIDGET_SOURCES.live),
    ).toMatchObject({ positionX: 39.96, positionY: 153.6, boundsWidth: 527 });
    expect(obs.pressed).toEqual([]);
    expect(obs.requests).not.toContain("SetCurrentProgramScene");
  });

  for (const fontScale of [1, 1.4]) {
    it(`keeps an in-game vote off the game's minimap at text size ${fontScale}`, async () => {
      const obs = fakeObs();
      await setUp(obs, { fontScale });
      const spot = (widget: "skin" | "vote") => {
        const placed = obs.transformOf(
          OBS_SCENES.game,
          OBS_WIDGET_SOURCES[widget],
        );
        const top = Number(placed?.positionY);
        const width = Number(placed?.boundsWidth);
        const zoom = width / WIDGET_PANEL_WIDTHS[widget];
        return {
          top,
          bottom: top + PANEL_HEIGHT[widget](fontScale) * zoom,
          right: Number(placed?.positionX) + width,
        };
      };
      expect(spot("vote").top).toBeGreaterThan(spot("skin").bottom);
      // The minimap's top edge: 637 px on a 1080-high screen.
      expect(spot("vote").bottom).toBeLessThan(637 * 2);
      expect(spot("vote").right).toBeCloseTo(spot("skin").right, 0);
    });
  }

  for (const [baseWidth, baseHeight] of [
    [2560, 1080],
    [3440, 1440],
    [1920, 1200],
  ] as const) {
    it(`keeps widgets apart and on screen on a ${baseWidth}x${baseHeight} canvas`, async () => {
      const obs = fakeObs({ video: { baseWidth, baseHeight } });
      await setUp(obs);
      const rects = (scene: string, widgets: readonly OverlayWidgetId[]) =>
        widgets.map((widget) => {
          const placed = obs.transformOf(scene, OBS_WIDGET_SOURCES[widget]);
          const left = Number(placed?.positionX);
          const top = Number(placed?.positionY);
          const width = Number(placed?.boundsWidth);
          const zoom = width / WIDGET_PANEL_WIDTHS[widget];
          return {
            left,
            top,
            right: left + width,
            bottom: top + PANEL_HEIGHT[widget](1) * zoom,
          };
        });
      for (const [scene, widgets] of [
        [OBS_SCENES.lobby, ["rank", "session", "skin", "nextSkin", "vote"]],
        [OBS_SCENES.game, ["live", "skin", "vote"]],
        [OBS_SCENES.post, ["rank", "session", "nextSkin", "vote"]],
        [OBS_SCENES.soon, ["vote", "rank", "session", "skin"]],
      ] as const) {
        const placed = rects(scene, widgets);
        for (const [index, a] of placed.entries()) {
          expect(a.right).toBeLessThanOrEqual(baseWidth);
          expect(a.bottom).toBeLessThanOrEqual(baseHeight);
          for (const b of placed.slice(index + 1))
            expect(
              a.right <= b.left ||
                b.right <= a.left ||
                a.bottom <= b.top ||
                b.bottom <= a.top,
            ).toBe(true);
        }
      }
      const [skin, vote] = rects(OBS_SCENES.game, ["skin", "vote"]);
      expect(vote?.right).toBeCloseTo(skin?.right ?? 0, 0);
      // The game's HUD scales with the screen's height.
      expect(vote?.bottom).toBeLessThan((637 * baseHeight) / 1080);
      // The !skin hint line sits at 92% of the starting soon scene.
      const [soonVote] = rects(OBS_SCENES.soon, ["vote"]);
      expect(soonVote?.bottom).toBeLessThan(baseHeight * 0.9);
      expect(((soonVote?.left ?? 0) + (soonVote?.right ?? 0)) / 2).toBeCloseTo(
        baseWidth / 2,
        0,
      );
    });
  }

  it("is idempotent and leaves existing sources' links alone", async () => {
    const obs = fakeObs();
    await setUp(obs);
    const before = obs.scenes.map((scene) => scene.uuid);

    const again = await setUp(obs, { token: "NEW" });

    expect(again).toEqual({
      made: [],
      existing: MAIN_NAMES,
      vertical: {
        made: [],
        existing: VERTICAL_NAMES,
      },
      reused: 0,
    });
    expect(obs.scenes.map((scene) => scene.uuid)).toEqual(before);
    expect(
      String(obs.inputs.get(OBS_WIDGET_SOURCES.rank)?.settings.url),
    ).toContain("t=TOKEN");
  });

  it("reuses a source dragged in from DMM without changing it", async () => {
    const obs = fakeObs();
    obs.scenes.push({
      name: "Just chatting",
      uuid: "streamer-scene",
      canvas: MAIN,
      items: [OBS_WIDGET_SOURCES.skinPopup],
    });
    obs.inputs.set(OBS_WIDGET_SOURCES.skinPopup, {
      uuid: "dragged",
      kind: "browser_source",
      settings: { url: "old", width: 300, height: 280 },
    });

    await setUp(obs);

    expect(obs.inputs.get(OBS_WIDGET_SOURCES.skinPopup)).toMatchObject({
      uuid: "dragged",
      settings: { url: "old", width: 300, height: 280 },
    });
    expect(obs.sceneNamed(OBS_SCENES.lobby)?.items).toContain(
      OBS_WIDGET_SOURCES.skinPopup,
    );
  });

  it("rebuilds only the scenes set-up made", async () => {
    const obs = fakeObs();
    // The streamer's own scene, with a widget dragged in from DMM.
    obs.scenes.push({
      name: OBS_SCENES.soon,
      uuid: "streamer-soon",
      canvas: MAIN,
      items: ["Webcam", OBS_WIDGET_SOURCES.rank],
    });
    obs.inputs.set("Webcam", {
      uuid: "webcam",
      kind: "dshow_input",
      settings: {},
    });
    obs.inputs.set(OBS_WIDGET_SOURCES.rank, {
      uuid: "dragged-rank",
      kind: "browser_source",
      settings: {},
    });
    await setUp(obs);
    const lobby = obs.sceneNamed(OBS_SCENES.lobby)?.uuid;

    const result = await setUp(obs, { rebuild: true });

    expect(result.made).toEqual(
      MAIN_NAMES.filter((name) => name !== OBS_SCENES.soon),
    );
    expect(result.existing).toEqual([OBS_SCENES.soon]);
    // A vertical canvas can be live on its own outputs, so rebuild never removes TikTok scenes.
    expect(result.vertical).toEqual({
      made: [],
      existing: VERTICAL_NAMES,
    });
    expect(obs.sceneNamed(OBS_SCENES.soon)?.uuid).toBe("streamer-soon");
    expect(obs.sceneNamed(OBS_SCENES.lobby)?.uuid).not.toBe(lobby);
    expect(obs.inputs.has("Webcam")).toBe(true);
  });

  it("makes an input again when OBS lost it (600)", async () => {
    const obs = fakeObs({ canvases: null });
    await setUp(obs);
    obs.scenes.splice(0, 1);
    const rank = obs.inputs.get(OBS_WIDGET_SOURCES.rank)?.uuid;
    let lost = false;
    const client: ObsClient = {
      request: (type, data, schema) => {
        // OBS listed the input, but it is gone once DMM adds it to a scene.
        if (!lost && type === "CreateSceneItem" && data?.sourceUuid === rank) {
          lost = true;
          obs.inputs.delete(OBS_WIDGET_SOURCES.rank);
          return Promise.reject(new ObsRequestError(type, 600));
        }
        return obs.client.request(type, data, schema);
      },
      close: () => {},
    };

    const result = await setUpObsScenes(
      client,
      {
        urlOf: () => "u",
        backdropUrl: "b",
        texts: TEXTS,
        rebuild: [],
        sceneSwitching: false,
        fontScale: 1,
        voteSize: 0.95,
      },
      wait,
    );

    expect(lost).toBe(true);
    expect(result.made).toEqual([OBS_SCENES.lobby]);
    expect(obs.inputs.get(OBS_WIDGET_SOURCES.rank)?.uuid).not.toBe(rank);
    expect(obs.sceneNamed(OBS_SCENES.lobby)?.items).toContain(
      OBS_WIDGET_SOURCES.rank,
    );
  });

  it("removes a scene it could not finish, so the next run builds it whole", async () => {
    const obs = fakeObs();
    let failed = false;
    const flaky: ObsClient = {
      request: (type, data, schema) => {
        if (
          !failed &&
          type === "CreateInput" &&
          data?.inputName === OBS_WIDGET_SOURCES.live
        ) {
          failed = true;
          return Promise.reject(new ObsRequestError(type, null));
        }
        return obs.client.request(type, data, schema);
      },
      close: () => {},
    };
    const run = () =>
      setUpObsScenes(
        flaky,
        {
          urlOf: () => "u",
          backdropUrl: "b",
          texts: TEXTS,
          rebuild: [],
          sceneSwitching: false,
          fontScale: 1,
          voteSize: 0.95,
        },
        wait,
      );

    await expect(run()).rejects.toMatchObject({ status: null });
    expect(obs.scenes.map((scene) => scene.name)).toEqual([OBS_SCENES.lobby]);

    const result = await run();
    expect(result.made).toEqual(
      MAIN_NAMES.filter((name) => name !== OBS_SCENES.lobby),
    );
    expect(obs.sceneNamed(OBS_SCENES.game)?.items).toContain(
      OBS_WIDGET_SOURCES.live,
    );
  });

  it("skips the TikTok scenes quietly when OBS can't make them", async () => {
    expect((await setUp(fakeObs({ canvases: null }))).vertical).toEqual({
      skipped: "noCanvasApi",
    });
    expect(
      (
        await setUp(
          fakeObs({
            canvases: [
              {
                canvasUuid: MAIN,
                canvasVideoSettings: { baseWidth: 1920, baseHeight: 1080 },
              },
            ],
          }),
        )
      ).vertical,
    ).toEqual({ skipped: "noVerticalCanvas" });

    const ignored = fakeObs({ canvasIgnored: true });
    expect((await setUp(ignored)).vertical).toEqual({
      skipped: "canvasIgnored",
    });
    expect(ignored.scenes.map((scene) => scene.name)).toEqual(MAIN_NAMES);
  });

  it("waits while OBS is still loading", async () => {
    waits.length = 0;
    const obs = fakeObs({ notReadyFor: 3 });
    await setUp(obs);
    expect(waits.slice(0, 4)).toEqual([500, 500, 500, 2000]);

    const stuck = fakeObs({ notReadyFor: 1000 });
    await expect(setUp(stuck)).rejects.toMatchObject({ status: 207 });
  });

  it("gives up after a minute even when each answer is slow", async () => {
    const stuck = fakeObs({ notReadyFor: 1000 });
    const slow: ObsClient = {
      request: (type, data, schema) => {
        clock += 10_000;
        return stuck.client.request(type, data, schema);
      },
      close: () => {},
    };
    await expect(
      setUpObsScenes(
        slow,
        {
          urlOf: () => "u",
          backdropUrl: "b",
          texts: TEXTS,
          rebuild: [],
          sceneSwitching: false,
          fontScale: 1,
          voteSize: 0.95,
        },
        wait,
        now,
      ),
    ).rejects.toMatchObject({ status: 207 });
    expect(stuck.requests.length).toBeLessThanOrEqual(7);
  });
});

describe("reloadObsSources", () => {
  it("reloads the animated TikTok background too", async () => {
    const obs = fakeObs();
    await setUp(obs);
    obs.pressed.length = 0;

    await reloadObsSources(obs.client);

    expect(obs.pressed).toContain(
      obs.inputs.get("DMM background 9:16")?.uuid ?? "missing",
    );
  });

  it("reloads only DMM's widget sources", async () => {
    const obs = fakeObs({ canvases: null });
    await setUp(obs);
    obs.pressed.length = 0;
    expect(await reloadObsSources(obs.client)).toBe(7);
    expect(obs.pressed).toHaveLength(7);
    expect(obs.pressed).not.toContain(
      obs.inputs.get("DMM banner: !skin")?.uuid,
    );
  });
});

describe("TikTok landscape scene", () => {
  it("shows the whole game in a band, with widgets above and below", async () => {
    const obs = fakeObs();
    await setUp(obs);
    const name = OBS_VERTICAL_SCENES.landscape;

    expect(obs.sceneNamed(name)?.items[0]).toBe("DMM backdrop 9:16");
    const game = obs.transformOf(name, "DMM Deadlock (game)");
    expect(game).toMatchObject({
      boundsType: "OBS_BOUNDS_SCALE_INNER",
      boundsWidth: 1080,
      boundsHeight: 607.5,
      cropToBounds: false,
    });
    const gameTop = Number(game?.positionY) - 607.5 / 2;
    const gameBottom = gameTop + 607.5;
    const live = obs.transformOf(name, OBS_WIDGET_SOURCES.live);
    const vote = obs.transformOf(name, OBS_WIDGET_SOURCES.tiktokVote);
    expect(
      Number(live?.positionY) +
        (PANEL_HEIGHT.live(1) * Number(live?.boundsWidth)) /
          WIDGET_PANEL_WIDTHS.live,
    ).toBeLessThanOrEqual(gameTop);
    expect(Number(vote?.positionY)).toBeGreaterThanOrEqual(gameBottom);
    // Its panel stays clear of TikTok's comments (bottom 30%); only the source's empty bottom reaches them.
    expect(
      Number(vote?.positionY) +
        (Number(vote?.boundsWidth) * PANEL_HEIGHT.tiktokVote(1)) /
          WIDGET_PANEL_WIDTHS.tiktokVote,
    ).toBeLessThanOrEqual(1920 * 0.7);
  });

  it("puts the game in the band the TikTok background frames", async () => {
    const obs = fakeObs();
    await setUp(obs);
    const game = obs.transformOf(
      OBS_VERTICAL_SCENES.landscape,
      "DMM Deadlock (game)",
    );
    const gameTop = Number(game?.positionY) - 607.5 / 2;

    expect(gameTop).toBeCloseTo((1920 * TIKTOK_GAME_TOP) / 100);
    expect(gameTop + 607.5).toBeCloseTo((1920 * TIKTOK_GAME_BOTTOM) / 100);
  });
});

describe("TikTok landscape scene, plug and play", () => {
  it("shows rank and session in the menu, above the game", async () => {
    const obs = fakeObs();
    await setUp(obs);
    const name = OBS_VERTICAL_SCENES.landscape;
    const gameTop = (1920 * TIKTOK_GAME_TOP) / 100;

    for (const widget of ["rank", "session"] as const) {
      const spot = obs.transformOf(name, OBS_WIDGET_SOURCES[widget]);
      expect(
        Number(spot?.positionY) + Number(spot?.boundsHeight),
      ).toBeLessThanOrEqual(gameTop);
    }
  });

  it("never puts back what the streamer removed from the landscape scene", async () => {
    const obs = fakeObs();
    await setUp(obs);
    const name = OBS_VERTICAL_SCENES.landscape;
    const scene = obs.sceneNamed(name);
    if (!scene) throw new Error("no landscape scene");
    const dropped = new Set<string>([
      "DMM background 9:16",
      OBS_WIDGET_SOURCES.rank,
      OBS_WIDGET_SOURCES.tiktokVote,
      OBS_WIDGET_SOURCES.skinPopup,
      "DMM Deadlock (game)",
    ]);
    scene.items = scene.items.filter((item) => !dropped.has(item));
    const kept = [...scene.items];

    const { vertical } = await setUp(obs);

    expect(scene.items).toEqual(kept);
    expect(vertical).toMatchObject({ existing: VERTICAL_NAMES });
  });

  it("leaves a landscape scene without DMM's backdrop as it is", async () => {
    const obs = fakeObs();
    obs.scenes.push({
      name: OBS_VERTICAL_SCENES.landscape,
      uuid: "theirs",
      canvas: VERTICAL.canvasUuid,
      items: ["Their camera"],
    });

    await setUp(obs);

    expect(obs.sceneNamed(OBS_VERTICAL_SCENES.landscape)?.items).toEqual([
      "Their camera",
    ]);
  });
});

describe("game capture and links, after review", () => {
  it("never places a capture of another game", async () => {
    const obs = fakeObs();
    obs.inputs.set("Roblox", {
      uuid: "roblox",
      kind: "game_capture",
      settings: { window: "Roblox:WINDOWSCLIENT:RobloxPlayerBeta.exe" },
    });

    await setUp(obs);

    expect(obs.sceneNamed(OBS_VERTICAL_SCENES.landscape)?.items).not.toContain(
      "Roblox",
    );
    expect(obs.inputs.has("DMM Deadlock (game)")).toBe(true);
  });

  it("moves the animated background's link too", async () => {
    const obs = fakeObs();
    await setUp(obs);

    await updateObsSourceLinks(
      obs.client,
      (widget) => `new-${widget}`,
      false,
      "new-bg",
    );

    expect(obs.inputs.get("DMM background 9:16")?.settings).toMatchObject({
      url: "new-bg",
    });
  });
});

describe("animated TikTok background", () => {
  it("lays DMM's animated background over the plain one, under the game", async () => {
    const obs = fakeObs();
    await setUp(obs);
    const items = obs.sceneNamed(OBS_VERTICAL_SCENES.landscape)?.items ?? [];

    expect(items.slice(0, 3)).toEqual([
      "DMM backdrop 9:16",
      "DMM background 9:16",
      "DMM Deadlock (game)",
    ]);
    expect(obs.inputs.get("DMM background 9:16")?.settings).toMatchObject({
      url: "http://127.0.0.1:43130/?t=TOKEN&backdrop=1",
      width: 1080,
      height: 1920,
    });
  });
});

describe("the streamer's game capture", () => {
  it("places the game capture the streamer already has instead of making one", async () => {
    const obs = fakeObs();
    obs.inputs.set("My game", {
      uuid: "mine",
      kind: "game_capture",
      settings: { window: "Deadlock:SDL_app:deadlock.exe" },
    });

    await setUp(obs);

    expect(obs.inputs.has("DMM Deadlock (game)")).toBe(false);
    expect(obs.sceneNamed(OBS_VERTICAL_SCENES.landscape)?.items).toContain(
      "My game",
    );
    expect(obs.inputs.get("My game")?.settings).toEqual({
      window: "Deadlock:SDL_app:deadlock.exe",
    });
  });
});

describe("prudent set-up", () => {
  /** OBS as a streamer who already had things named like DMM's. */
  const crowdedObs = (options: FakeOptions = {}) => {
    const obs = fakeObs(options);
    obs.scenes.push(
      {
        name: OBS_SCENES.lobby,
        uuid: "own-lobby",
        canvas: MAIN,
        items: ["Webcam", OBS_WIDGET_SOURCES.rank],
      },
      {
        name: "Just chatting",
        uuid: "own-chatting",
        canvas: MAIN,
        items: ["Webcam", "DMM backdrop"],
      },
    );
    obs.inputs.set("Webcam", {
      uuid: "webcam",
      kind: "dshow_input",
      settings: {},
    });
    obs.inputs.set("DMM backdrop", {
      uuid: "own-backdrop",
      kind: "color_source_v3",
      settings: { color: 123 },
    });
    obs.inputs.set(OBS_WIDGET_SOURCES.rank, {
      uuid: "own-rank",
      kind: "browser_source",
      settings: { url: "old", width: 10 },
    });
    return obs;
  };

  const touchedOwn = (obs: ReturnType<typeof fakeObs>) =>
    obs.log.filter(
      ({ type, data }) =>
        MUTATING.test(type) &&
        type !== "CreateScene" &&
        type !== "CreateInput" &&
        type !== "CreateSceneItem" &&
        [
          "own-lobby",
          "own-chatting",
          "webcam",
          "own-backdrop",
          "own-rank",
        ].some((uuid) => data.inputUuid === uuid || data.sceneUuid === uuid),
    );

  it("only adds: nothing that was there is changed or removed", async () => {
    const obs = crowdedObs();

    const result = await setUp(obs);

    expect(result.existing).toEqual([OBS_SCENES.lobby]);
    expect(touchedOwn(obs)).toEqual([]);
    expect(
      obs.log.filter(
        ({ type, data }) =>
          type === "RemoveScene" ||
          (type === "SetInputSettings" && data.inputUuid?.startsWith("own")),
      ),
    ).toEqual([]);
    expect(obs.sceneNamed(OBS_SCENES.lobby)?.items).toEqual([
      "Webcam",
      OBS_WIDGET_SOURCES.rank,
    ]);
    expect(obs.inputs.get("DMM backdrop")?.settings).toEqual({ color: 123 });
    expect(obs.inputs.get(OBS_WIDGET_SOURCES.rank)?.settings).toEqual({
      url: "old",
      width: 10,
    });
  });

  it("gives the !skin popup scene control only when scene switching is on", async () => {
    const off = fakeObs({ canvases: null });
    await setUp(off, { sceneSwitching: false });
    expect(
      off.inputs.get(OBS_WIDGET_SOURCES.skinPopup)?.settings
        .webpage_control_level,
    ).toBe(1);

    const on = fakeObs({ canvases: null });
    await setUp(on, { sceneSwitching: true });
    expect(
      on.inputs.get(OBS_WIDGET_SOURCES.skinPopup)?.settings
        .webpage_control_level,
    ).toBe(4);
  });

  it("rebuild keeps a scene that holds anything that is not DMM's", async () => {
    const obs = fakeObs({ canvases: null });
    await setUp(obs);
    const lobby = obs.sceneNamed(OBS_SCENES.lobby);
    lobby?.items.push("Webcam");
    obs.inputs.set("Webcam", {
      uuid: "webcam",
      kind: "dshow_input",
      settings: {},
    });

    const result = await setUp(obs, { rebuild: true });

    expect(obs.sceneNamed(OBS_SCENES.lobby)?.uuid).toBe(lobby?.uuid);
    expect(result.existing).toContain(OBS_SCENES.lobby);
    expect(result.made).toContain(OBS_SCENES.game);
  });

  /** OBS with the streamer's Deadlock capture, shown in `scenes` of theirs. */
  const withStreamerCapture = (scenes: string[]) => {
    const obs = fakeObs({ canvases: null });
    obs.inputs.set("My game", {
      uuid: "mine",
      kind: "game_capture",
      settings: { window: "Deadlock:SDL_app:deadlock.exe" },
    });
    for (const name of scenes)
      obs.scenes.push({ name, uuid: name, canvas: MAIN, items: ["My game"] });
    return obs;
  };

  it("rebuilds the scenes it made around the streamer's game capture, keeping the capture", async () => {
    const obs = withStreamerCapture(["Gameplay"]);
    await setUp(obs);
    const before = Object.values(OBS_SCENES).map(
      (name) => obs.sceneNamed(name)?.uuid,
    );

    const result = await setUp(obs, { rebuild: true });

    expect(result.made).toEqual(Object.values(OBS_SCENES));
    for (const [index, name] of Object.values(OBS_SCENES).entries())
      expect(obs.sceneNamed(name)?.uuid).not.toBe(before[index]);
    expect(obs.inputs.get("My game")?.uuid).toBe("mine");
    expect(obs.sceneNamed(OBS_SCENES.game)?.items).toContain("My game");
  });

  it("keeps a scene of the streamer's that shares a DMM name and holds only their capture", async () => {
    const obs = withStreamerCapture(["Gameplay", OBS_SCENES.post]);
    await setUp(obs);

    await setUp(obs, { rebuild: true });

    expect(obs.sceneNamed(OBS_SCENES.post)?.uuid).toBe(OBS_SCENES.post);
  });

  it("keeps the scenes that are the last to show the streamer's game capture", async () => {
    const obs = withStreamerCapture([]);
    await setUp(obs);
    const game = obs.sceneNamed(OBS_SCENES.game)?.uuid;

    await setUp(obs, { rebuild: true });

    expect(obs.sceneNamed(OBS_SCENES.game)?.uuid).toBe(game);
    expect(obs.inputs.get("My game")?.uuid).toBe("mine");
  });

  it("refuses to rebuild while streaming or recording", async () => {
    for (const busy of [
      { streaming: true },
      { recording: true },
      { virtualCam: true },
    ]) {
      const obs = fakeObs({ canvases: null, ...busy });
      await setUp(obs);
      const before = obs.scenes.map((scene) => scene.uuid);
      await expect(setUp(obs, { rebuild: true })).rejects.toBeInstanceOf(
        ObsBusyError,
      );
      expect(obs.scenes.map((scene) => scene.uuid)).toEqual(before);
    }
  });

  it("refuses to rebuild the scene on program", async () => {
    const obs = fakeObs({ canvases: null, program: OBS_SCENES.game });
    await setUp(obs);
    await expect(setUp(obs, { rebuild: true })).rejects.toBeInstanceOf(
      ObsBusyError,
    );
  });

  it("previews what it adds, leaves and would rebuild, changing nothing", async () => {
    const obs = crowdedObs({ canvases: null });
    await setUp(obs);
    const before = obs.log.length;

    const plan = await planObsSetup(obs.client);

    expect(plan.keep).toEqual([OBS_SCENES.lobby]);
    expect(plan.rebuild).toEqual(
      MAIN_NAMES.filter((name) => name !== OBS_SCENES.lobby),
    );
    expect(plan.create).toEqual([]);
    expect(
      obs.log.slice(before).every(({ type }) => type.startsWith("Get")),
    ).toBe(true);
  });

  it("updates links on DMM's widget sources only, and nothing else", async () => {
    const obs = crowdedObs({ canvases: null });
    obs.inputs.set("Some page", {
      uuid: "page",
      kind: "browser_source",
      settings: { url: "keep" },
    });

    const count = await updateObsSourceLinks(
      obs.client,
      (widget) => `new-${widget}`,
      false,
    );

    expect(count).toBe(1);
    expect(obs.inputs.get(OBS_WIDGET_SOURCES.rank)?.settings).toEqual({
      url: "new-rank",
      width: 10,
    });
    expect(obs.inputs.get("Some page")?.settings).toEqual({ url: "keep" });
  });
});

describe("prudent set-up, after review", () => {
  it("never rebuilds a scene another scene nests", async () => {
    const obs = fakeObs({ canvases: null });
    await setUp(obs);
    const game = obs.sceneNamed(OBS_SCENES.game)?.uuid;
    obs.scenes.push({
      name: "Gameplay",
      uuid: "own-gameplay",
      canvas: MAIN,
      items: [OBS_SCENES.game],
    });

    await setUp(obs, { rebuild: true });

    expect(obs.sceneNamed(OBS_SCENES.game)?.uuid).toBe(game);
  });

  it("never rebuilds a scene a TikTok scene nests", async () => {
    const obs = fakeObs();
    await setUp(obs);
    const game = obs.sceneNamed(OBS_SCENES.game)?.uuid;
    obs.scenes.push({
      name: "My TikTok",
      uuid: "own-tiktok",
      canvas: VERTICAL.canvasUuid,
      items: [OBS_SCENES.game],
    });

    await setUp(obs, { rebuild: true });

    expect(obs.sceneNamed(OBS_SCENES.game)?.uuid).toBe(game);
  });

  it("checks nesting on every canvas, not only the vertical one", async () => {
    const other: FakeCanvas = {
      canvasUuid: "other-canvas",
      canvasVideoSettings: { baseWidth: 1920, baseHeight: 1080 },
    };
    const obs = fakeObs({ canvases: [VERTICAL, other] });
    await setUp(obs);
    const game = obs.sceneNamed(OBS_SCENES.game)?.uuid;
    obs.scenes.push({
      name: "Second canvas",
      uuid: "own-second",
      canvas: other.canvasUuid,
      items: [OBS_SCENES.game],
    });

    await setUp(obs, { rebuild: true });

    expect(obs.sceneNamed(OBS_SCENES.game)?.uuid).toBe(game);
  });

  it("rebuilds on an OBS without a virtual camera", async () => {
    const obs = fakeObs({ canvases: null, virtualCam: null });
    await setUp(obs);
    const lobby = obs.sceneNamed(OBS_SCENES.lobby)?.uuid;

    await setUp(obs, { rebuild: true });

    expect(obs.sceneNamed(OBS_SCENES.lobby)?.uuid).not.toBe(lobby);
  });

  it("never offers to rebuild an empty scene that only shares DMM's name", async () => {
    const obs = fakeObs({ canvases: null });
    obs.scenes.push({
      name: OBS_SCENES.brb,
      uuid: "their-brb",
      canvas: "main-canvas",
      items: [],
    });

    expect((await planObsSetup(obs.client)).rebuild).not.toContain(
      OBS_SCENES.brb,
    );
  });

  it("names the scenes a failed rebuild removed and did not make again", async () => {
    const obs = fakeObs({ canvases: null });
    await setUp(obs);
    let removed = 0;
    const client: ObsClient = {
      request: (type, data, schema) => {
        if (type === "RemoveScene") removed += 1;
        if (type === "CreateScene" && removed > 0)
          return Promise.reject(new ObsRequestError(type, null));
        return obs.client.request(type, data, schema);
      },
      close: () => {},
    };

    const run = setUpObsScenes(
      client,
      {
        urlOf: () => "u",
        backdropUrl: "b",
        texts: TEXTS,
        rebuild: [OBS_SCENES.lobby],
        sceneSwitching: false,
        fontScale: 1,
        voteSize: 0.95,
      },
      wait,
      now,
    );

    await expect(run).rejects.toBeInstanceOf(ObsRebuildIncompleteError);
    await run.catch((error) =>
      expect(error.missing).toEqual([OBS_SCENES.lobby]),
    );
  });

  /** Rebuilds the lobby and game scenes while `fails` picks the requests OBS never answers. */
  const brokenRebuild = async (
    fails: (type: string, removals: number) => boolean,
  ) => {
    const obs = fakeObs({ canvases: null });
    await setUp(obs);
    let removals = 0;
    let down = false;
    const client: ObsClient = {
      request: async (type, data, schema) => {
        if (type === "RemoveScene") removals += 1;
        down ||= fails(type, removals);
        if (down && type !== "GetSceneList")
          throw new ObsRequestError(type, null);
        return obs.client.request(type, data, schema);
      },
      close: () => {},
    };
    return setUp({ ...obs, client }, { rebuild: true }).then(
      () => null,
      (error) => error,
    );
  };

  it("names the scenes already gone when a later removal fails", async () => {
    const error = await brokenRebuild(
      (type, removals) => type === "RemoveScene" && removals === 3,
    );
    expect(error).toBeInstanceOf(ObsRebuildIncompleteError);
    expect(error.missing).toEqual([OBS_SCENES.lobby, OBS_SCENES.game]);
  });

  it("names the scenes already gone when OBS stops answering after the removals", async () => {
    const error = await brokenRebuild(
      (type, removals) => type === "GetInputList" && removals > 0,
    );
    expect(error).toBeInstanceOf(ObsRebuildIncompleteError);
    expect(error.missing).toEqual(MAIN_NAMES);
  });

  it("keeps the original error when the rebuild removed nothing", async () => {
    const error = await brokenRebuild((type) => type === "RemoveScene");
    expect(error).toBeInstanceOf(ObsRequestError);
  });

  it("names a scene OBS removed without answering", async () => {
    const obs = fakeObs({ canvases: null });
    await setUp(obs);
    const client: ObsClient = {
      request: async (type, data, schema) => {
        const answer = await obs.client.request(type, data, schema);
        if (type === "RemoveScene") throw new ObsRequestError(type, null);
        return answer;
      },
      close: () => {},
    };
    await expect(
      setUp({ ...obs, client }, { rebuild: true }),
    ).rejects.toMatchObject({ missing: [OBS_SCENES.lobby] });
  });

  it("names every removed scene while OBS still lists some of them", async () => {
    const obs = fakeObs({ canvases: null });
    await setUp(obs);
    const stale = MAIN_NAMES.map((sceneName) => ({
      sceneName,
      sceneUuid: obs.sceneNamed(sceneName)?.uuid,
    }));
    const client: ObsClient = {
      request: async (type, data, schema) => {
        if (type === "CreateScene") throw new ObsRequestError(type, null);
        return type === "GetSceneList"
          ? schema.parse({ scenes: stale })
          : obs.client.request(type, data, schema);
      },
      close: () => {},
    };
    await expect(
      setUp({ ...obs, client }, { rebuild: true }),
    ).rejects.toMatchObject({ missing: MAIN_NAMES });
  });

  it("leaves out scenes already made again when the link drops mid-rebuild", async () => {
    const obs = fakeObs({ canvases: null });
    await setUp(obs);
    let created = 0;
    const client: ObsClient = {
      request: async (type, data, schema) => {
        if (type === "CreateScene") created += 1;
        if (created > 1) throw new ObsRequestError(type, null);
        return obs.client.request(type, data, schema);
      },
      close: () => {},
    };
    await expect(
      setUp({ ...obs, client }, { rebuild: true }),
    ).rejects.toMatchObject({
      missing: MAIN_NAMES.filter((name) => name !== OBS_SCENES.lobby),
    });
  });

  it("counts a source as reused only when it was placed as it is", async () => {
    const obs = fakeObs({ canvases: null });
    obs.inputs.set(OBS_WIDGET_SOURCES.rank, {
      uuid: "gone",
      kind: "browser_source",
      settings: {},
    });
    const client: ObsClient = {
      request: (type, data, schema) =>
        type === "CreateSceneItem"
          ? Promise.reject(new ObsRequestError(type, 600))
          : obs.client.request(type, data, schema),
      close: () => {},
    };

    const result = await setUpObsScenes(
      client,
      {
        urlOf: () => "u",
        backdropUrl: "b",
        texts: TEXTS,
        rebuild: [],
        sceneSwitching: false,
        fontScale: 1,
        voteSize: 0.95,
      },
      wait,
      now,
    );

    expect(result.reused).toBe(0);
  });

  it("treats a source it does not make, even named DMM, as the streamer's", async () => {
    const obs = fakeObs({ canvases: null });
    await setUp(obs);
    const lobby = obs.sceneNamed(OBS_SCENES.lobby);
    lobby?.items.push("DMM extras");
    obs.inputs.set("DMM extras", {
      uuid: "own-group",
      kind: "group",
      settings: {},
    });

    await setUp(obs, { rebuild: true });

    expect(obs.sceneNamed(OBS_SCENES.lobby)?.uuid).toBe(lobby?.uuid);
    expect(obs.inputs.has("DMM extras")).toBe(true);
  });

  it("rebuilds only the scenes the streamer confirmed", async () => {
    const obs = fakeObs({ canvases: null });
    await setUp(obs);
    const lobby = obs.sceneNamed(OBS_SCENES.lobby)?.uuid;
    const game = obs.sceneNamed(OBS_SCENES.game)?.uuid;

    await setUpObsScenes(
      obs.client,
      {
        urlOf: () => "u",
        backdropUrl: "b",
        texts: TEXTS,
        rebuild: [OBS_SCENES.game],
        sceneSwitching: false,
        fontScale: 1,
        voteSize: 0.95,
      },
      wait,
      now,
    );

    expect(obs.sceneNamed(OBS_SCENES.lobby)?.uuid).toBe(lobby);
    expect(obs.sceneNamed(OBS_SCENES.game)?.uuid).not.toBe(game);
  });

  it("says how many existing widget sources it reused as they are", async () => {
    const obs = fakeObs({ canvases: null });
    obs.inputs.set(OBS_WIDGET_SOURCES.rank, {
      uuid: "own-rank",
      kind: "browser_source",
      settings: { url: "old" },
    });

    const result = await setUp(obs);

    expect(result.reused).toBe(1);
  });

  it("update links also sets whether the !skin popup may switch scenes", async () => {
    const obs = fakeObs({ canvases: null });
    await setUp(obs, { sceneSwitching: false });

    await updateObsSourceLinks(obs.client, (widget) => `new-${widget}`, true);

    expect(
      obs.inputs.get(OBS_WIDGET_SOURCES.skinPopup)?.settings,
    ).toMatchObject({
      url: "new-skinPopup",
      webpage_control_level: 4,
    });
    expect(
      obs.inputs.get(OBS_WIDGET_SOURCES.rank)?.settings.webpage_control_level,
    ).toBe(1);
  });

  it("reads the main scenes and whether DMM's sources may switch them", async () => {
    const obs = fakeObs();
    const read = () => readObsSceneSwitching(obs.client);
    expect((await read()).canSwitch).toBeNull();

    await setUp(obs, { sceneSwitching: false });
    const { scenes, canSwitch } = await read();
    expect(canSwitch).toBe(false);
    expect(scenes).toContain(OBS_SCENES.game);
    expect(scenes).not.toContain(OBS_VERTICAL_SCENES.game);

    await updateObsSourceLinks(obs.client, () => "http://x/?scenes=1", true);
    expect((await read()).canSwitch).toBe(true);

    // The permission alone is not enough: the page needs the link's flag too.
    await updateObsSourceLinks(obs.client, () => "http://x/", true);
    expect((await read()).canSwitch).toBe(false);

    // A link the streamer pasted, with the permission, switches scenes too.
    obs.inputs.set("My overlay", {
      uuid: "own-page",
      kind: "browser_source",
      settings: { url: "http://x/?scenes=1", webpage_control_level: 4 },
    });
    expect((await read()).canSwitch).toBeNull();
  });

  it("leaves a non-browser input named like a widget alone", async () => {
    const obs = fakeObs({ canvases: null });
    obs.inputs.set(OBS_WIDGET_SOURCES.vote, {
      uuid: "own-text",
      kind: "text_gdiplus_v3",
      settings: { text: "mine" },
    });

    expect(await updateObsSourceLinks(obs.client, () => "x", false)).toBe(0);
    expect(await reloadObsSources(obs.client)).toBe(0);
    expect(obs.inputs.get(OBS_WIDGET_SOURCES.vote)?.settings).toEqual({
      text: "mine",
    });
    expect(obs.pressed).toEqual([]);
  });
});

describe("guardObsClient", () => {
  it("refuses changes to anything this run did not create", async () => {
    const obs = fakeObs();
    obs.inputs.set("Webcam", {
      uuid: "webcam",
      kind: "dshow_input",
      settings: {},
    });
    const guarded = guardObsClient(obs.client);
    const ack = z.object({});

    await expect(
      guarded.request(
        "SetInputSettings",
        { inputUuid: "webcam", inputSettings: {} },
        ack,
      ),
    ).rejects.toBeInstanceOf(ObsGuardError);
    await expect(
      guarded.request("RemoveScene", { sceneName: "Just chatting" }, ack),
    ).rejects.toBeInstanceOf(ObsGuardError);
    await expect(
      guarded.request("RemoveInput", { inputUuid: "webcam" }, ack),
    ).rejects.toBeInstanceOf(ObsGuardError);

    const { sceneUuid } = await guarded.request(
      "CreateScene",
      { sceneName: "Mine" },
      z.object({ sceneUuid: z.string() }),
    );
    // Names resolve per canvas and before uuids, so changes go by uuid only.
    await expect(
      guarded.request("RemoveScene", { sceneName: "Mine" }, ack),
    ).rejects.toBeInstanceOf(ObsGuardError);
    await expect(
      guarded.request(
        "RemoveScene",
        { sceneUuid, sceneName: "Just chatting" },
        ack,
      ),
    ).rejects.toBeInstanceOf(ObsGuardError);
    await expect(
      guarded.request("RemoveScene", { sceneUuid }, ack),
    ).resolves.toEqual({});
  });

  it("moves only items it made, in the scene it made them in", async () => {
    const obs = fakeObs({ canvases: null });
    const guarded = guardObsClient(obs.client);
    const ack = z.object({});
    obs.scenes.push({
      name: "Main",
      uuid: "own-main",
      canvas: MAIN,
      items: [],
    });
    const { sceneUuid } = await guarded.request(
      "CreateScene",
      { sceneName: "Mine" },
      z.object({ sceneUuid: z.string() }),
    );
    const { sceneItemId } = await guarded.request(
      "CreateInput",
      {
        sceneUuid,
        inputName: "DMM x",
        inputKind: "browser_source",
        inputSettings: {},
      },
      z.object({ sceneItemId: z.number() }),
    );

    await expect(
      guarded.request(
        "SetSceneItemTransform",
        { sceneUuid: "own-main", sceneItemId, sceneItemTransform: {} },
        ack,
      ),
    ).rejects.toBeInstanceOf(ObsGuardError);
    await expect(
      guarded.request(
        "SetSceneItemTransform",
        { sceneUuid, sceneItemId, sceneItemTransform: {} },
        ack,
      ),
    ).resolves.toEqual({});
  });
});

describe("arrange DMM's TikTok widgets", () => {
  // The scene shows its own wide vote, not the one the other scenes share.
  const LANDSCAPE_SOURCES = Object.values(OBS_WIDGET_SOURCES)
    .filter((name) => name !== OBS_WIDGET_SOURCES.vote)
    .sort();
  it("moves only DMM's widget sources in its landscape scene, to the layout", async () => {
    const obs = fakeObs();
    obs.inputs.set("Their camera", {
      uuid: "camera",
      kind: "dshow_input",
      settings: {},
    });
    await setUp(obs);
    const scene = obs.sceneNamed(OBS_VERTICAL_SCENES.landscape);
    if (!scene) throw new Error("no landscape scene");
    scene.items.push("Their camera");
    const from = obs.log.length;

    const result = await arrangeObsLandscape(obs.client, 1);

    expect({ ...result, move: [...result.move].sort() }).toEqual({
      move: LANDSCAPE_SOURCES,
      locked: [],
      duplicates: [],
      transformed: [],
      oldVote: [],
    });
    const sent = mutations(obs, from);
    expect(sent.every((entry) => entry.type === "SetSceneItemTransform")).toBe(
      true,
    );
    expect(sent.every((entry) => entry.data.sceneUuid === scene.uuid)).toBe(
      true,
    );
    expect(obs.transformOf(scene.name, "Their camera")).toBeUndefined();
    for (const slot of landscapeLayout(1080, 1920))
      expect(
        obs.transformOf(scene.name, OBS_WIDGET_SOURCES[slot.widget]),
      ).toEqual(box(slot.widget, slot.x, slot.y, slot.width));
  });

  it("keeps the narrow vote's layout in a scene made before the wide one", async () => {
    const obs = fakeObs();
    await setUp(obs);
    const scene = obs.sceneNamed(OBS_VERTICAL_SCENES.landscape);
    if (!scene) throw new Error("no landscape scene");
    scene.items = scene.items.map((item) =>
      item === OBS_WIDGET_SOURCES.tiktokVote ? OBS_WIDGET_SOURCES.vote : item,
    );

    const { move, oldVote } = await arrangeObsLandscape(obs.client, 1);

    expect(move).toContain(OBS_WIDGET_SOURCES.vote);
    expect(oldVote).toEqual([OBS_WIDGET_SOURCES.vote]);
    for (const slot of landscapeLayout(1080, 1920, 1, true))
      expect(
        obs.transformOf(scene.name, OBS_WIDGET_SOURCES[slot.widget]),
      ).toEqual(box(slot.widget, slot.x, slot.y, slot.width));
  });

  it("spreads the widgets out for a larger text size", async () => {
    const obs = fakeObs();
    await setUp(obs, { fontScale: 1.4 });
    const { live } = defaultLayouts(1.4).horizontal;
    const shown = (scene: string, widget: OverlayWidgetId) =>
      z
        .object({ positionY: z.number(), boundsWidth: z.number() })
        .parse(obs.transformOf(scene, OBS_WIDGET_SOURCES[widget]));
    const bottom = (scene: string, widget: OverlayWidgetId) => {
      const { positionY, boundsWidth } = shown(scene, widget);
      return (
        positionY +
        (PANEL_HEIGHT[widget](1.4) * boundsWidth) / WIDGET_PANEL_WIDTHS[widget]
      );
    };
    for (const [scene, column] of [
      [OBS_SCENES.lobby, ["skin", "nextSkin", "vote"]],
      [OBS_VERTICAL_SCENES.game, ["live", "skin", "nextSkin", "vote"]],
      [OBS_VERTICAL_SCENES.soon, ["skin", "rank"]],
    ] as const)
      column.slice(1).forEach((widget, i) => {
        expect(shown(scene, widget).positionY).toBeGreaterThan(
          bottom(scene, column[i]),
        );
      });
    expect(
      obs.transformOf(OBS_SCENES.lobby, "DMM banner: !skin"),
    ).toMatchObject({ positionY: (2160 * live.y) / 100 });
  });

  it("places the widgets for the theme's font scale", async () => {
    const obs = fakeObs();
    await setUp(obs, { fontScale: 1.3 });
    const scene = OBS_VERTICAL_SCENES.landscape;
    for (const slot of landscapeLayout(1080, 1920, 1.3))
      expect(obs.transformOf(scene, OBS_WIDGET_SOURCES[slot.widget])).toEqual(
        box(slot.widget, slot.x, slot.y, slot.width),
      );

    await arrangeObsLandscape(obs.client, 0.9);

    for (const slot of landscapeLayout(1080, 1920, 0.9))
      expect(obs.transformOf(scene, OBS_WIDGET_SOURCES[slot.widget])).toEqual(
        box(slot.widget, slot.x, slot.y, slot.width),
      );
  });

  it("leaves locked, rotated and cropped widgets where they are and says so", async () => {
    const obs = fakeObs();
    await setUp(obs);
    const scene = OBS_VERTICAL_SCENES.landscape;
    const before = obs.transformOf(scene, OBS_WIDGET_SOURCES.live);
    obs.itemState.set(OBS_WIDGET_SOURCES.live, { sceneItemLocked: true });
    obs.itemState.set(OBS_WIDGET_SOURCES.tiktokVote, {
      sceneItemTransform: { rotation: 90, cropLeft: 0 },
    });
    obs.itemState.set(OBS_WIDGET_SOURCES.rank, {
      sceneItemTransform: { rotation: 0, cropBottom: 20 },
    });
    const from = obs.log.length;

    const plan = await planObsArrange(obs.client, 1);
    const result = await arrangeObsLandscape(obs.client, 1);

    expect(result).toEqual(plan);
    expect(result.locked).toEqual([OBS_WIDGET_SOURCES.live]);
    expect([...result.transformed].sort()).toEqual(
      [OBS_WIDGET_SOURCES.rank, OBS_WIDGET_SOURCES.tiktokVote].sort(),
    );
    expect(result.move).toHaveLength(OVERLAY_WIDGET_IDS.length - 3);
    expect(mutations(obs, from)).toHaveLength(OVERLAY_WIDGET_IDS.length - 3);
    expect(obs.transformOf(scene, OBS_WIDGET_SOURCES.live)).toBe(before);
  });

  it("moves only the first copy of a widget listed twice, and reports the rest", async () => {
    const obs = fakeObs();
    await setUp(obs);
    const scene = obs.sceneNamed(OBS_VERTICAL_SCENES.landscape);
    if (!scene) throw new Error("no landscape scene");
    scene.items.push(OBS_WIDGET_SOURCES.skin);
    const from = obs.log.length;

    const result = await arrangeObsLandscape(obs.client, 1);

    expect(result.duplicates).toEqual([OBS_WIDGET_SOURCES.skin]);
    expect(result.move).toHaveLength(OVERLAY_WIDGET_IDS.length);
    const moved = mutations(obs, from).map((entry) => entry.data.sceneItemId);
    expect(new Set(moved).size).toBe(OVERLAY_WIDGET_IDS.length);
    expect(moved).toHaveLength(OVERLAY_WIDGET_IDS.length);
  });

  it("lists what it would move, changing nothing", async () => {
    const obs = fakeObs();
    await setUp(obs);
    const from = obs.log.length;

    const plan = await planObsArrange(obs.client, 1);

    expect([...plan.move].sort()).toEqual(LANDSCAPE_SOURCES);
    expect(mutations(obs, from)).toEqual([]);
  });

  it("refuses a landscape scene that is not DMM's", async () => {
    const obs = fakeObs();
    obs.scenes.push({
      name: OBS_VERTICAL_SCENES.landscape,
      uuid: "theirs",
      canvas: VERTICAL.canvasUuid,
      items: [OBS_WIDGET_SOURCES.live],
    });
    const from = obs.log.length;

    await expect(arrangeObsLandscape(obs.client, 1)).rejects.toBeInstanceOf(
      ObsArrangeError,
    );
    expect(mutations(obs, from)).toEqual([]);
  });

  it("refuses while OBS is live or recording", async () => {
    for (const busy of [{ streaming: true }, { recording: true }]) {
      const obs = fakeObs(busy);
      await setUp(obs);
      const from = obs.log.length;

      await expect(arrangeObsLandscape(obs.client, 1)).rejects.toBeInstanceOf(
        ObsBusyError,
      );
      expect(mutations(obs, from)).toEqual([]);
    }
  });

  it("lets the guard move only the items it was given, and nothing else", async () => {
    const obs = fakeObs({ canvases: null });
    const guarded = guardObsClient(obs.client);
    const ack = z.object({});
    guarded.permitArrange("landscape", [5]);
    const transform = (data: Record<string, string | number>) =>
      guarded.request(
        "SetSceneItemTransform",
        { ...data, sceneItemTransform: {} },
        ack,
      );

    await expect(
      transform({ sceneUuid: "landscape", sceneItemId: 6 }),
    ).rejects.toBeInstanceOf(ObsGuardError);
    await expect(
      transform({ sceneUuid: "other", sceneItemId: 5 }),
    ).rejects.toBeInstanceOf(ObsGuardError);
    await expect(
      transform({
        sceneUuid: "landscape",
        sceneName: "Just chatting",
        sceneItemId: 5,
      }),
    ).rejects.toBeInstanceOf(ObsGuardError);
    await expect(
      guarded.request(
        "SetSceneItemIndex",
        { sceneUuid: "landscape", sceneItemId: 5, sceneItemIndex: 0 },
        ack,
      ),
    ).rejects.toBeInstanceOf(ObsGuardError);
    await expect(
      guarded.request(
        "CreateSceneItem",
        { sceneUuid: "landscape", sourceUuid: "x" },
        ack,
      ),
    ).rejects.toBeInstanceOf(ObsGuardError);
    await expect(
      transform({ sceneUuid: "landscape", sceneItemId: 5 }),
    ).resolves.toEqual({});
  });
});

describe("resizeObsGameVote", () => {
  const game = OBS_SCENES.game;
  const vote = OBS_WIDGET_SOURCES.vote;

  it("moves only the in-game vote, to where a new scene would put it", async () => {
    const obs = fakeObs();
    await setUp(obs);
    const lobbyVote = obs.transformOf(OBS_SCENES.lobby, vote);
    const from = obs.log.length;

    expect(await resizeObsGameVote(obs.client, 1, 0.65)).toBe("resized");

    const fresh = fakeObs();
    await setUp(fresh, { voteSize: 0.65 });
    expect(obs.transformOf(game, vote)).toEqual(fresh.transformOf(game, vote));
    expect(mutations(obs, from)).toHaveLength(1);
    expect(obs.transformOf(OBS_SCENES.lobby, vote)).toBe(lobbyVote);
  });

  it("leaves a vote the streamer locked or rotated", async () => {
    for (const state of [
      { sceneItemLocked: true },
      { sceneItemTransform: { rotation: 90 } },
    ]) {
      const obs = fakeObs();
      await setUp(obs);
      obs.itemState.set(vote, state);
      const from = obs.log.length;
      expect(await resizeObsGameVote(obs.client, 1, 0.65)).toBe("kept");
      expect(mutations(obs, from)).toEqual([]);
    }
  });

  it("says so when the scene or its vote is not there", async () => {
    expect(await resizeObsGameVote(fakeObs().client, 1, 0.65)).toBe("missing");
  });

  it("refuses while OBS is live", async () => {
    const obs = fakeObs({ streaming: true });
    await setUp(obs);
    await expect(resizeObsGameVote(obs.client, 1, 0.65)).rejects.toBeInstanceOf(
      ObsBusyError,
    );
  });
});
