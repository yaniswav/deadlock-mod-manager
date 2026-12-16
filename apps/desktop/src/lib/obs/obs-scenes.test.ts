import { describe, expect, it } from "bun:test";
import { OVERLAY_WIDGET_IDS } from "@/lib/stream-overlay/constants";
import { z } from "zod";
import { type ObsClient, ObsRequestError } from "./obs-client";
import {
  box,
  fill,
  latestKind,
  OBS_SCENES,
  OBS_VERTICAL_SCENES,
  OBS_WIDGET_SOURCES,
  guardObsClient,
  ObsBusyError,
  ObsGuardError,
  planObsSetup,
  reloadObsSources,
  setUpObsScenes,
  updateObsSourceLinks,
  widgetSettings,
} from "./obs-scenes";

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
  /** The scene on program, by name. */
  program?: string;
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
  program = "Just chatting",
}: FakeOptions = {}) => {
  const scenes: FakeScene[] = [];
  const inputs = new Map<string, FakeInput>();
  const items = new Map<number, { scene: string; input: string }>();
  const transforms = new Map<string, FakeRequest["sceneItemTransform"]>();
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
        return { baseWidth: 3840, baseHeight: 2160 };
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
      case "GetSceneItemList":
        return {
          sceneItems: sceneOf(type, data).items.map((sourceName) => ({
            sourceName,
          })),
        };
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
  { rebuild = false, token = "TOKEN", sceneSwitching = true } = {},
) =>
  setUpObsScenes(
    obs.client,
    {
      urlOf: (widget, scenes) =>
        `http://127.0.0.1:43130/?t=${token}&layout=horizontal&widget=${widget}&scenes=${scenes ? 1 : 0}&demo=0`,
      texts: TEXTS,
      rebuild: rebuild ? Object.values(OBS_SCENES) : [],
      sceneSwitching,
    },
    wait,
    now,
  );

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
      [440, 240, 1],
      [440, 240, 1],
      [640, 340, 1],
      [660, 200, 1],
      [660, 200, 1],
      [600, 560, 1],
      [560, 520, 4],
    ]);
    expect(sizes(3840)).toEqual([
      [499, 272, 1],
      [499, 272, 1],
      [840, 446, 1],
      [1037, 314, 1],
      [880, 267, 1],
      [998, 932, 1],
      [840, 780, 4],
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
      boundsHeight: 821.3333333333334,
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
      Object.values(OBS_WIDGET_SOURCES).sort(),
    );
    expect(obs.inputs.get("DMM banner: !skin")?.kind).toBe("text_gdiplus_v3");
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
      positionX: 2888.064,
      positionY: 798.552,
      boundsWidth: 880,
    });
    expect(
      obs.transformOf(OBS_VERTICAL_SCENES.game, OBS_WIDGET_SOURCES.live),
    ).toMatchObject({ positionX: 39.96, positionY: 153.6, boundsWidth: 527 });
    expect(obs.pressed).toEqual([]);
    expect(obs.requests).not.toContain("SetCurrentProgramScene");
  });

  it("is idempotent and leaves existing sources' links alone", async () => {
    const obs = fakeObs();
    await setUp(obs);
    const before = obs.scenes.map((scene) => scene.uuid);

    const again = await setUp(obs, { token: "NEW" });

    expect(again).toEqual({
      made: [],
      existing: MAIN_NAMES,
      vertical: { made: [], existing: VERTICAL_NAMES },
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
    expect(result.vertical).toEqual({ made: [], existing: VERTICAL_NAMES });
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
      { urlOf: () => "u", texts: TEXTS, rebuild: [], sceneSwitching: false },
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
          texts: TEXTS,
          rebuild: [],
          sceneSwitching: false,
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
          texts: TEXTS,
          rebuild: [],
          sceneSwitching: false,
        },
        wait,
        now,
      ),
    ).rejects.toMatchObject({ status: 207 });
    expect(stuck.requests.length).toBeLessThanOrEqual(7);
  });
});

describe("reloadObsSources", () => {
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

describe("prudent set-up", () => {
  const MUTATING = /^(Set|Remove|Create|Press)/;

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

  it("refuses to rebuild while streaming or recording", async () => {
    for (const busy of [{ streaming: true }, { recording: true }]) {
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
        texts: TEXTS,
        rebuild: [OBS_SCENES.game],
        sceneSwitching: false,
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
